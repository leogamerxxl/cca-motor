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
  2. auditează mașina: nicio piesă FBX de motor termic / cutie / cardan / diferențial / evacuare / rezervor și
     nicio față cu un material „engine / exhaust / fuel / tank …” (excepție: martorul „check engine” de bord);
  3. ÎNLOCUIEȘTE piesele configurației termice care ocupă volumul grupului electric (nu le mută): planetarele
     vechi (spre diferențiale), subcadrul spate + bara stabilizatoare spate (construite în jurul diferențialului
     unic), subcadrul față (leagănul V8) + bara stabilizatoare față.  Verificat pe grilă: nicio poziție a
     unităților nu le evită.  În locul lor: leagăne tubulare noi (place_cradle; spate cu bară stabilizatoare
     refăcută prin spatele unităților; față doar longitudinale — bara față NU e modelată) și planetare noi.
     Caseta de direcție, bieletele, brațele, amortizoarele, arcurile, fuzetele și scutul rămân neatinse;
  4. așază unitățile la scară reală (1:1), pornind de la POS_*, prin căutare pe grilă (dx, dy, dz + rotația
     invertorului în jurul axei motorului): învelitorile convexe (motor / reductor / invertor, + 8 mm joc) și
     planetarele (arbore Ø30 + burdufuri Ø95) nu ating niciun triunghi al mașinii; garda la sol >= 100 mm;
     unghiul planetarelor <= 20°.  Spate: cele două unități nu încap sub podeaua X290 (care urcă peste puntea
     spate): se decupează un TUNEL în tablă (doar fețele atinse, doar în zona x ∈ [-1.98, -0.92] m; numărul
     fețelor e în jurnal) — ca la orice conversie EV;
  5. pachetul: 2 368 × 1 794 × 157 mm (cu urechi și BDU) NU încape la 1:1 între punțile X290 (e dimensionat
     pentru ampatamentul de 3 040 mm din design/grup-propulsie).  Îl scalăm UNIFORM la cea mai mare scară care
     încape sub podea (căutare automată, pas 0.01; rezultat curent 0.79; în jurnal și în PROP_Pachet["scara"]),
     lăsând 7 cm în fața BDU-ului pentru cablurile spre DC-DC.  Restul componentelor sunt la scară reală;
  6. DC-DC-ul în fostul compartiment al V8-ului (căutare liberă), lonjeroanele platformei lângă pachet, în
     interiorul pragurilor; cablurile HV portocalii (Ø22) rutate A* pe o grilă de voxeli de 2 cm (distanța liberă
     >= 34 mm), doar prin compartimentul față, pe sub podea, prin tunelul fostei transmisii și tunelul spate —
     niciodată prin habitaclu, portbagaj sau roți;
  7. verifică la final, cu plasele REALE (BVH, triunghi cu triunghi), fiecare piesă nouă contra fiecărui obiect al
     mașinii (rezultat curent: 0 peste tot), și randează opțional montajul ortografic profil / sus / față / 3/4;
  8. un singur studio (podea albastru-negru „infinită”, marcaje de parcare, lămpi liniare ca în 3.webp), o
     cameră animată pe un drum continuu (cadrele 1 / 100 / 200 / 300 = cele 4 cadre-cheie, din ce în ce mai sus,
     3/4 față-dreapta) și 4 moduri:
        vopsea    mașina vopsită (grafit), studioul-tunel din masina.py; cuva pachetului și lonjeroanele au
                  stratul negru anti-pietriș (altfel aluminiul brut s-ar vedea sub praguri);
        xray      înveliș de sticlă cu muchii cyan (Fresnel), grupul de propulsie luminat separat (light linking:
                  învelișul nu vede luminile -> fără pete albe), capacul pachetului scos, celulele luminează
                  cyan, interiorul estompat;
        schelet   caroseria scoasă: platforma (lonjeroane, leagăne), roți, suspensie, grup de propulsie, capacul
                  pachetului ridicat (ca în 6.webp);
        explodat  pachetul explodat pe straturi (cuva rămâne pe loc, capacul sus, ca în 7.png), unitățile ridicate
                  și explodate de-a lungul axei (față spre înainte, spate spre înapoi), DC-DC-ul explodat.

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
# Piese ale configurației termice care se înlocuiesc (nu se mută): planetarele mergeau la diferențiale;
# subcadrul spate și bara stabilizatoare spate sunt construite în jurul diferențialului unic și ocupă exact
# volumul celor două unități YM720; subcadrul față (leagănul V8-ului) și bara stabilizatoare față ocupă
# volumul unității față și traseul planetarelor ei (verificat pe grilă: nicio poziție nu le evită).
# Le înlocuim cu leagăne tubulare noi + bare stabilizatoare refăcute în jurul unităților (place_cradle).
# Caseta de direcție, bieletele, brațele, amortizoarele, arcurile, fuzetele și scutul rămân neatinse.
INLOCUITE = ("planetare_fata", "planetare_spate", "subcadru_spate", "bara_stabilizatoare_spate",
             "subcadru_fata", "bara_stabilizatoare_fata")
# Podeaua (tabla) și cochilia podelei habitaclului se pot decupa local, doar în zona tunelului spate.
CARVE = ("podea", "consola_habitaclu")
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
    for nm in INLOCUITE:
        o = bpy.data.objects.get(nm)
        if o:
            bpy.data.objects.remove(o, do_unlink=True)
    log("înlocuite (configurația termică): %s" % ", ".join(INLOCUITE))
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
JOC = 0.008          # jocul minim cerut între piesele noi și mașină (8 mm)
GARDA_SOL = 0.100    # garda la sol minimă a pieselor noi (m)
UNGHI_MAX = 20.0     # unghiul maxim al planetarelor (cuplaje homocinetice), grade
# zona tunelului spate (x, m): doar aici podeaua / cochilia podelei habitaclului se pot decupa
TUNEL_X = (-1.98, -0.92)


def car_bvh(names=None, exclude=()):
    """Un BVH (coordonate lume) cu triunghiurile obiectelor mașinii (toate, sau doar `names`)."""
    verts, polys = [], []
    for o in bpy.data.collections["MASINA"].objects:
        if o.type != "MESH" or o.name in exclude or (names is not None and o.name not in names):
            continue
        mw = o.matrix_world
        base = len(verts)
        verts.extend(mw @ v.co for v in o.data.vertices)
        polys.extend([base + i for i in p.vertices] for p in o.data.polygons)
    return BVHTree.FromPolygons(verts, polys), len(polys)


