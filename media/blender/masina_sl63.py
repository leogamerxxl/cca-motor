"""
masina_sl63.py  --  scena MAȘINII, varianta VECHE cu Mercedes-AMG SL 63 (2022)

    Păstrată doar ca rezervă: scena principală este acum masina.py cu modelul X290
    (AMG GT 4-door).  Se apelează prin  `blender42 -b -P masina.py -- --masina sl63 ...`
    sau direct `blender42 -b -P masina_sl63.py -- ...`.  Salvează build/masina_sl63.blend.

==========================================================================

Construiește, din modelul FBX furnizat de utilizator, scena de studio a mașinii în care
se va integra apoi grupul motopropulsor electric (3 x YASA YM720, pachet 190s31p).

    ATENȚIE: SL 63 este un roadster cu 2 uși folosit ca ÎNLOCUITOR (stand-in) pentru
    Mercedes-AMG GT 4-door din imaginile de referință (2.webp / 3.webp).  Proporțiile,
    ampatamentul și ecartamentul sunt cele ale SL 63, nu ale GT 4-door.

Rulare headless (Blender 4.2 LTS, comanda `blender42`):

    blender42 -b -P masina.py                                  # doar construiește + salvează .blend
    blender42 -b -P masina.py -- --views erou_34:grafit:tunel,erou_34:alb:tunel,\
sus_34:grafit:negru,xray:xray:negru --res 960 540 --spp 32
    blender42 -b -P masina.py -- --gpu --views erou_34:grafit:tunel --res 1920 1080
                                                               # PC-ul utilizatorului (GTX 1060 6 GB)

Argumente (după `--`):
    --views  listă  cam:aspect:studio separate prin virgulă
                    cam     ∈ erou_34 | sus_34 | profil | xray
                    aspect  ∈ grafit | alb | xray        (vopsea gri-satin / alb mat / înveliș X-ray)
                    studio  ∈ tunel | negru              (studioul din 3.webp / negru infinit)
    --res W H       rezoluție (implicit 960 540 pe CPU, 1920 1080 cu --gpu)
    --spp N         eșantioane Cycles (implicit 32 CPU / 256 GPU)
    --gpu           Cycles pe GPU: CUDA (GTX 1060 = Pascal, OptiX nu e garantat)
    --optix         cu --gpu: încearcă OptiX în loc de CUDA
    --paint P       aspectul salvat implicit în .blend (grafit | alb | xray), implicit grafit
    --studio S      studioul salvat implicit în .blend (tunel | negru), implicit tunel
    --no-save       nu salva build/masina.blend
    --flip-normal-g / --no-flip-normal-g   convenția hărților normale (vezi mai jos)
    --tag T         sufix opțional pentru numele fișierelor de previzualizare

Convenție de coordonate (metri, Z în sus, sol la z = 0):
    +X = înainte (botul mașinii),  +Y = stânga mașinii,
    originea = centrul ampatamentului, pe sol, în planul median.

Ierarhie:
    MASINA_ROOT (Empty)               proprietăți: aspect, ampatament, ecartament, raza roții ...
      piese importate (nume fără prefixul "SL63:")
      Ani_Wheel_FL/FR/BL/BR...        originea în centrul roții (se pot roti în jurul axei Y)
    POZITII (colecție) -> POS_motor_fata, POS_motor_spate_st, POS_motor_spate_dr, POS_pachet
                         (Empty-uri cu proprietăți personalizate, măsurate din roți)
    STUDIO_tunel / STUDIO_negru (colecții comutate prin hide_render/hide_viewport)
    CAMERE -> CAM_erou_34, CAM_sus_34, CAM_profil, CAM_xray (+ FOC_* empties pentru DOF)

Materiale: toate reconstruite ca Principled BSDF din texturi:
    *_D   = culoare de bază (sRGB); canalul alfa = mască de "culoare schimbabilă" (jante,
            etriere) sau decupaj (grile, embleme)
    *_N   = hartă normală.  Texturile provin dintr-un proiect Unreal (prefixe MI_/SK_/SM_),
            deci sunt în convenția DirectX (verde inversat).  Le convertim în OpenGL
            inversând canalul G (verificat vizual pe literele de pe flancul anvelopei).
    *_RME = R = Roughness, G = Metallic, B = mască de Emisie (verificat pe canale:
            anvelopa G≈0, embleme cromate G≈0.94 / R≈0.07, discul de frână G=1).
    *_E   = culoarea emisiei (faruri / stopuri / ecrane).
    *_AO  și T_Shadow_RGB nu se folosesc: Cycles calculează ocluzia, umbra coaptă se aruncă.
Vopseaua caroseriei este un shader stratificat (bază + fulgi metalici + lac / clear coat):
    grafit = gri grafit satinat (ca 2.webp), alb = alb mat (ca 3.webp).

Script determinist: fără numere aleatoare, fără descărcări, fără add-on-uri.
"""

import bpy
import math
import os
import sys
import time
import argparse
from mathutils import Vector, Matrix

T0 = time.time()
HERE = os.path.dirname(os.path.abspath(__file__))
ASSET_DIR = os.path.join(HERE, "assets", "sl63")
FBX_PATH = os.path.join(ASSET_DIR, "FINAL_MODEL_22.fbx")
BUILD_DIR = os.path.join(HERE, "build")
PREV_DIR = os.path.join(HERE, "previews")
BLEND_PATH = os.path.join(BUILD_DIR, "masina_sl63.blend")


def log(msg):
    print(f"[masina {time.time() - T0:6.1f}s] {msg}", flush=True)


# =============================================================================
# 0. Argumente
# =============================================================================
def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser(prog="masina.py")
    p.add_argument("--views", default="")
    p.add_argument("--res", nargs=2, type=int, default=None)
    p.add_argument("--spp", type=int, default=None)
    p.add_argument("--gpu", action="store_true")
    p.add_argument("--optix", action="store_true")
    p.add_argument("--paint", default="grafit", choices=["grafit", "alb", "xray"])
    p.add_argument("--studio", default="tunel", choices=["tunel", "negru"])
    p.add_argument("--no-save", action="store_true")
    p.add_argument("--flip-normal-g", dest="flip_g", action="store_true", default=True)
    p.add_argument("--no-flip-normal-g", dest="flip_g", action="store_false")
    p.add_argument("--tag", default="")
    p.add_argument("--masina", default="sl63")   # ignorat (vine de la masina.py)
    a = p.parse_args(argv)
    if a.res is None:
        a.res = [1920, 1080] if a.gpu else [960, 540]
    if a.spp is None:
        a.spp = 256 if a.gpu else 32
    return a


ARGS = parse_args()

# =============================================================================
# 1. Import + curățare + scalare
# =============================================================================
# Piese de eliminat: motorul termic (tot SM_Engine_*) și sistemul de evacuare (SK_Exhaust_*).
# Modelul nu are un rezervor de combustibil separat (la SL e integrat în SM_Body, după
# scaune, și nu e modelat ca obiect), deci nu există alt obiect de șters.
DELETE_PREFIXES = ("SM_Engine_", "SK_Exhaust_")


def clean_name(n):
    return n.replace("SL63:", "")


def mat_key(m):
    """'SL63:MI_Cabin_Leather_A1' -> 'MI_Cabin_Leather_A1' (cheia din tabelul de materiale)."""
    return clean_name(m.name) if m else ""


def import_car():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=FBX_PATH)
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    # Ștergem ce nu e mesh (dacă importul a creat armături / empty-uri) și grupul motor termic
    for o in list(bpy.data.objects):
        nm = clean_name(o.name)
        if o.type != "MESH" or nm.startswith(DELETE_PREFIXES):
            bpy.data.objects.remove(o, do_unlink=True)
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    # FBX-ul vine la 1/100 (cm interpretați ca m * 0.01) cu botul spre -Y.
    # Coacem în geometrie: scară x100 și rotație +90° în jurul lui Z (botul devine +X,
    # partea stângă a mașinii devine +Y).
    R = Matrix.Rotation(math.radians(90.0), 4, "Z") @ Matrix.Scale(100.0, 4)
    for o in meshes:
        o.data.transform(R @ o.matrix_world)
        o.matrix_world = Matrix.Identity(4)
        o.name = clean_name(o.name)
        o.data.name = o.name
    for m in bpy.data.materials:
        m.name = clean_name(m.name)
    # Curățăm imaginile importate de FBX (le reîncărcăm noi, cu spațiul de culoare corect)
    for img in list(bpy.data.images):
        bpy.data.images.remove(img)
    log(f"import: {len(meshes)} obiecte mesh păstrate")
    return meshes


