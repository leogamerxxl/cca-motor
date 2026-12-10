# -*- coding: utf-8 -*-
"""
componente.py — componentele grupului de propulsie, la calitate de randare „de reclamă”
(Blender 4.2 LTS, Cycles; totul procedural: bpy + bmesh + noduri, fără descărcări, fără add-on-uri).

Ce construiește (fiecare ansamblu sub un Empty, fiecare piesă un obiect separat):
  (a) YM720            motorul YASA YM720 cu flux axial, Ø345 × 123 mm: două capace prelucrate cu nervuri
                       triangulate și flanșe cu urechi, lagăre, două rotoare (disc-suport + inel cu 20 de magneți
                       NdFeB N/S într-o colivie), statorul cu 18 segmente SMC, fiecare cu bobină din sârmă
                       lată înfășurată pe cant (spirele se văd), carcasa neagră din compozit cu nervuri, racorduri
                       de ulei, cutia de borne cu 3 conectori HV portocalii; varianta „secțiune” (sfert tăiat).
  (b) Unitate_spate    YM720 + reductor planetar 1:4 (soare 24 / 3 sateliți 24 / coroană 72, dantură
                       elicoidală) + invertor SiC (cuvă, placă rece cu știfturi, 3 module SiC 62 mm,
                       condensator DC-link, bare laminate, senzori de curent, plăci de driver, placa de comandă,
                       capac, conector HV portocaliu).
  (c) Celula / Modul / Pachet
                       celula 21700 P50B (manta, capac +, inel de evacuare, bandă de nichel sudată), modulul
                       10s31p 760 × 212 × 82 mm (suporturi, bare de Cu cu fire de legătură, placa BMS, plăci de
                       capăt, racorduri de ulei), pachetul 190s31p (cuvă cu cadru anti-impact, placă de răcire,
                       19 module, BDU cu contactoare și siguranță, bare HV portocalii, capac).
  (d) Platforma        „skateboard”-ul complet: lonjeroane și subcadre, 4 roți cu anvelope și frâne, unitatea
                       față și cele două unități spate, pachetul în podea (opțional cu celulele luminând cyan),
                       DC-DC-ul de 800 V și cablurile HV portocalii pachet → DC-DC → invertoare.

Cotele vin din design/*/model.mjs (vezi blocul COTE). Unități: scena e în metri; în fișier totul e scris
în milimetri și convertit cu S.

Contractul pentru explodare (pentru animații):
  * fiecare ansamblu (Empty) are proprietatea "factor_explodare" (0 = asamblat, 1 = explodat);
  * fiecare piesă / subansamblu are "explodare" = deplasarea [x, y, z] în metri, în spațiul părintelui,
    și "asamblat" = poziția asamblată (spațiul părintelui);
  * poziția = asamblat + factor_explodare(ansamblul cel mai apropiat) · explodare — pusă ca DRIVER pe
    location, deci o animație cheiază DOAR proprietatea "factor_explodare" a ansamblului;
  * textul "explodare.py" din .blend conține și set_explodare(nume, f) pentru cine preferă Python.
  * ansamblurile sunt imbricate (Platforma ⊃ Pachet ⊃ Pachet_M01…M19, Unitate_spate ⊃ motor, …): fiecare are
    factorul propriu, deci se pot exploda independent (ex. doar capacul platformei, sau un singur modul).

Lumină și aspect (ca referințele 4/5/6/7): luminile de suprafață sunt calibrate în iluminare (E, W/m² în țintă),
nu în wați, iar lumea are două straturi — camera vede fundalul curat (negru / gri / alb), reflexiile văd un
„HDRI de studio” procedural cu softbox-uri (world_studio), ca metalele să aibă gradienți lungi. AgX – Punchy;
compozitorul: Glare Bloom (+ Fog Glow la platformă) și vinietă.

GPU (GTX 1060 6 GB, Pascal): --gpu = CUDA (sigur pe Pascal), --optix doar dacă driverul îl suportă; fără
dispozitiv compatibil, cade pe CPU. Scena cea mai grea (platforma, 19 module × 310 celule instanțiate) stă sub
~3 GB. Pe GPU eșantioanele implicite cresc la max(256, 4 × cele de previzualizare).

Utilizare (fără interfață):
  blender42 -b -P media/blender/componente.py                                   # construiește + salvează .blend
  blender42 -b -P media/blender/componente.py -- --shot all                     # + toate previzualizările
  blender42 -b -P media/blender/componente.py -- --shot motor_explodat --explode 0.6 --samples 32
  blender42 -b -P media/blender/componente.py -- --shot platforma --gpu         # pe GTX 1060 (CUDA), 256 spp
  blender42 -b -P media/blender/componente.py -- --shot motor_sectiune --res 1920x1080 --samples 128 --suffix _hd
Opțiuni: --shot a,b|all   --explode F   --samples N   --res LxH   --gpu   --optix   --noglow   --nosave
         --suffix _x   (adăugat la numele fișierului previzualizării)
Cadre: motor_explodat, motor_sectiune, unitate_spate, pachet_explodat, platforma, celula_macro.
"""

import bpy
import bmesh
import math
import os
import random
import sys
from mathutils import Matrix, Vector, Quaternion, Euler

# ============================================================================================ căi / argumente
HERE = os.path.dirname(os.path.abspath(__file__))
BUILD_DIR = os.path.join(HERE, "build")
PREVIEW_DIR = os.path.join(HERE, "previews")
BLEND_PATH = os.path.join(BUILD_DIR, "componente.blend")

ALL_SHOTS = ["motor_explodat", "motor_sectiune", "unitate_spate", "pachet_explodat", "platforma", "celula_macro"]


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    a = dict(shots=[], explode=None, samples=None, res=None, gpu=False, optix=False, save=True, glow=True,
             suffix="")
    i = 0
    while i < len(argv):
        k = argv[i]
        if k == "--shot":
            v = argv[i + 1]; i += 1
            a["shots"] = list(ALL_SHOTS) if v == "all" else [s for s in v.split(",") if s]
        elif k == "--explode":
            a["explode"] = float(argv[i + 1]); i += 1
        elif k == "--samples":
            a["samples"] = int(argv[i + 1]); i += 1
        elif k == "--res":
            w, h = argv[i + 1].lower().split("x"); a["res"] = (int(w), int(h)); i += 1
        elif k == "--gpu":
            a["gpu"] = True
        elif k == "--optix":
            a["gpu"] = True; a["optix"] = True
        elif k == "--noglow":
            a["glow"] = False
        elif k == "--nosave":
            a["save"] = False
        elif k == "--suffix":
            a["suffix"] = argv[i + 1]; i += 1
        i += 1
    for s in a["shots"]:
        if s not in ALL_SHOTS:
            raise SystemExit(f"cadru necunoscut: {s} (cunoscute: {', '.join(ALL_SHOTS)})")
    return a


# ============================================================================================ COTE (mm)
S = 0.001  # mm -> m
TAU = 2.0 * math.pi
RNG = random.Random(720)  # determinist

# design/motor-ym720/model.mjs (GEOM): doar Ø345 și 123 mm sunt publicate; restul e figura proiectului.
YM = dict(slots=18, magnets=20, envelopeR=172.5, shellR=162.0, boreR=155.0, rotorR=158.0,
          magnetIn=100.0, magnetOut=150.0, shoe=27.0, gap=1.0, magnet=6.0, yoke=8.0,
          shaftR=30.0, outR=24.0, face=61.5)
# design/unitate-propulsie-spate/model.mjs (GEAR): i = 1 + 72/24 = 4, modul 3
GEAR = dict(Zs=24, Zp=24, Zr=72, planets=3, m=3.0, face=40.0, centre=72.0)
# design/modul-baterie/model.mjs (LAYOUT, CELL)
CELL = dict(d=21.55, h=70.15)
MOD = dict(L=760.0, W=212.0, H=82.0, rows=10, perRow=31, pitch=22.4, rowPitch=22.4 * math.sin(math.pi / 3),
           u0=26.4, v0=18.7, floor=3.0, bottomBar=8.0, lowerTop=22.0, upperBottom=64.0, upperTop=80.4,
           topBar=82.0, endPlate=10.0)
# design/pachet-baterie/model.mjs (GEOM × 4 mm) + design/grup-propulsie (PACK.size 2340 × 1712 × 140)
PACK = dict(L=2340.0, W=1712.0, H=140.0, rows=10, slot=216.0, cross=12.0, lane=40.0, channel=64.0,
            endGap=4.0, wall=16.0, floor=12.0, sillH=96.0, lidH=32.0, ground=130.0)
# design/grup-propulsie/model.mjs (CAR, TYRE): ampatament 3040, ecartamente 1680 / 1650, 265/35 R21, 305/30 R21
CAR = dict(wheelbase=3040.0, trackF=1680.0, trackR=1650.0, rim=21 * 25.4 / 2,
           tyreF=dict(w=265.0, r=(21 * 25.4 + 2 * 265 * 0.35) / 2), tyreR=dict(w=305.0, r=(21 * 25.4 + 2 * 305 * 0.30) / 2),
           ground=130.0)


# ============================================================================================ scenă
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = "METRIC"
    return sc


# ============================================================================================ materiale
def _nodes(m):
    return m.node_tree.nodes, m.node_tree.links


def _P(m):
    return m.node_tree.nodes["Principled BSDF"]