def convex_hull(pts):
    """Învelitoarea convexă a unui nor de puncte: (V, F, plane) — planele (n, d) cu normala spre exterior."""
    bm = bmesh.new()
    for p in pts:
        bm.verts.new(p)
    res = bmesh.ops.convex_hull(bm, input=bm.verts[:], use_existing_faces=False)
    drop = [g for g in set(res["geom_interior"]) | set(res["geom_unused"]) if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.delete(bm, geom=drop, context="VERTS")
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.normal_update()
    c = sum((v.co for v in bm.verts), Vector()) / max(1, len(bm.verts))
    flip = -1.0 if bm.faces and bm.faces[0].normal.dot(c - bm.faces[0].verts[0].co) > 0 else 1.0
    idx = {v: i for i, v in enumerate(bm.verts)}
    V = [v.co.copy() for v in bm.verts]
    F = [[idx[v] for v in f.verts] for f in bm.faces]
    P = [(f.normal * flip, (f.normal * flip).dot(f.verts[0].co)) for f in bm.faces]
    bm.free()
    return dict(V=V, F=F, P=P)


def hull_of(objs, inv, cap=20000):
    """Învelitoarea convexă a tuturor vârfurilor plaselor din objs, în cadrul dat de inv."""
    pts = []
    for o in objs:
        if o.type != "MESH" or not len(o.data.vertices):
            continue
        mw = inv @ o.matrix_world
        vs = o.data.vertices
        k = max(1, math.ceil(len(vs) / cap))
        pts.extend(mw @ vs[i].co for i in range(0, len(vs), k))
    return convex_hull(pts)


def unit_hulls(u):
    """Trei învelitori convexe pe unitate (motor, reductor, invertor), în cadrul unității."""
    inv = u.matrix_world.inverted()
    out = []
    for suf in ("_motor", "_Reductor", "_Invertor"):
        sub = bpy.data.objects[u.name + suf]
        out.append(hull_of([sub] + list(sub.children_recursive), inv))
    return out


def merged(hulls):
    V, F = [], []
    for h in hulls:
        b = len(V)
        V.extend(h["V"])
        F.extend([b + i for i in f] for f in h["F"])
    return V, F


def box_proxy(lo, hi):
    x0, y0, z0 = lo
    x1, y1, z1 = hi
    V = [Vector(p) for p in ((x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0),
                             (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1))]
    F = [(0, 2, 1), (0, 3, 2), (4, 5, 6), (4, 6, 7), (0, 1, 5), (0, 5, 4), (1, 2, 6), (1, 6, 5),
         (2, 3, 7), (2, 7, 6), (3, 0, 4), (3, 4, 7)]
    return V, F


def proxy_bvh(proxy, Mw, eps=JOC):
    V, F = proxy
    return BVHTree.FromPolygons([Mw @ v for v in V], F, epsilon=eps)


def hits(a, b):
    return len(a.overlap(b))


def min_z(proxy, Mw):
    return min((Mw @ v).z for v in proxy[0])


def seg_proxy(a, b, r):
    """Prismă hexagonală în jurul segmentului ab (raza r): învelitoarea unei planetare / a unui burduf."""
    d = (b - a).normalized()
    u = d.orthogonal().normalized()
    v = d.cross(u)
    V = []
    for p in (a, b):
        for k in range(6):
            t = math.tau * k / 6
            V.append(p + r * (math.cos(t) * u + math.sin(t) * v))
    F = [(0, 2, 1), (0, 3, 2), (0, 4, 3), (0, 5, 4), (6, 7, 8), (6, 8, 9), (6, 9, 10), (6, 10, 11)]
    for k in range(6):
        k2 = (k + 1) % 6
        F += [(k, k2, 6 + k2), (k, 6 + k2, 6 + k)]
    return V, F


def mesh_bvh(o):
    mw = o.matrix_world
    return BVHTree.FromPolygons([mw @ v.co for v in o.data.vertices], [list(p.vertices) for p in o.data.polygons])


# =============================================================================
# 3. Grupul de propulsie
# =============================================================================
OUT = 0.196     # fața flanșei de ieșire a reductorului (cadrul unității, m)
BACK = -0.075   # capătul opus al arborelui motorului (unitatea față: a doua planetară)


def unit_matrix(pos, rz, theta):
    """Cadrul unității (x = axa / ieșirea reductorului, z în sus) -> lume: rotit cu rz în jurul lui Z
    (ieșirea spre roată) și cu theta în jurul axei proprii (înclină invertorul față / spate)."""
    return Matrix.Translation(pos) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(theta, 4, "X")


SHAFT_R = 0.047                              # raza burdufurilor planetarelor (m)
SHAFT_STOPS = (0.115, 0.14, 0.165, 0.19)     # capătul vizibil al planetarei: la cât înainte de flanșa butucului
                                             # (fuzeta are alezaj; burduful exterior se oprește la fața ei)


def shaft_end(a, hub, stop):
    d = hub - a
    return a + d * max(0.0, (d.length - stop) / d.length)


def shaft_proxies(a, hub, stop):
    """Planetara ca în componente.mesh_halfshaft: arbore Ø30 mm + burdufuri Ø~95 mm pe 100 mm la capete."""
    b = shaft_end(a, hub, stop)
    d = (b - a).normalized()
    return [seg_proxy(a, b, 0.017), seg_proxy(a, a + d * 0.10, SHAFT_R), seg_proxy(b - d * 0.10, b, SHAFT_R)]


def shaft_fit(a, hub, bvh):
    """Cel mai lung capăt (cel mai mic `stop`) la care planetara nu atinge nimic; None dacă niciunul."""
    I4 = Matrix.Identity(4)
    for stop in SHAFT_STOPS:
        if all(hits(proxy_bvh(s_, I4), bvh) == 0 for s_ in shaft_proxies(a, hub, stop)):
            return stop
    return None


def shaft_angle(a, hub):
    return math.degrees(math.atan2(math.hypot(hub.x - a.x, hub.z - a.z), abs(hub.y - a.y)))


def place_units(meas, M, prop):
    """Cele 3 unități, căutate pe grilă pornind de la POS_*:
      * față: prima variantă (în ordinea deplasării) fără nicio atingere, cu planetarele libere;
      * spate: varianta de cost minim fără atingeri cu suspensia, roțile, scaunele, caroseria; podeaua și
        cochilia podelei habitaclului se pot decupa DOAR în zona tunelului (costul crește cu fețele atinse)."""
    pf = bpy.data.objects["POS_motor_fata"].location.copy()
    pst = bpy.data.objects["POS_motor_spate_st"].location.copy()
    hubF = Vector((meas["x_ax_fata"], meas["ecartament_fata"] / 2 - 0.035, meas["z_ax"]))
    hubFd = Vector((meas["x_ax_fata"], -meas["ecartament_fata"] / 2 + 0.035, meas["z_ax"]))
    hubR = Vector((meas["x_ax_spate"], meas["ecartament_spate"] / 2 - 0.035, meas["z_ax"]))
    hubRd = Vector((meas["x_ax_spate"], -meas["ecartament_spate"] / 2 + 0.035, meas["z_ax"]))
    units = {}
    for nm in ("Unitate_fata", "Unitate_spate_st", "Unitate_spate_dr"):
        units[nm] = C.build_rear_unit(prop, f"PROP_{nm}", M, cable_ends=False)
    bpy.context.view_layer.update()
    hulls = unit_hulls(units["Unitate_fata"])            # aceeași geometrie pentru toate trei
    proxy = merged(hulls)
    log(f"învelitori convexe unitate (motor / reductor / invertor): {len(proxy[1])} triunghiuri")
    bvh_all, n = car_bvh()
    bvh_hard, _ = car_bvh(exclude=CARVE)
    bvh_soft, _ = car_bvh(names=CARVE)
    log(f"BVH mașină: {n} poligoane")

    # --- unitatea față: arborele pe Y, ieșirea spre stânga (+Y), centrul la y = -0.10 (ca în componente.py)
    y0F = -0.10
    cands = []
    for dx in [i * 0.02 for i in range(-14, 9)]:
        for dz in [i * 0.02 for i in range(-4, 12)]:
            for th in (0, 20, -20, 40, -40, 60, -60, 90, -90):
                cands.append((math.hypot(dx, 1.3 * dz) + 0.0006 * abs(th), dx, dz, th))
    cands.sort()
    front = None
    for _, dx, dz, th in cands:
        Mw = unit_matrix(Vector((pf.x + dx, y0F, pf.z + dz)), math.pi / 2, math.radians(th))
        aL, aR = Mw @ Vector((OUT, 0, 0)), Mw @ Vector((BACK, 0, 0))
        if shaft_angle(aL, hubF) > UNGHI_MAX or shaft_angle(aR, hubFd) > UNGHI_MAX or min_z(proxy, Mw) < GARDA_SOL:
            continue
        if hits(proxy_bvh(proxy, Mw), bvh_all):
            continue
        sL, sR = shaft_fit(aL, hubF, bvh_all), shaft_fit(aR, hubFd, bvh_all)
        if sL is None or sR is None:
            continue
        front = (Mw, sL, sR)
        log(f"unitatea față: dx = {dx * 1000:+.0f} mm, dz = {dz * 1000:+.0f} mm față de POS_motor_fata, "
            f"invertor înclinat {th:+d}°")
        break
    if front is None:
        raise SystemExit("unitatea față: nicio poziție fără coliziuni în grila de căutare")
    MF, sFL, sFR = front

    # --- unitățile spate: perechea simetrică (dreapta = oglinda stângii: rz = -90°, theta opus)
    def rear_mats(dy, dx, dz, th):
        yc = pst.y + dy
        ML = unit_matrix(Vector((pst.x + dx, yc, pst.z + dz)), math.pi / 2, math.radians(th))
        MR = unit_matrix(Vector((pst.x + dx, -yc, pst.z + dz)), -math.pi / 2, math.radians(-th))
        return ML, MR
    best = None
    ntest = 0
    for dy in (0.0, -0.02, -0.04):      # între invertoare rămân >= 10 cm (conectorii HV sunt față în față)
        for dx in [i * 0.03 for i in range(-5, 6)]:
            for dz in [i * 0.03 for i in range(0, 8)]:
                for th in (0, 30, -30, 60, -60, 90, -90):
                    ML, MR = rear_mats(dy, dx, dz, th)
                    aL, aR = ML @ Vector((OUT, 0, 0)), MR @ Vector((OUT, 0, 0))
                    if shaft_angle(aL, hubR) > UNGHI_MAX or min_z(proxy, ML) < GARDA_SOL:
                        continue
                    ntest += 1
                    bl, br = proxy_bvh(proxy, ML), proxy_bvh(proxy, MR)
                    if hits(bl, bvh_hard) or hits(br, bvh_hard) or hits(bl, br):
                        continue
                    sL, sR = shaft_fit(aL, hubR, bvh_hard), shaft_fit(aR, hubRd, bvh_hard)
                    if sL is None or sR is None:
                        continue
                    soft = hits(bl, bvh_soft) + hits(br, bvh_soft)
                    cost = soft / 1000.0 + math.hypot(dx, 1.3 * dz) + 0.5 * abs(dy) + 0.0002 * abs(th)
                    if best is None or cost < best[0]:
                        best = (cost, soft, dy, dx, dz, th, sL, sR)
    if best is None:
        raise SystemExit("unitățile spate: nicio poziție fără coliziuni cu suspensia / scaunele")
    _, soft, dy, dx, dz, th, sRL, sRR = best
    ML, MR = rear_mats(dy, dx, dz, th)
    log(f"unitățile spate: dx = {dx * 1000:+.0f} mm, dy = {dy * 1000:+.0f} mm (spre centru), dz = {dz * 1000:+.0f} mm "
        f"față de POS_motor_spate_*, invertor înclinat {th:+d}°  ({ntest} variante valide geometric; "
        f"{soft} perechi de triunghiuri cu podeaua -> tunel)")
    for nm, Mw in (("Unitate_fata", MF), ("Unitate_spate_st", ML), ("Unitate_spate_dr", MR)):
        u = units[nm]
        u.rotation_mode = "QUATERNION"
        u.location = Mw.translation
        u.rotation_quaternion = Mw.to_quaternion()
        u["asamblat"] = list(u.location)          # pentru ridicarea din modul „explodat”
    bpy.context.view_layer.update()
    # planetarele noi: de la flanșa de ieșire (și de la capătul opus al motorului față) la fuzete
    hs = [("F_st", MF @ Vector((OUT, 0, 0)), hubF, sFL), ("F_dr", MF @ Vector((BACK, 0, 0)), hubFd, sFR),
          ("S_st", ML @ Vector((OUT, 0, 0)), hubR, sRL), ("S_dr", MR @ Vector((OUT, 0, 0)), hubRd, sRR)]
    shafts = []
    for nm, a, hub, stop in hs:
        b = shaft_end(a, hub, stop)
        ang = shaft_angle(a, b)
        o = C.part(f"PROP_Planetara_{nm}", C.mesh_halfshaft(M, f"scena_planetara_{nm}", tuple(a / S), tuple(b / S)),
                   prop)
        o["unghi_grd"] = round(ang, 1)
        shafts.append(o)
        log(f"  planetara {nm}: {(b - a).length * 1000:.0f} mm, unghi {ang:.1f}°, capăt la {stop * 1000:.0f} mm "
            f"de flanșa butucului")
    return units, shafts, (MF, ML, MR), hulls


def carve_tunnel(units, hulls, extra=()):
    """Tunelul spate: șterge fețele podelei / cochiliei podelei habitaclului care ating învelitorile
    unităților spate (+ JOC) sau piesele din `extra` (lonjeroane, leagăn, cabluri), doar în zona TUNEL_X."""
    import numpy as np
    cutters = []
    for u in units:
        Mw = u.matrix_world
        cutters.append((proxy_bvh(merged(hulls), Mw, JOC), Mw, True))
    for o in extra:
        cutters.append((BVHTree.FromPolygons([o.matrix_world @ v.co for v in o.data.vertices],
                                             [list(p.vertices) for p in o.data.polygons], epsilon=JOC), None, False))
    total = 0
    for nm in CARVE:
        o = bpy.data.objects[nm]
        mw = o.matrix_world
        bvo = mesh_bvh(o)
        kill = set()
        for b, Mw, convex in cutters:
            for i, j in b.overlap(bvo):
                kill.add(j)
        # fețele cuprinse complet în învelitori (fără să le atingă marginile)
        co = np.array([tuple(mw @ v.co) for v in o.data.vertices], dtype=np.float64)
        inside = np.zeros(len(co), dtype=bool)
        for u in units:
            Mi = np.array(u.matrix_world.inverted())
            loc = co @ Mi[:3, :3].T + Mi[:3, 3]
            for h in hulls:
                N = np.array([tuple(n) for n, d in h["P"]])
                D = np.array([d for n, d in h["P"]])
                inside |= np.all(loc @ N.T - D <= JOC, axis=1)
        for p in o.data.polygons:
            if any(inside[i] for i in p.vertices):
                kill.add(p.index)
        # doar în zona tunelului
        kill = {k for k in kill if TUNEL_X[0] <= (mw @ o.data.polygons[k].center).x <= TUNEL_X[1]}
        if kill:
            bm = bmesh.new()
            bm.from_mesh(o.data)
            bm.faces.ensure_lookup_table()
            bmesh.ops.delete(bm, geom=[bm.faces[k] for k in sorted(kill)], context="FACES_ONLY")
            bm.to_mesh(o.data)
            bm.free()
            o.data.update()
        total += len(kill)
        log(f"  tunel: {len(kill)} fețe decupate din {nm}")
    return total


X_PACHET_MAX = 0.90   # fața din față a pachetului (BDU): lasă ~7 cm până la scut pentru cablurile BDU -> DC-DC


def place_pack(meas, M, prop, bvh_all, avoid=()):
    """Pachetul sub podea: cea mai mare scară uniformă (pas 0.01) și poziția pe x la care cutia lui
    (cu urechi, BDU și barele HV) nu atinge mașina; fața de sus la 6 mm sub podea."""
    root = C.build_pack(prop, "PROP_Pachet", M, glow=True, light_modules=True, lid=False)
    bpy.context.view_layer.update()
    lo, hi = Vector((-1.170, -0.897, 0.0)), Vector((1.198, 0.897, 0.157))     # măsurat pe ansamblu
    z_top = meas["z_podea_jos"] - 0.006
    x_pref = bpy.data.objects["POS_pachet"].location.x
    best = None
    for k in range(100, 50, -1):
        s = k / 100.0
        for dxi in range(0, 41):
            for sg in ((1,) if dxi == 0 else (1, -1)):
                xc = x_pref + sg * dxi * 0.01
                Mw = Matrix.Translation((xc, 0.0, z_top - hi.z * s)) @ Matrix.Scale(s, 4)
                bx_ = proxy_bvh(box_proxy(lo, hi), Mw)
                if (z_top - hi.z * s >= GARDA_SOL and xc + hi.x * s <= X_PACHET_MAX and hits(bx_, bvh_all) == 0
                        and all(hits(bx_, q) == 0 for q in avoid)):
                    best = (s, xc, Mw)
                    break
            if best:
                break
        if best:
            break
    if best is None:
        raise SystemExit("pachetul nu încape sub podea nici la scara 0.51")
    s, xc, Mw = best
    root.location = Mw.translation
    root.scale = (s, s, s)
    root["asamblat"] = list(root.location)
    root["scara"] = s
    root["nota"] = ("pachetul 2340 x 1712 mm (design/pachet-baterie) e dimensionat pentru ampatamentul de 3040 mm; "
                    "în X290 (ampatament 2921 mm în model) e scalat uniform cu %.2f ca să încapă între subcadre" % s)
    L, W, H = (hi - lo) * s
    log(f"pachet: scară uniformă {s:.2f} (la 1:1 are {hi.x - lo.x:.2f} m și nu încape între subcadre) -> "
        f"{L:.3f} x {W:.3f} x {H:.3f} m, centrul x = {xc:+.3f} m, z = {z_top - H:.3f}…{z_top:.3f} m")
    # capacul: ansamblu propriu (se ridică singur în modurile schelet / explodat)
    cap = C.empty("PROP_Pachet_capac_ans", root, size=0.3, root=True)
    lid = C.part("PROP_Pachet_capac", C.mesh_pack_lid(M, "capac_pachet"), cap, expl=(0, 0, 1000.0))
    bpy.context.view_layer.update()
    return root, cap, lid, s


def place_dcdc(M, prop, bvh_all, blockers):
    """DC-DC-ul în fostul compartiment al motorului V8, cât mai aproape de peretele de foc."""
    pref = Vector((1.02, 0.0, 0.46))
    root = C.build_dcdc(prop, "PROP_DCDC", M)
    bpy.context.view_layer.update()
    h = hull_of([root] + list(root.children_recursive), root.matrix_world.inverted())
    proxy = (h["V"], h["F"])
    cands = []
    for dx in [i * 0.02 for i in range(-10, 30)]:
        for dy in [i * 0.04 for i in range(-6, 7)]:
            for dz in [i * 0.02 for i in range(-10, 12)]:
                for rz in (0, 90):
                    cands.append((math.sqrt(dx * dx + 0.5 * dy * dy + 2 * dz * dz) + 0.0003 * rz, dx, dy, dz, rz))
    cands.sort()
    for _, dx, dy, dz, rz in cands:
        Mw = Matrix.Translation(pref + Vector((dx, dy, dz))) @ Matrix.Rotation(math.radians(rz), 4, "Z")
        b = proxy_bvh(proxy, Mw)
        if hits(b, bvh_all) == 0 and all(hits(b, x) == 0 for x in blockers):
            root.rotation_mode = "QUATERNION"
            root.location = Mw.translation
            root.rotation_quaternion = Mw.to_quaternion()
            root["asamblat"] = list(root.location)
            log(f"DC-DC: ({Mw.translation.x:+.3f}, {Mw.translation.y:+.3f}, {Mw.translation.z:+.3f}) m, rotit {rz}°")
            bpy.context.view_layer.update()
            return root
    raise SystemExit("DC-DC: nicio poziție liberă în compartimentul față")


def mesh_rails(M, x0, x1, y, z):
    """Lonjeroanele platformei (profil extrudat 80 x 80 mm, teșit) — „skateboard”-ul din 6.webp —, pe care se
    prind urechile pachetului; stau în interiorul pragurilor, nu se văd din lateral."""
    def mk():
        bm = bmesh.new()
        for sy in (-1, 1):
            vs, _ = C.prism(bm, C.round_poly([(-40, -40), (40, -40), (40, 40), (-40, 40)], 8.0, 3), x0 / S, x1 / S, 0)
            C.xf(bm, vs, C.T(0, sy * y / S, z / S) @ C.Ry(math.pi / 2))
        return C.finish(bm, "Lonjeroane_X290", [M["vopsea_sasiu"]], angle=40, bevel=2.0, bseg=2)
    return C.cached("lonjeroane_x290", mk)


def mesh_cradle(M, key, xu, zc, a, b, arb, kind="cadru"):
    """Leagăn tubular nou (înlocuiește subcadrul termic): cadru dreptunghiular în jurul unităților
    (2 tuburi longitudinale la y = ±b, 2 transversale la x = xu ± a, la înălțimea zc) cu bucșe de prindere
    în colțuri; opțional bara stabilizatoare refăcută: arb = (latura ±1 = în fața / spatele leagănului, z)."""
    bm = bmesh.new()
    r = 24.0
    X0, X1, Y, Z = (xu - a) / S, (xu + a) / S, b / S, zc / S
    if kind in ("cadru", "lung"):
        for sy in (-1, 1):
            C.tube(bm, [(X0, sy * Y, Z), (X1, sy * Y, Z)], r, 14, 0)
    if kind in ("cadru", "trans"):
        for X in (X0, X1):
            C.tube(bm, [(X, -Y, Z), (X, Y, Z)], r, 14, 0)
    for sy in (-1, 1):
        for X in (X0, X1):
            vs, _ = C.cyl(bm, 36.0, -28.0, 28.0, 24, 1)
            C.xf(bm, vs, C.T(X, sy * Y, Z))
    if arb is not None:
        side, zb = arb
        Xb, Zb = (X1 + 60.0) if side > 0 else (X0 - 60.0), zb / S
        arm = -side * 110.0
        C.tube(bm, [(Xb + arm, -(Y + 40.0), Zb), (Xb, -(Y - 30.0), Zb), (Xb, Y - 30.0, Zb),
                    (Xb + arm, Y + 40.0, Zb)], 12.0, 12, 0)
    me = C.finish(bm, key, [M["vopsea_sasiu"], M["alu_turnat"]], angle=40)
    return me


def place_cradle(M, prop, name, units, hulls, obstacles, avoid):
    """Caută leagănul (semi-lungime a, semi-lățime b, înălțime zc, cu / fără bara stabilizatoare) care nu
    atinge nimic din `obstacles` (BVH mașină) și din `avoid` (BVH-urile unităților, planetarelor)."""
    xu = sum(u.location.x for u in units) / len(units)
    zu = sum(u.location.z for u in units) / len(units)
    best_fail = None
    for kind, with_arb in (("cadru", True), ("cadru", False), ("trans", True), ("trans", False), ("lung", False)):
        for dzc in (-0.06, -0.10, -0.02, -0.14, 0.02, -0.18, 0.06):
            zc = zu + dzc
            for a in (0.30, 0.27, 0.33, 0.24, 0.36):
                for b in (0.50, 0.46, 0.53, 0.42, 0.56, 0.38):
                    arbs = [(s_, zc + dzb) for s_ in (-1, 1) for dzb in (-0.05, 0.0, -0.10, 0.05)] if with_arb else [None]
                    for arb in arbs:
                        me = mesh_cradle(M, f"{name}_tmp", xu, zc, a, b, arb, kind)
                        bv = BVHTree.FromPolygons([v.co.copy() for v in me.vertices],
                                                  [list(p.vertices) for p in me.polygons], epsilon=JOC)
                        h = hits(bv, obstacles) + sum(hits(bv, x) for x in avoid)
                        if h == 0:
                            me.name = name
                            o = C.part("PROP_" + name, me, prop)
                            o["bara_stabilizatoare"] = arb is not None
                            o["tip"] = kind
                            log(f"{name} ({kind}): a = {a * 1000:.0f} mm, b = {b * 1000:.0f} mm, z = {zc:.3f} m, "
                                f"bara stabilizatoare {'refăcută ' + ('în față' if arb[0] > 0 else 'în spate') if arb else 'NEmodelată'}")
                            return o
                        if best_fail is None or h < best_fail[0]:
                            best_fail = (h, a, b, zc, arb, kind)
                        bpy.data.meshes.remove(me)
    h, a, b, zc, arb, kind = best_fail
    me = mesh_cradle(M, f"{name}_diag", xu, zc, a, b, arb, kind)
    bv = BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [list(p.vertices) for p in me.polygons], epsilon=JOC)
    det = {o.name: hits(bv, mesh_bvh(o)) for o in bpy.data.collections["MASINA"].objects if o.type == "MESH"}
    det = {k: v for k, v in det.items() if v}
    det["(unități/planetare)"] = sum(hits(bv, x) for x in avoid)
    bpy.data.meshes.remove(me)
    log(f"ATENȚIE: {name}: nicio variantă fără atingeri; cea mai bună (a={a}, b={b}, z={zc:.3f}, bară={arb}) "
        f"atinge {det}; nu e construit")
    return None