def wheel_centre(o):
    """Centrul roții = centrul cutiei anvelopei (fețele cu materialul MI_Tyre)."""
    me = o.data
    ti = [i for i, s in enumerate(o.material_slots) if s.material and "Tyre" in s.material.name]
    vs = set()
    for p in me.polygons:
        if p.material_index in ti:
            vs.update(p.vertices)
    co = [me.vertices[i].co for i in vs] or [v.co for v in me.vertices]
    mn = Vector((min(c.x for c in co), min(c.y for c in co), min(c.z for c in co)))
    mx = Vector((max(c.x for c in co), max(c.y for c in co), max(c.z for c in co)))
    return (mn + mx) * 0.5, (mx - mn)


def set_origin(o, p):
    """Mută originea obiectului în punctul p (în coordonate globale), geometria rămâne pe loc."""
    o.data.transform(Matrix.Translation(-p))
    o.matrix_world = Matrix.Translation(p)


def place_car(meshes):
    """Așază mașina pe sol (z=0), centrată pe ampatament; origini de roți în centrul roții."""
    wheels = {k: next(o for o in meshes if o.name.startswith("Ani_Wheel_" + k) and "Caliper" not in o.name)
              for k in ("FL", "FR", "BL", "BR")}
    info = {k: wheel_centre(o) for k, o in wheels.items()}
    z_ground = min(c.z - d.z * 0.5 for c, d in info.values())
    x_f = 0.5 * (info["FL"][0].x + info["FR"][0].x)
    x_r = 0.5 * (info["BL"][0].x + info["BR"][0].x)
    shift = Vector((-(x_f + x_r) * 0.5, 0.0, -z_ground + 0.004))   # 4 mm: anvelopa „apasă” solul
    T = Matrix.Translation(shift)
    for o in meshes:
        o.data.transform(T)
    root = bpy.data.objects.new("MASINA_ROOT", None)
    root.empty_display_type = "ARROWS"
    root.empty_display_size = 1.0
    bpy.context.scene.collection.objects.link(root)
    car_coll = bpy.data.collections.new("MASINA")
    bpy.context.scene.collection.children.link(car_coll)
    for o in meshes:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        car_coll.objects.link(o)
    # Originile roților și ale etrierelor în centrul roții corespunzătoare
    centres = {}
    for k, o in wheels.items():
        c, d = wheel_centre(o)
        centres[k] = (c, d)
        set_origin(o, c)
    for o in meshes:
        if "Caliper" in o.name or o.name.startswith("SK_Brake"):
            # cel mai apropiat centru de roată
            cc = sum((v.co for v in o.data.vertices), Vector()) / max(1, len(o.data.vertices))
            k = min(centres, key=lambda kk: (centres[kk][0] - cc).length)
            set_origin(o, centres[k][0])
    for o in meshes:
        o.parent = root
    # Măsurători (pentru empties-urile de poziție)
    m = {}
    m["x_ax_fata"] = 0.5 * (centres["FL"][0].x + centres["FR"][0].x)
    m["x_ax_spate"] = 0.5 * (centres["BL"][0].x + centres["BR"][0].x)
    m["z_ax"] = sum(c.z for c, _ in centres.values()) / 4.0
    m["ampatament"] = m["x_ax_fata"] - m["x_ax_spate"]
    m["ecartament_fata"] = centres["FL"][0].y - centres["FR"][0].y
    m["ecartament_spate"] = centres["BL"][0].y - centres["BR"][0].y
    m["raza_roata"] = sum(d.z for _, d in centres.values()) / 8.0
    m["latime_anvelopa_fata"] = centres["FL"][1].y
    m["latime_anvelopa_spate"] = centres["BL"][1].y
    allv = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    m["lungime"] = max(v.x for v in allv) - min(v.x for v in allv)
    m["latime"] = max(v.y for v in allv) - min(v.y for v in allv)
    m["inaltime"] = max(v.z for v in allv) - min(v.z for v in allv)
    m["x_min"] = min(v.x for v in allv)
    m["x_max"] = max(v.x for v in allv)
    for k, v in m.items():
        root[k] = round(float(v), 4)
    root["model"] = "Mercedes-AMG SL 63 (2022) - inlocuitor cu 2 usi pentru AMG GT 4-door"
    log("dimensiuni: L=%.3f l=%.3f h=%.3f m, ampatament %.3f, ecartament %.3f/%.3f, R roata %.3f"
        % (m["lungime"], m["latime"], m["inaltime"], m["ampatament"], m["ecartament_fata"],
           m["ecartament_spate"], m["raza_roata"]))
    return root, m, wheels


# =============================================================================
# 2. Materiale
# =============================================================================
_IMG = {}


def img(name, color=True):
    """Încarcă o singură dată o textură din assets/sl63 (sRGB pentru culoare, Non-Color altfel)."""
    key = (name, color)
    if key in _IMG:
        return _IMG[key]
    path = os.path.join(ASSET_DIR, name)
    im = bpy.data.images.load(path, check_existing=False)
    im.name = name if color else name + ".nc"
    im.colorspace_settings.name = "sRGB" if color else "Non-Color"
    im.alpha_mode = "CHANNEL_PACKED"
    _IMG[key] = im
    return im