def principled(name, base, metal=0.0, rough=0.5, aniso=0.0, coat=0.0, coat_rough=0.03, spec=0.5,
               emis=None, emis_str=0.0, transmission=0.0, ior=1.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = _P(m)
    p.inputs["Base Color"].default_value = (*base, 1.0)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    p.inputs["Anisotropic"].default_value = aniso
    p.inputs["Coat Weight"].default_value = coat
    p.inputs["Coat Roughness"].default_value = coat_rough
    p.inputs["Specular IOR Level"].default_value = spec
    p.inputs["IOR"].default_value = ior
    p.inputs["Transmission Weight"].default_value = transmission
    if emis is not None:
        p.inputs["Emission Color"].default_value = (*emis, 1.0)
        p.inputs["Emission Strength"].default_value = emis_str
    return m


def _objco(m):
    n, _ = _nodes(m)
    tc = n.new("ShaderNodeTexCoord")
    return tc.outputs["Object"]


def _radius(m):
    """Distanța față de axa z a obiectului (pentru urme de strunjire)."""
    n, l = _nodes(m)
    sep = n.new("ShaderNodeSeparateXYZ")
    l.new(_objco(m), sep.inputs[0])
    cmb = n.new("ShaderNodeCombineXYZ")
    l.new(sep.outputs[0], cmb.inputs[0])
    l.new(sep.outputs[1], cmb.inputs[1])
    ln = n.new("ShaderNodeVectorMath")
    ln.operation = "LENGTH"
    l.new(cmb.outputs[0], ln.inputs[0])
    return ln.outputs["Value"]


def _bump_into(m, height_socket, strength, distance=0.0002):
    n, l = _nodes(m)
    p = _P(m)
    bp = n.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = strength
    bp.inputs["Distance"].default_value = distance
    l.new(height_socket, bp.inputs["Height"])
    if p.inputs["Normal"].is_linked:  # înlănțuie cu bump-ul existent
        l.new(p.inputs["Normal"].links[0].from_socket, bp.inputs["Normal"])
    l.new(bp.outputs["Normal"], p.inputs["Normal"])
    return bp


def _rough_from(m, fac_socket, lo, hi):
    n, l = _nodes(m)
    mr = n.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = lo
    mr.inputs["To Max"].default_value = hi
    l.new(fac_socket, mr.inputs["Value"])
    l.new(mr.outputs["Result"], _P(m).inputs["Roughness"])


def lathe_marks(m, period_mm=0.45, strength=0.18, rough_lo=None, rough_hi=None):
    """Urme concentrice de strunjire (zgomot 1D pe rază) + tangentă circumferențială pentru anizotropie."""
    n, l = _nodes(m)
    p = _P(m)
    r = _radius(m)
    mul = n.new("ShaderNodeMath"); mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = 1.0 / (period_mm * S)
    l.new(r, mul.inputs[0])
    nz = n.new("ShaderNodeTexNoise"); nz.noise_dimensions = "1D"
    nz.inputs["Scale"].default_value = 1.0
    nz.inputs["Detail"].default_value = 2.0
    l.new(mul.outputs[0], nz.inputs["W"])
    _bump_into(m, nz.outputs["Fac"], strength, 0.00008)
    # benzi largi de rugozitate (treceri diferite ale cuțitului)
    mul2 = n.new("ShaderNodeMath"); mul2.operation = "MULTIPLY"
    mul2.inputs[1].default_value = 1.0 / (6.0 * S)
    l.new(r, mul2.inputs[0])
    nz2 = n.new("ShaderNodeTexNoise"); nz2.noise_dimensions = "1D"
    nz2.inputs["Scale"].default_value = 1.0
    nz2.inputs["Detail"].default_value = 1.0
    l.new(mul2.outputs[0], nz2.inputs["W"])
    r0 = p.inputs["Roughness"].default_value
    _rough_from(m, nz2.outputs["Fac"], rough_lo if rough_lo is not None else max(0.02, r0 - 0.06),
                rough_hi if rough_hi is not None else r0 + 0.06)
    tg = n.new("ShaderNodeTangent"); tg.direction_type = "RADIAL"; tg.axis = "Z"
    l.new(tg.outputs["Tangent"], p.inputs["Tangent"])
    return m


def grain(m, scale=1500.0, strength=0.06, stretch=(1, 1, 1), rough_var=0.0, detail=6.0):
    """Granulație fină (turnat, sablat) sau periere (stretch mare pe o axă)."""
    n, l = _nodes(m)
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = stretch
    l.new(_objco(m), mp.inputs["Vector"])
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = scale
    nz.inputs["Detail"].default_value = detail
    l.new(mp.outputs["Vector"], nz.inputs["Vector"])
    _bump_into(m, nz.outputs["Fac"], strength)
    if rough_var > 0:
        r0 = _P(m).inputs["Roughness"].default_value
        _rough_from(m, nz.outputs["Fac"], max(0.0, r0 - rough_var), min(1.0, r0 + rough_var))
    return m


def tarnish(m, c_a, c_b, scale=40.0, r_a=0.2, r_b=0.4):
    """Variație de culoare / rugozitate cu zgomot mare (oxidare ușoară a cuprului, pete de turnare)."""
    n, l = _nodes(m)
    p = _P(m)
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = scale
    nz.inputs["Detail"].default_value = 4.0
    nz.inputs["Roughness"].default_value = 0.6
    l.new(_objco(m), nz.inputs["Vector"])
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[1].position = 0.75
    ramp.color_ramp.elements[0].color = (*c_a, 1)
    ramp.color_ramp.elements[1].color = (*c_b, 1)
    l.new(nz.outputs["Fac"], ramp.inputs["Fac"])
    l.new(ramp.outputs["Color"], p.inputs["Base Color"])
    _rough_from(m, nz.outputs["Fac"], r_a, r_b)
    return m


def wave_lines(m, period_mm, axis="Y", strength=0.25, distortion=0.0):
    """Linii paralele (laminare SMC, spire) în spațiul obiectului."""
    n, l = _nodes(m)
    wv = n.new("ShaderNodeTexWave")
    wv.wave_type = "BANDS"
    wv.bands_direction = axis
    wv.wave_profile = "SIN"
    # Blender: faza = coord * scale * 20  -> perioada = 2π / (20 · scale)
    wv.inputs["Scale"].default_value = TAU / (20.0 * period_mm * S)
    wv.inputs["Distortion"].default_value = distortion
    wv.inputs["Detail"].default_value = 0.0
    l.new(_objco(m), wv.inputs["Vector"])
    _bump_into(m, wv.outputs["Fac"], strength, 0.0002)
    return m


def carbon(name, tow_mm=6.0):
    m = principled(name, (0.02, 0.02, 0.022), metal=0.4, rough=0.34, aniso=0.8, coat=1.0, coat_rough=0.02)
    n, l = _nodes(m)
    p = _P(m)
    ck = n.new("ShaderNodeTexChecker")
    ck.inputs["Scale"].default_value = 1.0 / (tow_mm * S)
    ck.inputs["Color1"].default_value = (1, 1, 1, 1)
    ck.inputs["Color2"].default_value = (0, 0, 0, 1)
    l.new(_objco(m), ck.inputs["Vector"])
    tx = n.new("ShaderNodeTangent"); tx.direction_type = "RADIAL"; tx.axis = "Y"
    ty = n.new("ShaderNodeTangent"); ty.direction_type = "RADIAL"; ty.axis = "X"
    mx = n.new("ShaderNodeMix"); mx.data_type = "VECTOR"
    l.new(ck.outputs["Fac"], mx.inputs["Factor"])
    l.new(tx.outputs["Tangent"], mx.inputs[4])
    l.new(ty.outputs["Tangent"], mx.inputs[5])
    l.new(mx.outputs[1], p.inputs["Tangent"])
    cr = n.new("ShaderNodeMix"); cr.data_type = "RGBA"
    cr.inputs[6].default_value = (0.010, 0.010, 0.012, 1)
    cr.inputs[7].default_value = (0.030, 0.030, 0.034, 1)
    l.new(ck.outputs["Fac"], cr.inputs["Factor"])
    l.new(cr.outputs[2], p.inputs["Base Color"])
    return m


def tread(m, count=96, strength=0.9):
    """Model de banda de rulare: benzi după unghiul din jurul axei z a obiectului (anvelopa)."""
    n, l = _nodes(m)
    sep = n.new("ShaderNodeSeparateXYZ")
    l.new(_objco(m), sep.inputs[0])
    at = n.new("ShaderNodeMath"); at.operation = "ARCTAN2"
    l.new(sep.outputs[1], at.inputs[0]); l.new(sep.outputs[0], at.inputs[1])
    mul = n.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; mul.inputs[1].default_value = count / TAU
    l.new(at.outputs[0], mul.inputs[0])
    # deplasare în unghi după z (blocuri în săgeată)
    zz = n.new("ShaderNodeMath"); zz.operation = "ABSOLUTE"
    l.new(sep.outputs[2], zz.inputs[0])
    zm = n.new("ShaderNodeMath"); zm.operation = "MULTIPLY"; zm.inputs[1].default_value = 6.0
    l.new(zz.outputs[0], zm.inputs[0])
    add = n.new("ShaderNodeMath"); add.operation = "ADD"
    l.new(mul.outputs[0], add.inputs[0]); l.new(zm.outputs[0], add.inputs[1])
    fr = n.new("ShaderNodeMath"); fr.operation = "FRACT"
    l.new(add.outputs[0], fr.inputs[0])
    st = n.new("ShaderNodeMath"); st.operation = "GREATER_THAN"; st.inputs[1].default_value = 0.82
    l.new(fr.outputs[0], st.inputs[0])
    inv = n.new("ShaderNodeMath"); inv.operation = "SUBTRACT"; inv.inputs[0].default_value = 1.0
    l.new(st.outputs[0], inv.inputs[1])
    _bump_into(m, inv.outputs[0], strength, 0.002)
    return m


def build_materials(glow=True):
    M = {}
    # --- aluminiu
    M["alu_strunjit"] = lathe_marks(principled("Al_strunjit", (0.86, 0.87, 0.88), 1.0, 0.16, aniso=0.55))
    M["alu_turnat"] = grain(principled("Al_turnat_sablat", (0.70, 0.71, 0.72), 1.0, 0.36), 2600, 0.10, rough_var=0.05)
    M["alu_periat"] = grain(principled("Al_periat", (0.80, 0.81, 0.82), 1.0, 0.24, aniso=0.6), 700, 0.04,
                            stretch=(1, 80, 1))
    M["alu_periat_x"] = grain(principled("Al_periat_x", (0.80, 0.81, 0.82), 1.0, 0.26, aniso=0.6), 700, 0.04,
                              stretch=(80, 1, 1))
    M["alu_grafit"] = grain(principled("Al_anodizat_grafit", (0.06, 0.062, 0.068), 1.0, 0.34, aniso=0.2), 2200, 0.05,
                            rough_var=0.04)
    M["alu_taiat"] = grain(principled("Al_fata_taiata", (0.92, 0.92, 0.93), 1.0, 0.10, aniso=0.4), 900, 0.03,
                           stretch=(1, 60, 1))
    # --- oțel
    M["otel_strunjit"] = lathe_marks(principled("Otel_strunjit", (0.66, 0.66, 0.67), 1.0, 0.22, aniso=0.6))
    M["otel_dantura"] = grain(principled("Otel_dantura_rectificata", (0.60, 0.60, 0.61), 1.0, 0.24, aniso=0.5),
                              1200, 0.03, stretch=(1, 1, 60))
    M["otel_negru"] = grain(principled("Otel_brunat", (0.03, 0.03, 0.033), 1.0, 0.32), 2000, 0.04)
    M["surub"] = principled("Surub_zincat", (0.55, 0.56, 0.58), 1.0, 0.28)
    M["surub_negru"] = principled("Surub_negru", (0.025, 0.025, 0.028), 0.9, 0.30)
    M["nichel"] = grain(principled("Nichel", (0.66, 0.64, 0.60), 1.0, 0.20), 1500, 0.02)
    # --- cupru
    M["cupru_bobina"] = tarnish(wave_lines(principled("Cupru_bobina", (0.93, 0.48, 0.28), 1.0, 0.22, coat=0.6,
                                                      coat_rough=0.05), 0.5, "Z", 0.06),
                                (0.95, 0.50, 0.30), (0.62, 0.26, 0.13), scale=35, r_a=0.18, r_b=0.36)
    M["cupru_bara"] = tarnish(grain(principled("Cupru_bara", (0.94, 0.55, 0.36), 1.0, 0.2), 900, 0.03,
                                    stretch=(60, 1, 1)), (0.96, 0.56, 0.38), (0.72, 0.36, 0.22), 20, 0.16, 0.32)
    M["cupru_cositorit"] = principled("Cupru_cositorit", (0.80, 0.80, 0.78), 1.0, 0.28)
    # --- magneți și fier
    M["magnet_N"] = grain(principled("NdFeB_N_nichelat", (0.80, 0.78, 0.74), 1.0, 0.30), 1800, 0.02)
    M["magnet_S"] = grain(principled("NdFeB_S_epoxi", (0.022, 0.023, 0.026), 0.3, 0.40),
                          1800, 0.02)
    M["smc"] = wave_lines(grain(principled("SMC_miez", (0.075, 0.077, 0.082), 0.75, 0.42), 3500, 0.08, rough_var=0.06),
                          0.7, "Y", 0.15)
    # --- plastice, compozite
    M["compozit_negru"] = grain(principled("Compozit_negru_satinat", (0.010, 0.010, 0.011), 0.0, 0.48, spec=0.38),
                                1600, 0.06, rough_var=0.06)
    M["plastic_negru"] = grain(principled("Plastic_negru", (0.014, 0.014, 0.016), 0.0, 0.36), 2400, 0.03)
    M["colivie"] = grain(principled("Colivie_PEEK", (0.62, 0.62, 0.60), 0.0, 0.40, spec=0.4), 2000, 0.04)
    M["fildes"] = grain(principled("Izolatie_fildes", (0.80, 0.72, 0.52), 0.0, 0.45), 1500, 0.04)
    # portocaliul HV: sub AgX, un portocaliu „pur” (0.8, 0.08, 0) iese roșu-somon; (0.85, 0.2, 0.02) iese portocaliu
    M["portocaliu"] = grain(principled("HV_portocaliu", (0.85, 0.20, 0.02), 0.0, 0.40, coat=0.25, coat_rough=0.2,
                                       spec=0.45), 2500, 0.02)
    M["cablu_hv"] = grain(principled("Cablu_HV", (0.85, 0.22, 0.02), 0.0, 0.46, coat=0.2, coat_rough=0.3), 800,
                          0.05, stretch=(1, 1, 30))
    M["cauciuc"] = grain(principled("Cauciuc", (0.022, 0.022, 0.024), 0.0, 0.62), 3000, 0.06)
    M["anvelopa"] = tread(principled("Anvelopa", (0.025, 0.025, 0.027), 0.0, 0.58), 96, 0.7)
    M["carbon"] = carbon("Fibra_carbon")
    M["pcb"] = grain(principled("PCB_verde", (0.006, 0.045, 0.022), 0.0, 0.30, coat=0.8, coat_rough=0.12), 2500, 0.02)
    M["cip"] = principled("Cip_epoxi", (0.018, 0.018, 0.02), 0.0, 0.42)
    M["aur"] = principled("Aur_pad", (1.0, 0.72, 0.36), 1.0, 0.2)
    M["ceramic"] = principled("Ceramic", (0.86, 0.85, 0.82), 0.0, 0.35)
    M["condensator"] = grain(principled("Condensator_film", (0.05, 0.05, 0.056), 0.0, 0.34, coat=0.2), 1400, 0.03)
    M["modul_sic"] = grain(principled("Modul_SiC_carcasa", (0.11, 0.115, 0.12), 0.0, 0.46), 1800, 0.04)
    M["rosu"] = principled("Etrier_rosu", (0.42, 0.012, 0.01), 0.0, 0.22, coat=1.0, coat_rough=0.03)
    M["galben"] = principled("Eticheta_galbena", (0.9, 0.62, 0.0), 0.0, 0.4)
    M["alb"] = principled("Plastic_alb", (0.78, 0.78, 0.76), 0.0, 0.4)
    # --- baterie
    # mantaua termocontractabilă e semi-lucioasă: lacul complet (coat 1, 0.06) reflecta banda de contur ca o elipsă
    M["manta"] = grain(principled("Manta_celula_PVC", (0.012, 0.075, 0.20), 0.0, 0.32, coat=0.45, coat_rough=0.16),
                       900, 0.02, stretch=(1, 1, 8))
    M["izolator_celula"] = principled("Inel_izolator", (0.80, 0.78, 0.70), 0.0, 0.6)
    M["garnitura"] = principled("Garnitura_neagra", (0.02, 0.02, 0.022), 0.0, 0.5)
    M["fir_al"] = principled("Fir_Al_bond", (0.88, 0.88, 0.9), 1.0, 0.22)
    M["suport"] = grain(principled("Suport_celule_PC", (0.03, 0.032, 0.036), 0.0, 0.40), 2000, 0.03)
    M["capac_pachet"] = grain(principled("Capac_pachet_vopsit", (0.075, 0.078, 0.085), 0.6, 0.36, coat=0.3,
                                         coat_rough=0.12), 3000, 0.04)
    # celule luminoase (opțiunea „glow”): emisie cyan pe capetele celulelor
    glow_str = 3.0 if glow else 0.0
    M["glow"] = principled("Celula_glow", (0.05, 0.3, 0.6), 0.0, 0.3, emis=(0.12, 0.62, 1.0), emis_str=glow_str)
    M["manta_glow"] = principled("Manta_celula_glow", (0.015, 0.09, 0.22), 0.0, 0.3, coat=1.0, coat_rough=0.06,
                                 emis=(0.05, 0.35, 1.0), emis_str=0.4 if glow else 0.0)
    M["sticla_fumurie"] = principled("PC_fumuriu", (0.2, 0.22, 0.25), 0.0, 0.08, transmission=1.0, ior=1.45)
    # suportul superior al celulelor, translucid și luminat din interior (doar în varianta „glow”)
    M["suport_glow"] = principled("Suport_celule_glow", (0.02, 0.06, 0.10), 0.0, 0.35, emis=(0.10, 0.55, 1.0),
                                  emis_str=0.22 if glow else 0.0)
    # varianta „glow” a barelor de sus: rețeaua de benzi luminează cyan (citirea „tehnologică” din 6.webp)
    M["bara_glow"] = principled("Bara_glow", (0.3, 0.6, 0.8), 0.5, 0.3, emis=(0.10, 0.58, 1.0),
                                emis_str=1.4 if glow else 0.0)
    M["capac_celula"] = grain(principled("Capac_plus_nichel", (0.78, 0.76, 0.72), 1.0, 0.18), 3000, 0.03)
    M["hartie_izolatoare"] = grain(principled("Inel_hartie_izolatoare", (0.86, 0.80, 0.62), 0.0, 0.55), 4000, 0.06)
    M["polimer_gri"] = grain(principled("Polimer_PA66_GF", (0.10, 0.105, 0.11), 0.0, 0.45), 2600, 0.04,
                             rough_var=0.05)
    M["mica"] = grain(principled("Placa_mica", (0.30, 0.26, 0.20), 0.2, 0.35, coat=0.3), 900, 0.05)
    M["jante"] = grain(principled("Janta_argintie", (0.62, 0.63, 0.65), 1.0, 0.22, coat=1.0, coat_rough=0.04), 2500,
                       0.02)
    M["janta_neagra"] = principled("Janta_grafit", (0.035, 0.036, 0.04), 1.0, 0.30, coat=1.0, coat_rough=0.03)
    M["disc_frana"] = lathe_marks(principled("Disc_frana_fonta", (0.42, 0.42, 0.43), 1.0, 0.30, aniso=0.5),
                                  0.35, 0.1)
    M["vopsea_sasiu"] = grain(principled("Sasiu_vopsit_satinat", (0.10, 0.105, 0.115), 0.6, 0.38, coat=0.4,
                                         coat_rough=0.15), 3000, 0.03)
    M["arc"] = principled("Arc_vopsit", (0.75, 0.04, 0.02), 0.2, 0.3, coat=1.0, coat_rough=0.05)
    M["ferita"] = grain(principled("Ferita", (0.06, 0.06, 0.062), 0.2, 0.55), 3000, 0.05)
    M["cablu_negru"] = grain(principled("Cablu_negru", (0.02, 0.02, 0.022), 0.0, 0.5), 600, 0.04, stretch=(1, 1, 30))
    M["cablu_alb"] = principled("Cablu_alb", (0.7, 0.7, 0.68), 0.0, 0.45)
    return M


# ============================================================================================ geometrie 2D
def circle(r, n, a0=0.0):
    return [(r * math.cos(a0 + TAU * k / n), r * math.sin(a0 + TAU * k / n)) for k in range(n)]


def rrect(w, h, r, seg=6):
    """Dreptunghi rotunjit CCW centrat în origine."""
    r = max(0.01, min(r, w / 2 - 0.01, h / 2 - 0.01))
    pts = []
    for cx, cy, a in ((w / 2 - r, -h / 2 + r, -90), (w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90),
                      (-w / 2 + r, -h / 2 + r, 180)):
        for k in range(seg + 1):
            t = math.radians(a + 90.0 * k / seg)
            pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return pts


def round_poly(pts, radius, seg=6):
    """Rotunjește colțurile unui poligon 2D închis. radius: valoare sau listă pe vârf (0 = colț ascuțit)."""
    n = len(pts)
    rads = list(radius) if isinstance(radius, (list, tuple)) else [radius] * n
    out = []
    for i in range(n):
        p = Vector(pts[i]); a = Vector(pts[i - 1]); b = Vector(pts[(i + 1) % n])
        r = rads[i]
        d1, d2 = a - p, b - p
        l1, l2 = d1.length, d2.length
        if r <= 0 or l1 < 1e-9 or l2 < 1e-9:
            out.append((p.x, p.y)); continue
        d1.normalize(); d2.normalize()
        ang = math.acos(max(-1.0, min(1.0, d1.dot(d2))))
        if ang > math.pi - 1e-3 or ang < 1e-3:
            out.append((p.x, p.y)); continue
        t = r / math.tan(ang / 2)
        tmax = 0.48 * min(l1, l2)
        if t > tmax:
            t = tmax; r = t * math.tan(ang / 2)
        c = p + (d1 + d2).normalized() * (r / math.sin(ang / 2))
        A, B = p + d1 * t, p + d2 * t
        a0 = math.atan2(A.y - c.y, A.x - c.x); a1 = math.atan2(B.y - c.y, B.x - c.x)
        da = a1 - a0
        while da > math.pi: da -= TAU
        while da < -math.pi: da += TAU
        for k in range(seg + 1):
            aa = a0 + da * k / seg
            out.append((c.x + r * math.cos(aa), c.y + r * math.sin(aa)))
    return out


def offset_sharp(pts, d):
    """Decalaj cu colțuri în unghi (miter) al unui poligon CCW (d > 0 spre exterior)."""
    n = len(pts)
    out = []
    for i in range(n):
        p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
        e1, e2 = (p1 - p0).normalized(), (p2 - p1).normalized()
        n1, n2 = Vector((e1.y, -e1.x)), Vector((e2.y, -e2.x))
        nm = (n1 + n2).normalized()
        out.append(tuple(p1 + nm * (d / max(0.25, nm.dot(n1)))))
    return out


def ccw(pts):
    a = 0.0
    for i in range(len(pts)):
        x0, y0 = pts[i - 1]; x1, y1 = pts[i]
        a += x0 * y1 - x1 * y0
    return pts if a > 0 else pts[::-1]


def sector(r0, r1, half, n=16, a0=0.0):
    outer = [(r1 * math.cos(a0 - half + 2 * half * k / n), r1 * math.sin(a0 - half + 2 * half * k / n)) for k in range(n + 1)]
    inner = [(r0 * math.cos(a0 + half - 2 * half * k / n), r0 * math.sin(a0 + half - 2 * half * k / n)) for k in range(n + 1)]
    return outer + inner


def toothed(n, r_tip, r_root, phase=0.0, per=14, tip=0.22, root=0.30):
    """Contur de roată dințată (CCW). Pentru dantură interioară r_tip < r_root."""
    pts = []
    lo, hi = tip / 2.0, 0.5 - root / 2.0
    for k in range(n):
        for s in range(per):
            t = s / per
            d = min(t, 1.0 - t)
            if d <= lo:
                r = r_tip
            elif d >= hi:
                r = r_root
            else:
                u = (d - lo) / (hi - lo)
                r = r_tip + (r_root - r_tip) * (1 - math.cos(u * math.pi / 2)) ** 0.9  # flanc evolventic aproximat
            a = phase + TAU * (k + t) / n
            pts.append((r * math.cos(a), r * math.sin(a)))
    return pts


# ============================================================================================ bmesh (mm)
def lathe(bm, prof, seg=96, mi=0, a0=0.0):
    """Revoluția unui profil (r, z) închis în jurul lui z. mi: indice de material sau listă pe segment."""
    rings = []
    for r, z in prof:
        if r < 1e-6:
            rings.append([bm.verts.new((0.0, 0.0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(a0 + TAU * k / seg), r * math.sin(a0 + TAU * k / seg), z))
                          for k in range(seg)])
    faces = []
    n = len(prof)
    for i in range(n):
        A, B = rings[i], rings[(i + 1) % n]
        if len(A) == 1 and len(B) == 1:
            continue
        m_i = mi[i] if isinstance(mi, (list, tuple)) else mi
        for k in range(seg):
            k2 = (k + 1) % seg
            if len(A) == 1:
                f = bm.faces.new((A[0], B[k2], B[k]))
            elif len(B) == 1:
                f = bm.faces.new((A[k], A[k2], B[0]))
            else:
                f = bm.faces.new((A[k], A[k2], B[k2], B[k]))
            f.material_index = m_i
            faces.append(f)
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return [v for r in rings for v in r], faces


def rlathe(bm, prof, rad, seg=96, mi=0, fseg=4):
    """Profil cu colțuri rotunjite (rad: valoare sau listă); vârfurile de pe axă rămân ascuțite."""
    rads = list(rad) if isinstance(rad, (list, tuple)) else [rad] * len(prof)
    rads = [0.0 if prof[i][0] < 1e-6 else rads[i] for i in range(len(prof))]
    mis = None
    if isinstance(mi, (list, tuple)):  # materialul pe segment se propagă la punctele rotunjirii
        mis = []
        for i in range(len(prof)):
            cnt = 1 if rads[i] <= 0 else fseg + 1
            mis += [mi[i - 1]] * (cnt - 1) + [mi[i]]
    pts = round_poly(prof, rads, fseg)
    return lathe(bm, pts, seg, mis if mis else mi)


def prism(bm, pts, z0, z1, mi=0):
    b = [bm.verts.new((x, y, z0)) for x, y in pts]
    t = [bm.verts.new((x, y, z1)) for x, y in pts]
    n = len(pts)
    faces = [bm.faces.new(b[::-1]), bm.faces.new(t)]
    for i in range(n):
        j = (i + 1) % n
        faces.append(bm.faces.new((b[i], b[j], t[j], t[i])))
    for f in faces:
        f.material_index = mi
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return b + t, faces


def layered_prism(bm, pts, z0, z1, layers=1, twist=0.0, mi=0):
    """Prismă cu straturi pe z și răsucire (dantură elicoidală)."""
    rings = []
    for s in range(layers + 1):
        z = z0 + (z1 - z0) * s / layers
        a = twist * s / layers
        ca, sa = math.cos(a), math.sin(a)
        rings.append([bm.verts.new((x * ca - y * sa, x * sa + y * ca, z)) for x, y in pts])
    n = len(pts)
    faces = [bm.faces.new(rings[0][::-1]), bm.faces.new(rings[-1])]
    for s in range(layers):
        A, B = rings[s], rings[s + 1]
        for i in range(n):
            j = (i + 1) % n
            faces.append(bm.faces.new((A[i], A[j], B[j], B[i])))
    for f in faces:
        f.material_index = mi
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return [v for r in rings for v in r], faces


def ring_prism(bm, outer, inner, z0, z1, mi=0, layers=1, twist=0.0):
    assert len(outer) == len(inner)
    n = len(outer)
    R = []
    for s in range(layers + 1):
        z = z0 + (z1 - z0) * s / layers
        a = twist * s / layers
        ca, sa = math.cos(a), math.sin(a)
        R.append(([bm.verts.new((x * ca - y * sa, x * sa + y * ca, z)) for x, y in outer],
                  [bm.verts.new((x * ca - y * sa, x * sa + y * ca, z)) for x, y in inner]))
    faces = []
    for i in range(n):
        j = (i + 1) % n
        ob, ib = R[0]; ot, it = R[-1]
        faces.append(bm.faces.new((ot[i], ot[j], it[j], it[i])))
        faces.append(bm.faces.new((ob[j], ob[i], ib[i], ib[j])))
        for s in range(layers):
            o0, i0 = R[s]; o1, i1 = R[s + 1]
            faces.append(bm.faces.new((o0[i], o0[j], o1[j], o1[i])))
            faces.append(bm.faces.new((i0[j], i0[i], i1[i], i1[j])))
    for f in faces:
        f.material_index = mi
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return [v for pair in R for ring in pair for v in ring], faces


def box(bm, c, size, mi=0, r=0.0):
    cx, cy, cz = c
    sx, sy, sz = size
    if r > 0:
        pts = [(cx + x, cy + y) for x, y in rrect(sx, sy, r, 4)]
    else:
        pts = [(cx - sx / 2, cy - sy / 2), (cx + sx / 2, cy - sy / 2), (cx + sx / 2, cy + sy / 2), (cx - sx / 2, cy + sy / 2)]
    return prism(bm, pts, cz - sz / 2, cz + sz / 2, mi)


def cyl(bm, r, z0, z1, seg=32, mi=0, r1=None):
    return lathe(bm, [(0, z0), (r, z0), (r if r1 is None else r1, z1), (0, z1)], seg, mi)


def bar(bm, p, q, w, z0, z1, mi=0):
    """Nervură dreaptă de la p la q (2D), lățime w, între z0 și z1."""
    p, q = Vector(p), Vector(q)
    d = (q - p).normalized()
    nrm = Vector((-d.y, d.x)) * (w / 2)
    pts = [tuple(p - nrm), tuple(q - nrm), tuple(q + nrm), tuple(p + nrm)]
    return prism(bm, pts, z0, z1, mi)


def sweep(bm, path, section, closed=True, mi=0, z=0.0):
    """Mătură o secțiune (dn, dz) de-a lungul unui drum 2D (în planul z); dn = spre exteriorul drumului CCW."""
    n = len(path)
    rings = []
    for i in range(n):
        p = Vector(path[i])
        if closed or 0 < i < n - 1:
            e1 = (p - Vector(path[i - 1])).normalized()
            e2 = (Vector(path[(i + 1) % n]) - p).normalized()
        elif i == 0:
            e1 = e2 = (Vector(path[1]) - p).normalized()
        else:
            e1 = e2 = (p - Vector(path[i - 1])).normalized()
        n1, n2 = Vector((e1.y, -e1.x)), Vector((e2.y, -e2.x))
        nm = (n1 + n2).normalized()
        k = 1.0 / max(0.3, nm.dot(n1))
        rings.append([bm.verts.new((p.x + nm.x * dn * k, p.y + nm.y * dn * k, z + dz)) for dn, dz in section])
    m = len(section)
    faces = []
    for i in range(n if closed else n - 1):
        A, B = rings[i], rings[(i + 1) % n]
        for k in range(m):
            k2 = (k + 1) % m
            f = bm.faces.new((A[k], B[k], B[k2], A[k2]))
            f.material_index = mi
            faces.append(f)
    if not closed:
        for ring in (rings[0], rings[-1]):
            f = bm.faces.new(ring); f.material_index = mi; faces.append(f)
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return [v for r in rings for v in r], faces


def tube(bm, pts3, r, sides=8, mi=0, caps=True):
    """Tub (cablu, fir) de-a lungul unei polilinii 3D."""
    n = len(pts3)
    P = [Vector(p) for p in pts3]
    rings = []
    prev_nrm = None
    for i in range(n):
        if i == 0:
            t = (P[1] - P[0]).normalized()
        elif i == n - 1:
            t = (P[-1] - P[-2]).normalized()
        else:
            t = ((P[i + 1] - P[i]).normalized() + (P[i] - P[i - 1]).normalized()).normalized()
        if prev_nrm is None:
            ref = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
            nrm = t.cross(ref).normalized()
        else:
            nrm = (prev_nrm - t * prev_nrm.dot(t)).normalized()
        prev_nrm = nrm
        bin_ = t.cross(nrm)
        rings.append([bm.verts.new(P[i] + (nrm * math.cos(TAU * k / sides) + bin_ * math.sin(TAU * k / sides)) * r)
                      for k in range(sides)])
    faces = []
    for i in range(n - 1):
        A, B = rings[i], rings[i + 1]
        for k in range(sides):
            k2 = (k + 1) % sides
            f = bm.faces.new((A[k], A[k2], B[k2], B[k])); f.material_index = mi; faces.append(f)
    if caps:
        for ring in (rings[0], rings[-1]):
            f = bm.faces.new(ring); f.material_index = mi; faces.append(f)
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return [v for r in rings for v in r], faces


def xf(bm, verts, M):
    bmesh.ops.transform(bm, matrix=M, verts=verts)


def T(x=0.0, y=0.0, z=0.0):
    return Matrix.Translation((x, y, z))


def Rz(a):
    return Matrix.Rotation(a, 4, "Z")


def Rx(a):
    return Matrix.Rotation(a, 4, "X")


def Ry(a):
    return Matrix.Rotation(a, 4, "Y")


def bezier3(p0, p1, p2, p3, n=16):
    out = []
    for k in range(n + 1):
        t = k / n
        a, b, c, d = (1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3
        out.append(tuple(a * Vector(p0) + b * Vector(p1) + c * Vector(p2) + d * Vector(p3)))
    return out


# ============================================================================================ plase, obiecte
MESH_CACHE = {}
CUR_COLL = None


def finish(bm, name, mats, angle=32.0, bevel=None, bseg=3, bangle=32.0, smooth=True):
    """bmesh (mm) -> Mesh (m). Dacă bevel e dat, teșitura e aplicată direct în plasă (permite instanțierea)."""
    bmesh.ops.scale(bm, vec=(S, S, S), verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    if smooth:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(angle))
    if bevel:
        me = bake_bevel(me, bevel, bseg, bangle)
    return me


def bake_bevel(me, w_mm, seg, angle):
    tmp = bpy.data.objects.new("_tmp_bevel", me)
    bpy.context.scene.collection.objects.link(tmp)
    md = tmp.modifiers.new("Tesitura", "BEVEL")
    md.width = w_mm * S
    md.segments = seg
    md.limit_method = "ANGLE"
    md.angle_limit = math.radians(angle)
    md.harden_normals = True
    md.use_clamp_overlap = True
    md.miter_outer = "MITER_ARC"
    dg = bpy.context.evaluated_depsgraph_get()
    new = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    name = me.name
    bpy.data.objects.remove(tmp)
    bpy.data.meshes.remove(me)
    new.name = name
    return new


def cached(key, fn):
    """Fiecare plasă se construiește o dată; obiectele o împart (instanțe în Cycles)."""
    if key not in MESH_CACHE:
        MESH_CACHE[key] = fn()
    return MESH_CACHE[key]


def _place(o, parent, loc, rot):
    o.parent = parent
    o.location = Vector(loc) * S
    if rot is not None:
        o.rotation_mode = "QUATERNION"
        if isinstance(rot, Quaternion):
            o.rotation_quaternion = rot
        elif isinstance(rot, Matrix):
            o.rotation_quaternion = rot.to_quaternion()
        else:
            o.rotation_quaternion = Euler(rot).to_quaternion()


def _props(o, expl):
    o["explodare"] = [e * S for e in expl]
    o["asamblat"] = list(o.location)


def part(name, me, parent, loc=(0, 0, 0), rot=None, expl=(0, 0, 0)):
    o = bpy.data.objects.new(name, me)
    _place(o, parent, loc, rot)
    CUR_COLL.objects.link(o)
    _props(o, expl)
    return o


def empty(name, parent=None, loc=(0, 0, 0), rot=None, expl=(0, 0, 0), size=0.05, root=False):
    e = bpy.data.objects.new(name, None)
    e.empty_display_type = "PLAIN_AXES"
    e.empty_display_size = size
    _place(e, parent, loc, rot)
    CUR_COLL.objects.link(e)
    _props(e, expl)
    if root:
        e["factor_explodare"] = 0.0
    return e


def new_collection(name):
    global CUR_COLL
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    CUR_COLL = c
    return c


# ---------------------------------------------------------------------------------------- organe de asamblare
def mesh_cap_screw(M, r=4.0, h=5.0, n=1, positions=None, key=None):
    """Șuruburi cu cap cilindric și locaș hexagonal, capul spre +z, așezate pe z = 0 în pozițiile date."""
    def mk():
        bm = bmesh.new()
        for (x, y, z, a) in positions:
            vs, _ = rlathe(bm, [(0, h - 2.2), (r * 0.48, h - 2.2), (r * 0.48, h), (r, h), (r, 0), (0, 0)],
                           [0, 0, 0, 0.5, 0.3, 0], 20, 0, 2)
            hexr = r * 0.48
            # locașul hexagonal (fund întunecat)
            hv, _ = prism(bm, circle(hexr, 6, math.pi / 6), h - 2.0, h - 0.05, 1)
            xf(bm, vs + hv, T(x, y, z) @ Rz(a))
        return finish(bm, key, [M["surub_negru"], M["otel_negru"]], angle=40)
    return cached(key, mk)


def mesh_hex_bolts(M, af=10.0, h=5.0, positions=None, key=None, mat="surub"):
    def mk():
        bm = bmesh.new()
        for (x, y, z, a) in positions:
            vs, _ = cyl(bm, af * 0.95, 0, 1.0, 24)
            hv, _ = prism(bm, circle(af / math.sqrt(3), 6, math.pi / 6), 1.0, 1.0 + h)
            cv, _ = rlathe(bm, [(0, 1 + h), (af * 0.42, 1 + h), (af * 0.42, 2.6 + h), (0, 2.6 + h)], 0.4, 16)
            xf(bm, vs + hv + cv, T(x, y, z) @ Rz(a))
        return finish(bm, key, [M[mat]], angle=40, bevel=0.35, bseg=2)
    return cached(key, mk)


# ============================================================================================ (a) YASA YM720
LUG_ANGLES = [math.radians(15 + 30 * k) for k in range(12)]  # urechile flanșelor / bosajele carcasei


def lug_radius(a, r0=160.0, r1=177.0, half_mm=13.0, fall_mm=11.0, rc=169.0):
    """Raza conturului flanșei cu 12 urechi (racordare cosinusoidală)."""
    best = 0.0
    for c in LUG_ANGLES:
        d = abs((a - c + math.pi) % TAU - math.pi) * rc
        if d < half_mm:
            w = 1.0
        elif d < half_mm + fall_mm:
            w = 0.5 * (1 + math.cos(math.pi * (d - half_mm) / fall_mm))
        else:
            w = 0.0
        best = max(best, w)
    return r0 + (r1 - r0) * best


def mesh_end_plate(M):
    """Capacul spate (z negativ); capacul față e aceeași plasă rotită 180° în jurul lui x.
    Tavă prelucrată: butuc de rulment, perete, nervuri radiale și triangulate, inel exterior înalt,
    flanșă cu 12 urechi pentru șuruburi."""
    def mk():
        bm = bmesh.new()
        A, C = 0, 1  # 0 strunjit, 1 turnat
        # corpul (revoluție): butuc r 36..56 până la -70, perete -57..-48, inel exterior -66
        prof = [(37.0, -70.0), (57.0, -70.0), (57.0, -57.0), (139.0, -57.0), (146.0, -66.0), (161.0, -66.0),
                (161.0, -48.0), (37.0, -48.0)]
        rlathe(bm, prof, [0.8, 1.5, 4.0, 4.0, 1.5, 1.5, 0.8, 0.8], 128, [A, A, C, C, A, A, A, A], 4)
        # treapta interioară a butucului (locașul rulmentului)
        rlathe(bm, [(42.5, -60.0), (52.0, -60.0), (52.0, -47.0), (42.5, -47.0)], 0.6, 96, A)
        # inel intermediar al nervurilor
        rlathe(bm, [(98.0, -64.0), (104.0, -64.0), (104.0, -56.5), (98.0, -56.5)], [1.4, 1.4, 0, 0], 128, C)
        # nervuri radiale (12) și triangulate (24)
        for k in range(12):
            a = TAU * k / 12
            p = (54.0 * math.cos(a), 54.0 * math.sin(a))
            q = (150.0 * math.cos(a), 150.0 * math.sin(a))
            bar(bm, p, q, 4.5, -64.0, -56.5, C)
            for s in (-1, 1):
                b = a + s * TAU / 24
                p2 = (101.0 * math.cos(a), 101.0 * math.sin(a))
                q2 = (147.0 * math.cos(b), 147.0 * math.sin(b))
                bar(bm, p2, q2, 3.5, -63.0, -56.5, C)
                p3 = (56.0 * math.cos(b), 56.0 * math.sin(b))
                q3 = (101.0 * math.cos(a), 101.0 * math.sin(a))
                bar(bm, p3, q3, 3.5, -62.0, -56.5, C)
        # flanșa cu urechi
        n = 720
        outer = [(lug_radius(TAU * k / n) * math.cos(TAU * k / n), lug_radius(TAU * k / n) * math.sin(TAU * k / n))
                 for k in range(n)]
        inner = circle(150.0, n)
        ring_prism(bm, outer, inner, -57.0, -48.0, A)
        # bosaje pe urechi (fața exterioară)
        for a in LUG_ANGLES:
            vs, _ = rlathe(bm, [(0, -60.0), (8.5, -60.0), (10.5, -57.0), (0, -57.0)], [0, 0.8, 0, 0], 32, A)
            xf(bm, vs, T(169.0 * math.cos(a), 169.0 * math.sin(a), 0))
        return finish(bm, "Placa_capat", [M["alu_strunjit"], M["alu_turnat"]], angle=30, bevel=1.1, bseg=3,
                      bangle=28)
    return cached("placa_capat", mk)


def mesh_plate_screws(M):
    pos = [(169.0 * math.cos(a), 169.0 * math.sin(a), 0.0, a) for a in LUG_ANGLES]
    me = mesh_cap_screw(M, r=6.2, h=7.0, positions=pos, key="Suruburi_flansa")
    return me


def mesh_housing(M, terminal="conectori"):
    """Carcasa statorului: compozit negru, nervuri axiale de răcire, bosaje pentru șuruburi, cutia de borne
    la θ = 0 (+x), două racorduri de ulei în partea opusă."""
    def mk():
        bm = bmesh.new()
        rlathe(bm, [(155.0, -47.5), (166.0, -47.5), (166.0, 47.5), (155.0, 47.5)], 2.5, 144, 0)
        # brâu central (flanșa de montaj Ø345, compozit)
        rlathe(bm, [(165.0, -7.0), (171.5, -7.0), (171.5, 7.0), (165.0, 7.0)], [0, 1.5, 1.5, 0], 144, 0)
        # nervuri axiale
        for k in range(72):
            a = TAU * k / 72
            if any(abs((a - c + math.pi) % TAU - math.pi) < math.radians(5.5) for c in LUG_ANGLES):
                continue
            if abs((a + math.pi) % TAU - math.pi) < math.radians(29):
                continue  # locul cutiei de borne
            vs, _ = box(bm, (168.0, 0, 0), (7.0, 3.2, 80.0), 0)
            xf(bm, vs, Rz(a))
        # bosaje pentru șuruburile capacelor
        for a in LUG_ANGLES:
            vs, _ = rlathe(bm, [(0, -47.5), (9.5, -47.5), (9.5, 47.5), (0, 47.5)], [0, 1.2, 1.2, 0], 32, 0)
            xf(bm, vs, T(169.0 * math.cos(a), 169.0 * math.sin(a), 0))
        # cutia de borne (θ = 0, radial spre +x): secțiune rotunjită în planul y-z, extrudată pe x
        pts = rrect(150.0, 88.0, 14.0, 6)
        vs, _ = prism(bm, pts, 150.0, 198.0, 0)
        xf(bm, vs, Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))  # z->x, x->y, y->z
        # racorduri de ulei (bosaje)
        for a in (math.radians(150), math.radians(210)):
            vs, _ = rlathe(bm, [(0, 160.0), (12.0, 160.0), (12.0, 176.0), (0, 176.0)], [0, 1.5, 1.5, 0], 32, 0)
            xf(bm, vs, Rz(a) @ Ry(math.pi / 2))
        return finish(bm, "Carcasa_stator", [M["compozit_negru"]], angle=30, bevel=1.0, bseg=3)
    return cached("carcasa", mk)


def mesh_oil_fittings(M):
    def mk():
        bm = bmesh.new()
        for a in (math.radians(150), math.radians(210)):
            vs = []
            v, _ = prism(bm, circle(11.0, 6, math.pi / 6), 176.0, 186.0, 0); vs += v
            v, _ = rlathe(bm, [(0, 186.0), (7.0, 186.0), (7.0, 196.0), (8.2, 198.0), (6.0, 202.0), (8.2, 206.0),
                                (6.0, 210.0), (0, 210.0)], 0.3, 32, 0); vs += v
            v, _ = cyl(bm, 4.0, 209.0, 210.2, 24, 1); vs += v
            # prisma e construită pe z; se rotește radial
            xf(bm, vs, Rz(a) @ Ry(math.pi / 2))
        return finish(bm, "Racorduri_ulei", [M["alu_strunjit"], M["otel_negru"]], angle=35, bevel=0.4, bseg=2)
    return cached("racorduri_ulei", mk)


def mesh_hv_connectors(M):
    """Blocul cu 3 conectori HV portocalii (ca la YASA), pe fața cutiei de borne (x = 198)."""
    def mk():
        bm = bmesh.new()
        O, Mt, D = 0, 1, 2
        R = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # z->x
        allv = []
        v, _ = prism(bm, rrect(144.0, 80.0, 12.0, 6), 198.0, 210.0, O); allv += v
        for yy in (-46.0, 0.0, 46.0):
            vv = []
            v, _ = prism(bm, [(x + yy, y) for x, y in rrect(40.0, 40.0, 7.0, 4)], 210.0, 224.0, O); vv += v
            v, _ = rlathe(bm, [(11.0, 224.0), (16.5, 224.0), (16.5, 246.0), (15.0, 248.0), (11.5, 248.0),
                                (11.0, 244.0)], [0, 0.8, 1.5, 0.6, 0.4, 0.4], 48, O, 3)
            xf(bm, v, T(yy, 0, 0)); vv += v
            v, _ = cyl(bm, 11.2, 226.0, 244.5, 40, D)  # interior întunecat
            xf(bm, v, T(yy, 0, 0)); vv += v
            v, _ = rlathe(bm, [(0, 226.0), (3.2, 226.0), (3.2, 241.0), (2.4, 242.0), (0, 242.0)], 0.2, 20, Mt)
            xf(bm, v, T(yy, 0, 0)); vv += v
            v, _ = box(bm, (yy, 21.0, 232.0), (12.0, 6.0, 14.0), O, 1.5); vv += v  # zăvor
            allv += vv
        # șuruburi în colțurile blocului
        for x, y in ((-64, -32), (64, -32), (-64, 32), (64, 32), (-23, -32), (23, 32)):
            v, _ = rlathe(bm, [(0, 210.0), (4.0, 210.0), (4.0, 213.5), (0, 213.5)], [0, 0.6, 0.6, 0], 20, Mt)
            xf(bm, v, T(x, y, 0)); allv += v
        xf(bm, allv, R)
        return finish(bm, "Conectori_HV", [M["portocaliu"], M["alu_strunjit"], M["plastic_negru"]], angle=35,
                      bevel=0.8, bseg=3)
    return cached("conectori_hv", mk)


def mesh_bus_studs(M):
    """Variantă de borne: 3 prezoane cu piulițe pe izolatori (pentru unitatea cu invertor deasupra)."""
    def mk():
        bm = bmesh.new()
        R = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
        allv = []
        for yy in (-46.0, 0.0, 46.0):
            v, _ = rlathe(bm, [(0, 198.0), (14.0, 198.0), (14.0, 204.0), (10.0, 210.0), (0, 210.0)], 1.0, 32, 0)
            xf(bm, v, T(yy, 0, 0)); allv += v
            v, _ = cyl(bm, 5.0, 210.0, 232.0, 20, 1); xf(bm, v, T(yy, 0, 0)); allv += v
            v, _ = prism(bm, circle(9.0, 6, 0), 214.0, 222.0, 1); xf(bm, v, T(yy, 0, 0)); allv += v
        xf(bm, allv, R)
        return finish(bm, "Borne_prezoane", [M["plastic_negru"], M["cupru_cositorit"]], angle=35, bevel=0.4, bseg=2)
    return cached("borne_prezoane", mk)


def core_outline():
    """Miezul SMC al unui segment (trapez, axa radială = +x)."""
    t = math.tan(math.radians(10.0))
    hw = lambda r: r * t - 9.1
    return [(112.0, -hw(112.0)), (142.0, -hw(142.0)), (142.0, hw(142.0)), (112.0, hw(112.0))]


def mesh_core(M):
    def mk():
        bm = bmesh.new()
        core = core_outline()
        prism(bm, round_poly(core, 3.0, 4), -23.5, 23.5, 0)
        shoe = round_poly(offset_sharp(core, 1.8), 4.5, 5)
        prism(bm, shoe, 23.0, 27.0, 0)
        prism(bm, shoe, -27.0, -23.0, 0)
        return finish(bm, "Miez_SMC", [M["smc"]], angle=30, bevel=0.7, bseg=2)
    return cached("miez", mk)


def mesh_coil(M, turns=15, w=8.0, h=2.6, pitch=2.9):
    """Bobina concentrată din sârmă lată înfășurată pe cant: fiecare spiră e un tub cu secțiune
    dreptunghiulară rotunjită, deci spirele se văd pe flancuri."""
    def mk():
        bm = bmesh.new()
        path = round_poly(offset_sharp(core_outline(), 0.5 + w / 2), 3.0 + 0.5 + w / 2, 8)
        path = ccw(path)
        sec = round_poly([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)][::-1], 0.9, 3)
        z0 = -pitch * (turns - 1) / 2
        for t in range(turns):
            sweep(bm, path, sec, True, 0, z0 + t * pitch)
        return finish(bm, "Bobina", [M["cupru_bobina"]], angle=50)
    return cached("bobina", mk)