# ---------------------------------------------------------------------------------------- cabluri HV (A*)
GRID = 0.02          # pasul grilei de rutare (m)
R_CAB = 0.011        # raza cablului HV (Ø22 mm)
CLEAR = 0.034        # distanța liberă cerută centrelor de voxel (cablu + joc + jumătatea diagonalei, rotunjit)
ZONA = (Vector((-1.96, -0.92, 0.12)), Vector((2.16, 0.92, 0.86)))


def zone_ok(p, z_floor):
    """Unde au voie cablurile: compartimentul față (x > 0.86), sub podea (x în [-0.95, 0.86], sub tablă) și
    prin tunelul central al fostei transmisii (|y| < 0.14 m, sub tabla tunelului), tunelul spate (x < -0.95,
    până la 0.64 m).  Niciodată prin habitaclu, portbagaj sau roți (tabla și mocheta sunt obstacole)."""
    if abs(p.y) > 0.60 and (abs(p.x - 1.46) < 0.40 or abs(p.x + 1.46) < 0.40):
        return False                      # roțile, aripile, fuzetele (inclusiv golul dintre spițe)
    if p.x > 0.86:
        return p.z < 0.84
    if p.x >= -0.95:
        if abs(p.y) < 0.14:                 # tunelul fostei transmisii (deschis în jos, deasupra pachetului)
            return p.z < 0.44
        return p.z < z_floor - 0.012
    return p.z < 0.64


