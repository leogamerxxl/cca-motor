"""
masina.py  --  scena MAȘINII (Mercedes-AMG GT 63 S 4-Door Coupé, X290) pentru prezentarea CCA
==========================================================================================

Construiește, din modelul FBX furnizat de utilizator (assets/x290/x290.fbx = vehiculul de
referință al proiectului), scena de studio a mașinii în care se va integra apoi grupul
motopropulsor electric (3 x YASA YM720 + reductoare planetare 1:4, pachet 190s31p Molicel P50B).

Rulare headless (Blender 4.2 LTS, comanda `blender42`):

    blender42 -b -P masina.py                       # curăță + asamblează + salvează .blend-urile
    blender42 -b -P masina.py -- --views erou_34:grafit:tunel,erou_34:alb:tunel,\
sus_34:grafit:negru,profil:grafit:negru,xray:xray:negru --res 960 540 --spp 32
    blender42 -b -P masina.py -- --verificare       # 4 vederi ortografice „lut” (fără piese plutitoare)
    blender42 -b -P masina.py -- --gpu --views erou_34:grafit:tunel      # PC-ul utilizatorului
    blender42 -b -P masina.py -- --masina sl63 ...  # vechea scenă SL 63 (masina_sl63.py)

Argumente (după `--`):
    --masina M      x290 (implicit) | sl63 (rezerva veche, rulează masina_sl63.py)
    --views  listă  cam:aspect:studio separate prin virgulă
                    cam     ∈ erou_34 | sus_34 | profil | xray
                    aspect  ∈ grafit | alb | xray   (gri grafit satinat / alb mat / înveliș X-ray)
                    studio  ∈ tunel | negru | platou (studioul din 3.webp / negru infinit /
                                                      platou în lumină de zi ca 2.webp)
    --res W H       rezoluție (implicit 960 540 pe CPU, 1920 1080 cu --gpu)
    --spp N         eșantioane Cycles (implicit 32 CPU / 256 GPU)
    --gpu           Cycles pe GPU: CUDA (GTX 1060 6 GB = Pascal; OptiX nu e garantat)
    --optix         cu --gpu: OptiX în loc de CUDA
    --paint P       aspectul salvat în .blend (grafit | alb | xray), implicit grafit
    --studio S      studioul salvat în .blend (tunel | negru | platou), implicit tunel
    --verificare    randează previews/masina_x290_verificare.png (față, profil, sus, 3/4)
    --no-save       nu salva .blend-urile
    --tag T         sufix opțional pentru numele fișierelor de previzualizare

Ieșiri:
    build/x290_curat.blend   mașina curățată și asamblată, cu materiale (fără studio / camere),
                             pentru reutilizare în celelalte scene
    build/masina.blend       scena completă (mașină + empties POS_* + studiouri + camere)
    previews/masina_*.png    previzualizări

Convenție de coordonate (metri, Z în sus, sol la z = 0):
    +X = înainte (botul mașinii),  +Y = stânga mașinii,
    originea = centrul ampatamentului, pe sol, în planul median.

------------------------------------------------------------------------------------------
Despre fișierul FBX (inspectat piesă cu piesă, vezi tabelele PIESE_* de mai jos)
------------------------------------------------------------------------------------------
  * 175 de obiecte numite doar „mesh”, „mesh.001” …; ~483k triunghiuri; fără texturi.
    Materialele au nume utile (gtishka_body = vopsea, gtishka_glass*, gtishka_chrome* …)
    plus resturi din jocul BeamNG (etk800*, bastion_engine, etk_engine_i6, rollcage …).
  * În FBX botul e spre -Y, stânga mașinii spre +X, Z în sus, solul la z = 0 (baza anvelopei);
    lungimea brută 4.862 m  ->  scalăm cu 1.0395 (lungime reală X290: 5.054 m).
  * Fișierul este un „showroom” cu variante: 3 bări față și 3 bări spate în plus stivuite sub
    mașină, 2 acoperișuri ridicate deasupra, pragurile laterale coborâte, capota ridicată,
    3 variante de jantă, 2 volane, faruri „dorest” (înainte de facelift), 5 variante de
    ornamente interioare suprapuse în același loc.  Păstrăm UN set coerent:
    AMG GT 63 S facelift (grila Panamericana, bara față cu prize AMG, difuzor cu lamele).
  * Roțile (o jantă + o anvelopă) sunt modelate o singură dată, în origine: le instanțiem
    de 4 ori pe flanșele butucilor (măsurate pe articulațiile planetarelor).
  * Nu există discuri / etriere de frână: le modelăm procedural (disc ventilat găurit +
    etrier cu 6 pistoane, galben ca în 2.webp).
  * Eliminăm motorul termic, cutia de viteze, arborele cardanic, diferențialele, evacuarea
    și rezervorul (grupul motopropulsor devine electric).  Păstrăm suspensia, subcadrele,
    planetarele, frânele, roțile, radiatoarele și structura.

Script determinist: fără numere aleatoare, fără descărcări, fără add-on-uri.
"""

import bpy
import bmesh
import math
import os
import sys
import time
import runpy
import argparse
from mathutils import Vector, Matrix

T0 = time.time()
HERE = os.path.dirname(os.path.abspath(__file__))
FBX_PATH = os.path.join(HERE, "assets", "x290", "x290.fbx")
BUILD_DIR = os.path.join(HERE, "build")
PREV_DIR = os.path.join(HERE, "previews")
BLEND_PATH = os.path.join(BUILD_DIR, "masina.blend")
CLEAN_PATH = os.path.join(BUILD_DIR, "x290_curat.blend")


def log(msg):
    print(f"[masina {time.time() - T0:6.1f}s] {msg}", flush=True)


# =============================================================================
# 0. Argumente
# =============================================================================
def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser(prog="masina.py")
    p.add_argument("--masina", default="x290", choices=["x290", "sl63"])
    p.add_argument("--views", default="")
    p.add_argument("--res", nargs=2, type=int, default=None)
    p.add_argument("--spp", type=int, default=None)
    p.add_argument("--gpu", action="store_true")
    p.add_argument("--optix", action="store_true")
    p.add_argument("--paint", default="grafit", choices=["grafit", "alb", "xray"])
    p.add_argument("--studio", default="tunel", choices=["tunel", "negru", "platou"])
    p.add_argument("--verificare", action="store_true")
    p.add_argument("--no-save", action="store_true")
    p.add_argument("--tag", default="")
    a = p.parse_args(argv)
    if a.res is None:
        a.res = [1920, 1080] if a.gpu else [960, 540]
    if a.spp is None:
        a.spp = 256 if a.gpu else 32
    return a, argv


ARGS, _ARGV = parse_args()

if ARGS.masina == "sl63":
    # Rezerva veche: rulăm scriptul SL 63 neschimbat, cu aceleași argumente (fără --masina).
    sys.argv = sys.argv[:sys.argv.index("--") + 1] if "--" in sys.argv else sys.argv + ["--"]
    skip = False
    for a in _ARGV:
        if skip:
            skip = False
            continue
        if a == "--masina":
            skip = True
            continue
        sys.argv.append(a)
    runpy.run_path(os.path.join(HERE, "masina_sl63.py"), run_name="__main__")
    raise SystemExit(0)

# =============================================================================
# 1. Tabelele de piese (nume FBX -> rol).  Identificate prin material + poziție + randări
#    individuale (vezi docstring).  "mesh" = obiectul fără sufix.
# =============================================================================
def M_(*ids):
    return {("mesh" if i == "000" else "mesh." + i) for i in ids}


PIESE_STERSE = (
    # --- variante de caroserie care nu fac parte din setul GT 63 S facelift ---------------
    M_("168", "169", "170")              # 3 bări față alternative (stivuite sub mașină)
    | M_("164", "165", "167")            # bări spate alternative (164 = cea montată, fără difuzor)
    | M_("044")                          # acoperiș alternativ (panoramic negru), ridicat
    | M_("046")                          # plafonieră alcantara duplicată
    | M_("087", "089", "093", "095")     # faruri „dorest” (pre-facelift): carcasă + interior
    | M_("033", "035")                   # eleron activ ridicat + aripă fixă de carbon
    | M_("000")                          # inserție de bară spate (doar pentru varianta 165)
    | M_("018")                          # strat de semnalizare spate doar pe o parte
    | M_("003", "005")                   # alte 2 variante de jantă (păstrăm 004)
    | M_("031")                          # al doilea volan (păstrăm 030)
    | M_("117", "118", "119", "120",     # ornamente interioare: 5 variante suprapuse
         "123", "124", "125", "126",     #   (lemn, lemn2, negru lucios, carbon mat x2);
         "129", "130", "131", "132",     #   păstrăm varianta carbon „carbonMAT”
         "135", "136", "137", "138",
         "154", "155", "156", "157", "159")
    | M_("102")                          # ecranul de bord duplicat
    | M_("070", "071")                   # embleme „V8 BITURBO / 4MATIC” de pe aripi (mașina e electrică)
    | M_("001")                          # parbriz „glass_invisible” (coliziune BeamNG)
    | M_("049", "050", "051", "052", "053", "054", "055", "056", "057", "058")  # decaluri „rollcage”
    | M_("040")                          # cadru BeamNG fără rol
    # --- grupul motopropulsor termic --------------------------------------------------------
    | M_("111")                          # motorul V8 (capac, colectoare)
    | M_("081", "096", "097", "112", "113")  # bloc motor / accesorii BeamNG
    | M_("010", "011")                   # cutia de viteze + cutia de transfer 4MATIC
    | M_("115", "116")                   # arbori cardanici (în origine, nemontați)
    | M_("150", "151", "152")            # diferențial spate, diferențial față, carcasă
    | M_("006", "060", "061", "062", "063")  # ornamentele și ieșirile de evacuare (2 seturi)
    | M_("085", "108", "109", "110")     # țevile și tobele de evacuare
    | M_("105")                          # rezervorul de combustibil (sub bancheta spate)
    | M_("162", "163", "036", "066", "104", "172")  # piese din origine fără poziție (vase,
                                                    #   capace, pedală, oglindă duplicată)
)