def mesh_stator_hub(M):
    def mk():
        bm = bmesh.new()
        rlathe(bm, [(42.5, -22.0), (60.0, -22.0), (66.0, -16.0), (96.0, -16.0), (104.0, -20.0), (110.0, -20.0),
                    (110.0, 20.0), (104.0, 20.0), (96.0, 16.0), (66.0, 16.0), (60.0, 22.0), (42.5, 22.0)],
               [0.5, 1.0, 3.0, 3.0, 1.0, 1.0, 1.0, 1.0, 3.0, 3.0, 1.0, 0.5], 128, 0, 3)
        return finish(bm, "Butuc_stator", [M["alu_strunjit"]], angle=30)
    return cached("butuc", mk)


def mesh_bearing(M):
    """Rulment radial cu bile (6912-ish), lățime 13, centrat pe z = 0."""
    def mk():
        bm = bmesh.new()
        rlathe(bm, [(38.4, -6.5), (42.5, -6.5), (42.5, 6.5), (38.4, 6.5)], 0.6, 96, 0)
        rlathe(bm, [(30.0, -6.5), (34.0, -6.5), (34.0, 6.5), (30.0, 6.5)], 0.6, 96, 0)
        rlathe(bm, [(33.8, -6.0), (38.6, -6.0), (38.6, 6.0), (33.8, 6.0)], 0.3, 96, 1)
        return finish(bm, "Rulment", [M["otel_strunjit"], M["garnitura"]], angle=30)
    return cached("rulment", mk)


def mesh_ivory_ring(M):
    def mk():
        bm = bmesh.new()
        rlathe(bm, [(152.6, -29.0), (155.0, -29.0), (155.0, 29.0), (152.6, 29.0)], 0.5, 160, 0)
        return finish(bm, "Inel_izolatie", [M["fildes"]], angle=30)
    return cached("inel_fildes", mk)


def mesh_rotor_carrier(M):
    """Discul-suport al rotorului (oțel prelucrat), orientat spre +z (rotorul față)."""
    def mk():
        bm = bmesh.new()
        prof = [(30.0, 25.0), (58.0, 25.0), (58.0, 34.0), (150.6, 34.0), (150.6, 28.3), (158.0, 28.3),
                (158.0, 42.0), (66.0, 42.0), (66.0, 54.0), (30.0, 54.0)]
        rlathe(bm, prof, [0.6, 1.0, 3.5, 0.4, 0.6, 1.2, 1.5, 4.0, 1.2, 0.6], 160, 0, 4)
        # canelura interioară a butucului (dinți mici)
        return finish(bm, "Rotor_disc", [M["otel_strunjit"]], angle=30)
    return cached("rotor_disc", mk)


def mesh_rotor_screws(M):
    pos = [(46.0 * math.cos(TAU * k / 8), 46.0 * math.sin(TAU * k / 8), 54.0, TAU * k / 8) for k in range(8)]
    return mesh_cap_screw(M, r=4.2, h=4.5, positions=pos, key="Suruburi_rotor")


def mesh_magnet_ring(M):
    """Inelul de magneți (z 28..34): colivie deschisă la culoare cu 20 de spițe + 20 de magneți N/S alternanți."""
    def mk():
        bm = bmesh.new()
        n = 20
        ring_prism(bm, circle(151.0, 200), circle(147.6, 200), 28.0, 34.0, 0)
        ring_prism(bm, circle(100.6, 160), circle(96.5, 160), 28.0, 34.0, 0)
        for k in range(n):
            a = TAU * (k + 0.5) / n
            bar(bm, (98.0 * math.cos(a), 98.0 * math.sin(a)), (149.5 * math.cos(a), 149.5 * math.sin(a)), 3.0,
                28.0, 34.0, 0)
        for k in range(n):
            a = TAU * k / n
            half = math.pi / n - 0.02
            pts = []
            for i in range(13):
                t = -half + 2 * half * i / 12 + 2.1 / 147.0 * (1 if i == 0 else (-1 if i == 12 else 0))
                pts.append((147.0 * math.cos(t), 147.0 * math.sin(t)))
            for i in range(13):
                t = half - 2 * half * i / 12 - 2.1 / 101.0 * (1 if i == 0 else (-1 if i == 12 else 0))
                pts.append((101.2 * math.cos(t), 101.2 * math.sin(t)))
            pts = round_poly(ccw(pts), [2.0] * len(pts), 3)
            vs, _ = prism(bm, pts, 28.4, 33.6, 1 + (k % 2))
            xf(bm, vs, Rz(a))
        return finish(bm, "Inel_magneti", [M["colivie"], M["magnet_N"], M["magnet_S"]], angle=30, bevel=0.6, bseg=2)
    return cached("inel_magneti", mk)


def mesh_shaft(M):
    def mk():
        bm = bmesh.new()
        rlathe(bm, [(16.0, -46.0), (30.0, -46.0), (30.0, 46.0), (24.0, 48.0), (24.0, 60.0), (21.6, 61.5),
                    (21.6, 86.0), (16.0, 86.0)], [0.5, 1.0, 1.5, 0.8, 0.8, 0.5, 0.8, 0.5], 96, 0, 3)
        # canelura exterioară (24 de dinți) pe capătul de ieșire
        out = toothed(24, 24.2, 21.4, 0.0, 10, 0.34, 0.30)
        inn = circle(21.0, len(out))
        ring_prism(bm, out, inn, 62.0, 85.0, 1)
        return finish(bm, "Arbore", [M["otel_strunjit"], M["otel_dantura"]], angle=35, bevel=0.35, bseg=2)
    return cached("arbore", mk)


def mesh_seal(M):
    def mk():
        bm = bmesh.new()
        rlathe(bm, [(24.6, -70.0), (37.0, -70.0), (37.0, -63.0), (24.6, -63.0)], [0.5, 0.8, 0.8, 1.5], 96, 0)
        rlathe(bm, [(30.0, -70.6), (35.0, -70.6), (35.0, -70.0), (30.0, -70.0)], 0.2, 96, 1)
        return finish(bm, "Simering", [M["cauciuc"], M["otel_strunjit"]], angle=35)
    return cached("simering", mk)


def mesh_resolver_cap(M):
    def mk():
        bm = bmesh.new()
        rlathe(bm, [(0, -75.0), (34.0, -75.0), (40.0, -71.0), (40.0, -69.5), (0, -69.5)], [0, 2.0, 1.0, 0.5, 0], 96, 0)
        for k in range(6):
            a = TAU * k / 6 + 0.3
            vs, _ = rlathe(bm, [(0, -78.0), (3.5, -78.0), (3.5, -75.0), (0, -75.0)], [0, 0.6, 0.6, 0], 20, 1)
            xf(bm, vs, T(31.0 * math.cos(a), 31.0 * math.sin(a), 0))
        return finish(bm, "Capac_rezolver", [M["alu_grafit"], M["surub_negru"]], angle=35)
    return cached("capac_rezolver", mk)


# explodarea motorului (mm, de-a lungul axei z a motorului): centrele țintă la factor 1
MOTOR_EXPL = dict(placaS=-470.0, rotorS=-345.0, magnetiS=-235.0, stator=-95.0, carcasa=40.0,
                  magnetiF=150.0, rotorF=262.0, arbore=375.0, placaF=490.0)


def build_ym720(parent, tag, loc=(0, 0, 0), rot=None, expl=(0, 0, 0), terminal="conectori", M=None):
    """Motorul în cadrul lui local: z = axa (s = 0 în planul median al statorului), +x = spre cutia de borne."""
    root = empty(tag, parent, loc, rot, expl, size=0.2, root=True)
    root["ansamblu"] = "YASA YM720 — motor sincron cu magneți permanenți și flux axial (stator segmentat, fără jug)"
    root["date"] = "350 kW / 700 N·m vârf (30 s), 180 kW / 350 N·m continuu, 10 000 rot/min, 33 kg, Ø345 × 123 mm"
    E = MOTOR_EXPL
    flip = Euler((math.pi, 0, 0))  # z -> -z (y -> -y)
    # capace
    pS = part(f"{tag}_Capac_spate", mesh_end_plate(M), root, expl=(0, 0, E["placaS"]))
    part(f"{tag}_Capac_spate_suruburi", mesh_plate_screws(M), pS, loc=(0, 0, -57.0), rot=flip)
    part(f"{tag}_Capac_rezolver", mesh_resolver_cap(M), pS)
    pF = part(f"{tag}_Capac_fata", mesh_end_plate(M), root, rot=flip, expl=(0, 0, E["placaF"]))
    part(f"{tag}_Capac_fata_suruburi", mesh_plate_screws(M), pF, loc=(0, 0, -57.0), rot=flip)
    part(f"{tag}_Simering", mesh_seal(M), pF)
    # rotoare
    rF = part(f"{tag}_Rotor_fata_disc", mesh_rotor_carrier(M), root, expl=(0, 0, E["rotorF"] - 38.0))
    part(f"{tag}_Rotor_fata_suruburi", mesh_rotor_screws(M), rF)
    part(f"{tag}_Rotor_fata_magneti", mesh_magnet_ring(M), root, expl=(0, 0, E["magnetiF"] - 31.0))
    rS = part(f"{tag}_Rotor_spate_disc", mesh_rotor_carrier(M), root, rot=flip, expl=(0, 0, E["rotorS"] + 38.0))
    part(f"{tag}_Rotor_spate_suruburi", mesh_rotor_screws(M), rS)
    part(f"{tag}_Rotor_spate_magneti", mesh_magnet_ring(M), root, rot=Euler((math.pi, 0, TAU / 40)),
         expl=(0, 0, E["magnetiS"] + 31.0))
    # stator
    st = empty(f"{tag}_Stator", root, expl=(0, 0, E["stator"]), size=0.1)
    core, coil = mesh_core(M), mesh_coil(M)
    for k in range(YM["slots"]):
        a = TAU * k / YM["slots"]
        part(f"{tag}_Stator_miez_{k:02d}", core, st, rot=Euler((0, 0, a)))
        part(f"{tag}_Stator_bobina_{k:02d}", coil, st, rot=Euler((0, 0, a)))
    part(f"{tag}_Stator_butuc", mesh_stator_hub(M), st)
    part(f"{tag}_Rulment_spate", mesh_bearing(M), st, loc=(0, 0, -15.5))
    part(f"{tag}_Rulment_fata", mesh_bearing(M), st, loc=(0, 0, 15.5))
    # carcasa
    ca = part(f"{tag}_Carcasa", mesh_housing(M), root, expl=(0, 0, E["carcasa"]))
    part(f"{tag}_Racorduri_ulei", mesh_oil_fittings(M), ca)
    part(f"{tag}_Inel_izolatie", mesh_ivory_ring(M), ca)
    if terminal == "conectori":
        part(f"{tag}_Conectori_HV", mesh_hv_connectors(M), ca)
    else:
        part(f"{tag}_Borne", mesh_bus_studs(M), ca)
    # arbore
    part(f"{tag}_Arbore", mesh_shaft(M), root, expl=(0, 0, E["arbore"] - 18.0))
    return root


# ============================================================================================ (b) reductor + invertor
def mesh_gear(M, key, z_teeth, r_tip, r_root, z0, z1, phase, twist, bore, hub=None):
    def mk():
        bm = bmesh.new()
        out = toothed(z_teeth, r_tip, r_root, phase, 14)
        ring_prism(bm, out, circle(bore, len(out)), z0, z1, 0, layers=8, twist=twist)
        if hub:
            for (r0, r1, a, b) in hub:
                rlathe(bm, [(r0, a), (r1, a), (r1, b), (r0, b)], 0.8, 64, 1)
        return finish(bm, key, [M["otel_dantura"], M["otel_strunjit"]], angle=40, bevel=0.45, bseg=2, bangle=40)
    return cached(key, mk)


