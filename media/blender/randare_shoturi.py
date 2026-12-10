# -*- coding: utf-8 -*-
"""
randare_shoturi.py  --  cadrele animate („shot-urile”) ale filmului: secvențe PNG + MP4 H.264
===========================================================================================

Fiecare shot e o animație scurtă, cu camera cheiată cadru cu cadru pe o curbă netedă (ease-in / ease-out
„smootherstep”), randată în Cycles ca secvență PNG în build/frames/<shot>/ și codată cu ffmpeg în
video/<shot>.mp4 (H.264, yuv420p, CRF 20, 24 cadre/s, verificat <= 12 MB).

Shot-urile (durata în secunde):
  masina_turnanta  4 s  dolly / orbită lentă, joasă, în jurul X290 grafit, în studioul cu lămpi liniare (3.webp);
  xray_reveal      4 s  vopseaua se „dizolvă” în X-ray: un plan de scanare cyan trece de la bot spre spate, iar
                        în urma lui caroseria devine sticlă și se vede grupul de propulsie; camera urcă;
  scheletul        4 s  caroseria se ridică (iese din cadru), rămân platforma, roțile, suspensia și grupul de
                        propulsie; la final capacul pachetului se ridică (ca în 6.webp);
  motor_explodat   5 s  un YASA YM720 se explodează de-a lungul axei, camera orbitează, fundal negru (5.webp);
  pachet_explodat  5 s  straturile pachetului 190s31p urcă (cuva rămâne jos, capacul sus, ca 7.png), iar
                        celulele se „aprind” cyan pe măsură ce capacul se ridică;
  celula           3 s  apropiere macro pe o celulă Molicel P50B, profunzime de câmp mică (f/2.8, 100 mm).

De unde vin scenele (scripturile nu se modifică, sunt folosite ca biblioteci):
  * cele trei shot-uri cu mașina construiesc scena din scena_completa.py (sursa ei e executată fără apelul final
    main(); construcția durează ~1 min pe 4 nuclee) și folosesc set_mode() pentru modurile vopsea / xray / schelet;
  * motor_explodat și celula pornesc de la cadrele din componente.py (shot_motor_explodat, shot_celula_macro),
    cu camera și explodarea animate aici; pachet_explodat are aici un studio propriu, întunecat (celulele
    luminează), cu pachetul din componente.build_pack(glow=True).

Cum se face tranziția din xray_reveal: pentru fiecare cadru din tranziție se randează DOUĂ imagini cu aceeași cameră
(modul „vopsea” + pasul Position, apoi modul „xray”); masca e calculată din poziția în lume a fiecărui pixel
(planul x = prag(t) mătură mașina de la bot spre spate), podeaua și fundalul trec printr-o fondu globală, iar pe
linia de scanare se adaugă o dungă cyan cu halou.  Restul shot-urilor sunt animații obișnuite (chei pe cameră,
pe „factor_explodare”, pe delta_location, pe emisie).

Rulare (Blender 4.2 LTS, fără interfață; din rădăcina proiectului):
    blender42 -b -P media/blender/randare_shoturi.py -- --toate                          # CPU: 960x540, 24 spp, 12 fps
    blender42 -b -P media/blender/randare_shoturi.py -- --shot celula
    blender42 -b -P media/blender/randare_shoturi.py -- --shot xray_reveal,scheletul
    blender42 -b -P media/blender/randare_shoturi.py -- --toate --cadre prim,mijloc --res 640x360 --spp 16   # test
    blender42 -b -P media/blender/randare_shoturi.py -- --toate --gpu                    # GTX 1060: 1920x1080, 128 spp, 24 fps
    blender42 -b -P media/blender/randare_shoturi.py -- --verifica-gpu                   # listează dispozitivele CUDA / OptiX
    blender42 -b -P media/blender/randare_shoturi.py -- --shot celula --doar-video       # doar recodează MP4-ul
Argumente (după `--`):
    --shot A[,B…] | --toate    ce se randează (shot-urile de familii diferite rulează ca procese Blender separate)
    --res LxH                  rezoluția (CPU 960x540; --gpu 1920x1080)
    --spp N                    eșantioane Cycles (CPU 24; --gpu 128); denoiser OpenImageDenoise
    --fps N                    cadre/s randate (CPU 12, iar ffmpeg interpolează la 24 cu minterpolate mci; --gpu 24)
    --gpu / --optix            Cycles pe GPU (CUDA, sigur pe Pascal / GTX 1060; OptiX opțional); fără GPU -> CPU
    --cadre L                  test: doar cadrele din listă (numere sau prim / mijloc / ultim) în build/frames/<shot>_test/,
                               fără video
    --refa                     randează din nou și cadrele existente (implicit se reia de unde a rămas)
    --recompune                xray_reveal: refă doar compunerea cadrelor de tranziție din straturile păstrate în
                               build/frames/xray_reveal/_straturi/ (fără randare)
    --doar-video               nu randa, doar codează MP4-ul din cadrele existente
    --fara-video               doar cadrele, fără MP4
    --ffmpeg CALE              executabilul ffmpeg (implicit cel din PATH; fără ffmpeg -> codorul din Blender, fără
                               interpolare)
    --crf N                    calitatea H.264 (implicit 20; crește automat dacă MP4-ul trece de 12 MB)
    --salveaza                 salvează și build/shot_<nume>.blend (scena animată, pentru deschidere în Blender)
Ieșiri:
    build/frames/<shot>/<shot>_0001.png …   (build/ e ignorat de git)
    video/<shot>.mp4                         (H.264 High, yuv420p, CRF 20, 24 fps, +faststart)
    previews/video_<shot>.png                (cadrul din mijlocul MP4-ului, pentru verificare)

Convenții: metri, +X înainte (botul mașinii), +Y stânga, Z în sus.  Script determinist: nicio sursă aleatoare,
toate traseele sunt funcții analitice de timpul normalizat u ∈ [0, 1].
"""