# Variante păstrate dar care trebuie aduse în poziția montată (translație în coordonatele FBX).
# Valorile au fost măsurate pe profile (parbriz / lunetă / șine de plafon / linia aripilor)
# și verificate pe randări ortografice:
MUTARI = {
    "mesh.166": (0.0, 0.0, None),   # bara spate GT 63 S (difuzor cu lamele): dz = z_min(164) - z_min(166)
    "mesh.047": (0.0, 0.0, -0.330),  # acoperișul în culoarea caroseriei, cu trapă: pe șinele de plafon
    "mesh.037": (0.0, 0.0, +0.850),  # prag lateral dreapta (potrivire 2.2 mm mediană pe caroserie)
    "mesh.038": (0.0, 0.0, +0.850),  # prag lateral stânga
    "mesh.084": (0.0, 0.0, -0.312),  # capota închisă (linia aripilor + bara față + torpedo)
}

# Roțile: centrele (coordonate FBX) măsurate pe articulațiile homocinetice ale planetarelor
# (mesh.098 / mesh.099) și pe flanșele butucilor (mesh.082 / mesh.083).  Fața de montaj a
# jantei este x_local = 0 (măsurat), deci originea jantei se pune pe flanșă.
JANTA, ANVELOPA = "mesh.004", "mesh.012"
ROTI_FBX = {
    # cheie: (x flanșă, y ax, z ax)   (x>0 = stânga mașinii)
    "FS": (+0.730, -1.400, 0.330),
    "FD": (-0.730, -1.400, 0.330),
    "SS": (+0.745, +1.410, 0.330),
    "SD": (-0.745, +1.410, 0.330),
}
VOLAN = "mesh.030"       # volanul AMG (în origine în FBX): îl montăm pe coloana de direcție
VOLAN_POZ = (0.360, -0.215, 0.850)   # centrul volanului (FBX), șofer pe stânga (+X)
VOLAN_UNGHI = -62.0                  # rotație în jurul lui X (axa coloanei înclinată ~28°)

SCALA = 1.0395                       # 4.862 m (FBX) -> 5.054 m (X290 real)
Y_MIJLOC_FBX = 0.5 * (-1.400 + 1.410)  # centrul ampatamentului în FBX

# Nume lizibile (FBX -> scenă); restul primesc „piesa_###” / „suspensie_###” / „interior_###”
NUME = {
    "mesh.173": "caroserie", "mesh.171": "bara_fata", "mesh.166": "bara_spate",
    "mesh.084": "capota", "mesh.047": "plafon", "mesh.023": "haion", "mesh.034": "eleron",
    "mesh.106": "aripa_fata_dr", "mesh.107": "aripa_fata_st",
    "mesh.147": "usa_fata_dr", "mesh.148": "usa_fata_st",
    "mesh.145": "usa_spate_dr", "mesh.146": "usa_spate_st",
    "mesh.064": "oglinda_dr", "mesh.065": "oglinda_st", "mesh.078": "oglinda_interioara",
    "mesh.037": "prag_dr", "mesh.038": "prag_st",
    "mesh.002": "parbriz", "mesh.022": "luneta",
    "mesh.143": "geam_fata_dr", "mesh.144": "geam_fata_st",
    "mesh.141": "geam_spate_dr", "mesh.142": "geam_spate_st",
    "mesh.100": "grila_panamericana", "mesh.059": "suport_numar_fata",
    "mesh.092": "far_dr", "mesh.094": "far_st", "mesh.086": "far_dr_sticla", "mesh.088": "far_st_sticla",
    "mesh.090": "catadioptru_dr", "mesh.091": "catadioptru_st",
    "mesh.015": "stop_dr_sticla", "mesh.016": "stop_st_sticla", "mesh.017": "stop_dr",
    "mesh.019": "stop_st", "mesh.020": "stop_dr_led", "mesh.021": "stop_st_led",
    "mesh.174": "lamele_bara_spate",
    "mesh.149": "podea", "mesh.009": "aparatori_roti", "mesh.114": "compartiment_fata",
    "mesh.048": "radiatoare", "mesh.079": "traversa_fata", "mesh.008": "scut_motor",
    "mesh.098": "planetare_spate", "mesh.099": "planetare_fata",
    "mesh.082": "fuzete_spate", "mesh.083": "fuzete_fata",
    "mesh.026": "subcadru_spate", "mesh.027": "subcadru_fata",
    "mesh.028": "amortizoare_fata", "mesh.032": "arcuri_spate", "mesh.039": "amortizoare_spate",
    "mesh.025": "bara_stabilizatoare_fata", "mesh.024": "bara_stabilizatoare_spate",
    "mesh.029": "caseta_directie", "mesh.030": "volan",
    "mesh.041": "bancheta_spate", "mesh.042": "scaun_dr", "mesh.043": "scaun_st",
    "mesh.161": "plansa_bord", "mesh.080": "consola_habitaclu", "mesh.045": "plafoniera",
}
SUSPENSIE = M_("007", "013", "014", "024", "025", "026", "027", "028", "029", "032", "039",
               "067", "068", "069", "082", "083", "098", "099")
INTERIOR_OBJ = M_("030", "041", "042", "043", "045", "078", "080", "101", "103", "121", "122",
                  "127", "128", "133", "134", "139", "140", "153", "158", "160", "161")
STRUCTURA = M_("009", "114", "149", "048", "079", "008")   # „schelet” (X-ray: estompat)


# =============================================================================
# 2. Import + curățare + asamblare
# =============================================================================
def import_x290():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=FBX_PATH)
    objs = {o.name: o for o in bpy.data.objects}
    for o in list(objs.values()):
        if o.type != "MESH":
            bpy.data.objects.remove(o, do_unlink=True)
    objs = {n: o for n, o in objs.items() if n in bpy.data.objects}
    log(f"import: {len(objs)} obiecte mesh în FBX")
    # bara spate GT 63 S: aceeași poziție ca bara montată (164), doar coborâtă pe verticală
    zmin = lambda o: min((o.matrix_world @ v.co).z for v in o.data.vertices)
    MUTARI["mesh.166"] = (0.0, 0.0, zmin(objs["mesh.164"]) - zmin(objs["mesh.166"]))
    # coacem transformarea obiectului în geometrie (lucrăm în coordonatele FBX)
    for o in objs.values():
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix.Identity(4)
    for n, d in MUTARI.items():
        objs[n].data.transform(Matrix.Translation(d))
        log(f"  montat {n:9s} -> {NUME.get(n, n):12s} d=({d[0]:+.3f}, {d[1]:+.3f}, {d[2]:+.3f})")
    n_del = 0
    for n in sorted(PIESE_STERSE):
        if n in objs:
            bpy.data.objects.remove(objs.pop(n), do_unlink=True)
            n_del += 1
    log(f"curățare: {n_del} piese șterse, {len(objs)} păstrate")
    return objs


def build_wheels(objs):
    """4 roți (jantă + anvelopă + disc + etrier) din janta/anvelopa unică din origine."""
    rim, tyre = objs.pop(JANTA), objs.pop(ANVELOPA)
    disc_f, disc_r = make_disc(0.200), make_disc(0.190)
    out = {}
    for k, (x, y, z) in ROTI_FBX.items():
        stanga = x > 0
        # partea dreaptă: rotim 180° în jurul lui Z (fața jantei spre exterior, fără scară negativă)
        Rk = Matrix.Translation((x, y, z)) @ (Matrix.Identity(4) if stanga else
                                              Matrix.Rotation(math.pi, 4, "Z"))
        parts = {}
        for nm, src in (("janta", rim), ("anvelopa", tyre),
                        ("disc", disc_f if k[0] == "F" else disc_r)):
            me = src.data.copy() if isinstance(src, bpy.types.Object) else src.copy()
            me.transform(Rk)
            o = bpy.data.objects.new(f"{nm}_{k}", me)
            bpy.context.scene.collection.objects.link(o)
            parts[nm] = o
        # etrier: nu se rotește cu roata; poziționat spre spatele discului, ușor deasupra axei
        cal = make_caliper(0.200 if k[0] == "F" else 0.190)
        ang = math.radians(20.0)
        # etrierul e construit centrat pe +Z local; îl rotim în jurul axei roții (X) spre spatele
        # mașinii (FBX +Y).  Roțile din dreapta sunt rotite 180° în jurul lui Z (+y local = față),
        # deci acolo unghiul are semn opus.
        R_loc = Matrix.Rotation((-1 if stanga else 1) * (math.pi / 2 - ang), 4, "X")
        cal.transform(R_loc)
        cal.transform(Rk)
        o = bpy.data.objects.new(f"etrier_{k}", cal)
        bpy.context.scene.collection.objects.link(o)
        parts["etrier"] = o
        out[k] = parts
    bpy.data.objects.remove(rim, do_unlink=True)
    bpy.data.objects.remove(tyre, do_unlink=True)
    for me in (disc_f, disc_r):
        bpy.data.meshes.remove(me)
    return out