def gear_meshes(M):
    g = GEAR
    beta = math.radians(18.0)  # unghiul de înclinare al danturii (ales)
    h = 40.0
    tw = lambda rp: h * math.tan(beta) / rp
    G = {}
    # soarele: intrare pe canelura arborelui motorului; dantură z 88..128
    G["soare"] = mesh_gear(M, "Soare_z24", g["Zs"], 39.0, 32.25, 88.0, 128.0, 0.0, tw(36.0), 21.6,
                           hub=[(21.6, 30.0, 70.0, 88.0)])
    G["satelit"] = mesh_gear(M, "Satelit_z24", g["Zp"], 39.0, 32.25, 89.0, 127.0, math.pi / 24, -tw(36.0), 15.0)
    def mk_ring():
        bm = bmesh.new()
        inner = toothed(g["Zr"], 105.0, 111.75, 0.0, 10)
        ring_prism(bm, circle(113.5, len(inner)), inner, 86.0, 130.0, 1, layers=8, twist=-tw(108.0))
        # carcasa coroanei (turnată) cu flanșe la ambele capete
        rlathe(bm, [(113.0, 72.0), (146.0, 72.0), (146.0, 82.0), (131.0, 86.0), (131.0, 128.0), (146.0, 132.0),
                    (146.0, 140.0), (113.0, 140.0)], [0.8, 1.5, 2.0, 3.0, 3.0, 2.0, 1.5, 0.8], 144, [0, 0, 2, 2, 2, 0, 0, 0], 4)
        for k in range(24):  # nervuri exterioare
            vs, _ = box(bm, (133.5, 0, 107.0), (6.0, 3.5, 40.0), 2)
            xf(bm, vs, Rz(TAU * (k + 0.5) / 24))
        return finish(bm, "Coroana_z72", [M["alu_strunjit"], M["otel_dantura"], M["alu_turnat"]], angle=35,
                      bevel=0.6, bseg=2, bangle=35)
    G["coroana"] = cached("coroana", mk_ring)
    def mk_carrier():
        bm = bmesh.new()
        lob = []
        for k in range(240):
            a = TAU * k / 240
            w = max(0.0, max(math.cos((a - (math.pi / 2 + TAU * j / 3)) * 1.0) for j in range(3)))
            lob.append(((56.0 + 46.0 * w ** 6) * math.cos(a), (56.0 + 46.0 * w ** 6) * math.sin(a)))
        ring_prism(bm, lob, circle(30.0, 240), 130.0, 138.0, 0)
        ring_prism(bm, lob, circle(44.0, 240), 78.0, 85.0, 0)
        for j in range(3):  # bolțurile sateliților
            a = math.pi / 2 + TAU * j / 3
            vs, _ = rlathe(bm, [(0, 76.0), (14.6, 76.0), (14.6, 140.0), (0, 140.0)], [0, 0.6, 0.6, 0], 32, 1)
            xf(bm, vs, T(72.0 * math.cos(a), 72.0 * math.sin(a), 0))
            vs, _ = rlathe(bm, [(18.0, 85.0), (26.0, 85.0), (26.0, 130.0), (18.0, 130.0)], 0.6, 32, 0)
            xf(bm, vs, T(72.0 * math.cos(a + math.pi / 3), 72.0 * math.sin(a + math.pi / 3), 0))
        # butucul canelat de ieșire
        rlathe(bm, [(18.0, 138.0), (40.0, 138.0), (40.0, 160.0), (18.0, 160.0)], 0.8, 64, 0)
        return finish(bm, "Portsatelit", [M["otel_strunjit"], M["otel_dantura"]], angle=35, bevel=0.6, bseg=2)
    G["portsatelit"] = cached("portsatelit", mk_carrier)
    def mk_cover():
        bm = bmesh.new()
        rlathe(bm, [(42.0, 140.0), (146.0, 140.0), (146.0, 150.0), (120.0, 152.0), (70.0, 168.0), (52.0, 170.0),
                    (42.0, 170.0)], [0.8, 1.5, 3.0, 10.0, 6.0, 1.5, 0.8], 144, [0, 0, 1, 1, 1, 0, 0], 4)
        for k in range(8):
            a = TAU * k / 8
            vs, _ = bar(bm, (60.0 * math.cos(a), 60.0 * math.sin(a)), (138.0 * math.cos(a), 138.0 * math.sin(a)),
                        5.0, 148.0, 160.0 - 0.0, 1)
        return finish(bm, "Capac_reductor", [M["alu_strunjit"], M["alu_turnat"]], angle=30, bevel=0.9, bseg=3)
    G["capac"] = cached("capac_reductor", mk_cover)
    def mk_flange():
        bm = bmesh.new()
        rlathe(bm, [(0, 168.0), (40.0, 168.0), (40.0, 172.0), (82.0, 174.0), (82.0, 184.0), (30.0, 186.0),
                    (26.0, 196.0), (0, 196.0)], [0, 1.0, 3.0, 1.2, 1.2, 4.0, 1.0, 0], 128, 0, 4)
        return finish(bm, "Flansa_iesire", [M["otel_strunjit"]], angle=30)
    G["flansa"] = cached("flansa", mk_flange)
    G["sur_coroana"] = mesh_hex_bolts(M, 10.0, 6.0, [(138.0 * math.cos(TAU * (k + 0.5) / 12),
                                                        138.0 * math.sin(TAU * (k + 0.5) / 12), 150.0, 0.2) for k in range(12)],
                                      "Suruburi_capac_reductor")
    G["sur_flansa"] = mesh_hex_bolts(M, 11.0, 7.0, [(62.0 * math.cos(TAU * k / 6), 62.0 * math.sin(TAU * k / 6), 184.0, 0.0)
                                                     for k in range(6)], "Suruburi_flansa_iesire", mat="surub_negru")
    return G


def pcb_mesh(M, key, w, h, comps, seed, extra=None):
    """Placă de circuit (verde, mască lucioasă) cu componente deterministe: cipuri, condensatoare, conectori."""
    def mk():
        rng = random.Random(seed)
        bm = bmesh.new()
        prism(bm, rrect(w, h, 3.0, 3), 0.0, 1.6, 0)
        placed = []
        for i in range(comps):
            kind = rng.random()
            for _ in range(20):
                if kind < 0.35:
                    sx, sy, sz, mi = rng.uniform(10, 22), rng.uniform(10, 22), rng.uniform(1.2, 2.2), 1
                elif kind < 0.65:
                    sx, sy, sz, mi = rng.uniform(2, 5), rng.uniform(1.5, 3), rng.uniform(0.8, 1.6), 3
                elif kind < 0.85:
                    r = rng.uniform(2.5, 5.0)
                    sx, sy, sz, mi = 2 * r, 2 * r, rng.uniform(5, 10), 4
                else:
                    sx, sy, sz, mi = rng.uniform(12, 26), rng.uniform(5, 8), rng.uniform(5, 8), 5
                x = rng.uniform(-w / 2 + sx / 2 + 4, w / 2 - sx / 2 - 4)
                y = rng.uniform(-h / 2 + sy / 2 + 4, h / 2 - sy / 2 - 4)
                if all(abs(x - px) > (sx + psx) / 2 + 1.5 or abs(y - py) > (sy + psy) / 2 + 1.5
                       for px, py, psx, psy in placed):
                    break
            else:
                continue
            placed.append((x, y, sx, sy))
            if mi == 4:
                vs, _ = rlathe(bm, [(0, 1.6), (sx / 2, 1.6), (sx / 2, 1.6 + sz), (0, 1.6 + sz)], [0, 0.3, 0.6, 0], 16, 4)
                xf(bm, vs, T(x, y, 0))
            else:
                box(bm, (x, y, 1.6 + sz / 2), (sx, sy, sz), mi, 0.4 if mi == 1 else 0.0)
                if mi == 1:  # pini aurii pe două laturi
                    for s_ in (-1, 1):
                        for k in range(int(sx / 1.3)):
                            box(bm, (x - sx / 2 + 0.8 + k * 1.3, y + s_ * (sy / 2 + 0.6), 1.9), (0.5, 1.2, 0.5), 2)
        if extra:
            extra(bm)
        return finish(bm, key, [M["pcb"], M["cip"], M["aur"], M["ceramic"], M["alu_periat"], M["alb"]], angle=40)
    return cached(key, mk)


def mesh_sic_module(M):
    """Modul SiC semipunte 62 mm (clasa CAB760M12HM3): 106 × 62 × 30, bază Cu nichelată, 3 borne M6, pini de comandă."""
    def mk():
        bm = bmesh.new()
        box(bm, (0, 0, 1.5), (106.0, 62.0, 3.0), 0)
        prism(bm, rrect(94.0, 58.0, 5.0, 5), 3.0, 27.0, 1)
        prism(bm, rrect(86.0, 50.0, 4.0, 4), 27.0, 30.0, 1)
        for x in (-30.0, 0.0, 30.0):
            box(bm, (x, -10.0, 30.6), (16.0, 16.0, 1.2), 2)
            vs, _ = prism(bm, circle(5.5, 6, 0), 31.2, 36.0, 3); xf(bm, vs, T(x, -10.0, 0))
        for k in range(4):
            vs, _ = cyl(bm, 0.6, 30.0, 40.0, 8, 4); xf(bm, vs, T(-36.0 + k * 3.0, 20.0, 0))
        for x, y in ((-49, -27), (49, -27), (-49, 27), (49, 27)):
            vs, _ = cyl(bm, 3.2, 3.0, 5.0, 16, 3); xf(bm, vs, T(x, y, 0))
        return finish(bm, "Modul_SiC", [M["nichel"], M["modul_sic"], M["cupru_cositorit"], M["surub"], M["aur"]],
                      angle=35, bevel=0.5, bseg=2)
    return cached("modul_sic", mk)


def inverter_meshes(M):
    """Invertorul SiC în cadrul unității (x = axa motorului, z în sus). Cuva: x -95..115, y ±125, z 205..290."""
    I = {}
    def mk_tub():
        bm = bmesh.new()
        outer = rrect(210.0, 250.0, 16.0, 6)
        inner = rrect(198.0, 238.0, 10.0, 6)
        vs, _ = ring_prism(bm, outer, inner, 205.0, 290.0, 0); xf(bm, vs, T(10.0, 0, 0))
        vs, _ = prism(bm, outer, 205.0, 211.0, 0); xf(bm, vs, T(10.0, 0, 0))
        # nervuri exterioare pe pereții lungi
        for k in range(9):
            for yy in (-126.5, 126.5):
                box(bm, (-70.0 + k * 20.0, yy, 250.0), (4.0, 3.0, 70.0), 0)
        # picioare turnate spre carcasa motorului
        for x in (-38.0, 38.0):
            for y in (-92.0, 92.0):
                prism(bm, [(x - 9 + px, y - 12 + py) for px, py in rrect(18.0, 24.0, 5.0, 4)], 120.0, 206.0, 0)
        # bosajul conectorului HV pe peretele -x
        prism(bm, [(-96.0, y) for y in (0,)] and [(x - 102.0, y) for x, y in rrect(16.0, 110.0, 6.0, 4)], 222.0, 272.0, 0)
        return finish(bm, "Cuva_invertor", [M["alu_turnat"]], angle=30, bevel=1.2, bseg=3)
    I["cuva"] = cached("cuva_inv", mk_tub)
    def mk_cold():
        bm = bmesh.new()
        vs, _ = prism(bm, rrect(192.0, 232.0, 8.0, 4), 211.0, 219.0, 0); xf(bm, vs, T(10.0, 0, 0))
        for i in range(17):
            for j in range(20):
                x = 10.0 - 88.0 + i * 11.0 + (5.5 if j % 2 else 0.0)
                y = -105.0 + j * 11.0
                if x > 10.0 + 90.0:
                    continue
                vs, _ = cyl(bm, 2.6, 196.0, 211.2, 10, 1); xf(bm, vs, T(x, y, 0))
        for y in (-80.0, 80.0):  # racordurile de lichid
            vs, _ = rlathe(bm, [(0, 0), (8.0, 0), (8.0, 30.0), (9.5, 32.0), (6.5, 40.0), (0, 40.0)], 0.4, 24, 0)
            xf(bm, vs, T(102.0, y, 214.0) @ Ry(math.pi / 2))
        return finish(bm, "Placa_rece", [M["alu_periat_x"], M["alu_strunjit"]], angle=35, bevel=0.4, bseg=2)
    I["placa_rece"] = cached("placa_rece", mk_cold)
    I["sic"] = mesh_sic_module(M)
    def mk_cap():
        bm = bmesh.new()
        prism(bm, rrect(54.0, 226.0, 4.0, 4), 219.0, 274.0, 0)
        for y in (-80.0, -40.0, 0.0, 40.0, 80.0):
            box(bm, (-24.0, y, 276.0), (10.0, 24.0, 4.0), 1)
        box(bm, (0.0, 0.0, 247.0), (54.4, 120.0, 20.0), 2)  # eticheta galbenă (avertizare HV)
        return finish(bm, "Condensator_DC_link", [M["condensator"], M["cupru_cositorit"], M["galben"]], angle=35,
                      bevel=1.0, bseg=3)
    I["condensator"] = cached("condensator", mk_cap)
    def mk_bus():
        bm = bmesh.new()
        box(bm, (25.0, 0.0, 258.0), (90.0, 216.0, 3.0), 0)
        box(bm, (25.0, 0.0, 260.3), (94.0, 220.0, 1.6), 1)
        box(bm, (25.0, 0.0, 262.6), (90.0, 216.0, 3.0), 0)
        for y in (-70.0, 0.0, 70.0):
            for x in (-14.0, 16.0):
                vs, _ = prism(bm, circle(7.0, 6, 0), 264.0, 270.0, 2); xf(bm, vs, T(x, y - 10.0, 0))
        return finish(bm, "Bare_DC_laminate", [M["cupru_bara"], M["portocaliu"], M["surub"]], angle=35,
                      bevel=0.5, bseg=2)
    I["bare_dc"] = cached("bare_dc", mk_bus)
    def mk_ac():
        bm = bmesh.new()
        for y in (-70.0, 0.0, 70.0):
            pts = [(-40.0, y - 10.0, 252.0), (-62.0, y - 10.0, 252.0), (-72.0, y - 10.0, 242.0), (-72.0, y, 205.0),
                   (-72.0, y * 0.66, 190.0), (-72.0, y * 0.66, 160.0)]
            for i in range(len(pts) - 1):
                p, q = Vector(pts[i]), Vector(pts[i + 1])
                tube(bm, [p, q], 4.5, 4, 0)
            box(bm, (-72.0, y, 225.0), (22.0, 34.0, 26.0), 1, 3.0)  # senzor de curent
        return finish(bm, "Bare_AC_si_senzori", [M["cupru_bara"], M["plastic_negru"]], angle=50, bevel=0.6, bseg=2)
    I["bare_ac"] = cached("bare_ac", mk_ac)
    I["driver"] = pcb_mesh(M, "Placa_driver", 96.0, 58.0, 26, 11)
    I["comanda"] = pcb_mesh(M, "Placa_comanda", 186.0, 222.0, 90, 23)
    def mk_lid():
        bm = bmesh.new()
        vs, _ = prism(bm, rrect(210.0, 250.0, 16.0, 6), 290.0, 296.0, 0); xf(bm, vs, T(10.0, 0, 0))
        vs, _ = prism(bm, rrect(176.0, 214.0, 12.0, 6), 296.0, 300.0, 0); xf(bm, vs, T(10.0, 0, 0))
        for k in range(7):
            box(bm, (10.0, -90.0 + k * 30.0, 301.5), (150.0, 4.0, 3.0), 0)
        box(bm, (10.0, 0.0, 300.2), (60.0, 40.0, 0.8), 1)
        for x, y in ((-88, -116), (108, -116), (-88, 116), (108, 116), (10, -116), (10, 116), (-88, 0), (108, 0)):
            vs, _ = rlathe(bm, [(0, 296.0), (4.5, 296.0), (4.5, 299.5), (0, 299.5)], [0, 0.6, 0.6, 0], 20, 2)
            xf(bm, vs, T(x, y, 0))
        return finish(bm, "Capac_invertor", [M["alu_grafit"], M["galben"], M["surub_negru"]], angle=30, bevel=1.0, bseg=3)
    I["capac"] = cached("capac_inv", mk_lid)
    def mk_hv():
        bm = bmesh.new()
        R = Matrix(((0, 0, -1, 0), (0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1)))  # z -> -x
        allv = []
        v, _ = prism(bm, rrect(100.0, 44.0, 10.0, 5), 110.0, 124.0, 0); allv += v
        for y in (-24.0, 24.0):
            v, _ = rlathe(bm, [(0, 124.0), (15.0, 124.0), (15.0, 146.0), (12.0, 150.0), (0, 150.0)], [0, 1.0, 2.0, 1.0, 0], 32, 0)
            xf(bm, v, T(y, 0, 0)); allv += v
        xf(bm, allv, T(0, 0, 247.0) @ R)
        return finish(bm, "Conector_HV_DC", [M["portocaliu"], M["cablu_hv"]], angle=40, bevel=0.8, bseg=2)
    I["hv"] = cached("conector_hv_dc", mk_hv)

    def mk_hv_cables():
        """Capetele cablurilor HV (doar pentru unitatea expusă singură; pe platformă cablurile sunt trase separat)."""
        bm = bmesh.new()
        for y in (-24.0, 24.0):
            pts = bezier3((-150.0, y, 247.0), (-200.0, y, 247.0), (-240.0, y * 1.4, 200.0), (-250.0, y * 1.6, 120.0), 14)
            tube(bm, pts, 9.0, 16, 0)
        return finish(bm, "Cabluri_HV_capete", [M["cablu_hv"]], angle=40)
    I["hv_cabluri"] = cached("cabluri_hv_capete", mk_hv_cables)
    return I


def build_rear_unit(parent, tag, M, loc=(0, 0, 0), rot=None, expl=(0, 0, 0), motor_expl=0.0, side=1,
                    cable_ends=True):
    """Unitatea de propulsie spate în cadrul ei: x = axa (spre roată, ieșirea reductorului), z în sus."""
    root = empty(tag, parent, loc, rot, expl, size=0.3, root=True)
    root["ansamblu"] = "unitate de propulsie: YM720 + reductor planetar 1:4 (24/24/72, m = 3) + invertor SiC"
    Rm = M_rot_axis_x_up()
    build_ym720(root, f"{tag}_motor", rot=Rm, terminal="borne", M=M)
    G = gear_meshes(M)
    red = empty(f"{tag}_Reductor", root, rot=Rm, size=0.1)
    # explodare de-a lungul axei (cadrul reductorului: z = axa)
    part(f"{tag}_Coroana", G["coroana"], red, expl=(0, 0, 120.0))
    part(f"{tag}_Soare", G["soare"], red, expl=(0, 0, 250.0))
    for j in range(GEAR["planets"]):
        a = math.pi / 2 + TAU * j / 3
        part(f"{tag}_Satelit_{j + 1}", G["satelit"], red, loc=(72.0 * math.cos(a), 72.0 * math.sin(a), 0),
             rot=Euler((0, 0, a)), expl=(0.6 * 72.0 * math.cos(a), 0.6 * 72.0 * math.sin(a), 380.0))
    part(f"{tag}_Portsatelit", G["portsatelit"], red, expl=(0, 0, 500.0))
    cv = part(f"{tag}_Capac_reductor", G["capac"], red, expl=(0, 0, 620.0))
    part(f"{tag}_Capac_reductor_suruburi", G["sur_coroana"], cv)
    fl = part(f"{tag}_Flansa_iesire", G["flansa"], red, expl=(0, 0, 720.0))
    part(f"{tag}_Flansa_suruburi", G["sur_flansa"], fl)
    # invertorul: piesele urcă pe z
    I = inverter_meshes(M)
    inv = empty(f"{tag}_Invertor", root, size=0.1)
    part(f"{tag}_Invertor_cuva", I["cuva"], inv)
    hvc = part(f"{tag}_Invertor_conector_HV", I["hv"], inv)
    if cable_ends:
        part(f"{tag}_Invertor_cabluri_HV", I["hv_cabluri"], hvc)
    part(f"{tag}_Invertor_bare_AC", I["bare_ac"], inv, expl=(0, 0, 30.0))
    part(f"{tag}_Invertor_placa_rece", I["placa_rece"], inv, expl=(0, 0, 70.0))
    for k, y in enumerate((-70.0, 0.0, 70.0)):
        part(f"{tag}_Invertor_modul_SiC_{k + 1}", I["sic"], inv, loc=(-11.0, y, 219.0), expl=(0, 0, 115.0))
    part(f"{tag}_Invertor_condensator", I["condensator"], inv, loc=(80.0, 0, 0), expl=(0, 0, 150.0))
    part(f"{tag}_Invertor_bare_DC", I["bare_dc"], inv, expl=(0, 0, 185.0))
    for k, y in enumerate((-70.0, 0.0, 70.0)):
        part(f"{tag}_Invertor_driver_{k + 1}", I["driver"], inv, loc=(-15.0, y, 274.0), expl=(0, 0, 215.0))
    part(f"{tag}_Invertor_placa_comanda", I["comanda"], inv, loc=(10.0, 0, 281.0), expl=(0, 0, 265.0))
    part(f"{tag}_Invertor_capac", I["capac"], inv, expl=(0, 0, 330.0))
    return root


# ============================================================================================ (c) baterie
MOD.update(spreader=6.5, sidePlate=3.0)


def cell_profile():
    """Profilul (r, z) închis al celulei 21700, baza la z = 0, „+” sus; material pe segment:
    0 manta PVC, 1 cuvă de oțel nichelat, 2 capac +, 3 garnitură (vezi cell_mats)."""
    pts = [(0.0, 0.0), (8.8, 0.0), (9.5, 0.06), (10.55, 0.35), (10.775, 1.0), (10.775, 67.4), (10.55, 68.5),
           (9.4, 69.05), (8.9, 69.05), (8.5, 69.4), (6.6, 69.4), (5.2, 69.5), (4.7, 70.15), (0.0, 70.15)]
    mats = [1, 0, 0, 0, 0, 0, 0, 1, 1, 3, 2, 2, 2, 2]
    return pts, mats


def cell_positions():
    """(i, j, x, y, plus_sus) în cadrul modulului: x de-a lungul (760, +x = capătul cu racordurile de ulei),
    y pe lățime (212), rândul j = grupul j + 1, rândurile impare decalate cu o jumătate de pas."""
    L = MOD
    out = []
    for j in range(L["rows"]):
        for i in range(L["perRow"]):
            u = L["u0"] + L["pitch"] * i + (L["pitch"] / 2 if j % 2 else 0.0)
            out.append((i, j, L["L"] / 2 - u, row_y(j), j % 2 == 0))
    return out


def row_y(j):
    return MOD["v0"] + MOD["rowPitch"] * j - MOD["W"] / 2


def _ring_tile(bm, cx, cy, rfun, hole, z0, z1, mi, extra_angles=()):
    """Plăcuță cu gaură circulară: contur exterior r = rfun(unghi), aceleași unghiuri pe gaură
    (topologie curată, fără booleene)."""
    angs = sorted(set([TAU * k / 24 for k in range(24)] + list(extra_angles)))
    outer = [(cx + rfun(a) * math.cos(a), cy + rfun(a) * math.sin(a)) for a in angs]
    inner = [(cx + hole * math.cos(a), cy + hole * math.sin(a)) for a in angs]
    ring_prism(bm, outer, inner, z0, z1, mi)


def _hex_r(R_in):
    """Hexagon Voronoi al rețelei hexagonale (laturi plate spre ±x): r(unghi)."""
    return lambda a: R_in / math.cos(((a + math.pi / 6) % (math.pi / 3)) - math.pi / 6)


def _rect_r(hx, hy):
    return lambda a: min(hx / max(1e-9, abs(math.cos(a))), hy / max(1e-9, abs(math.sin(a))))


def mesh_holder(M, key, z0, z1, hole, glow=False):
    """Suport de celule (PC/PA): plăcuțe hexagonale cu găuri + rame pe capete și pe margini."""
    def mk():
        bm = bmesh.new()
        L = MOD
        hexr = _hex_r(L["pitch"] / 2)
        for (i, j, x, y, up) in cell_positions():
            _ring_tile(bm, x, y, hexr, hole, z0, z1, 0)
        xi = L["L"] / 2 - L["endPlate"]
        yi = L["W"] / 2 - L["sidePlate"]
        for j in range(L["rows"]):  # rame pe capete (umplu zimții rândurilor decalate)
            xs = [x for (i, jj, x, y, up) in cell_positions() if jj == j]
            y = row_y(j)
            hi, lo = max(xs) + L["pitch"] / 2, min(xs) - L["pitch"] / 2
            box(bm, ((xi + hi) / 2, y, (z0 + z1) / 2 - 0.03), (xi - hi, L["rowPitch"] + 0.2, z1 - z0 - 0.06), 0)
            box(bm, ((-xi + lo) / 2, y, (z0 + z1) / 2 - 0.03), (lo + xi, L["rowPitch"] + 0.2, z1 - z0 - 0.06), 0)
        for s in (-1, 1):  # benzi pe margini (umplu zimții primului / ultimului rând)
            yr = row_y(0 if s < 0 else L["rows"] - 1)
            edge = abs(yr) + L["pitch"] / 2 / math.cos(math.pi / 6) / 2
            box(bm, (0, s * (yi + edge) / 2, (z0 + z1) / 2 - 0.03), (2 * xi, yi - edge + 0.4, z1 - z0 - 0.06), 0)
        return finish(bm, key, [M["suport_glow"] if glow else M["suport"]], angle=40)
    return cached(key, mk)


TOP_GROUPS = [[0], [1, 2], [3, 4], [5, 6], [7, 8], [9]]      # nodurile 0, 2, … 10 (barele de sus)
BOTTOM_GROUPS = [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9]]     # nodurile 1, 3, … 9 (barele de jos)


