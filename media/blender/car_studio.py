"""
car_studio.py  --  CAR SHELL + STUDIO SET for the CCA electric-drivetrain presentation
=====================================================================================

Generic premium 4-door GT fastback (no badges, no brand cues) in a dark seamless
studio, built 100 % procedurally (bpy / bmesh / modifiers / procedural shader nodes).
Deterministic: no random numbers, no downloads, no add-ons.

Run headless (Blender 4.2 LTS):

    blender42 -b -P car_studio.py                       # build + save .blend only
    blender42 -b -P car_studio.py -- --render           # + 4 previews (640x360, 16 spp)
    blender42 -b -P car_studio.py -- --render --views hero_34:paint,top_xray:xray \
                                     --res 1280 720 --spp 32 --tag final

Coordinate convention (metres, Z up, ground plane z = 0):
    +X = car forward (nose at x = +2.455, tail at x = -2.595)
    +Y = car left side,   origin = centre of the wheelbase on the ground.

Scene hierarchy (every object is parented under an Empty per assembly):

    CAR_ROOT                       custom prop "xray" (0 = graphite paint, 1 = x-ray shell)
      CAR_SHELL_ASM                body, glasshouse, lights (all x-ray aware)
      CAR_WHEELS_ASM
        WHEEL_FL / FR / RL / RR    hub carrier (static: caliper lives here)
          WHEEL_xx_SPIN            rotate about LOCAL Y for rolling
                                   (forward roll: +angle on L wheels, -angle on R wheels)
            rim / spokes / hub / tyre / brake disc
      CAR_MARKERS_ASM              AXLE_front, AXLE_rear, PACK_floor_envelope,
                                   MOUNT_motor_front / _rear_L / _rear_R
    STUDIO_ASM                     cyclorama, lights
    CAMERAS_ASM                    CAM_hero_34, CAM_side, CAM_top_xray (+ FOCUS_* empties)

Body look switch:  bpy.data.objects["CAR_ROOT"]["xray"] = 0.0 .. 1.0
(animatable; drives a Mix Shader in every shell material).  Alternatively call
set_body_look("paint" | "xray") which also swaps the material slots of the body to
MAT_body_paint / MAT_body_xray.
"""

import bpy
import bmesh
import math
import os
import sys
import time
import bisect
from mathutils import Vector, Matrix

T0 = time.time()
HERE = os.path.dirname(os.path.abspath(__file__))
BUILD_DIR = os.path.join(HERE, "build")
PREV_DIR = os.path.join(HERE, "previews")
BLEND_PATH = os.path.join(BUILD_DIR, "car_studio.blend")


def log(msg):
    print(f"[car_studio {time.time() - T0:6.1f}s] {msg}", flush=True)


# =============================================================================
# 1. KEY DIMENSIONS  (real-world scale)
# =============================================================================
WHEELBASE = 2.95
X_FA = +WHEELBASE / 2          # front axle x
X_RA = -WHEELBASE / 2          # rear axle x
TYRE_R = 0.3625                # 275/35 R21 -> 725 mm OD
AXLE_Z = 0.3600                # 2.5 mm static tyre squash so the car sits on the floor
TRACK_F_HALF = 0.815
TRACK_R_HALF = 0.810
TYRE_W_F = 0.275
TYRE_W_R = 0.295

XF0, XR0 = 1.950, -2.200       # where the main loft ends and the nose / tail caps begin
CAP_F = dict(x0=XF0, sign=+1, L=0.505, zc=0.42, n=3.0, nz=3.0, nzl=6.0)   # nose -> x = 2.455
CAP_R = dict(x0=XR0, sign=-1, L=0.395, zc=0.62, n=3.2, nz=4.0, nzl=6.0)   # tail -> x = -2.595

# Battery floor-pack envelope (between the axles, under the cabin floor)
PACK_X = (-1.040, 1.000)
PACK_Y = (-0.620, 0.620)
PACK_Z = (0.175, 0.305)

LIGHT_SCALE = 1.0              # global multiplier on all studio light powers (CLI: --light-scale)


# =============================================================================
# 2. SMOOTH 1-D PROFILES  (monotone cubic, zero slope at both ends)
# =============================================================================
class Profile:
    """Fritsch-Carlson monotone cubic Hermite through (x, y) keys.
    Zero slope at the end keys so the loft blends tangentially into the caps."""

    def __init__(self, keys):
        keys = sorted(keys)
        self.x = [k[0] for k in keys]
        self.y = [k[1] for k in keys]
        n = len(keys)
        self.h = [self.x[i + 1] - self.x[i] for i in range(n - 1)]
        d = [(self.y[i + 1] - self.y[i]) / self.h[i] for i in range(n - 1)]
        m = [0.0] * n
        for i in range(1, n - 1):
            if d[i - 1] * d[i] > 0:
                w1 = 2 * self.h[i] + self.h[i - 1]
                w2 = self.h[i] + 2 * self.h[i - 1]
                m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
        self.m = m

    def __call__(self, x):
        xs = self.x
        if x <= xs[0]:
            return self.y[0]
        if x >= xs[-1]:
            return self.y[-1]
        i = bisect.bisect_right(xs, x) - 1
        h = self.h[i]
        t = (x - xs[i]) / h
        t2, t3 = t * t, t * t * t
        return ((2 * t3 - 3 * t2 + 1) * self.y[i] + (t3 - 2 * t2 + t) * h * self.m[i]
                + (-2 * t3 + 3 * t2) * self.y[i + 1] + (t3 - t2) * h * self.m[i + 1])


# --- body side / plan profiles (x in metres) --------------------------------
ZT = Profile([(-2.200, 1.032), (-2.00, 1.030), (-1.60, 1.008), (-1.00, 0.992),
              (0.00, 0.985), (0.45, 0.955), (0.80, 0.910), (1.20, 0.838), (1.60, 0.755),
              (1.950, 0.690)])                                     # top (fender crown) height
ZSH = Profile([(-2.200, 0.738), (-1.90, 0.735), (-1.475, 0.715), (-0.80, 0.680), (0.00, 0.665),
               (0.80, 0.650), (1.475, 0.635), (1.950, 0.615)])     # shoulder crease height
ZB = Profile([(-2.200, 0.270), (-2.00, 0.240), (-1.80, 0.172), (-1.40, 0.145), (1.40, 0.145),
              (1.950, 0.175)])                                     # underbody
WS = Profile([(-2.200, 0.912), (-1.95, 0.950), (-1.75, 0.968), (-1.475, 0.976), (-1.15, 0.962),
              (-0.60, 0.930), (0.00, 0.924), (0.70, 0.934), (1.20, 0.950), (1.475, 0.957),
              (1.75, 0.945), (1.950, 0.918)])                      # half width at the crease
NU = Profile([(-2.200, 3.4), (-1.80, 3.4), (-1.20, 3.6), (0.40, 3.6), (1.00, 3.2), (1.950, 3.0)])
NL = Profile([(-2.200, 4.0), (-1.60, 4.6), (1.60, 4.6), (1.950, 4.2)])
TU = Profile([(-2.200, 0.32), (-1.80, 0.36), (-1.10, 0.40), (0.20, 0.40), (0.90, 0.30), (1.950, 0.26)])
TL = Profile([(-2.200, 0.10), (-1.475, 0.08), (-0.70, 0.14), (0.60, 0.14), (1.475, 0.08), (1.950, 0.10)])
DIP = Profile([(-2.200, 0.010), (-1.40, 0.004), (0.30, 0.004), (0.80, 0.016),
               (1.60, 0.022), (1.950, 0.018)])                     # bonnet valley between fenders

# --- glasshouse --------------------------------------------------------------
XG_R, XG_F = -2.130, 0.750     # rear-glass end (trunk lip) .. windscreen base (cowl)
ZG = Profile([(-2.130, 1.045), (-2.00, 1.110), (-1.70, 1.235), (-1.30, 1.360), (-0.90, 1.440),
              (-0.55, 1.452), (-0.25, 1.405), (0.10, 1.280), (0.45, 1.100), (0.750, 0.940)])
WB = Profile([(-2.130, 0.560), (-1.80, 0.650), (-1.30, 0.720), (-0.50, 0.745), (0.10, 0.735),
              (0.450, 0.700), (0.750, 0.620)])                                     # belt (glass base) half width
NG_EXP = 5.0                   # roof cross-section squareness
TUMBLE = 0.25                  # side-glass inward lean


def spow(v, e):
    return math.copysign(abs(v) ** e, v)


def body_params(x):
    return (ZT(x), ZSH(x), ZB(x), WS(x), NU(x), NL(x), TU(x), TL(x), DIP(x))