class NT:
    """Mic ajutor pentru construirea arborilor de noduri (poziții automate pe coloane)."""

    def __init__(self, mat):
        self.m = mat
        self.t = mat.node_tree
        self.n = self.t.nodes
        self.l = self.t.links
        self.col = 0

    def node(self, typ, x=0, y=0, **props):
        nd = self.n.new(typ)
        nd.location = (x, y)
        for k, v in props.items():
            setattr(nd, k, v)
        return nd

    def link(self, a, b):
        self.l.new(a, b)

    def math(self, op, a, b=None, x=0, y=0, clamp=False):
        nd = self.node("ShaderNodeMath", x, y, operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                nd.inputs[i].default_value = v
            else:
                self.link(v, nd.inputs[i])
        return nd.outputs[0]

    def tex(self, name, color=True, x=-900, y=0, uv=None):
        nd = self.node("ShaderNodeTexImage", x, y)
        nd.image = img(name, color)
        nd.interpolation = "Cubic" if color else "Linear"
        if uv is not None:
            self.link(uv, nd.inputs["Vector"])
        return nd

    def normal(self, name, strength=1.0, flip_g=True, x=-600, y=-500, uv=None):
        t = self.tex(name, False, x - 600, y, uv)
        src = t.outputs["Color"]
        if flip_g:
            sep = self.node("ShaderNodeSeparateColor", x - 350, y)
            self.link(t.outputs["Color"], sep.inputs[0])
            inv = self.math("SUBTRACT", 1.0, sep.outputs["Green"], x - 200, y - 120)
            comb = self.node("ShaderNodeCombineColor", x - 100, y)
            self.link(sep.outputs["Red"], comb.inputs["Red"])
            self.link(inv, comb.inputs["Green"])
            self.link(sep.outputs["Blue"], comb.inputs["Blue"])
            src = comb.outputs[0]
        nm = self.node("ShaderNodeNormalMap", x, y)
        nm.inputs["Strength"].default_value = strength
        self.link(src, nm.inputs["Color"])
        return nm.outputs["Normal"]


def new_mat(name):
    m = bpy.data.materials.get(name)
    if m:
        bpy.data.materials.remove(m)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes.clear()
    return m


def principled(nt, x=300, y=0, **kw):
    b = nt.node("ShaderNodeBsdfPrincipled", x, y)
    for k, v in kw.items():
        b.inputs[k].default_value = v
    return b


def output(nt, shader, x=700, y=0):
    o = nt.node("ShaderNodeOutputMaterial", x, y)
    nt.link(shader, o.inputs["Surface"])
    return o


def mat_pbr(name, base, nrm=None, rme=None, emis=None, *, nstr=1.0, rough_range=(0.0, 1.0),
            metal_mul=1.0, emis_strength=0.0, alpha_cut=False, tint=None, tint_mask_alpha=False,
            tint_rough=None, tint_metal=None, tint_coat=0.0, coat=0.0, coat_rough=0.05,
            spec=0.5, base_mul=None, hue_shift=None, rough_add=0.0):
    """Principled BSDF generic construit din setul de texturi al jocului.

    tint_mask_alpha: zonele cu alfa(D) < 0.5 primesc culoarea `tint` (jante / etriere „Change”).
    """
    m = new_mat(name)
    nt = NT(m)
    b = principled(nt)
    tD = nt.tex(base, True, -1100, 300)
    col = tD.outputs["Color"]
    if hue_shift is not None:
        hs = nt.node("ShaderNodeHueSaturation", -800, 350)
        hs.inputs["Hue"].default_value = hue_shift[0]
        hs.inputs["Saturation"].default_value = hue_shift[1]
        hs.inputs["Value"].default_value = hue_shift[2]
        nt.link(col, hs.inputs["Color"])
        col = hs.outputs["Color"]
    if base_mul is not None:
        mm = nt.node("ShaderNodeMix", -650, 350, data_type="RGBA", blend_type="MULTIPLY")
        mm.inputs["Factor"].default_value = 1.0
        nt.link(col, mm.inputs["A"])
        mm.inputs["B"].default_value = (*base_mul, 1.0)
        col = mm.outputs["Result"]
    rough = None
    metal = None
    if rme:
        tR = nt.tex(rme, False, -1100, -100)
        sep = nt.node("ShaderNodeSeparateColor", -800, -100)
        nt.link(tR.outputs["Color"], sep.inputs[0])
        mr = nt.node("ShaderNodeMapRange", -600, -50)
        mr.inputs["To Min"].default_value = rough_range[0]
        mr.inputs["To Max"].default_value = rough_range[1]
        nt.link(sep.outputs["Red"], mr.inputs["Value"])
        rough = mr.outputs["Result"]
        if rough_add:
            rough = nt.math("ADD", rough, rough_add, -450, -50, clamp=True)
        metal = nt.math("MULTIPLY", sep.outputs["Green"], metal_mul, -450, -150, clamp=True)
    if tint is not None and tint_mask_alpha:
        mask = nt.math("LESS_THAN", tD.outputs["Alpha"], 0.5, -800, 100)
        mx = nt.node("ShaderNodeMix", -300, 300, data_type="RGBA")
        nt.link(mask, mx.inputs["Factor"])
        nt.link(col, mx.inputs["A"])
        mx.inputs["B"].default_value = (*tint, 1.0)
        col = mx.outputs["Result"]
        if tint_rough is not None and rough is not None:
            mxr = nt.node("ShaderNodeMix", -300, -50, data_type="FLOAT")
            nt.link(mask, mxr.inputs["Factor"])
            nt.link(rough, mxr.inputs["A"])
            mxr.inputs["B"].default_value = tint_rough
            rough = mxr.outputs["Result"]
        if tint_metal is not None and metal is not None:
            mxm = nt.node("ShaderNodeMix", -300, -200, data_type="FLOAT")
            nt.link(mask, mxm.inputs["Factor"])
            nt.link(metal, mxm.inputs["A"])
            mxm.inputs["B"].default_value = tint_metal
            metal = mxm.outputs["Result"]
        if tint_coat:
            nt.link(nt.math("MULTIPLY", mask, tint_coat, -150, -400), b.inputs["Coat Weight"])
    nt.link(col, b.inputs["Base Color"])
    if rough is not None:
        nt.link(rough, b.inputs["Roughness"])
    if metal is not None:
        nt.link(metal, b.inputs["Metallic"])
    if nrm:
        nt.link(nt.normal(nrm, nstr, ARGS.flip_g, x=0, y=-500), b.inputs["Normal"])
    if emis and emis_strength > 0:
        tE = nt.tex(emis, True, -1100, -800)
        nt.link(tE.outputs["Color"], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = emis_strength
    if alpha_cut:
        nt.link(tD.outputs["Alpha"], b.inputs["Alpha"])
    if coat and not tint_coat:
        b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = coat_rough
    b.inputs["Specular IOR Level"].default_value = spec
    output(nt, b.outputs[0])
    return m


# ---- vopseaua auto stratificată --------------------------------------------
PAINTS = {
    # Gri grafit satinat („magno”), ca în 2.webp: bază metalică închisă, fulgi fini,
    # lac satinat (rugozitate mare a lacului => reflexii largi, moi).
    "grafit": dict(base=(0.016, 0.017, 0.019), metal=0.85, rough=0.45, flake=0.16,
                   flake_col=(0.075, 0.078, 0.082), coat=1.0, coat_rough=0.36, scale=1600.0),
    # Alb mat (designo „magno”), ca în 3.webp: bază albă dielectrică, perle fine, lac satinat.
    "alb": dict(base=(0.78, 0.79, 0.80), metal=0.0, rough=0.50, flake=0.05,
                flake_col=(0.85, 0.86, 0.88), coat=1.0, coat_rough=0.34, scale=1600.0),
}


def mat_paint(preset):
    P = PAINTS[preset]
    m = new_mat("MAT_vopsea_" + preset)
    nt = NT(m)
    b = principled(nt, 400, 0)
    # Fulgi metalici: celule Voronoi în coordonate obiect (~0.6 mm), fiecare cu o normală
    # ușor înclinată aleator și o culoare de fulg puțin mai deschisă.
    tc = nt.node("ShaderNodeTexCoord", -1400, 0)
    vor = nt.node("ShaderNodeTexVoronoi", -1150, 0)
    vor.inputs["Scale"].default_value = P["scale"]
    vor.inputs["Randomness"].default_value = 1.0
    nt.link(tc.outputs["Object"], vor.inputs["Vector"])
    off = nt.node("ShaderNodeVectorMath", -900, -100, operation="SUBTRACT")
    nt.link(vor.outputs["Color"], off.inputs[0])
    off.inputs[1].default_value = (0.5, 0.5, 0.5)
    sc = nt.node("ShaderNodeVectorMath", -750, -100, operation="SCALE")
    nt.link(off.outputs[0], sc.inputs[0])
    sc.inputs["Scale"].default_value = P["flake"]
    geo = nt.node("ShaderNodeNewGeometry", -900, -350)
    add = nt.node("ShaderNodeVectorMath", -550, -200, operation="ADD")
    nt.link(geo.outputs["Normal"], add.inputs[0])
    nt.link(sc.outputs[0], add.inputs[1])
    nrm = nt.node("ShaderNodeVectorMath", -400, -200, operation="NORMALIZE")
    nt.link(add.outputs[0], nrm.inputs[0])
    nt.link(nrm.outputs[0], b.inputs["Normal"])
    # culoare: bază + 15% fulgi deschiși pe celulele cu valoare mare
    sep = nt.node("ShaderNodeSeparateColor", -900, 250)
    nt.link(vor.outputs["Color"], sep.inputs[0])
    fl = nt.math("GREATER_THAN", sep.outputs["Red"], 0.82, -700, 250)
    mx = nt.node("ShaderNodeMix", -450, 250, data_type="RGBA")
    nt.link(nt.math("MULTIPLY", fl, 0.6, -550, 300), mx.inputs["Factor"])
    mx.inputs["A"].default_value = (*P["base"], 1)
    mx.inputs["B"].default_value = (*P["flake_col"], 1)
    nt.link(mx.outputs["Result"], b.inputs["Base Color"])
    b.inputs["Metallic"].default_value = P["metal"]
    b.inputs["Roughness"].default_value = P["rough"]
    b.inputs["Coat Weight"].default_value = P["coat"]
    b.inputs["Coat Roughness"].default_value = P["coat_rough"]
    b.inputs["Coat IOR"].default_value = 1.5
    output(nt, b.outputs[0], 750)
    return m


def mat_lights(side):
    """Lămpi: reflector cromat din T_Light_D/RME + emisie din T_Light_E.
    fata    -> emisia desaturată spre alb rece (DRL + proiectoare);
    spate   -> doar componenta roșie (R - G), stopuri aprinse;
    oglinda -> emisie foarte slabă (semnalizarea nu e activă)."""
    m = new_mat("MAT_lampi_" + side)
    nt = NT(m)
    b = principled(nt, 400, 0)
    tD = nt.tex("T_Light_D.png", True, -1100, 300)
    nt.link(tD.outputs["Color"], b.inputs["Base Color"])
    tR = nt.tex("T_Light_RME.png", False, -1100, -100)
    sep = nt.node("ShaderNodeSeparateColor", -800, -100)
    nt.link(tR.outputs["Color"], sep.inputs[0])
    nt.link(nt.math("MULTIPLY_ADD", sep.outputs["Red"], 0.45, -600, -50), b.inputs["Roughness"])
    nt.link(sep.outputs["Green"], b.inputs["Metallic"])
    nt.link(nt.normal("T_Light_N.png", 1.0, ARGS.flip_g, x=0, y=-500), b.inputs["Normal"])
    tE = nt.tex("T_Light_E.png", True, -1100, -800)
    if side == "fata":
        hs = nt.node("ShaderNodeHueSaturation", -700, -800)
        hs.inputs["Saturation"].default_value = 0.08
        nt.link(tE.outputs["Color"], hs.inputs["Color"])
        tint = nt.node("ShaderNodeMix", -450, -800, data_type="RGBA", blend_type="MULTIPLY")
        tint.inputs["Factor"].default_value = 1.0
        nt.link(hs.outputs["Color"], tint.inputs["A"])
        tint.inputs["B"].default_value = (0.86, 0.93, 1.0, 1)
        nt.link(tint.outputs["Result"], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = 14.0
    elif side == "spate":
        se = nt.node("ShaderNodeSeparateColor", -800, -800)
        nt.link(tE.outputs["Color"], se.inputs[0])
        red = nt.math("SUBTRACT", se.outputs["Red"], se.outputs["Green"], -600, -800, clamp=True)
        cc = nt.node("ShaderNodeCombineColor", -400, -800)
        nt.link(red, cc.inputs["Red"])
        nt.link(nt.math("MULTIPLY", red, 0.02, -500, -900), cc.inputs["Green"])
        nt.link(nt.math("MULTIPLY", red, 0.03, -500, -1000), cc.inputs["Blue"])
        nt.link(cc.outputs[0], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = 18.0
    else:
        nt.link(tE.outputs["Color"], b.inputs["Emission Color"])
        b.inputs["Emission Strength"].default_value = 0.3
    output(nt, b.outputs[0], 750)
    return m


def mat_glass(name, tint=(0.9, 0.9, 0.9), rough=0.0, ior=1.5):
    m = new_mat(name)
    nt = NT(m)
    b = principled(nt, **{"Base Color": (*tint, 1), "Transmission Weight": 1.0,
                          "Roughness": rough, "IOR": ior, "Metallic": 0.0})
    output(nt, b.outputs[0])
    return m


def mat_simple(name, color, rough=0.5, metal=0.0, coat=0.0, alpha=1.0, emis=None, es=0.0):
    m = new_mat(name)
    nt = NT(m)
    b = principled(nt, **{"Base Color": (*color, 1), "Roughness": rough, "Metallic": metal,
                          "Coat Weight": coat, "Alpha": alpha})
    if emis:
        b.inputs["Emission Color"].default_value = (*emis, 1)
        b.inputs["Emission Strength"].default_value = es
    output(nt, b.outputs[0])
    return m


def mat_xray_shell(name, edge_col=(0.02, 0.62, 1.0), edge=0.55, frost=0.010, gloss=0.22):
    """Înveliș „sticlă înghețată” cu muchie cyan strălucitoare (Fresnel / Facing)."""
    m = new_mat(name)
    nt = NT(m)
    lw = nt.node("ShaderNodeLayerWeight", -900, 0)
    lw.inputs["Blend"].default_value = 0.30
    face = nt.math("POWER", lw.outputs["Facing"], 2.2, -700, 50)
    tr = nt.node("ShaderNodeBsdfTransparent", -500, 200)
    gl = nt.node("ShaderNodeBsdfGlossy", -500, 50)
    gl.inputs["Roughness"].default_value = 0.12
    gl.inputs["Color"].default_value = (0.85, 0.93, 1.0, 1)
    df = nt.node("ShaderNodeBsdfDiffuse", -500, -100)
    df.inputs["Color"].default_value = (0.55, 0.75, 0.90, 1)
    m1 = nt.node("ShaderNodeMixShader", -250, 150)
    nt.link(nt.math("MULTIPLY", lw.outputs["Fresnel"], gloss, -500, 350), m1.inputs[0])
    nt.link(tr.outputs[0], m1.inputs[1])
    nt.link(gl.outputs[0], m1.inputs[2])
    m2 = nt.node("ShaderNodeMixShader", -50, 100)
    m2.inputs[0].default_value = frost
    nt.link(m1.outputs[0], m2.inputs[1])
    nt.link(df.outputs[0], m2.inputs[2])
    em = nt.node("ShaderNodeEmission", -250, -200)
    em.inputs["Color"].default_value = (*edge_col, 1)
    nt.link(nt.math("MULTIPLY", face, edge, -450, -250), em.inputs["Strength"])
    ad = nt.node("ShaderNodeAddShader", 150, 0)
    nt.link(m2.outputs[0], ad.inputs[0])
    nt.link(em.outputs[0], ad.inputs[1])
    output(nt, ad.outputs[0], 400)
    m.blend_method = "BLEND"
    return m


def build_materials(flip_g):
    """Returnează (tabel cheie->material pentru aspectul „vopsea”, materialele de vopsea, X-ray)."""
    M = {}
    pb = mat_pbr
    # caroseria propriu-zisă: înlocuită la aplicarea aspectului (grafit / alb / xray)
    M["MI_1238030001_002"] = None
    # ornamente negre / atlas generic („tongyong”): plastic negru, crom, grilă Panamericana
    M["MI_Exhaust1"] = pb("MAT_ornamente", "T_tongyong_D.png", None, "T_tongyong_RME.png",
                          rough_range=(0.22, 0.8), base_mul=(0.85, 0.85, 0.85))
    M["MI_Carbon_A1"] = pb("MAT_carbon", "common_carbon05_black_diff.png", "common_carbon05_norm.png",
                           None, nstr=0.6, coat=1.0, coat_rough=0.04, rough_range=(0.35, 0.35))
    # jante: alfa(D)=0 -> vopsea jantă (negru lucios metalizat, ca în 2/3.webp); restul = capac cu stea
    M["MI_ChangeA_Rim1"] = pb("MAT_janta", "T_Rim_D.png", "T_Rim_N.png", "T_Rim_RME.png",
                              tint=(0.012, 0.012, 0.013), tint_mask_alpha=True, tint_rough=0.22,
                              tint_metal=0.65, tint_coat=1.0, coat_rough=0.06, rough_range=(0.05, 0.6))
    # frâne: disc carbon-ceramic + etrier galben AMG (alfa(D)=0 = zona etrierului)
    M["MI_Change_Brake1"] = pb("MAT_frana", "T_Brake_D.png", "T_Brake_N.png", "T_Brake_RME.png",
                               tint=(0.80, 0.52, 0.02), tint_mask_alpha=True, tint_rough=0.28,
                               tint_metal=0.0, tint_coat=1.0, coat_rough=0.08, rough_range=(0.15, 0.7))
    # anvelopă: cauciuc (rugozitate 0.38 din joc -> 0.62..0.92, cauciucul real e mat)
    M["MI_Tyre_02"] = pb("MAT_anvelopa", "T_Tyre_D.png", "T_Tyre_N.png", "T_Tyre_RME.png",
                         nstr=1.2, rough_range=(0.62, 0.92), metal_mul=0.0, spec=0.35,
                         base_mul=(0.9, 0.9, 0.9))
    # lămpi: reflectoare + LED-uri emisive (culoarea emisiei din T_Light_E)
    M["MI_Light1"] = mat_lights("fata")          # faruri: LED-uri albe reci (ca 3.webp)
    M["MI_Light1@spate"] = mat_lights("spate")   # stopuri: doar roșu (ca 2.webp)
    M["MI_Light1@oglinda"] = mat_lights("oglinda")  # semnalizare în oglindă: chihlimbar stins
    M["MI_Glass_Light1"] = mat_glass("MAT_sticla_far", (0.95, 0.95, 0.95), 0.02, 1.5)
    M["MI_Glass1"] = mat_glass("MAT_geam", (0.16, 0.17, 0.18), 0.0, 1.52)
    M["MI_Glass_Heater_Strip_A1"] = mat_simple("MAT_rezistenta_luneta", (0.02, 0.015, 0.01), 0.5)
    M["MI_Mirror1"] = mat_simple("MAT_oglinda", (0.9, 0.9, 0.9), 0.02, 1.0)
    M["MI_Logo1"] = pb("MAT_embleme", "T_Logo_D.png", "T_Logo_N.png", "T_Logo_RME.png",
                       alpha_cut=True, rough_range=(0.03, 0.5))
    M["MI_Roof_Cloth1"] = pb("MAT_capota_textila", "T_Roof_D.png", "T_Roof_N.png", None,
                             rough_range=(0.85, 0.85), base_mul=(0.16, 0.16, 0.17))
    # habitaclu
    cab = pb("MAT_habitaclu", "T_Cabin_D.png", "T_Cabin_N.png", "T_Cabin_RME.png", "T_Cabin_E.png",
             emis_strength=1.5, rough_range=(0.1, 0.9))
    for k in ("MI_Cabin1", "MI_Cabin_A1", "MI_Cabin_Carpet_A1", "MI_Cabin_Leather_A1",
              "MI_Cabin_Suede_A1"):
        M[k] = cab
    M["MI_Dashboard_002"] = pb("MAT_ecrane", "T_Dashboard_D.png", None, None, "T_Dashboard_E.png",
                               emis_strength=1.2)
    M["MI_Cabin_Belt_A1"] = mat_simple("MAT_centura", (0.02, 0.02, 0.022), 0.75)
    M["MI_Cabin_Grid_A1"] = pb("MAT_grila_A", "T_Grid_A_D.png", "T_Grid_A_N.png", "T_Grid_A_RME.png",
                               alpha_cut=True)
    M["MI_Engine_Grid_A_002"] = M["MI_Cabin_Grid_A1"]
    M["MI_Cabin_Grid_B1"] = pb("MAT_grila_B", "T_Grid_B_D.png", "T_Grid_B_N.png", "T_Grid_B_RME.png",
                               alpha_cut=True)
    # piese din compartimentul motor / portbagaj rămase (balamale, izolație, cadru portbagaj)
    eng = pb("MAT_structura", "T_Engine_D.png", "T_Engine_N.png", "T_Engine_RME.png",
             rough_range=(0.2, 0.85))
    for k in ("MI_Engine1", "MI_Engine_A1", "MI_Engine_Carpet_A1", "MI_Engine_Plastic1",
              "MI_Engine_Tinfoil_A1"):
        M[k] = eng
    paints = {k: mat_paint(k) for k in PAINTS}
    xr = {
        "shell": mat_xray_shell("MAT_xray_invelis"),
        "glass": mat_xray_shell("MAT_xray_geam", edge=0.25, frost=0.003, gloss=0.35),
        "interior": mat_xray_shell("MAT_xray_interior", edge_col=(0.05, 0.22, 0.45), edge=0.12,
                                   frost=0.006, gloss=0.25),
    }
    return M, paints, xr


WHEEL_KEYS = {"MI_Tyre_02", "MI_ChangeA_Rim1", "MI_Change_Brake1"}
INTERIOR_KEYS = {"MI_Cabin1", "MI_Cabin_A1", "MI_Cabin_Carpet_A1", "MI_Cabin_Leather_A1",
                 "MI_Cabin_Suede_A1", "MI_Dashboard_002", "MI_Cabin_Belt_A1", "MI_Cabin_Grid_A1",
                 "MI_Cabin_Grid_B1"}
GLASS_KEYS = {"MI_Glass1", "MI_Glass_Light1", "MI_Glass_Heater_Strip_A1"}

# starea originală a sloturilor: (obiect, index slot, cheie material)
SLOTS = []


def record_slots(meshes):
    for o in meshes:
        for i, s in enumerate(o.material_slots):
            SLOTS.append((o.name, i, mat_key(s.material)))


def apply_look(look, M, paints, xr):
    """look ∈ grafit | alb | xray.  Reasignează materialele pe sloturi (datele mesh-ului)."""
    root = bpy.data.objects["MASINA_ROOT"]
    root["aspect"] = look
    unknown = set()
    for oname, i, key in SLOTS:
        o = bpy.data.objects[oname]
        if look == "xray" and key not in WHEEL_KEYS:
            if key in INTERIOR_KEYS:
                mat = xr["interior"]
            elif key in GLASS_KEYS:
                mat = xr["glass"]
            else:
                mat = xr["shell"]
        elif key == "MI_1238030001_002":
            mat = paints["grafit" if look == "xray" else look]
        else:
            mat = M.get(key)
            if key == "MI_Light1":
                if oname.startswith(("SM_Light_B", "SK_Trunk", "SM_Bumper_B", "SM_Diffuser_B")):
                    mat = M["MI_Light1@spate"]
                elif oname.startswith("SM_SideMirror"):
                    mat = M["MI_Light1@oglinda"]
            if mat is None:
                unknown.add(key)
                continue
        o.material_slots[i].material = mat
    if unknown:
        log("ATENȚIE materiale nemapate: %s" % sorted(unknown))
    # În X-ray umbrele învelișului transparent ar înnegri interiorul: le dezactivăm pe caroserie
    for o in bpy.data.collections["MASINA"].objects:
        is_wheel = o.name.startswith(("Ani_Wheel", "SK_Brake"))
        o.visible_shadow = not (look == "xray" and not is_wheel)


# =============================================================================
# 3. Empties de poziționare pentru grupul motopropulsor
# =============================================================================
def build_positions(m):
    coll = bpy.data.collections.new("POZITII")
    bpy.context.scene.collection.children.link(coll)

    def emp(name, loc, typ="SPHERE", size=0.2, scale=(1, 1, 1), **props):
        e = bpy.data.objects.new(name, None)
        e.empty_display_type = typ
        e.empty_display_size = size
        e.location = loc
        e.scale = scale
        coll.objects.link(e)
        for k, v in props.items():
            e[k] = v
        return e

    z = m["z_ax"]
    # Motor față: pe axa roților din față, centrat (antrenare prin planetar 1:4 + planetare).
    emp("POS_motor_fata", (m["x_ax_fata"], 0.0, z), "SPHERE", 0.21,
        rol="YASA YM720 + reductor planetar 1:4 (punte fata)", axa="Y",
        diametru_m=0.42, ampatament=m["ampatament"], ecartament=m["ecartament_fata"])
    # Motoare spate (unul pe roată): pe axa punții spate, decalate lateral (±0.24 m) astfel
    # încât reductorul + flanșa să încapă între motor și roată.
    off = 0.24
    emp("POS_motor_spate_st", (m["x_ax_spate"], +off, z), "SPHERE", 0.21,
        rol="YASA YM720 + reductor planetar 1:4 (roata spate stanga)", axa="Y", diametru_m=0.42,
        ecartament=m["ecartament_spate"])
    emp("POS_motor_spate_dr", (m["x_ax_spate"], -off, z), "SPHERE", 0.21,
        rol="YASA YM720 + reductor planetar 1:4 (roata spate dreapta)", axa="Y", diametru_m=0.42,
        ecartament=m["ecartament_spate"])
    # Volumul pachetului de podea: între punți (cu spațiu de 0.48 m în spatele axei față și
    # 0.50 m în fața axei spate pentru motoare / suspensie), lățimea = ecartament - 0.28 m,
    # înălțimea 0.11 .. 0.27 m de la sol.
    x0 = m["x_ax_spate"] + 0.50
    x1 = m["x_ax_fata"] - 0.48
    w = min(m["ecartament_fata"], m["ecartament_spate"]) - 0.28
    z0, z1 = 0.11, 0.27
    L, H = x1 - x0, z1 - z0
    e = emp("POS_pachet", ((x0 + x1) / 2, 0.0, (z0 + z1) / 2), "CUBE", 1.0,
            scale=(L / 2, w / 2, H / 2), rol="pachet 190s31p Molicel P50B (19 module 10s31p)",
            lungime_m=round(L, 3), latime_m=round(w, 3), inaltime_m=round(H, 3),
            volum_l=round(L * w * H * 1000, 1), z_jos_m=z0, z_sus_m=z1)
    log("POS_pachet: %.2f x %.2f x %.2f m (%.0f L)" % (L, w, H, L * w * H * 1000))
    return coll


# =============================================================================
# 4. Studiouri
# =============================================================================
def make_plane(name, size, loc, mat, coll, sx=None, sy=None):
    sx = sx or size
    sy = sy or size
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-sx / 2, -sy / 2, 0), (sx / 2, -sy / 2, 0), (sx / 2, sy / 2, 0), (-sx / 2, sy / 2, 0)],
                   [], [(0, 1, 2, 3)])
    me.uv_layers.new()
    o = bpy.data.objects.new(name, me)
    o.location = loc
    if mat:
        me.materials.append(mat)
    coll.objects.link(o)
    return o


def area(name, coll, loc, rot, size, size_y, energy, color=(1, 1, 1), spread=180.0,
         camera=False, glossy=True, diffuse=True, shape="RECTANGLE", only_car=False):
    """Lumină de arie.  only_car=True -> light linking: luminează / se reflectă doar pe mașină
    (nu apare ca pată pe podeaua lucioasă)."""
    ld = bpy.data.lights.new(name, "AREA")
    ld.shape = shape
    ld.size = size
    ld.size_y = size_y
    ld.energy = energy
    ld.color = color
    ld.spread = math.radians(spread)
    o = bpy.data.objects.new(name, ld)
    o.location = loc
    o.rotation_euler = rot
    o.visible_camera = camera
    o.visible_glossy = glossy
    o.visible_diffuse = diffuse
    coll.objects.link(o)
    if only_car:
        o.light_linking.receiver_collection = bpy.data.collections["MASINA"]
    return o


def aim(o, target):
    d = Vector(target) - o.location
    o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def mat_asphalt():
    """Asfalt/epoxy închis, semi-lucios, cu variație de rugozitate și micro-relief."""
    m = new_mat("MAT_podea_asfalt")
    nt = NT(m)
    b = principled(nt, 300, 0)
    tc = nt.node("ShaderNodeTexCoord", -1300, 0)
    n1 = nt.node("ShaderNodeTexNoise", -1050, 200)
    n1.inputs["Scale"].default_value = 0.35
    n1.inputs["Detail"].default_value = 6.0
    n1.inputs["Roughness"].default_value = 0.6
    nt.link(tc.outputs["Object"], n1.inputs["Vector"])
    n2 = nt.node("ShaderNodeTexNoise", -1050, -200)
    n2.inputs["Scale"].default_value = 180.0
    n2.inputs["Detail"].default_value = 2.0
    nt.link(tc.outputs["Object"], n2.inputs["Vector"])
    cr = nt.node("ShaderNodeValToRGB", -800, 200)
    cr.color_ramp.elements[0].position = 0.35
    cr.color_ramp.elements[0].color = (0.016, 0.016, 0.017, 1)
    cr.color_ramp.elements[1].position = 0.70
    cr.color_ramp.elements[1].color = (0.032, 0.032, 0.034, 1)
    nt.link(n1.outputs["Fac"], cr.inputs["Fac"])
    nt.link(cr.outputs["Color"], b.inputs["Base Color"])
    rr = nt.node("ShaderNodeMapRange", -800, -50)
    rr.inputs["To Min"].default_value = 0.22
    rr.inputs["To Max"].default_value = 0.55
    nt.link(n1.outputs["Fac"], rr.inputs["Value"])
    nt.link(rr.outputs["Result"], b.inputs["Roughness"])
    bump = nt.node("ShaderNodeBump", -300, -250)
    bump.inputs["Strength"].default_value = 0.12
    bump.inputs["Distance"].default_value = 0.002
    nt.link(n2.outputs["Fac"], bump.inputs["Height"])
    nt.link(bump.outputs["Normal"], b.inputs["Normal"])
    output(nt, b.outputs[0], 650)
    return m


def mat_black_floor():
    """Podea neagră lucioasă care se topește în negru la distanță (studio „infinit”)."""
    m = new_mat("MAT_podea_neagra")
    nt = NT(m)
    b = principled(nt, 300, 0, **{"Base Color": (0.006, 0.006, 0.007, 1), "Roughness": 0.16,
                                  "Coat Weight": 0.0})
    tc = nt.node("ShaderNodeTexCoord", -1100, 0)
    n1 = nt.node("ShaderNodeTexNoise", -850, -100)
    n1.inputs["Scale"].default_value = 0.6
    nt.link(tc.outputs["Object"], n1.inputs["Vector"])
    rr = nt.node("ShaderNodeMapRange", -600, -100)
    rr.inputs["To Min"].default_value = 0.10
    rr.inputs["To Max"].default_value = 0.26
    nt.link(n1.outputs["Fac"], rr.inputs["Value"])
    nt.link(rr.outputs["Result"], b.inputs["Roughness"])
    # Atenuare radială: dincolo de ~9 m podeaua devine negru pur (fără orizont vizibil)
    ln = nt.node("ShaderNodeVectorMath", -850, 250, operation="LENGTH")
    nt.link(tc.outputs["Object"], ln.inputs[0])
    fade = nt.node("ShaderNodeMapRange", -600, 250)
    fade.inputs["From Min"].default_value = 6.0
    fade.inputs["From Max"].default_value = 13.0
    nt.link(ln.outputs["Value"], fade.inputs["Value"])
    hold = nt.node("ShaderNodeBsdfDiffuse", 300, 300)
    hold.inputs["Color"].default_value = (0, 0, 0, 1)
    mx = nt.node("ShaderNodeMixShader", 550, 100)
    nt.link(fade.outputs["Result"], mx.inputs[0])
    nt.link(b.outputs[0], mx.inputs[1])
    nt.link(hold.outputs[0], mx.inputs[2])
    output(nt, mx.outputs[0], 800)
    return m


def mat_lane_paint():
    m = new_mat("MAT_marcaj")
    nt = NT(m)
    b = principled(nt, 300, 0, **{"Roughness": 0.62})
    tc = nt.node("ShaderNodeTexCoord", -900, 0)
    n = nt.node("ShaderNodeTexNoise", -650, 0)
    n.inputs["Scale"].default_value = 9.0
    n.inputs["Detail"].default_value = 8.0
    nt.link(tc.outputs["Object"], n.inputs["Vector"])
    cr = nt.node("ShaderNodeValToRGB", -400, 0)
    cr.color_ramp.elements[0].position = 0.3
    cr.color_ramp.elements[0].color = (0.45, 0.45, 0.45, 1)
    cr.color_ramp.elements[1].position = 0.7
    cr.color_ramp.elements[1].color = (0.72, 0.72, 0.72, 1)
    nt.link(n.outputs["Fac"], cr.inputs["Fac"])
    nt.link(cr.outputs["Color"], b.inputs["Base Color"])
    output(nt, b.outputs[0], 650)
    return m


def build_guardrail(coll, mat, x0, x1, y, flip=False):
    """Parapet tip W (profil extrudat) + stâlpi, ca în stânga imaginii 3.webp."""
    import bmesh
    bm = bmesh.new()
    s = -1.0 if flip else 1.0
    # profilul W în planul YZ (y spre exterior), înălțimea centrului 0.62 m
    prof = [(0.00, 0.47), (0.04, 0.50), (0.075, 0.555), (0.05, 0.60), (0.04, 0.62),
            (0.05, 0.64), (0.075, 0.685), (0.04, 0.74), (0.00, 0.77)]
    n = len(prof)
    v0 = [bm.verts.new((x0, y + s * py, pz)) for py, pz in prof]
    v1 = [bm.verts.new((x1, y + s * py, pz)) for py, pz in prof]
    for i in range(n - 1):
        bm.faces.new((v0[i], v0[i + 1], v1[i + 1], v1[i]))
    # stâlpi la 2 m
    x = x0 + 0.6
    while x < x1:
        bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((x, y + s * 0.13, 0.36)) @
                              Matrix.Diagonal((0.08, 0.12, 0.72, 1.0)))
        x += 2.0
    me = bpy.data.meshes.new("parapet")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = False
    o = bpy.data.objects.new("STUDIO_parapet", me)
    me.materials.append(mat)
    mod = o.modifiers.new("solid", "SOLIDIFY")
    mod.thickness = 0.004
    mod2 = o.modifiers.new("bevel", "BEVEL")
    mod2.width = 0.003
    mod2.segments = 1
    coll.objects.link(o)
    return o