def mesh_busbars(M, key, groups, z0, z1, hole, mat, ladder=0.0):
    """Bare colectoare: benzi de plăcuțe dreptunghiulare cu găuri (r = hole) peste fiecare celulă;
    0,7 mm joc între bare vecine; capetele + și − (nodurile 0 și 10) au o urechie îndoită spre −x."""
    def mk():
        bm = bmesh.new()
        L = MOD
        hy = L["rowPitch"] / 2
        for g in groups:
            for j in g:
                lo = (0.7 if (j == g[0] and j > 0) else 0.0)
                hi = (0.7 if (j == g[-1] and j < L["rows"] - 1) else 0.0)
                for (i, jj, x, y, up) in cell_positions():
                    if jj != j:
                        continue
                    hx = L["pitch"] / 2
                    # plăcuța e asimetrică în y (jocul doar spre bara vecină): o deplasez și o scurtez
                    yc = y + (lo - hi) / 2
                    hh = hy - (lo + hi) / 2
                    if ladder:  # bandă îngustă pe rând (suportul negru se vede între rânduri) + punți
                        yc, hh = y, ladder
                    corner = math.atan2(hh, hx)
                    _ring_tile(bm, x, yc, _rect_r(hx, hh), hole, z0, z1, 0,
                               (corner, math.pi - corner, math.pi + corner, TAU - corner))
                    if ladder and len(g) == 2 and j == g[0] and i % 2 == 0:
                        y2 = row_y(j + 1)
                        box(bm, (x + L["pitch"] / 4, (y + y2) / 2, (z0 + z1) / 2), (7.0, y2 - y - 2 * ladder + 0.6,
                                                                                    z1 - z0), 0)
            if len(g) == 1 and z0 > 40:  # urechea terminalului (nodurile 0 și 10)
                y = row_y(g[0])
                xe = -L["L"] / 2 + L["endPlate"] + 4.0
                box(bm, (xe + 14.0, y, z1 + 0.8), (40.0, 18.0, 1.6), 0, 2.0)
        return finish(bm, key, [M[mat]], angle=40, bevel=0.25, bseg=1)
    return cached(key, mk)


def mesh_cells_block(M, key, glow=False, seg=20):
    """Cele 310 celule ale modulului într-o singură plasă (alternativ cu + sus / + jos pe grup)."""
    def mk():
        prof, pm = cell_profile()
        bm = bmesh.new()
        L = MOD
        zc = L["bottomBar"]
        for (i, j, x, y, up) in cell_positions():
            vs, _ = lathe(bm, prof, seg, pm, a0=(i * 0.37 + j) % TAU)
            Mx = T(x, y, zc) if up else T(x, y, zc + CELL["h"]) @ Rx(math.pi)
            xf(bm, vs, Mx)
        mats = ([M["manta_glow"], M["nichel"], M["glow"], M["garnitura"]] if glow else
                [M["manta"], M["nichel"], M["capac_celula"], M["garnitura"]])
        return finish(bm, key, mats, angle=55)
    return cached(key, mk)


def mesh_bonds(M):
    """3 fire de Al Ø0,5 mm pe celulă (930), de pe capătul celulei peste marginea găurii (r 7,2) pe banda
    de cupru, de-a lungul benzii (±x, alternant pe rând), aterizând la 9,2 mm de axa celulei."""
    def mk():
        bm = bmesh.new()
        L = MOD
        ztop = L["bottomBar"] + CELL["h"] + 0.05
        for (i, j, x, y, up) in cell_positions():
            d = 1.0 if j % 2 == 0 else -1.0
            for dy in (-1.4, 0.0, 1.4):
                pts = []
                for s in range(9):
                    t = s / 8
                    pts.append((x + d * (1.2 + 8.0 * t), y + dy,
                                ztop + (L["topBar"] + 0.1 - ztop) * t + 3.6 * math.sin(math.pi * t)))
                tube(bm, pts, 0.25, 5, 0, caps=False)
        return finish(bm, "Fire_bond_3xAl05", [M["fir_al"]], angle=80)
    return cached("fire_bond", mk)


def mesh_module_shell(M):
    """Fundul (Al) + placa de distribuție a uleiului (polimer, cu fante)."""
    def mk():
        bm = bmesh.new()
        L = MOD
        box(bm, (0, 0, L["floor"] / 2), (L["L"], L["W"], L["floor"]), 0, 3.0)
        xi, yi = L["L"] / 2 - L["endPlate"], L["W"] / 2 - L["sidePlate"]
        box(bm, (0, 0, (L["floor"] + L["spreader"]) / 2), (2 * xi - 0.4, 2 * yi - 0.4, L["spreader"] - L["floor"]), 1)
        for j in range(L["rows"] - 1):  # fantele de distribuție (canale întunecate)
            yy = (row_y(j) + row_y(j + 1)) / 2
            box(bm, (0, yy, L["spreader"] + 0.01), (2 * xi - 30.0, 3.0, 0.05), 2)
        return finish(bm, "Modul_fund", [M["alu_turnat"], M["polimer_gri"], M["plastic_negru"]], angle=35,
                      bevel=0.4, bseg=2)
    return cached("modul_fund", mk)


def mesh_side_plate(M):
    def mk():
        bm = bmesh.new()
        L = MOD
        box(bm, (0, 0, L["H"] / 2), (L["L"] - 2 * L["endPlate"], L["sidePlate"], L["H"] - 0.4), 0)
        for k in range(7):  # nervuri de rigidizare ambutisate
            box(bm, (-300.0 + k * 100.0, 0.9, L["H"] / 2), (30.0, L["sidePlate"], L["H"] - 24.0), 0, 6.0)
        return finish(bm, "Modul_perete_lateral", [M["alu_periat_x"]], angle=35, bevel=0.5, bseg=2)
    return cached("modul_perete", mk)


def mesh_end_plate_mod(M, ports):
    """Placa de capăt turnată (10 mm) cu nervuri; pe capătul + racordurile de ulei (tur jos, retur sus)."""
    key = "modul_capat_ulei" if ports else "modul_capat"
    def mk():
        bm = bmesh.new()
        L = MOD
        e = L["endPlate"]
        box(bm, (0, 0, L["H"] / 2), (e, L["W"], L["H"]), 0, 2.0)
        for y in (-70.0, 0.0, 70.0):
            box(bm, (e / 2 + 2.5, y, L["H"] / 2), (5.0, 8.0, L["H"] - 10.0), 0, 2.0)
        for z in (14.0, 68.0):
            box(bm, (e / 2 + 2.0, 0, z), (4.0, L["W"] - 24.0, 7.0), 0, 2.0)
        for y, z in ((-92.0, 9.0), (92.0, 9.0), (-92.0, 73.0), (92.0, 73.0)):  # bosaje pentru șuruburi
            vs, _ = rlathe(bm, [(0, 0), (7.5, 0), (7.5, e / 2 + 4.0), (0, e / 2 + 4.0)], [0, 1.0, 1.0, 0], 24, 0)
            xf(bm, vs, T(0, y, z) @ Ry(math.pi / 2))
        if ports:
            for (y, z) in ((-42.0, 16.0), (42.0, 40.0)):
                vs = []
                v, _ = rlathe(bm, [(0, e / 2), (11.0, e / 2), (11.0, e / 2 + 6.0), (0, e / 2 + 6.0)], 0.8, 32, 1); vs += v
                v, _ = prism(bm, circle(9.0, 6, math.pi / 6), e / 2 + 6.0, e / 2 + 13.0, 1); vs += v
                v, _ = rlathe(bm, [(0, e / 2 + 13.0), (6.0, e / 2 + 13.0), (6.0, e / 2 + 22.0), (7.0, e / 2 + 23.5),
                                   (5.4, e / 2 + 25.0), (6.6, e / 2 + 27.0), (4.8, e / 2 + 29.0), (0, e / 2 + 29.0)],
                              0.3, 32, 1); vs += v
                v, _ = cyl(bm, 3.6, e / 2 + 28.0, e / 2 + 29.2, 24, 2); vs += v
                xf(bm, vs, T(0, y, z) @ Ry(math.pi / 2))
        return finish(bm, key, [M["alu_turnat"], M["alu_strunjit"], M["otel_negru"]], angle=35, bevel=0.6, bseg=2)
    return cached(key, mk)


def mesh_end_bolts(M):
    pos = [(y, z, 0.0, 0.0) for y, z in ((-92.0, 9.0), (92.0, 9.0), (-92.0, 73.0), (92.0, 73.0))]
    # construit în +z, obiectul e rotit (z -> ±x)
    return mesh_hex_bolts(M, 8.0, 4.0, [(p[0], p[1], 0.0, 0.3) for p in pos], "Suruburi_capat_modul")


def mesh_module_bms(M):
    """Placa BMS a modulului (BQ79616-Q1), verticală pe capătul −x."""
    def extra(bm):
        box(bm, (0, 0, 2.2), (12.0, 12.0, 1.2), 1, 0.3)  # TQFP-64
        for k in range(16):
            for s in (-1, 1):
                box(bm, (-6.6 + k * 0.88, s * 6.8, 1.75), (0.25, 1.4, 0.25), 2)
                box(bm, (s * 6.8, -6.6 + k * 0.88, 1.75), (1.4, 0.25, 0.25), 2)
        box(bm, (-72.0, 0, 6.0), (16.0, 30.0, 9.0), 5, 1.0)
        box(bm, (72.0, 0, 6.0), (16.0, 30.0, 9.0), 5, 1.0)
    return pcb_mesh(M, "Placa_BMS_modul", 180.0, 62.0, 60, 79, extra)


def mesh_mod_terminal(M):
    """Capac portocaliu peste urechea terminalului (+ sau −), cu prezon M8."""
    def mk():
        bm = bmesh.new()
        box(bm, (0, 0, 7.0), (30.0, 22.0, 14.0), 0, 4.0)
        cyl(bm, 4.0, 14.0, 22.0, 24, 1)
        prism(bm, circle(7.0, 6, 0), 14.0, 18.0, 1)
        return finish(bm, "Terminal_modul", [M["portocaliu"], M["cupru_cositorit"]], angle=35, bevel=0.8, bseg=2)
    return cached("terminal_modul", mk)


def build_module(parent, tag, M, loc=(0, 0, 0), rot=None, expl=(0, 0, 0), s=1.0, glow=False, light=False):
    """Modulul 10s31p (760 × 212 × 82 mm, ulei direct). Cadrul: x de-a lungul, +x = racordurile de ulei,
    z în sus de la fundul carcasei. s = scara explodării pieselor interne (0 în pachet).
    light = fără fire de bond (pentru cele 19 module din pachet, când camera e departe)."""
    L = MOD
    root = empty(tag, parent, loc, rot, expl, size=0.1, root=True)
    root["ansamblu"] = "modul 10s31p, 760 × 212 × 82 mm, 36 V nominal, 155 Ah, 5,58 kWh, răcire directă cu ulei"
    E = lambda x, y, z: (x * s, y * s, z * s)
    part(f"{tag}_Fund", mesh_module_shell(M), root, expl=E(0, 0, -150))
    part(f"{tag}_Bare_jos", mesh_busbars(M, "bare_jos", BOTTOM_GROUPS, L["spreader"], L["bottomBar"], 4.0,
                                          "nichel"), root, expl=E(0, 0, -95))
    part(f"{tag}_Suport_inferior", mesh_holder(M, "suport_inf", L["bottomBar"], L["lowerTop"], 10.95), root,
         expl=E(0, 0, -45))
    part(f"{tag}_Celule_10s31p", mesh_cells_block(M, "celule_glow" if glow else "celule", glow), root)
    part(f"{tag}_Suport_superior", mesh_holder(M, "suport_sup_glow" if glow else "suport_sup", L["upperBottom"],
                                               L["upperTop"], 9.6, glow), root, expl=E(0, 0, 55))
    bs = part(f"{tag}_Bare_sus", mesh_busbars(M, "bare_sus_glow" if glow else "bare_sus", TOP_GROUPS, L["upperTop"],
                                               L["topBar"], 7.2, "bara_glow" if glow else "cupru_bara", ladder=8.2),
              root, expl=E(0, 0, 105))
    if not light:
        part(f"{tag}_Fire_bond", mesh_bonds(M), bs)
    for k, j in enumerate((0, L["rows"] - 1)):
        part(f"{tag}_Terminal_{'minus' if j == 0 else 'plus'}", mesh_mod_terminal(M), root,
             loc=(-L["L"] / 2 + L["endPlate"] + 26.0, row_y(j), L["topBar"] + 0.2), expl=E(0, 0, 150))
    for sy in (-1, 1):
        part(f"{tag}_Perete_{'stanga' if sy > 0 else 'dreapta'}", mesh_side_plate(M), root,
             loc=(0, sy * (L["W"] / 2 - L["sidePlate"] / 2), 0), rot=Euler((0, 0, 0 if sy > 0 else math.pi)),
             expl=E(0, sy * 150, 0))
    for sx in (-1, 1):
        nm = "Capat_ulei" if sx > 0 else "Capat_BMS"
        ep = part(f"{tag}_{nm}", mesh_end_plate_mod(M, sx > 0), root,
                  loc=(sx * (L["L"] / 2 - L["endPlate"] / 2), 0, 0), rot=Euler((0, 0, 0 if sx > 0 else math.pi)),
                  expl=E(sx * 190, 0, 0))
        # șuruburile sunt construite cu capul spre +z: x->y, y->z, z->x (spre exterior)
        part(f"{tag}_{nm}_suruburi", mesh_end_bolts(M), ep, loc=(L["endPlate"] / 2 + 4.0, 0, 0),
             rot=Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0))))
    part(f"{tag}_BMS_BQ79616", mesh_module_bms(M), root, loc=(-L["L"] / 2 - 9.5, 0, 41.0),
         rot=Euler((math.pi / 2, 0, -math.pi / 2)), expl=E(-330, 0, 30))
    return root


# ---------------------------------------------------------------------------------------- celula (prim-plan)
def build_cell_hero(parent, tag, M, loc=(0, 0, 0), rot=None, expl=(0, 0, 0)):
    """Celula P50B la detaliu: cuvă nichelată, manta PVC, capac + cu orificii de evacuare, inel izolator,
    garnitură, bandă de nichel sudată în puncte. Baza la z = 0."""
    root = empty(tag, parent, loc, rot, expl, size=0.03, root=True)
    root["ansamblu"] = "Molicel INR-21700-P50B: Ø21,55 × 70,15 mm, 3,6 V, 5,0 Ah, 18 Wh, 60 A continuu"
    h = CELL["h"]

    def mk_can():
        bm = bmesh.new()
        rlathe(bm, [(0, 0.0), (10.2, 0.0), (10.68, 0.45), (10.68, 64.4), (10.2, 65.3), (10.2, 66.1), (10.68, 66.9),
                    (10.68, 68.9), (10.3, 69.6), (9.4, 69.8), (8.7, 69.5), (8.4, 69.3), (0, 69.3)],
               [0, 0.3, 0.2, 0.3, 0.5, 0.5, 0.3, 0.2, 0.3, 0.2, 0.1, 0.1, 0], 128, 0, 3)
        return finish(bm, "Celula_cuva", [M["nichel"]], angle=40)

    def mk_wrap():
        bm = bmesh.new()
        outer = [(9.6, 0.05), (10.5, 0.25), (10.775, 0.9), (10.775, 64.2), (10.35, 65.4), (10.35, 66.0),
                 (10.775, 67.2), (10.775, 67.6), (10.45, 68.7), (9.4, 69.05)]
        inner = [(9.4, 68.95), (10.37, 68.62), (10.695, 67.6), (10.695, 67.2), (10.27, 66.0), (10.27, 65.4),
                 (10.695, 64.2), (10.695, 0.95), (10.42, 0.33), (9.6, 0.13)]
        lathe(bm, outer + inner, 128, 0)
        return finish(bm, "Celula_manta", [M["manta"]], angle=60)

    def mk_cap():
        bm = bmesh.new()
        rlathe(bm, [(0, 69.25), (6.3, 69.25), (6.3, 69.5), (5.4, 69.6), (4.9, h - 0.12), (4.7, h), (0, h)],
               [0, 0.05, 0.1, 0.2, 0.1, 0.05, 0], 96, 0, 3)
        for k in range(4):  # orificiile de evacuare pe umărul capacului
            vs, _ = box(bm, (0, 0, 0), (1.0, 2.2, 0.15), 1, 0.4)
            xf(bm, vs, Rz(TAU * k / 4 + math.pi / 4) @ T(5.7, 0, 69.62))
        return finish(bm, "Celula_capac_plus", [M["capac_celula"], M["otel_negru"]], angle=40)

    def mk_gasket():
        bm = bmesh.new()
        rlathe(bm, [(6.3, 69.25), (8.6, 69.25), (8.75, 69.45), (8.6, 69.62), (6.3, 69.62)], 0.05, 96, 0)
        return finish(bm, "Celula_garnitura", [M["garnitura"]], angle=40)

    def mk_ins():
        bm = bmesh.new()
        lathe(bm, [(6.7, 69.82), (10.25, 69.82), (10.25, 70.08), (6.7, 70.08)], 96, 0)
        return finish(bm, "Celula_inel_izolator", [M["hartie_izolatoare"]], angle=40)

    def mk_tab():
        bm = bmesh.new()
        box(bm, (7.0, 0, h + 0.15), (26.0, 7.0, 0.2), 0, 1.0)
        for x, y in ((-1.4, -1.6), (-1.4, 1.6), (1.4, -1.6), (1.4, 1.6)):  # punctele de sudură
            vs, _ = rlathe(bm, [(0, h + 0.25), (0.5, h + 0.25), (0.35, h + 0.32), (0, h + 0.33)], 0.0, 12, 1)
            xf(bm, vs, T(x, y, 0))
        return finish(bm, "Celula_banda_nichel", [M["nichel"], M["otel_negru"]], angle=40)

    part(f"{tag}_Cuva", cached("cel_cuva", mk_can), root)
    part(f"{tag}_Manta_PVC", cached("cel_manta", mk_wrap), root, expl=(0, 0, -40))
    part(f"{tag}_Capac_plus", cached("cel_capac", mk_cap), root, expl=(0, 0, 18))
    part(f"{tag}_Garnitura", cached("cel_garnitura", mk_gasket), root, expl=(0, 0, 12))
    part(f"{tag}_Inel_izolator", cached("cel_inel", mk_ins), root, expl=(0, 0, 26))
    part(f"{tag}_Banda_nichel", cached("cel_banda", mk_tab), root, expl=(0, 0, 36))
    return root


# ---------------------------------------------------------------------------------------- pachetul 190s31p
PK = dict(L=PACK["L"], W=PACK["W"], floor=12.0, plate=8.0, sillW=56.0, wall=16.0, sillH=96.0, lidH=32.0,
          slot=216.0, cross=12.0, lane=40.0, channel=64.0, gap=4.0)


def pack_rows():
    """Centrele în x ale celor 10 rânduri de module (−x = spate, culoarul HV la spate)."""
    x0 = -PK["L"] / 2 + PK["wall"] + PK["lane"]
    return [x0 + r * (PK["slot"] + PK["cross"]) + PK["slot"] / 2 for r in range(10)]


def module_slots():
    """(index, rând, latura, x, y): 19 module; rândul din față (r = 9), latura dreaptă = BDU."""
    out = []
    yc = PK["channel"] / 2 + PK["gap"] + MOD["L"] / 2
    n = 0
    for r, x in enumerate(pack_rows()):
        for sy in (1, -1):
            if r == 9 and sy < 0:
                continue
            n += 1
            out.append((n, r, sy, x, sy * yc))
    return out


def mesh_tray(M):
    """Cuva: podea, praguri extrudate cu pereți interiori (cadrul anti-impact), pereți față/spate,
    traverse între rânduri, urechi de prindere pe caroserie."""
    def mk():
        bm = bmesh.new()
        L, W = PK["L"], PK["W"]
        f, sw, wall, H = PK["floor"], PK["sillW"], PK["wall"], PK["floor"] + PK["sillH"]
        prism(bm, rrect(L, W, 30.0, 6), 0.0, f, 0)
        # pereții față / spate
        for sx in (-1, 1):
            box(bm, (sx * (L / 2 - wall / 2), 0, (f + H) / 2), (wall, W - 2 * sw + 2, H - f), 0)
        # pragurile: profil extrudat cu 3 celule (vizibile la capete)
        for sy in (-1, 1):
            yc = sy * (W / 2 - sw / 2)
            for (dy, dz, w, h) in ((-sw / 2 + 2.5, 0, 5.0, H), (sw / 2 - 2.5, 0, 5.0, H), (0, -H / 2 + 2.5, sw, 5.0),
                                   (0, H / 2 - 3.0, sw, 6.0), (0, 0, sw, 4.0), (-6.0, H / 4, 4.0, H / 2)):
                box(bm, (0, yc + dy * sy, H / 2 + dz), (L - 60.0, w, h), 1)
            # urechi de prindere (12 pe latură)
            for i in range(12):
                x = -L / 2 + 140.0 + i * (L - 280.0) / 11
                pts = rrect(60.0, 46.0, 10.0, 5)
                vs, _ = prism(bm, [(px, py) for px, py in pts], 60.0, 70.0, 1)
                xf(bm, vs, T(x, yc + sy * (sw / 2 + 18.0), 0))
                vs, _ = cyl(bm, 7.5, 70.0, 70.4, 20, 2)
                xf(bm, vs, T(x, yc + sy * (sw / 2 + 26.0), 0))
        # capetele pragurilor (capace turnate)
        for sx in (-1, 1):
            for sy in (-1, 1):
                box(bm, (sx * (L / 2 - 30.0), sy * (W / 2 - sw / 2), H / 2), (60.0, sw, H), 0, 8.0)
        # traverse
        rows = pack_rows()
        for r in range(9):
            x = rows[r] + PK["slot"] / 2 + PK["cross"] / 2
            box(bm, (x, 0, f + 44.0), (PK["cross"], W - 2 * sw, 88.0), 1)
        return finish(bm, "Pachet_cuva", [M["alu_grafit"], M["alu_periat_x"], M["otel_negru"]], angle=30, bevel=1.5,
                      bseg=2)
    return cached("pachet_cuva", mk)


def mesh_cooling_plate(M):
    """Placa de bază / distribuție sub module: tablă cu canale ambutisate în serpentină (uleiul tur/retur)."""
    def mk():
        bm = bmesh.new()
        L, W = PK["L"] - 2 * PK["wall"] - 8.0, PK["W"] - 2 * PK["sillW"] - 8.0
        f = PK["floor"]
        prism(bm, rrect(L, W, 10.0, 4), f, f + 3.0, 0)
        yc = PK["channel"] / 2 + PK["gap"] + MOD["L"] / 2
        for (n, r, sy, x, y) in module_slots():
            path = []
            for k in range(5):  # serpentina: 5 treceri pe lungimea modulului
                xx = x - 80.0 + k * 40.0
                ya, yb = sy * (yc - 340.0), sy * (yc + 340.0)
                path += [(xx, ya), (xx, yb)] if k % 2 == 0 else [(xx, yb), (xx, ya)]
            for i in range(len(path) - 1):
                p, q = path[i], path[i + 1]
                tube(bm, [(p[0], p[1], f + 3.0), (q[0], q[1], f + 3.0)], 5.0, 8, 1)
        return finish(bm, "Placa_racire", [M["alu_periat_x"], M["alu_strunjit"]], angle=50, bevel=0.6, bseg=1)
    return cached("placa_racire_pachet", mk)


def mesh_oil_headers(M):
    """Colectoarele de ulei din canalul central (tur jos, retur sus, 16 × 16 mm) + racordurile la module."""
    def mk():
        bm = bmesh.new()
        L = PK["L"] - 2 * PK["wall"] - 30.0
        z0 = PK["floor"] + PK["plate"]
        box(bm, (0, 0, z0 + 16.0), (L, 16.0, 16.0), 0, 2.0)
        box(bm, (0, 0, z0 + 40.0), (L, 16.0, 16.0), 0, 2.0)
        for (n, r, sy, x, y) in module_slots():
            for dx, zz in ((-42.0, 16.0), (42.0, 40.0)):  # racordurile modulului (rotit: y_mod = −sy·x)
                xx = x + (sy * dx)
                tube(bm, [(xx, sy * 8.0, z0 + zz), (xx, sy * (PK["channel"] / 2 + PK["gap"] - 6.0), z0 + zz)],
                     5.0, 12, 1)
        for sx in (-1, 1):
            box(bm, (sx * L / 2, 0, z0 + 28.0), (20.0, 22.0, 60.0), 0, 3.0)
        return finish(bm, "Colectoare_ulei", [M["alu_periat_x"], M["alu_strunjit"]], angle=40, bevel=0.6, bseg=2)
    return cached("colectoare_ulei", mk)