def make_disc(R):
    """Disc de frână ventilat (axa = X local, fața de montaj a butucului la x = 0).
    Discul: x ∈ [-0.057, -0.023] (în spatele spițelor: spițele încep la x ≥ 0.047 pe r ≤ 0.23),
    clopot (hat) până la flanșa butucului.  Găurile / canalele de ventilare = în material."""
    bm = bmesh.new()
    seg = 96

    def ring(r_in, r_out, x0, x1):
        # tub închis (inel gros) între r_in și r_out, de-a lungul lui X
        cs = []
        for (r, x) in ((r_in, x0), (r_out, x0), (r_out, x1), (r_in, x1)):
            cs.append([bm.verts.new((x, r * math.cos(2 * math.pi * i / seg),
                                     r * math.sin(2 * math.pi * i / seg))) for i in range(seg)])
        for a in range(4):
            b = (a + 1) % 4
            for i in range(seg):
                j = (i + 1) % seg
                bm.faces.new((cs[a][i], cs[a][j], cs[b][j], cs[b][i]))
    ring(0.118, R, -0.057, -0.023)          # discul (ventilat: canalele sunt în textură)
    ring(0.080, 0.122, -0.057, -0.045)      # flanșa de prindere a discului pe clopot
    ring(0.066, 0.088, -0.045, -0.002)      # clopotul
    me = bpy.data.meshes.new("disc_frana")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    me.set_sharp_from_angle(angle=math.radians(35))
    me.uv_layers.new()
    return me


def make_caliper(R):
    """Etrier monobloc cu 6 pistoane: segment de inel (în planul YZ, centrat pe +Y),
    îmbrăcând discul pe ambele fețe; teșit prin bevel la construcție."""
    bm = bmesh.new()
    a0, a1 = math.radians(-27), math.radians(27)
    n = 18
    r_in, r_out = R - 0.062, R + 0.026
    x_in, x_out = -0.092, 0.030     # spre interior / spre spițe (2 cm până la spițe)
    prof = [(r_in, x_in), (r_out, x_in), (r_out, x_out), (r_in + 0.028, x_out),
            (r_in + 0.028, -0.020), (r_in, -0.020)]   # profil în „C” (degajare pentru disc)
    rows = []
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        ca, sa = math.cos(a), math.sin(a)
        rows.append([bm.verts.new((x, r * sa, r * ca)) for r, x in prof])
    m = len(prof)
    for i in range(n):
        for k in range(m):
            k2 = (k + 1) % m
            bm.faces.new((rows[i][k], rows[i][k2], rows[i + 1][k2], rows[i + 1][k]))
    bm.faces.new(list(reversed(rows[0])))
    bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.calc_face_angle(0) > math.radians(50)],
                    offset=0.006, segments=3, affect="EDGES", profile=0.5)
    me = bpy.data.meshes.new("etrier")
    bm.to_mesh(me)
    bm.free()
    # muchiile teșite rămân netede, fețele plane rămân plane
    me.set_sharp_from_angle(angle=math.radians(35))
    me.uv_layers.new()
    return me


def place_steering_wheel(objs):
    o = objs.get(VOLAN)
    if not o:
        return
    M = Matrix.Translation(VOLAN_POZ) @ Matrix.Rotation(math.radians(VOLAN_UNGHI), 4, "X")
    o.data.transform(M)


def finalize(objs, wheels):
    """Coordonatele FBX -> scena: botul +X, stânga +Y, scara 1.0395, originea în centrul
    ampatamentului pe sol.  Grupează, denumește, setează originile roților."""
    R = (Matrix.Rotation(math.radians(90.0), 4, "Z") @ Matrix.Scale(SCALA, 4)
         @ Matrix.Translation((0.0, -Y_MIJLOC_FBX, 0.0)))
    car = bpy.data.collections.new("MASINA")
    bpy.context.scene.collection.children.link(car)
    root = bpy.data.objects.new("MASINA_ROOT", None)
    root.empty_display_type = "ARROWS"
    car.objects.link(root)

    def adopt(o, name):
        for c in list(o.users_collection):
            c.objects.unlink(o)
        car.objects.link(o)
        o.name = name
        o.data.name = name
        o.parent = root

    for n in sorted(objs):
        o = objs[n]
        o.data.transform(R)
        o["fbx"] = n
        if n in NUME:
            nm = NUME[n]
        elif n in SUSPENSIE:
            nm = "suspensie_" + n[-3:]
        elif n in INTERIOR_OBJ:
            nm = "interior_" + n[-3:]
        else:
            nm = "piesa_" + n[-3:]
        adopt(o, nm)
        o.data.validate()
    # roți: originea în centrul roții (pentru rotație în jurul axei Y)
    centres = {}
    for k, parts in wheels.items():
        x, y, z = ROTI_FBX[k]
        c = R @ Vector((x, y, z))
        centres[k] = c
        for nm, o in parts.items():
            o.data.transform(R)
            adopt(o, f"{nm}_{k}")
            o.data.transform(Matrix.Translation(-c))
            o.matrix_world = Matrix.Translation(c)
            o.parent = root
            o.matrix_parent_inverse = Matrix.Identity(4)
    bpy.context.view_layer.update()
    # sol: baza anvelopelor (+3 mm „apăsare” pentru pata de contact)
    zmin = min((o.matrix_world @ v.co).z for k in wheels for v in wheels[k]["anvelopa"].data.vertices)
    root.location.z = -zmin - 0.003
    bpy.context.view_layer.update()
    # măsurători pentru empties
    m = {}
    C = {k: root.matrix_world @ (c) for k, c in centres.items()}
    m["x_ax_fata"] = 0.5 * (C["FS"].x + C["FD"].x)
    m["x_ax_spate"] = 0.5 * (C["SS"].x + C["SD"].x)
    m["z_ax"] = sum(c.z for c in C.values()) / 4.0
    m["ampatament"] = m["x_ax_fata"] - m["x_ax_spate"]
    m["ecartament_fata"] = C["FS"].y - C["FD"].y          # între flanșele butucilor
    m["ecartament_spate"] = C["SS"].y - C["SD"].y
    m["raza_roata"] = 0.331 * SCALA
    allv = [o.matrix_world @ v.co for o in car.objects if o.type == "MESH" for v in o.data.vertices]
    for ax, i in (("lungime", 0), ("latime", 1), ("inaltime", 2)):
        m[ax] = max(v[i] for v in allv) - min(v[i] for v in allv)
    m["x_min"] = min(v.x for v in allv)
    m["x_max"] = max(v.x for v in allv)
    floor = [root.matrix_world @ v.co for v in bpy.data.objects["podea"].data.vertices]
    m["z_podea_jos"] = min(v.z for v in floor)
    for k, v in m.items():
        root[k] = round(float(v), 4)
    root["model"] = "Mercedes-AMG GT 63 S 4-Door Coupe (X290, facelift) - vehicul de referinta"
    log("dimensiuni: L=%.3f l=%.3f h=%.3f m, ampatament %.3f, ecartament (flanșe) %.3f/%.3f, "
        "R roată %.3f, podea z=%.3f" % (m["lungime"], m["latime"], m["inaltime"], m["ampatament"],
                                        m["ecartament_fata"], m["ecartament_spate"], m["raza_roata"],
                                        m["z_podea_jos"]))
    return root, m


# =============================================================================
# 3. Materiale (procedurale, PBR)
# =============================================================================
class NT:
    """Mic ajutor pentru construirea arborilor de noduri."""

    def __init__(self, mat):
        self.m = mat
        self.t = mat.node_tree
        self.n = self.t.nodes
        self.l = self.t.links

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
        b.inputs[k].default_value = (*v, 1.0) if isinstance(v, tuple) and len(v) == 3 else v
    return b


def output(nt, shader, x=800, y=0):
    o = nt.node("ShaderNodeOutputMaterial", x, y)
    nt.link(shader, o.inputs["Surface"])
    return o


def noise_bump(nt, b, scale, strength, distance=0.0005, detail=4.0, coord="Object", x=-400, y=-400,
               input_name="Normal"):
    tc = nt.node("ShaderNodeTexCoord", x - 600, y)
    n = nt.node("ShaderNodeTexNoise", x - 400, y)
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    nt.link(tc.outputs[coord], n.inputs["Vector"])
    bp = nt.node("ShaderNodeBump", x - 150, y)
    bp.inputs["Strength"].default_value = strength
    bp.inputs["Distance"].default_value = distance
    nt.link(n.outputs["Fac"], bp.inputs["Height"])
    nt.link(bp.outputs["Normal"], b.inputs[input_name])
    return n


def mat_simple(name, color, rough=0.5, metal=0.0, coat=0.0, coat_rough=0.03, spec=0.5,
               aniso=0.0, emis=None, es=0.0, bump=None, sheen=0.0):
    m = new_mat(name)
    nt = NT(m)
    b = principled(nt, **{"Base Color": color, "Roughness": rough, "Metallic": metal,
                          "Coat Weight": coat, "Coat Roughness": coat_rough,
                          "Specular IOR Level": spec, "Anisotropic": aniso})
    if sheen:
        b.inputs["Sheen Weight"].default_value = sheen
        b.inputs["Sheen Roughness"].default_value = 0.5
    if emis:
        b.inputs["Emission Color"].default_value = (*emis, 1)
        b.inputs["Emission Strength"].default_value = es
    if bump:
        noise_bump(nt, b, *bump)
    output(nt, b.outputs[0])
    return m


# ---- vopseaua auto stratificată --------------------------------------------
PAINTS = {
    # Gri grafit „magno” (satinat) ca în 2.webp: bază metalică închisă cu fulgi fini;
    # lacul satinat (rugozitate mare) dă reflexiile largi și moi, fără oglindiri dure.
    "grafit": dict(base=(0.042, 0.043, 0.046), metal=0.60, rough=0.42, flake=0.14,
                   flake_col=(0.095, 0.098, 0.104), coat=1.0, coat_rough=0.30, scale=1500.0),
    # Alb mat „magno” ca în 3.webp: bază albă dielectrică, perle fine, lac satinat.
    "alb": dict(base=(0.74, 0.75, 0.76), metal=0.0, rough=0.48, flake=0.05,
                flake_col=(0.84, 0.85, 0.87), coat=1.0, coat_rough=0.32, scale=1500.0),
}


def mat_paint(preset):
    """Vopsea stratificată: bază (metalizată / perlată) + fulgi Voronoi cu normale perturbate
    + lac (Coat) satinat.  Fulgii sunt în coordonate obiect (~0.7 mm)."""
    P = PAINTS[preset]
    m = new_mat("MAT_vopsea_" + preset)
    nt = NT(m)
    b = principled(nt, 400, 0)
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