class Router:
    """Rutare A* pe o grilă de voxeli liberi (distanța la orice obstacol >= CLEAR), 26 de vecini; drumul e
    apoi „întins” (string pulling) cu verificare exactă (BVH) și netezit Catmull–Rom.  Cablurile deja trase
    devin obstacole (voxeli blocați + arbore k-d pentru verificarea segmentelor)."""

    def __init__(self, obstacles, z_floor):
        import numpy as np
        lo, hi = ZONA
        self.lo = lo
        self.n = [int(math.ceil((hi[i] - lo[i]) / GRID)) + 1 for i in range(3)]
        nx, ny, nz = self.n
        free = np.zeros((nx, ny, nz), dtype=bool)
        fn = obstacles.find_nearest
        for i in range(nx):
            x = lo.x + i * GRID
            for j in range(ny):
                y = lo.y + j * GRID
                for k in range(nz):
                    p = Vector((x, y, lo.z + k * GRID))
                    if zone_ok(p, z_floor) and fn(p, CLEAR)[0] is None:
                        free[i, j, k] = True
        self.free = free
        self.obs = obstacles
        self.z_floor = z_floor
        self.cables = []
        self.kd = None
        log(f"rutare: grilă {nx}x{ny}x{nz}, {int(free.sum())} voxeli liberi din {free.size}")

    def cell(self, p):
        return tuple(int(round((p[i] - self.lo[i]) / GRID)) for i in range(3))

    def pos(self, c):
        return Vector(tuple(self.lo[i] + c[i] * GRID for i in range(3)))

    def nearest_free(self, p, r=8):
        c = self.cell(p)
        best, bd = None, 1e9
        for i in range(max(0, c[0] - r), min(self.n[0], c[0] + r + 1)):
            for j in range(max(0, c[1] - r), min(self.n[1], c[1] + r + 1)):
                for k in range(max(0, c[2] - r), min(self.n[2], c[2] + r + 1)):
                    if self.free[i, j, k]:
                        d = (i - c[0]) ** 2 + (j - c[1]) ** 2 + (k - c[2]) ** 2
                        if d < bd:
                            best, bd = (i, j, k), d
        return best

    def point_free(self, p, own_ends=()):
        if self.obs.find_nearest(p, R_CAB + JOC)[0] is not None:
            return False
        if self.kd is not None and self.kd.find(p)[2] < 2 * R_CAB + 0.006:
            return False
        return True

    def seg_free(self, a, b):
        L = (b - a).length
        n = max(1, int(L / (GRID * 0.5)))
        for t in range(n + 1):
            p = a.lerp(b, t / n)
            if not zone_ok(p, self.z_floor) or not self.point_free(p):
                return False
        return True

    def route(self, a, b):
        import heapq
        ca, cb = self.nearest_free(a), self.nearest_free(b)
        if ca is None or cb is None:
            raise SystemExit(f"rutare: capăt fără voxel liber lângă {tuple(a)} / {tuple(b)}")
        nb = [(i, j, k) for i in (-1, 0, 1) for j in (-1, 0, 1) for k in (-1, 0, 1) if (i, j, k) != (0, 0, 0)]
        nbc = [math.sqrt(i * i + j * j + k * k) for i, j, k in nb]

        def h(c):
            return math.sqrt((c[0] - cb[0]) ** 2 + (c[1] - cb[1]) ** 2 + (c[2] - cb[2]) ** 2)
        g = {ca: 0.0}
        came = {}
        pq = [(h(ca), ca)]
        free = self.free
        nx, ny, nz = self.n
        while pq:
            f, c = heapq.heappop(pq)
            if c == cb:
                break
            gc = g[c]
            if f - h(c) > gc + 1e-9:
                continue
            for (di, dj, dk), w in zip(nb, nbc):
                q = (c[0] + di, c[1] + dj, c[2] + dk)
                if not (0 <= q[0] < nx and 0 <= q[1] < ny and 0 <= q[2] < nz) or not free[q]:
                    continue
                ng = gc + w
                if ng < g.get(q, 1e18):
                    g[q] = ng
                    came[q] = c
                    heapq.heappush(pq, (ng + h(q), q))
        if cb not in g:
            far = min(g, key=lambda c: (c[0] - cb[0]) ** 2 + (c[1] - cb[1]) ** 2 + (c[2] - cb[2]) ** 2)
            raise SystemExit(f"rutare: niciun drum liber între {tuple(a)} și {tuple(b)}; cel mai aproape: "
                             f"{tuple(round(v, 3) for v in self.pos(far))}, {len(g)} voxeli atinși; "
                             f"capătul b liber: {tuple(round(v, 3) for v in self.pos(cb))}")
        path = [cb]
        while path[-1] != ca:
            path.append(came[path[-1]])
        pts = [self.pos(c) for c in reversed(path)]
        # string pulling: din fiecare punct, cel mai îndepărtat punct vizibil pe un segment liber
        out = [pts[0]]
        i = 0
        while i < len(pts) - 1:
            j = len(pts) - 1
            while j > i + 1 and not self.seg_free(pts[i], pts[j]):
                j -= 1
            out.append(pts[j])
            i = j
        return out

    def block(self, pts):
        """Cablul tras devine obstacol pentru următoarele."""
        from mathutils.kdtree import KDTree
        dense = []
        for p, q in zip(pts, pts[1:]):
            n = max(1, int((q - p).length / (GRID * 0.5)))
            dense += [p.lerp(q, t / n) for t in range(n)]
        dense.append(pts[-1])
        rr = 2 * R_CAB + 0.010 + CLEAR * 0.5
        r = int(math.ceil(rr / GRID))
        for p in dense:
            c = self.cell(p)
            for i in range(max(0, c[0] - r), min(self.n[0], c[0] + r + 1)):
                for j in range(max(0, c[1] - r), min(self.n[1], c[1] + r + 1)):
                    for k in range(max(0, c[2] - r), min(self.n[2], c[2] + r + 1)):
                        if (self.pos((i, j, k)) - p).length < rr:
                            self.free[i, j, k] = False
        self.cables += dense
        self.kd = KDTree(len(self.cables))
        for i, p in enumerate(self.cables):
            self.kd.insert(p, i)
        self.kd.balance()