def mesh_hv_links(M):
    """Legăturile serie dintre module (bare izolate portocalii pe laturile exterioare, între rânduri)
    și bara HV de trecere pe culoarul din spate."""
    def mk():
        bm = bmesh.new()
        z = PK["floor"] + PK["plate"] + MOD["topBar"] + 14.0
        xs = pack_rows()
        yt = PK["W"] / 2 - PK["sillW"] - 40.0  # dreptul terminalelor (capătul −x al modulului = spre prag)
        for sy in (1, -1):
            rmax = 9 if sy > 0 else 8
            for r in range(rmax):
                a, b = xs[r] + 60.0, xs[r + 1] - 60.0
                pts = bezier3((a, sy * yt, z), (a + 40.0, sy * yt, z + 18.0), (b - 40.0, sy * yt, z + 18.0), (b, sy * yt, z), 8)
                tube(bm, pts, 7.0, 10, 0)
        # bara de trecere pe culoarul din spate (latura + la latura −)
        xl = -PK["L"] / 2 + PK["wall"] + PK["lane"] / 2
        box(bm, (xl, 0, z - 6.0), (22.0, 2 * yt, 10.0), 0, 3.0)
        # cablurile principale spre BDU, pe deasupra canalului central
        pts = [(xs[0] - 60.0, -yt, z), (xl, -yt + 40.0, z + 10.0), (xl + 40.0, -60.0, z + 30.0),
               (xs[8], -40.0, z + 30.0), (xs[9] - 20.0, -150.0, z + 10.0)]
        tube(bm, bezier3(*pts[:4], 24) + [pts[4]], 11.0, 16, 0)
        pts = [(xs[9] - 60.0, yt, z), (xs[9] + 40.0, yt - 120.0, z + 30.0), (xs[9] + 40.0, 60.0, z + 30.0),
               (xs[9] + 10.0, -150.0, z + 10.0)]
        tube(bm, bezier3(*pts, 20), 11.0, 16, 0)
        return finish(bm, "Legaturi_HV", [M["portocaliu"]], angle=50)
    return cached("legaturi_hv", mk)


def mesh_daisy(M):
    """Lanțul de comunicație izolat (perechi răsucite) de-a lungul pragurilor, între plăcile BMS."""
    def mk():
        bm = bmesh.new()
        xs = pack_rows()
        z = PK["floor"] + PK["plate"] + 45.0
        yb = PK["W"] / 2 - PK["sillW"] - 14.0
        for sy in (1, -1):
            for off, mi in ((-2.5, 0), (2.5, 1)):
                pts = []
                for k in range(80):
                    x = xs[0] - 80.0 + (xs[9 if sy > 0 else 8] - xs[0] + 160.0) * k / 79
                    pts.append((x, sy * (yb + off * math.cos(k * 1.3)), z + off * math.sin(k * 1.3)))
                tube(bm, pts, 2.0, 6, mi)
        return finish(bm, "Lant_daisy", [M["cablu_negru"], M["cablu_alb"]], angle=60)
    return cached("lant_daisy", mk)


def bdu_meshes(M):
    """BDU: cutie neagră cu contactoarele principale, preîncărcarea, siguranța, pirosiguranța, șuntul, bare Cu."""
    D = {}
    def mk_box():
        bm = bmesh.new()
        w, l = 200.0, 740.0
        prism(bm, rrect(w, l, 12.0, 5), 0.0, 4.0, 0)
        ring_prism(bm, rrect(w, l, 12.0, 5), rrect(w - 8.0, l - 8.0, 8.0, 5), 4.0, 82.0, 0)
        for y in (-300.0, 300.0):  # conectorii HV pe fața spre capătul pachetului (+x)
            vs, _ = prism(bm, rrect(56.0, 40.0, 8.0, 4), 0.0, 34.0, 1)
            xf(bm, vs, T(w / 2, y, 44.0) @ Ry(math.pi / 2))
            vs, _ = rlathe(bm, [(13.0, 34.0), (17.0, 34.0), (17.0, 52.0), (13.0, 52.0)], 0.8, 32, 1)
            xf(bm, vs, T(w / 2, y, 44.0) @ Ry(math.pi / 2))
        return finish(bm, "BDU_cutie", [M["plastic_negru"], M["portocaliu"]], angle=35, bevel=1.0, bseg=2)
    D["cutie"] = cached("bdu_cutie", mk_box)

    def mk_int():
        bm = bmesh.new()
        for yy in (-200.0, -80.0):  # 2 contactoare Gigavac (corp negru, borne Cu)
            vs, _ = rlathe(bm, [(0, 4.0), (32.0, 4.0), (32.0, 58.0), (28.0, 64.0), (0, 64.0)], [0, 1.0, 3.0, 2.0, 0],
                           48, 0)
            xf(bm, vs, T(-20.0, yy, 0))
            for dx in (-13.0, 13.0):
                vs, _ = cyl(bm, 6.5, 64.0, 74.0, 24, 1); xf(bm, vs, T(-20.0 + dx, yy, 0))
                vs, _ = prism(bm, circle(8.0, 6, 0), 70.0, 75.0, 3); xf(bm, vs, T(-20.0 + dx, yy, 0))
        # siguranța Mersen (corp ceramic, capete Cu)
        vs, _ = rlathe(bm, [(0, -48.0), (17.0, -48.0), (17.0, -36.0), (15.0, -36.0), (15.0, 36.0), (17.0, 36.0),
                            (17.0, 48.0), (0, 48.0)], 0.8, 40, 2)
        xf(bm, vs, T(45.0, 60.0, 30.0) @ Rx(math.pi / 2))
        for s in (-1, 1):
            vs, _ = box(bm, (45.0, 60.0 + s * 62.0, 30.0), (30.0, 28.0, 4.0), 1, 1.0)
        # pirosiguranța (roșie), șuntul (bloc Cu cu electronică), rezistorul de preîncărcare (Al cu aripioare)
        vs, _ = rlathe(bm, [(0, 0), (12.0, 0), (12.0, 46.0), (6.0, 52.0), (0, 52.0)], 1.0, 32, 4)
        xf(bm, vs, T(45.0, 200.0, 30.0) @ Rx(math.pi / 2))
        box(bm, (-40.0, 170.0, 26.0), (46.0, 96.0, 40.0), 0, 4.0)
        box(bm, (-40.0, 170.0, 48.0), (12.0, 120.0, 6.0), 1, 1.0)
        box(bm, (45.0, -230.0, 22.0), (56.0, 70.0, 24.0), 5, 2.0)
        for k in range(6):
            box(bm, (45.0, -260.0 + k * 12.0, 38.0), (56.0, 3.0, 10.0), 5)
        # barele interioare
        for (a, b) in (((-20.0 - 13, -200.0), (-20.0 - 13, -80.0)), ((-7.0, -80.0), (45.0, 30.0)),
                       ((45.0, 90.0), (-40.0, 140.0)), ((-20.0 + 13, -200.0), (60.0, -300.0))):
            bar(bm, a, b, 16.0, 76.0, 80.0, 1)
        return finish(bm, "BDU_interior", [M["plastic_negru"], M["cupru_bara"], M["ceramic"], M["surub"], M["rosu"],
                                           M["alu_periat"]], angle=35, bevel=0.6, bseg=2)
    D["interior"] = cached("bdu_int", mk_int)

    def mk_lid():
        bm = bmesh.new()
        prism(bm, rrect(200.0, 740.0, 12.0, 5), 82.0, 86.0, 0)
        box(bm, (0.0, 0.0, 86.4), (80.0, 160.0, 0.8), 1)  # eticheta galbenă de avertizare HV
        return finish(bm, "BDU_capac", [M["alu_grafit"], M["galben"]], angle=35, bevel=0.8, bseg=2)
    D["capac"] = cached("bdu_capac", mk_lid)
    return D


def mesh_pack_lid(M, mat="capac_pachet"):
    """Capacul pachetului: flanșă perimetrală + coajă ambutisată cu 19 panouri (unul pe modul) + șuruburi."""
    def mk():
        bm = bmesh.new()
        L, W = PK["L"], PK["W"]
        z0 = PK["floor"] + PK["sillH"]
        ring_prism(bm, rrect(L, W, 30.0, 6), rrect(L - 120.0, W - 120.0, 24.0, 6), z0, z0 + 5.0, 0)
        prism(bm, rrect(L - 110.0, W - 110.0, 40.0, 8), z0, z0 + PK["lidH"] - 6.0, 0)
        for (n, r, sy, x, y) in module_slots():
            prism(bm, [(x + px, y + py) for px, py in rrect(PK["slot"] - 40.0, MOD["L"] - 80.0, 24.0, 5)],
                  z0 + PK["lidH"] - 6.5, z0 + PK["lidH"], 0)
        xs = pack_rows()
        prism(bm, [(xs[9] + px, -(PK["channel"] / 2 + PK["gap"] + MOD["L"] / 2) + py)
                   for px, py in rrect(PK["slot"] - 40.0, MOD["L"] - 80.0, 24.0, 5)],
              z0 + PK["lidH"] - 6.5, z0 + PK["lidH"] - 2.0, 0)
        k = 0
        for i in range(18):
            x = -L / 2 + 30.0 + i * (L - 60.0) / 17
            for sy in (-1, 1):
                vs, _ = rlathe(bm, [(0, z0 + 5.0), (6.5, z0 + 5.0), (6.5, z0 + 9.0), (0, z0 + 9.0)], [0, 0.8, 0.8, 0],
                               16, 1)
                xf(bm, vs, T(x, sy * (W / 2 - 28.0), 0))
        for i in range(1, 13):
            y = -W / 2 + 28.0 + i * (W - 56.0) / 13
            for sx in (-1, 1):
                vs, _ = rlathe(bm, [(0, z0 + 5.0), (6.5, z0 + 5.0), (6.5, z0 + 9.0), (0, z0 + 9.0)], [0, 0.8, 0.8, 0],
                               16, 1)
                xf(bm, vs, T(sx * (L / 2 - 28.0), y, 0))
        return finish(bm, "Pachet_capac_" + mat, [M[mat], M["surub_negru"]], angle=30, bevel=2.0, bseg=3)
    return cached("pachet_capac_" + mat, mk)


def mesh_bms_master(M):
    def extra(bm):
        box(bm, (-80.0, 40.0, 2.4), (24.0, 24.0, 1.6), 1, 0.4)
        box(bm, (120.0, 0, 7.0), (24.0, 60.0, 11.0), 5, 1.0)
        box(bm, (-120.0, -50.0, 7.0), (40.0, 18.0, 11.0), 5, 1.0)
    return pcb_mesh(M, "Placa_BMS_master", 300.0, 180.0, 110, 600, extra)


def build_pack(parent, tag, M, loc=(0, 0, 0), rot=None, expl=(0, 0, 0), glow=False, light_modules=True, lid=True):
    """Pachetul 190s31p (19 × 10s31p, 5 890 celule, 2 340 × 1 712 × 140 mm) în cadrul lui:
    x = lungimea (+x = față, BDU în rândul din față, dreapta), z în sus de la fundul cuvei."""
    root = empty(tag, parent, loc, rot, expl, size=0.5, root=True)
    root["ansamblu"] = "pachet 190s31p: 19 module 10s31p, 5 890 celule P50B, 684 V nominal (475–798 V), 155 Ah, 106 kWh"
    zc = PK["floor"] + PK["plate"]
    part(f"{tag}_Cuva_cadru_impact", mesh_tray(M), root, expl=(0, 0, -640))
    part(f"{tag}_Placa_racire", mesh_cooling_plate(M), root, expl=(0, 0, -400))
    part(f"{tag}_Colectoare_ulei", mesh_oil_headers(M), root, expl=(0, 0, -190))
    mods = empty(f"{tag}_Module", root, size=0.3)
    for (n, r, sy, x, y) in module_slots():
        # capătul +x al modulului (racordurile) spre canalul central
        build_module(mods, f"{tag}_M{n:02d}", M, loc=(x, y, zc), rot=Euler((0, 0, -sy * math.pi / 2)),
                     s=0.0, glow=glow, light=light_modules)
    part(f"{tag}_Lant_daisy", mesh_daisy(M), root)
    part(f"{tag}_Legaturi_HV", mesh_hv_links(M), root, expl=(0, 0, 260))
    D = bdu_meshes(M)
    xs = pack_rows()
    yb = -(PK["channel"] / 2 + PK["gap"] + MOD["L"] / 2)
    bdu = part(f"{tag}_BDU_cutie", D["cutie"], root, loc=(xs[9], yb, zc), expl=(0, 0, 400))
    part(f"{tag}_BDU_interior", D["interior"], bdu, loc=(0, 0, 0))
    part(f"{tag}_BDU_capac", D["capac"], root, loc=(xs[9], yb, zc), expl=(0, 0, 640))
    part(f"{tag}_BMS_master", mesh_bms_master(M), root, loc=(xs[8], 260.0, zc + MOD["H"] + 6.0), expl=(0, 0, 560))
    if lid:
        part(f"{tag}_Capac", mesh_pack_lid(M), root, expl=(0, 0, 1000))
    return root


# ============================================================================================ (d) platforma
def dcdc_meshes(M):
    """DC-DC-ul bidirecțional de 800 V, 4 faze intercalate: placă rece, 4 module SiC, 4 bobine toroidale
    (spirele se văd), condensatorul DC-link, bare, conectori HV portocalii. Cadrul: z în sus de la bază."""
    D = {}
    def mk_base():
        bm = bmesh.new()
        prism(bm, rrect(440.0, 320.0, 14.0, 5), 0.0, 22.0, 0)
        for k in range(14):  # aripioare pe flancuri
            box(bm, (-195.0 + k * 30.0, 0, 6.0), (4.0, 340.0, 12.0), 0)
        for sx in (-1, 1):  # racordurile de lichid
            vs, _ = rlathe(bm, [(0, 0), (9.0, 0), (9.0, 26.0), (10.5, 28.0), (7.0, 36.0), (0, 36.0)], 0.4, 24, 1)
            xf(bm, vs, T(sx * 220.0, 110.0 * sx, 11.0) @ Ry(sx * math.pi / 2))
        for x, y in ((-210, -150), (210, -150), (-210, 150), (210, 150)):
            vs, _ = rlathe(bm, [(0, 22.0), (5.0, 22.0), (5.0, 26.0), (0, 26.0)], [0, 0.6, 0.6, 0], 16, 2)
            xf(bm, vs, T(x, y, 0))
        return finish(bm, "DCDC_placa_rece", [M["alu_turnat"], M["alu_strunjit"], M["surub_negru"]], angle=35,
                      bevel=0.8, bseg=2)
    D["baza"] = cached("dcdc_baza", mk_base)

    def mk_toroid():
        bm = bmesh.new()
        R0, r0 = 46.0, 17.0
        rlathe(bm, [(R0 - r0 + 1, -r0 + 1), (R0 + r0 - 1, -r0 + 1), (R0 + r0 - 1, r0 - 1), (R0 - r0 + 1, r0 - 1)],
               4.0, 64, 1)
        turns = 46
        for t in range(turns):  # fiecare spiră: o buclă în jurul secțiunii miezului
            phi = TAU * t / turns
            pts = []
            for s in range(13):
                th = TAU * s / 12
                rr, zz = R0 + (r0 + 0.6) * math.cos(th), (r0 + 0.6) * math.sin(th)
                pts.append((rr * math.cos(phi), rr * math.sin(phi), zz))
            tube(bm, pts, 1.35, 6, 0, caps=False)
        xf(bm, bm.verts[:], T(0, 0, r0 + 24.0))
        return finish(bm, "DCDC_bobina_toroidala", [M["cupru_bobina"], M["ferita"]], angle=45)
    D["bobina"] = cached("dcdc_bobina", mk_toroid)

    def mk_cap():
        bm = bmesh.new()
        box(bm, (0, 0, 22.0 + 36.0), (110.0, 290.0, 72.0), 0, 6.0)
        box(bm, (0.0, 0.0, 22.0 + 72.4), (70.0, 150.0, 0.8), 1)
        for y in (-110.0, -60.0, 60.0, 110.0):
            vs, _ = cyl(bm, 5.0, 94.0, 104.0, 20, 2); xf(bm, vs, T(-30.0, y, 0))
            vs, _ = cyl(bm, 5.0, 94.0, 104.0, 20, 2); xf(bm, vs, T(30.0, y, 0))
        box(bm, (0, 0, 104.0), (90.0, 260.0, 3.0), 2)
        return finish(bm, "DCDC_condensator", [M["condensator"], M["galben"], M["cupru_bara"]], angle=35, bevel=0.8,
                      bseg=2)
    D["condensator"] = cached("dcdc_cond", mk_cap)

    def mk_conn():
        bm = bmesh.new()
        for (x, y) in ((-150.0, -170.0), (-80.0, -170.0), (80.0, 170.0), (150.0, 170.0)):
            vs, _ = prism(bm, rrect(54.0, 40.0, 8.0, 4), 0.0, 22.0, 0)
            xf(bm, vs, T(x, y, 40.0) @ Rx(-math.pi / 2 if y > 0 else math.pi / 2))
            vs, _ = rlathe(bm, [(12.0, 22.0), (16.5, 22.0), (16.5, 40.0), (12.0, 40.0)], 0.8, 32, 0)
            xf(bm, vs, T(x, y, 40.0) @ Rx(-math.pi / 2 if y > 0 else math.pi / 2))
        return finish(bm, "DCDC_conectori_HV", [M["portocaliu"]], angle=35, bevel=0.8, bseg=2)
    D["conectori"] = cached("dcdc_conectori", mk_conn)

    def mk_bus():
        bm = bmesh.new()
        for k in range(4):
            x = -150.0 + k * 100.0
            bar(bm, (x, -40.0), (x, 30.0), 12.0, 56.0, 59.0, 0)
        box(bm, (0, 30.0, 57.5), (330.0, 14.0, 3.0), 0)
        return finish(bm, "DCDC_bare", [M["cupru_bara"]], angle=35, bevel=0.5, bseg=1)
    D["bare"] = cached("dcdc_bare", mk_bus)
    D["sic"] = mesh_sic_module(M)
    return D


def build_dcdc(parent, tag, M, loc=(0, 0, 0), rot=None, expl=(0, 0, 0)):
    root = empty(tag, parent, loc, rot, expl, size=0.15, root=True)
    root["ansamblu"] = "DC-DC bidirecțional SiC, 4 faze intercalate, 800 V, 559 kW, 107 µH/fază, 1,78 mF"
    D = dcdc_meshes(M)
    part(f"{tag}_Placa_rece", D["baza"], root)
    for k in range(4):
        x = -150.0 + k * 100.0
        part(f"{tag}_Modul_SiC_{k + 1}", D["sic"], root, loc=(x, -95.0, 22.0), rot=Euler((0, 0, math.pi / 2)),
             expl=(0, 0, 120))
        part(f"{tag}_Bobina_{k + 1}", D["bobina"], root, loc=(x, 90.0, 22.0), expl=(0, 0, 160))
    part(f"{tag}_Condensator", D["condensator"], root, loc=(170.0, 0, 0), rot=Euler((0, 0, 0)), expl=(0, 0, 200))
    part(f"{tag}_Bare", D["bare"], root, expl=(0, 0, 240))
    part(f"{tag}_Conectori_HV", D["conectori"], root)
    return root


# ---------------------------------------------------------------------------------------- roți
def wheel_meshes(M, w, ro):
    """Roata în cadrul ei: z = axa, +z = fața exterioară; anvelopa (lățime w, rază ro), janta 21",
    discul de frână ventilat și găurit, etrierul."""
    rr = CAR["rim"]
    key = f"{int(w)}"
    W = {}
    def mk_tyre():
        bm = bmesh.new()
        h = w / 2
        prof = [(rr - 4, -h + 16), (rr + 10, -h - 1), (ro - 34, -h - 7), (ro - 12, -h + 6), (ro - 2, -h + 26)]
        for zg in (-0.27 * w, -0.08 * w, 0.12 * w, 0.30 * w):  # canelurile circumferențiale
            prof += [(ro, zg - 7.0), (ro - 7.0, zg - 4.5), (ro - 7.0, zg + 4.5), (ro, zg + 7.0)]
        prof += [(ro - 2, h - 26), (ro - 12, h - 6), (ro - 34, h + 7), (rr + 10, h + 1), (rr - 4, h - 16)]
        rads = [1.0, 6.0, 30.0, 14.0, 6.0] + [1.0, 0.6, 0.6, 1.0] * 4 + [6.0, 14.0, 30.0, 6.0, 1.0]
        rlathe(bm, prof, rads, 160, 0, 4)
        return finish(bm, f"Anvelopa_{key}", [M["anvelopa"]], angle=40)
    W["anvelopa"] = cached(f"anvelopa_{key}", mk_tyre)

    def mk_rim():
        bm = bmesh.new()
        h = w / 2
        A, B = 0, 1
        # butoiul și umerii (secțiune închisă)
        prof = [(rr - 14, -h + 10), (rr + 10, -h + 10), (rr + 10, -h + 18), (rr - 2, -h + 24), (rr - 10, -h + 40),
                (rr - 12, h - 44), (rr - 2, h - 26), (rr + 12, h - 18), (rr + 12, h - 8), (rr - 26, h - 6),
                (rr - 30, h - 36), (rr - 22, -h + 22)]
        rlathe(bm, prof, [1.0, 2.0, 3.0, 6.0, 10.0, 10.0, 6.0, 2.0, 2.0, 4.0, 6.0, 1.0], 128, A, 3)
        # butucul (concav) și capacul central
        zf = h - 70.0
        rlathe(bm, [(26.0, zf - 18), (98.0, zf - 18), (104.0, zf - 8), (100.0, zf + 6), (40.0, zf + 10), (26.0, zf + 6)],
               [1.0, 3.0, 4.0, 4.0, 2.0, 1.0], 96, A, 3)
        rlathe(bm, [(0, zf + 4), (36.0, zf + 4), (34.0, zf + 14), (0, zf + 16)], [0, 2.0, 3.0, 0], 48, B, 3)
        # 5 spițe duble, înclinate (concavitate), cu fața prelucrată
        for k in range(5):
            for s in (-1, 1):
                a = TAU * k / 5 + s * math.radians(6.5)
                pts = [(92.0, -17.0), (rr - 18.0, -9.0), (rr - 18.0, 9.0), (92.0, 17.0)]
                pts = [(x, y + s * (x - 92.0) * 0.09) for x, y in pts]
                vs, _ = prism(bm, round_poly(pts, 4.0, 3), -12.0, 12.0, A)
                for v in vs:
                    r = v.co.x
                    v.co.z += zf + (r - 92.0) / (rr - 110.0) * 52.0
                xf(bm, vs, Rz(a))
        # piulițele roții
        for k in range(5):
            a = TAU * (k + 0.5) / 5
            vs, _ = prism(bm, circle(9.5, 6, 0), zf + 6, zf + 20, B)
            xf(bm, vs, T(62.0 * math.cos(a), 62.0 * math.sin(a), 0))
        return finish(bm, f"Janta_{key}", [M["jante"], M["janta_neagra"]], angle=35, bevel=1.2, bseg=2)
    W["janta"] = cached(f"janta_{key}", mk_rim)

    def mk_disc():
        bm = bmesh.new()
        zc = w / 2 - 150.0
        rlathe(bm, [(130.0, zc - 17), (200.0, zc - 17), (200.0, zc + 17), (130.0, zc + 17)], 1.0, 128, 0, 2)
        rlathe(bm, [(70.0, zc + 17), (132.0, zc + 17), (132.0, zc + 22), (96.0, zc + 60), (70.0, zc + 62)],
               [1.0, 1.0, 4.0, 4.0, 1.0], 96, 1, 3)
        for k in range(48):  # găuri (pete întunecate pe ambele fețe)
            a = TAU * k / 48
            r = (150.0, 166.0, 182.0)[k % 3]
            for zz in (zc + 17.0, zc - 17.3):
                vs, _ = cyl(bm, 3.6, zz, zz + 0.3, 14, 2)
                xf(bm, vs, T(r * math.cos(a), r * math.sin(a), 0))
        return finish(bm, f"Disc_frana_{key}", [M["disc_frana"], M["alu_grafit"], M["otel_negru"]], angle=35)
    W["disc"] = cached(f"disc_{key}", mk_disc)

    def mk_caliper():
        bm = bmesh.new()
        zc = w / 2 - 150.0
        half = math.radians(34)
        outer = [(224.0 * math.cos(-half + 2 * half * k / 24), 224.0 * math.sin(-half + 2 * half * k / 24)) for k in range(25)]
        inner = [(168.0 * math.cos(half - 2 * half * k / 24), 168.0 * math.sin(half - 2 * half * k / 24)) for k in range(25)]
        prism(bm, round_poly(outer + inner, 10.0, 4), zc + 19.0, zc + 46.0, 0)
        prism(bm, round_poly(outer + inner, 10.0, 4), zc - 46.0, zc - 19.0, 0)
        box(bm, (226.0, 0, zc), (18.0, 120.0, 92.0), 0, 6.0)
        box(bm, (196.0, 0, zc + 46.5), (20.0, 70.0, 1.0), 1)  # inscripția (bandă albă)
        return finish(bm, "Etrier", [M["rosu"], M["alb"]], angle=35, bevel=2.0, bseg=3)
    W["etrier"] = cached("etrier", mk_caliper)
    return W