def build_studio_tunel():
    """Studioul din 3.webp: spațiu negru, lămpi liniare suspendate care se pierd în adâncime,
    asfalt închis semi-lucios, linii albe de parcare paralele cu mașina, parapet, lumini rim."""
    coll = bpy.data.collections.new("STUDIO_tunel")
    bpy.context.scene.collection.children.link(coll)
    make_plane("STUDIO_tunel_podea", 60.0, (0, 0, 0), mat_asphalt(), coll)
    lane = mat_lane_paint()
    # Linii de parcare paralele cu axa mașinii, de o parte și de alta (ca în 3.webp)
    for i, y in enumerate((1.48, -1.48)):
        make_plane("STUDIO_marcaj_%d" % i, 1, (-1.2, y, 0.0015), lane, coll, sx=6.4, sy=0.13)
    steel = mat_simple("MAT_otel_zincat", (0.55, 0.56, 0.58), 0.38, 1.0)
    build_guardrail(coll, steel, -16.0, 7.0, -4.4, flip=True)
    # Lămpi liniare suspendate vizibile în cadru: un șir care pleacă din spatele mașinii spre
    # adâncime, în stânga-sus a cadrului CAM_erou_34 (ca în 3.webp).  Fiecare lampă e orientată
    # transversal pe direcția de privire.
    cl, ct = Vector(CAMS["erou_34"][0]), Vector(CAMS["erou_34"][1])
    d = (ct - cl)
    d.z = 0
    d.normalize()
    right = d.cross(Vector((0, 0, 1)))
    ang = math.atan2(right.y, right.x)
    # (spread=180: o lampă văzută aproape din lateral trebuie să rămână vizibilă în cameră)
    for i in range(7):
        p = Vector((0, 0, 0)) + d * (2.0 + 3.2 * i) - right * (1.6 + 0.35 * i)
        area("STRIP_%d" % i, coll, (p.x, p.y, 3.0), (0, 0, ang), 1.6, 0.06, 14.0,
             color=(1.0, 0.98, 0.95), spread=180.0, camera=True)
    # Benzi lungi deasupra mașinii, invizibile în cameră: liniile de reflexie de-a lungul
    # capotei, plafonului și portbagajului
    for i, y in enumerate((-0.55, 0.55)):
        area("STRIP_sus_%d" % i, coll, (0.2, y, 2.9), (0, 0, 0), 4.5, 0.10, 18.0,
             spread=60.0, only_car=True)
    # Cheie: softbox mare deasupra (gradientul moale al capotei / plafonului + bazinul de
    # lumină pe asfalt în jurul mașinii)
    area("KEY_sus", coll, (0.8, 0.4, 3.6), (0, 0, 0), 3.4, 1.8, 120.0, spread=55.0)
    # Bazin de lumină pe asfalt în fața / lângă mașină (doar podeaua îl primește)
    rx = bpy.data.collections.new("RX_podea_tunel")
    rx.objects.link(bpy.data.objects["STUDIO_tunel_podea"])
    for o in coll.objects:
        if o.name.startswith("STUDIO_marcaj"):
            rx.objects.link(o)
    sd = bpy.data.lights.new("POOL_podea", "SPOT")
    sd.energy = 1400.0
    sd.spot_size = math.radians(75.0)
    sd.spot_blend = 1.0
    sd.shadow_soft_size = 1.5
    sp = bpy.data.objects.new("POOL_podea", sd)
    sp.location = (2.6, 2.2, 5.5)
    aim(sp, (1.6, 1.4, 0.0))
    sp.light_linking.receiver_collection = rx
    coll.objects.link(sp)
    # Panou lateral mare pe partea camerei (reflexie moale pe uși, fără pată pe podea)
    o = area("FILL_flanc_st", coll, (0.0, 4.6, 1.2), (0, 0, 0), 5.5, 1.4, 40.0, spread=70.0,
             only_car=True)
    aim(o, (0.0, 0, 0.6))
    # Lumini de contur din spate (siluetă: plafon, umeri, aripi)
    for sgn in (+1, -1):
        o = area("RIM_spate_%s" % ("st" if sgn > 0 else "dr"), coll, (-4.4, sgn * 3.0, 1.6), (0, 0, 0),
                 0.25, 2.2, 22.0, spread=50.0, only_car=True)
        aim(o, (-0.5, 0, 0.7))
    # contur pe plafon dinspre fundal (separă silueta de negru)
    o = area("RIM_sus_spate", coll, (-3.5, -1.0, 3.0), (0, 0, 0), 2.5, 0.3, 30.0, spread=50.0,
             only_car=True)
    aim(o, (0.0, 0.3, 1.0))
    # lumină joasă din față (grila, roțile, buza spoilerului)
    o = area("KICK_fata", coll, (5.2, 1.8, 0.5), (0, 0, 0), 1.8, 0.4, 9.0, spread=60.0, only_car=True)
    aim(o, (1.5, 0, 0.4))
    return coll