def mat_thin_glass(name, tint, refl=1.0, rough=0.0, shadow_tint=None):
    """Sticlă subțire (fără refracție): Transparent(tint) + reflexie Fresnel.
    Fresnel-ul e calculat cu aproximarea Schlick pe |N·I| (F0 = 0.04, sticlă n = 1.52), deci
    NU depinde de orientarea normalelor: nodul Fresnel standard trece pe 1/IOR pe fețele
    văzute din spate (multe geamuri din FBX au normalele spre interior) și dă reflexie totală
    (geamuri albe ca o oglindă a cerului)."""
    m = new_mat(name)
    nt = NT(m)
    geo = nt.node("ShaderNodeNewGeometry", -1100, 300)
    dot = nt.node("ShaderNodeVectorMath", -900, 300, operation="DOT_PRODUCT")
    nt.link(geo.outputs["Normal"], dot.inputs[0])
    nt.link(geo.outputs["Incoming"], dot.inputs[1])
    c = nt.math("ABSOLUTE", dot.outputs["Value"], None, -750, 300)
    k = nt.math("POWER", nt.math("SUBTRACT", 1.0, c, -650, 300, clamp=True), 5.0, -550, 300)
    f = nt.math("MULTIPLY_ADD", k, 0.96, -450, 300)      # 0.04 + 0.96 (1 - cos)^5
    f.node.inputs[2].default_value = 0.04
    fr = nt.node("ShaderNodeMath", -350, 300, operation="MINIMUM")
    nt.link(f, fr.inputs[0])
    fr.inputs[1].default_value = 1.0
    tr = nt.node("ShaderNodeBsdfTransparent", -400, 50)
    tr.inputs["Color"].default_value = (*tint, 1)
    gl = nt.node("ShaderNodeBsdfGlossy", -400, -100)
    gl.inputs["Roughness"].default_value = rough
    gl.inputs["Color"].default_value = (refl, refl, refl, 1)
    mx = nt.node("ShaderNodeMixShader", -100, 100)
    nt.link(fr.outputs[0], mx.inputs[0])
    nt.link(tr.outputs[0], mx.inputs[1])
    nt.link(gl.outputs[0], mx.inputs[2])
    output(nt, mx.outputs[0], 200)
    m.blend_method = "BLEND"
    return m


def mat_invisible(name):
    m = new_mat(name)
    nt = NT(m)
    tr = nt.node("ShaderNodeBsdfTransparent", 0, 0)
    output(nt, tr.outputs[0], 200)
    return m


def mat_carbon(name, coat=1.0, rough=0.35):
    """Fibră de carbon twill 2x2 (aprox.): tablă de șah în coordonate obiect, cu culoare și
    rugozitate alternante + bump fin; lac lucios deasupra."""
    m = new_mat(name)
    nt = NT(m)
    b = principled(nt, 400, 0, **{"Coat Weight": coat, "Coat Roughness": 0.03, "Metallic": 0.15})
    tc = nt.node("ShaderNodeTexCoord", -1200, 0)
    rot = nt.node("ShaderNodeMapping", -1000, 0)
    rot.inputs["Rotation"].default_value = (0.0, 0.0, math.radians(45))
    nt.link(tc.outputs["Object"], rot.inputs["Vector"])
    ck = nt.node("ShaderNodeTexChecker", -750, 100)
    ck.inputs["Scale"].default_value = 160.0
    ck.inputs["Color1"].default_value = (0.022, 0.022, 0.024, 1)
    ck.inputs["Color2"].default_value = (0.006, 0.006, 0.007, 1)
    nt.link(rot.outputs[0], ck.inputs["Vector"])
    nt.link(ck.outputs["Color"], b.inputs["Base Color"])
    mr = nt.node("ShaderNodeMapRange", -450, -100)
    mr.inputs["To Min"].default_value = rough
    mr.inputs["To Max"].default_value = rough + 0.2
    nt.link(ck.outputs["Fac"], mr.inputs["Value"])
    nt.link(mr.outputs["Result"], b.inputs["Roughness"])
    b.inputs["Anisotropic"].default_value = 0.5
    output(nt, b.outputs[0], 750)
    return m


def mat_rotor():
    """Disc de frână: oțel prelucrat, striații concentrice (anizotrop radial) +
    3 rânduri de găuri decalate (24 / rând) desenate procedural în coordonate obiect."""
    m = new_mat("MAT_disc_frana")
    nt = NT(m)
    b = principled(nt, 500, 0, **{"Metallic": 1.0, "Roughness": 0.32, "Anisotropic": 0.75})
    tc = nt.node("ShaderNodeTexCoord", -1600, 0)
    sep = nt.node("ShaderNodeSeparateXYZ", -1400, 0)
    nt.link(tc.outputs["Object"], sep.inputs[0])
    # Obiectul discului: axa roții = Y global, dar geometria locală are axa pe X/Y după rotație;
    # folosim distanța față de axa obiectului în planul perpendicular pe axa Y a scenei.
    r = nt.math("SQRT", nt.math("ADD", nt.math("MULTIPLY", sep.outputs["X"], sep.outputs["X"], -1200, 100),
                                nt.math("MULTIPLY", sep.outputs["Z"], sep.outputs["Z"], -1200, -50), -1050, 0),
                None, -900, 0)
    ang = nt.math("ARCTAN2", sep.outputs["Z"], sep.outputs["X"], -1050, -200)
    holes = None
    R0 = 0.200 * SCALA
    for i, rr in enumerate((0.150, 0.168, 0.186)):
        rr *= SCALA
        a = nt.math("MULTIPLY", ang, 24 / (2 * math.pi), -850, -200 - 120 * i)
        a = nt.math("ADD", a, i / 3.0, -750, -200 - 120 * i)
        fr = nt.math("FRACT", a, None, -650, -200 - 120 * i)
        da = nt.math("MULTIPLY", nt.math("SUBTRACT", fr, 0.5, -550, -200 - 120 * i),
                     2 * math.pi * rr / 24, -450, -200 - 120 * i)
        dr = nt.math("SUBTRACT", r, rr, -550, -260 - 120 * i)
        d = nt.math("SQRT", nt.math("ADD", nt.math("MULTIPLY", da, da, -350, -200 - 120 * i),
                                    nt.math("MULTIPLY", dr, dr, -350, -260 - 120 * i), -250, -200 - 120 * i),
                    None, -150, -200 - 120 * i)
        h = nt.math("LESS_THAN", d, 0.0045, -50, -200 - 120 * i)
        holes = h if holes is None else nt.math("MAXIMUM", holes, h, 50, -200 - 120 * i)
    # doar pe fața de frecare (r între 0.125 și R0)
    band = nt.math("MULTIPLY", nt.math("GREATER_THAN", r, 0.125 * SCALA, 0, 100),
                   nt.math("LESS_THAN", r, R0 - 0.004, 0, 0), 120, 50)
    holes = nt.math("MULTIPLY", holes, band, 220, -200)
    mx = nt.node("ShaderNodeMix", 300, 200, data_type="RGBA")
    nt.link(holes, mx.inputs["Factor"])
    mx.inputs["A"].default_value = (0.42, 0.42, 0.43, 1)
    mx.inputs["B"].default_value = (0.01, 0.01, 0.01, 1)
    nt.link(mx.outputs["Result"], b.inputs["Base Color"])
    mr = nt.node("ShaderNodeMix", 300, -50, data_type="FLOAT")
    nt.link(holes, mr.inputs["Factor"])
    mr.inputs["A"].default_value = 0.30
    mr.inputs["B"].default_value = 0.9
    nt.link(mr.outputs["Result"], b.inputs["Roughness"])
    tg = nt.node("ShaderNodeTangent", 200, -400, direction_type="RADIAL", axis="Y")
    nt.link(tg.outputs[0], b.inputs["Tangent"])
    output(nt, b.outputs[0], 800)
    return m


def mat_lamp(name, color, strength, lens=(0.0, 0.0, 0.0), rough=0.15):
    """LED / lampă: corp emisiv (culoare saturată) cu o reflexie de lentilă deasupra."""
    m = new_mat(name)
    nt = NT(m)
    b = principled(nt, **{"Base Color": lens, "Roughness": rough, "Emission Color": color,
                          "Emission Strength": strength, "Coat Weight": 1.0, "Coat Roughness": 0.02})
    output(nt, b.outputs[0])
    m["emisiv"] = 1
    return m


def mat_xray_shell(name, edge_col=(0.02, 0.62, 1.0), edge=0.55, frost=0.010, gloss=0.22,
                   body=(0.55, 0.75, 0.90)):
    """Înveliș „sticlă înghețată” cu muchie cyan (Facing).  Reflexia lucioasă se ia doar din
    mediu (luminile studioului sunt ascunse pentru glossy în X-ray: fără pete albe)."""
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
    df.inputs["Color"].default_value = (*body, 1)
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