import bpy
import os
import sys
import json
import math
import time
import shutil
import argparse
import subprocess
import importlib.util
from mathutils import Vector, Matrix, Euler

T0 = time.time()
# Windows: cu ieșirea redirecționată într-un fișier, Python scrie în cp1252 și diacriticele din jurnal (ș, ț, ă)
# ar opri scriptul cu UnicodeEncodeError; forțăm UTF-8 (și pentru scena_completa / componente, același proces)
for _st in (sys.stdout, sys.stderr):
    try:
        _st.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
HERE = os.path.dirname(os.path.abspath(__file__))
BUILD_DIR = os.path.join(HERE, "build")
FRAMES_DIR = os.path.join(BUILD_DIR, "frames")
VIDEO_DIR = os.path.join(HERE, "video")
PREV_DIR = os.path.join(HERE, "previews")
MAX_MB = 12.0

# nume -> (durata în secunde, familia de scenă).  Shot-urile din aceeași familie împart o singură construcție.
SHOTS = {
    "masina_turnanta": (4.0, "masina"),
    "xray_reveal": (4.0, "masina"),
    "scheletul": (4.0, "masina"),
    "motor_explodat": (5.0, "motor"),
    "pachet_explodat": (5.0, "pachet"),
    "celula": (3.0, "celula"),
}


def log(msg):
    print(f"[shoturi {time.time() - T0:7.1f}s] {msg}", flush=True)


# =============================================================================
# 0. Argumente
# =============================================================================
def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    p = argparse.ArgumentParser(prog="randare_shoturi.py")
    p.add_argument("--shot", default="")
    p.add_argument("--toate", action="store_true")
    p.add_argument("--res", default=None)
    p.add_argument("--spp", type=int, default=None)
    p.add_argument("--fps", type=int, default=None)
    p.add_argument("--gpu", action="store_true")
    p.add_argument("--optix", action="store_true")
    p.add_argument("--cadre", default="")
    p.add_argument("--refa", action="store_true")
    p.add_argument("--recompune", action="store_true")
    p.add_argument("--doar-video", action="store_true")
    p.add_argument("--fara-video", action="store_true")
    p.add_argument("--ffmpeg", default=None)
    p.add_argument("--crf", type=int, default=20)
    p.add_argument("--salveaza", action="store_true")
    p.add_argument("--verifica-gpu", action="store_true")
    a = p.parse_args(argv)
    if a.optix:
        a.gpu = True
    # valorile implicite: CPU (previzualizare rapidă) / GPU (PC-ul utilizatorului, GTX 1060 6 GB)
    if a.res is None:
        a.res = "1920x1080" if a.gpu else "960x540"
    w, h = a.res.lower().split("x")
    a.res = (int(w), int(h))
    if a.spp is None:
        a.spp = 128 if a.gpu else 24
    if a.fps is None:
        a.fps = 24 if a.gpu else 12
    names = list(SHOTS) if a.toate else [s for s in a.shot.split(",") if s]
    for s in names:
        if s not in SHOTS:
            raise SystemExit(f"shot necunoscut: {s} (cunoscute: {', '.join(SHOTS)})")
    a.shots = names
    a.argv = argv
    return a


ARGS = parse_args()


# =============================================================================
# 1. Utilitare: timp normalizat, curbe de easing, chei
# =============================================================================
def clamp01(x):
    return 0.0 if x < 0.0 else 1.0 if x > 1.0 else x


def ease(u, a=0.0, b=1.0):
    """„smootherstep” (derivatele 1 și 2 nule la capete) pe intervalul [a, b] al timpului normalizat u."""
    t = clamp01((u - a) / (b - a)) if b > a else (1.0 if u >= b else 0.0)
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0)


def lerp(a, b, t):
    if isinstance(a, (tuple, list, Vector)):
        return Vector(a).lerp(Vector(b), t)
    return a + (b - a) * t


def sph(c, r, az, el):
    """Punct pe sfera de rază r în jurul lui c (azimut / elevație în grade)."""
    az, el = math.radians(az), math.radians(el)
    return Vector(c) + r * Vector((math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))


def n_frames(shot, fps):
    return max(2, int(round(SHOTS[shot][0] * fps)))


def u_of(f, N):
    return (f - 1) / (N - 1)


def linear_keys(ids):
    """Cheile puse cadru cu cadru: interpolare liniară (curba netedă e deja în valori)."""
    for idb in ids:
        ad = getattr(idb, "animation_data", None)
        if ad and ad.action:
            for fc in ad.action.fcurves:
                for kp in fc.keyframe_points:
                    kp.interpolation = "LINEAR"


def bake(idb, path, N, fn, index=-1):
    """Cheiază idb.path = fn(u) în fiecare cadru 1..N."""
    for f in range(1, N + 1):
        v = fn(u_of(f, N))
        if index >= 0:
            getattr(idb, path)[index] = v
        elif isinstance(v, (tuple, list, Vector)):
            setattr(idb, path, Vector(v))
        else:
            if path.startswith("["):
                idb[path[2:-2]] = v
            else:
                setattr(idb, path, v)
        idb.keyframe_insert(path, index=index, frame=f)
    linear_keys([idb])


def make_camera(name, fstop=8.0, sensor=36.0, shift=(0.0, 0.0), coll=None):
    """Camera shot-ului: urmărește un Empty-țintă (Track To, fără ruliu) și focalizează pe un Empty separat."""
    sc = bpy.context.scene
    coll = coll or sc.collection
    cd = bpy.data.cameras.new(name)
    cd.sensor_width = sensor
    cd.clip_start = 0.004
    cd.clip_end = 300.0
    cd.shift_x, cd.shift_y = shift
    cam = bpy.data.objects.new(name, cd)
    coll.objects.link(cam)
    tgt = bpy.data.objects.new(name + "_tinta", None)
    foc = bpy.data.objects.new(name + "_focus", None)
    for e in (tgt, foc):
        e.empty_display_size = 0.05
        coll.objects.link(e)
    tc = cam.constraints.new("TRACK_TO")
    tc.target = tgt
    tc.track_axis = "TRACK_NEGATIVE_Z"
    tc.up_axis = "UP_Y"
    if fstop:
        cd.dof.use_dof = True
        cd.dof.focus_object = foc
        cd.dof.aperture_fstop = fstop
        cd.dof.aperture_blades = 7
        cd.dof.aperture_rotation = math.radians(10)
    sc.camera = cam
    return cam, tgt, foc