def build_studio_negru():
    """Studio negru „infinit”: podea neagră lucioasă cu atenuare, softbox sus, benzi de contur."""
    coll = bpy.data.collections.new("STUDIO_negru")
    bpy.context.scene.collection.children.link(coll)
    make_plane("STUDIO_negru_podea", 60.0, (0, 0, 0), mat_black_floor(), coll)
    area("N_KEY_sus", coll, (0.0, 0.0, 3.8), (0, 0, 0), 4.6, 2.2, 150.0, spread=60.0)
    # benzi lungi deasupra (liniile de reflexie de-a lungul caroseriei)
    for i, y in enumerate((-1.0, 1.0)):
        area("N_STRIP_%d" % i, coll, (0.0, y, 3.1), (0, 0, 0), 5.5, 0.12, 32.0, spread=70.0,
             only_car=True)
    for sgn in (+1, -1):
        o = area("N_RIM_%s" % ("st" if sgn > 0 else "dr"), coll, (-3.8, sgn * 3.6, 1.3), (0, 0, 0),
                 0.3, 2.4, 24.0, spread=50.0, only_car=True)
        aim(o, (-0.4, 0, 0.6))
        o = area("N_SIDE_%s" % ("st" if sgn > 0 else "dr"), coll, (0.8, sgn * 5.0, 1.0), (0, 0, 0),
                 5.0, 1.4, 45.0, spread=70.0, only_car=True)
        aim(o, (0.4, 0, 0.6))
    o = area("N_KICK_fata", coll, (5.2, 0.0, 0.5), (0, 0, 0), 2.0, 0.5, 10.0, spread=60.0,
             only_car=True)
    aim(o, (1.5, 0, 0.4))
    return coll