def build_wheel(parent, tag, M, front, loc, side):
    w = (CAR["tyreF"] if front else CAR["tyreR"])["w"]
    ro = (CAR["tyreF"] if front else CAR["tyreR"])["r"]
    W = wheel_meshes(M, w, ro)
    # z (axa roții) spre exterior: stânga (+y) Rx(-90°), dreapta (−y) Rx(+90°)
    rot = Euler((-math.pi / 2 if side > 0 else math.pi / 2, 0, 0))
    root = empty(tag, parent, loc, rot, (0, 0, 0), size=0.2, root=True)
    part(f"{tag}_Anvelopa", W["anvelopa"], root, expl=(0, 0, 160))
    part(f"{tag}_Janta", W["janta"], root, expl=(0, 0, 80))
    part(f"{tag}_Disc", W["disc"], root)
    # etrierul în spatele axei, sus (în cadrul roții: unghiul spre −x lume și +z lume)
    a = math.radians(220 if side > 0 else 140)
    part(f"{tag}_Etrier", W["etrier"], root, rot=Euler((0, 0, a)), expl=(0, 0, -60))
    return root


# ---------------------------------------------------------------------------------------- șasiu
def mesh_chassis(M):
    """Lonjeroanele (praguri extrudate), subcadrele tubulare față / spate, traverse."""
    def mk():
        bm = bmesh.new()
        # praguri: profil dreptunghiular 90 × 140, cu teșituri
        for sy in (-1, 1):
            vs, _ = prism(bm, round_poly([(-45, -70), (45, -70), (45, 70), (-45, 70)], 10.0, 3), -1180.0, 1180.0, 0)
            xf(bm, vs, T(0, sy * 945.0, 235.0) @ Ry(math.pi / 2))
        r = 26.0
        P = lambda x, y, z: (x, y, z)
        for sx in (-1, 1):  # subcadrele (sx = +1 față)
            xa, xb, xc = sx * 1180.0, sx * 1330.0, sx * 1960.0
            for sy in (-1, 1):
                for z in (250.0, 560.0):
                    tube(bm, [P(xa, sy * 945.0, 235.0 if z < 300 else 300.0), P(xb, sy * 470.0, z),
                              P(xc, sy * 470.0, z)], r, 14, 0)
                tube(bm, [P(xb, sy * 470.0, 250.0), P(xb, sy * 470.0, 560.0)], r, 14, 0)
                tube(bm, [P(xc, sy * 470.0, 250.0), P(xc, sy * 470.0, 560.0)], r, 14, 0)
                tube(bm, [P(xb, sy * 470.0, 250.0), P(xc, sy * 470.0, 560.0)], r * 0.8, 12, 0)
            for x in (xb, xc):
                for z in (250.0, 560.0):
                    tube(bm, [P(x, -470.0, z), P(x, 470.0, z)], r, 14, 0)
            # turnurile amortizoarelor
            for sy in (-1, 1):
                tube(bm, [P(sx * 1520.0 - sx * 120.0, sy * 470.0, 560.0), P(sx * 1520.0, sy * 560.0, 700.0),
                          P(sx * 1520.0 + sx * 120.0, sy * 470.0, 560.0)], r * 0.8, 12, 0)
        # traverse sub pachet
        for x in (-1180.0, 0.0, 1180.0):
            box(bm, (x, 0, 160.0), (80.0, 1890.0, 50.0), 1, 8.0)
        return finish(bm, "Sasiu", [M["vopsea_sasiu"], M["alu_turnat"]], angle=40, bevel=2.0, bseg=2)
    return cached("sasiu", mk)


def mesh_suspension(M, x, side, front):
    """Brațele triunghiulare, fuzeta, arcul elicoidal + amortizorul, la roata (x, side)."""
    key = f"susp_{'F' if front else 'S'}_{'L' if side > 0 else 'R'}"
    def mk():
        bm = bmesh.new()
        sy = side
        yt = (CAR["trackF"] if front else CAR["trackR"]) / 2
        yw = sy * (yt - 150.0)
        r = 15.0
        # brațe inferioare și superioare (A)
        for (xa, xb, z_in, z_out) in ((x - 220.0, x + 220.0, 250.0, 215.0), (x - 160.0, x + 160.0, 560.0, 520.0)):
            tube(bm, [(xa, sy * 470.0, z_in), (x, yw, z_out)], r, 12, 0)
            tube(bm, [(xb, sy * 470.0, z_in), (x, yw, z_out)], r, 12, 0)
            for xx in (xa, xb):  # bucșe
                vs, _ = cyl(bm, 24.0, -22.0, 22.0, 20, 2)
                xf(bm, vs, T(xx, sy * 470.0, z_in) @ Ry(math.pi / 2))
            vs, _ = rlathe(bm, [(0, -14.0), (20.0, -14.0), (20.0, 14.0), (0, 14.0)], 4.0, 20, 2)
            xf(bm, vs, T(x, yw, z_out))
        # fuzeta
        vs, _ = box(bm, (x, yw - sy * 20.0, 370.0), (90.0, 60.0, 330.0), 1, 12.0)
        # arc + amortizor
        b = Vector((x, sy * (yt - 270.0), 250.0))
        t = Vector((x, sy * 560.0, 700.0))
        d = (t - b)
        ln = d.length
        q = Vector((0, 0, 1)).rotation_difference(d.normalized())
        Mq = T(*b) @ q.to_matrix().to_4x4()
        vs, _ = rlathe(bm, [(0, 0), (24.0, 0), (24.0, ln * 0.55), (14.0, ln * 0.58), (14.0, ln), (0, ln)],
                       [0, 2.0, 2.0, 1.0, 1.0, 0], 32, 3)
        xf(bm, vs, Mq)
        pts = []
        turns, R = 7.5, 46.0
        for k in range(181):
            u = k / 180
            pts.append(Mq @ Vector((R * math.cos(TAU * turns * u), R * math.sin(TAU * turns * u), 40.0 + (ln - 90.0) * u)))
        tube(bm, pts, 8.5, 10, 4)
        for zz in (34.0, ln - 46.0):  # talerele
            vs, _ = rlathe(bm, [(0, zz), (60.0, zz), (60.0, zz + 6.0), (0, zz + 6.0)], 1.0, 32, 2)
            xf(bm, vs, Mq)
        return finish(bm, key, [M["otel_negru"], M["alu_turnat"], M["alu_strunjit"], M["otel_strunjit"], M["arc"]],
                      angle=40)
    return cached(key, mk)


def mesh_halfshaft(M, key, a, b):
    """Planetara: arbore + burdufuri (cuplaje homocinetice) la capete."""
    def mk():
        bm = bmesh.new()
        A, B = Vector(a), Vector(b)
        d = B - A
        q = Vector((0, 0, 1)).rotation_difference(d.normalized())
        Mq = T(*A) @ q.to_matrix().to_4x4()
        ln = d.length
        vs, _ = cyl(bm, 15.0, 0, ln, 24, 0); xf(bm, vs, Mq)
        for z0, s in ((0.0, 1), (ln, -1)):
            prof = [(0, z0)]
            for k in range(7):
                zz = z0 + s * (10.0 + k * 13.0)
                prof.append((44.0 - k * 3.6 + (6.0 if k % 2 else 0.0), zz))
            prof.append((0, z0 + s * 100.0))
            if s < 0:
                prof = prof[::-1]
            vs, _ = rlathe(bm, prof, 3.0, 32, 1); xf(bm, vs, Mq)
        return finish(bm, key, [M["otel_strunjit"], M["cauciuc"]], angle=40)
    return cached(key, mk)


def mesh_hv_cable(M, key, pts, r=11.0):
    def mk():
        bm = bmesh.new()
        tube(bm, pts, r, 16, 0)
        return finish(bm, key, [M["cablu_hv"]], angle=50)
    return cached(key, mk)


def smooth_path(ctrl, n=10):
    """Drum neted (Catmull–Rom) prin punctele de control."""
    P = [Vector(p) for p in ctrl]
    P = [P[0] + (P[0] - P[1])] + P + [P[-1] + (P[-1] - P[-2])]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
                                    (-p0 + 3 * p1 - 3 * p2 + p3) * t3)))
    out.append(tuple(P[-2]))
    return out


def unit_point(loc, rz, p):
    """Punctul p (mm, cadrul unității) în cadrul platformei, pentru unitatea la loc rotită cu rz în jurul lui z."""
    return tuple(Vector(loc) + Matrix.Rotation(rz, 3, "Z") @ Vector(p))


def build_platform(parent, tag, M, glow=True, loc=(0, 0, 0), rot=None):
    """Platforma „skateboard”: x înainte, y spre stânga, z în sus de la sol."""
    root = empty(tag, parent, loc, rot, size=1.0, root=True)
    root["ansamblu"] = ("platforma: 3 × YM720 (1 față + 2 spate), reductoare 1:4, invertoare SiC, DC-DC 800 V, "
                        "pachet 190s31p 106 kWh în podea")
    zp = PACK["ground"]
    pack = build_pack(root, f"{tag}_Pachet", M, loc=(0, 0, zp), glow=glow, light_modules=True, lid=False)
    # capacul pachetului ca piesă a platformei (se ridică la explodare, ca în 6.webp)
    part(f"{tag}_Pachet_capac", mesh_pack_lid(M, "alu_turnat"), root, loc=(0, 0, zp), expl=(0, 0, 900))
    part(f"{tag}_Sasiu", mesh_chassis(M), root)
    ax = CAR["wheelbase"] / 2
    zF, zR = CAR["tyreF"]["r"], CAR["tyreR"]["r"]
    # unitățile: față (centru, axa pe y), spate stânga / dreapta
    UF = ((ax, -100.0, zF), math.pi / 2)
    UL = ((-ax, 200.0, zR), math.pi / 2)
    UR = ((-ax, -200.0, zR), -math.pi / 2)
    for nm, (lc, rz) in (("Unitate_fata", UF), ("Unitate_spate_st", UL), ("Unitate_spate_dr", UR)):
        build_rear_unit(root, f"{tag}_{nm}", M, loc=lc, rot=Euler((0, 0, rz)), cable_ends=False)
    # roți, suspensii, planetare
    for (x, front, z) in ((ax, True, zF), (-ax, False, zR)):
        yt = (CAR["trackF"] if front else CAR["trackR"]) / 2
        for side in (1, -1):
            build_wheel(root, f"{tag}_Roata_{'F' if front else 'S'}{'L' if side > 0 else 'R'}", M, front,
                        (x, side * yt, z), side)
            part(f"{tag}_Suspensie_{'F' if front else 'S'}{'L' if side > 0 else 'R'}",
                 mesh_suspension(M, x, side, front), root)
    hs = [("F_st", (ax, 96.0, zF), (ax, CAR["trackF"] / 2 - 110.0, zF)),
          ("F_dr", (ax, -170.0, zF), (ax, -CAR["trackF"] / 2 + 110.0, zF)),
          ("S_st", (-ax, 396.0, zR), (-ax, CAR["trackR"] / 2 - 110.0, zR)),
          ("S_dr", (-ax, -396.0, zR), (-ax, -CAR["trackR"] / 2 + 110.0, zR))]
    for nm, a, b in hs:
        part(f"{tag}_Planetara_{nm}", mesh_halfshaft(M, f"planetara_{nm}", a, b), root)
    # DC-DC pe capacul pachetului, chiar în spatele BDU-ului
    zl = zp + PK["floor"] + PK["sillH"] + PK["lidH"]
    dc_loc = (760.0, -330.0, zl)
    build_dcdc(root, f"{tag}_DCDC", M, loc=dc_loc, rot=Euler((0, 0, math.pi / 2)))
    # cablurile HV: pachet (BDU, peretele față) -> DC-DC -> cele 3 invertoare (conectorul e la −x în cadrul unității)
    xs = pack_rows()
    bdu_y = -(PK["channel"] / 2 + PK["gap"] + MOD["L"] / 2)
    cables = []
    for k, dy in enumerate((-300.0, 300.0)):
        a = (PK["L"] / 2 + 60.0, bdu_y + dy, zp + PK["floor"] + PK["plate"] + 44.0)
        b = (dc_loc[0] + 170.0 + 30.0 * k, dc_loc[1] - 80.0 + 160.0 * k, zl + 40.0)
        cables.append((f"BDU_DCDC_{k}", [a, (a[0] + 90.0, a[1], a[2] + 30.0), (a[0] + 40.0, a[1] * 0.8 + b[1] * 0.2,
                                                                                zl + 120.0), (b[0] + 120.0, b[1], zl + 90.0), b]))
    for nm, (lc, rz) in (("F", UF), ("SL", UL), ("SR", UR)):
        for k, yy in enumerate((-24.0, 24.0)):
            e = unit_point(lc, rz, (-150.0, yy, 247.0))
            e2 = unit_point(lc, rz, (-190.0, yy, 300.0))
            s = (dc_loc[0] + (-200.0 if nm != "F" else 200.0), dc_loc[1] + (yy * 1.5), zl + 40.0)
            if nm == "F":
                mid = [(s[0] + 140.0, s[1], zl + 140.0), (e2[0] - 60.0, e2[1] - 60.0, e2[2] - 40.0)]
            else:
                mid = [(s[0] - 200.0, yy * 1.5 - 60.0, zl + 60.0), (-900.0, yy * 1.5 + (60.0 if nm == "SL" else -60.0),
                                                                  zl + 40.0),
                       (e2[0] + 260.0, e2[1], e2[2] + 30.0)]
            cables.append((f"DCDC_{nm}_{k}", [s] + mid + [e2, e]))
    for nm, ctrl in cables:
        part(f"{tag}_Cablu_HV_{nm}", mesh_hv_cable(M, f"cablu_{nm}", smooth_path(ctrl, 12)), root)
    return root


# ============================================================================================ explodare (drivere)
EXPLODE_TEXT = '''# explodare.py — generat de media/blender/componente.py
# Fiecare ansamblu are proprietatea "factor_explodare"; piesele au drivere pe location:
#   location = asamblat + factor_explodare(ansamblul cel mai apropiat) * explodare
# Pentru animație: cheiați obiectul ansamblului, ["factor_explodare"].
import bpy

def set_explodare(nume, f, cadru=None):
    a = bpy.data.objects[nume]
    a["factor_explodare"] = float(f)
    if cadru is not None:
        a.keyframe_insert(data_path='["factor_explodare"]', frame=cadru)
    bpy.context.view_layer.update()
'''


def factor_owner(o):
    p = o.parent
    while p is not None:
        if "factor_explodare" in p:
            return p
        p = p.parent
    return None


def install_drivers(objs):
    n = 0
    for o in objs:
        if "explodare" not in o:
            continue
        e = Vector(o["explodare"])
        if e.length < 1e-9:
            continue
        own = factor_owner(o)
        if own is None:
            continue
        a = Vector(o["asamblat"])
        for i in range(3):
            fc = o.driver_add("location", i)
            d = fc.driver
            d.type = "SCRIPTED"
            v = d.variables.new()
            v.name = "f"
            v.type = "SINGLE_PROP"
            v.targets[0].id = own
            v.targets[0].data_path = '["factor_explodare"]'
            d.expression = f"{a[i]:.6f} + f * {e[i]:.6f}"
        n += 1
    return n


def apply_explode(root, f):
    """Pune factorul și (pentru siguranță) calculează direct pozițiile."""
    root["factor_explodare"] = float(f)
    for o in root.children_recursive:
        if "explodare" in o and factor_owner(o) is not None:
            own = factor_owner(o)
            o.location = Vector(o["asamblat"]) + own["factor_explodare"] * Vector(o["explodare"])


# ============================================================================================ studio, lumini, camere
def look_at(o, target, up_axis="Y"):
    d = Vector(target) - o.location
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = d.to_track_quat("-Z", up_axis)


def area(coll, name, loc, target, size, size_y=None, energy=None, color=(1, 1, 1), spread=180.0,
         shape="RECTANGLE", glossy=True, diffuse=True, E=None):
    """Lumină de suprafață. E = iluminarea dorită în țintă (W/m², ~3 = expunere „normală” sub AgX);
    puterea se calculează P ≈ E·π·d², deci luminile rămân calibrate oricum s-ar muta."""
    ld = bpy.data.lights.new(name, "AREA")
    ld.shape = shape
    ld.size = size
    ld.size_y = size_y if size_y is not None else size
    if E is not None:
        d = (Vector(target) - Vector(loc)).length
        energy = E * math.pi * d * d
    ld.energy = energy if energy is not None else 50.0
    ld.color = color
    ld.spread = math.radians(spread)
    o = bpy.data.objects.new(name, ld)
    coll.objects.link(o)
    o.location = Vector(loc)
    look_at(o, target)
    o.visible_camera = False
    o.visible_glossy = glossy
    o.visible_diffuse = diffuse
    return o


def camera(coll, name, loc, target, lens=50.0, fstop=None, focus=None, shift=(0.0, 0.0), roll=0.0):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens
    cd.sensor_width = 36.0
    cd.clip_start = 0.005
    cd.clip_end = 200.0
    cd.shift_x, cd.shift_y = shift
    o = bpy.data.objects.new(name, cd)
    coll.objects.link(o)
    o.location = Vector(loc)
    look_at(o, target)
    if roll:
        o.rotation_quaternion = o.rotation_quaternion @ Quaternion((0, 0, 1), math.radians(roll))
    if fstop:
        cd.dof.use_dof = True
        cd.dof.aperture_fstop = fstop
        cd.dof.aperture_blades = 7
        cd.dof.aperture_rotation = math.radians(10)
        cd.dof.focus_distance = (Vector(focus if focus is not None else target) - Vector(loc)).length
    return o