def bake_camera(cam, tgt, foc, N, fn):
    """fn(u) -> dict(loc, tgt, lens[, focus]); o cheie pe cadru pentru poziție, țintă, focală și focus."""
    for f in range(1, N + 1):
        s = fn(u_of(f, N))
        cam.location = Vector(s["loc"])
        cam.keyframe_insert("location", frame=f)
        tgt.location = Vector(s["tgt"])
        tgt.keyframe_insert("location", frame=f)
        foc.location = Vector(s.get("focus", s["tgt"]))
        foc.keyframe_insert("location", frame=f)
        cam.data.lens = s["lens"]
        cam.data.keyframe_insert("lens", frame=f)
    linear_keys([cam, tgt, foc, cam.data])


# =============================================================================
# 2. Randare: setări, buclă de cadre, reluare
# =============================================================================
def load_componente():
    path = os.path.join(HERE, "componente.py")
    spec = importlib.util.spec_from_file_location("componente", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def setup_render(C, sc):
    """Setările comune (componente.setup_render: Cycles, OIDN, AgX, GPU CUDA / OptiX cu cădere pe CPU) +
    date persistente (BVH-ul rămâne între cadre: doar camera / transformările se schimbă)."""
    C.setup_render(sc, dict(gpu=ARGS.gpu, optix=ARGS.optix), ARGS.spp, ARGS.res)
    sc.render.use_persistent_data = True
    sc.render.fps = ARGS.fps
    sc.render.fps_base = 1.0
    sc.render.image_settings.compression = 40
    log(f"Cycles pe {sc.cycles.device}: {ARGS.res[0]}x{ARGS.res[1]}, {ARGS.spp} spp, {ARGS.fps} cadre/s")


def frame_dir(shot):
    return os.path.join(FRAMES_DIR, shot + ("_test" if ARGS.cadre else ""))


def frame_path(shot, f):
    return os.path.join(frame_dir(shot), f"{shot}_{f:04d}.png")


def wanted_frames(N):
    if not ARGS.cadre:
        return list(range(1, N + 1))
    out = []
    for tok in ARGS.cadre.split(","):
        f = {"prim": 1, "mijloc": (N + 1) // 2, "ultim": N}.get(tok)
        f = f if f is not None else int(tok)
        if 1 <= f <= N and f not in out:
            out.append(f)
    return out


def prepare_dir(shot, N):
    """Cadrele existente se refolosesc doar dacă au fost randate cu aceleași setări (setari.json)."""
    d = frame_dir(shot)
    os.makedirs(d, exist_ok=True)
    cfg = dict(res=list(ARGS.res), spp=ARGS.spp, fps=ARGS.fps, frames=N, gpu=ARGS.gpu)
    pj = os.path.join(d, "setari.json")
    old = None
    if os.path.exists(pj):
        try:
            old = json.load(open(pj))
        except Exception:
            old = None
    if ARGS.refa or old != cfg:
        for sub in (d, os.path.join(d, "_straturi")):
            if os.path.isdir(sub):
                for fn in os.listdir(sub):
                    if fn.endswith((".png", ".exr")):
                        os.remove(os.path.join(sub, fn))
    json.dump(cfg, open(pj, "w"), indent=1)


def render_loop(shot, N, render_one):
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = 1, N
    prepare_dir(shot, N)
    frames = wanted_frames(N)
    todo = [f for f in frames if not os.path.exists(frame_path(shot, f))]
    log(f"{shot}: {N} cadre ({SHOTS[shot][0]:.0f} s la {ARGS.fps} fps); de randat {len(todo)} -> {frame_dir(shot)}")
    t_start = time.time()
    for k, f in enumerate(todo):
        sc.frame_set(f)
        t = time.time()
        render_one(f, frame_path(shot, f))
        el = time.time() - t_start
        eta = el / (k + 1) * (len(todo) - k - 1)
        log(f"  {shot} cadrul {f}/{N} în {time.time() - t:.0f}s (rămas ~{eta / 60:.1f} min)")


def render_still(path):
    sc = bpy.context.scene
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


# =============================================================================
# 3. Shot-urile cu mașina (scena din scena_completa.py)
# =============================================================================
def load_scena():
    """scena_completa.py rulează main() la sfârșit și își citește argumentele la încărcare: îi executăm sursa
    fără ultimul apel main(), cu argumentele „--no-save” (nu atingem build/scena_completa.blend)."""
    path = os.path.join(HERE, "scena_completa.py")
    src = open(path, encoding="utf-8").read().rstrip()
    assert src.endswith("main()"), "scena_completa.py: se aștepta apelul final main()"
    src = src[:-len("main()")]
    argv0 = sys.argv
    sys.argv = [argv0[0], "--", "--no-save"]
    ns = {"__file__": path, "__name__": "scena_lib"}
    try:
        exec(compile(src, path, "exec"), ns)
    finally:
        sys.argv = argv0
    return ns


def build_masina():
    SC = load_scena()
    root, meas, M, paints, xr = SC["build_car"]()
    SC["MS"]["build_positions"](meas)
    bpy.context.view_layer.update()
    D = SC["build_drivetrain"](meas)
    ST = SC["build_studio"](D)
    SC["ST_GLOBAL"].update(ST)
    sc = bpy.context.scene
    setup_render(SC["C"], sc)
    body = [o for o in bpy.data.collections["MASINA"].objects if o.type == "MESH" and not SC["is_mech"](o)]
    log(f"scena mașinii construită: {len(body)} piese de caroserie / interior, "
        f"{len(D['coll'].objects)} obiecte în grupul de propulsie")
    return dict(SC=SC, C=SC["C"], M=M, paints=paints, xr=xr, D=D, ST=ST, body=body, meas=meas)


def car_mode(X, mode, comp=None, hide=()):
    """Modul scenei (materiale, vizibilitate, lumini, lume) + aspectul și compozitorul ca în cadrele-cheie.
    `hide`: lumini stinse în plus, doar pentru acest shot."""
    SC = X["SC"]
    sc = bpy.context.scene
    SC["set_mode"](mode, X["D"], X["ST"], X["M"], X["paints"], X["xr"])
    if mode == "vopsea":
        # lumina de contur de sus-spate se reflectă în muchia plafonului de deasupra oglinzii ca o pată albă
        # (observația rămasă la K1); verificat prin stingerea pe rând a luminilor: fără ea, cadrul e mai curat
        bpy.data.objects["V_contur_sus"].hide_render = True
        for nm in hide:
            bpy.data.objects[nm].hide_render = True
    sc.cycles.transparent_max_bounces = 128 if mode == "xray" else 32
    sc.view_settings.look = "AgX - Medium High Contrast" if mode == "vopsea" else "AgX - Punchy"
    X["C"].setup_compositor(sc, **(comp or SC["COMP"][mode]))


# ------------------------------------------------------------------- masina_turnanta
CAR_C = Vector((0.15, 0.0, 0.58))      # centrul vizual al mașinii (între punți, puțin spre bot)


def cam_turnanta(u):
    """Orbită joasă de la 3/4 față spre flanc (azimut −26° -> −47°), cu apropiere ușoară și ridicare de 15 cm:
    lămpile liniare (fixe în lume) au paralaxă, reflexiile alunecă pe caroserie."""
    e = ease(u)
    loc = sph(CAR_C, lerp(6.75, 6.05, e), lerp(-26.0, -47.0, e), lerp(0.4, 1.6, e))
    loc.z = lerp(0.62, 0.78, e)
    tgt = lerp((0.30, 0.05, 0.60), (0.40, 0.02, 0.58), e)     # ținta înaintează: botul nu atinge marginea
    return dict(loc=loc, tgt=tgt, lens=lerp(32.0, 33.0, e))


def shot_masina_turnanta(X):
    N = n_frames("masina_turnanta", ARGS.fps)
    car_mode(X, "vopsea")
    cam, tgt, foc = make_camera("CAM_masina_turnanta", fstop=8.0)
    bake_camera(cam, tgt, foc, N, cam_turnanta)
    render_loop("masina_turnanta", N, lambda f, p: render_still(p))


# ------------------------------------------------------------------- xray_reveal
XR_HOLD = (0.16, 0.80)             # tranziția: de la u = 0.16 la u = 0.80 (înainte vopsea, după X-ray)
XR_X = (2.95, -2.75)               # planul de scanare: de la botul (x = +2.6 m) la spatele mașinii (−2.45 m)
XR_BAND = 0.28                     # lățimea marginii moi a măștii (m)
XR_LINE = 0.045                    # semi-lățimea dungii de scanare (m)
XR_COL = (0.10, 0.62, 1.00)        # cyan-ul X-ray (ca muchiile Fresnel ale învelișului)
# conturul spate-stânga se reflectă, din camera ridicată, ca o pată albă pe plafonul de sticlă (verificat prin
# stingerea pe rând a luminilor); în turnantă (camera joasă) nu se vede și rămâne aprins
XR_HIDE = ("V_contur_spate_st",)


def cam_xray(u):
    """Camera urcă din cadrul-erou spre vederea 3/4 de sus a cadrului-cheie K2, orbitând ușor spre flanc."""
    e = ease(u)
    loc = sph(Vector((0.1, 0.0, 0.5)), lerp(6.55, 6.85, e), lerp(-36.0, -40.0, e), lerp(7.0, 20.5, e))
    tgt = lerp((0.20, 0.03, 0.56), (0.05, 0.0, 0.42), e)
    return dict(loc=loc, tgt=tgt, lens=lerp(33.0, 32.0, e))


def xr_progress(u):
    return ease(u, *XR_HOLD)


def np_blur(a, r):
    """Blur cutie separabil (sume cumulate), pentru masca și haloul dungii."""
    import numpy as np
    if r <= 0:
        return a
    k = 2 * r + 1
    p = np.pad(a, r, mode="edge")
    c = np.cumsum(p, axis=0)
    c = np.vstack([np.zeros((1, c.shape[1])), c])
    a1 = (c[k:] - c[:-k]) / k
    c = np.cumsum(a1, axis=1)
    c = np.hstack([np.zeros((c.shape[0], 1)), c])
    return (c[:, k:] - c[:, :-k]) / k


def load_px(path, data=False):
    import numpy as np
    im = bpy.data.images.load(path, check_existing=False)
    if data:
        im.colorspace_settings.name = "Non-Color"
    w, h = im.size
    a = np.empty(w * h * 4, dtype=np.float32)
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    return a.reshape(h, w, 4)


def save_png(arr, path):
    """Imagine pe 8 biți: valorile (deja în spațiul de afișare, după AgX) se scriu direct."""
    import numpy as np
    h, w = arr.shape[:2]
    rgba = np.ones((h, w, 4), dtype=np.float32)        # Image.pixels e mereu RGBA
    rgba[..., :3] = arr[..., :3]
    im = bpy.data.images.new("_shot_out", w, h, alpha=False)
    im.pixels.foreach_set(rgba.ravel())
    im.filepath_raw = path
    im.file_format = "PNG"
    im.save()
    bpy.data.images.remove(im)


def xray_composite(paint, xray, pos, p):
    """Masca de tranziție în spațiul lumii: pixelii mașinii cu x > prag sunt deja X-ray (planul mătură de la
    bot spre spate), podeaua (z ≈ 0) și fundalul trec printr-o fondu globală; pe linia de scanare, o dungă
    cyan cu halou, care apare și dispare odată cu tranziția."""
    import numpy as np
    thr = lerp(XR_X[0], XR_X[1], p)
    x, z = pos[..., 0], pos[..., 2]
    floor = np.abs(z) < 0.006                       # podeaua studioului, marcajele (z = 1.5 mm) și fundalul (0)
    h, w = x.shape
    r = max(1, int(round(w / 640)))
    # pasul Position e al PRIMULUI eșantion: prin geamuri, fiecare pixel nimerește fie sticla, fie interiorul din
    # spatele ei, deci x „fâlfâie” de la un pixel la altul.  Îl netezim doar peste pixelii mașinii (blur
    # normalizat, fără să amestecăm podeaua sau fundalul, care au x = 0)
    car = (~floor).astype(np.float32)
    rb = max(2, int(round(w / 240)))
    x = np_blur(x * car, rb) / np.maximum(np_blur(car, rb), 1e-6)
    t = np.clip((x - thr) / XR_BAND + 0.5, 0.0, 1.0)
    m_car = t * t * (3.0 - 2.0 * t)
    m = np.where(floor, p, m_car)
    m = np_blur(m, r)[..., None]
    out = paint[..., :3] * (1.0 - m) + xray[..., :3] * m
    env = math.sin(math.pi * p) ** 0.5             # dunga se aprinde / se stinge la capetele tranziției
    # dunga apare doar unde planul taie suprafața oblic (pragurile, montanții, plafonul): pe suprafețele aproape
    # paralele cu planul (tetierele văzute prin geam, fețele barelor) x variază foarte puțin de la un pixel la
    # altul, iar o dungă definită în metri le-ar aprinde întregi, ca pe niște pete.  Criteriul: |∇x| în m / pixel,
    # adus la lățimea de 960 px
    gy, gx = np.gradient(x)
    gn = np.hypot(gx, gy) * (w / 960.0)
    t2 = np.clip((gn - 0.003) / 0.004, 0.0, 1.0)
    oblic = np_blur(t2 * t2 * (3.0 - 2.0 * t2), r)
    d = x - thr
    line = np.exp(-(d / XR_LINE) ** 2) * oblic * (~floor)
    line = np_blur(line, r)
    halo = np_blur(line, max(2, int(round(w / 90))))
    glow = (0.85 * line + 0.55 * halo) * env
    col = np.array(XR_COL, dtype=np.float32)
    out = out + glow[..., None] * col[None, None, :] + 0.35 * (glow * line)[..., None]
    return np.clip(out, 0.0, 1.0)


def shot_xray_reveal(X):
    N = n_frames("xray_reveal", ARGS.fps)
    sc = bpy.context.scene
    vl = bpy.context.view_layer
    cam, tgt, foc = make_camera("CAM_xray_reveal", fstop=8.0)
    bake_camera(cam, tgt, foc, N, cam_xray)
    # straturile fiecărui cadru din tranziție (vopsea, X-ray, Position) rămân în _straturi/: compunerea se poate
    # reface fără randare (--recompune), de exemplu după o modificare a măștii sau a dungii
    tmp = os.path.join(frame_dir("xray_reveal"), "_straturi")
    if ARGS.recompune and os.path.isdir(tmp):
        for f in range(1, N + 1):
            if os.path.exists(os.path.join(tmp, f"pos_{f:04d}.exr")) and os.path.exists(frame_path("xray_reveal", f)):
                os.remove(frame_path("xray_reveal", f))

    def render_one(f, path):
        u = u_of(f, N)
        p = xr_progress(u)
        if p <= 0.0 or p >= 1.0:          # înainte / după tranziție: o singură randare
            vl.use_pass_position = False
            car_mode(X, "vopsea" if p <= 0.0 else "xray", hide=XR_HIDE)
            render_still(path)
            return
        os.makedirs(tmp, exist_ok=True)
        px = os.path.join(tmp, f"xray_{f:04d}.png")
        pp = os.path.join(tmp, f"vopsea_{f:04d}.png")
        pos_file = os.path.join(tmp, f"pos_{f:04d}.exr")
        if not os.path.exists(px):
            # 1) X-ray
            vl.use_pass_position = False
            car_mode(X, "xray")
            render_still(px)
        if not (os.path.exists(pp) and os.path.exists(pos_file)):
            # 2) vopsea + pasul Position (scris de un nod File Output, EXR pe 32 de biți)
            vl.use_pass_position = True
            car_mode(X, "vopsea", hide=XR_HIDE)
            nt = sc.node_tree
            rl = next(n for n in nt.nodes if n.type == "R_LAYERS")
            fo = nt.nodes.new("CompositorNodeOutputFile")
            fo.base_path = tmp
            fo.format.file_format = "OPEN_EXR"
            fo.format.color_depth = "32"
            fo.format.exr_codec = "ZIP"
            fo.file_slots[0].path = "pos_"
            nt.links.new(rl.outputs["Position"], fo.inputs[0])
            render_still(pp)
        out = xray_composite(load_px(pp), load_px(px), load_px(pos_file, data=True), p)
        save_png(out, path)

    render_loop("xray_reveal", N, render_one)
    vl.use_pass_position = False


# ------------------------------------------------------------------- scheletul
SK_LIFT = (0.10, 0.70)            # caroseria urcă (u)
SK_HIDE = 0.74                    # după ce a ieșit din cadru, caroseria nu mai e randată (nu umbrește platforma)
SK_LID = (0.58, 0.96)             # capacul pachetului se ridică (factor 0 -> 0.70, ca în K3)


def cam_schelet(u):
    """Camera urcă și se rotește spre vederea de sus a platformei (cadrul-cheie K3)."""
    e = ease(u)
    loc = sph(Vector((-0.05, 0.0, 0.45)), lerp(6.65, 6.85, e), lerp(-37.0, -45.5, e), lerp(14.0, 26.0, e))
    tgt = lerp((0.10, 0.0, 0.55), (-0.10, 0.0, 0.42), e)
    return dict(loc=loc, tgt=tgt, lens=32.0)


def shot_scheletul(X):
    N = n_frames("scheletul", ARGS.fps)
    car_mode(X, "schelet")
    D = X["D"]
    # caroseria (vopsită, ca în primul shot) e vizibilă la început; urcă vertical cu accelerare și frânare
    for o in X["body"]:
        o.hide_render = False
        bake(o, "delta_location", N, lambda u: (0.0, 0.0, 6.0 * ease(u, *SK_LIFT)))
        o.keyframe_insert("hide_render", frame=1)
        fh = 1 + int(math.ceil(SK_HIDE * (N - 1)))
        o.hide_render = True
        o.keyframe_insert("hide_render", frame=fh)
        for fc in o.animation_data.action.fcurves:
            if fc.data_path == "hide_render":
                for kp in fc.keyframe_points:
                    kp.interpolation = "CONSTANT"
        o.hide_render = False
    # capacul pachetului: proprietatea „factor_explodare” a ansamblului (driverele mută piesele)
    cap = D["cap"]
    bake(cap, '["factor_explodare"]', N, lambda u: 0.70 * ease(u, *SK_LID))
    cam, tgt, foc = make_camera("CAM_scheletul", fstop=8.0)
    bake_camera(cam, tgt, foc, N, cam_schelet)
    render_loop("scheletul", N, lambda f, p: render_still(p))
    for o in X["body"]:
        o.animation_data_clear()
        o.delta_location = (0.0, 0.0, 0.0)
    cap.animation_data_clear()


# =============================================================================
# 4. Shot-urile cu componente (componente.py)
# =============================================================================
def shot_motor_explodat(C):
    """Motorul din componente.shot_motor_explodat (axa pe +X, capacul spate spre cameră, bornele sus, studio
    negru cu softbox-uri în reflexii).  Explodarea 0 -> 1 de-a lungul axei; camera pornește aproape de motorul
    asamblat, privind dinspre capacul spate, și se retrage orbitând spre cadrul din 5.webp."""
    sc = C.reset_scene()
    M = C.build_materials(True)
    SM = C.studio_mats()
    C.shot_motor_explodat(M, SM)
    C.install_drivers(bpy.data.objects)
    S = C.SHOT["motor_explodat"]
    root = S["roots"][0][0]
    sc.world = S["world"]
    old = S["cam"]
    N = n_frames("motor_explodat", ARGS.fps)
    bake(root, '["factor_explodare"]', N, lambda u: ease(u, 0.12, 0.78))
    cam, tgt, foc = make_camera("CAM_motor_explodat", fstop=9.0, shift=(0.0, 0.04),
                                coll=bpy.data.collections["S_motor_explodat"])
    bpy.data.objects.remove(old, do_unlink=True)
    c0, c1 = Vector((0.0, 0.0, 0.0)), Vector((0.03, 0.0, 0.0))

    def fn(u):
        e = ease(u, 0.0, 1.0)
        k = ease(u, 0.05, 0.85)
        loc = sph(c1, lerp(1.22, 1.60, k), lerp(-158.0, -128.0, e), lerp(11.0, -5.5, e))
        return dict(loc=loc, tgt=lerp(c0, c1, k), lens=44.0)
    bake_camera(cam, tgt, foc, N, fn)
    setup_render(C, sc)
    C.setup_compositor(sc, **S["comp"])
    render_loop("motor_explodat", N, lambda f, p: render_still(p))


PK_EXPL = (0.10, 0.66)       # straturile urcă
PK_GLOW = (0.30, 0.74)       # celulele se aprind
PK_LIFT = 0.640              # cuva coboară cu 0.64 m la factor 1: ridicăm rădăcina ca să rămână pe podea


def shot_pachet_explodat(C):
    """Pachetul 190s31p (19 module, 5 890 celule) în studio întunecat albastru (ca 6.webp): straturile se
    separă pe verticală (cuva rămâne pe podea, capacul sus, ca în 7.png), iar celulele, suporturile și barele de
    sus se aprind cyan (emisie animată de la 0)."""
    sc = C.reset_scene()
    M = C.build_materials(True)
    SM = C.studio_mats()
    C.new_collection("A_pachet")
    root = C.build_pack(None, "Pachet", M, glow=True, light_modules=True)
    C.install_drivers(bpy.data.objects)
    st = C.new_collection("S_pachet")
    C.cyclorama(st, "Podea_albastra", SM["albastru"], 60.0, 24.0, 20.0, 6.0, 14.0, z0=-0.002)
    w = C.world_studio("W_pachet", (0.012, 0.018, 0.028), (0.0, 0.0, 0.0), (0.03, 0.045, 0.07),
                       [(-120.0, 60.0, 90.0, 30.0, 1.0), (90.0, 30.0, 140.0, 12.0, 1.2),
                        (180.0, 20.0, 30.0, 30.0, 0.7), (0.0, 20.0, 30.0, 30.0, 0.7)], 1.0,
                       cam_top=(0.03, 0.045, 0.07))
    sc.world = w
    T = (0.0, 0.0, 0.55)
    # cheia nu apare în reflexii: în placa de răcire (aluminiu periat) făcea o pată arsă care traversa cadrul;
    # reflexiile vin din softbox-urile lumii
    C.area(st, "L_cheie", (-1.4, -2.4, 5.4), T, 5.0, 3.0, E=1.5, color=(0.92, 0.96, 1.0), spread=90, glossy=False)
    C.area(st, "L_contur", (-4.5, 3.0, 2.6), T, 6.0, 0.6, E=2.6, color=(0.85, 0.92, 1.0), spread=50, glossy=False)
    # lateralul nu apare în reflexii: placa de răcire (aluminiu periat, anizotrop) îi întindea reflexia într-o pată
    # arsă la jumătatea explodării (găsit stingând pe rând luminile / softbox-urile lumii)
    C.area(st, "L_lateral", (4.8, 2.2, 1.8), T, 0.6, 4.0, E=1.6, color=(1.0, 0.97, 0.92), spread=60, glossy=False)
    C.area(st, "L_umplere", (4.0, -4.5, 1.6), T, 4.0, 2.0, E=0.45, spread=120)
    N = n_frames("pachet_explodat", ARGS.fps)
    bake(root, '["factor_explodare"]', N, lambda u: ease(u, *PK_EXPL))
    bake(root, "location", N, lambda u: (0.0, 0.0, PK_LIFT * ease(u, *PK_EXPL)))
    # emisia: materialele „glow” pornesc de la 0 și ajung la valorile din componente.build_materials(glow=True)
    for key in ("glow", "manta_glow", "suport_glow", "bara_glow"):
        mat = M[key]
        node = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        sock = node.inputs["Emission Strength"]
        full = sock.default_value
        for f in range(1, N + 1):
            sock.default_value = full * ease(u_of(f, N), *PK_GLOW)
            sock.keyframe_insert("default_value", frame=f)
        linear_keys([mat.node_tree])
    cam, tgt, foc = make_camera("CAM_pachet_explodat", fstop=11.0, coll=st)

    def fn(u):
        e = ease(u)
        k = ease(u, *PK_EXPL)
        c = lerp((0.0, 0.0, 0.10), (0.0, 0.0, 0.74), k)
        loc = sph(c, lerp(4.4, 6.2, k), lerp(-34.0, -52.0, e), lerp(27.0, 23.0, e))
        return dict(loc=loc, tgt=c, lens=36.0)
    bake_camera(cam, tgt, foc, N, fn)
    setup_render(C, sc)
    C.setup_compositor(sc, bloom=0.16, threshold=1.2, size=7, vignette=0.30)
    render_loop("pachet_explodat", N, lambda f, p: render_still(p))


def shot_celula(C):
    """Macro pe celula P50B din componente.shot_celula_macro (în picioare pe barele de cupru ale modulului,
    f/2.8, 100 mm): camera se apropie de la ~1.6× distanța cadrului de previzualizare, pe un arc ușor, cu focusul
    fix pe celulă (fundalul de celule și fire de bond se topește în bokeh)."""
    sc = C.reset_scene()
    M = C.build_materials(True)
    SM = C.studio_mats()
    C.shot_celula_macro(M, SM)
    C.install_drivers(bpy.data.objects)
    S = C.SHOT["celula_macro"]
    sc.world = S["world"]
    for root, f in S["roots"]:
        C.apply_explode(root, f)
    # aceleași puncte ca în componente.shot_celula_macro (cadrul modulului, rotit cu −20°)
    R = Matrix.Rotation(math.radians(-20), 3, "Z")
    zt = C.MOD["topBar"]
    W = lambda p: R @ (Vector(p) * C.S)
    T = W((300.0, -66.0, zt + 45.0))
    v0 = W((520.0, -560.0, zt + 300.0)) - T
    bpy.data.objects.remove(S["cam"], do_unlink=True)
    cam, tgt, foc = make_camera("CAM_celula", fstop=2.8, coll=bpy.data.collections["S_celula_macro"])
    N = n_frames("celula", ARGS.fps)

    def fn(u):
        e = ease(u)
        v = Matrix.Rotation(math.radians(lerp(11.0, -3.0, e)), 3, "Z") @ (v0 * lerp(1.65, 0.90, e))
        v.z *= lerp(1.12, 0.95, e)
        return dict(loc=T + v, tgt=T + Vector((0.012, 0.0, -0.008)), focus=T, lens=100.0)
    bake_camera(cam, tgt, foc, N, fn)
    setup_render(C, sc)
    C.setup_compositor(sc, **S["comp"])
    render_loop("celula", N, lambda f, p: render_still(p))


# =============================================================================
# 5. Video: ffmpeg (H.264, yuv420p, CRF 20, 24 fps) sau, fără ffmpeg, codorul din Blender
# =============================================================================
def find_ffmpeg():
    if ARGS.ffmpeg:
        return None if ARGS.ffmpeg.lower() == "niciunul" else ARGS.ffmpeg
    return shutil.which("ffmpeg")


def encode(shot):
    d = os.path.join(FRAMES_DIR, shot)
    N = n_frames(shot, ARGS.fps)
    missing = [f for f in range(1, N + 1) if not os.path.exists(os.path.join(d, f"{shot}_{f:04d}.png"))]
    if missing:
        log(f"{shot}: lipsesc {len(missing)} cadre (ex. {missing[:5]}): nu codez video")
        return None
    os.makedirs(VIDEO_DIR, exist_ok=True)
    out = os.path.join(VIDEO_DIR, shot + ".mp4")
    ff = find_ffmpeg()
    if ff is None:
        return encode_blender(shot, d, N, out)
    # ultimul cadru se clonează de două ori (tpad): minterpolate nu poate genera nimic după ultimul cadru de intrare,
    # iar fără el MP4-ul ar fi mai scurt cu 1/fps; ieșirea se taie exact la durata × 24 cadre
    pad = "tpad=stop_mode=clone:stop=2,"
    if ARGS.fps < 24:
        vf = pad + "minterpolate=fps=24:mi_mode=mci,format=yuv420p"     # 12 -> 24 cadre/s, interpolare cu mișcare
    elif ARGS.fps > 24:
        vf = pad + "fps=24,format=yuv420p"
    else:
        vf = "format=yuv420p"
    n_out = int(round(SHOTS[shot][0] * 24))
    crf = ARGS.crf
    while True:
        cmd = [ff, "-y", "-hide_banner", "-loglevel", "error", "-framerate", str(ARGS.fps), "-start_number", "1",
               "-i", os.path.join(d, f"{shot}_%04d.png"), "-vf", vf, "-r", "24", "-frames:v", str(n_out),
               "-c:v", "libx264",
               "-preset", "slow", "-crf", str(crf), "-pix_fmt", "yuv420p", "-profile:v", "high",
               "-movflags", "+faststart", out]
        log(f"ffmpeg: {' '.join(cmd)}")
        subprocess.run(cmd, check=True)
        mb = os.path.getsize(out) / 1e6
        if mb <= MAX_MB or crf >= 30:
            break
        log(f"{shot}.mp4 are {mb:.1f} MB > {MAX_MB} MB: recodez cu CRF {crf + 2}")
        crf += 2
    log(f"video: {out} ({mb:.2f} MB, CRF {crf}, 24 fps)")
    # cadrul din mijlocul MP4-ului, ca previzualizare (se citește la verificare)
    dur = SHOTS[shot][0]
    prev = os.path.join(PREV_DIR, f"video_{shot}.png")
    subprocess.run([ff, "-y", "-hide_banner", "-loglevel", "error", "-ss", f"{dur / 2:.3f}", "-i", out,
                    "-frames:v", "1", prev], check=True)
    log(f"previzualizare: {prev}")
    return out


def encode_blender(shot, d, N, out):
    """Fără ffmpeg: secvența de imagini în VSE -> MP4 H.264 (CRF „HIGH” = 20, yuv420p) cu codorul din Blender.
    Nu interpolează: la --fps 12 video-ul are 12 cadre/s (pentru 24 fps randați cu --fps 24)."""
    log(f"ffmpeg nu a fost găsit: codez {shot} cu codorul din Blender, {ARGS.fps} fps, fără interpolare")
    sc = bpy.data.scenes.new("_codare_" + shot)
    sc.render.resolution_x, sc.render.resolution_y = ARGS.res
    sc.render.resolution_percentage = 100
    sc.render.fps = ARGS.fps
    sc.frame_start, sc.frame_end = 1, N
    se = sc.sequence_editor_create()
    files = [f"{shot}_{f:04d}.png" for f in range(1, N + 1)]
    strip = se.sequences.new_image("cadre", os.path.join(d, files[0]), 1, 1)
    for fn in files[1:]:
        strip.elements.append(fn)
    strip.frame_final_duration = N
    sc.view_settings.view_transform = "Standard"
    r = sc.render
    r.image_settings.file_format = "FFMPEG"
    r.ffmpeg.format = "MPEG4"
    r.ffmpeg.codec = "H264"
    r.ffmpeg.constant_rate_factor = "HIGH"
    r.ffmpeg.ffmpeg_preset = "GOOD"
    r.ffmpeg.gopsize = ARGS.fps
    r.use_file_extension = False
    r.filepath = out
    bpy.ops.render.render(animation=True, scene=sc.name)
    bpy.data.scenes.remove(sc)
    log(f"video: {out} ({os.path.getsize(out) / 1e6:.2f} MB)")
    return out


# =============================================================================
# 6. Verificarea GPU-ului (PC-ul utilizatorului)
# =============================================================================
def verifica_gpu():
    prefs = bpy.context.preferences.addons["cycles"].preferences
    found = False
    for kind in ("CUDA", "OPTIX"):
        try:
            prefs.compute_device_type = kind
        except TypeError:
            log(f"{kind}: nesuportat de această versiune Blender")
            continue
        prefs.get_devices()
        devs = [d for d in prefs.devices if d.type == kind]
        log(f"{kind}: " + (", ".join(d.name for d in devs) if devs else "niciun dispozitiv"))
        found |= bool(devs)
    log("GPU utilizabil: DA (folosiți --gpu)" if found else "GPU utilizabil: NU (driver NVIDIA lipsă / prea vechi?)")


# =============================================================================
# main
# =============================================================================
def run_family(fam, shots):
    if fam == "masina":
        X = build_masina()
        for s in shots:
            {"masina_turnanta": shot_masina_turnanta, "xray_reveal": shot_xray_reveal,
             "scheletul": shot_scheletul}[s](X)
            if ARGS.salveaza:
                bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BUILD_DIR, f"shot_{s}.blend"), compress=True)
    else:
        C = load_componente()
        s = shots[0]
        {"motor_explodat": shot_motor_explodat, "pachet_explodat": shot_pachet_explodat,
         "celula": shot_celula}[s](C)
        if ARGS.salveaza:
            bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BUILD_DIR, f"shot_{s}.blend"), compress=True)