def set_studio(name):
    for nm in ("tunel", "negru"):
        c = bpy.data.collections["STUDIO_" + nm]
        c.hide_render = nm != name
        c.hide_viewport = nm != name


def build_world():
    w = bpy.data.worlds.new("LUME_studio")
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.0015, 0.0016, 0.0018, 1)
    bg.inputs["Strength"].default_value = 1.0
    bpy.context.scene.world = w


# =============================================================================
# 5. Camere
# =============================================================================
CAMS = {
    #  nume        poziție              țintă              focală  f-stop  focus
    "erou_34": ((4.55, 3.55, 0.58), (0.05, 0.05, 0.62), 33.0, 2.8, (1.35, 0.95, 0.45)),
    "sus_34": ((-4.75, -4.25, 3.70), (0.05, 0.0, 0.45), 42.0, 4.0, (-0.3, -0.6, 0.6)),
    "profil": ((0.0, 8.2, 0.72), (0.0, 0.0, 0.62), 50.0, 5.6, (0.0, 1.0, 0.6)),
    "xray": ((4.9, -4.3, 3.9), (0.0, 0.0, 0.40), 38.0, 5.6, (0.0, 0.0, 0.5)),
}


def build_cameras():
    coll = bpy.data.collections.new("CAMERE")
    bpy.context.scene.collection.children.link(coll)
    for nm, (loc, tgt, lens, fstop, foc) in CAMS.items():
        cd = bpy.data.cameras.new("CAM_" + nm)
        cd.lens = lens
        cd.sensor_width = 36.0
        cd.clip_start = 0.05
        cd.clip_end = 200.0
        f = bpy.data.objects.new("FOC_" + nm, None)
        f.location = foc
        f.empty_display_size = 0.15
        coll.objects.link(f)
        cd.dof.use_dof = True
        cd.dof.focus_object = f
        cd.dof.aperture_fstop = fstop
        cd.dof.aperture_blades = 7
        o = bpy.data.objects.new("CAM_" + nm, cd)
        o.location = loc
        aim(o, tgt)
        coll.objects.link(o)
    return coll