def cyclorama(coll, name, mat, width=30.0, depth=14.0, height=10.0, radius=3.5, y_wall=6.0, z0=0.0):
    """Fundal curbat: podea + racordare + perete (normală spre +z / -y)."""
    bm = bmesh.new()
    prof = [(-depth, z0)]
    for k in range(17):
        a = -math.pi / 2 + (math.pi / 2) * k / 16
        prof.append((y_wall - radius + radius * math.cos(a) * 1.0 + 0.0, z0 + radius + radius * math.sin(a)))
    prof.append((y_wall, z0 + height))
    rows = []
    for x in (-width / 2, width / 2):
        rows.append([bm.verts.new((x, y, z)) for y, z in prof])
    for i in range(len(prof) - 1):
        bm.faces.new((rows[0][i], rows[1][i], rows[1][i + 1], rows[0][i + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    for f in bm.faces:
        if f.normal.z < -0.1 or f.normal.y > 0.1:
            f.normal_flip()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    me.materials.append(mat)
    me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    coll.objects.link(o)
    return o


def world(name, color, strength=1.0, top=None):
    w = bpy.data.worlds.new(name)
    w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    bg = n["Background"]
    bg.inputs["Strength"].default_value = strength
    if top is None:
        bg.inputs["Color"].default_value = (*color, 1)
    else:  # gradient vertical (jos -> sus), doar pentru reflexii și fundal
        tc = n.new("ShaderNodeTexCoord")
        sep = n.new("ShaderNodeSeparateXYZ")
        l.new(tc.outputs["Generated"], sep.inputs[0])
        ramp = n.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position = 0.45
        ramp.color_ramp.elements[1].position = 0.75
        ramp.color_ramp.elements[0].color = (*color, 1)
        ramp.color_ramp.elements[1].color = (*top, 1)
        l.new(sep.outputs[2], ramp.inputs["Fac"])
        l.new(ramp.outputs["Color"], bg.inputs["Color"])
    return w


def world_studio(name, cam_color, base_lo, base_hi, boxes=(), strength=1.0, cam_top=None):
    """Lume în două straturi:
      * razele camerei văd fundalul (cam_color, opțional gradient până la cam_top) — negru adânc / gri;
      * toate celelalte raze (reflexii, iluminare indirectă) văd un „HDRI de studio” procedural:
        gradient vertical base_lo -> base_hi + casete de lumină moi (softbox-uri) date ca
        (azimut°, elevație°, lățime°, înălțime°, intensitate). Așa metalele au ce reflecta (gradienți lungi,
        ca în fotografia de produs), iar fundalul rămâne curat."""
    w = bpy.data.worlds.new(name)
    w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    for nd in list(n):
        n.remove(nd)
    out = n.new("ShaderNodeOutputWorld")
    tc = n.new("ShaderNodeTexCoord")
    sep = n.new("ShaderNodeSeparateXYZ")
    l.new(tc.outputs["Generated"], sep.inputs[0])  # pentru lume, Generated = direcția razei

    def mathn(op, a, b=None, v=None):
        m = n.new("ShaderNodeMath"); m.operation = op
        for idx, s in enumerate((a, b)):
            if s is None:
                continue
            if isinstance(s, (int, float)):
                m.inputs[idx].default_value = s
            else:
                l.new(s, m.inputs[idx])
        return m.outputs[0]

    # gradient vertical
    mr = n.new("ShaderNodeMapRange")
    mr.inputs["From Min"].default_value = -0.3
    mr.inputs["From Max"].default_value = 0.9
    l.new(sep.outputs[2], mr.inputs["Value"])
    mx = n.new("ShaderNodeMix"); mx.data_type = "RGBA"
    l.new(mr.outputs["Result"], mx.inputs["Factor"])
    mx.inputs[6].default_value = (*base_lo, 1)
    mx.inputs[7].default_value = (*base_hi, 1)
    col = mx.outputs[2]
    # softbox-uri: fereastră netedă în azimut și elevație
    az = mathn("ARCTAN2", sep.outputs[1], sep.outputs[0])
    el = mathn("ARCSINE", sep.outputs[2])
    total = None
    for (a_deg, e_deg, wa, we, k) in boxes:
        wr = n.new("ShaderNodeMath"); wr.operation = "WRAP"  # (az - a0) adus în [-π, π]
        l.new(mathn("SUBTRACT", az, math.radians(a_deg)), wr.inputs[0])
        wr.inputs[1].default_value = math.pi
        wr.inputs[2].default_value = -math.pi
        da = mathn("ABSOLUTE", wr.outputs[0])
        de = mathn("ABSOLUTE", mathn("SUBTRACT", el, math.radians(e_deg)))
        fa = n.new("ShaderNodeMapRange")
        fa.interpolation_type = "SMOOTHSTEP"
        fa.inputs["From Min"].default_value = math.radians(wa / 2)
        fa.inputs["From Max"].default_value = math.radians(wa / 2) * 0.6
        l.new(da, fa.inputs["Value"])
        fe = n.new("ShaderNodeMapRange")
        fe.interpolation_type = "SMOOTHSTEP"
        fe.inputs["From Min"].default_value = math.radians(we / 2)
        fe.inputs["From Max"].default_value = math.radians(we / 2) * 0.6
        l.new(de, fe.inputs["Value"])
        f = mathn("MULTIPLY", mathn("MULTIPLY", fa.outputs["Result"], fe.outputs["Result"]), k)
        total = f if total is None else mathn("ADD", total, f)
    if total is not None:
        add = n.new("ShaderNodeMix"); add.data_type = "RGBA"; add.blend_type = "ADD"
        add.inputs["Factor"].default_value = 1.0
        l.new(col, add.inputs[6])
        cm = n.new("ShaderNodeCombineXYZ")
        for i in range(3):
            l.new(total, cm.inputs[i])
        l.new(cm.outputs[0], add.inputs[7])
        col = add.outputs[2]
    env = n.new("ShaderNodeBackground")
    env.inputs["Strength"].default_value = strength
    l.new(col, env.inputs["Color"])
    bgc = n.new("ShaderNodeBackground")
    bgc.inputs["Strength"].default_value = 1.0
    if cam_top is None:
        bgc.inputs["Color"].default_value = (*cam_color, 1)
    else:
        mr2 = n.new("ShaderNodeMapRange")
        mr2.inputs["From Min"].default_value = -0.2
        mr2.inputs["From Max"].default_value = 0.5
        l.new(sep.outputs[2], mr2.inputs["Value"])
        mx2 = n.new("ShaderNodeMix"); mx2.data_type = "RGBA"
        l.new(mr2.outputs["Result"], mx2.inputs["Factor"])
        mx2.inputs[6].default_value = (*cam_color, 1)
        mx2.inputs[7].default_value = (*cam_top, 1)
        l.new(mx2.outputs[2], bgc.inputs["Color"])
    lp = n.new("ShaderNodeLightPath")
    ms = n.new("ShaderNodeMixShader")
    l.new(lp.outputs["Is Camera Ray"], ms.inputs["Fac"])
    l.new(env.outputs[0], ms.inputs[1])
    l.new(bgc.outputs[0], ms.inputs[2])
    l.new(ms.outputs[0], out.inputs["Surface"])
    return w


def studio_mats():
    sm = {}
    sm["gri"] = principled("Fundal_gri", (0.42, 0.43, 0.45), 0.0, 0.75)
    sm["alb"] = principled("Fundal_alb", (0.72, 0.72, 0.73), 0.0, 0.7)
    sm["albastru"] = principled("Podea_albastra_lucioasa", (0.012, 0.022, 0.04), 0.0, 0.26, spec=0.5)
    sm["negru_lucios"] = principled("Podea_neagra_lucioasa", (0.006, 0.006, 0.007), 0.0, 0.16, spec=0.5)
    sm["masa"] = grain(principled("Masa_aluminiu_periat", (0.25, 0.26, 0.28), 1.0, 0.32, aniso=0.6), 600, 0.05,
                       stretch=(1, 90, 1))
    return sm


# ============================================================================================ randare
def setup_render(sc, args, samples, res):
    sc.render.engine = "CYCLES"
    cy = sc.cycles
    if args["gpu"]:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        kind = "OPTIX" if args["optix"] else "CUDA"  # GTX 1060 (Pascal): CUDA sigur; OptiX doar dacă driverul îl suportă
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            used = []
            for d in prefs.devices:
                d.use = d.type == kind
                if d.use:
                    used.append(d.name)
            if not used:
                raise RuntimeError(f"niciun dispozitiv {kind}")
            cy.device = "GPU"
            print(f"[componente] GPU: {kind}, {used}", flush=True)
        except Exception as ex:  # cade elegant pe CPU
            print(f"[componente] GPU indisponibil ({ex}); randez pe CPU", flush=True)
            cy.device = "CPU"
    else:
        cy.device = "CPU"
    cy.samples = samples
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.02 if args["gpu"] else 0.04
    cy.use_denoising = True
    cy.denoiser = "OPENIMAGEDENOISE"
    cy.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    cy.denoising_prefilter = "ACCURATE"
    cy.max_bounces = 10
    cy.diffuse_bounces = 3
    cy.glossy_bounces = 6
    cy.transmission_bounces = 6
    cy.transparent_max_bounces = 8
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    cy.blur_glossy = 0.6
    cy.sample_clamp_indirect = 8.0
    cy.use_light_tree = True
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.color_depth = "8"
    sc.render.image_settings.compression = 90
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Punchy"
    sc.view_settings.exposure = 0.0
    sc.render.use_persistent_data = False


def setup_compositor(sc, bloom=0.5, threshold=1.0, size=7, fog=0.0, vignette=0.25, dispersion=0.0):
    sc.use_nodes = True
    nt = sc.node_tree
    for nd in list(nt.nodes):
        nt.nodes.remove(nd)
    rl = nt.nodes.new("CompositorNodeRLayers")
    cur = rl.outputs["Image"]
    if bloom > 0:
        g = nt.nodes.new("CompositorNodeGlare")
        g.glare_type = "BLOOM"
        g.quality = "HIGH"
        g.mix = bloom - 1.0  # -1 = doar imaginea, 0 = jumătate
        g.threshold = threshold
        g.size = size
        nt.links.new(cur, g.inputs["Image"])
        cur = g.outputs["Image"]
    if fog > 0:
        g2 = nt.nodes.new("CompositorNodeGlare")
        g2.glare_type = "FOG_GLOW"
        g2.quality = "HIGH"
        g2.mix = fog - 1.0
        g2.threshold = threshold * 1.5
        g2.size = 8
        nt.links.new(cur, g2.inputs["Image"])
        cur = g2.outputs["Image"]
    if dispersion > 0:
        ld = nt.nodes.new("CompositorNodeLensdist")
        ld.inputs["Dispersion"].default_value = dispersion
        ld.use_fit = True
        nt.links.new(cur, ld.inputs["Image"])
        cur = ld.outputs["Image"]
    if vignette > 0:
        em = nt.nodes.new("CompositorNodeEllipseMask")
        em.width = 1.15
        em.height = 1.25
        bl = nt.nodes.new("CompositorNodeBlur")
        bl.filter_type = "GAUSS"
        bl.use_relative = True
        bl.factor_x = bl.factor_y = 0.35
        bl.size_x = bl.size_y = 200
        nt.links.new(em.outputs["Mask"], bl.inputs["Image"])
        mr = nt.nodes.new("CompositorNodeMapRange")
        mr.inputs["To Min"].default_value = 1.0 - vignette
        mr.inputs["To Max"].default_value = 1.0
        nt.links.new(bl.outputs["Image"], mr.inputs["Value"])
        mx = nt.nodes.new("CompositorNodeMixRGB")
        mx.blend_type = "MULTIPLY"
        nt.links.new(cur, mx.inputs[1])
        nt.links.new(mr.outputs["Value"], mx.inputs[2])
        cur = mx.outputs["Image"]
    co = nt.nodes.new("CompositorNodeComposite")
    nt.links.new(cur, co.inputs["Image"])


# ============================================================================================ cadre
SHOT = {}  # nume -> dict(coll_asm, studio, camera, world, explode, samples, comp)


def collection_visibility(keep):
    vl = bpy.context.view_layer
    for lc in vl.layer_collection.children:
        lc.exclude = lc.name not in keep


def M_rot_axis_x_up():
    """Cadrul motorului (z = axa, +x = borne) -> lume: axa pe +X, bornele în sus (+Z)."""
    return Matrix(((0, 0, 1), (0, -1, 0), (1, 0, 0)))


# Studio „negru” comun (motor explodat, unitatea spate): HDRI de reflexie întunecat cu softbox-uri
# (azimut, elevație, lățime, înălțime, intensitate). Camera privește spre +y, deci azimutul -90° = în spatele camerei.
DARK_BOXES = [(-120.0, 55.0, 70.0, 30.0, 3.0),   # softbox mare sus-stânga-față (cheia, în reflexii)
              (-60.0, 20.0, 18.0, 50.0, 2.2),    # bandă verticală dreapta-față
              (90.0, 35.0, 120.0, 10.0, 3.5),    # bandă de contur în spate, sus
              (60.0, -5.0, 100.0, 8.0, 1.5),     # bandă de contur în spate, jos
              (180.0, 15.0, 14.0, 40.0, 2.0),    # bandă laterală stânga
              (0.0, 15.0, 14.0, 40.0, 2.0)]      # bandă laterală dreapta


def shot_motor_explodat(M, SM):
    new_collection("A_motor_explodat")
    # axa motorului pe +X (capacul spate, cu nervurile, spre cameră), bornele în sus — ca în 5.webp
    root = build_ym720(None, "YM720", rot=M_rot_axis_x_up(), M=M)
    st = new_collection("S_motor_explodat")
    w = world_studio("W_negru", (0.0, 0.0, 0.0), (0.0, 0.0, 0.0), (0.012, 0.012, 0.014), DARK_BOXES, 1.0)
    T0 = (0.0, 0.0, 0.0)
    area(st, "L_cheie", (-0.9, -1.2, 1.4), T0, 1.6, 0.8, E=2.2, color=(1.0, 0.98, 0.95), spread=80)
    area(st, "L_contur_sus", (0.2, 1.4, 1.0), T0, 2.4, 0.15, E=5.0, color=(0.90, 0.95, 1.0), spread=40)
    area(st, "L_contur_jos", (-0.3, 1.3, -0.8), T0, 2.4, 0.15, E=2.5, color=(1.0, 0.96, 0.92), spread=40)
    area(st, "L_lateral_dr", (1.7, -0.5, 0.3), T0, 0.2, 1.4, E=2.0, color=(1.0, 0.96, 0.92), spread=45)
    area(st, "L_lateral_st", (-1.8, 0.2, 0.2), T0, 0.2, 1.4, E=1.5, color=(0.92, 0.96, 1.0), spread=45)
    area(st, "L_umplere", (0.1, -2.2, 0.0), T0, 2.0, 1.0, E=0.25, spread=120)
    # camera puțin sub axă: capătul apropiat (stânga) apare mai sus -> linia coboară spre dreapta, ca în 5.webp
    cam = camera(st, "C_motor_explodat", (-1.02, -1.22, -0.16), (0.03, 0.0, 0.0), 44.0, 9.0, (0.0, 0.0, 0.0),
                 shift=(0.0, 0.045), roll=4.0)
    SHOT["motor_explodat"] = dict(colls=["A_motor_explodat", "S_motor_explodat"], cam=cam, world=w,
                                  roots=[(root, 1.0)], samples=40,
                                  comp=dict(bloom=0.10, threshold=1.6, size=6, vignette=0.35))


def add_cutaway(root, M, angle_deg=0.0):
    """Sfertul tăiat (ca în 4.webp): o cutie-cuțit în cadranul x>0, y>0 rotit cu angle_deg, de la z = -1 în față.
    Statorul (miezuri, bobine) rămâne întreg, deci segmentele apar ca în secțiunea YASA."""
    bm = bmesh.new()
    box(bm, (300.0, 300.0, 150.0), (600.0, 600.0, 302.0))
    me = finish(bm, "Cutit_sectiune", [M["alu_taiat"]], smooth=False)
    cut = part(root.name + "_cutit", me, root, rot=Euler((0, 0, math.radians(angle_deg))))
    cut.hide_render = True
    cut.display_type = "WIRE"
    names = ["_Capac_fata", "_Capac_fata_suruburi", "_Simering", "_Rotor_fata_disc", "_Rotor_fata_suruburi",
             "_Rotor_fata_magneti", "_Arbore", "_Stator_butuc", "_Rulment_fata", "_Carcasa", "_Stator_inel_izolatie"]
    for nm in names:
        o = bpy.data.objects.get(root.name + nm)
        if o is None:
            continue
        md = o.modifiers.new("Sectiune", "BOOLEAN")
        md.operation = "DIFFERENCE"
        md.solver = "EXACT"
        md.object = cut
        md.use_self = True
        md.use_hole_tolerant = True
        # fețele tăiate ale pieselor metalice primesc aluminiul „proaspăt frezat”; compozitul rămâne negru
        md.material_mode = "INDEX" if nm in ("_Carcasa",) else "TRANSFER"
    return cut


GREY_BOXES = [(-130.0, 50.0, 80.0, 40.0, 2.5), (-30.0, 25.0, 40.0, 40.0, 1.2), (90.0, 40.0, 100.0, 20.0, 1.5),
              (180.0, 10.0, 30.0, 40.0, 1.0)]


def shot_motor_sectiune(M, SM):
    new_collection("A_motor_sectiune")
    # fața motorului spre cameră-stânga, bornele spre dreapta (ca în 4.webp); motorul stă pe podea
    R = Euler((math.radians(90), 0, math.radians(-50))).to_matrix()
    root = build_ym720(None, "YM720_sectiune", loc=(0, 0, 186.0), rot=R, M=M)
    add_cutaway(root, M, angle_deg=95.0)
    st = new_collection("S_motor_sectiune")
    cyclorama(st, "Fundal_gri", SM["gri"], 16.0, 8.0, 8.0, 2.5, 3.0)
    w = world_studio("W_gri", (0.5, 0.5, 0.5), (0.06, 0.06, 0.065), (0.30, 0.31, 0.33), GREY_BOXES, 0.7)
    T0 = (0.0, 0.0, 0.18)
    area(st, "L_cheie", (-1.3, -1.3, 1.7), T0, 2.0, 1.4, E=2.6, color=(1.0, 0.98, 0.96), spread=90)
    area(st, "L_umplere", (1.5, -1.6, 0.5), T0, 1.6, 1.6, E=0.9, color=(0.95, 0.97, 1.0), spread=120)
    area(st, "L_contur", (0.8, 1.0, 1.2), T0, 2.2, 0.25, E=4.0, color=(1.0, 1.0, 1.0), spread=45)
    area(st, "L_fundal", (0.6, 1.6, 2.4), (0.6, 3.0, 0.8), 3.0, 1.5, E=2.0, spread=120)
    cam = camera(st, "C_motor_sectiune", (-0.66, -1.40, 0.46), T0, 70.0, 4.0, None, shift=(0.0, 0.0))
    SHOT["motor_sectiune"] = dict(colls=["A_motor_sectiune", "S_motor_sectiune"], cam=cam, world=w,
                                  roots=[(root, 0.0)], samples=40,
                                  comp=dict(bloom=0.06, threshold=2.0, size=6, vignette=0.15))


def shot_unitate_spate(M, SM):
    new_collection("A_unitate_spate")
    root = build_rear_unit(None, "Unitate_spate", M, rot=Euler((0, 0, math.radians(0))))
    st = new_collection("S_unitate_spate")
    w = world_studio("W_negru_us", (0.0, 0.0, 0.0), (0.0, 0.0, 0.0), (0.012, 0.012, 0.014), DARK_BOXES, 1.0)
    cyclorama(st, "Podea_neagra", SM["negru_lucios"], 20.0, 10.0, 8.0, 3.0, 6.0, z0=-0.20)
    T0 = (0.30, 0.0, 0.25)
    area(st, "L_cheie", (-0.5, -1.4, 1.9), T0, 1.8, 0.9, E=1.0, color=(1.0, 0.98, 0.95), spread=80)
    area(st, "L_reductor", (1.2, -1.2, 0.9), (0.75, 0.0, 0.2), 1.0, 0.6, E=1.6, color=(1.0, 0.98, 0.95), spread=70)
    area(st, "L_contur_sus", (0.7, 1.6, 1.5), T0, 3.0, 0.2, E=5.0, color=(0.92, 0.96, 1.0), spread=40)
    area(st, "L_contur_st", (-1.5, 1.0, 0.6), T0, 0.2, 2.0, E=3.0, color=(1.0, 0.96, 0.92), spread=40)
    area(st, "L_lateral_dr", (2.1, -0.6, 0.6), T0, 0.3, 1.8, E=2.0, color=(1.0, 0.95, 0.9), spread=45)
    area(st, "L_umplere", (0.0, -2.4, 0.3), T0, 2.0, 1.0, E=0.25, spread=120)
    cam = camera(st, "C_unitate_spate", (-0.85, -1.85, 0.95), (0.42, 0.0, 0.27), 50.0, 8.0, (0.30, 0.0, 0.25))
    SHOT["unitate_spate"] = dict(colls=["A_unitate_spate", "S_unitate_spate"], cam=cam, world=w,
                                 roots=[(root, 1.0)], samples=40,
                                 comp=dict(bloom=0.10, threshold=1.6, size=6, vignette=0.35))


LIGHT_BOXES = [(-120.0, 55.0, 90.0, 40.0, 2.2), (-40.0, 30.0, 40.0, 40.0, 1.4), (100.0, 40.0, 120.0, 25.0, 1.6),
               (180.0, 15.0, 40.0, 40.0, 1.2), (0.0, 15.0, 40.0, 40.0, 1.2)]


def shot_pachet_explodat(M, SM):
    """Pachetul explodat pe verticală, în studio deschis (ca 7.png)."""
    new_collection("A_pachet_explodat")
    root = build_pack(None, "Pachet", M, rot=Euler((0, 0, math.radians(0))), glow=False, light_modules=True)
    st = new_collection("S_pachet_explodat")
    cyclorama(st, "Fundal_alb", SM["alb"], 40.0, 16.0, 16.0, 5.0, 9.0, z0=-0.45)
    w = world_studio("W_alb", (0.8, 0.8, 0.8), (0.25, 0.25, 0.26), (0.85, 0.86, 0.88), LIGHT_BOXES, 1.0)
    T0 = (0.0, 0.0, 0.30)
    area(st, "L_cheie", (-2.6, -3.4, 5.4), T0, 4.0, 3.0, E=3.4, color=(1.0, 0.98, 0.96), spread=100)
    area(st, "L_umplere", (4.2, -3.0, 2.0), T0, 3.0, 3.0, E=1.1, color=(0.95, 0.97, 1.0), spread=120)
    area(st, "L_contur", (1.5, 4.5, 3.8), T0, 5.0, 0.6, E=2.6, spread=60)
    area(st, "L_fundal", (0.0, 5.0, 6.0), (0.0, 9.0, 1.0), 6.0, 3.0, E=1.2, spread=120)
    cam = camera(st, "C_pachet_explodat", (4.5, -3.85, 2.55), (0.05, 0.0, 0.02), 36.0, 11.0, None)
    SHOT["pachet_explodat"] = dict(colls=["A_pachet_explodat", "S_pachet_explodat"], cam=cam, world=w,
                                   roots=[(root, 1.0)], samples=32,
                                   comp=dict(bloom=0.08, threshold=2.0, vignette=0.12))


def shot_platforma(M, SM):
    """Platforma 3/4 de sus, capacul pachetului ridicat, celulele luminând cyan, podea albastră lucioasă (6.webp)."""
    new_collection("A_platforma")
    root = build_platform(None, "Platforma", M, glow=True)
    st = new_collection("S_platforma")
    cyclorama(st, "Podea_albastra", SM["albastru"], 60.0, 24.0, 20.0, 6.0, 14.0)
    w = world_studio("W_albastru", (0.02, 0.03, 0.045), (0.0, 0.0, 0.0), (0.03, 0.045, 0.07),
                     [(-120.0, 60.0, 90.0, 30.0, 1.0), (90.0, 30.0, 140.0, 12.0, 1.2), (180.0, 20.0, 30.0, 30.0, 0.7),
                      (0.0, 20.0, 30.0, 30.0, 0.7)], 1.0)
    T0 = (0.0, 0.0, 0.45)
    area(st, "L_cheie", (-1.5, -2.5, 5.2), T0, 5.0, 3.0, E=0.9, color=(0.92, 0.96, 1.0), spread=90)
    area(st, "L_contur", (-4.5, 3.0, 2.4), T0, 6.0, 0.6, E=2.2, color=(0.85, 0.92, 1.0), spread=50, glossy=False)
    area(st, "L_lateral", (5.0, 2.0, 1.6), T0, 0.6, 4.0, E=1.4, color=(1.0, 0.97, 0.92), spread=60)
    area(st, "L_umplere", (4.0, -4.5, 1.5), T0, 4.0, 2.0, E=0.35, spread=120)
    cam = camera(st, "C_platforma", (4.6, -4.7, 4.05), (-0.05, 0.05, 0.40), 43.0, 14.0, None)
    SHOT["platforma"] = dict(colls=["A_platforma", "S_platforma"], cam=cam, world=w, roots=[(root, 1.0)],
                             samples=32, comp=dict(bloom=0.18, threshold=1.2, size=7, fog=0.0, vignette=0.3))


def shot_celula_macro(M, SM):
    """Macro: o celulă P50B în picioare și una culcată, pe barele de cupru ale unui modul; în spate firele de
    bond și rândurile de celule se pierd în profunzimea de câmp (f/2.8, 100 mm)."""
    new_collection("A_celula_macro")
    rz = math.radians(-20)
    mod = build_module(None, "Modul", M, rot=Euler((0, 0, rz)), s=1.0, glow=False, light=False)
    zt = MOD["topBar"]
    cell = build_cell_hero(mod, "Celula_P50B", M, loc=(300.0, -66.0, zt), rot=Euler((0, 0, math.radians(30))))
    cell2 = build_cell_hero(mod, "Celula_P50B_culcata", M, loc=(392.0, -22.0, zt + CELL["d"] / 2),
                            rot=Euler((math.radians(90), 0, math.radians(-100))))
    st = new_collection("S_celula_macro")
    cyclorama(st, "Masa", SM["negru_lucios"], 6.0, 3.0, 3.0, 0.5, 1.2)
    # doar benzi verticale în reflexii: o bandă orizontală se reflectă pe cilindrul celulei ca o elipsă
    w = world_studio("W_macro", (0.0, 0.0, 0.0), (0.0, 0.0, 0.0), (0.015, 0.016, 0.02),
                     [(-120.0, 40.0, 40.0, 70.0, 2.5), (-50.0, 20.0, 14.0, 70.0, 2.0), (70.0, 25.0, 12.0, 70.0, 3.0),
                      (160.0, 20.0, 12.0, 70.0, 2.0)], 1.0)
    R = Matrix.Rotation(rz, 3, "Z")
    Wp = lambda p: tuple(R @ (Vector(p) * S))  # punct din cadrul modulului (mm) -> lume (m)
    T0 = Vector(Wp((300.0, -66.0, zt + 45.0)))
    area(st, "L_cheie", tuple(T0 + Vector((-0.30, -0.28, 0.40))), tuple(T0), 0.40, 0.22, E=2.6,
         color=(1.0, 0.97, 0.93), spread=80)
    area(st, "L_contur", tuple(T0 + Vector((0.20, 0.50, 0.22))), tuple(T0), 0.7, 0.05, E=6.0,
         color=(0.85, 0.92, 1.0), spread=40)
    area(st, "L_contur_st", tuple(T0 + Vector((-0.50, 0.25, 0.10))), tuple(T0), 0.05, 0.4, E=4.0,
         color=(1.0, 0.94, 0.88), spread=40)
    area(st, "L_umplere", tuple(T0 + Vector((0.40, -0.45, 0.05))), tuple(T0), 0.4, 0.4, E=0.3, spread=120)
    cam_loc = Vector(Wp((520.0, -560.0, zt + 300.0)))
    cam = camera(st, "C_celula_macro", tuple(cam_loc), tuple(T0 + Vector((0.012, 0.0, -0.008))), 100.0, 2.8,
                 tuple(T0 + Vector((0.0, 0.0, 0.0))))
    SHOT["celula_macro"] = dict(colls=["A_celula_macro", "S_celula_macro"], cam=cam, world=w,
                                roots=[(mod, 0.0), (cell, 0.0), (cell2, 0.0)], samples=40,
                                comp=dict(bloom=0.08, threshold=1.6, size=6, vignette=0.35))


SHOT_BUILDERS = {
    "motor_explodat": shot_motor_explodat,
    "motor_sectiune": shot_motor_sectiune,
    "unitate_spate": shot_unitate_spate,
    "pachet_explodat": shot_pachet_explodat,
    "platforma": shot_platforma,
    "celula_macro": shot_celula_macro,
}


def render_shot(sc, name, args):
    s = SHOT[name]
    collection_visibility(set(s["colls"]))
    sc.world = s["world"]
    sc.camera = s["cam"]
    for root, f in s["roots"]:
        apply_explode(root, args["explode"] if args["explode"] is not None else f)
    sc.frame_set(1)
    res = args["res"] or (960, 540)
    samples = args["samples"] or (max(256, s["samples"] * 4) if args["gpu"] else s["samples"])
    setup_render(sc, args, samples, res)
    setup_compositor(sc, **s["comp"])
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    sc.render.filepath = os.path.join(PREVIEW_DIR, f"{name}{args['suffix']}.png")
    print(f"[componente] randez {name} {res[0]}x{res[1]} @ {samples} spp -> {sc.render.filepath}", flush=True)
    bpy.ops.render.render(write_still=True)


def main():
    args = parse_args()
    sc = reset_scene()
    M = build_materials(args["glow"])
    SM = studio_mats()
    shots = args["shots"] or list(ALL_SHOTS)
    for s in shots:
        if s in SHOT_BUILDERS:
            SHOT_BUILDERS[s](M, SM)
    n = install_drivers(bpy.data.objects)
    print(f"[componente] {len(bpy.data.objects)} obiecte, {n} piese cu driver de explodare", flush=True)
    txt = bpy.data.texts.new("explodare.py")
    txt.write(EXPLODE_TEXT)
    if args["save"] and set(shots) >= set(SHOT_BUILDERS):
        os.makedirs(BUILD_DIR, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH, compress=True)
        print(f"[componente] salvat {BLEND_PATH}", flush=True)
    for s in args["shots"]:
        if s in SHOT:
            render_shot(sc, s, args)
    # după randare: ansamblurile înapoi asamblate, toate colecțiile vizibile
    collection_visibility({c.name for c in bpy.data.collections})


if __name__ == "__main__":
    main()