def ring_yz(p, th):
    """Body cross-section at one station.
    Two super-ellipse halves meet at the shoulder; each half is sheared inward
    (upper: tumblehome TU, lower: tuck-under TL) so the shoulder becomes a soft
    character crease running the length of the car.  A gaussian 'valley' (DIP)
    sinks the centre of the bonnet below the fender crowns.
    th = 0 -> left side (+Y) at the crease, pi/2 -> top, pi -> right, 3pi/2 -> bottom."""
    zt, zsh, zb, ws, nu, nl, tu, tl, dip = p
    c, s = math.cos(th), math.sin(th)
    if s >= 0.0:
        b = zt - zsh
        ys = ws * spow(c, 2.0 / nu)
        z = zsh + b * s ** (2.0 / nu)
        y = ys * (1.0 - tu * (z - zsh) / ws)
        z -= dip * math.exp(-(y / 0.42) ** 2)
    else:
        b = zsh - zb
        ys = ws * spow(c, 2.0 / nl)
        z = zsh - b * (-s) ** (2.0 / nl)
        y = ys * (1.0 - tl * (zsh - z) / ws)
    return y, z


def body_main(x, th):
    y, z = ring_yz(body_params(x), th)
    return (x, y, z)


def body_cap(cap, phi, th):
    """Nose / tail cap: the end ring is swept along x and shrunk towards (0, zc)
    with super-elliptic laws -> rounded plan corners.  The upper half rolls over
    softly (exponent nz) while the lower half keeps a crisp, near-vertical fascia
    down to the splitter / diffuser edge (exponent nzl); the exponent is blended
    smoothly across zc so the surface stays C1."""
    y, z = ring_yz(body_params(cap["x0"]), th)
    s, c = math.sin(phi), max(math.cos(phi), 0.0)
    x = cap["x0"] + cap["sign"] * cap["L"] * s ** (2.0 / cap["n"])
    ky = c ** (2.0 / cap["n"])
    w = min(max((z - cap["zc"] + 0.09) / 0.18, 0.0), 1.0)
    w = w * w * (3 - 2 * w)
    nz = cap["nzl"] * (1 - w) + cap["nz"] * w
    kz = c ** (2.0 / nz)
    return (x, y * ky, cap["zc"] + (z - cap["zc"]) * kz)


_UPPER_CACHE = {}


def upper_table(x):
    """(y ascending, z) samples of the upper half ring at station x (cached)."""
    key = round(x, 6)
    t = _UPPER_CACHE.get(key)
    if t is None:
        p = body_params(x)
        pts = [ring_yz(p, (math.pi / 2) * k / 96) for k in range(97)]
        pts.sort()
        t = ([q[0] for q in pts], [q[1] for q in pts])
        _UPPER_CACHE[key] = t
    return t


def interp_tab(tab, y):
    ys, zs = tab
    y = abs(y)
    if y <= ys[0]:
        return zs[0]
    if y >= ys[-1]:
        return zs[-1]
    i = bisect.bisect_right(ys, y) - 1
    f = (y - ys[i]) / (ys[i + 1] - ys[i])
    return zs[i] + f * (zs[i + 1] - zs[i])


def body_top_z(x, y):
    """Height of the upper body surface at lateral position y (for glass clamping)."""
    return interp_tab(upper_table(x), y)


def smax(a, b, k):
    h = max(k - abs(a - b), 0.0) / k
    return max(a, b) + h * h * k * 0.25


def glass_point(x, psi):
    """Glasshouse cross-section: belt point ON the body skin at half-width WB(x),
    super-elliptic roof, inward shear for tumblehome, smoothly clamped 4 mm above
    the body skin so it always seats cleanly on the shoulders / bonnet."""
    yb = WB(x)
    zbelt = body_top_z(x, yb)
    zbase = zbelt - 0.010
    zg = ZG(x)
    h = max(zg - zbase, 1e-4)
    c, s = math.cos(psi), math.sin(psi)
    f = abs(s) ** (2.0 / NG_EXP)
    y = yb * spow(c, 2.0 / NG_EXP) * (1.0 - TUMBLE * f)
    z = zbase + h * f
    z = smax(z, body_top_z(x, y) + 0.004, 0.012)
    return (x, y, z)


# =============================================================================
# 3. SAMPLING HELPERS
# =============================================================================
def equalize(fn, t0, t1, nseg, dense=3000):
    """Parameters t0..t1 (nseg+1 values) equally spaced in arc length of fn(t)."""
    ts = [t0 + (t1 - t0) * i / dense for i in range(dense + 1)]
    pts = [fn(t) for t in ts]
    acc = [0.0]
    for i in range(1, len(pts)):
        acc.append(acc[-1] + math.dist(pts[i], pts[i - 1]))
    out = []
    for k in range(nseg + 1):
        target = acc[-1] * k / nseg
        i = min(bisect.bisect_left(acc, target), dense)
        if i == 0:
            out.append(ts[0])
            continue
        a0, a1 = acc[i - 1], acc[i]
        f = 0.0 if a1 == a0 else (target - a0) / (a1 - a0)
        out.append(ts[i - 1] + f * (ts[i] - ts[i - 1]))
    out[0], out[-1] = t0, t1
    return out


def ring_thetas(nq=48):
    """Symmetric (left/right) arc-length-equalised ring parameters, 4*nq values."""
    p = body_params(0.0)
    up = equalize(lambda t: ring_yz(p, t), 0.0, math.pi / 2, nq)
    lo = equalize(lambda t: ring_yz(p, t), math.pi, 1.5 * math.pi, nq)
    q1 = up[:-1]
    q2 = [math.pi - t for t in reversed(up)][:-1]
    q3 = lo[:-1]
    q4 = [3 * math.pi - t for t in reversed(lo)][:-1]
    return q1 + q2 + q3 + q4


# =============================================================================
# 4. MESH / OBJECT HELPERS
# =============================================================================
COLL = {"cur": None}       # collection new objects go to (set per assembly in build())


def link(obj, parent=None, coll=None):
    (coll or COLL["cur"] or bpy.context.scene.collection).objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def new_empty(name, loc=(0, 0, 0), parent=None, coll=None, kind="PLAIN_AXES", size=0.3):
    e = bpy.data.objects.new(name, None)
    e.empty_display_type = kind
    e.empty_display_size = size
    e.location = loc
    return link(e, parent, coll)


def mesh_from_grid(name, rings, closed_v=True, pole_a=None, pole_b=None, mat_fn=None):
    """rings: list of lists of 3-tuples (same length). Quads between consecutive rings.
    pole_a / pole_b: optional single vertex closing the first / last ring with a fan."""
    nv = len(rings[0])
    verts, faces, mats = [], [], []
    for r in rings:
        verts.extend(r)
    nr = len(rings)
    segs = nv if closed_v else nv - 1
    for i in range(nr - 1):
        for j in range(segs):
            j1 = (j + 1) % nv
            faces.append((i * nv + j, i * nv + j1, (i + 1) * nv + j1, (i + 1) * nv + j))
            mats.append(mat_fn("quad", i, j) if mat_fn else 0)
    if pole_a is not None:
        ia = len(verts)
        verts.append(pole_a)
        for j in range(segs):
            faces.append((ia, (j + 1) % nv, j))
            mats.append(mat_fn("pole_a", 0, j) if mat_fn else 0)
    if pole_b is not None:
        ib = len(verts)
        verts.append(pole_b)
        base = (nr - 1) * nv
        for j in range(segs):
            faces.append((ib, base + j, base + (j + 1) % nv))
            mats.append(mat_fn("pole_b", nr - 1, j) if mat_fn else 0)
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.polygons.foreach_set("material_index", mats)
    me.update()
    return me


def orient_outward(me, centre_fn):
    """Flip all faces if most face normals point towards centre_fn(face_centre)."""
    score = 0.0
    for poly in me.polygons:
        c = poly.center
        score += poly.normal.dot(c - centre_fn(c))
    if score < 0:
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
        bm.to_mesh(me)
        bm.free()
        me.update()


def revolve(name, profile, segs=96, closed_profile=True, axis_y=True):
    """Lathe a (r, y) profile about the local Y axis."""
    rings = []
    for k in range(segs):
        a = 2 * math.pi * k / segs
        ca, sa = math.cos(a), math.sin(a)
        rings.append([(r * ca, y, r * sa) for (r, y) in profile])
    # rings = angular stations (wrap); profile points = v direction
    nv = len(profile)
    verts, faces = [], []
    for r in rings:
        verts.extend(r)
    pseg = nv if closed_profile else nv - 1
    for i in range(segs):
        i1 = (i + 1) % segs
        for j in range(pseg):
            j1 = (j + 1) % nv
            faces.append((i * nv + j, i * nv + j1, i1 * nv + j1, i1 * nv + j))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    return me


def obj_from_mesh(name, me, mats, parent, coll=None, smooth=True):
    ob = bpy.data.objects.new(name, me)
    for m in mats:
        me.materials.append(m)
    if smooth:
        me.shade_smooth()
    return link(ob, parent, coll)


def set_active(ob):
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)


def smooth_by_angle(ob, deg):
    set_active(ob)
    try:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(deg), keep_sharp_edges=True)
    except Exception as exc:  # pragma: no cover - fallback for older builds
        log(f"shade_smooth_by_angle failed ({exc}); using plain smooth")
        ob.data.shade_smooth()