# Tabelul de materiale: prefix / nume de material FBX -> cheia materialului nostru.
# Ordinea contează (prima potrivire câștigă); comparația e pe numele exact sau pe prefix + "*".
MAT_RULES = [
    ("gtishka_body", "VOPSEA"),
    ("gtishka_glass_int", "invizibil"), ("gtishka_glass_tinted_int", "invizibil"),
    ("gtishka_glass_tinted", "geam_fumuriu"), ("gtishka_glass", "geam_clar"),
    ("gtishka_glassmat", "plastic_interior"),
    ("gtishka_headlightmesh_glass", "lentila_far"), ("gtishka_headglass", "sticla_lampa"),
    ("gtishka_RearstekloBlack", "sticla_stop"),
    ("gtishka_headlightmesh_running_*", "drl_far"), ("gtishka_headlightmesh", "far_interior"),
    ("gtishka_reflik", "chihlimbar_stins"), ("gtishka_tailsignal_*", "chihlimbar_stins"),
    ("gtishka_signal*", "chihlimbar_stins"), ("signal_*", "ecran_negru"),
    ("gtishka_stop", "stop_aprins"), ("gtishka_drl", "stop_drl"), ("gtishka_brake", "stop_frana"),
    ("gtishka_chmsl", "stop_frana"), ("gtishka_red", "rosu_lentila"), ("gtishka_BLACKred", "rosu_inchis"),
    ("gtishka_reflector", "rosu_lentila"), ("gtishka_refract", "rosu_lentila"),
    ("gtishka_reverselight", "lentila_alba"), ("gtishka_chlm", "lumina_numar"),
    ("gtishka_rearChrome", "crom"), ("gtishka_chromeMAT", "aluminiu_satinat"),
    ("gtishka_chromeDASH", "aluminiu_interior"), ("gtishka_chromeDOOR", "aluminiu_interior"),
    ("gtishka_chromeSEAT", "aluminiu_interior"), ("gtishka_chromeSALON", "aluminiu_interior"),
    ("gtishka_chromeSTEER", "aluminiu_interior"), ("gtishka_intAluminium_steer", "aluminiu_interior"),
    ("gtishka_intButtonsAluminium", "aluminiu_interior"),
    ("gtishka_chrome", "crom"), ("gtishka_logo*", "crom"), ("gtishka_4matic", "crom"),
    ("gtishka_miniblack*", "negru_lucios"), ("gtishka_intglan", "negru_lucios"),
    ("gtishka_central_console", "negru_lucios"), ("gtishka_intPlasticDkGlossy_steer", "negru_lucios"),
    ("gtishka_cam", "negru_lucios"),
    ("gtishka_carbonMAT*", "carbon_mat"), ("gtishka_carbon", "carbon"),
    ("gtishka_black", "negru_satin"), ("gtishka_nakleiki", "negru_satin"), ("subiyar", "negru_satin"),
    ("gtishka_plastik", "plastic_texturat"), ("gtishka_grill", "plastic_texturat"),
    ("gtishka_dno*", "podea"), ("etk_common_acc", "podea"),
    ("gtishka_tire", "anvelopa"), ("gtishka_zapekwheel2", "janta_B"), ("gtishka_zapekwheel", "janta_A"),
    ("mirror_cx", "oglinda"), ("gls_*", "oglinda"), ("frame", "negru_satin"),
    ("etk800_interior", "plastic_interior"), ("etk800", "suspensie"),
    ("gtishka_leather_white", "piele_gri"), ("gtishka_leather*", "piele"),
    ("gtishka_intLeather*", "piele"), ("gtishka_perf", "piele"),
    ("gtishka_alcantara*", "alcantara"), ("gtishka_stitch", "cusatura"),
    ("gtishka_carpet", "mocheta"), ("gtishka_belt", "centura"),
    ("gtishka_gauges_screen", "ecran"), ("gtishka_gauge_screen_AMG", "ecran"),
    ("vivace_gps_screen", "ecran"),
    ("abs", "ecran_negru"), ("esc", "ecran_negru"), ("tcs", "ecran_negru"), ("checkengine", "ecran_negru"),
    ("highbeam", "ecran_negru"), ("lowbeam", "ecran_negru"), ("lowpressure", "ecran_negru"),
    ("parkingbrake", "ecran_negru"), ("decals_gauges_gtishka", "ecran_negru"),
    # sloturi rămase fără fețe pe piesele păstrate (resturi BeamNG)
    ("glass_invisible", "invizibil"), ("rollcage", "negru_satin"),
    ("bastion_engine", "suspensie"), ("etk_engine_i6", "suspensie"),
    ("gtishka_*", "plastic_interior"),   # restul (butoane, detalii, difuzoare, pedale ...)
]

# Categorii pentru modul X-ray
GLASS_MATS = {"geam_fumuriu", "geam_clar", "sticla_lampa", "sticla_stop", "lentila_far", "oglinda"}
INTERIOR_MATS = {"piele", "piele_gri", "alcantara", "cusatura", "mocheta", "centura", "ecran",
                 "ecran_negru", "plastic_interior", "aluminiu_interior", "carbon_mat"}


def rule_for(name):
    for pat, key in MAT_RULES:
        if pat.endswith("*"):
            if name.startswith(pat[:-1]):
                return key
        elif name == pat:
            return key
    return None


def build_materials():
    S = mat_simple
    M = {}
    M["invizibil"] = mat_invisible("MAT_invizibil")
    M["geam_clar"] = mat_thin_glass("MAT_geam_clar", (0.70, 0.74, 0.73))
    M["geam_fumuriu"] = mat_thin_glass("MAT_geam_fumuriu", (0.16, 0.17, 0.18))
    M["sticla_lampa"] = mat_thin_glass("MAT_sticla_lampa", (0.96, 0.96, 0.96))
    M["lentila_far"] = mat_thin_glass("MAT_lentila_far", (0.75, 0.82, 0.95))
    M["sticla_stop"] = mat_thin_glass("MAT_sticla_stop", (0.30, 0.05, 0.05))
    M["crom"] = S("MAT_crom", (0.90, 0.90, 0.91), 0.045, 1.0)
    M["aluminiu_satinat"] = S("MAT_aluminiu_satinat", (0.80, 0.81, 0.82), 0.22, 1.0, aniso=0.6)
    M["aluminiu_interior"] = S("MAT_aluminiu_periat", (0.72, 0.73, 0.74), 0.28, 1.0, aniso=0.8)
    M["negru_lucios"] = S("MAT_negru_lucios", (0.006, 0.006, 0.007), 0.10, 0.0, coat=1.0, coat_rough=0.02)
    M["negru_satin"] = S("MAT_negru_satin", (0.012, 0.012, 0.013), 0.45)
    M["plastic_texturat"] = S("MAT_plastic_texturat", (0.016, 0.016, 0.017), 0.62,
                              bump=(900.0, 0.15, 0.0003))
    M["carbon"] = mat_carbon("MAT_carbon")
    M["carbon_mat"] = mat_carbon("MAT_carbon_mat", coat=0.25, rough=0.45)
    M["podea"] = S("MAT_podea", (0.025, 0.025, 0.026), 0.7)
    M["suspensie"] = S("MAT_suspensie", (0.20, 0.20, 0.21), 0.42, 0.85, bump=(300.0, 0.08, 0.0005))
    M["anvelopa"] = S("MAT_anvelopa", (0.020, 0.020, 0.021), 0.86, spec=0.35,
                      bump=(1400.0, 0.12, 0.0003))
    # Janta cu spițe în cruce: A = fața spițelor (negru metalizat lucios, ca în 2/3.webp),
    # B = butucul / interiorul barilului (gri închis satinat).
    M["janta_A"] = S("MAT_janta_fata", (0.010, 0.010, 0.011), 0.30, 0.25, coat=1.0, coat_rough=0.05)
    M["janta_B"] = S("MAT_janta_interior", (0.018, 0.018, 0.019), 0.40, 0.35, coat=0.5, coat_rough=0.10)
    M["disc"] = mat_rotor()
    M["etrier"] = S("MAT_etrier", (0.78, 0.50, 0.015), 0.30, 0.0, coat=1.0, coat_rough=0.06)
    M["oglinda"] = S("MAT_oglinda", (0.85, 0.85, 0.85), 0.02, 1.0)
    # lămpi (intensități „sănătoase”: se văd aprinse dar nu ard în alb după AgX)
    M["drl_far"] = mat_lamp("MAT_drl_far", (0.86, 0.93, 1.0), 9.0, lens=(0.6, 0.6, 0.62))
    M["far_interior"] = S("MAT_far_interior", (0.10, 0.10, 0.11), 0.18, 0.9)
    M["stop_aprins"] = mat_lamp("MAT_stop_aprins", (1.0, 0.012, 0.008), 4.0, lens=(0.25, 0.0, 0.0))
    M["stop_drl"] = mat_lamp("MAT_stop_drl", (1.0, 0.02, 0.012), 7.0, lens=(0.3, 0.0, 0.0))
    # frâna + stopul central (CHMSL) sunt stinse (mașina stă pe loc): doar lentilă roșie închisă
    M["stop_frana"] = mat_lamp("MAT_stop_frana", (1.0, 0.015, 0.01), 0.0, lens=(0.12, 0.004, 0.003))
    M["rosu_lentila"] = S("MAT_rosu_lentila", (0.30, 0.005, 0.004), 0.08, coat=1.0)
    M["rosu_inchis"] = S("MAT_rosu_inchis", (0.05, 0.003, 0.003), 0.15, coat=1.0)
    M["chihlimbar_stins"] = S("MAT_chihlimbar_stins", (0.30, 0.10, 0.01), 0.12, coat=1.0)
    M["lentila_alba"] = S("MAT_lentila_alba", (0.6, 0.6, 0.6), 0.1, coat=1.0)
    M["lumina_numar"] = mat_lamp("MAT_lumina_numar", (1.0, 0.95, 0.9), 0.8)
    # habitaclu: negru Nappa / alcantara, cusături gri, ecrane discrete
    M["piele"] = S("MAT_piele", (0.020, 0.020, 0.021), 0.48, sheen=0.2, bump=(2500.0, 0.25, 0.0002))
    M["piele_gri"] = S("MAT_piele_gri", (0.20, 0.20, 0.21), 0.5, sheen=0.2)
    M["alcantara"] = S("MAT_alcantara", (0.025, 0.025, 0.027), 0.95, sheen=0.6)
    M["cusatura"] = S("MAT_cusatura", (0.25, 0.25, 0.26), 0.7)
    M["mocheta"] = S("MAT_mocheta", (0.015, 0.015, 0.016), 1.0, sheen=0.4)
    M["centura"] = S("MAT_centura", (0.02, 0.02, 0.022), 0.75)
    M["plastic_interior"] = S("MAT_plastic_interior", (0.022, 0.022, 0.024), 0.55)
    M["ecran"] = mat_lamp("MAT_ecran", (0.35, 0.55, 0.9), 0.6, lens=(0.0, 0.0, 0.0), rough=0.05)
    M["ecran_negru"] = S("MAT_ecran_negru", (0.003, 0.003, 0.004), 0.05, coat=1.0)
    paints = {k: mat_paint(k) for k in PAINTS}
    xr = {
        "shell": mat_xray_shell("MAT_xray_invelis"),
        "glass": mat_xray_shell("MAT_xray_geam", edge=0.22, frost=0.003, gloss=0.30),
        # interiorul / structura: estompate, fără emisie proprie (fără „flăcări” albe)
        "interior": mat_xray_shell("MAT_xray_interior", edge_col=(0.04, 0.20, 0.42), edge=0.10,
                                   frost=0.004, gloss=0.0, body=(0.20, 0.30, 0.40)),
    }
    return M, paints, xr