# =============================================================================
# 6. Randare + compositor
# =============================================================================
def setup_render(res, spp, gpu, optix, transp_bounces=32):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    cy = sc.cycles
    cy.samples = spp
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.02 if not gpu else 0.01
    cy.use_denoising = True
    cy.denoiser = "OPENIMAGEDENOISE"
    cy.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    cy.denoising_prefilter = "ACCURATE"
    cy.max_bounces = 10
    cy.diffuse_bounces = 3
    cy.glossy_bounces = 5
    cy.transmission_bounces = 8
    cy.transparent_max_bounces = transp_bounces
    cy.sample_clamp_indirect = 6.0
    cy.blur_glossy = 0.5
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    cy.use_light_tree = True
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.color_depth = "8"
    sc.render.image_settings.compression = 90
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = 0.0
    if gpu:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        dev = "OPTIX" if optix else "CUDA"
        try:
            prefs.compute_device_type = dev
            prefs.get_devices()
            n = 0
            for d in prefs.devices:
                d.use = d.type == dev
                n += d.use
            cy.device = "GPU" if n else "CPU"
            log(f"GPU: {dev}, {n} dispozitive")
        except Exception as e:  # fără driver: revenim la CPU
            log(f"GPU indisponibil ({e}); rămân pe CPU")
            cy.device = "CPU"
        sc.render.use_persistent_data = True
    else:
        cy.device = "CPU"
        sc.render.threads_mode = "AUTO"