# =============================================================================
# 5. MATERIALS  (procedural Principled BSDF networks)
# =============================================================================
def new_mat(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    return m, nt


def principled(nt, **kw):
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    for k, v in kw.items():
        b.inputs[k].default_value = v
    return b


def out_node(nt, shader, loc=(600, 0)):
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    o.location = loc
    nt.links.new(shader.outputs[0], o.inputs["Surface"])
    return o


def tex_coord(nt):
    return nt.nodes.new("ShaderNodeTexCoord")


def build_xray_group():
    """NG_xray_shell: see-through shell.  Face-on it is almost fully transparent (the
    powertrain inside reads clearly); towards grazing angles it turns into frosted,
    pale-blue glass and finally a thin glowing cyan fresnel rim.  Back faces glow less
    so the near silhouette dominates."""
    ng = bpy.data.node_groups.get("NG_xray_shell")
    if ng:
        return ng
    ng = bpy.data.node_groups.new("NG_xray_shell", "ShaderNodeTree")
    ng.interface.new_socket("Shader", in_out="OUTPUT", socket_type="NodeSocketShader")
    s = ng.interface.new_socket("Glow", in_out="INPUT", socket_type="NodeSocketFloat")
    s.default_value = 6.0
    N, L = ng.nodes, ng.links
    gin, gout = N.new("NodeGroupInput"), N.new("NodeGroupOutput")

    def math_node(op, a=None, b=None):
        m = N.new("ShaderNodeMath"); m.operation = op
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                m.inputs[i].default_value = v
            else:
                L.new(v, m.inputs[i])
        return m.outputs[0]

    lw = N.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.25
    geo = N.new("ShaderNodeNewGeometry")
    facing = lw.outputs["Facing"]
    edge = math_node("POWER", facing, 2.5)                       # 0 face-on .. 1 grazing
    frost_amt = math_node("ADD", math_node("MULTIPLY", edge, 0.40), 0.03)
    transp = N.new("ShaderNodeBsdfTransparent")
    frost = N.new("ShaderNodeBsdfGlossy")
    frost.inputs["Roughness"].default_value = 0.28
    frost.inputs["Color"].default_value = (0.22, 0.36, 0.50, 1)
    shell = N.new("ShaderNodeMixShader")
    L.new(frost_amt, shell.inputs[0]); L.new(transp.outputs[0], shell.inputs[1])
    L.new(frost.outputs[0], shell.inputs[2])
    # crisp reflections (strip lights still trace the form)
    gloss = N.new("ShaderNodeBsdfGlossy")
    gloss.inputs["Roughness"].default_value = 0.04
    fr = N.new("ShaderNodeFresnel"); fr.inputs["IOR"].default_value = 1.45
    refl = N.new("ShaderNodeMixShader")
    L.new(math_node("MULTIPLY", fr.outputs[0], 0.35), refl.inputs[0])
    L.new(shell.outputs[0], refl.inputs[1]); L.new(gloss.outputs[0], refl.inputs[2])
    # thin glowing rim; back faces at 35 %
    rim = math_node("POWER", facing, 4.0)
    side = math_node("SUBTRACT", 1.0, math_node("MULTIPLY", geo.outputs["Backfacing"], 0.65))
    strength = math_node("MULTIPLY", math_node("MULTIPLY", rim, side), gin.outputs["Glow"])
    em = N.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (0.15, 0.55, 1.0, 1)
    L.new(strength, em.inputs["Strength"])
    add = N.new("ShaderNodeAddShader")
    L.new(refl.outputs[0], add.inputs[0]); L.new(em.outputs[0], add.inputs[1])
    L.new(add.outputs[0], gout.inputs[0])
    return ng


XRAY_TARGETS = []   # (material, mix node) pairs, wired to CAR_ROOT["xray"] later


def xray_wrap(mat, glow=6.0):
    """Insert Mix(original, NG_xray_shell) before the material output; fac driven later."""
    nt = mat.node_tree
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    src = out.inputs["Surface"].links[0].from_socket
    grp = nt.nodes.new("ShaderNodeGroup")
    grp.node_tree = build_xray_group()
    grp.inputs["Glow"].default_value = glow
    mix = nt.nodes.new("ShaderNodeMixShader")
    mix.name = "XRAY_MIX"
    mix.inputs[0].default_value = 0.0
    nt.links.new(src, mix.inputs[1])
    nt.links.new(grp.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    XRAY_TARGETS.append((mat, mix))
    return mat


# Panel gaps / flush handles / charge flap, painted procedurally into the body shader.
# Seams are planes x = a + b*z, active for z in [z0, z1] and |y| > ymin (car sides).
SEAMS_X = [(0.70, -0.25, 0.20, 0.935, 0.55),     # front door leading edge (follows the A-pillar rake)
           (-0.56, 0.00, 0.20, 0.975, 0.55),     # front / rear door split (B-pillar)
           (-1.12, 0.00, 0.55, 0.975, 0.55)]     # rear door trailing edge (above the rear arch)
SEAMS_Y = [(0.640, 0.86, 2.22, 0.62)]            # bonnet shut lines |y| = c for x in [x0, x1], z > z0
SEAMS_XT = [(0.86, 0.64, 0.80)]                  # bonnet rear edge x = c for |y| < ymax, z > z0
HANDLES = [(0.02, 0.20, 0.852, 0.880), (-0.98, -0.80, 0.858, 0.886)]   # x0, x1, z0, z1 (both sides)
FLAP = (-1.96, -1.80, 0.800, 0.895)              # charge-port flap, left rear wing only
GAP = 0.0022                                     # half gap width (m)


def seam_mask(nt, xyz):
    """Return a node socket = 1 inside a panel gap, 0 elsewhere (object space)."""
    N, L = nt.nodes, nt.links

    def m(op, a, b=None, clamp=False):
        n = N.new("ShaderNodeMath"); n.operation = op; n.use_clamp = clamp
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                L.new(v, n.inputs[i])
        return n.outputs[0]

    X, Y, Z = xyz.outputs[0], xyz.outputs[1], xyz.outputs[2]
    AY = m("ABSOLUTE", Y)

    def line(dist):                              # 1 at the seam centre, 0 beyond GAP
        return m("SUBTRACT", 1.0, m("DIVIDE", m("ABSOLUTE", dist), GAP), clamp=True)

    def between(v, lo, hi):
        return m("MULTIPLY", m("GREATER_THAN", v, lo), m("LESS_THAN", v, hi))

    terms = []
    for a, b, z0, z1, ymin in SEAMS_X:
        d = m("SUBTRACT", X, m("ADD", m("MULTIPLY", Z, b), a))
        terms.append(m("MULTIPLY", m("MULTIPLY", line(d), between(Z, z0, z1)),
                       m("GREATER_THAN", AY, ymin)))
    for c, x0, x1, z0 in SEAMS_Y:
        terms.append(m("MULTIPLY", m("MULTIPLY", line(m("SUBTRACT", AY, c)), between(X, x0, x1)),
                       m("GREATER_THAN", Z, z0)))
    for c, ymax, z0 in SEAMS_XT:
        terms.append(m("MULTIPLY", m("MULTIPLY", line(m("SUBTRACT", X, c)), m("LESS_THAN", AY, ymax)),
                       m("GREATER_THAN", Z, z0)))

    def outline(x0, x1, z0, z1, extra=None):
        outer = m("MULTIPLY", between(X, x0 - GAP, x1 + GAP), between(Z, z0 - GAP, z1 + GAP))
        inner = m("MULTIPLY", between(X, x0 + GAP, x1 - GAP), between(Z, z0 + GAP, z1 - GAP))
        o = m("MULTIPLY", m("SUBTRACT", outer, inner), m("GREATER_THAN", AY, 0.5))
        return m("MULTIPLY", o, extra) if extra is not None else o

    for x0, x1, z0, z1 in HANDLES:
        terms.append(outline(x0, x1, z0, z1))
    terms.append(outline(*FLAP, extra=m("GREATER_THAN", Y, 0.0)))
    acc = terms[0]
    for t in terms[1:]:
        acc = m("MAXIMUM", acc, t)
    return acc


def mat_paint():
    """Deep graphite metallic with metallic flake and a glassy clear coat, plus
    procedural panel gaps (doors, bonnet), flush door handles and a charge flap."""
    m, nt = new_mat("MAT_body_paint")
    tc = tex_coord(nt)
    flake = nt.nodes.new("ShaderNodeTexVoronoi")
    flake.inputs["Scale"].default_value = 2600.0
    nt.links.new(tc.outputs["Object"], flake.inputs["Vector"])
    fbump = nt.nodes.new("ShaderNodeBump")
    fbump.inputs["Strength"].default_value = 0.10
    fbump.inputs["Distance"].default_value = 0.0005
    nt.links.new(flake.outputs["Distance"], fbump.inputs["Height"])
    xyz = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], xyz.inputs[0])
    gap = seam_mask(nt, xyz)
    gbump = nt.nodes.new("ShaderNodeBump")
    gbump.invert = True
    gbump.inputs["Strength"].default_value = 0.8
    gbump.inputs["Distance"].default_value = 0.003
    nt.links.new(gap, gbump.inputs["Height"])
    nt.links.new(fbump.outputs["Normal"], gbump.inputs["Normal"])
    cbump = nt.nodes.new("ShaderNodeBump")
    cbump.invert = True
    cbump.inputs["Strength"].default_value = 0.8
    cbump.inputs["Distance"].default_value = 0.003
    nt.links.new(gap, cbump.inputs["Height"])
    # subtle colour variation with view angle (travel) for a richer metallic
    lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = 0.4
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.050, 0.054, 0.060, 1)   # face-on: graphite
    ramp.color_ramp.elements[1].color = (0.012, 0.013, 0.016, 1)   # flop: near black
    nt.links.new(lw.outputs["Facing"], ramp.inputs["Fac"])
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
    nt.links.new(gap, mix.inputs["Factor"])
    nt.links.new(ramp.outputs["Color"], mix.inputs[6])
    mix.inputs[7].default_value = (0.0, 0.0, 0.0, 1)
    b = principled(nt, **{"Metallic": 0.85, "Roughness": 0.30, "Coat Weight": 1.0,
                          "Coat Roughness": 0.018, "Coat IOR": 1.52,
                          "Specular IOR Level": 0.5})
    nt.links.new(mix.outputs[2], b.inputs["Base Color"])
    nt.links.new(gbump.outputs["Normal"], b.inputs["Normal"])
    nt.links.new(cbump.outputs["Normal"], b.inputs["Coat Normal"])
    out_node(nt, b)
    return xray_wrap(m)