# starea originală a sloturilor: (obiect, index slot, cheie material, nume FBX)
SLOTS = []


def record_slots(car_objs):
    unknown = set()
    for o in car_objs:
        if o.type != "MESH":
            continue
        for i, s in enumerate(o.material_slots):
            nm = s.material.name if s.material else ""
            nm = nm.split(".")[0] if nm[-4:-3] == "." else nm
            if o.name.startswith("disc_"):
                key = "disc"
            elif o.name.startswith("etrier_"):
                key = "etrier"
            else:
                key = rule_for(nm)
            if key is None:
                unknown.add(nm)
                key = "plastic_interior"
            SLOTS.append((o.name, i, key))
    if unknown:
        log("ATENȚIE materiale nemapate (-> plastic_interior): %s" % sorted(unknown))


def apply_look(look, M, paints, xr):
    """look ∈ grafit | alb | xray.  Reasignează materialele pe sloturi."""
    root = bpy.data.objects["MASINA_ROOT"]
    root["aspect"] = look
    for oname, i, key in SLOTS:
        o = bpy.data.objects[oname]
        real = paints["grafit" if look == "xray" else look] if key == "VOPSEA" else M[key]
        if look == "xray":
            is_mech = (o.get("fbx") in SUSPENSIE or oname.startswith(("janta_", "anvelopa_", "disc_",
                                                                        "etrier_")))
            if is_mech:
                mat = real
            elif o.get("fbx") in STRUCTURA or o.get("fbx") in INTERIOR_OBJ or key in INTERIOR_MATS:
                mat = xr["interior"]
            elif key in GLASS_MATS or key == "invizibil":
                mat = xr["glass"] if key != "invizibil" else M["invizibil"]
            else:
                mat = xr["shell"]
        else:
            mat = real
        o.material_slots[i].material = mat
    for o in bpy.data.collections["MASINA"].objects:
        if o.type != "MESH":
            continue
        mech = o.get("fbx") in SUSPENSIE or o.name.startswith(("janta_", "anvelopa_", "disc_", "etrier_"))
        o.visible_shadow = not (look == "xray" and not mech)


def assign_initial_slots(car_objs):
    """Discurile / etrierele noi primesc un slot de material."""
    for o in car_objs:
        if o.type == "MESH" and not o.material_slots:
            o.data.materials.append(None)


# =============================================================================
# 4. Empties de poziționare pentru grupul motopropulsor (măsurate din roți)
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
    # Motor față: pe axa roților din față, centrat; ieșiri spre planetare prin reductorul 1:4.
    emp("POS_motor_fata", (m["x_ax_fata"], 0.0, z), "SPHERE", 0.21,
        rol="YASA YM720 + reductor planetar 1:4 (punte fata)", axa="Y",
        diametru_m=0.42, ampatament=m["ampatament"], ecartament=m["ecartament_fata"])
    # Motoare spate (unul pe roată): pe axa punții spate, decalate lateral ±0.24 m, astfel încât
    # reductorul + flanșa + planetarul scurt să încapă până la butuc.
    off = 0.24
    for nm, s in (("POS_motor_spate_st", +1), ("POS_motor_spate_dr", -1)):
        emp(nm, (m["x_ax_spate"], s * off, z), "SPHERE", 0.21,
            rol="YASA YM720 + reductor planetar 1:4 (roata spate %s)" % ("stanga" if s > 0 else "dreapta"),
            axa="Y", diametru_m=0.42, ecartament=m["ecartament_spate"])
    # Pachetul de podea: între punți (0.50 m liber în spatele axei față și 0.52 m în fața axei
    # spate pentru motoare / subcadre), lățimea = ecartament - 0.30 m, de la 0.11 m la
    # 0.27 m de la sol (podeaua X290 e la z ≈ 0.24 m; pachetul o înlocuiește).
    x0 = m["x_ax_spate"] + 0.52
    x1 = m["x_ax_fata"] - 0.50
    w = min(m["ecartament_fata"], m["ecartament_spate"]) - 0.30
    z0, z1 = 0.11, 0.27
    L, H = x1 - x0, z1 - z0
    emp("POS_pachet", ((x0 + x1) / 2, 0.0, (z0 + z1) / 2), "CUBE", 1.0,
        scale=(L / 2, w / 2, H / 2), rol="pachet 190s31p Molicel P50B (19 module 10s31p)",
        lungime_m=round(L, 3), latime_m=round(w, 3), inaltime_m=round(H, 3),
        volum_l=round(L * w * H * 1000, 1), z_jos_m=z0, z_sus_m=z1)
    log("POS_pachet: %.2f x %.2f x %.2f m (%.0f L)" % (L, w, H, L * w * H * 1000))
    return coll


# =============================================================================
# 5. Studiouri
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
    """Lumină de arie.  only_car=True -> light linking: luminează doar mașina."""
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
    """Asfalt / epoxy închis, semi-lucios, cu variație de rugozitate și micro-relief."""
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
    b = principled(nt, 300, 0, **{"Base Color": (0.006, 0.006, 0.007), "Roughness": 0.16})
    tc = nt.node("ShaderNodeTexCoord", -1100, 0)
    n1 = nt.node("ShaderNodeTexNoise", -850, -100)
    n1.inputs["Scale"].default_value = 0.6
    nt.link(tc.outputs["Object"], n1.inputs["Vector"])
    rr = nt.node("ShaderNodeMapRange", -600, -100)
    rr.inputs["To Min"].default_value = 0.10
    rr.inputs["To Max"].default_value = 0.26
    nt.link(n1.outputs["Fac"], rr.inputs["Value"])
    nt.link(rr.outputs["Result"], b.inputs["Roughness"])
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
    bm = bmesh.new()
    s = -1.0 if flip else 1.0
    prof = [(0.00, 0.47), (0.04, 0.50), (0.075, 0.555), (0.05, 0.60), (0.04, 0.62),
            (0.05, 0.64), (0.075, 0.685), (0.04, 0.74), (0.00, 0.77)]
    n = len(prof)
    v0 = [bm.verts.new((x0, y + s * py, pz)) for py, pz in prof]
    v1 = [bm.verts.new((x1, y + s * py, pz)) for py, pz in prof]
    for i in range(n - 1):
        bm.faces.new((v0[i], v0[i + 1], v1[i + 1], v1[i]))
    x = x0 + 0.6
    while x < x1:
        bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((x, y + s * 0.13, 0.36)) @
                              Matrix.Diagonal((0.08, 0.12, 0.72, 1.0)))
        x += 2.0
    me = bpy.data.meshes.new("parapet")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("STUDIO_parapet", me)
    me.materials.append(mat)
    mod = o.modifiers.new("solid", "SOLIDIFY")
    mod.thickness = 0.004
    mod2 = o.modifiers.new("bevel", "BEVEL")
    mod2.width = 0.003
    mod2.segments = 1
    coll.objects.link(o)
    return o


def cam_basis(cam):
    cl, ct = Vector(CAMS[cam][0]), Vector(CAMS[cam][1])
    d = ct - cl
    d.z = 0
    d.normalize()
    right = d.cross(Vector((0, 0, 1)))
    return cl, d, right