def obstacle_bvh(extra):
    """Obstacolele pentru rutare: mașina (fără fețele podelei din zona tunelului spate, |y| < 0.4 m: acolo
    se decupează după rutare) + învelitorile / plasele pieselor noi."""
    verts, polys = [], []
    for o in bpy.data.collections["MASINA"].objects:
        if o.type != "MESH":
            continue
        mw = o.matrix_world
        base = len(verts)
        verts.extend(mw @ v.co for v in o.data.vertices)
        for p in o.data.polygons:
            if o.name in CARVE:
                c = mw @ p.center
                if TUNEL_X[0] <= c.x <= TUNEL_X[1] and abs(c.y) < 0.40:
                    continue
            polys.append([base + i for i in p.vertices])
    for V, F in extra:
        base = len(verts)
        verts.extend(V)
        polys.extend([base + i for i in f] for f in F)
    return BVHTree.FromPolygons(verts, polys)


def world_proxy(objs):
    out = []
    for o in objs:
        if o is None or o.type != "MESH":
            continue
        mw = o.matrix_world
        out.append(([mw @ v.co for v in o.data.vertices], [list(p.vertices) for p in o.data.polygons]))
    return out


def build_cables(M, prop, dcdc, MF, ML, MR, bdu, units, hulls, pack, s, others):
    """Cablurile HV portocalii: BDU -> DC-DC (2 conductoare), DC-DC -> invertorul față (2), DC-DC ->
    invertoarele spate (2 + 2).  Capetele sunt fixe (ieșire perpendiculară pe conector), mijlocul e rutat A*
    prin compartimentul față, pe sub podea și prin tunelul spate."""
    ex = []
    for u in units.values():
        Mw = u.matrix_world
        V, F = merged(hulls)
        ex.append(([Mw @ v for v in V], F))
    hd = hull_of([dcdc] + list(dcdc.children_recursive), Matrix.Identity(4))
    ex.append((hd["V"], hd["F"]))
    lo, hi = Vector((-1.170, -0.897, 0.0)), Vector((1.198, 0.897, 0.157))
    Vb, Fb = box_proxy(lo, hi)
    ex.append(([pack.matrix_world @ v for v in Vb], Fb))
    ex += world_proxy(others)
    z_floor = pack.location.z + 0.157 * s + 0.006          # = fața de jos a podelei (pachetul e lipit de ea)
    R = Router(obstacle_bvh(ex), z_floor)
    pts = []
    for o in [dcdc] + list(dcdc.children_recursive):
        if o.type == "MESH":
            pts += [o.matrix_world @ Vector(c) for c in o.bound_box]
    dx0, dx1 = min(p.x for p in pts), max(p.x for p in pts)
    dy0, dy1 = min(p.y for p in pts), max(p.y for p in pts)
    dz1 = max(p.z for p in pts)
    dym = (dy0 + dy1) / 2
    bb = [bdu.matrix_world @ Vector(c) for c in bdu.bound_box]
    bx, by, bz = max(v.x for v in bb), sum(v.y for v in bb) / 8, sum(v.z for v in bb) / 8

    def dc_end(x, y):        # pe capacul DC-DC-ului, ieșire în sus
        p = Vector((x, y, dz1 - 0.012))
        return [p, p + Vector((0, 0, 0.05)), p + Vector((0, 0, 0.10))]

    def inv_end(Mw, yy):     # conectorul invertorului: fața la x = -0.15 (cadrul unității), ieșire de-a lungul -x
        return [Mw @ Vector((-0.150, yy, 0.247)), Mw @ Vector((-0.185, yy, 0.247)), Mw @ Vector((-0.225, yy, 0.247))]

    def inv_end_rear(Mw, yy):  # spate: ieșire scurtă spre centru, apoi coborâre între cele două unități
        e = [Mw @ Vector((-0.150, yy, 0.247)), Mw @ Vector((-0.172, yy, 0.247))]
        return e + [e[1] + Vector((0, 0, -0.12)), e[1] + Vector((0, 0, -0.26))]

    jobs = []
    for k, off in enumerate((-0.045, 0.045)):
        a = [Vector((bx + 0.002, by + off, bz)), Vector((bx + 0.025, by + off, bz)), Vector((bx + 0.045, by + off, bz))]
        jobs.append((f"BDU_DCDC_{k}", a, dc_end(dx0 + 0.05, dym + 2 * off)))
    for k, yy in enumerate((-0.024, 0.024)):
        jobs.append((f"DCDC_F_{k}", dc_end(dx1 - 0.05, dym + 2 * yy), inv_end(MF, yy)))
    for side, Mw in (("SL", ML), ("SR", MR)):
        for k, yy in enumerate((-0.024, 0.024)):
            y0 = dy0 + 0.05 + 0.045 * ((0 if side == "SR" else 2) + k)
            jobs.append((f"DCDC_{side}_{k}", dc_end(dx0 + 0.11, y0), inv_end_rear(Mw, yy)))
    out = []
    # ordinea rutării: întâi cablurile lungi spre spate (cele mai constrânse), apoi cele scurte
    jobs.sort(key=lambda j: (0 if "_S" in j[0] else 1 if "_F" in j[0] else 2, j[0]))
    for nm, A, B in jobs:
        mid = R.route(A[-1], B[-1])
        ctrl = A + mid[1:-1] + list(reversed(B))
        dense = [ctrl[0]]
        for p_, q_ in zip(ctrl, ctrl[1:]):      # puncte dese: spline-ul rămâne la < 1 cm de poligonala liberă
            n_ = max(1, int((q_ - p_).length / 0.06))
            dense += [p_.lerp(q_, t_ / n_) for t_ in range(1, n_ + 1)]
        R.block(dense)
        path = C.smooth_path([tuple(p / S) for p in dense], 3)
        o = C.part(f"PROP_Cablu_HV_{nm}", C.mesh_hv_cable(M, f"scena_cablu_{nm}", path, R_CAB / S), prop)
        L = sum((q - p).length for p, q in zip(ctrl, ctrl[1:]))
        log(f"  cablu {nm}: {len(ctrl)} puncte de control, {L:.2f} m")
        out.append(o)
    return out