def mat_arch_liner():
    """Wheel-arch liner: satin black; in x-ray mode it vanishes completely so the
    liners do not clutter the see-through shell."""
    m = mat_satin_black("MAT_arch_liner", rough=0.6, color=0.01)
    nt = m.node_tree
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    src = out.inputs["Surface"].links[0].from_socket
    tr = nt.nodes.new("ShaderNodeBsdfTransparent")
    mix = nt.nodes.new("ShaderNodeMixShader"); mix.name = "XRAY_MIX"
    nt.links.new(src, mix.inputs[1]); nt.links.new(tr.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])
    XRAY_TARGETS.append((m, mix))
    return m


def mat_satin_black(name="MAT_trim_satin_black", rough=0.42, color=0.018):
    m, nt = new_mat(name)
    tc = tex_coord(nt)
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 400.0
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.05
    nt.links.new(nz.outputs["Fac"], bump.inputs["Height"])
    b = principled(nt, **{"Base Color": (color, color, color * 1.05, 1), "Roughness": rough,
                          "Specular IOR Level": 0.5})
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    out_node(nt, b)
    return m


def mat_piano_black(name="MAT_trim_piano_black"):
    m, nt = new_mat(name)
    b = principled(nt, **{"Base Color": (0.004, 0.004, 0.005, 1), "Roughness": 0.12,
                          "Coat Weight": 1.0, "Coat Roughness": 0.02})
    out_node(nt, b)
    return m


def mat_grille():
    """Gloss-black closed EV grille with fine horizontal blades (procedural bump)."""
    m, nt = new_mat("MAT_grille_black")
    tc = tex_coord(nt)
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"; wave.bands_direction = "Z"
    wave.inputs["Scale"].default_value = 12.0
    wave.inputs["Distortion"].default_value = 0.0
    nt.links.new(tc.outputs["Object"], wave.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.45
    bump.inputs["Distance"].default_value = 0.002
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    b = principled(nt, **{"Base Color": (0.006, 0.006, 0.007, 1), "Roughness": 0.18,
                          "Metallic": 0.2, "Coat Weight": 0.6, "Coat Roughness": 0.05})
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    out_node(nt, b)
    return m


def mat_glass_tint():
    """Dark privacy glass: very low transmission, strong clean reflections."""
    m, nt = new_mat("MAT_glass_tinted")
    b = principled(nt, **{"Base Color": (0.010, 0.012, 0.014, 1), "Roughness": 0.02,
                          "Transmission Weight": 0.0, "IOR": 1.52, "Coat Weight": 0.0,
                          "Specular IOR Level": 0.6})
    out_node(nt, b)
    return m


def mat_lens(name, color, rough=0.05, transmission=0.6):
    m, nt = new_mat(name)
    b = principled(nt, **{"Base Color": (*color, 1), "Roughness": rough,
                          "Transmission Weight": transmission, "IOR": 1.49})
    out_node(nt, b)
    return m


def mat_headlamp():
    """Headlamp housing seen through the cover glass: smoked chrome reflector."""
    m, nt = new_mat("MAT_headlight_lens")
    b = principled(nt, **{"Base Color": (0.10, 0.105, 0.11, 1), "Metallic": 0.9,
                          "Roughness": 0.10, "Coat Weight": 1.0, "Coat Roughness": 0.01,
                          "Coat Tint": (0.55, 0.58, 0.62, 1)})
    out_node(nt, b)
    return m


def mat_emit(name, color, strength):
    m, nt = new_mat(name)
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = (*color, 1)
    em.inputs["Strength"].default_value = strength
    out_node(nt, em)
    return m


def mat_tyre():
    """Rubber: satin black, slight sheen, fine micro-texture."""
    m, nt = new_mat("MAT_tyre_rubber")
    tc = tex_coord(nt)
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 900.0
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.15
    nt.links.new(nz.outputs["Fac"], bump.inputs["Height"])
    b = principled(nt, **{"Base Color": (0.012, 0.012, 0.013, 1), "Roughness": 0.74,
                          "Sheen Weight": 0.04, "Specular IOR Level": 0.35})
    nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    out_node(nt, b)
    return m


def mat_anodised(name, color, rough=0.25, aniso=0.6):
    """Anodised / machined aluminium with circumferential brushing about local Y."""
    m, nt = new_mat(name)
    tang = nt.nodes.new("ShaderNodeTangent")
    tang.direction_type = "RADIAL"; tang.axis = "Y"
    b = principled(nt, **{"Base Color": (*color, 1), "Metallic": 1.0, "Roughness": rough,
                          "Anisotropic": aniso})
    nt.links.new(tang.outputs[0], b.inputs["Tangent"])
    out_node(nt, b)
    return m


def mat_brushed_steel():
    m, nt = new_mat("MAT_brake_disc_steel")
    tang = nt.nodes.new("ShaderNodeTangent")
    tang.direction_type = "RADIAL"; tang.axis = "Y"
    tc = tex_coord(nt)
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 60.0
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    rr = nt.nodes.new("ShaderNodeMapRange")
    rr.inputs["To Min"].default_value = 0.22; rr.inputs["To Max"].default_value = 0.38
    nt.links.new(nz.outputs["Fac"], rr.inputs["Value"])
    b = principled(nt, **{"Base Color": (0.42, 0.42, 0.43, 1), "Metallic": 1.0,
                          "Anisotropic": 0.8})
    nt.links.new(rr.outputs[0], b.inputs["Roughness"])
    nt.links.new(tang.outputs[0], b.inputs["Tangent"])
    out_node(nt, b)
    return m


def mat_floor():
    """Dark seamless studio floor / cyc: near-black, softly glossy with roughness break-up."""
    m, nt = new_mat("MAT_studio_floor")
    tc = tex_coord(nt)
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 0.6
    nz.inputs["Detail"].default_value = 6.0
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    rr = nt.nodes.new("ShaderNodeMapRange")
    rr.inputs["To Min"].default_value = 0.11; rr.inputs["To Max"].default_value = 0.24
    nt.links.new(nz.outputs["Fac"], rr.inputs["Value"])
    b = principled(nt, **{"Base Color": (0.012, 0.0125, 0.0135, 1), "Specular IOR Level": 0.22})
    nt.links.new(rr.outputs[0], b.inputs["Roughness"])
    out_node(nt, b)
    return m


def mat_xray_only():
    m, nt = new_mat("MAT_body_xray")
    g = nt.nodes.new("ShaderNodeGroup"); g.node_tree = build_xray_group()
    out_node(nt, g)
    return m


def build_materials():
    M = {}
    M["paint"] = mat_paint()
    M["trim"] = xray_wrap(mat_satin_black())
    M["liner"] = mat_arch_liner()
    M["grille"] = xray_wrap(mat_grille())
    M["glass"] = xray_wrap(mat_glass_tint(), glow=3.0)
    M["piano"] = xray_wrap(mat_piano_black())
    M["head_lens"] = xray_wrap(mat_headlamp(), 3.0)
    M["tail_lens"] = xray_wrap(mat_lens("MAT_taillight_lens", (0.10, 0.004, 0.004), 0.04, 0.5), 1.5)
    M["drl"] = mat_emit("MAT_light_drl", (0.85, 0.92, 1.0), 60.0)
    M["beam"] = mat_emit("MAT_light_beam", (1.0, 0.97, 0.92), 12.0)
    M["tail"] = mat_emit("MAT_light_tail", (1.0, 0.02, 0.01), 30.0)
    M["tyre"] = mat_tyre()
    M["rim"] = mat_anodised("MAT_rim_anodised_alu", (0.30, 0.31, 0.33), 0.22, 0.5)
    M["rim_lip"] = mat_anodised("MAT_rim_machined_lip", (0.80, 0.80, 0.82), 0.12, 0.7)
    M["hub"] = mat_anodised("MAT_hub_dark", (0.05, 0.05, 0.055), 0.30, 0.3)
    M["disc"] = mat_brushed_steel()
    M["caliper"] = mat_anodised("MAT_caliper_copper", (0.70, 0.28, 0.12), 0.32, 0.2)
    M["lug"] = mat_anodised("MAT_lug_steel", (0.60, 0.60, 0.62), 0.20, 0.0)
    M["floor"] = mat_floor()
    M["xray_only"] = mat_xray_only()
    return M


# =============================================================================
# 6. CAR SHELL
# =============================================================================
TH = []          # ring parameters (filled in build_body)
PHI_GRILLE = math.radians(63.0)
BOT0, BOT1 = math.radians(222.0), math.radians(318.0)


def build_body(M, parent):
    global TH
    TH = ring_thetas(48)
    nth = len(TH)

    def cap_phis(cap):
        R = 0.32
        f = lambda ph: (cap["L"] * math.sin(ph) ** (2 / cap["n"]),
                        R * max(math.cos(ph), 0) ** (2 / cap["nz"]))
        return equalize(f, 0.0, math.pi / 2, 26)

    phis_f = cap_phis(CAP_F)
    phis_r = cap_phis(CAP_R)
    n_main = 181
    xs = [XR0 + (XF0 - XR0) * i / (n_main - 1) for i in range(n_main)]

    rings, meta = [], []
    for ph in reversed(phis_r[1:-1]):                  # tail cap (pole side first)
        rings.append([body_cap(CAP_R, ph, t) for t in TH]); meta.append(("r", ph))
    for x in xs:
        rings.append([body_main(x, t) for t in TH]); meta.append(("m", x))
    for ph in phis_f[1:-1]:                             # nose cap
        rings.append([body_cap(CAP_F, ph, t) for t in TH]); meta.append(("f", ph))
    pole_r = (XR0 - CAP_R["L"], 0.0, CAP_R["zc"])
    pole_f = (XF0 + CAP_F["L"], 0.0, CAP_F["zc"])

    def th_mid(j):
        a = TH[j]
        b = TH[(j + 1) % nth] + (2 * math.pi if j == nth - 1 else 0.0)
        return 0.5 * (a + b)

    # material slots: 0 paint, 1 satin trim, 2 grille
    def mat_fn(kind, i, j):
        tm = th_mid(j)
        if BOT0 < tm < BOT1:
            return 1
        if kind == "pole_b":
            return 2
        if kind == "pole_a":
            return 0
        k0, k1 = meta[i], meta[min(i + 1, len(meta) - 1)]
        if k0[0] == "f" and k1[0] == "f" and min(k0[1], k1[1]) > PHI_GRILLE:
            return 2
        if k0[0] == "f" and i + 1 == len(meta):
            return 2
        return 0

    me = mesh_from_grid("CAR_body", rings, True, pole_r, pole_f, mat_fn)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me); bm.free()
    body = obj_from_mesh("CAR_body", me, [M["paint"], M["trim"], M["grille"]], parent)

    # --- wheel arches: boolean cylinders (only the outboard part, |y| > 0.60) -------------
    cut_me = bpy.data.meshes.new("CUT_arches")
    bm = bmesh.new()
    for (xa, r) in ((X_FA, 0.398), (X_RA, 0.405)):
        for side in (+1, -1):
            res = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=128,
                                        radius1=r, radius2=r, depth=0.70)
            mtx = Matrix.Translation((xa, side * 0.95, AXLE_Z)) @ Matrix.Rotation(math.pi / 2, 4, "X")
            bmesh.ops.transform(bm, matrix=mtx, verts=res["verts"])
    bm.to_mesh(cut_me); bm.free()
    cutter = bpy.data.objects.new("CUT_arches", cut_me)
    cut_me.materials.append(M["liner"])
    link(cutter)
    cutter.hide_render = True
    mod = body.modifiers.new("ARCHES", "BOOLEAN")
    mod.operation = "DIFFERENCE"; mod.solver = "EXACT"; mod.object = cutter
    mod.material_mode = "TRANSFER"
    bev = body.modifiers.new("ARCH_LIP", "BEVEL")
    bev.limit_method = "ANGLE"; bev.angle_limit = math.radians(35)
    bev.width = 0.007; bev.segments = 3
    set_active(body)
    bpy.ops.object.modifier_apply(modifier="ARCHES")
    bpy.ops.object.modifier_apply(modifier="ARCH_LIP")
    bpy.data.objects.remove(cutter); bpy.data.meshes.remove(cut_me)
    smooth_by_angle(body, 40)
    log(f"body: {len(body.data.vertices)} verts")
    return body


