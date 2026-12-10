# -*- coding: utf-8 -*-
"""
scena_completa.py  --  scena-erou: Mercedes-AMG GT 63 S 4-Door (X290) cu grupul de propulsie ELECTRIC montat
==============================================================================================================

Leagă cele două scene existente:
  * masina.py      mașina X290 curățată (fără motor termic, cutie, cardan, diferențiale, evacuare, rezervor),
                   materialele (vopsea grafit / alb, X-ray), empties-urile POS_* măsurate din roți;
  * componente.py  unitățile de propulsie (YASA YM720 + reductor planetar 1:4 + invertor SiC), pachetul
                   190s31p (19 module 10s31p, celule P50B), DC-DC-ul de 800 V, cablurile HV portocalii.

Ce face:
  1. construiește mașina din FBX cu funcțiile din masina.py (sursa e executată fără apelul final main());
     șterge și planetarele vechi (mergeau la diferențialele termice) — sunt înlocuite de planetare noi;
  2. auditează mașina: nicio piesă / niciun material de motor termic, cutie, evacuare sau rezervor;
  3. așază grupul de propulsie la scară reală (1:1) la empties-urile POS_*, dar NU orbește: fiecare unitate
     e căutată pe o grilă de deplasări (dx, dy, dz) + rotații în jurul axei motorului, pornind de la POS_*,
     și se alege cea mai mică deplasare la care învelitoarea convexă a fiecărei piese (+ 8 mm joc) nu atinge
     niciun triunghi al mașinii (caroserie, roți, suspensie, scaune, interior); unghiul planetarei ≤ 20°;
  4. pachetul: 2 368 × 1 794 × 157 mm (cu urechile de prindere și BDU) — NU încape la 1:1 între subcadrele
     X290 (podeaua liberă dintre subcadre are ~1,84 m; pachetul proiectului e dimensionat pentru ampatamentul
     de 3 040 mm din design/grup-propulsie). Îl scalăm UNIFORM la cea mai mare scară care încape sub podea
     (căutare automată; valoarea e scrisă în jurnal și pe obiectul PROP_Pachet["scara"]). Celelalte
     componente (motoare, reductoare, invertoare, DC-DC, cabluri, planetare) sunt la scară reală;
  5. verifică la final, cu plasele reale (BVH, triunghi cu triunghi), că nimic din grupul de propulsie nu
     intersectează mașina, și randează opțional un montaj ortografic (profil / sus / față / 3/4);
  6. studio comun (podea albastru-închis lucioasă + lume „HDRI de studio” procedurală), o cameră animată
     pe un drum continuu (cadrele 1 / 100 / 200 / 300 = cele 4 cadre-cheie) și 4 moduri:
        vopsea    mașina vopsită (grafit), lumini de studio cu benzi de reflexie;
        xray      înveliș de sticlă cu muchii cyan (Fresnel), grupul de propulsie luminat separat (light
                  linking, fără pete albe pe înveliș), celulele luminează cyan, interiorul estompat;
        schelet   caroseria scoasă: platforma (lonjeroane), roți, suspensie, grup de propulsie, capacul
                  pachetului ridicat (ca în 6.webp);
        explodat  pachetul explodat pe straturi (cuva rămâne jos), unitățile de propulsie ridicate și explodate
                  de-a lungul axei, DC-DC-ul explodat.

Rulare (Blender 4.2 LTS, headless):
    blender42 -b -P media/blender/scena_completa.py                                   # construiește + salvează
    blender42 -b -P media/blender/scena_completa.py -- --mod toate --res 1280 720 --spp 32
    blender42 -b -P media/blender/scena_completa.py -- --mod xray --res 960 540 --spp 24 --tag test
    blender42 -b -P media/blender/scena_completa.py -- --verificare                   # montaj ortografic
    blender42 -b -P media/blender/scena_completa.py -- --gpu --mod toate              # PC-ul utilizatorului
Argumente (după `--`):
    --mod M         vopsea | xray | schelet | explodat | toate | nimic (implicit: nimic = doar construiește)
    --res W H       rezoluția (implicit 1280 720)
    --spp N         eșantioane Cycles (implicit 32; cu --gpu 256)
    --gpu/--optix   Cycles pe GPU (CUDA / OptiX), cade pe CPU dacă nu există
    --verificare    previews/scena_verificare.png (montaj ortografic „lut”: mașina gri, propulsia portocalie)
    --no-save       nu salva build/scena_completa.blend
    --tag T         sufix pentru fișierele de previzualizare (implicit fără: cheie_1_vopsea.png …)
Ieșiri:
    previews/cheie_1_vopsea.png, cheie_2_xray.png, cheie_3_schelet.png, cheie_4_explodat.png
    build/scena_completa.blend  (camera animată cadrele 1–300; proprietatea „factor_explodare” pe ansambluri)

Convenția de coordonate e cea din masina.py: metri, +X înainte, +Y stânga, Z în sus, sol la z = 0,
originea în centrul ampatamentului.  componente.py lucrează în mm în interiorul pieselor (S = 0.001).
Script determinist: grile fixe, fără numere aleatoare (componente.py folosește un RNG cu sămânță fixă).
"""

import bpy
import bmesh
import math
import os
import sys
import time
import argparse
import importlib.util
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

T0 = time.time()
HERE = os.path.dirname(os.path.abspath(__file__))
BUILD_DIR = os.path.join(HERE, "build")
PREV_DIR = os.path.join(HERE, "previews")
BLEND_PATH = os.path.join(BUILD_DIR, "scena_completa.blend")
MODES = ("vopsea", "xray", "schelet", "explodat")
KEY_FRAMES = {"vopsea": 1, "xray": 100, "schelet": 200, "explodat": 300}
KEY_FILES = {"vopsea": "cheie_1_vopsea", "xray": "cheie_2_xray", "schelet": "cheie_3_schelet",
             "explodat": "cheie_4_explodat"}


def log(msg):
    print(f"[scena {time.time() - T0:6.1f}s] {msg}", flush=True)


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser(prog="scena_completa.py")
    p.add_argument("--mod", default="nimic")
    p.add_argument("--res", nargs=2, type=int, default=[1280, 720])
    p.add_argument("--spp", type=int, default=None)
    p.add_argument("--gpu", action="store_true")
    p.add_argument("--optix", action="store_true")
    p.add_argument("--verificare", action="store_true")
    p.add_argument("--no-save", action="store_true")
    p.add_argument("--tag", default="")
    a = p.parse_args(argv)
    if a.optix:
        a.gpu = True
    if a.spp is None:
        a.spp = 256 if a.gpu else 32
    a.mods = list(MODES) if a.mod == "toate" else [m for m in a.mod.split(",") if m in MODES]
    return a