def build_drivetrain(meas):
    M = C.build_materials(True)
    prop_coll = C.new_collection("PROPULSIE")
    prop = C.empty("PROPULSIE_ROOT", None, size=0.5)
    units, shafts, (MF, ML, MR), hulls = place_units(meas, M, prop)
    rear = [units["Unitate_spate_st"], units["Unitate_spate_dr"]]
    n_cut = carve_tunnel(rear, hulls)
    bpy.context.view_layer.update()
    ub = [proxy_bvh(merged(hulls), u.matrix_world) for u in units.values()]
    sb = [mesh_bvh(o) for o in shafts]
    bvh_all, _ = car_bvh()
    bvh_hard, _ = car_bvh(exclude=CARVE)
    cradles = []
    cf = place_cradle(M, prop, "Leagan_fata", [units["Unitate_fata"]], hulls, bvh_all, ub + sb)
    cr = place_cradle(M, prop, "Leagan_spate", rear, hulls, bvh_hard, ub + sb)
    cradles = [c for c in (cf, cr) if c]
    if cr:
        n_cut += carve_tunnel([], hulls, [cr])
    bpy.context.view_layer.update()
    cb = [mesh_bvh(c) for c in cradles]
    bvh_all, _ = car_bvh()
    pack, cap, lid, s = place_pack(meas, M, prop, bvh_all, ub + sb + cb)
    dcdc = place_dcdc(M, prop, bvh_all, ub + sb + cb)
    # lonjeroanele: lângă pachet (urechile lui se prind pe ele), sub podea, pe lungimea pachetului
    t = pack.location
    rail_y = 0.775                       # lângă urechile pachetului, în interiorul pragurilor (|y| >= 0.824)
    rails = C.part("PROP_Lonjeroane", mesh_rails(M, t.x - 1.170 * s + 0.02, t.x + 1.170 * s - 0.02, rail_y,
                                                 0.163), prop)
    bpy.context.view_layer.update()
    bdu = bpy.data.objects["PROP_Pachet_BDU_cutie"]
    cables = build_cables(M, prop, dcdc, MF, ML, MR, bdu, units, hulls, pack, s, shafts + [rails] + cradles)
    n_cut += carve_tunnel([], hulls, [o for o in cables if "_S" in o.name])
    n = C.install_drivers([o for o in prop_coll.objects])
    txt = bpy.data.texts.new("explodare.py")
    txt.write(C.EXPLODE_TEXT)
    log(f"grup de propulsie: {len(prop_coll.objects)} obiecte, {n} piese cu driver de explodare; "
        f"tunel spate: {n_cut} fețe decupate")
    tray = bpy.data.objects["PROP_Pachet_Cuva_cadru_impact"]
    for o in (tray, rails):                 # sloturi pe obiect: materialele se pot schimba pe mod
        mats = [s_.material for s_ in o.material_slots]
        for i, s_ in enumerate(o.material_slots):
            s_.link = "OBJECT"
            s_.material = mats[i]
    mats0 = {o.name: [s_.material for s_ in o.material_slots] for o in (tray, rails)}
    return dict(M=M, coll=prop_coll, root=prop, units=units, shafts=shafts, pack=pack, cap=cap, lid=lid,
                s=s, dcdc=dcdc, rails=rails, cables=cables, cradles=cradles, n_cut=n_cut, tray=tray, mats0=mats0)