def build_glasshouse(M, parent):
    n_x = 161
    xs = [XG_R + (XG_F - XG_R) * i / (n_x - 1) for i in range(n_x)]
    psis = equalize(lambda t: glass_point(-0.6, t)[1:], 0.0, math.pi, 96)
    rings = [[glass_point(x, ps) for ps in psis] for x in xs]

    D = math.degrees
    WIN_TOP, RAIL_TOP, BELT = 40.0, 47.0, 2.0
    X_WS, X_RW, X_SAIL, X_AQ = -0.25, -1.20, -1.62, 0.42
    B0, B1 = -0.62, -0.52

    # slots: 0 glass, 1 paint, 2 piano black
    def mat_fn(kind, i, j):
        x = 0.5 * (xs[i] + xs[i + 1])
        p = D(0.5 * (psis[j] + psis[j + 1]))
        q = min(p, 180.0 - p)                          # distance from belt in degrees
        if q < BELT:
            return 2                                   # belt seal
        if q < WIN_TOP:                                # side window zone
            if x < X_SAIL or x > X_AQ:
                return 1                               # sail panel / A-pillar root
            if B0 < x < B1:
                return 2                               # B-pillar
            return 0
        if q < WIN_TOP + 1.6:
            return 2                                   # DLO upper frame
        if q < RAIL_TOP:
            return 1                                   # roof rail / A- & C-pillars
        if X_RW < x < X_WS:
            return 1                                   # roof panel
        return 0                                       # windscreen / rear screen

    me = mesh_from_grid("CAR_glasshouse", rings, closed_v=False, mat_fn=mat_fn)
    orient_outward(me, lambda c: Vector((c.x, 0.0, 0.9)))
    ob = obj_from_mesh("CAR_glasshouse", me, [M["glass"], M["paint"], M["piano"]], parent)
    return ob


def surface_patch(name, fn, u0, u1, v0, v1, nu, nv, offset, centre_fn, mats, parent,
                  taper=4.0):
    """Conforming patch on a parametric surface fn(u, v), offset along the normal.
    The v-extent tapers super-elliptically towards both u ends -> rounded strip ends."""
    vc, vh = 0.5 * (v0 + v1), 0.5 * (v1 - v0)
    eps = 1e-4
    rings = []
    for a in range(nu + 1):
        su = -1.0 + 2.0 * a / nu
        u = 0.5 * (u0 + u1) + 0.5 * (u1 - u0) * su
        tw = (1.0 - abs(su) ** taper) ** (1.0 / taper) if taper else 1.0
        tw = max(tw, 0.04)
        row = []
        for b in range(nv + 1):
            v = vc + vh * tw * (-1.0 + 2.0 * b / nv)
            P = Vector(fn(u, v))
            du = Vector(fn(u + eps, v)) - Vector(fn(u - eps, v))
            dv = Vector(fn(u, v + eps)) - Vector(fn(u, v - eps))
            n = du.cross(dv).normalized()
            if n.dot(P - centre_fn(P)) < 0:
                n = -n
            row.append(tuple(P + n * offset))
        rings.append(row)
    me = mesh_from_grid(name, rings, closed_v=False)
    orient_outward(me, centre_fn)
    return obj_from_mesh(name, me, mats, parent)


def build_lights(M, parent):
    r = math.radians
    cf = lambda P: Vector((XF0 - 0.3, 0.0, CAP_F["zc"]))
    cr = lambda P: Vector((XR0 + 0.3, 0.0, CAP_R["zc"]))
    front = lambda u, v: body_cap(CAP_F, u, v)
    rear = lambda u, v: body_cap(CAP_R, u, v)
    objs = []
    for side, tag in ((+1, "L"), (-1, "R")):
        th = (lambda a: r(a)) if side > 0 else (lambda a: math.pi - r(a))
        # swept headlamp: starts on the front wing, wraps onto the nose corner
        lo, hi = sorted((th(11.0), th(31.0)))
        objs.append(surface_patch(f"CAR_headlight_{tag}_lens", front, r(20), r(70), lo, hi,
                                  56, 14, 0.0018, cf, [M["head_lens"]], parent, 3.0))
        lo, hi = sorted((th(24.5), th(27.0)))
        objs.append(surface_patch(f"CAR_headlight_{tag}_drl", front, r(24), r(67), lo, hi,
                                  56, 3, 0.0032, cf, [M["drl"]], parent, 6.0))
        lo, hi = sorted((th(15.0), th(17.0)))
        objs.append(surface_patch(f"CAR_headlight_{tag}_beam", front, r(36), r(62), lo, hi,
                                  28, 3, 0.0032, cf, [M["beam"]], parent, 6.0))
    # thin full-width light bar along the bonnet leading edge (generic EV signature)
    objs.append(surface_patch("CAR_front_lightbar", front, r(64.0), r(65.6), r(31), r(149),
                              3, 96, 0.0030, cf, [M["drl"]], parent, 0))
    objs.append(surface_patch("CAR_taillight_lens", rear, r(22), r(52), r(5), r(175),
                              20, 96, 0.0018, cr, [M["tail_lens"]], parent, 0))
    objs.append(surface_patch("CAR_taillight_bar", rear, r(33.5), r(38.5), r(7), r(173),
                              4, 120, 0.0034, cr, [M["tail"]], parent, 0))
    return objs