ARGS = parse_args()


# =============================================================================
# 0. Încărcarea celor două scripturi ca biblioteci
# =============================================================================
def load_masina():
    """masina.py rulează main() la sfârșit și își citește argumentele la încărcare: executăm sursa fără
    ultimul apel main(), cu sys.argv gol (argumentele implicite), într-un spațiu de nume separat."""
    path = os.path.join(HERE, "masina.py")
    src = open(path, encoding="utf-8").read().rstrip()
    assert src.endswith("main()"), "masina.py: se aștepta apelul final main()"
    src = src[:-len("main()")]
    argv0 = sys.argv
    sys.argv = [argv0[0]]
    ns = {"__file__": path, "__name__": "masina_lib"}
    try:
        exec(compile(src, path, "exec"), ns)
    finally:
        sys.argv = argv0
    return ns


def load_componente():
    """componente.py are garda __main__: îl importăm ca modul."""
    path = os.path.join(HERE, "componente.py")
    spec = importlib.util.spec_from_file_location("componente", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


MS = load_masina()          # funcțiile din masina.py
C = load_componente()       # funcțiile din componente.py
S = C.S                     # mm -> m


# =============================================================================
# 1. Mașina
# =============================================================================
# Piese din FBX care țin de grupul motopropulsor termic (masina.py le șterge deja): auditul verifică
# că nu au rămas.  Planetarele vechi (098 / 099, spre diferențiale) le ștergem aici.
ICE_FBX = MS["M_"]("111", "081", "096", "097", "112", "113", "010", "011", "115", "116", "150", "151", "152",
                   "006", "060", "061", "062", "063", "085", "108", "109", "110", "105", "070", "071")
PLANETARE_VECHI = ("planetare_fata", "planetare_spate")
# fragmente de nume de material (FBX) care ar trăda piese termice cu fețe încă prezente
ICE_MAT_HINTS = ("engine", "exhaust", "muffler", "fuel", "tank", "gearbox", "transmission", "intake",
                 "turbo", "manifold", "oilpan")
# excepții: martorii de bord (decaluri de 2 fețe pe ecranul de bord, mapate pe „ecran_negru”), nu piese
ICE_MAT_ALLOW = ("checkengine",)


def build_car():
    objs = MS["import_x290"]()
    MS["place_steering_wheel"](objs)
    wheels = MS["build_wheels"](objs)
    root, meas = MS["finalize"](objs, wheels)
    for nm in PLANETARE_VECHI:
        o = bpy.data.objects.get(nm)
        if o:
            bpy.data.objects.remove(o, do_unlink=True)
    log("șterse planetarele vechi (spre diferențialele termice): %s" % ", ".join(PLANETARE_VECHI))
    car_objs = [o for o in bpy.data.collections["MASINA"].objects if o.type == "MESH"]
    MS["assign_initial_slots"](car_objs)
    audit_ice(car_objs)
    M, paints, xr = MS["build_materials"]()
    MS["record_slots"](car_objs)
    MS["apply_look"]("grafit", M, paints, xr)
    return root, meas, M, paints, xr


def audit_ice(car_objs):
    """Nicio piesă termică: (1) niciun obiect FBX din lista ICE; (2) nicio față cu un material al cărui nume
    sugerează motor / evacuare / combustibil.  Sloturile goale (resturi BeamNG fără fețe) nu contează."""
    left = [o.name for o in car_objs if o.get("fbx") in ICE_FBX]
    bad = []
    for o in car_objs:
        used = {}
        for p in o.data.polygons:
            used[p.material_index] = used.get(p.material_index, 0) + 1
        for i, s in enumerate(o.material_slots):
            nm = (s.material.name if s.material else "").lower()
            if used.get(i, 0) and any(h in nm for h in ICE_MAT_HINTS) and nm.split(".")[0] not in ICE_MAT_ALLOW:
                bad.append(f"{o.name}:{s.material.name}({used[i]} fețe)")
    if left or bad:
        raise SystemExit(f"AUDIT EȘUAT: piese termice rămase {left} / fețe cu materiale termice {bad}")
    log(f"audit: 0 piese termice (motor / cutie / cardan / diferențiale / evacuare / rezervor), "
        f"0 fețe cu materiale termice în {len(car_objs)} obiecte")


def wheel_set_names():
    return ("janta_", "anvelopa_", "disc_", "etrier_")


def is_mech(o):
    return o.get("fbx") in MS["SUSPENSIE"] or o.name.startswith(wheel_set_names())


# =============================================================================
# 2. Coliziuni: BVH pe triunghiurile mașinii, învelitori convexe pentru piesele noi
# =============================================================================
def car_bvh(exclude=()):
    """Un singur BVH (coordonate lume) cu toate triunghiurile mașinii."""
    verts, polys = [], []
    for o in bpy.data.collections["MASINA"].objects:
        if o.type != "MESH" or o.name in exclude:
            continue
        mw = o.matrix_world
        base = len(verts)
        verts.extend(mw @ v.co for v in o.data.vertices)
        polys.extend([base + i for i in p.vertices] for p in o.data.polygons)
    return BVHTree.FromPolygons(verts, polys), len(polys)


def hull_proxy(root):
    """Învelitorile convexe ale tuturor pieselor (plase) de sub root, în cadrul local al lui root
    (metri).  Întoarce (verts, tris) pentru BVHTree.FromPolygons."""
    inv = root.matrix_world.inverted()
    V, F = [], []
    for o in [root] + list(root.children_recursive):
        if o.type != "MESH" or len(o.data.vertices) < 4:
            continue
        mw = inv @ o.matrix_world
        bm = bmesh.new()
        for v in o.data.vertices:
            bm.verts.new(mw @ v.co)
        res = bmesh.ops.convex_hull(bm, input=bm.verts[:], use_existing_faces=False)
        drop = set(res["geom_interior"]) | set(res["geom_unused"])
        bmesh.ops.delete(bm, geom=[g for g in drop if isinstance(g, bmesh.types.BMVert)], context="VERTS")
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        base = len(V)
        idx = {v: i for i, v in enumerate(bm.verts)}
        V.extend(v.co.copy() for v in bm.verts)
        F.extend([base + idx[v] for v in f.verts] for f in bm.faces)
        bm.free()
    return V, F


def box_proxy(lo, hi):
    x0, y0, z0 = lo
    x1, y1, z1 = hi
    V = [Vector(p) for p in ((x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
                             (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1))]
    F = [(0, 2, 1), (0, 3, 2), (4, 5, 6), (4, 6, 7), (0, 1, 5), (0, 5, 4), (1, 2, 6), (1, 6, 5),
         (2, 3, 7), (2, 7, 6), (3, 0, 4), (3, 4, 7)]
    return V, F


def proxy_bvh(proxy, Mw, eps):
    V, F = proxy
    return BVHTree.FromPolygons([Mw @ v for v in V], F, epsilon=eps)


def hits(bvh_a, bvh_b):
    return len(bvh_a.overlap(bvh_b))


JOC = 0.008   # jocul minim cerut între piese noi și mașină (8 mm)


# =============================================================================
# 3. Grupul de propulsie
# =============================================================================
def unit_matrix(pos, rz, theta):
    """Cadrul unității (x = axa / ieșirea reductorului, z în sus) -> lume: rotit cu rz în jurul lui Z
    (ieșirea spre roată) și cu theta în jurul axei proprii (înclină invertorul față / spate)."""
    return Matrix.Translation(pos) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(theta, 4, "X")


def place_units(meas, M, prop, bvh_car):
    """Construiește cele 3 unități și le caută poziția fără coliziuni pornind de la POS_*."""
    pf = bpy.data.objects["POS_motor_fata"].location.copy()
    pst = bpy.data.objects["POS_motor_spate_st"].location.copy()
    hubF = (meas["x_ax_fata"], meas["ecartament_fata"] / 2, meas["z_ax"])
    hubR = (meas["x_ax_spate"], meas["ecartament_spate"] / 2, meas["z_ax"])
    OUT = 0.196     # fața flanșei de ieșire (cadrul unității, m)
    BACK = -0.075   # capătul opus al arborelui motorului (unitatea față: a doua planetară)
    units = {}
    for nm in ("Unitate_fata", "Unitate_spate_st", "Unitate_spate_dr"):
        units[nm] = C.build_rear_unit(prop, f"PROP_{nm}", M, cable_ends=False)
    bpy.context.view_layer.update()
    proxy = hull_proxy(units["Unitate_fata"])           # aceeași geometrie pentru toate trei
    log(f"învelitoare convexă unitate: {len(proxy[1])} triunghiuri")

    def search(cands, test):
        for c in cands:
            if test(c):
                return c
        return None

    # --- unitatea față: arborele pe Y, ieșirea spre stânga (+Y), centrul la y = -0.10 (ca în componente)
    y0F = -0.10
    cands = []
    for dx in [i * 0.02 for i in range(-14, 9)]:
        for dz in [i * 0.02 for i in range(-4, 10)]:
            for th in (0, 20, -20, 40, -40, 60, -60, 90, -90):
                ang = math.degrees(math.atan2(math.hypot(dx, dz), hubF[1] - (y0F + OUT)))
                if ang > 20.0:
                    continue
                cands.append((math.hypot(dx, 1.3 * dz) + 0.0006 * abs(th), dx, dz, th))
    cands.sort()

    def test_f(c):
        _, dx, dz, th = c
        Mw = unit_matrix(Vector((pf.x + dx, y0F, pf.z + dz)), math.pi / 2, math.radians(th))
        return hits(proxy_bvh(proxy, Mw, JOC), bvh_car) == 0
    cf = search(cands, test_f)
    if cf is None:
        raise SystemExit("unitatea față: nicio poziție fără coliziuni în grila de căutare")
    _, dx, dz, th = cf
    MF = unit_matrix(Vector((pf.x + dx, y0F, pf.z + dz)), math.pi / 2, math.radians(th))
    log(f"unitatea față: dx = {dx * 1000:+.0f} mm, dz = {dz * 1000:+.0f} mm față de POS_motor_fata, "
        f"invertor înclinat {th:+d}°  ({len(cands)} variante)")
    # --- unitățile spate: perechea simetrică (dreapta = oglinda stângii: rz = -90°, theta opus)
    cands = []
    for dy in (0.0, -0.03, -0.06):
        for dx in [i * 0.02 for i in range(-10, 11)]:
            for dz in [i * 0.02 for i in range(-4, 10)]:
                for th in (0, 20, -20, 40, -40, 60, -60, 90, -90):
                    yc = pst.y + dy
                    ang = math.degrees(math.atan2(math.hypot(dx, dz), hubR[1] - (yc + OUT)))
                    if ang > 20.0:
                        continue
                    cands.append((math.hypot(dx, 1.3 * dz) + 0.5 * abs(dy) + 0.0006 * abs(th), dy, dx, dz, th))
    cands.sort()

    def rear_mats(c):
        _, dy, dx, dz, th = c
        yc = pst.y + dy
        ML = unit_matrix(Vector((pst.x + dx, yc, pst.z + dz)), math.pi / 2, math.radians(th))
        MR = unit_matrix(Vector((pst.x + dx, -yc, pst.z + dz)), -math.pi / 2, math.radians(-th))
        return ML, MR

    def test_r(c):
        ML, MR = rear_mats(c)
        bl, br = proxy_bvh(proxy, ML, JOC), proxy_bvh(proxy, MR, JOC)
        return hits(bl, bvh_car) == 0 and hits(br, bvh_car) == 0 and hits(bl, br) == 0
    cr = search(cands, test_r)
    if cr is None:
        raise SystemExit("unitățile spate: nicio poziție fără coliziuni în grila de căutare")
    ML, MR = rear_mats(cr)
    _, dy, dx, dz, th = cr
    log(f"unitățile spate: dx = {dx * 1000:+.0f} mm, dy = {dy * 1000:+.0f} mm (spre centru), dz = {dz * 1000:+.0f} mm "
        f"față de POS_motor_spate_*, invertor înclinat {th:+d}°  ({len(cands)} variante)")
    for nm, Mw in (("Unitate_fata", MF), ("Unitate_spate_st", ML), ("Unitate_spate_dr", MR)):
        u = units[nm]
        u.matrix_world = Mw
        u["asamblat"] = list(u.location)          # pentru driverele de explodare / ridicare
        u.rotation_mode = "QUATERNION"
        u.rotation_quaternion = Mw.to_quaternion()
    bpy.context.view_layer.update()
    # planetarele noi: de la flanșa de ieșire (și de la capătul opus al motorului față) la butucii roților
    hs = [("F_st", MF @ Vector((OUT, 0, 0)), Vector((hubF[0], hubF[1] - 0.035, hubF[2]))),
          ("F_dr", MF @ Vector((BACK, 0, 0)), Vector((hubF[0], -hubF[1] + 0.035, hubF[2]))),
          ("S_st", ML @ Vector((OUT, 0, 0)), Vector((hubR[0], hubR[1] - 0.035, hubR[2]))),
          ("S_dr", MR @ Vector((OUT, 0, 0)), Vector((hubR[0], -hubR[1] + 0.035, hubR[2])))]
    shafts = []
    for nm, a, b in hs:
        ang = math.degrees(math.atan2(math.hypot(b.x - a.x, b.z - a.z), abs(b.y - a.y)))
        o = C.part(f"PROP_Planetara_{nm}", C.mesh_halfshaft(M, f"scena_planetara_{nm}", tuple(a / S), tuple(b / S)),
                   prop)
        o["unghi_grd"] = round(ang, 1)
        shafts.append(o)
        log(f"  planetara {nm}: {(b - a).length * 1000:.0f} mm, unghi {ang:.1f}°")
    return units, shafts, (MF, ML, MR)


def place_pack(meas, M, prop, bvh_car):
    """Pachetul sub podea: căutăm cea mai mare scară uniformă (pas 0.01) și poziția pe x la care cutia lui
    (cu urechi, BDU și barele HV) nu atinge mașina; fața de sus la 6 mm sub podea."""
    root = C.build_pack(prop, "PROP_Pachet", M, glow=True, light_modules=True, lid=False)
    bpy.context.view_layer.update()
    lo, hi = Vector((-1.170, -0.897, 0.0)), Vector((1.198, 0.897, 0.157))     # măsurat (probe)
    z_top = meas["z_podea_jos"] - 0.006
    x_pref = bpy.data.objects["POS_pachet"].location.x
    best = None
    for k in range(100, 50, -1):
        s = k / 100.0
        for dxi in range(0, 41):
            for sg in ((1,) if dxi == 0 else (1, -1)):
                xc = x_pref + sg * dxi * 0.01
                Mw = Matrix.Translation((xc, 0.0, z_top - hi.z * s)) @ Matrix.Scale(s, 4)
                if hits(proxy_bvh(box_proxy(lo, hi), Mw, JOC), bvh_car) == 0:
                    best = (s, xc, Mw)
                    break
            if best:
                break
        if best:
            break
    if best is None:
        raise SystemExit("pachetul nu încape sub podea nici la scara 0.51")
    s, xc, Mw = best
    root.matrix_world = Mw
    root["asamblat"] = list(root.location)
    root["scara"] = s
    root["nota"] = ("pachetul 2340 x 1712 mm (design/pachet-baterie) e dimensionat pentru ampatamentul de 3040 mm; "
                    "în X290 (ampatament 2921 mm în model) e scalat uniform cu %.2f ca să încapă între subcadre" % s)
    L, W, H = (hi - lo) * s
    log(f"pachet: scară uniformă {s:.2f} (1:1 NU încape: {hi.x - lo.x:.3f} m lungime față de spațiul dintre "
        f"subcadre) -> {L:.3f} x {W:.3f} x {H:.3f} m, centrul x = {xc:+.3f} m, z = {z_top - H:.3f}…{z_top:.3f} m")
    # capacul: ansamblu propriu (se ridică singur în modul schelet / explodat)
    cap = C.empty("PROP_Pachet_capac_ans", root, size=0.3, root=True)
    lid = C.part("PROP_Pachet_capac", C.mesh_pack_lid(M, "capac_pachet"), cap, expl=(0, 0, 1000.0))
    return root, cap, lid, s


def place_dcdc(M, prop, bvh_car, blockers):
    """DC-DC-ul în fostul compartiment al motorului V8, cât mai aproape de peretele de foc."""
    pref = Vector((1.02, 0.0, 0.46))
    root = C.build_dcdc(prop, "PROP_DCDC", M)
    bpy.context.view_layer.update()
    proxy = hull_proxy(root)
    cands = []
    for dx in [i * 0.02 for i in range(-10, 30)]:
        for dy in [i * 0.04 for i in range(-6, 7)]:
            for dz in [i * 0.02 for i in range(-10, 12)]:
                for rz in (0, 90):
                    cands.append((math.sqrt(dx * dx + 0.5 * dy * dy + 2 * dz * dz) + 0.0003 * rz, dx, dy, dz, rz))
    cands.sort()
    for c in cands:
        _, dx, dy, dz, rz = c
        Mw = Matrix.Translation(pref + Vector((dx, dy, dz))) @ Matrix.Rotation(math.radians(rz), 4, "Z")
        b = proxy_bvh(proxy, Mw, JOC)
        if hits(b, bvh_car) == 0 and all(hits(b, x) == 0 for x in blockers):
            root.matrix_world = Mw
            root["asamblat"] = list(root.location)
            log(f"DC-DC: ({Mw.translation.x:+.3f}, {Mw.translation.y:+.3f}, {Mw.translation.z:+.3f}) m, rotit {rz}°")
            return root
    raise SystemExit("DC-DC: nicio poziție liberă în compartimentul față")


def mesh_rails(M, x0, x1, y, z):
    """Lonjeroanele platformei (profil extrudat 80 x 110 mm, teșit) — „skateboard”-ul din 6.webp."""
    def mk():
        bm = bmesh.new()
        for sy in (-1, 1):
            vs, _ = C.prism(bm, C.round_poly([(-40, -55), (40, -55), (40, 55), (-40, 55)], 9.0, 3),
                            x0 / S, x1 / S, 0)
            C.xf(bm, vs, C.T(0, sy * y / S, z / S) @ C.Ry(math.pi / 2))
            # urechile de prindere spre subcadre, la capete
            for xe in (x0 / S + 30.0, x1 / S - 30.0):
                C.box(bm, (xe, sy * (y / S - 60.0), z / S), (60.0, 60.0, 70.0), 0, 6.0)
        return C.finish(bm, "Lonjeroane_X290", [M["alu_periat_x"]], angle=40, bevel=2.0, bseg=2)
    return C.cached("lonjeroane_x290", mk)


def build_cables(M, prop, pack, s, dcdc, MF, ML, MR, bdu):
    """Cablurile HV portocalii: BDU -> DC-DC -> cele 3 invertoare.  Traseele (lume, m) ocolesc
    subcadrele: spre spate, de-a lungul lonjeronului drept (sub podea), apoi pe sub traversa din spatele
    pachetului, spre conectorii invertoarelor (latura dinspre centrul mașinii)."""
    cab = []
    bb = [bdu.matrix_world @ Vector(c) for c in bdu.bound_box]
    bx = max(v.x for v in bb)
    by = sum(v.y for v in bb) / 8
    bz = sum(v.z for v in bb) / 8
    dc = [dcdc.matrix_world @ Vector(c) for o in [dcdc] + list(dcdc.children_recursive) if o.type == "MESH"
          for c in [o.matrix_world @ Vector(cc) for cc in o.bound_box]] if False else None
    # punctele DC-DC: colțurile cutiei (lume)
    pts = []
    for o in [dcdc] + list(dcdc.children_recursive):
        if o.type == "MESH":
            pts += [o.matrix_world @ Vector(c) for c in o.bound_box]
    dx0, dx1 = min(p.x for p in pts), max(p.x for p in pts)
    dy0, dy1 = min(p.y for p in pts), max(p.y for p in pts)
    dz1 = max(p.z for p in pts)
    dmid = Vector(((dx0 + dx1) / 2, (dy0 + dy1) / 2, dz1))
    # 1) BDU -> DC-DC (2 conductoare, + / -)
    for k, off in enumerate((-0.05, 0.05)):
        a = Vector((bx + 0.005, by + off, bz))
        b = Vector((dx0 + 0.02, dmid.y + off * 2, dz1 - 0.02))
        cab.append((f"BDU_DCDC_{k}", [a, a + Vector((0.08, 0, 0.01)), Vector((a.x + 0.16, a.y, a.z + 0.10)),
                                      Vector((b.x - 0.10, b.y, b.z - 0.04)), b]))
    # 2) DC-DC -> invertoare (conectorul invertorului: cadrul unității (-0.15, ±0.024, 0.247))
    def conn(Mw, yy):
        return Mw @ Vector((-0.150, yy, 0.247)), Mw @ Vector((-0.215, yy, 0.290))
    for k, yy in enumerate((-0.024, 0.024)):
        e, e2 = conn(MF, yy)
        s0 = Vector((dx1 - 0.02, dmid.y + yy * 2, dz1 - 0.02))
        cab.append((f"DCDC_F_{k}", [s0, s0 + Vector((0.08, 0, 0.06)), (s0 + e2) / 2 + Vector((0, 0, 0.12)), e2, e]))
    for side, Mw in (("SL", ML), ("SR", MR)):
        for k, yy in enumerate((-0.024, 0.024)):
            e, e2 = conn(Mw, yy)
            s0 = Vector((dx0 + 0.02, dmid.y - 0.06 + 0.04 * k + (0.012 if side == "SR" else 0.0), dz1 - 0.02))
            yr = -0.80 - 0.03 * k - (0.06 if side == "SR" else 0.0)
            ctrl = [s0, Vector((s0.x - 0.10, s0.y, s0.z + 0.04)), Vector((0.80, yr * 0.6, 0.30)),
                    Vector((0.55, yr, 0.17)), Vector((-0.40, yr, 0.17)), Vector((-0.97, yr, 0.17)),
                    Vector((-1.04, e2.y * 0.6 + yr * 0.4, 0.20)), e2 + Vector((0.10, 0, -0.04)), e2, e]
            cab.append((f"DCDC_{side}_{k}", ctrl))
    out = []
    for nm, ctrl in cab:
        path = C.smooth_path([tuple(p / S) for p in ctrl], 12)
        out.append(C.part(f"PROP_Cablu_HV_{nm}", C.mesh_hv_cable(M, f"scena_cablu_{nm}", path, 11.0), prop))
    return out


def build_drivetrain(meas):
    M = C.build_materials(True)
    prop_coll = C.new_collection("PROPULSIE")
    prop = C.empty("PROPULSIE_ROOT", None, size=0.5)
    bvh, ntri = car_bvh()
    log(f"BVH mașină: {ntri} poligoane")
    units, shafts, (MF, ML, MR) = place_units(meas, M, prop, bvh)
    pack, cap, lid, s = place_pack(meas, M, prop, bvh)
    blockers = [proxy_bvh(hull_proxy(u), u.matrix_world, JOC) for u in units.values()]
    dcdc = place_dcdc(M, prop, bvh, blockers)
    # lonjeroanele: lângă pachet (urechile lui se prind pe ele), sub podea, între subcadre
    pb = [pack.matrix_world @ Vector(c) for o in pack.children_recursive if o.type == "MESH" for c in
          [o.matrix_world @ Vector(cc) for cc in o.bound_box]] if False else None
    hw = 0.897 * s
    px0 = pack.matrix_world.translation.x - 1.170 * s
    px1 = pack.matrix_world.translation.x + 1.198 * s
    zr = pack.matrix_world.translation.z + 0.06 * s
    rails = C.part("PROP_Lonjeroane", mesh_rails(M, px0 + 0.02, px1 - 0.02, hw + 0.045, zr), prop)
    bdu = bpy.data.objects["PROP_Pachet_BDU_cutie"]
    cables = build_cables(M, prop, pack, s, dcdc, MF, ML, MR, bdu)
    n = C.install_drivers([o for o in prop_coll.objects])
    txt = bpy.data.texts.new("explodare.py")
    txt.write(C.EXPLODE_TEXT)
    log(f"grup de propulsie: {len(prop_coll.objects)} obiecte, {n} piese cu driver de explodare")
    return dict(M=M, coll=prop_coll, root=prop, units=units, shafts=shafts, pack=pack, cap=cap, lid=lid,
                s=s, dcdc=dcdc, rails=rails, cables=cables)


def verify_intersections(D):
    """Verificarea finală cu plasele REALE (nu cu învelitorile): fiecare obiect al grupului de propulsie
    contra fiecărui obiect al mașinii.  Celulele instanțiate (5 890) sunt reprezentate de cutia modulului."""
    bvh, _ = car_bvh()
    bpy.context.view_layer.update()
    report = {}
    groups = {"unitatea față": [D["units"]["Unitate_fata"]], "unitatea spate st": [D["units"]["Unitate_spate_st"]],
              "unitatea spate dr": [D["units"]["Unitate_spate_dr"]], "DC-DC": [D["dcdc"]],
              "planetare": D["shafts"], "cabluri HV": D["cables"], "lonjeroane": [D["rails"]],
              "pachet": [D["pack"]]}
    for gname, roots in groups.items():
        total = 0
        for r in roots:
            for o in [r] + list(r.children_recursive):
                if o.type != "MESH":
                    continue
                if "Celule" in o.data.name or "celule" in o.data.name:
                    continue
                mw = o.matrix_world
                b = BVHTree.FromPolygons([mw @ v.co for v in o.data.vertices],
                                         [list(p.vertices) for p in o.data.polygons])
                total += hits(b, bvh)
        report[gname] = total
    log("verificare intersecții (plase reale, triunghi cu triunghi): " +
        ", ".join(f"{k} {v}" for k, v in report.items()))
    return report


# =============================================================================
# 4. Studio, lumini, cameră
# =============================================================================
def light(coll, name, loc, target, size, size_y, E, color=(1, 1, 1), spread=180.0, receivers=None, glossy=True):
    o = C.area(coll, name, loc, target, size, size_y, E=E, color=color, spread=spread, glossy=glossy)
    if receivers is not None:
        o.light_linking.receiver_collection = receivers
    return o


def build_studio(D):
    st = bpy.data.collections.new("STUDIO_scena")
    bpy.context.scene.collection.children.link(st)
    C.CUR_COLL = st
    SM = C.studio_mats()
    floor = C.cyclorama(st, "Podea_albastra", SM["albastru"], 60.0, 24.0, 20.0, 6.0, 14.0)
    floor.location.y = 0.0
    # colecții de receptori pentru light linking
    rx_car = bpy.data.collections["MASINA"]
    rx_prop = D["coll"]
    rx_mech = bpy.data.collections.new("RX_mecanic")          # roți + suspensie + propulsie
    for o in bpy.data.collections["MASINA"].objects:
        if o.type == "MESH" and is_mech(o):
            rx_mech.objects.link(o)
    rx_mech.children.link(rx_prop)
    T = Vector((0.0, 0.0, 0.55))
    L = {}
    # --- setul „vopsea”: lumini de studio pe mașină (benzi de reflexie, cheie de sus, contururi)
    L["vopsea"] = [
        light(st, "V_cheie_sus", (0.0, 0.0, 4.2), (0, 0, 0.6), 5.0, 2.2, 3.2, (1.0, 0.98, 0.95), 60, rx_car),
        light(st, "V_banda_st", (0.0, 1.05, 3.3), (0, 1.0, 0.0), 6.0, 0.14, 9.0, (1, 1, 1), 70, rx_car),
        light(st, "V_banda_dr", (0.0, -1.05, 3.3), (0, -1.0, 0.0), 6.0, 0.14, 9.0, (1, 1, 1), 70, rx_car),
        light(st, "V_flanc", (1.0, -5.6, 1.1), (0.4, 0, 0.6), 6.0, 1.4, 1.1, (1.0, 0.98, 0.95), 70, rx_car),
        light(st, "V_contur_spate", (-4.6, -2.6, 1.6), (-0.5, 0, 0.7), 0.3, 2.6, 2.2, (0.85, 0.92, 1.0), 50, rx_car),
        light(st, "V_contur_st", (-1.0, 4.6, 1.4), (0, 0, 0.6), 6.0, 0.3, 1.6, (0.85, 0.92, 1.0), 50, rx_car),
        light(st, "V_kick_fata", (5.6, 0.6, 0.5), (1.8, 0, 0.4), 2.0, 0.5, 0.6, (1, 1, 1), 60, rx_car),
        # bazinul de lumină pe podea, sub mașină (doar podeaua)
        light(st, "V_podea", (0.6, -1.2, 5.5), (0.6, -0.6, 0.0), 4.0, 3.0, 0.20, (0.85, 0.9, 1.0), 90),
    ]
    # --- setul „xray”: lumini legate (light linking) DOAR de roți / suspensie / propulsie: învelișul
    #     transparent nu le vede (fără pete albe), piesele mecanice capătă formă și reflexii
    L["xray"] = [
        light(st, "X_cheie", (-1.0, -2.2, 4.6), T, 4.0, 2.4, 2.4, (0.95, 0.97, 1.0), 80, rx_mech),
        light(st, "X_contur_spate", (-4.8, 2.8, 2.2), T, 6.0, 0.5, 3.0, (0.70, 0.85, 1.0), 50, rx_mech),
        light(st, "X_lateral", (5.2, 1.6, 1.4), T, 0.6, 4.0, 1.8, (1.0, 0.96, 0.92), 60, rx_mech),
        light(st, "X_umplere", (3.6, -4.8, 1.6), T, 4.0, 2.0, 0.45, (1, 1, 1), 120, rx_mech),
    ]
    # --- setul „schelet / explodat”: platforma în studio (ca shot_platforma din componente.py)
    L["schelet"] = [
        light(st, "S_cheie", (-1.5, -2.5, 5.4), T, 5.0, 3.0, 1.0, (0.92, 0.96, 1.0), 90),
        light(st, "S_contur", (-4.8, 3.0, 2.4), T, 6.0, 0.6, 2.4, (0.85, 0.92, 1.0), 50, None, False),
        light(st, "S_lateral", (5.2, 2.0, 1.6), T, 0.6, 4.0, 1.5, (1.0, 0.97, 0.92), 60),
        light(st, "S_umplere", (4.2, -4.6, 1.6), T, 4.0, 2.0, 0.4, (1, 1, 1), 120),
    ]
    L["explodat"] = L["schelet"]
    # lumea: camera vede fundalul albastru-închis; reflexiile văd softbox-uri moi
    W = {}
    W["vopsea"] = C.world_studio("W_scena_vopsea", (0.006, 0.009, 0.014), (0.0, 0.0, 0.0), (0.02, 0.026, 0.036),
                                 [(-120.0, 55.0, 80.0, 30.0, 1.6), (90.0, 30.0, 140.0, 10.0, 1.2),
                                  (180.0, 18.0, 30.0, 30.0, 0.6), (0.0, 18.0, 30.0, 30.0, 0.6)], 1.0,
                                 cam_top=(0.016, 0.022, 0.032))
    W["xray"] = C.world_studio("W_scena_xray", (0.002, 0.004, 0.008), (0.0, 0.0, 0.0), (0.004, 0.006, 0.010),
                               [(-120.0, 60.0, 90.0, 30.0, 0.5), (90.0, 30.0, 140.0, 12.0, 0.5)], 1.0,
                               cam_top=(0.008, 0.014, 0.024))
    W["schelet"] = C.world_studio("W_scena_schelet", (0.02, 0.03, 0.045), (0.0, 0.0, 0.0), (0.03, 0.045, 0.07),
                                  [(-120.0, 60.0, 90.0, 30.0, 1.0), (90.0, 30.0, 140.0, 12.0, 1.2),
                                   (180.0, 20.0, 30.0, 30.0, 0.7), (0.0, 20.0, 30.0, 30.0, 0.7)], 1.0,
                                  cam_top=(0.04, 0.055, 0.08))
    W["explodat"] = W["schelet"]
    return dict(coll=st, L=L, W=W, floor=floor, SM=SM)


# Drumul camerei: o singură cameră care urcă și se rotește lent în jurul mașinii (3/4 față-dreapta),
# de la cadrul jos „de reclamă” (vopsea) la vederea de sus a platformei explodate.
#            cadru   poziție                 țintă                focală
CAM_PATH = [(1,   (5.70, -3.55, 0.92),  (0.25, 0.05, 0.56), 32.0),
            (100, (5.35, -4.35, 2.55),  (0.05, 0.00, 0.42), 32.0),
            (200, (4.75, -4.85, 3.35),  (-0.10, 0.00, 0.42), 32.0),
            (300, (4.45, -5.35, 4.20),  (-0.15, 0.00, 0.62), 30.0)]


def build_camera(st):
    cd = bpy.data.cameras.new("CAM_poveste")
    cd.sensor_width = 36.0
    cd.clip_start = 0.05
    cd.clip_end = 200.0
    cam = bpy.data.objects.new("CAM_poveste", cd)
    st.objects.link(cam)
    tgt = bpy.data.objects.new("TINTA_poveste", None)
    tgt.empty_display_size = 0.2
    st.objects.link(tgt)
    tc = cam.constraints.new("TRACK_TO")
    tc.target = tgt
    tc.track_axis = "TRACK_NEGATIVE_Z"
    tc.up_axis = "UP_Y"
    cd.dof.use_dof = True
    cd.dof.focus_object = tgt
    cd.dof.aperture_fstop = 8.0
    cd.dof.aperture_blades = 7
    for f, loc, t, lens in CAM_PATH:
        cam.location = loc
        cam.keyframe_insert("location", frame=f)
        tgt.location = t
        tgt.keyframe_insert("location", frame=f)
        cd.lens = lens
        cd.keyframe_insert("lens", frame=f)
    for ob in (cam, tgt, cd):
        ad = ob.animation_data
        if ad and ad.action:
            for fc in ad.action.fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = "BEZIER"
                    kp.handle_left_type = kp.handle_right_type = "AUTO_CLAMPED"
    sc = bpy.context.scene
    sc.camera = cam
    sc.frame_start, sc.frame_end = 1, 300
    sc.render.fps = 30
    for m, f in KEY_FRAMES.items():
        sc.timeline_markers.new(m, frame=f)
    return cam


# =============================================================================
# 5. Modurile
# =============================================================================
BODY_HIDE_IN_SKELETON = True


def set_explode(root, f):
    C.apply_explode(root, f)


def set_lift(o, dz):
    """Ridicarea unui ansamblu (pe lângă explodare): deplasare verticală în lume față de poziția montată."""
    a = Vector(o["asamblat"])
    if o.parent is not None:
        # asamblat e în spațiul părintelui (PROPULSIE_ROOT e în origine, scară 1)
        a = a + Vector((0, 0, dz))
    o.location = a


def set_mode(mode, D, ST, M, paints, xr):
    sc = bpy.context.scene
    car = [o for o in bpy.data.collections["MASINA"].objects if o.type == "MESH"]
    # aspectul mașinii (materiale) + vizibilitatea caroseriei
    MS["apply_look"]("xray" if mode == "xray" else "grafit", M, paints, xr)
    skel = mode in ("schelet", "explodat")
    for o in car:
        o.hide_render = skel and not is_mech(o)
    # explodare: totul montat, apoi pe mod
    for u in D["units"].values():
        set_explode(u, 0.0)
        set_explode(bpy.data.objects[u.name + "_motor"], 0.0)
        set_lift(u, 0.0)
    set_explode(D["pack"], 0.0)
    set_lift(D["pack"], 0.0)
    set_explode(D["cap"], 0.0)
    set_explode(D["dcdc"], 0.0)
    set_lift(D["dcdc"], 0.0)
    s = D["s"]
    lid = D["lid"]
    lid.hide_render = False
    lid.material_slots[0].material = D["M"]["capac_pachet"]
    for o in D["shafts"] + D["cables"]:
        o.hide_render = False
    D["rails"].hide_render = False
    if mode == "xray":
        # capacul pachetului devine sticlă cu muchie cyan: celulele luminoase se văd prin el
        lid.material_slots[0].material = xr["glass"]
    elif mode == "schelet":
        set_explode(D["cap"], 0.62)                       # capacul ridicat ~0.48 m (ca în 6.webp)
    elif mode == "explodat":
        fp = 0.62
        set_explode(D["pack"], fp)
        set_lift(D["pack"], 0.640 * fp * s)               # cuva rămâne pe loc, straturile urcă
        set_explode(D["cap"], 0.55)
        for nm, u in D["units"].items():
            set_explode(u, 0.42)
            set_explode(bpy.data.objects[u.name + "_motor"], 0.42)
            set_lift(u, 0.62)
        set_explode(D["dcdc"], 0.8)
        set_lift(D["dcdc"], 0.50)
        for o in D["shafts"] + D["cables"]:
            o.hide_render = True
    # lumini și lume
    active = set(id(o) for o in ST["L"][mode])
    for lst in ST["L"].values():
        for o in lst:
            o.hide_render = id(o) not in active
    sc.world = ST["W"][mode]
    # podeaua: în X-ray mai închisă (contrast pentru cyan)
    sc.cycles.transparent_max_bounces = 128 if mode == "xray" else 32
    bpy.context.view_layer.update()


COMP = {
    "vopsea": dict(bloom=0.10, threshold=1.4, size=7, fog=0.0, vignette=0.30),
    "xray": dict(bloom=0.22, threshold=1.0, size=7, fog=0.0, vignette=0.30),
    "schelet": dict(bloom=0.18, threshold=1.2, size=7, fog=0.0, vignette=0.30),
    "explodat": dict(bloom=0.18, threshold=1.2, size=7, fog=0.0, vignette=0.30),
}


def render_mode(mode, D, ST, M, paints, xr):
    sc = bpy.context.scene
    set_mode(mode, D, ST, M, paints, xr)
    sc.frame_set(KEY_FRAMES[mode])
    args = dict(gpu=ARGS.gpu, optix=ARGS.optix)
    C.setup_render(sc, args, ARGS.spp, tuple(ARGS.res))
    sc.cycles.transparent_max_bounces = 128 if mode == "xray" else 32
    sc.cycles.adaptive_threshold = 0.02
    sc.view_settings.look = "AgX - Medium High Contrast" if mode == "vopsea" else "AgX - Punchy"
    C.setup_compositor(sc, **COMP[mode])
    name = KEY_FILES[mode] + (("_" + ARGS.tag) if ARGS.tag else "")
    sc.render.filepath = os.path.join(PREV_DIR, name + ".png")
    t = time.time()
    bpy.ops.render.render(write_still=True)
    log(f"randat {name}.png ({sc.render.resolution_x}x{sc.render.resolution_y}, {ARGS.spp} spp) "
        f"în {time.time() - t:.0f}s")


# =============================================================================
# 6. Montajul de verificare (profil / sus / față / 3/4, ortografic, „lut”)
# =============================================================================
def render_verificare(D, meas):
    sc = bpy.context.scene
    saved = {o.name: o.hide_render for o in bpy.data.objects}
    for o in ST_GLOBAL["coll"].objects:
        o.hide_render = True
    # material „lut”: mașina gri semi-transparentă (ca să se vadă propulsia), propulsia portocalie
    clay = bpy.data.materials.new("MAT_verif_masina")
    clay.use_nodes = True
    nt = clay.node_tree
    nt.nodes.clear()
    b = nt.nodes.new("ShaderNodeBsdfDiffuse")
    b.inputs["Color"].default_value = (0.55, 0.56, 0.58, 1)
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mx = nt.nodes.new("ShaderNodeMixShader")
    mx.inputs[0].default_value = 0.35
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(b.outputs[0], mx.inputs[2])
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(mx.outputs[0], out.inputs["Surface"])
    org = bpy.data.materials.new("MAT_verif_prop")
    org.use_nodes = True
    org.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.9, 0.25, 0.02, 1)
    org.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (0.9, 0.25, 0.02, 1)
    org.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0.5
    keep = {}
    for o in bpy.data.objects:
        if o.type == "MESH" and o.material_slots:
            keep[o.name] = [s.material for s in o.material_slots]
            mat = org if o.users_collection and o.users_collection[0] == D["coll"] else clay
            for s in o.material_slots:
                s.material = mat
    w = bpy.data.worlds.new("W_verif")
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.85, 0.86, 0.88, 1)
    w0 = sc.world
    sc.world = w
    cd = bpy.data.cameras.new("CAM_verif")
    cd.type = "ORTHO"
    cam = bpy.data.objects.new("CAM_verif", cd)
    sc.collection.objects.link(cam)
    cam0 = sc.camera
    sc.camera = cam
    sc.render.resolution_x, sc.render.resolution_y = 800, 450
    sc.cycles.samples = 12
    sc.cycles.transparent_max_bounces = 32
    sc.use_nodes = False
    sc.view_settings.look = "None"
    c = Vector((0.5 * (meas["x_min"] + meas["x_max"]), 0, 0.6))
    views = [("profil", Vector((0, -1, 0)), 5.6), ("sus", Vector((0, 0, 1)), 5.6),
             ("fata", Vector((1, 0, 0)), 2.6), ("34", Vector((1, -1.1, 0.8)).normalized(), 5.8)]
    tiles = []
    for nm, d, ortho in views:
        cd.ortho_scale = ortho
        cam.location = c + d * 20
        cam.rotation_euler = (0, 0, 0) if nm == "sus" else (-d).to_track_quat("-Z", "Y").to_euler()
        fp = os.path.join(BUILD_DIR, f"_verif_{nm}.png")
        sc.render.filepath = fp
        bpy.ops.render.render(write_still=True)
        tiles.append(fp)
    import numpy as np
    arrs = []
    for fp in tiles:
        im = bpy.data.images.load(fp)
        arrs.append(np.array(im.pixels[:], dtype=np.float32).reshape(im.size[1], im.size[0], 4))
        bpy.data.images.remove(im)
        os.remove(fp)
    full = np.concatenate([np.concatenate([arrs[2], arrs[3]], axis=1), np.concatenate([arrs[0], arrs[1]], axis=1)],
                          axis=0)
    H, Wd = full.shape[:2]
    img = bpy.data.images.new("verificare", Wd, H)
    img.pixels = full.ravel().tolist()
    img.filepath_raw = os.path.join(PREV_DIR, "scena_verificare" + (("_" + ARGS.tag) if ARGS.tag else "") + ".png")
    img.file_format = "PNG"
    img.save()
    log("randat scena_verificare.png (profil | sus / față | 3/4)")
    # refacem starea
    for nm, mats in keep.items():
        for s, m in zip(bpy.data.objects[nm].material_slots, mats):
            s.material = m
    for nm, h in saved.items():
        if nm in bpy.data.objects:
            bpy.data.objects[nm].hide_render = h
    bpy.data.objects.remove(cam, do_unlink=True)
    sc.world = w0
    sc.camera = cam0
    sc.use_nodes = True


# =============================================================================
# main
# =============================================================================
ST_GLOBAL = {}


def main():
    os.makedirs(BUILD_DIR, exist_ok=True)
    os.makedirs(PREV_DIR, exist_ok=True)
    root, meas, M, paints, xr = build_car()
    MS["build_positions"](meas)
    bpy.context.view_layer.update()
    D = build_drivetrain(meas)
    rep = verify_intersections(D)
    ST = build_studio(D)
    ST_GLOBAL.update(ST)
    build_camera(ST["coll"])
    # setări de randare de bază (și pentru .blend)
    C.setup_render(bpy.context.scene, dict(gpu=ARGS.gpu, optix=ARGS.optix), ARGS.spp, tuple(ARGS.res))
    if ARGS.verificare:
        render_verificare(D, meas)
    for m in ARGS.mods:
        render_mode(m, D, ST, M, paints, xr)
    set_mode("vopsea", D, ST, M, paints, xr)
    bpy.context.scene.frame_set(1)
    if not ARGS.no_save:
        bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH, compress=True)
        log(f"salvat {BLEND_PATH}")
    if any(rep.values()):
        log("ATENȚIE: au rămas intersecții: %s" % rep)
    log("gata")


main()