def verify_intersections(D):
    """Verificarea finală cu plasele REALE (nu cu învelitorile): fiecare piesă a grupului de propulsie
    contra fiecărui obiect al mașinii (triunghi cu triunghi).  Celulele (5 890 instanțe) sunt acoperite de
    cutia modulelor / cuva pachetului."""
    bpy.context.view_layer.update()
    cars = {o.name: mesh_bvh(o) for o in bpy.data.collections["MASINA"].objects if o.type == "MESH"}
    groups = {"unitatea față": [D["units"]["Unitate_fata"]], "unitatea spate st": [D["units"]["Unitate_spate_st"]],
              "unitatea spate dr": [D["units"]["Unitate_spate_dr"]], "DC-DC": [D["dcdc"]],
              "planetare": D["shafts"], "cabluri HV": D["cables"], "lonjeroane": [D["rails"]],
              "leagăne": D["cradles"], "pachet": [D["pack"]]}
    report, detail = {}, {}
    for gname, roots in groups.items():
        total = 0
        for r in roots:
            for o in [r] + list(r.children_recursive):
                if o.type != "MESH" or "elule" in o.data.name:
                    continue
                b = mesh_bvh(o)
                for cn, cb in cars.items():
                    h = hits(b, cb)
                    if h:
                        total += h
                        detail.setdefault(gname, {}).setdefault(cn, 0)
                        detail[gname][cn] += h
        report[gname] = total
    log("verificare intersecții (plase reale, triunghi cu triunghi): " +
        ", ".join(f"{k} {v}" for k, v in report.items()))
    for g, d in detail.items():
        log(f"  {g}: " + ", ".join(f"{k} {v}" for k, v in sorted(d.items(), key=lambda kv: -kv[1])))
    return report


# =============================================================================
# 4. Studio, lumini, cameră
# =============================================================================
def light(coll, name, loc, target, size, size_y, E, color=(1, 1, 1), spread=180.0, receivers=None, glossy=True):
    """Lumină de suprafață calibrată în iluminare (E, W/m² în țintă) — componente.area."""
    o = C.area(coll, name, loc, target, size, size_y, E=E, color=color, spread=spread, glossy=glossy)
    if receivers is not None:
        o.light_linking.receiver_collection = receivers
    return o


def lamp(coll, name, loc, target, size, size_y, W, color=(1, 1, 1), spread=180.0, receivers=None, camera=False,
         glossy=True):
    """Lumină de suprafață dată în wați (ca în studiourile din masina.py), orientată spre țintă."""
    ld = bpy.data.lights.new(name, "AREA")
    ld.shape = "RECTANGLE"
    ld.size, ld.size_y = size, size_y
    ld.energy = W
    ld.color = color
    ld.spread = math.radians(spread)
    o = bpy.data.objects.new(name, ld)
    coll.objects.link(o)
    o.location = Vector(loc)
    if target is not None:
        MS["aim"](o, target)
    o.visible_camera = camera
    o.visible_glossy = glossy
    if receivers is not None:
        o.light_linking.receiver_collection = receivers
    return o


def mat_floor():
    """Podeaua studioului: rășină albastru-negru semi-lucioasă (rugozitate variabilă, micro-relief), care se
    topește în fundal după ~9 m (studio „infinit”, fără muchii)."""
    m = MS["new_mat"]("MAT_podea_scena")
    nt = MS["NT"](m)
    b = MS["principled"](nt, 300, 0, **{"Base Color": (0.010, 0.013, 0.020), "Roughness": 0.3})
    tc = nt.node("ShaderNodeTexCoord", -1300, 0)
    n1 = nt.node("ShaderNodeTexNoise", -1050, 150)
    n1.inputs["Scale"].default_value = 0.5
    n1.inputs["Detail"].default_value = 5.0
    nt.link(tc.outputs["Object"], n1.inputs["Vector"])
    rr = nt.node("ShaderNodeMapRange", -800, 100)
    rr.inputs["To Min"].default_value = 0.16
    rr.inputs["To Max"].default_value = 0.34
    nt.link(n1.outputs["Fac"], rr.inputs["Value"])
    nt.link(rr.outputs["Result"], b.inputs["Roughness"])
    n2 = nt.node("ShaderNodeTexNoise", -1050, -200)
    n2.inputs["Scale"].default_value = 160.0
    nt.link(tc.outputs["Object"], n2.inputs["Vector"])
    bp = nt.node("ShaderNodeBump", -300, -250)
    bp.inputs["Strength"].default_value = 0.06
    bp.inputs["Distance"].default_value = 0.002
    nt.link(n2.outputs["Fac"], bp.inputs["Height"])
    nt.link(bp.outputs["Normal"], b.inputs["Normal"])
    ln = nt.node("ShaderNodeVectorMath", -850, 400, operation="LENGTH")
    nt.link(tc.outputs["Object"], ln.inputs[0])
    fade = nt.node("ShaderNodeMapRange", -600, 400)
    fade.inputs["From Min"].default_value = 7.0
    fade.inputs["From Max"].default_value = 16.0
    nt.link(ln.outputs["Value"], fade.inputs["Value"])
    hold = nt.node("ShaderNodeBsdfDiffuse", 300, 300)
    hold.inputs["Color"].default_value = (0, 0, 0, 1)
    mx = nt.node("ShaderNodeMixShader", 550, 100)
    nt.link(fade.outputs["Result"], mx.inputs[0])
    nt.link(b.outputs[0], mx.inputs[1])
    nt.link(hold.outputs[0], mx.inputs[2])
    MS["output"](nt, mx.outputs[0], 800)
    return m