def build_mirrors(M, parent):
    """Slim aero door mirrors on a single stalk (painted housing, piano-black stalk)."""
    objs = []
    xm = 0.42
    yb = WB(xm)
    zbelt = body_top_z(xm, yb)
    for side, tag in ((+1, "L"), (-1, "R")):
        y0, y1 = yb + 0.035, yb + 0.235
        zc = zbelt + 0.105

        def centre(t, y0=y0, y1=y1, zc=zc, side=side):
            return Vector((xm - 0.025 * t, side * (y0 + (y1 - y0) * t), zc + 0.008 * t))

        frame = lambda t: (Vector((1, 0, 0)), Vector((0, 0, 1)))
        me = loft_along(f"CAR_mirror_{tag}", centre, frame,
                        lambda t: 0.060 - 0.010 * t, lambda t: 0.040 - 0.004 * t, 40, 32, 2.8, 0.22)
        objs.append(obj_from_mesh(f"CAR_mirror_{tag}", me, [M["paint"]], parent))

        def stalk_c(t, side=side):
            return Vector((xm + 0.01, side * (yb - 0.02 + 0.10 * t), zbelt - 0.005 + 0.09 * t))

        me = loft_along(f"CAR_mirror_{tag}_stalk", stalk_c, frame,
                        lambda t: 0.022, lambda t: 0.010, 16, 16, 2.5, 0.2)
        objs.append(obj_from_mesh(f"CAR_mirror_{tag}_stalk", me, [M["piano"]], parent))
    return objs


# =============================================================================
# 7. WHEELS  (rim, spokes, hub, tyre, brake disc + caliper)
# =============================================================================
def tyre_profile(W, R=TYRE_R, r_bead=0.272, n=160):
    rc = 0.5 * (R + r_bead)
    b = 0.5 * (R - r_bead)
    a = 0.5 * W + 0.004
    grooves = (-0.085, -0.035, 0.035, 0.085) if W < 0.29 else (-0.092, -0.038, 0.038, 0.092)
    pts = []
    for k in range(n):
        t = 2 * math.pi * k / n
        c, s = math.cos(t), math.sin(t)
        e = 3.4 if s >= 0 else 2.6               # flat tread, rounder sidewall
        y = a * spow(c, 2 / e)
        r = rc + b * spow(s, 2 / e)
        if r > R - 0.006:                        # circumferential grooves
            for g in grooves:
                d = abs(y - g)
                if d < 0.006:
                    w = 1.0 - (d / 0.006) ** 4
                    r -= 0.007 * w
        pts.append((r, y))
    return pts


def loft_along(name, centre_fn, frame_fn, half_w_fn, half_d_fn, n_along, n_round, expo=4.0,
               cap_frac=0.10):
    """Generic super-elliptic tube along a curve; ends rounded by shrinking the section.
    centre_fn(t)->Vector, frame_fn(t)->(side, depth) unit vectors, t in [0, 1]."""
    rings = []
    for i in range(n_along + 1):
        t = i / n_along
        k = 1.0
        for e in (t, 1 - t):
            if e < cap_frac:
                q = 1 - e / cap_frac
                k = min(k, (1 - q ** 3) ** (1 / 3))
        k = max(k, 0.05)
        C = centre_fn(t)
        sd, dp = frame_fn(t)
        hw, hd = half_w_fn(t) * k, half_d_fn(t) * k
        row = []
        for j in range(n_round):
            a = 2 * math.pi * j / n_round
            row.append(tuple(C + sd * (hw * spow(math.cos(a), 2 / expo))
                             + dp * (hd * spow(math.sin(a), 2 / expo))))
        rings.append(row)
    me = mesh_from_grid(name, rings, True, tuple(centre_fn(0.0)), tuple(centre_fn(1.0)))
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me); bm.free()
    return me


def build_spokes_mesh():
    """10 concave twin spokes (5 pairs), joined into one mesh."""
    bm_all = bmesh.new()
    for pair in range(5):
        base = 2 * math.pi * pair / 5 + math.pi / 2
        for side in (-1, 1):
            a_hub = base + side * math.radians(4.0)
            a_rim = base + side * math.radians(10.5)

            def centre(t, a_hub=a_hub, a_rim=a_rim):
                r = 0.072 + (0.246 - 0.072) * t
                a = a_hub + (a_rim - a_hub) * t
                y = 0.060 + (0.108 - 0.060) * (t ** 1.6)   # concave dish
                return Vector((r * math.cos(a), y, r * math.sin(a)))

            def frame(t, centre=centre):
                d = (centre(min(t + 1e-3, 1)) - centre(max(t - 1e-3, 0))).normalized()
                ax = Vector((0, 1, 0))
                side_v = ax.cross(d).normalized()
                depth_v = d.cross(side_v).normalized()
                return side_v, depth_v

            me = loft_along("tmp_spoke", centre, frame,
                            lambda t: 0.0175 - 0.0060 * t, lambda t: 0.022 - 0.008 * t,
                            40, 24, 4.0, 0.06)
            bm_all.from_mesh(me)
            bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new("MESH_rim_spokes")
    bm_all.to_mesh(me); bm_all.free()
    return me


def build_wheel_meshes():
    W = {}
    rim_prof = [(0.231, -0.128), (0.248, -0.132), (0.255, -0.122), (0.249, -0.108),
                (0.244, 0.060), (0.252, 0.094), (0.268, 0.106), (0.280, 0.112),
                (0.285, 0.119), (0.281, 0.126), (0.264, 0.128), (0.250, 0.124),
                (0.240, 0.114), (0.236, 0.100), (0.234, 0.060), (0.233, -0.110)]
    W["rim"] = revolve("MESH_rim_barrel", rim_prof, 128)
    W["spokes"] = build_spokes_mesh()
    hub_prof = [(0.000, 0.084), (0.040, 0.084), (0.070, 0.080), (0.090, 0.068),
                (0.094, 0.050), (0.092, 0.010), (0.080, 0.000), (0.000, 0.000)]
    W["hub"] = revolve("MESH_rim_hub", hub_prof, 64)
    cap_prof = [(0.000, 0.0905), (0.030, 0.0900), (0.036, 0.0880), (0.037, 0.0830), (0.000, 0.0830)]
    W["cap"] = revolve("MESH_rim_centrecap", cap_prof, 48)
    # lug nuts: hexagonal
    bm = bmesh.new()
    for k in range(5):
        a = 2 * math.pi * k / 5 + math.pi / 2
        res = bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.0105,
                                    radius2=0.0095, depth=0.016)
        mtx = (Matrix.Translation((0.054 * math.cos(a), 0.088, 0.054 * math.sin(a)))
               @ Matrix.Rotation(-math.pi / 2, 4, "X"))
        bmesh.ops.transform(bm, matrix=mtx, verts=res["verts"])
    W["lugs"] = bpy.data.meshes.new("MESH_rim_lugs"); bm.to_mesh(W["lugs"]); bm.free()
    W["tyre_F"] = revolve("MESH_tyre_F", tyre_profile(TYRE_W_F), 144)
    W["tyre_R"] = revolve("MESH_tyre_R", tyre_profile(TYRE_W_R), 144)
    disc_prof = [(0.122, -0.047), (0.198, -0.047), (0.201, -0.044), (0.201, -0.015),
                 (0.198, -0.012), (0.122, -0.012)]
    W["disc"] = revolve("MESH_brake_disc", disc_prof, 128)
    hat_prof = [(0.000, 0.002), (0.105, 0.002), (0.118, -0.006), (0.126, -0.030),
                (0.118, -0.032), (0.108, -0.010), (0.000, -0.008)]
    W["hat"] = revolve("MESH_brake_hat", hat_prof, 96)
    for side, ang in (("L", 150.0), ("R", 30.0)):
        a0, a1 = math.radians(ang - 32), math.radians(ang + 32)

        def centre(t, a0=a0, a1=a1):
            a = a0 + (a1 - a0) * t
            return Vector((0.190 * math.cos(a), -0.026, 0.190 * math.sin(a)))

        def frame(t, a0=a0, a1=a1):
            a = a0 + (a1 - a0) * t
            return Vector((math.cos(a), 0, math.sin(a))), Vector((0, 1, 0))

        W["caliper_" + side] = loft_along("MESH_caliper_" + side, centre, frame,
                                          lambda t: 0.040, lambda t: 0.058, 48, 32, 3.5, 0.16)
    return W