def main():
    if ARGS.verifica_gpu:
        verifica_gpu()
        return
    if not ARGS.shots:
        raise SystemExit("nimic de făcut: --shot NUME[,NUME] sau --toate (vezi antetul scriptului)")
    os.makedirs(FRAMES_DIR, exist_ok=True)
    groups = {}
    for s in ARGS.shots:
        groups.setdefault(SHOTS[s][1], []).append(s)
    # componentele: o scenă pe proces (reset_scene + cache-ul de plase din componente.py)
    jobs = []
    for fam, ss in groups.items():
        if fam == "masina":
            jobs.append((fam, ss))
        else:
            jobs += [(fam, [s]) for s in ss]
    if not ARGS.doar_video and len(jobs) > 1:
        # mai multe scene: câte un proces Blender pentru fiecare (aceleași argumente, alt --shot)
        rest, skip = [], False
        for tok in ARGS.argv:
            if skip:
                skip = False
                continue
            if tok == "--shot":
                skip = True
                continue
            if tok == "--toate":
                continue
            rest.append(tok)
        fails = []
        for fam, ss in jobs:
            cmd = [bpy.app.binary_path, "-b", "--python-exit-code", "1", "-P", os.path.abspath(__file__), "--",
                   "--shot", ",".join(ss)] + rest
            log(f"proces separat: {' '.join(cmd)}")
            r = subprocess.run(cmd)
            if r.returncode != 0:
                fails.append(",".join(ss))
        log("gata" + (f"; EȘUATE: {fails}" if fails else ""))
        if fails:
            sys.exit(1)
        return
    if not ARGS.doar_video:
        for fam, ss in jobs:
            run_family(fam, ss)
    if not ARGS.cadre and not ARGS.fara_video:
        for s in ARGS.shots:
            encode(s)
    log("gata")


main()