def setup_compositor(bloom=0.55, fog=0.25):
    sc = bpy.context.scene
    sc.use_nodes = True
    t = sc.node_tree
    t.nodes.clear()
    rl = t.nodes.new("CompositorNodeRLayers")
    rl.location = (-600, 0)
    g1 = t.nodes.new("CompositorNodeGlare")
    g1.location = (-350, 0)
    g1.glare_type = "BLOOM"
    g1.quality = "HIGH"
    g1.threshold = 1.2
    g1.size = 7
    g1.mix = -1.0 + bloom          # -1 = doar imaginea, 0 = 50/50
    g2 = t.nodes.new("CompositorNodeGlare")
    g2.location = (-150, 0)
    g2.glare_type = "FOG_GLOW"
    g2.quality = "HIGH"
    g2.threshold = 2.5
    g2.size = 8
    g2.mix = -1.0 + fog
    # Vinietă discretă (elipsă estompată multiplicată peste imagine)
    em = t.nodes.new("CompositorNodeEllipseMask")
    em.location = (-150, -300)
    em.width = 1.15
    em.height = 1.05
    bl = t.nodes.new("CompositorNodeBlur")
    bl.location = (50, -300)
    bl.filter_type = "FAST_GAUSS"
    bl.use_relative = True
    bl.factor_x = 30
    bl.factor_y = 30
    mr = t.nodes.new("CompositorNodeMapRange")
    mr.location = (220, -300)
    mr.inputs["To Min"].default_value = 0.72
    mr.inputs["To Max"].default_value = 1.0
    mix = t.nodes.new("CompositorNodeMixRGB")
    mix.location = (400, 0)
    mix.blend_type = "MULTIPLY"
    comp = t.nodes.new("CompositorNodeComposite")
    comp.location = (650, 0)
    L = t.links
    L.new(rl.outputs["Image"], g1.inputs["Image"])
    L.new(g1.outputs["Image"], g2.inputs["Image"])
    L.new(em.outputs["Mask"], bl.inputs["Image"])
    L.new(bl.outputs["Image"], mr.inputs["Value"])
    L.new(g2.outputs["Image"], mix.inputs[1])
    L.new(mr.outputs["Value"], mix.inputs[2])
    L.new(mix.outputs["Image"], comp.inputs["Image"])
    return g1, g2


def render_view(cam, look, studio, M, paints, xr, glare):
    sc = bpy.context.scene
    apply_look(look, M, paints, xr)
    set_studio(studio)
    sc.camera = bpy.data.objects["CAM_" + cam]
    is_x = look == "xray"
    sc.cycles.transparent_max_bounces = 96 if is_x else 32
    # În X-ray, reflexiile luminilor în straturile suprapuse de „sticlă” se adună în pete albe:
    # lămpile studioului rămân doar lumină difuză, conturul vine din emisia Fresnel.
    for c in ("STUDIO_tunel", "STUDIO_negru"):
        for o in bpy.data.collections[c].objects:
            if o.type == "LIGHT" and not o.name.startswith(("STRIP_", "N_RIM")):
                o.visible_glossy = not is_x
    g1, g2 = glare
    g1.mix = -1.0 + (0.75 if is_x else 0.55)
    g1.threshold = 0.8 if is_x else 1.2
    name = "masina_sl63_%s_%s" % (cam, look) if cam != "xray" else "masina_sl63_xray"
    if ARGS.tag:
        name += "_" + ARGS.tag
    sc.render.filepath = os.path.join(PREV_DIR, name + ".png")
    t = time.time()
    bpy.ops.render.render(write_still=True)
    log(f"randat {name}.png ({sc.render.resolution_x}x{sc.render.resolution_y}, "
        f"{sc.cycles.samples} spp) în {time.time() - t:.0f}s")


# =============================================================================
# main
# =============================================================================
def main():
    os.makedirs(BUILD_DIR, exist_ok=True)
    os.makedirs(PREV_DIR, exist_ok=True)
    meshes = import_car()
    root, meas, wheels = place_car(meshes)
    M, paints, xr = build_materials(ARGS.flip_g)
    record_slots(meshes)
    build_positions(meas)
    build_world()
    build_studio_tunel()
    build_studio_negru()
    build_cameras()
    setup_render(ARGS.res, ARGS.spp, ARGS.gpu, ARGS.optix)
    glare = setup_compositor()
    views = [v.split(":") for v in ARGS.views.split(",") if v.strip()]
    for cam, look, studio in views:
        render_view(cam, look, studio, M, paints, xr, glare)
    # stare implicită în .blend
    apply_look(ARGS.paint, M, paints, xr)
    set_studio(ARGS.studio)
    bpy.context.scene.camera = bpy.data.objects["CAM_erou_34"]
    if not ARGS.no_save:
        bpy.ops.file.make_paths_relative()
        bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH, compress=True)
        log(f"salvat {BLEND_PATH}")
    log("gata")


main()