def build_studio(D):
    """Un singur studio pentru toată povestea: podea albastru-negru „infinită”, marcaje de parcare (ca în
    3.webp; dau scara și în cadrele de sus), lămpi liniare suspendate care se pierd în adâncime (vizibile în
    cadrul-erou), plus patru seturi de lumini — unul pe mod — și lumea „HDRI de studio” pe mod."""
    st = bpy.data.collections.new("STUDIO_scena")
    bpy.context.scene.collection.children.link(st)
    C.CUR_COLL = st
    floor = MS["make_plane"]("STUDIO_podea", 120.0, (0, 0, 0), mat_floor(), st)
    lane = MS["mat_lane_paint"]()
    for i, y in enumerate((1.62, -1.62)):
        MS["make_plane"](f"STUDIO_marcaj_{i}", 1, (-0.5, y, 0.0015), lane, st, sx=7.2, sy=0.13)
    rx_car = bpy.data.collections["MASINA"]
    rx_prop = D["coll"]
    rx_mech = bpy.data.collections.new("RX_mecanic")          # roți + suspensie + propulsie
    for o in bpy.data.collections["MASINA"].objects:
        if o.type == "MESH" and is_mech(o):
            rx_mech.objects.link(o)
    rx_mech.children.link(rx_prop)
    rx_floor = bpy.data.collections.new("RX_podea")
    rx_floor.objects.link(floor)
    T = Vector((0.0, 0.0, 0.55))
    L = {}
    # --- „vopsea”: studioul-tunel din masina.py (erou_34 it4), oglindit pe flancul drept (camera e la -Y)
    cl = Vector(CAM_PATH[0][1])
    d = Vector(CAM_PATH[0][2]) - cl
    d.z = 0
    d.normalize()
    right = d.cross(Vector((0, 0, 1)))
    ang = math.atan2(right.y, right.x)
    strips = []
    for i in range(7):        # lămpile liniare suspendate, în stânga-sus a cadrului, pierzându-se în adâncime
        p = cl + d * (5.6 + 3.2 * i) - right * (2.2 + 0.45 * i)
        o = lamp(st, f"V_lampa_{i}", (p.x, p.y, 3.05), None, 1.7, 0.06, 14.0, (1.0, 0.98, 0.95), 180, camera=True)
        o.rotation_euler = (0, 0, ang)
        strips.append(o)
    L["vopsea"] = strips + [
        lamp(st, "V_benzi_sus_0", (0.2, -0.55, 2.9), (0.2, -0.55, 0), 4.8, 0.10, 9.0, spread=60, receivers=rx_car),
        lamp(st, "V_benzi_sus_1", (0.2, 0.55, 2.9), (0.2, 0.55, 0), 4.8, 0.10, 9.0, spread=60, receivers=rx_car),
        lamp(st, "V_cheie_sus", (0.8, -0.3, 3.6), (0.8, -0.3, 0), 3.6, 1.8, 55.0, spread=55),
        lamp(st, "V_flanc", (0.0, -4.8, 1.2), (0.0, 0, 0.6), 6.0, 1.4, 12.0, spread=70, receivers=rx_car),
        lamp(st, "V_contur_spate_st", (-4.8, 3.0, 1.6), (-0.5, 0, 0.7), 0.25, 2.2, 14.0, spread=50, receivers=rx_car),
        lamp(st, "V_contur_spate_dr", (-4.8, -3.0, 1.6), (-0.5, 0, 0.7), 0.25, 2.2, 14.0, spread=50, receivers=rx_car),
        lamp(st, "V_contur_sus", (-3.7, -1.0, 3.0), (0.0, 0.3, 1.0), 2.5, 0.3, 18.0, spread=50, receivers=rx_car),
        lamp(st, "V_kick_fata", (5.6, 1.8, 0.5), (1.8, 0, 0.4), 1.8, 0.4, 6.0, spread=60, receivers=rx_car),
        lamp(st, "V_bazin_podea", (2.6, 2.2, 5.5), (1.6, 1.2, 0.0), 3.0, 3.0, 260.0, (0.80, 0.88, 1.0), 70,
             receivers=rx_floor),
    ]
    # --- „xray”: lumini legate (light linking) DOAR de roți / suspensie / propulsie: învelișul de sticlă nu le
    #     vede (fără pete albe), piesele mecanice capătă formă și reflexii
    L["xray"] = [
        lamp(st, "X_cheie", (-0.8, -2.0, 4.4), T, 4.0, 2.0, 150.0, (0.92, 0.96, 1.0), 70, rx_mech),
        lamp(st, "X_contur_spate", (-4.8, 2.8, 2.2), T, 6.0, 0.5, 120.0, (0.70, 0.85, 1.0), 50, rx_mech),
        lamp(st, "X_lateral", (5.0, 1.6, 1.4), T, 0.6, 4.0, 60.0, (1.0, 0.96, 0.92), 60, rx_mech),
        lamp(st, "X_umplere", (3.6, -4.8, 1.6), T, 4.0, 2.0, 25.0, (1, 1, 1), 120, rx_mech),
    ]
    # --- „schelet / explodat”: platforma în studio (ca 6.webp): cheie mare de sus, contur rece, lateral cald
    L["schelet"] = [
        lamp(st, "S_cheie", (-1.2, -2.2, 5.2), T, 5.0, 3.0, 420.0, (0.92, 0.96, 1.0), 90),
        lamp(st, "S_contur", (-4.8, 3.2, 2.4), T, 6.0, 0.6, 260.0, (0.80, 0.90, 1.0), 50, glossy=False),
        lamp(st, "S_lateral", (5.2, 2.0, 1.6), T, 0.6, 4.0, 150.0, (1.0, 0.96, 0.90), 60),
        lamp(st, "S_umplere", (4.2, -4.6, 1.8), T, 4.0, 2.0, 70.0, (1, 1, 1), 120),
        lamp(st, "S_bazin_podea", (0.0, 0.0, 6.0), (0.0, 0.0, 0.0), 6.0, 4.0, 300.0, (0.55, 0.75, 1.0), 80,
             receivers=rx_floor),
    ]
    L["explodat"] = L["schelet"]
    W = {}
    W["vopsea"] = C.world_studio("W_scena_vopsea", (0.0025, 0.0032, 0.0045), (0.0, 0.0, 0.0), (0.010, 0.012, 0.016),
                                 [(-120.0, 55.0, 80.0, 30.0, 0.9), (90.0, 30.0, 140.0, 10.0, 0.6),
                                  (180.0, 18.0, 30.0, 30.0, 0.3), (0.0, 18.0, 30.0, 30.0, 0.3)], 1.0,
                                 cam_top=(0.006, 0.008, 0.012))
    W["xray"] = C.world_studio("W_scena_xray", (0.0015, 0.0025, 0.005), (0.0, 0.0, 0.0), (0.004, 0.006, 0.010),
                               [(-120.0, 60.0, 90.0, 30.0, 0.5), (90.0, 30.0, 140.0, 12.0, 0.5)], 1.0,
                               cam_top=(0.005, 0.010, 0.020))
    W["schelet"] = C.world_studio("W_scena_schelet", (0.010, 0.016, 0.026), (0.0, 0.0, 0.0), (0.03, 0.045, 0.07),
                                  [(-120.0, 60.0, 90.0, 30.0, 1.2), (90.0, 30.0, 140.0, 12.0, 1.4),
                                   (180.0, 20.0, 30.0, 30.0, 0.8), (0.0, 20.0, 30.0, 30.0, 0.8)], 1.0,
                                  cam_top=(0.03, 0.045, 0.07))
    W["explodat"] = W["schelet"]
    return dict(coll=st, L=L, W=W, floor=floor)


# Drumul camerei: o singură cameră care urcă și se rotește lent în jurul mașinii (3/4 față-dreapta),
# de la cadrul jos „de reclamă” (vopsea) la vederea de sus a platformei explodate.
#            cadru   poziție                 țintă                focală
CAM_PATH = [(1,   (5.60, -3.50, 0.66),  (0.25, 0.05, 0.60), 32.0),
            (100, (5.35, -4.35, 2.55),  (0.05, 0.00, 0.42), 32.0),
            (200, (4.75, -4.85, 3.35),  (-0.10, 0.00, 0.42), 32.0),
            (300, (4.60, -5.65, 4.45),  (-0.10, 0.00, 0.78), 30.0)]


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
def set_explode(root, f):
    C.apply_explode(root, f)


def set_lift(o, off):
    """Deplasarea unui ansamblu (pe lângă explodare) față de poziția montată; `off` = dz sau (dx, dy, dz) în lume
    (părintele, PROPULSIE_ROOT, e în origine, fără rotație / scară)."""
    if isinstance(off, (int, float)):
        off = (0.0, 0.0, off)
    o.location = Vector(o["asamblat"]) + Vector(off)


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
    # sub mașina vopsită: cuva pachetului și lonjeroanele au stratul negru anti-pietriș al caroseriei
    # (altfel aluminiul brut se vede ca o placă deschisă sub praguri); în celelalte moduri, metalul brut
    for o in (D["tray"], D["rails"]):
        for i, slot in enumerate(o.material_slots):
            slot.material = M["negru_satin"] if mode == "vopsea" else D["mats0"][o.name][i]
    if mode == "xray":
        # fără capac: celulele luminoase se văd direct prin învelișul de sticlă (capacul, chiar și de sticlă,
        # prindea lumina-cheie și o întorcea ca o pată albă)
        lid.hide_render = True
    elif mode == "schelet":
        lid.material_slots[0].material = D["M"]["alu_turnat"]   # capac turnat, deschis la culoare (ca 6.webp)
        set_explode(D["cap"], 0.70)                       # capacul ridicat ~0.55 m
    elif mode == "explodat":
        lid.material_slots[0].material = D["M"]["alu_turnat"]
        fp = 1.10
        set_explode(D["pack"], fp)
        set_lift(D["pack"], 0.640 * fp * s)               # cuva rămâne pe loc, straturile urcă (ca 7.png)
        set_explode(D["cap"], 1.0)                        # capacul deasupra tuturor straturilor
        for nm, u in D["units"].items():                  # unitățile: sus și în afara coloanei pachetului
            set_explode(u, 0.60)
            set_explode(bpy.data.objects[u.name + "_motor"], 0.60)
            set_lift(u, (0.45 if nm == "Unitate_fata" else -0.45, 0.0, 0.70))
        set_explode(D["dcdc"], 1.0)
        set_lift(D["dcdc"], (0.10, 0.0, 0.80))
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
    # starea materialelor: pe plasă (multe plase sunt împărțite între obiecte — instanțe) și, pentru sloturile
    # legate de obiect, pe obiect; se reface exact la final
    keep_me = {me.name: list(me.materials) for me in bpy.data.meshes}
    keep_ob = {o.name: [s.material for s in o.material_slots] for o in bpy.data.objects
               if o.type == "MESH" and any(s.link == "OBJECT" for s in o.material_slots)}
    for o in bpy.data.objects:
        if o.type == "MESH" and o.material_slots:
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
    for nm, mats in keep_me.items():
        me = bpy.data.meshes[nm]
        for i, m in enumerate(mats):
            me.materials[i] = m
    for nm, mats in keep_ob.items():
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