def build_studio_tunel():
    """Studioul din 3.webp: spațiu negru, lămpi liniare suspendate care se pierd în adâncime,
    asfalt închis semi-lucios, linii albe de parcare, parapet, lumini de contur."""
    coll = bpy.data.collections.new("STUDIO_tunel")
    bpy.context.scene.collection.children.link(coll)
    make_plane("STUDIO_tunel_podea", 60.0, (0, 0, 0), mat_asphalt(), coll)
    lane = mat_lane_paint()
    for i, y in enumerate((1.55, -1.55)):
        make_plane("STUDIO_marcaj_%d" % i, 1, (-0.6, y, 0.0015), lane, coll, sx=6.8, sy=0.13)
    steel = mat_simple("MAT_otel_zincat", (0.55, 0.56, 0.58), 0.38, 1.0)
    # parapetul: în spatele mașinii, de partea opusă camerei-erou (stânga cadrului în 3.webp)
    cl, d, right = cam_basis("erou_34")
    side = 1.0 if cl.y < 0 else -1.0
    build_guardrail(coll, steel, -16.0, 7.5, side * 4.6, flip=side < 0)
    # Lămpi liniare suspendate în stânga-sus a cadrului CAM_erou_34, care se pierd în adâncime
    ang = math.atan2(right.y, right.x)
    for i in range(7):
        p = cl + d * (5.4 + 3.2 * i) - right * (2.4 + 0.45 * i)
        area("STRIP_%d" % i, coll, (p.x, p.y, 3.0), (0, 0, ang), 1.7, 0.06, 14.0,
             color=(1.0, 0.98, 0.95), spread=180.0, camera=True)
    # benzi lungi deasupra mașinii (invizibile în cameră): liniile de reflexie pe capotă / plafon
    for i, y in enumerate((-0.55, 0.55)):
        area("STRIP_sus_%d" % i, coll, (0.2, y, 2.9), (0, 0, 0), 4.8, 0.10, 9.0,
             spread=60.0, only_car=True)
    # cheie: softbox mare deasupra (gradientul moale de pe capotă / plafon + bazin pe asfalt)
    area("KEY_sus", coll, (0.8, side * 0.3, 3.6), (0, 0, 0), 3.6, 1.8, 55.0, spread=55.0)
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
    sp.location = (2.8, -side * 2.3, 5.5)
    aim(sp, (1.7, -side * 1.4, 0.0))
    sp.light_linking.receiver_collection = rx
    coll.objects.link(sp)
    # panou lateral mare pe partea camerei (reflexie moale pe uși)
    o = area("FILL_flanc", coll, (0.0, -side * 4.8, 1.2), (0, 0, 0), 6.0, 1.4, 18.0, spread=70.0,
             only_car=True)
    aim(o, (0.0, 0, 0.6))
    for sgn in (+1, -1):
        o = area("RIM_spate_%s" % ("st" if sgn > 0 else "dr"), coll, (-4.8, sgn * 3.0, 1.6), (0, 0, 0),
                 0.25, 2.2, 14.0, spread=50.0, only_car=True)
        aim(o, (-0.5, 0, 0.7))
    o = area("RIM_sus_spate", coll, (-3.7, side * 1.0, 3.0), (0, 0, 0), 2.5, 0.3, 18.0, spread=50.0,
             only_car=True)
    aim(o, (0.0, -side * 0.3, 1.0))
    o = area("KICK_fata", coll, (5.6, -side * 1.8, 0.5), (0, 0, 0), 1.8, 0.4, 6.0, spread=60.0,
             only_car=True)
    aim(o, (1.8, 0, 0.4))
    return coll


def build_studio_negru():
    """Studio negru „infinit”: podea neagră lucioasă cu atenuare, softbox sus, benzi de contur."""
    coll = bpy.data.collections.new("STUDIO_negru")
    bpy.context.scene.collection.children.link(coll)
    make_plane("STUDIO_negru_podea", 60.0, (0, 0, 0), mat_black_floor(), coll)
    area("N_KEY_sus", coll, (0.0, 0.0, 3.8), (0, 0, 0), 4.8, 2.2, 70.0, spread=60.0)
    for i, y in enumerate((-1.0, 1.0)):
        area("N_STRIP_%d" % i, coll, (0.0, y, 3.1), (0, 0, 0), 5.8, 0.12, 14.0, spread=70.0,
             only_car=True)
    for sgn in (+1, -1):
        o = area("N_RIM_%s" % ("st" if sgn > 0 else "dr"), coll, (-4.0, sgn * 3.6, 1.3), (0, 0, 0),
                 0.3, 2.4, 16.0, spread=50.0, only_car=True)
        aim(o, (-0.4, 0, 0.6))
        o = area("N_SIDE_%s" % ("st" if sgn > 0 else "dr"), coll, (0.8, sgn * 5.0, 1.0), (0, 0, 0),
                 5.4, 1.4, 20.0, spread=70.0, only_car=True)
        aim(o, (0.4, 0, 0.6))
    o = area("N_KICK_fata", coll, (5.4, 0.0, 0.5), (0, 0, 0), 2.0, 0.5, 10.0, spread=60.0,
             only_car=True)
    aim(o, (1.6, 0, 0.4))
    # Doar pentru X-ray: două lumini de contur legate (light linking) EXCLUSIV de roți, frâne și
    # suspensie -> jantele / anvelopele capătă reflexii fără ca învelișul transparent să le vadă.
    rx = bpy.data.collections.new("RX_roti_suspensie")
    for o in bpy.data.collections["MASINA"].objects:
        if o.type == "MESH" and (o.get("fbx") in SUSPENSIE or
                                 o.name.startswith(("janta_", "anvelopa_", "disc_", "etrier_"))):
            rx.objects.link(o)
    for sgn in (+1, -1):
        o = area("X_RIM_%s" % ("st" if sgn > 0 else "dr"), coll, (1.5, sgn * 4.0, 1.2), (0, 0, 0),
                 4.5, 1.2, 60.0, spread=80.0)
        aim(o, (0.0, 0, 0.35))
        o.light_linking.receiver_collection = rx
        o["doar_xray"] = 1
    return coll


def mat_tiles():
    """Dale de piatră gri-deschis (ca pavajul din 2.webp): plăci 0.60 x 0.40 m decalate,
    rosturi fine întunecate, variație de ton pe placă + granulație și rugozitate."""
    m = new_mat("MAT_dale_piatra")
    nt = NT(m)
    b = principled(nt, 500, 0, **{"Roughness": 0.6})
    tc = nt.node("ShaderNodeTexCoord", -1500, 0)
    br = nt.node("ShaderNodeTexBrick", -1100, 150)
    br.offset = 0.5
    br.squash = 1.0
    br.inputs["Scale"].default_value = 1.0
    br.inputs["Mortar Size"].default_value = 0.006
    br.inputs["Mortar Smooth"].default_value = 0.3
    br.inputs["Brick Width"].default_value = 0.60
    br.inputs["Row Height"].default_value = 0.40
    br.inputs["Bias"].default_value = 0.0
    br.inputs["Color1"].default_value = (0.36, 0.36, 0.37, 1)
    br.inputs["Color2"].default_value = (0.46, 0.46, 0.47, 1)
    br.inputs["Mortar"].default_value = (0.10, 0.10, 0.10, 1)
    nt.link(tc.outputs["Object"], br.inputs["Vector"])
    n = nt.node("ShaderNodeTexNoise", -1100, -250)
    n.inputs["Scale"].default_value = 60.0
    n.inputs["Detail"].default_value = 8.0
    nt.link(tc.outputs["Object"], n.inputs["Vector"])
    mx = nt.node("ShaderNodeMix", -700, 150, data_type="RGBA", blend_type="OVERLAY")
    mx.inputs["Factor"].default_value = 0.35
    nt.link(br.outputs["Color"], mx.inputs["A"])
    nt.link(n.outputs["Color"], mx.inputs["B"])
    nt.link(mx.outputs["Result"], b.inputs["Base Color"])
    rr = nt.node("ShaderNodeMapRange", -700, -150)
    rr.inputs["To Min"].default_value = 0.45
    rr.inputs["To Max"].default_value = 0.75
    nt.link(n.outputs["Fac"], rr.inputs["Value"])
    nt.link(rr.outputs["Result"], b.inputs["Roughness"])
    bp = nt.node("ShaderNodeBump", -300, -350)
    bp.inputs["Strength"].default_value = 0.35
    bp.inputs["Distance"].default_value = 0.003
    nt.link(br.outputs["Fac"], bp.inputs["Height"])
    nt.link(bp.outputs["Normal"], b.inputs["Normal"])
    output(nt, b.outputs[0], 850)
    return m


def build_studio_platou():
    """Platou în lumină de zi (ca 2.webp): dale de piatră deschise, cer înnorat luminos
    (lumea „LUME_platou”), soare moale lateral-spate pentru umbra de contact și un perete
    întunecat departe (reflexia „orizontului” în geamuri și în vopseaua satinată)."""
    coll = bpy.data.collections.new("STUDIO_platou")
    bpy.context.scene.collection.children.link(coll)
    make_plane("STUDIO_platou_podea", 80.0, (0, 0, 0), mat_tiles(), coll)
    sd = bpy.data.lights.new("P_soare", "SUN")
    sd.energy = 2.2
    sd.angle = math.radians(18.0)
    sd.color = (1.0, 0.97, 0.92)
    o = bpy.data.objects.new("P_soare", sd)
    o.rotation_euler = (math.radians(38), 0, math.radians(-35))
    coll.objects.link(o)
    o["glossy_ok"] = False                   # discul soarelui nu se oglindește ca o pată pe lac
    wall = mat_simple("MAT_perete_cladire", (0.05, 0.05, 0.055), 0.8)
    w = make_plane("STUDIO_platou_cladire", 1, (14.0, 9.0, 3.5), wall, coll, sx=30.0, sy=7.0)
    w.rotation_euler = (math.radians(90), 0, math.radians(-30))
    return coll


STUDIOS = ("tunel", "negru", "platou")


def set_studio(name):
    for nm in STUDIOS:
        c = bpy.data.collections["STUDIO_" + nm]
        c.hide_render = nm != name
        c.hide_viewport = nm != name
    bpy.context.scene.world = bpy.data.worlds["LUME_platou" if name == "platou" else "LUME_studio"]


def build_world():
    w = bpy.data.worlds.new("LUME_studio")
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.0015, 0.0016, 0.0018, 1)
    bg.inputs["Strength"].default_value = 1.0
    bpy.context.scene.world = w
    # cer înnorat: gradient vertical (zenit albastru-gri deschis, orizont alb-cald), fără HDRI
    w2 = bpy.data.worlds.new("LUME_platou")
    w2.use_nodes = True
    t = w2.node_tree
    bg2 = t.nodes["Background"]
    bg2.inputs["Strength"].default_value = 1.0
    tc = t.nodes.new("ShaderNodeTexCoord")
    sep = t.nodes.new("ShaderNodeSeparateXYZ")
    t.links.new(tc.outputs["Generated"], sep.inputs[0])
    cr = t.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.0
    cr.color_ramp.elements[0].color = (0.30, 0.30, 0.30, 1)     # sub orizont (sol difuz)
    cr.color_ramp.elements[1].position = 1.0
    cr.color_ramp.elements[1].color = (0.30, 0.36, 0.46, 1)     # zenit
    e = cr.color_ramp.elements.new(0.52)
    e.color = (0.95, 0.93, 0.88, 1)                             # orizont luminos
    e2 = cr.color_ramp.elements.new(0.50)
    e2.color = (0.40, 0.39, 0.37, 1)
    fz = t.nodes.new("ShaderNodeMath")          # direcția z ∈ [-1, 1]  ->  [0, 1]
    fz.operation = "MULTIPLY_ADD"
    fz.inputs[1].default_value = 0.5
    fz.inputs[2].default_value = 0.5
    t.links.new(sep.outputs["Z"], fz.inputs[0])
    t.links.new(fz.outputs[0], cr.inputs["Fac"])
    t.links.new(cr.outputs["Color"], bg2.inputs["Color"])