def build_wheel(name, loc, front, side, W, M, parent):
    carrier = new_empty(name, loc, parent, kind="CIRCLE", size=0.38)
    # right-hand wheels: same meshes, carrier turned 180 deg about Z so the face points to -Y
    carrier.rotation_euler = (0.0, 0.0, 0.0 if side > 0 else math.pi)
    spin = new_empty(name + "_SPIN", (0, 0, 0), carrier, kind="SPHERE", size=0.05)
    spin["doc"] = "rotate about local Y; forward roll = +angle (L) / -angle (R)"
    # (part, mesh, materials, parent, subdivide, smooth)
    parts = [
        ("rim", W["rim"], [M["rim_lip"]], spin, True, True),
        ("spokes", W["spokes"], [M["rim"]], spin, False, True),
        ("hub", W["hub"], [M["rim"]], spin, True, True),
        ("centrecap", W["cap"], [M["hub"]], spin, True, True),
        ("lugs", W["lugs"], [M["lug"]], spin, False, False),
        ("tyre", W["tyre_F" if front else "tyre_R"], [M["tyre"]], spin, False, True),
        ("disc", W["disc"], [M["disc"]], spin, False, False),
        ("hat", W["hat"], [M["hub"]], spin, True, True),
        # caliper hangs on the static carrier (does not spin); its mesh is built at the
        # trailing (rear-upper) position for each side
        ("caliper", W["caliper_" + ("L" if side > 0 else "R")], [M["caliper"]], carrier, False, True),
    ]
    for pname, me, mats, par, subd, smooth in parts:
        ob = bpy.data.objects.new(f"{name}_{pname}", me)
        if len(me.materials) == 0:
            for m in mats:
                me.materials.append(m)
            if smooth:
                me.shade_smooth()
        link(ob, par)
        if subd:
            sm = ob.modifiers.new("SUBD", "SUBSURF")
            sm.levels = 1
            sm.render_levels = 2
    return carrier


# =============================================================================
# 8. STUDIO
# =============================================================================
def build_studio(M, parent):
    # bowl cyclorama: flat floor radius 16 m, 5 m cove, wall to 11 m -> seamless from any angle
    prof = [(0.0, 0.0)]
    for r in (0.5, 1.0, 1.6, 2.4, 3.4, 4.6, 6.0, 7.6, 9.4, 11.4, 13.6, 16.0):
        prof.append((r, 0.0))
    Rc, R0 = 5.0, 16.0
    for k in range(1, 17):
        a = (math.pi / 2) * k / 16
        prof.append((R0 + Rc * math.sin(a), Rc * (1 - math.cos(a))))
    prof.append((R0 + Rc, 11.0))
    me = revolve("STUDIO_cyclorama", prof, 192, closed_profile=False)
    me.transform(Matrix.Rotation(math.pi / 2, 4, "X"))     # lathe axis Y -> world Z (up)
    # normals must face INTO the bowl (up / inward) -> flip if they point outward
    up_score = sum(p.normal.z for p in me.polygons if p.center.length < 10)
    if up_score < 0:
        bm = bmesh.new(); bm.from_mesh(me)
        bmesh.ops.reverse_faces(bm, faces=bm.faces[:]); bm.to_mesh(me); bm.free()
    cyc = obj_from_mesh("STUDIO_cyclorama", me, [M["floor"]], parent)

    def area(name, loc, target, size, size_y, energy, color=(1, 1, 1), spread=180.0, shape="RECTANGLE"):
        ld = bpy.data.lights.new(name, "AREA")
        ld.shape = shape
        ld.size = size
        ld.size_y = size_y
        ld.energy = energy * LIGHT_SCALE
        ld.color = color
        ld.spread = math.radians(spread)
        ob = bpy.data.objects.new(name, ld)
        ob.location = loc
        d = Vector(target) - Vector(loc)
        ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
        ob.visible_camera = False
        return link(ob, parent)

    L = {}
    # overhead strip softboxes (long axis along X -> long highlight lines along the body)
    L["strip_c"] = area("LIGHT_strip_top_C", (0.0, 0.0, 4.4), (0.0, 0.0, 0.0), 8.0, 0.35, 70, spread=50)
    L["strip_l"] = area("LIGHT_strip_top_L", (0.0, 1.7, 4.0), (0.0, 0.9, 0.0), 8.0, 0.25, 50, spread=50)
    L["strip_r"] = area("LIGHT_strip_top_R", (0.0, -1.7, 4.0), (0.0, -0.9, 0.0), 8.0, 0.25, 50, spread=50)
    # large soft key, front-left high (flagged with spread so the cyc stays dark)
    L["key"] = area("LIGHT_key_soft", (3.0, 3.2, 4.6), (0.3, 0.0, 0.4), 3.5, 2.2, 65,
                    color=(1.0, 0.97, 0.94), spread=55)
    # rim lights: behind the car, cool, to outline roof / haunches / tail
    L["rim_l"] = area("LIGHT_rim_rear_L", (-6.0, 3.6, 1.6), (-1.0, 0.6, 0.8), 0.6, 3.0, 160,
                      color=(0.80, 0.90, 1.0), spread=40)
    L["rim_r"] = area("LIGHT_rim_rear_R", (-6.0, -3.6, 1.6), (-1.0, -0.6, 0.8), 0.6, 3.0, 160,
                      color=(0.80, 0.90, 1.0), spread=40)
    # broad soft pool on the floor only (light-linked to the studio) -> car sits in a glow
    L["pool"] = area("LIGHT_floor_pool", (0.0, 0.0, 7.0), (0.0, 0.0, 0.0), 9.0, 5.0, 1500,
                     color=(0.92, 0.95, 1.0), spread=75)
    # front fill: soft panel low in front of the nose (car only) so the fascia reads
    L["front"] = area("LIGHT_front_fill", (6.5, 1.5, 1.4), (1.5, 0.0, 0.5), 2.5, 1.2, 40,
                      color=(1.0, 0.98, 0.96), spread=60)
    # tall soft panel on the far side, high: gives the bonnet / front wing a long gradient
    # highlight in the low 3/4 hero view (car only, so it never shows on the floor)
    L["back"] = area("LIGHT_far_panel", (-3.6, -4.6, 3.0), (1.0, 0.5, 0.7), 5.0, 1.2, 70,
                     color=(0.95, 0.97, 1.0), spread=70)
    # low side kicker strip for sills / wheels / lower door
    L["kick"] = area("LIGHT_kick_side_L", (0.3, 5.2, 0.45), (0.3, 0.0, 0.40), 6.0, 0.30, 12,
                     color=(0.95, 0.97, 1.0), spread=60)
    return cyc, L


def build_world():
    w = bpy.data.worlds.get("WORLD_studio") or bpy.data.worlds.new("WORLD_studio")
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.0012, 0.0013, 0.0016, 1)
    bg.inputs["Strength"].default_value = 1.0
    out = nt.nodes.new("ShaderNodeOutputWorld")
    nt.links.new(bg.outputs[0], out.inputs[0])
    bpy.context.scene.world = w


def build_cameras(parent):
    cams = {}

    def cam(name, loc, target, lens, fstop, focus):
        cd = bpy.data.cameras.new(name)
        cd.lens = lens
        cd.sensor_width = 36.0
        cd.clip_start = 0.05
        cd.clip_end = 200.0
        ob = bpy.data.objects.new(name, cd)
        ob.location = loc
        d = Vector(target) - Vector(loc)
        ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
        link(ob, parent)
        f = new_empty("FOCUS_" + name[4:], focus, parent, kind="SPHERE", size=0.08)
        cd.dof.use_dof = True
        cd.dof.focus_object = f
        cd.dof.aperture_fstop = fstop
        cd.dof.aperture_blades = 9
        cd.dof.aperture_ratio = 1.0
        ob["target"] = target
        cams[name] = ob
        return ob

    cam("CAM_hero_34", (6.90, 6.20, 0.68), (-0.05, 0.05, 0.58), 50.0, 1.8, (1.95, 0.85, 0.55))
    cam("CAM_side", (0.0, 12.6, 0.72), (0.0, 0.0, 0.66), 70.0, 5.6, (0.0, 0.95, 0.60))
    cam("CAM_top_xray", (5.4, 5.1, 5.4), (-0.15, 0.0, 0.40), 38.0, 4.0, (0.0, 0.0, 0.50))
    return cams


# =============================================================================
# 9. X-RAY SWITCH + LOOK HELPERS
# =============================================================================
def wire_xray_drivers(root):
    root["xray"] = 0.0
    ui = root.id_properties_ui("xray")
    ui.update(min=0.0, max=1.0, soft_min=0.0, soft_max=1.0,
              description="0 = graphite paint, 1 = x-ray shell (animatable)")
    for mat, mix in XRAY_TARGETS:
        fc = mix.inputs[0].driver_add("default_value")
        drv = fc.driver
        drv.type = "AVERAGE"
        var = drv.variables.new()
        var.name = "xray"
        var.type = "SINGLE_PROP"
        var.targets[0].id_type = "OBJECT"
        var.targets[0].id = root
        var.targets[0].data_path = '["xray"]'


def set_body_look(look):
    """'paint' or 'xray'.  Sets CAR_ROOT['xray'] and swaps the body's paint slot."""
    root = bpy.data.objects["CAR_ROOT"]
    root["xray"] = 1.0 if look == "xray" else 0.0
    body = bpy.data.objects["CAR_body"]
    paint, xr = bpy.data.materials["MAT_body_paint"], bpy.data.materials["MAT_body_xray"]
    body.material_slots[0].material = xr if look == "xray" else paint
    root.update_tag()


# =============================================================================
# 10. SCENE / RENDER SETTINGS
# =============================================================================
def setup_render(res=(640, 360), spp=16):
    sc = bpy.context.scene
    sc.unit_settings.system = "METRIC"
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = spp
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.02
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    try:
        sc.cycles.denoising_input_passes = "RGB_ALBEDO_NORMAL"
    except Exception:
        pass
    sc.cycles.max_bounces = 10
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 5
    sc.cycles.transmission_bounces = 8
    sc.cycles.transparent_max_bounces = 32
    sc.cycles.sample_clamp_indirect = 8.0
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.cycles.use_light_tree = True
    sc.render.threads_mode = "FIXED"
    sc.render.threads = 4
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.view_settings.view_transform = "AgX"
    for look in ("AgX - Medium High Contrast", "AgX - Punchy", "None"):
        try:
            sc.view_settings.look = look
            break
        except TypeError:
            continue
    log(f"view transform {sc.view_settings.view_transform} / look {sc.view_settings.look}")
    sc.view_settings.exposure = 0.0
    sc.view_settings.gamma = 1.0


# =============================================================================
# 11. BUILD
# =============================================================================
def clear_scene():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras,
                 bpy.data.node_groups, bpy.data.worlds, bpy.data.images, bpy.data.collections):
        for d in list(coll):
            coll.remove(d)


def build():
    clear_scene()
    XRAY_TARGETS.clear()
    M = build_materials()
    log("materials ok")

    def mkcoll(name):
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
        return c

    car_coll, studio_coll, cam_coll = mkcoll("CAR"), mkcoll("STUDIO"), mkcoll("CAMERAS")
    COLL["cur"] = car_coll
    root = new_empty("CAR_ROOT", (0, 0, 0), kind="ARROWS", size=1.0)
    shell = new_empty("CAR_SHELL_ASM", (0, 0, 0), root)
    wheels = new_empty("CAR_WHEELS_ASM", (0, 0, 0), root)
    markers = new_empty("CAR_MARKERS_ASM", (0, 0, 0), root)

    build_body(M, shell)
    build_glasshouse(M, shell)
    log("glasshouse ok")
    build_lights(M, shell)
    build_mirrors(M, shell)
    log("lights + mirrors ok")

    W = build_wheel_meshes()
    for name, x, front in (("WHEEL_FL", X_FA, True), ("WHEEL_RL", X_RA, False)):
        th = TRACK_F_HALF if front else TRACK_R_HALF
        build_wheel(name, (x, th, AXLE_Z), front, +1, W, M, wheels)
        build_wheel(name[:-1] + "R", (x, -th, AXLE_Z), front, -1, W, M, wheels)
    log("wheels ok")

    # --- markers for the powertrain team -----------------------------------------------
    af = new_empty("AXLE_front", (X_FA, 0.0, AXLE_Z), markers, kind="ARROWS", size=0.25)
    ar = new_empty("AXLE_rear", (X_RA, 0.0, AXLE_Z), markers, kind="ARROWS", size=0.25)
    new_empty("MOUNT_motor_front", (X_FA, 0.0, AXLE_Z), markers, kind="CIRCLE", size=0.15)
    new_empty("MOUNT_motor_rear_L", (X_RA, +0.33, AXLE_Z), markers, kind="CIRCLE", size=0.15)
    new_empty("MOUNT_motor_rear_R", (X_RA, -0.33, AXLE_Z), markers, kind="CIRCLE", size=0.15)
    cx, cy, cz = (sum(PACK_X) / 2, sum(PACK_Y) / 2, sum(PACK_Z) / 2)
    pk = new_empty("PACK_floor_envelope", (cx, cy, cz), markers, kind="CUBE", size=1.0)
    dx, dy, dz = PACK_X[1] - PACK_X[0], PACK_Y[1] - PACK_Y[0], PACK_Z[1] - PACK_Z[0]
    pk.scale = (dx / 2, dy / 2, dz / 2)
    pk["size_m"] = (dx, dy, dz)
    pk["volume_m3"] = dx * dy * dz
    for e in (af, ar):
        e["track_half_m"] = TRACK_F_HALF if e is af else TRACK_R_HALF
    root["wheelbase_m"] = WHEELBASE
    root["tyre_radius_m"] = TYRE_R

    COLL["cur"] = studio_coll
    studio = new_empty("STUDIO_ASM", (0, 0, 0))
    _, lights = build_studio(M, studio)
    # light linking: rim + kicker lights only touch the car (no floor hot-spots / reflections);
    # strips and key also light the floor -> soft pool under the car
    for k in ("rim_l", "rim_r", "kick", "front", "back"):
        lights[k].light_linking.receiver_collection = car_coll
    lights["pool"].light_linking.receiver_collection = studio_coll
    build_world()
    COLL["cur"] = cam_coll
    camroot = new_empty("CAMERAS_ASM", (0, 0, 0))
    cams = build_cameras(camroot)
    bpy.context.scene.camera = cams["CAM_hero_34"]
    wire_xray_drivers(root)
    COLL["cur"] = None
    log("studio + cameras ok")
    return root


def report():
    body = bpy.data.objects["CAR_body"]
    glass = bpy.data.objects["CAR_glasshouse"]
    pts = [v.co for v in body.data.vertices] + [v.co for v in glass.data.vertices]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    log(f"overall L x W x H = {mx.x - mn.x:.3f} x {mx.y - mn.y:.3f} x {mx.z:.3f} m "
        f"(x {mn.x:.3f}..{mx.x:.3f}, ground clearance {mn.z:.3f})")
    log(f"axle centres: front ({X_FA:.3f}, 0, {AXLE_Z:.3f})  rear ({X_RA:.3f}, 0, {AXLE_Z:.3f}); "
        f"wheel centres y = +/-{TRACK_F_HALF:.3f} (F) +/-{TRACK_R_HALF:.3f} (R)")
    dx, dy, dz = PACK_X[1] - PACK_X[0], PACK_Y[1] - PACK_Y[0], PACK_Z[1] - PACK_Z[0]
    log(f"floor pack envelope x[{PACK_X[0]}, {PACK_X[1]}] y[{PACK_Y[0]}, {PACK_Y[1]}] "
        f"z[{PACK_Z[0]}, {PACK_Z[1]}] = {dx:.3f} x {dy:.3f} x {dz:.3f} m = {dx * dy * dz:.4f} m3")
    # clearance of pack bottom corners to the body underside (analytic ring)
    worst = 1e9
    for x in (PACK_X[0], 0.0, PACK_X[1]):
        p = body_params(x)
        pts = sorted(ring_yz(p, 1.5 * math.pi + (math.pi / 2) * k / 400) for k in range(401))
        zlow = interp_tab(([q[0] for q in pts], [q[1] for q in pts]), PACK_Y[1])
        worst = min(worst, PACK_Z[0] - zlow)
    log(f"pack-to-underbody clearance at outer bottom edge: {worst * 1000:.1f} mm")


def render_views(views, res, spp, tag):
    setup_render(res, spp)
    sc = bpy.context.scene
    os.makedirs(PREV_DIR, exist_ok=True)
    for v in views:
        cam, look = v.split(":")
        set_body_look(look)
        sc.camera = bpy.data.objects["CAM_" + cam]
        path = os.path.join(PREV_DIR, f"car_{cam}_{look}{('_' + tag) if tag else ''}.png")
        sc.render.filepath = path
        t = time.time()
        bpy.ops.render.render(write_still=True)
        log(f"rendered {path} in {time.time() - t:.1f}s")
    set_body_look("paint")
    sc.camera = bpy.data.objects["CAM_hero_34"]


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    do_render = "--render" in argv
    views = ["hero_34:paint", "side:paint", "hero_34:xray", "side:xray"]
    res, spp, tag = (640, 360), 16, ""
    if "--views" in argv:
        views = argv[argv.index("--views") + 1].split(",")
    if "--res" in argv:
        i = argv.index("--res")
        res = (int(argv[i + 1]), int(argv[i + 2]))
    if "--spp" in argv:
        spp = int(argv[argv.index("--spp") + 1])
    if "--tag" in argv:
        tag = argv[argv.index("--tag") + 1]
    if "--light-scale" in argv:
        global LIGHT_SCALE
        LIGHT_SCALE = float(argv[argv.index("--light-scale") + 1])

    build()
    setup_render(res, spp)
    report()
    os.makedirs(BUILD_DIR, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH, compress=True)
    log(f"saved {BLEND_PATH}")
    if do_render:
        render_views(views, res, spp, tag)
        bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH, compress=True)
    log("done")


if __name__ == "__main__":
    main()