# =============================================================================
# 6. Camere
# =============================================================================
CAMS = {
    #  nume        poziție              țintă              focală  f-stop  focus
    # erou: jos, 3/4 față dreapta, ca 3.webp (mașina „privește” spre stânga cadrului)
    # (botul spre stânga cadrului => se vede flancul STÂNG al mașinii, +Y)
    "erou_34": ((4.30, 3.40, 0.52), (0.25, 0.05, 0.66), 30.0, 2.8, (1.70, 0.95, 0.45)),
    # sus: 3/4 spate, de sus, ca 2.webp (spatele spre stânga-jos => flancul DREPT, -Y)
    "sus_34": ((-4.85, -4.30, 3.85), (0.05, 0.05, 0.36), 43.0, 4.0, (-0.6, -0.7, 0.7)),
    # profil: lateral dreapta, botul spre dreapta cadrului
    "profil": ((0.0, -8.6, 0.74), (0.0, 0.0, 0.66), 50.0, 5.6, (0.0, -1.0, 0.6)),
    # x-ray: 3/4 față, de sus
    "xray": ((5.1, -4.5, 4.0), (0.0, 0.0, 0.40), 38.0, 5.6, (0.0, 0.0, 0.5)),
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
# 7. Randare + compositor
# =============================================================================
def setup_render(res, spp, gpu, optix):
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
    cy.transparent_max_bounces = 32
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
        # GTX 1060 6 GB: scena are ~0.5 M triunghiuri, fără texturi -> < 1.5 GB VRAM
        sc.render.use_persistent_data = True
    else:
        cy.device = "CPU"
        sc.render.threads_mode = "AUTO"


def setup_compositor():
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
    g1.mix = -0.45
    g2 = t.nodes.new("CompositorNodeGlare")
    g2.location = (-150, 0)
    g2.glare_type = "FOG_GLOW"
    g2.quality = "HIGH"
    g2.threshold = 2.5
    g2.size = 8
    g2.mix = -0.75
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
    sc.cycles.transparent_max_bounces = 128 if is_x else 32
    # În X-ray, reflexiile lămpilor în zecile de straturi transparente suprapuse se adună în
    # pete albe: toate lămpile studioului devin invizibile pentru glossy; conturul vine din
    # emisia Fresnel a învelișului; roțile / suspensia rămân luminate difuz.
    for c in ("STUDIO_" + s for s in STUDIOS):
        for o in bpy.data.collections[c].objects:
            if o.type == "LIGHT":
                if o.get("doar_xray"):
                    o.hide_render = not is_x
                    continue
                o.visible_glossy = (not is_x) and o.get("glossy_ok", True)
    g1, g2 = glare
    g1.mix = -1.0 + (0.35 if is_x else 0.30)
    g1.threshold = 1.6 if is_x else 1.5
    g2.mix = -1.0 + (0.10 if is_x else 0.12)
    g2.threshold = 3.0
    # alb mat: expunere ușor redusă (să nu se ardă în alb), restul neutru
    sc.view_settings.exposure = -0.35 if look == "alb" else 0.0
    name = "masina_%s_%s" % (cam, look) if cam != "xray" else "masina_xray"
    if ARGS.tag:
        name += "_" + ARGS.tag
    sc.render.filepath = os.path.join(PREV_DIR, name + ".png")
    t = time.time()
    bpy.ops.render.render(write_still=True)
    log(f"randat {name}.png ({sc.render.resolution_x}x{sc.render.resolution_y}, "
        f"{sc.cycles.samples} spp) în {time.time() - t:.0f}s")


def render_verificare(root, m):
    """4 vederi ortografice (față, profil, sus, 3/4) cu material „lut” + muchii întunecate,
    pentru a verifica vizual că nicio piesă nu plutește / nu intersectează caroseria."""
    sc = bpy.context.scene
    for c in bpy.data.collections:
        if c.name.startswith("STUDIO_"):
            c.hide_render = True
    clay = new_mat("MAT_lut")
    nt = NT(clay)
    oi = nt.node("ShaderNodeObjectInfo", -600, 0)
    hsv = nt.node("ShaderNodeCombineHSV", -350, 0)
    nt.link(oi.outputs["Random"], hsv.inputs["H"])
    hsv.inputs["S"].default_value = 0.25
    hsv.inputs["V"].default_value = 0.75
    b = principled(nt, 0, 0, **{"Roughness": 0.5})
    nt.link(hsv.outputs[0], b.inputs["Base Color"])
    output(nt, b.outputs[0], 300)
    sc.view_layers[0].material_override = clay
    w = sc.world
    bg = w.node_tree.nodes["Background"]
    old = tuple(bg.inputs["Color"].default_value)
    bg.inputs["Color"].default_value = (0.55, 0.56, 0.58, 1)
    cd = bpy.data.cameras.new("CAM_verif")
    cd.type = "ORTHO"
    cam = bpy.data.objects.new("CAM_verif", cd)
    sc.collection.objects.link(cam)
    sc.camera = cam
    res0 = (sc.render.resolution_x, sc.render.resolution_y)
    spp0 = sc.cycles.samples
    sc.render.resolution_x, sc.render.resolution_y = 720, 405     # montaj 1440x810 (< 1.5 MB)
    sc.cycles.samples = 16
    sc.use_nodes = False
    views = [("fata", Vector((1, 0, 0)), 3.0), ("profil", Vector((0, -1, 0)), 5.5),
             ("sus", Vector((0, 0, 1)), 5.5), ("34", Vector((1, -1.1, 0.7)).normalized(), 5.8)]
    c = Vector((0.5 * (m["x_min"] + m["x_max"]), 0, 0.72))
    tiles = []
    for nm, d, ortho in views:
        cd.ortho_scale = ortho
        cam.location = c + d * 20
        if nm == "sus":
            cam.rotation_euler = (0, 0, 0)          # botul spre dreapta, stânga mașinii sus
        else:
            cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        fp = os.path.join(BUILD_DIR, f"_verif_{nm}.png")
        sc.render.filepath = fp
        bpy.ops.render.render(write_still=True)
        tiles.append(fp)
    # montaj 2x2 (numpy pe pixelii imaginilor Blender)
    import numpy as np
    arrs = []
    for fp in tiles:
        im = bpy.data.images.load(fp)
        a = np.array(im.pixels[:], dtype=np.float32).reshape(im.size[1], im.size[0], 4)
        arrs.append(a)
        bpy.data.images.remove(im)
        os.remove(fp)
    top = np.concatenate([arrs[2], arrs[3]], axis=1)      # rândul de sus (imaginea e de jos în sus)
    bot = np.concatenate([arrs[0], arrs[1]], axis=1)
    full = np.concatenate([top, bot], axis=0)
    H, W = full.shape[:2]
    out = bpy.data.images.new("verificare", W, H)
    out.pixels = full.ravel().tolist()
    out.filepath_raw = os.path.join(PREV_DIR, "masina_x290_verificare.png")
    out.file_format = "PNG"
    out.save()
    log("randat masina_x290_verificare.png (față | profil / sus | 3/4)")
    # refacem starea
    sc.view_layers[0].material_override = None
    bg.inputs["Color"].default_value = old
    bpy.data.objects.remove(cam, do_unlink=True)
    sc.render.resolution_x, sc.render.resolution_y = res0
    sc.cycles.samples = spp0
    sc.use_nodes = True


# =============================================================================
# main
# =============================================================================
def main():
    os.makedirs(BUILD_DIR, exist_ok=True)
    os.makedirs(PREV_DIR, exist_ok=True)
    objs = import_x290()
    place_steering_wheel(objs)
    wheels = build_wheels(objs)
    root, meas = finalize(objs, wheels)
    car_objs = [o for o in bpy.data.collections["MASINA"].objects if o.type == "MESH"]
    assign_initial_slots(car_objs)
    M, paints, xr = build_materials()
    record_slots(car_objs)
    apply_look("grafit", M, paints, xr)
    ntri = 0
    for o in car_objs:
        o.data.calc_loop_triangles()
        ntri += len(o.data.loop_triangles)
    log(f"mașina: {len(car_objs)} obiecte, {ntri} triunghiuri")
    # material „vopsea” disponibil și ca proprietate pentru celelalte scene
    root["materiale_vopsea"] = "MAT_vopsea_grafit, MAT_vopsea_alb"
    if not ARGS.no_save:
        bpy.ops.wm.save_as_mainfile(filepath=CLEAN_PATH, compress=True)
        log(f"salvat {CLEAN_PATH}")
    build_positions(meas)
    build_world()
    build_cameras()
    build_studio_tunel()
    build_studio_negru()
    build_studio_platou()
    setup_render(ARGS.res, ARGS.spp, ARGS.gpu, ARGS.optix)
    glare = setup_compositor()
    if ARGS.verificare:
        render_verificare(root, meas)
    views = [v.split(":") for v in ARGS.views.split(",") if v.strip()]
    for cam, look, studio in views:
        render_view(cam, look, studio, M, paints, xr, glare)
    apply_look(ARGS.paint, M, paints, xr)
    set_studio(ARGS.studio)
    bpy.context.scene.camera = bpy.data.objects["CAM_erou_34"]
    if not ARGS.no_save:
        bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH, compress=True)
        log(f"salvat {BLEND_PATH}")
    log("gata")


main()
