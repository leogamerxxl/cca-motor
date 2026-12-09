# -*- coding: utf-8 -*-
"""
powertrain.py — PMSM powertrain parts for the cinematic presentation (Blender 4.2 LTS, Cycles CPU).

Builds, fully procedurally (bpy + bmesh + modifiers + procedural shader nodes, no downloads, no add-ons):

  ASM_YM720          YASA YM720 axial-flux PMSM, Ø345 × 123 mm: housing with cooling fins and oil ports,
                     yokeless segmented stator (18 SMC cores + 18 concentrated copper coils, p = 10),
                     two rotor discs with 20 NdFeB magnets each (N/S tinted), two bearings, splined shaft,
                     front/rear end covers, terminal box with the 3 phase busbars (U, V, W).
  ASM_Gearbox        single-speed planetary reduction 1:4 (sun 24 / 3 planets 24 / fixed ring 72, m = 3),
                     housing, carrier, output flange; coaxial with the motor, bolted to its front cover.
  ASM_Inverter       SiC traction inverter: cold plate, tub, 3 x 62 mm half-bridge SiC modules, film DC-link,
                     laminated DC busbar, 3 AC busbars, current sensors, gate-driver board, carbon cover.
  ASM_DCDC           4-phase interleaved SiC DC-DC (battery -> 800 V bus): 4 inductors, 4 SiC modules,
                     1.78 mF DC-link, busbars, control board, carbon cover.
  ASM_Cell           one Molicel-class 21700 cell, Ø21.55 × 70.15 mm (can, wrap, + cap, insulator, nickel tab).
  ASM_BatteryModule  one 10s31p module, 760 × 212 × 82 mm (310 cells in a hex pattern, holders, busbars with
                     3 Al wire bonds per cell, end plates, side plates, oil ports, BMS board, terminals).
  ASM_BatteryPack    the 190s31p floor pack, 2340 × 1712 × 140 mm: tray + sills, cooling plates, oil
                     headers, cross members, 19 module instances, BDU / junction box, HV bus, carbon lid.

Numbers come from design/*/model.mjs and research_notes (see the DIMENSIONS block below).
Units: the scene is in metres; every dimension in this file is written in millimetres and converted by S.

Hierarchy and explode contract (for the animation scripts):
  PT_Root (Empty)
    ASM_<assembly> (Empty)                  one per assembly, placed side by side on the studio floor
      SUB_<part> (Empty)                    one per explodable sub-assembly
        <part objects> (Mesh)               every sub-part is its own object at its assembled location
  Custom properties on every object of the hierarchy:
    explode_offset        [x, y, z] in metres, in the PARENT's local space (add it to .location)
    explode_offset_world  the same vector in world space
    explode_dir, explode_dist   unit direction (parent space) and distance in metres
    assembled_location    the .location of the assembled state (parent space)
    explode_follows       for leaf parts with a zero offset: the name of the object that carries the move
  To explode:  obj.location = Vector(obj["assembled_location"]) + f * Vector(obj["explode_offset"])
  The text block "powertrain_explode.py" inside the .blend contains a ready-made set_explode(asm, f).

Usage (headless):
  blender42 -b -P media/blender/powertrain.py                       # build + save .blend
  blender42 -b -P media/blender/powertrain.py -- --render all       # + all previews
  blender42 -b -P media/blender/powertrain.py -- --render motor,battery --samples 16 --res 640x360
Shots: motor (assembled), motor_exploded, battery (pack -> module -> cell lineup), electronics.
"""

import bpy
import bmesh
import math
import os
import random
import sys
from mathutils import Matrix, Vector, Quaternion

# ----------------------------------------------------------------------------------------------- paths / args
HERE = os.path.dirname(os.path.abspath(__file__))
BUILD_DIR = os.path.join(HERE, "build")
PREVIEW_DIR = os.path.join(HERE, "previews")
BLEND_PATH = os.path.join(BUILD_DIR, "powertrain.blend")


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    args = {"render": [], "samples": 16, "res": (640, 360), "save": True}
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == "--render":
            val = argv[i + 1]
            args["render"] = ["motor", "motor_exploded", "battery", "electronics"] if val == "all" else val.split(",")
            i += 1
        elif a == "--samples":
            args["samples"] = int(argv[i + 1]); i += 1
        elif a == "--res":
            w, h = argv[i + 1].lower().split("x"); args["res"] = (int(w), int(h)); i += 1
        elif a == "--nosave":
            args["save"] = False
        i += 1
    return args


# ----------------------------------------------------------------------------------------------- DIMENSIONS
S = 0.001  # mm -> m
TAU = 2 * math.pi

# design/motor-ym720/model.mjs (GEOM) — only Ø345 and 123 mm are published, the rest is the project's figure.
YM = dict(
    slots=18, poles=20, magnets=20,
    envelopeR=172.5, shellR=162.0, ribR=165.0, boreR=157.5, rotorR=155.0,
    magnetIn=100.0, magnetOut=150.0, shoeIn=104.0, shoeOut=152.0, hubR=100.0,
    shaftR=30.0, flangeR=50.0, stubR=24.0,
    rearFace=-61.5, rearJoint=-53.5, stator=27.0, gap=1.0, magnet=6.0, yoke=8.0,
    frontJoint=27.5, frontFace=61.5, boss=65.5, stubEnd=105.5, axisZ=200.0,
)
# design/unitate-propulsie-spate/model.mjs (GEAR, GEOM): planetary 1 + 72/24 = 4
GEAR = dict(Zs=24, Zp=24, Zr=72, planets=3, m=3.0, face=40.0, z0=85.0, z1=125.0, centre=72.0,
            ringHousingR=130.0, outFlangeR=82.0)
# design/unitate-propulsie-spate INVERTER + research_notes/electronica_de_putere.md
SIC = dict(L=106.0, W=62.0, H=30.0)  # Wolfspeed CAB760M12HM3, 62 mm HM half-bridge (model.mjs size)
DCDC = dict(phases=4, L_uH=107.1, C_mF=1.78)
# design/modul-baterie/model.mjs
CELL = dict(d=21.55, h=70.15)
MOD = dict(length=760.0, width=212.0, height=82.0, rows=10, perRow=31, pitch=22.4,
           rowPitch=22.4 * math.sin(math.pi / 3), u0=26.4, v0=18.7, floor=3.0, spreader=6.5,
           bottomBar=8.0, lowerTop=22.0, upperBottom=64.0, upperTop=80.4, topBar=82.0,
           endPlate=10.0, sidePlate=3.0)
# design/pachet-baterie/model.mjs (GEOM x 4 mm) + design/grup-propulsie/model.mjs (PACK.size 2340 x 1712 x 140)
PACK = dict(L=2340.0, W=1712.0, H=140.0, modules=19, rows=10, slot=216.0, cross=12.0, lane=40.0,
            channel=64.0, endGap=4.0, wall=16.0, floor=12.0, sillH=96.0, lidH=32.0)
# the module is 760 mm long (detailed module model); the 1712 mm width leaves (1712 - 2*764 - 64)/2 = 60 mm sills
PACK["sill"] = (PACK["W"] - 2 * (MOD["length"] + PACK["endGap"]) - PACK["channel"]) / 2.0

# studio placement of the assemblies (metres, world). Motor axis along world +X.
PLACE = dict(
    motor=(0.0, 0.0, YM["axisZ"] * S),
    inverter=(-0.72, 0.42, 0.0),
    dcdc=(-1.42, 0.62, 0.0),
    pack=(-0.55, 3.60, 0.0),
    module=(0.30, 1.80, 0.0),
    cell=(1.116, 0.868, 0.0),  # on a 348 mm display pedestal, in the foreground of the lineup
)

RNG = random.Random(720)  # deterministic


# ----------------------------------------------------------------------------------------------- scene reset
def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = "METRIC"
    sc.unit_settings.scale_length = 1.0
    return sc


# ----------------------------------------------------------------------------------------------- materials
def _p(m):
    return m.node_tree.nodes["Principled BSDF"]


def mat(name, base, metallic=0.0, rough=0.5, aniso=0.0, coat=0.0, coat_rough=0.04, spec=0.5, ior=1.5):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = _p(m)
    p.inputs["Base Color"].default_value = (*base, 1.0)
    p.inputs["Metallic"].default_value = metallic
    p.inputs["Roughness"].default_value = rough
    p.inputs["Anisotropic"].default_value = aniso
    p.inputs["Coat Weight"].default_value = coat
    p.inputs["Coat Roughness"].default_value = coat_rough
    p.inputs["Specular IOR Level"].default_value = spec
    p.inputs["IOR"].default_value = ior
    return m


def _coord(nt, space="Object"):
    tc = nt.nodes.new("ShaderNodeTexCoord")
    return tc.outputs[space]


def add_noise_bump(m, scale=400.0, strength=0.08, distance=0.0002, stretch=(1, 1, 1), rough_var=0.0):
    """Fine grain / brushed bump (object space). stretch > 1 along an axis elongates the grain (brushing)."""
    nt = m.node_tree
    p = _p(m)
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = stretch
    nt.links.new(_coord(nt), mp.inputs["Vector"])
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = scale
    nz.inputs["Detail"].default_value = 6.0
    nt.links.new(mp.outputs["Vector"], nz.inputs["Vector"])
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = strength
    bp.inputs["Distance"].default_value = distance
    nt.links.new(nz.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], p.inputs["Normal"])
    if rough_var > 0:
        r0 = p.inputs["Roughness"].default_value
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["To Min"].default_value = max(0.0, r0 - rough_var)
        mr.inputs["To Max"].default_value = min(1.0, r0 + rough_var)
        nt.links.new(nz.outputs["Fac"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], p.inputs["Roughness"])
    return m


def add_winding_bump(m, period_mm=1.9, axis="Z", strength=0.55):
    """Copper turns: bands across the coil axis (object space), plus a little noise."""
    nt = m.node_tree
    p = _p(m)
    wv = nt.nodes.new("ShaderNodeTexWave")
    wv.wave_type = "BANDS"
    wv.bands_direction = axis
    wv.wave_profile = "SIN"
    wv.inputs["Scale"].default_value = 1.0 / (period_mm * S)
    wv.inputs["Distortion"].default_value = 0.0
    nt.links.new(_coord(nt), wv.inputs["Vector"])
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = strength
    bp.inputs["Distance"].default_value = 0.0004
    nt.links.new(wv.outputs["Fac"], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], p.inputs["Normal"])
    return m


def mat_carbon(name, tow_mm=7.0):
    """2x2-twill-like carbon: checker picks the tow direction (tangent X or Y), clear coat on top."""
    m = mat(name, (0.018, 0.018, 0.02), metallic=0.55, rough=0.32, aniso=0.85, coat=1.0, coat_rough=0.03)
    nt = m.node_tree
    p = _p(m)
    co = _coord(nt)
    ck = nt.nodes.new("ShaderNodeTexChecker")
    ck.inputs["Scale"].default_value = 1.0 / (tow_mm * S)
    ck.inputs["Color1"].default_value = (1, 1, 1, 1)
    ck.inputs["Color2"].default_value = (0, 0, 0, 1)
    nt.links.new(co, ck.inputs["Vector"])
    tx = nt.nodes.new("ShaderNodeTangent"); tx.direction_type = "RADIAL"; tx.axis = "Y"
    ty = nt.nodes.new("ShaderNodeTangent"); ty.direction_type = "RADIAL"; ty.axis = "X"
    mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "VECTOR"
    nt.links.new(ck.outputs["Fac"], mx.inputs["Factor"])
    nt.links.new(tx.outputs["Tangent"], mx.inputs[4])
    nt.links.new(ty.outputs["Tangent"], mx.inputs[5])
    nt.links.new(mx.outputs[1], p.inputs["Tangent"])
    cr = nt.nodes.new("ShaderNodeMix"); cr.data_type = "RGBA"
    cr.inputs[6].default_value = (0.012, 0.012, 0.014, 1)
    cr.inputs[7].default_value = (0.032, 0.032, 0.036, 1)
    nt.links.new(ck.outputs["Fac"], cr.inputs["Factor"])
    nt.links.new(cr.outputs[2], p.inputs["Base Color"])
    return m


def build_materials():
    M = {}
    M["alu_dark"] = add_noise_bump(mat("M_AnodisedAlu_Gunmetal", (0.115, 0.12, 0.13), 1.0, 0.30, aniso=0.3),
                                   scale=900, strength=0.04, rough_var=0.04)
    M["alu"] = add_noise_bump(mat("M_MachinedAlu", (0.78, 0.79, 0.80), 1.0, 0.20, aniso=0.65),
                              scale=600, strength=0.03, stretch=(1, 1, 30))
    M["alu_blast"] = add_noise_bump(mat("M_BeadBlastAlu", (0.55, 0.56, 0.57), 1.0, 0.42),
                                    scale=2500, strength=0.12, rough_var=0.05)
    M["steel"] = add_noise_bump(mat("M_BrushedSteel", (0.60, 0.60, 0.61), 1.0, 0.24, aniso=0.75),
                                scale=500, strength=0.05, stretch=(1, 1, 60))
    M["steel_dark"] = add_noise_bump(mat("M_RotorSteel_Dark", (0.075, 0.078, 0.085), 1.0, 0.30, aniso=0.5),
                                     scale=700, strength=0.04)
    M["gear"] = add_noise_bump(mat("M_GearSteel", (0.50, 0.50, 0.51), 1.0, 0.18, aniso=0.4),
                               scale=1200, strength=0.03)
    M["copper"] = add_winding_bump(mat("M_CopperWinding", (0.93, 0.47, 0.29), 1.0, 0.26, coat=0.35, coat_rough=0.08))
    M["copper_bar"] = add_noise_bump(mat("M_CopperBusbar", (0.94, 0.52, 0.34), 1.0, 0.18),
                                     scale=800, strength=0.03, stretch=(1, 40, 1))
    M["tin"] = mat("M_TinnedCopper", (0.78, 0.78, 0.76), 1.0, 0.32)
    M["magnet_N"] = mat("M_NdFeB_NickelPlated_N", (0.83, 0.74, 0.68), 1.0, 0.16)
    M["magnet_S"] = mat("M_NdFeB_NickelPlated_S", (0.66, 0.73, 0.84), 1.0, 0.16)
    M["smc"] = add_noise_bump(mat("M_SMC_Core", (0.055, 0.055, 0.06), 0.65, 0.55),
                              scale=3000, strength=0.15, rough_var=0.08)
    M["carbon"] = mat_carbon("M_CarbonFibre")
    M["satin_black"] = add_noise_bump(mat("M_SatinBlackPlastic", (0.016, 0.016, 0.018), 0.0, 0.42),
                                      scale=2000, strength=0.05)
    M["gloss_black"] = mat("M_GlossBlack", (0.012, 0.012, 0.014), 0.0, 0.12, coat=0.6)
    M["module_grey"] = add_noise_bump(mat("M_PowerModuleHousing", (0.09, 0.095, 0.10), 0.0, 0.48),
                                      scale=1800, strength=0.05)
    M["hv_orange"] = mat("M_HV_Orange", (0.95, 0.24, 0.02), 0.0, 0.38, coat=0.2)
    M["pcb"] = mat("M_PCB_Black", (0.012, 0.02, 0.016), 0.0, 0.32, coat=0.7, coat_rough=0.12)
    M["gold"] = mat("M_GoldPad", (1.0, 0.71, 0.33), 1.0, 0.22)
    M["ferrite"] = add_noise_bump(mat("M_Ferrite", (0.045, 0.045, 0.048), 0.0, 0.62),
                                  scale=2500, strength=0.12)
    M["rubber"] = mat("M_Rubber", (0.02, 0.02, 0.02), 0.0, 0.7)
    M["wrap"] = mat("M_CellWrap", (0.015, 0.11, 0.13), 0.0, 0.28, coat=0.6, coat_rough=0.1)
    M["nickel"] = add_noise_bump(mat("M_NickelPlate", (0.70, 0.68, 0.64), 1.0, 0.22),
                                 scale=1500, strength=0.02)
    M["gasket"] = mat("M_CellGasket", (0.03, 0.03, 0.03), 0.0, 0.5)
    M["insulator"] = mat("M_InsulatorRing", (0.82, 0.78, 0.68), 0.0, 0.65)
    M["polymer"] = add_noise_bump(mat("M_HolderPolymer", (0.035, 0.037, 0.04), 0.0, 0.5),
                                  scale=1500, strength=0.04)
    M["bond"] = mat("M_AlWireBond", (0.86, 0.86, 0.87), 1.0, 0.25)
    M["ceramic"] = mat("M_Ceramic", (0.86, 0.85, 0.82), 0.0, 0.35)
    M["red"] = mat("M_PyroRed", (0.55, 0.03, 0.02), 0.0, 0.35, coat=0.3)
    M["white_plastic"] = mat("M_WhiteConnector", (0.80, 0.80, 0.77), 0.0, 0.4)
    M["film_cap"] = add_noise_bump(mat("M_FilmCapCase", (0.03, 0.03, 0.033), 0.0, 0.36, coat=0.15),
                                   scale=1500, strength=0.03)
    M["chip"] = mat("M_ChipEpoxy", (0.018, 0.018, 0.02), 0.0, 0.45)
    return M


# ----------------------------------------------------------------------------------------------- bmesh builders (mm)
def bm_finish(bm, name, mats=None, smooth=True, angle=32.0):
    bmesh.ops.scale(bm, vec=(S, S, S), verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.shade_smooth()
        me.set_sharp_from_angle(angle=math.radians(angle))
    for m in (mats or []):
        me.materials.append(m)
    me.update()
    return me


def bm_lathe(bm, prof, seg=96, mats=None):
    """Revolve a CLOSED (r, z) profile around Z. Points with r == 0 become poles."""
    rings = []
    for r, z in prof:
        if r < 1e-6:
            rings.append([bm.verts.new((0.0, 0.0, z))])
        else:
            rings.append([bm.verts.new((r * math.cos(TAU * k / seg), r * math.sin(TAU * k / seg), z))
                          for k in range(seg)])
    faces = []
    n = len(prof)
    for i in range(n):
        A, B = rings[i], rings[(i + 1) % n]
        mi = mats[i] if mats else 0
        if len(A) == 1 and len(B) == 1:
            continue
        for k in range(seg):
            k2 = (k + 1) % seg
            if len(A) == 1:
                f = bm.faces.new((A[0], B[k2], B[k]))
            elif len(B) == 1:
                f = bm.faces.new((A[k], A[k2], B[0]))
            else:
                f = bm.faces.new((A[k], A[k2], B[k2], B[k]))
            f.material_index = mi
            faces.append(f)
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return [v for r in rings for v in r], faces


def bm_prism(bm, pts, z0, z1, mi=0):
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


def bm_ring_prism(bm, outer, inner, z0, z1, mi=0):
    assert len(outer) == len(inner)
    n = len(outer)
    ob = [bm.verts.new((x, y, z0)) for x, y in outer]
    ot = [bm.verts.new((x, y, z1)) for x, y in outer]
    ib = [bm.verts.new((x, y, z0)) for x, y in inner]
    it = [bm.verts.new((x, y, z1)) for x, y in inner]
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append(bm.faces.new((ot[i], ot[j], it[j], it[i])))
        faces.append(bm.faces.new((ob[j], ob[i], ib[i], ib[j])))
        faces.append(bm.faces.new((ob[i], ob[j], ot[j], ot[i])))
        faces.append(bm.faces.new((ib[j], ib[i], it[i], it[j])))
    for f in faces:
        f.material_index = mi
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return ob + ot + ib + it, faces


def bm_box(bm, c, size, mi=0):
    cx, cy, cz = c
    sx, sy, sz = size
    pts = [(cx - sx / 2, cy - sy / 2), (cx + sx / 2, cy - sy / 2), (cx + sx / 2, cy + sy / 2), (cx - sx / 2, cy + sy / 2)]
    return bm_prism(bm, pts, cz - sz / 2, cz + sz / 2, mi)


def bm_cyl(bm, r, z0, z1, seg=48, mi=0, r_top=None):
    rt = r if r_top is None else r_top
    return bm_lathe(bm, [(0, z0), (r, z0), (rt, z1), (0, z1)], seg, mats=[mi] * 4)


def bm_sphere(bm, r, c, seg=12, rings=8, mi=0):
    prof = [(r * math.sin(math.pi * k / rings), -r * math.cos(math.pi * k / rings)) for k in range(rings + 1)]
    vs, fs = bm_lathe(bm, prof, seg, mats=[mi] * (rings + 1))
    bmesh.ops.translate(bm, vec=c, verts=vs)
    return vs, fs


def xform(bm, verts, M):
    bmesh.ops.transform(bm, matrix=M, verts=verts)


def T(x=0.0, y=0.0, z=0.0):
    return Matrix.Translation((x, y, z))


def Rz(a):
    return Matrix.Rotation(a, 4, "Z")


def Rx(a):
    return Matrix.Rotation(a, 4, "X")


def Ry(a):
    return Matrix.Rotation(a, 4, "Y")


# ----------------------------------------------------------------------------------------------- 2D outlines (mm)
def circle(r, n, a0=0.0):
    return [(r * math.cos(a0 + TAU * k / n), r * math.sin(a0 + TAU * k / n)) for k in range(n)]


def rrect(w, h, r, seg=8):
    """CCW rounded rectangle centred at origin; constant vertex count for a given seg."""
    r = max(0.01, min(r, w / 2 - 0.01, h / 2 - 0.01))
    pts = []
    corners = [(w / 2 - r, -h / 2 + r, -90), (w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180)]
    for cx, cy, a in corners:
        for k in range(seg + 1):
            t = math.radians(a + 90.0 * k / seg)
            pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return pts


def sector(r0, r1, half, n=12):
    """CCW annular sector between radii r0 < r1, angles -half..+half (radians)."""
    outer = [(r1 * math.cos(-half + 2 * half * k / n), r1 * math.sin(-half + 2 * half * k / n)) for k in range(n + 1)]
    inner = [(r0 * math.cos(half - 2 * half * k / n), r0 * math.sin(half - 2 * half * k / n)) for k in range(n + 1)]
    return outer + inner


def offset_convex(pts, d, corner_seg=6, corner_deg=12.0):
    """Offset a CCW convex polygon outwards by d with round joins at the sharp corners.
    The vertex count depends only on the input polygon, so offsets of one base outline can be bridged."""
    n = len(pts)
    out = []
    for i in range(n):
        p0, p1, p2 = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n])
        e1, e2 = (p1 - p0).normalized(), (p2 - p1).normalized()
        n1, n2 = Vector((e1.y, -e1.x)), Vector((e2.y, -e2.x))
        ang = math.degrees(n1.angle(n2)) if (n1 - n2).length > 1e-9 else 0.0
        if ang < corner_deg:
            nm = (n1 + n2).normalized()
            k = d / max(0.2, nm.dot(n1))
            out.append(tuple(p1 + nm * k))
        else:
            a1, a2 = math.atan2(n1.y, n1.x), math.atan2(n2.y, n2.x)
            while a2 < a1:
                a2 += TAU
            for s in range(corner_seg + 1):
                a = a1 + (a2 - a1) * s / corner_seg
                out.append((p1.x + d * math.cos(a), p1.y + d * math.sin(a)))
    return out


def toothed(n, r_tip, r_root, phase=0.0, per=20, tip_frac=0.20, root_frac=0.30):
    """Gear-like outline (CCW). Tooth centres at phase + k*2pi/n. Works for internal teeth (r_tip < r_root)."""
    pts = []
    lo, hi = tip_frac / 2.0, 0.5 - root_frac / 2.0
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
                r = r_tip + (r_root - r_tip) * (u ** 1.25)
            a = phase + TAU * (k + t) / n
            pts.append((r * math.cos(a), r * math.sin(a)))
    return pts


# ----------------------------------------------------------------------------------------------- objects / hierarchy
PT_COLLECTION = None


def link(obj):
    PT_COLLECTION.objects.link(obj)
    return obj


def set_props(obj, offset_mm=(0, 0, 0), follows=None):
    off = Vector(offset_mm) * S
    obj["explode_offset"] = list(off)
    obj["explode_dist"] = off.length
    obj["explode_dir"] = list(off.normalized()) if off.length > 1e-9 else [0.0, 0.0, 0.0]
    obj["assembled_location"] = list(obj.location)
    if follows:
        obj["explode_follows"] = follows


def empty(name, parent=None, loc_mm=(0, 0, 0), rot=None, size=0.05, offset_mm=(0, 0, 0), loc_m=None):
    e = bpy.data.objects.new(name, None)
    e.empty_display_type = "PLAIN_AXES"
    e.empty_display_size = size
    e.parent = parent
    e.location = Vector(loc_m) if loc_m is not None else Vector(loc_mm) * S
    if rot is not None:
        e.rotation_mode = "QUATERNION"
        e.rotation_quaternion = rot
    link(e)
    set_props(e, offset_mm)
    return e


def obj(name, me, parent, loc_mm=(0, 0, 0), rot=None, bevel_mm=None, bevel_seg=3, bevel_angle=30.0):
    o = bpy.data.objects.new(name, me)
    o.parent = parent
    o.location = Vector(loc_mm) * S
    if rot is not None:
        o.rotation_mode = "QUATERNION"
        o.rotation_quaternion = rot if isinstance(rot, Quaternion) else rot.to_quaternion()
    link(o)
    if bevel_mm:
        add_bevel(o, bevel_mm, bevel_seg, bevel_angle)
    set_props(o, (0, 0, 0), follows=parent.name if parent else None)
    return o


def add_bevel(o, w_mm, seg=3, angle=30.0):
    b = o.modifiers.new("Bevel", "BEVEL")
    b.width = w_mm * S
    b.segments = seg
    b.limit_method = "ANGLE"
    b.angle_limit = math.radians(angle)
    b.harden_normals = True
    b.use_clamp_overlap = True
    return b


def sub(name, parent, offset_mm=(0, 0, 0), loc_mm=(0, 0, 0)):
    return empty(name, parent, loc_mm=loc_mm, offset_mm=offset_mm, size=0.03)


def q_from_z(direction):
    return Vector((0, 0, 1)).rotation_difference(Vector(direction).normalized())


# ----------------------------------------------------------------------------------------------- shared small parts
def mesh_hex_bolt(name, af=10.0, head_h=5.0, washer_r=None, M=None):
    """Hex bolt head + washer, sitting on z = 0, head up +z."""
    bm = bmesh.new()
    wr = washer_r or af * 0.9
    bm_lathe(bm, [(0, 0), (wr, 0), (wr, 1.2), (0, 1.2)], 32, mats=[1] * 4)
    hexp = circle(af / math.sqrt(3), 6, math.pi / 6)
    bm_prism(bm, hexp, 1.2, 1.2 + head_h, 0)
    # small domed chamfer on top
    bm_lathe(bm, [(0, 1.2 + head_h), (af * 0.45, 1.2 + head_h), (af * 0.40, 1.5 + head_h), (0, 1.6 + head_h)], 24, mats=[0] * 4)
    return bm_finish(bm, name, mats=M)


def mesh_socket_screw(name, r=4.0, h=4.0, M=None):
    bm = bmesh.new()
    bm_lathe(bm, [(0, 0), (r, 0), (r, h - 0.6), (r - 0.6, h), (r * 0.5, h), (r * 0.5, h - 1.8), (0, h - 1.8)], 32, mats=[0] * 7)
    return bm_finish(bm, name, mats=M)


# =============================================================================================== (a) YASA YM720
def build_motor(M, root):
    """Motor-local frame: z = axis s of model.mjs (s = 0 at the stator mid-plane), +y = up."""
    # local z -> world +X, local y -> world +Z, local x -> world +Y
    R = Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0))).to_quaternion()  # rows: world x = local z, y = x, z = y
    asm = empty("ASM_YM720", root, loc_m=PLACE["motor"], rot=R, size=0.25)
    asm["assembly"] = "YASA YM720 axial-flux PMSM (yokeless and segmented armature)"
    asm["spec"] = "350 kW / 700 N·m peak (30 s), 180 kW / 350 N·m cont., 10 000 rpm, 33 kg, Ø345 × 123 mm"
    asm["model"] = "p = 10 (20 magnets per rotor), 18 SMC segments, concentrated coils (project assumptions)"
    g = YM

    # -------------------------------------------------------------- housing (with cooling fins)
    s_house = sub("SUB_YM720_Housing", asm, (0, 0, -215))
    prof = [(g["boreR"], g["rearJoint"]), (g["boreR"], g["frontJoint"]), (g["ribR"] - 0.8, g["frontJoint"]),
            (g["ribR"], g["frontJoint"] - 0.8), (g["ribR"], 21.0), (g["shellR"], 19.5)]
    z = 15.0
    while z - 6.0 > g["rearJoint"] + 9.0:
        # one circumferential fin: 4 mm root, 2.4 mm tip, out to r 170
        prof += [(g["shellR"], z), (g["shellR"] + 0.6, z - 0.6), (169.4, z - 1.0), (170.0, z - 1.6),
                 (170.0, z - 2.8), (169.4, z - 3.4), (g["shellR"] + 0.6, z - 3.8), (g["shellR"], z - 4.4)]
        z -= 8.0
    prof += [(g["shellR"], g["rearJoint"] + 9.0), (g["ribR"], g["rearJoint"] + 7.5),
             (g["ribR"], g["rearJoint"] + 0.8), (g["ribR"] - 0.8, g["rearJoint"])]
    bm = bmesh.new()
    bm_lathe(bm, prof, 160)
    obj("YM720_Housing", bm_finish(bm, "ME_YM720_Housing", [M["alu_dark"]]), s_house, bevel_mm=0.5)

    # oil ports: inlet low, outlet high, both on the camera side (local -x)
    port_bm = bmesh.new()
    bm_lathe(port_bm, [(0, -4), (12.5, -4), (12.5, 8), (11.5, 9), (0, 9)], 48, mats=[0] * 5)  # boss
    bm_prism(port_bm, circle(9.5, 6, math.pi / 6), 9.0, 17.0, 1)  # hex fitting
    bm_lathe(port_bm, [(0, 17), (6.5, 17), (6.5, 27), (7.4, 28.5), (6.0, 30), (6.0, 33), (7.0, 34.5),
                       (5.6, 36), (0, 36)], 40, mats=[1] * 9)  # hose barb
    me_port = bm_finish(port_bm, "ME_YM720_OilPort", [M["alu_dark"], M["alu"]])
    for nm, ang, zz in (("YM720_OilPort_Inlet", math.radians(212), -32.0), ("YM720_OilPort_Outlet", math.radians(146), 4.0)):
        d = Vector((math.cos(ang), math.sin(ang), 0.0))
        obj(nm, me_port, s_house, loc_mm=tuple(d * 158.0 + Vector((0, 0, zz))), rot=q_from_z(d), bevel_mm=0.4)

    # -------------------------------------------------------------- stator: hub + 18 SMC cores + 18 coils
    s_stat = sub("SUB_YM720_Stator", asm, (0, 0, 0))
    bm = bmesh.new()
    bm_lathe(bm, [(46, -20), (100.5, -20), (102, -18.5), (102, 18.5), (100.5, 20), (46, 20), (46, 12), (44, 11),
                  (44, -11), (46, -12)], 128)
    obj("YM720_Stator_Hub", bm_finish(bm, "ME_YM720_StatorHub", [M["alu"]]), s_stat, bevel_mm=0.4)

    half_body = math.radians(5.2)
    base = sector(114.0, 144.0, half_body, 10)
    core_outline = offset_convex(base, 1.5)       # tooth body, rounded corners
    coil_in = offset_convex(base, 2.2)            # 0.7 mm insulation clearance
    coil_out = offset_convex(base, 8.4)           # 6.2 mm of copper
    bm = bmesh.new()
    bm_prism(bm, core_outline, -24.5, 24.5)
    shoe = offset_convex(sector(106.0, 150.0, math.radians(8.2), 14), 1.2)
    bm_prism(bm, shoe, 24.0, g["stator"])
    bm_prism(bm, shoe, -g["stator"], -24.0)
    me_core = bm_finish(bm, "ME_YM720_SMC_Segment", [M["smc"]])
    bm = bmesh.new()
    bm_ring_prism(bm, coil_out, coil_in, -22.6, 22.6)
    me_coil = bm_finish(bm, "ME_YM720_Coil", [M["copper"]], angle=40)
    for k in range(g["slots"]):
        a = TAU * k / g["slots"] + math.pi / 2  # segment 0 at the top
        rq = Quaternion((0, 0, 1), a)
        phase = ["U", "V", "W"][(k // 3) % 3]
        c = obj(f"YM720_Stator_Core_{k + 1:02d}", me_core, s_stat, rot=rq, bevel_mm=0.6)
        w = obj(f"YM720_Stator_Coil_{k + 1:02d}_{phase}", me_coil, s_stat, rot=rq, bevel_mm=1.6, bevel_seg=4, bevel_angle=40)
        w["phase"] = phase
        w["sense"] = 1 if k % 2 == 0 else -1

    # -------------------------------------------------------------- rotors (front at +s, rear at -s)
    def rotor(side):
        sgn = 1 if side == "Front" else -1
        s_rot = sub(f"SUB_YM720_Rotor{side}", asm, (0, 0, sgn * (165 if side == "Front" else 330)))
        z_mag0 = g["stator"] + g["gap"]                  # 28
        z_mag1 = z_mag0 + g["magnet"]                    # 34
        z_yoke1 = z_mag1 + g["yoke"]                     # 42
        prof = [(31.0, z_mag1 - 6.0), (50.0, z_mag1 - 6.0), (52.0, z_mag1 - 4.0), (58.0, z_mag1 + 1.0),
                (96.0, z_mag1 + 1.0), (98.0, z_mag1), (g["rotorR"] - 1.0, z_mag1), (g["rotorR"], z_mag1 + 1.0),
                (g["rotorR"], z_yoke1 - 1.0), (g["rotorR"] - 1.0, z_yoke1), (96.0, z_yoke1), (92.0, z_yoke1 - 2.0),
                (60.0, z_yoke1 - 2.0), (54.0, z_yoke1 + 4.0), (31.0, z_yoke1 + 4.0)]
        if sgn < 0:
            prof = [(r, -zz) for r, zz in prof][::-1]
        bm = bmesh.new()
        bm_lathe(bm, prof, 160)
        # balancing / lightening pockets: shallow dimples rendered as raised bosses would be wrong — use bolts instead
        me = bm_finish(bm, f"ME_YM720_Rotor{side}_Disc", [M["steel_dark"]])
        disc = obj(f"YM720_Rotor{side}_Disc", me, s_rot, bevel_mm=0.5)
        # 10 hub bolts (rotor to shaft flange)
        me_b = BOLT_SMALL
        for k in range(10):
            a = TAU * k / 10
            p = Vector((40.5 * math.cos(a), 40.5 * math.sin(a), sgn * (z_yoke1 + 4.0)))
            obj(f"YM720_Rotor{side}_HubBolt_{k + 1:02d}", me_b, s_rot, loc_mm=tuple(p),
                rot=Quaternion((1, 0, 0), 0) if sgn > 0 else Quaternion((1, 0, 0), math.pi))
        # retaining band (carbon sleeve) around the magnets
        bm = bmesh.new()
        bm_lathe(bm, [(150.4, z_mag0 + 0.3), (153.6, z_mag0 + 0.3), (154.0, z_mag0 + 0.7), (154.0, z_mag1),
                      (150.4, z_mag1)] if sgn > 0 else
                 [(150.4, -z_mag1), (154.0, -z_mag1), (154.0, -z_mag0 - 0.7), (153.6, -z_mag0 - 0.3),
                  (150.4, -z_mag0 - 0.3)], 160)
        obj(f"YM720_Rotor{side}_RetainingBand", bm_finish(bm, f"ME_YM720_Rotor{side}_Band", [M["carbon"]]), s_rot,
            bevel_mm=0.3)
        # 20 magnets, alternating N / S (tinted nickel plating)
        mag = offset_convex(sector(g["magnetIn"] + 1.2, g["magnetOut"] - 1.2, math.radians(7.2) - 0.012, 12), 1.0)
        bm = bmesh.new(); bm_prism(bm, mag, z_mag0, z_mag1)
        if sgn < 0:
            bmesh.ops.scale(bm, vec=(1, 1, -1), verts=bm.verts)
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        meN = bm_finish(bm, f"ME_YM720_Magnet{side}_N", [M["magnet_N"]])
        meS = meN.copy(); meS.name = f"ME_YM720_Magnet{side}_S"; meS.materials[0] = M["magnet_S"]
        for k in range(g["magnets"]):
            a = TAU * k / g["magnets"] + math.pi / 2
            pol = "N" if k % 2 == 0 else "S"
            # facing magnets on the two discs have opposite polarity (N faces S across the stator)
            if sgn < 0:
                pol = "S" if pol == "N" else "N"
            m_o = obj(f"YM720_Rotor{side}_Magnet_{k + 1:02d}_{pol}", meN if pol == "N" else meS, s_rot,
                      rot=Quaternion((0, 0, 1), a), bevel_mm=0.6)
            m_o["polarity"] = pol
        return s_rot

    rotor("Front")
    rotor("Rear")

    # -------------------------------------------------------------- shaft + splined output stub
    s_shaft = sub("SUB_YM720_Shaft", asm, (0, 0, 0))
    prof = [(0, -56.0), (26.0, -56.0), (28.0, -54.0), (28.0, -40.0), (g["shaftR"], -38.5), (g["shaftR"], 38.5),
            (28.0, 40.0), (28.0, 56.0), (26.0, 58.0), (g["stubR"] - 2.0, 60.0), (g["stubR"] - 2.0, 66.0), (0, 66.0)]
    bm = bmesh.new(); bm_lathe(bm, prof, 96)
    obj("YM720_Shaft", bm_finish(bm, "ME_YM720_Shaft", [M["steel"]]), s_shaft, bevel_mm=0.4)
    bm = bmesh.new()
    spl = toothed(26, g["stubR"] + 0.6, g["stubR"] - 1.6, per=10, tip_frac=0.34, root_frac=0.34)
    bm_prism(bm, spl, 64.0, g["stubEnd"] - 1.5)
    bm_lathe(bm, [(0, g["stubEnd"] - 1.6), (g["stubR"] - 1.4, g["stubEnd"] - 1.6), (g["stubR"] - 2.6, g["stubEnd"]),
                  (6.0, g["stubEnd"]), (6.0, g["stubEnd"] - 8.0), (0, g["stubEnd"] - 9.0)], 64)
    obj("YM720_Shaft_Splines", bm_finish(bm, "ME_YM720_Splines", [M["steel"]], angle=50), s_shaft, bevel_mm=0.25,
        bevel_angle=50)

    # -------------------------------------------------------------- bearings (2, in the stator hub)
    bm = bmesh.new()
    bm_lathe(bm, [(39.0, -8), (44.0, -8), (44.6, -7.4), (44.6, 7.4), (44.0, 8), (39.0, 8), (38.4, 7.4), (38.4, 3.0),
                  (37.0, 1.6), (37.0, -1.6), (38.4, -3.0), (38.4, -7.4)], 96, mats=[0] * 12)   # outer race
    bm_lathe(bm, [(30.0, -8), (34.0, -8), (34.6, -7.4), (34.6, -3.0), (36.0, -1.6), (36.0, 1.6), (34.6, 3.0),
                  (34.6, 7.4), (34.0, 8), (30.0, 8)], 96, mats=[0] * 10)                      # inner race
    bm_lathe(bm, [(35.6, -6.5), (37.8, -6.5), (37.8, -5.6), (35.6, -5.6)], 96, mats=[2] * 4)  # cage rims
    bm_lathe(bm, [(35.6, 5.6), (37.8, 5.6), (37.8, 6.5), (35.6, 6.5)], 96, mats=[2] * 4)
    for k in range(16):
        a = TAU * k / 16
        bm_sphere(bm, 4.2, (36.5 * math.cos(a), 36.5 * math.sin(a), 0.0), 16, 10, mi=1)
    me_brg = bm_finish(bm, "ME_YM720_Bearing", [M["steel"], M["gear"], M["satin_black"]])
    for nm, zz, off in (("Rear", -11.0, -95.0), ("Front", 11.0, 95.0)):
        sb = sub(f"SUB_YM720_Bearing{nm}", asm, (0, 0, off))
        obj(f"YM720_Bearing{nm}", me_brg, sb, loc_mm=(0, 0, zz), bevel_mm=0.25)

    # -------------------------------------------------------------- front cover with the Ø345 mounting flange
    s_fc = sub("SUB_YM720_FrontCover", asm, (0, 0, 290))
    prof = [(27.0, g["boss"]), (57.0, g["boss"]), (60.0, g["boss"] - 3.0), (62.0, g["frontFace"]),
            (158.0, g["frontFace"]), (g["shellR"], g["frontFace"] - 4.0), (g["shellR"], 37.0),
            (g["envelopeR"] - 1.0, 36.0), (g["envelopeR"], 35.0), (g["envelopeR"], 28.5), (g["envelopeR"] - 1.0, g["frontJoint"]),
            (g["boreR"], g["frontJoint"]), (g["boreR"], 54.0), (48.0, 54.0), (40.0, 49.0), (27.0, 49.0)]
    bm = bmesh.new(); bm_lathe(bm, prof, 160)
    for k in range(12):  # radial stiffening ribs on the face
        vs, _ = bm_box(bm, (0, 0, 0), (82.0, 6.0, 3.6))
        xform(bm, vs, Rz(TAU * k / 12 + TAU / 24) @ T(109.0, 0, g["frontFace"] + 1.6))
    obj("YM720_FrontCover", bm_finish(bm, "ME_YM720_FrontCover", [M["alu_dark"]]), s_fc, bevel_mm=0.7)
    for k in range(8):
        a = TAU * k / 8 + TAU / 16
        obj(f"YM720_FrontFlange_Bolt_{k + 1:02d}", BOLT_M6, s_fc,
            loc_mm=(167.0 * math.cos(a), 167.0 * math.sin(a), 35.0))
    bm = bmesh.new()
    bm_lathe(bm, [(24.4, g["boss"] - 0.2), (29.5, g["boss"] - 0.2), (29.5, g["boss"] + 2.5), (25.5, g["boss"] + 3.2),
                  (24.4, g["boss"] + 3.2)], 64)
    obj("YM720_ShaftSeal", bm_finish(bm, "ME_YM720_ShaftSeal", [M["rubber"]]), s_fc, bevel_mm=0.3)

    # -------------------------------------------------------------- rear cover with resolver
    s_rc = sub("SUB_YM720_RearCover", asm, (0, 0, -470))
    prof = [(34.0, g["rearJoint"]), (g["boreR"] - 6.0, g["rearJoint"]), (g["boreR"] - 6.0, g["rearJoint"] + 4.0),
            (g["boreR"] - 0.4, g["rearJoint"] + 4.0), (g["boreR"] - 0.4, g["rearJoint"]),
            (g["ribR"] - 0.8, g["rearJoint"]), (g["ribR"], g["rearJoint"] - 0.8), (g["ribR"], g["rearFace"] + 2.5),
            (g["ribR"] - 2.5, g["rearFace"]), (58.0, g["rearFace"]), (56.0, g["rearFace"] - 2.0), (34.0, g["rearFace"] - 2.0)]
    bm = bmesh.new(); bm_lathe(bm, prof, 160)
    for k in range(12):
        vs, _ = bm_box(bm, (0, 0, 0), (88.0, 6.0, 3.6))
        xform(bm, vs, Rz(TAU * k / 12) @ T(108.0, 0, g["rearFace"] - 1.6))
    obj("YM720_RearCover", bm_finish(bm, "ME_YM720_RearCover", [M["alu_dark"]]), s_rc, bevel_mm=0.7)
    for k in range(12):
        a = TAU * k / 12 + TAU / 24
        obj(f"YM720_RearCover_Bolt_{k + 1:02d}", BOLT_M6, s_rc,
            loc_mm=(156.0 * math.cos(a), 156.0 * math.sin(a), g["rearFace"]), rot=Quaternion((1, 0, 0), math.pi))
    bm = bmesh.new()
    bm_lathe(bm, [(0, g["rearFace"] - 2.0), (54.0, g["rearFace"] - 2.0), (54.0, g["rearFace"] - 9.0),
                  (51.0, g["rearFace"] - 12.0), (0, g["rearFace"] - 12.0)], 128)
    obj("YM720_ResolverCap", bm_finish(bm, "ME_YM720_ResolverCap", [M["alu"]]), s_rc, bevel_mm=0.6)
    bm = bmesh.new(); bm_box(bm, (0, 0, 0), (26.0, 16.0, 14.0))
    obj("YM720_ResolverConnector", bm_finish(bm, "ME_YM720_ResolverConn", [M["satin_black"]]), s_rc,
        loc_mm=(0, 40.0, g["rearFace"] - 18.0), bevel_mm=1.2)

    # -------------------------------------------------------------- terminal box (U, V, W) on top
    s_tb = sub("SUB_YM720_TerminalBox", asm, (0, 115, 0))
    s_tl = sub("SUB_YM720_TerminalLid", asm, (0, 200, 0))
    # box frame: z up (= motor +y), y = motor -s; the 16 mm base swallows the housing fins (r 170)
    box_to_motor = T(0, 156.0, -14.0) @ Rx(-math.pi / 2)
    bm = bmesh.new()
    bm_prism(bm, rrect(128.0, 84.0, 10.0), 0.0, 16.0)                                      # base
    bm_ring_prism(bm, rrect(128.0, 84.0, 10.0), rrect(116.0, 72.0, 4.0), 16.0, 52.0)       # walls
    xform(bm, bm.verts[:], box_to_motor)
    obj("YM720_TerminalBox", bm_finish(bm, "ME_YM720_TerminalBox", [M["alu_dark"]]), s_tb, bevel_mm=0.8)
    bm = bmesh.new(); bm_box(bm, (0, 6.0, 22.0), (104.0, 50.0, 12.0)); xform(bm, bm.verts[:], box_to_motor)
    obj("YM720_TerminalBlock", bm_finish(bm, "ME_YM720_TerminalBlock", [M["satin_black"]]), s_tb, bevel_mm=1.0)
    for i, ph in enumerate(("U", "V", "W")):
        bm = bmesh.new()
        x = -34.0 + 34.0 * i
        bm_box(bm, (x, 4.0, 29.5), (18.0, 34.0, 3.0))                 # flat tab on the block
        bm_box(bm, (x, -13.5, 37.0), (18.0, 3.0, 17.0))               # riser
        bm_box(bm, (x, -38.5, 47.0), (18.0, 53.0, 3.0))               # out through the front wall (motor +s)
        vs, _ = bm_cyl(bm, 5.0, 31.0, 34.5, 24, mi=1)                 # terminal bolt
        xform(bm, vs, T(x, 8.0, 0))
        xform(bm, bm.verts[:], box_to_motor)
        b = obj(f"YM720_PhaseBusbar_{ph}", bm_finish(bm, f"ME_YM720_Busbar_{ph}", [M["tin"], M["steel"]]), s_tb,
                bevel_mm=0.5)
        b["phase"] = ph
    bm = bmesh.new()  # 3-pole HV phase connector (orange) on the front wall, around the busbars
    vs, _ = bm_ring_prism(bm, rrect(116.0, 30.0, 6.0), rrect(104.0, 14.0, 3.0), 0.0, 24.0)
    xform(bm, vs, T(0, -42.0, 46.0) @ Rx(math.pi / 2))
    xform(bm, bm.verts[:], box_to_motor)
    obj("YM720_PhaseConnector_HV", bm_finish(bm, "ME_YM720_PhaseConn", [M["hv_orange"]]), s_tb, bevel_mm=1.5)
    bm = bmesh.new()
    bm_prism(bm, rrect(128.0, 84.0, 10.0), 52.0, 58.0)
    bm_prism(bm, rrect(100.0, 56.0, 6.0), 58.0, 60.0)
    xform(bm, bm.verts[:], box_to_motor)
    obj("YM720_TerminalLid", bm_finish(bm, "ME_YM720_TerminalLid", [M["alu"]]), s_tl, bevel_mm=0.8)
    for k, (bx, by) in enumerate(((-56, -34), (56, -34), (56, 34), (-56, 34))):
        p = box_to_motor @ Vector((bx, by, 58.0))
        obj(f"YM720_TerminalLid_Screw_{k + 1}", SCREW_M4, s_tl, loc_mm=tuple(p), rot=q_from_z((0, 1, 0)))
    return asm


# =============================================================================================== (b) 1:4 planetary gearbox
def build_gearbox(M, root):
    R = Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0))).to_quaternion()  # rows: world x = local z, y = x, z = y
    asm = empty("ASM_Gearbox", root, loc_m=PLACE["motor"], rot=R, size=0.2, offset_mm=(360, 0, 0))
    asm["assembly"] = "single-speed planetary reduction i = 1 + Zr/Zs = 1 + 72/24 = 4 (sun in, ring fixed, carrier out)"
    G = GEAR
    m = G["m"]
    # -------------------------------------------------------------- housing bell
    s_h = sub("SUB_GB_Housing", asm, (0, 0, 480))
    prof = [(70.0, 65.2), (150.0, 65.2), (152.0, 67.2), (152.0, 71.0), (150.0, 73.0), (137.0, 73.0), (134.0, 76.0),
            (134.0, 128.0), (128.0, 140.0), (80.0, 142.0), (74.0, 146.0), (74.0, 152.0), (64.0, 152.0),
            (64.0, 136.0), (124.0, 132.0), (124.0, 79.0), (70.0, 79.0)]
    bm = bmesh.new(); bm_lathe(bm, prof, 160)
    gusset = [(132.0, 73.0), (149.0, 73.0), (136.5, 122.0), (132.0, 124.0)]  # (r, z), tapered
    for k in range(8):  # stiffening gussets between the mounting flange and the bell
        vs, _ = bm_prism(bm, gusset, -3.5, 3.5)
        xform(bm, vs, Rz(TAU * k / 8 + TAU / 16) @ Rx(math.pi / 2))
    obj("GB_Housing", bm_finish(bm, "ME_GB_Housing", [M["alu_dark"]]), s_h, bevel_mm=0.8)
    for k in range(8):
        a = TAU * k / 8
        obj(f"GB_Housing_Bolt_{k + 1:02d}", BOLT_M8, s_h, loc_mm=(143.0 * math.cos(a), 143.0 * math.sin(a), 73.0))
    bm = bmesh.new()
    bm_lathe(bm, [(46.0, 146.0), (64.0, 146.0), (64.0, 152.6), (50.0, 153.4), (46.0, 153.4)], 96)
    obj("GB_OutputSeal", bm_finish(bm, "ME_GB_Seal", [M["rubber"]]), s_h, bevel_mm=0.4)

    # -------------------------------------------------------------- fixed ring gear (internal, 72 teeth)
    s_r = sub("SUB_GB_RingGear", asm, (0, 0, 235))
    rp = G["Zr"] * m / 2
    inner = toothed(G["Zr"], rp - m, rp + 1.25 * m, phase=0.0, per=16)
    outer = circle(123.5, len(inner))
    bm = bmesh.new(); bm_ring_prism(bm, outer, inner, G["z0"], G["z1"])
    obj("GB_RingGear_Z72", bm_finish(bm, "ME_GB_Ring", [M["gear"]], angle=40), s_r, bevel_mm=0.35, bevel_angle=40)

    # -------------------------------------------------------------- sun (24 teeth, splined onto the motor stub)
    s_s = sub("SUB_GB_Sun", asm, (0, 0, 40))
    rs = G["Zs"] * m / 2
    out = toothed(G["Zs"], rs + m, rs - 1.25 * m, per=20)
    bm = bmesh.new(); bm_ring_prism(bm, out, circle(24.6, len(out)), G["z0"] - 1.0, G["z1"] + 1.0)
    bm_lathe(bm, [(24.6, 75.0), (31.0, 75.0), (31.0, 84.0), (24.6, 84.0)], 64)
    obj("GB_Sun_Z24", bm_finish(bm, "ME_GB_Sun", [M["gear"]], angle=40), s_s, bevel_mm=0.35, bevel_angle=40)

    # -------------------------------------------------------------- 3 planets (24 teeth) on pins
    s_p = sub("SUB_GB_Planets", asm, (0, 0, 125))
    out = toothed(G["Zp"], rs + m, rs - 1.25 * m, per=20, phase=math.pi / G["Zp"])
    bm = bmesh.new(); bm_ring_prism(bm, out, circle(13.0, len(out)), G["z0"] + 2.0, G["z1"] - 2.0)
    me_pl = bm_finish(bm, "ME_GB_Planet", [M["gear"]], angle=40)
    for k in range(G["planets"]):
        a = math.pi / 2 + TAU * k / G["planets"]
        p = (G["centre"] * math.cos(a), G["centre"] * math.sin(a), 0.0)
        sp = sub(f"SUB_GB_Planet_{k + 1}", s_p, (70.0 * math.cos(a), 70.0 * math.sin(a), 0.0))
        obj(f"GB_Planet_{k + 1}_Z24", me_pl, sp, loc_mm=p, bevel_mm=0.35, bevel_angle=40)

    # -------------------------------------------------------------- carrier (output) + pins + output flange
    s_c = sub("SUB_GB_Carrier", asm, (0, 0, 335))

    def trilobe(n=180, r_in=None):
        pts = []
        for k in range(n):
            a = TAU * k / n
            r = 54.0 + 40.0 * ((1 + math.cos(3 * (a - math.pi / 2))) / 2) ** 1.6
            pts.append((r * math.cos(a), r * math.sin(a)))
        return pts
    tl = trilobe()
    bm = bmesh.new()
    bm_prism(bm, tl, 126.0, 134.0)                                       # front plate
    bm_ring_prism(bm, tl, circle(44.0, len(tl)), 76.0, 83.0)              # rear plate
    for k in range(3):                                                    # webs between the plates
        a = math.pi / 2 + TAU * k / 3 + math.pi / 3
        vs, _ = bm_box(bm, (0, 0, 0), (18.0, 22.0, 43.0))
        xform(bm, vs, Rz(a) @ T(68.0, 0, 104.5))
    bm_lathe(bm, [(0, 133.0), (40.0, 133.0), (40.0, 150.0), (78.0, 152.0), (G["outFlangeR"], 154.0),
                  (G["outFlangeR"], 162.0), (78.0, 164.0), (0, 164.0)], 128)
    obj("GB_Carrier", bm_finish(bm, "ME_GB_Carrier", [M["steel"]]), s_c, bevel_mm=0.6)
    bm = bmesh.new(); bm_cyl(bm, 12.8, 78.0, 136.0, 40)
    me_pin = bm_finish(bm, "ME_GB_PlanetPin", [M["gear"]])
    for k in range(3):
        a = math.pi / 2 + TAU * k / 3
        obj(f"GB_PlanetPin_{k + 1}", me_pin, s_c, loc_mm=(G["centre"] * math.cos(a), G["centre"] * math.sin(a), 0),
            bevel_mm=0.4)
    for k in range(6):
        a = TAU * k / 6
        obj(f"GB_OutputFlange_Bolt_{k + 1}", BOLT_SMALL, s_c, loc_mm=(62.0 * math.cos(a), 62.0 * math.sin(a), 164.0))
    return asm


# =============================================================================================== (c) SiC power module
def sic_module_meshes(M):
    """CAB760M12HM3-class 62 mm half-bridge: copper base plate, PBT housing, 3 power terminals, gate pins."""
    L, W, H = SIC["L"], SIC["W"], SIC["H"]
    bm = bmesh.new()
    bm_prism(bm, rrect(W, L, 3.0), 0.0, 3.0)
    me_base = bm_finish(bm, "ME_SiC_BasePlate", [M["copper_bar"]])
    bm = bmesh.new()
    bm_prism(bm, rrect(W - 2.0, L - 2.0, 4.0), 3.0, H - 6.0)
    bm_prism(bm, rrect(W - 10.0, L - 30.0, 4.0), H - 6.0, H - 2.0)
    me_house = bm_finish(bm, "ME_SiC_Housing", [M["module_grey"]])
    bm = bmesh.new()
    for y in (-34.0, -4.0, 26.0):
        bm_box(bm, (0.0, y, H - 1.0), (17.0, 17.0, 2.0))
        vs, _ = bm_cyl(bm, 4.5, H, H + 3.5, 24, mi=1)
        xform(bm, vs, T(0, y, 0))  # screw built on the axis, moved onto the terminal
    me_term = bm_finish(bm, "ME_SiC_Terminals", [M["nickel"], M["steel"]])
    bm = bmesh.new()
    for x in (-24.0, -20.0, 20.0, 24.0):
        bm_box(bm, (x, 44.0, H - 3.0), (1.2, 1.2, 12.0))
    me_pins = bm_finish(bm, "ME_SiC_GatePins", [M["gold"]])
    return me_base, me_house, me_term, me_pins


def place_sic(prefix, parent, loc, MESH, rot_z=0.0):
    me_base, me_house, me_term, me_pins = MESH
    s = parent
    q = Quaternion((0, 0, 1), rot_z)
    obj(f"{prefix}_BasePlate", me_base, s, loc_mm=loc, rot=q, bevel_mm=0.3)
    obj(f"{prefix}_Housing", me_house, s, loc_mm=loc, rot=q, bevel_mm=1.2)
    obj(f"{prefix}_Terminals", me_term, s, loc_mm=loc, rot=q, bevel_mm=0.3)
    obj(f"{prefix}_GatePins", me_pins, s, loc_mm=loc, rot=q)


def pcb_components(bm, w, h, z, count, seed, keepout=None):
    """Scatter deterministic SMD parts / ICs / caps on a board (mat 1 = chip, 2 = gold, 3 = ceramic/white)."""
    rng = random.Random(seed)
    for _ in range(count):
        kind = rng.random()
        x = rng.uniform(-w / 2 + 8, w / 2 - 8)
        y = rng.uniform(-h / 2 + 8, h / 2 - 8)
        if keepout and keepout(x, y):
            continue
        if kind < 0.45:
            sx, sy = rng.choice(((3.2, 1.6), (2.0, 1.25), (1.6, 0.8)))
            bm_box(bm, (x, y, z + 0.5), (sx, sy, 1.0), mi=3 if rng.random() < 0.5 else 1)
        elif kind < 0.75:
            s = rng.choice((5.0, 7.0, 9.0, 12.0))
            bm_box(bm, (x, y, z + 0.7), (s, s, 1.4), mi=1)
        elif kind < 0.9:
            vs, _ = bm_cyl(bm, rng.choice((3.0, 4.0, 5.0)), z, z + rng.choice((6.0, 8.0, 10.0)), 20, mi=4)
            xform(bm, vs, T(x, y, 0))
        else:
            bm_box(bm, (x, y, z + 4.0), (12.0, 10.0, 8.0), mi=5)  # isolated gate-drive transformer
    # gold test pads
    for _ in range(count // 3):
        x = rng.uniform(-w / 2 + 6, w / 2 - 6)
        y = rng.uniform(-h / 2 + 6, h / 2 - 6)
        bm_box(bm, (x, y, z + 0.05), (2.0, 2.0, 0.1), mi=2)


def build_inverter(M, root, SICM):
    asm = empty("ASM_Inverter", root, loc_m=PLACE["inverter"], rot=Quaternion((0, 0, 1), math.radians(-18)), size=0.2)
    asm["assembly"] = "SiC traction inverter, 800 V, 3 x CAB760M12HM3-class half-bridges, PWM 10 kHz"
    W, D = 270.0, 260.0
    s_cp = sub("SUB_INV_ColdPlate", asm, (0, 0, 0))
    bm = bmesh.new()
    bm_prism(bm, rrect(W, D, 14.0), 0.0, 14.0)
    for y in (-60.0, 60.0):  # coolant ports
        vs, _ = bm_cyl(bm, 9.0, 0.0, 26.0, 40)
        xform(bm, vs, T(W / 2 - 4.0, y, 7.0) @ Ry(math.pi / 2))
        vs, _ = bm_cyl(bm, 7.0, 26.0, 40.0, 40, mi=1)
        xform(bm, vs, T(W / 2 - 4.0, y, 7.0) @ Ry(math.pi / 2))
    obj("INV_ColdPlate", bm_finish(bm, "ME_INV_ColdPlate", [M["alu"], M["alu_dark"]]), s_cp, bevel_mm=0.8)
    s_h = sub("SUB_INV_Housing", asm, (0, 0, 0))
    bm = bmesh.new()
    bm_ring_prism(bm, rrect(W, D, 14.0), rrect(W - 12.0, D - 12.0, 8.0), 14.0, 92.0)
    obj("INV_Housing", bm_finish(bm, "ME_INV_Housing", [M["alu_dark"]]), s_h, bevel_mm=1.0)
    bm = bmesh.new()  # HV DC connector (orange) on the back wall, LV signal connector (black)
    vs, _ = bm_prism(bm, rrect(70.0, 36.0, 8.0), 0.0, 30.0)
    xform(bm, vs, T(55.0, D / 2 - 4.0, 56.0) @ Rx(-math.pi / 2))
    obj("INV_HV_DC_Connector", bm_finish(bm, "ME_INV_HVConn", [M["hv_orange"]]), s_h, bevel_mm=2.0)
    bm = bmesh.new()
    vs, _ = bm_prism(bm, rrect(46.0, 22.0, 4.0), 0.0, 22.0)
    xform(bm, vs, T(-70.0, D / 2 - 4.0, 56.0) @ Rx(-math.pi / 2))
    obj("INV_LV_Connector", bm_finish(bm, "ME_INV_LVConn", [M["satin_black"]]), s_h, bevel_mm=1.5)

    s_m = sub("SUB_INV_PowerModules", asm, (0, 0, 120))
    for i, x in enumerate((-78.0, 0.0, 78.0)):
        place_sic(f"INV_SiC_HalfBridge_{['U', 'V', 'W'][i]}", s_m, (x, -36.0, 14.0), SICM)
    s_c = sub("SUB_INV_DCLink", asm, (0, 0, 120))
    bm = bmesh.new()
    bm_prism(bm, rrect(236.0, 62.0, 6.0), 14.0, 46.0)
    for x in (-90.0, -30.0, 30.0, 90.0):
        bm_box(bm, (x, -20.0, 47.0), (14.0, 8.0, 2.0), mi=1)
    obj("INV_DCLink_FilmCapacitor", bm_finish(bm, "ME_INV_DCLink", [M["film_cap"], M["tin"]]), s_c, loc_mm=(0, 88.0, 0),
        bevel_mm=1.5)
    s_bd = sub("SUB_INV_BusbarDC", asm, (0, 0, 200))
    bm = bmesh.new()
    bm_box(bm, (0, 32.0, 49.0), (236.0, 160.0, 2.0), mi=0)
    bm_box(bm, (0, 33.0, 50.6), (242.0, 166.0, 1.2), mi=1)
    bm_box(bm, (0, 36.0, 52.2), (230.0, 152.0, 2.0), mi=0)
    for x in (-78.0, 0.0, 78.0):
        for y in (-40.0, -10.0):
            vs, _ = bm_cyl(bm, 5.0, 53.2, 56.0, 24, mi=2)
            xform(bm, vs, T(x, y, 0))
    obj("INV_LaminatedBusbar_DC", bm_finish(bm, "ME_INV_BusDC", [M["copper_bar"], M["hv_orange"], M["steel"]]), s_bd,
        bevel_mm=0.4)
    s_ac = sub("SUB_INV_BusbarAC", asm, (0, 0, 175))
    for i, x in enumerate((-78.0, 0.0, 78.0)):
        bm = bmesh.new()
        bm_box(bm, (x, -72.0, 47.0), (18.0, 22.0, 3.0))
        bm_box(bm, (x, -110.0, 47.0), (16.0, 70.0, 3.0))
        vs, _ = bm_cyl(bm, 4.8, 48.5, 52.0, 24, mi=1)
        xform(bm, vs, T(x, -70.0, 0))
        obj(f"INV_PhaseBusbar_{['U', 'V', 'W'][i]}", bm_finish(bm, f"ME_INV_BusAC_{i}", [M["tin"], M["steel"]]), s_ac,
            bevel_mm=0.5)
    s_sn = sub("SUB_INV_CurrentSensors", asm, (0, 0, 150))
    bm = bmesh.new()
    bm_ring_prism(bm, rrect(34.0, 30.0, 4.0), rrect(20.0, 6.0, 1.5), 0.0, 22.0)
    xform(bm, bm.verts[:], Rx(math.pi / 2))
    me_sn = bm_finish(bm, "ME_INV_CurrentSensor", [M["satin_black"]])
    for i, x in enumerate((-78.0, 0.0, 78.0)):
        obj(f"INV_CurrentSensor_{['U', 'V', 'W'][i]}", me_sn, s_sn, loc_mm=(x, -98.0, 48.5), bevel_mm=1.0)
    s_pcb = sub("SUB_INV_GateDriver", asm, (0, 0, 280))
    bm = bmesh.new()
    bm_prism(bm, rrect(W - 20.0, D - 20.0, 6.0), 76.0, 77.6)
    pcb_components(bm, W - 20.0, D - 20.0, 77.6, 160, seed=11)
    obj("INV_GateDriverBoard", bm_finish(bm, "ME_INV_PCB", [M["pcb"], M["chip"], M["gold"], M["ceramic"],
                                                             M["alu"], M["ferrite"]]), s_pcb, bevel_mm=0.2)
    s_cov = sub("SUB_INV_Cover", asm, (0, 0, 400))
    bm = bmesh.new()
    bm_prism(bm, rrect(W, D, 14.0), 92.0, 98.0, mi=1)
    bm_prism(bm, rrect(W - 40.0, D - 40.0, 10.0), 98.0, 100.0, mi=0)
    obj("INV_Cover", bm_finish(bm, "ME_INV_Cover", [M["carbon"], M["alu_dark"]]), s_cov, bevel_mm=1.2)
    for k, (x, y) in enumerate([(sx * (W / 2 - 9), sy * (D / 2 - 9)) for sx in (-1, 1) for sy in (-1, 1)] +
                               [(0, D / 2 - 9), (0, -D / 2 + 9), (W / 2 - 9, 0), (-W / 2 + 9, 0)]):
        obj(f"INV_Cover_Screw_{k + 1}", SCREW_M4, s_cov, loc_mm=(x, y, 98.0))
    return asm


def build_dcdc(M, root, SICM):
    asm = empty("ASM_DCDC", root, loc_m=PLACE["dcdc"], rot=Quaternion((0, 0, 1), math.radians(-14)), size=0.2)
    asm["assembly"] = "bidirectional 4-phase interleaved SiC boost, 475-798 V -> 800 V, 4 x 107.1 uH, 1.78 mF, 20 kHz"
    W, D = 470.0, 380.0
    s_cp = sub("SUB_DCDC_ColdPlate", asm, (0, 0, 0))
    bm = bmesh.new(); bm_prism(bm, rrect(W, D, 16.0), 0.0, 14.0)
    for y in (-110.0, 110.0):
        vs, _ = bm_cyl(bm, 9.0, 0.0, 28.0, 40)
        xform(bm, vs, T(-W / 2 + 4.0, y, 7.0) @ Ry(-math.pi / 2))
    obj("DCDC_ColdPlate", bm_finish(bm, "ME_DCDC_ColdPlate", [M["alu"]]), s_cp, bevel_mm=0.8)
    s_h = sub("SUB_DCDC_Housing", asm, (0, 0, 0))
    bm = bmesh.new(); bm_ring_prism(bm, rrect(W, D, 16.0), rrect(W - 12.0, D - 12.0, 10.0), 14.0, 118.0)
    obj("DCDC_Housing", bm_finish(bm, "ME_DCDC_Housing", [M["alu_dark"]]), s_h, bevel_mm=1.0)
    for i, (x, side) in enumerate(((-110.0, -1), (-40.0, -1), (40.0, 1), (110.0, 1))):
        bm = bmesh.new()
        vs, _ = bm_prism(bm, rrect(52.0, 34.0, 8.0), 0.0, 30.0)
        xform(bm, vs, T(x, side * (D / 2 - 4.0), 66.0) @ Rx(side * -math.pi / 2))
        obj(f"DCDC_HV_Connector_{'BAT' if side < 0 else 'BUS'}{'+' if i % 2 else '-'}",
            bm_finish(bm, f"ME_DCDC_Conn_{i}", [M["hv_orange"]]), s_h, bevel_mm=2.0)
    # 4 phase inductors: ferrite E-E core + copper winding on the centre leg
    s_l = sub("SUB_DCDC_Inductors", asm, (0, 0, 160))
    bm = bmesh.new()
    bm_box(bm, (0, 0, 20.0), (104.0, 64.0, 12.0))
    bm_box(bm, (0, 0, 84.0), (104.0, 64.0, 12.0))
    for x in (-41.0, 41.0):
        bm_box(bm, (x, 0, 52.0), (22.0, 64.0, 52.0))
    bm_box(bm, (0, 0, 52.0), (28.0, 64.0, 52.0))
    me_core = bm_finish(bm, "ME_DCDC_InductorCore", [M["ferrite"]])
    bm = bmesh.new(); bm_ring_prism(bm, rrect(54.0, 92.0, 10.0, 10), rrect(31.0, 67.0, 3.0, 10), 27.5, 76.5)
    me_wind = bm_finish(bm, "ME_DCDC_InductorWinding", [M["copper"]], angle=40)
    for i, x in enumerate((-168.0, -56.0, 56.0, 168.0)):
        obj(f"DCDC_Inductor_{i + 1}_Core", me_core, s_l, loc_mm=(x, -112.0, 0), bevel_mm=1.2)
        obj(f"DCDC_Inductor_{i + 1}_Winding", me_wind, s_l, loc_mm=(x, -112.0, 0), bevel_mm=2.0, bevel_seg=4,
            bevel_angle=40)
    s_m = sub("SUB_DCDC_PowerModules", asm, (0, 0, 120))
    for i, x in enumerate((-168.0, -56.0, 56.0, 168.0)):
        place_sic(f"DCDC_SiC_Phase_{i + 1}", s_m, (x, 4.0, 14.0), SICM)
    s_c = sub("SUB_DCDC_DCLink", asm, (0, 0, 120))
    bm = bmesh.new()
    bm_prism(bm, rrect(420.0, 90.0, 8.0), 14.0, 46.0)
    for x in (-150.0, -50.0, 50.0, 150.0):
        bm_box(bm, (x, -30.0, 47.0), (16.0, 9.0, 2.0), mi=1)
    obj("DCDC_DCLink_FilmCapacitor", bm_finish(bm, "ME_DCDC_DCLink", [M["film_cap"], M["tin"]]), s_c,
        loc_mm=(0, 135.0, 0), bevel_mm=1.5)
    s_b = sub("SUB_DCDC_Busbars", asm, (0, 0, 210))
    bm = bmesh.new()
    bm_box(bm, (0, 75.0, 50.0), (420.0, 140.0, 2.0), mi=0)
    bm_box(bm, (0, 78.0, 51.6), (426.0, 146.0, 1.2), mi=1)
    bm_box(bm, (0, 81.0, 53.2), (414.0, 132.0, 2.0), mi=0)
    obj("DCDC_LaminatedBusbar", bm_finish(bm, "ME_DCDC_BusDC", [M["copper_bar"], M["hv_orange"]]), s_b, bevel_mm=0.4)
    for i, x in enumerate((-168.0, -56.0, 56.0, 168.0)):
        bm = bmesh.new()
        bm_box(bm, (x, -40.0, 47.0), (18.0, 30.0, 3.0))
        bm_box(bm, (x, -57.0, 66.0), (18.0, 3.0, 40.0))
        bm_box(bm, (x - 22.0, -64.0, 86.0), (62.0, 16.0, 3.0))
        obj(f"DCDC_PhaseBusbar_{i + 1}", bm_finish(bm, f"ME_DCDC_PhaseBus_{i}", [M["tin"]]), s_b, bevel_mm=0.5)
    s_pcb = sub("SUB_DCDC_ControlBoard", asm, (0, 0, 300))
    bm = bmesh.new()
    bm_prism(bm, rrect(420.0, 190.0, 6.0), 100.0, 101.6)
    pcb_components(bm, 420.0, 190.0, 101.6, 200, seed=29)
    obj("DCDC_ControlBoard", bm_finish(bm, "ME_DCDC_PCB", [M["pcb"], M["chip"], M["gold"], M["ceramic"], M["alu"],
                                                           M["ferrite"]]), s_pcb, loc_mm=(0, 70.0, 0), bevel_mm=0.2)
    s_cov = sub("SUB_DCDC_Cover", asm, (0, 0, 420))
    bm = bmesh.new()
    bm_prism(bm, rrect(W, D, 16.0), 118.0, 124.0, mi=1)
    bm_prism(bm, rrect(W - 44.0, D - 44.0, 12.0), 124.0, 126.0, mi=0)
    obj("DCDC_Cover", bm_finish(bm, "ME_DCDC_Cover", [M["carbon"], M["alu_dark"]]), s_cov, bevel_mm=1.2)
    k = 0
    for x in (-W / 2 + 10, -W / 6, W / 6, W / 2 - 10):
        for y in (-D / 2 + 10, D / 2 - 10):
            k += 1
            obj(f"DCDC_Cover_Screw_{k}", SCREW_M4, s_cov, loc_mm=(x, y, 124.0))
    return asm


# =============================================================================================== (d) battery
def cell_profile_lite():
    """Closed (r, z) profile of a 21700 cell, bottom at z = 0; one material index per segment:
       0 wrap, 1 nickel can, 2 + cap, 3 gasket."""
    pts = [(0.0, 0.0), (8.8, 0.0), (9.5, 0.06), (10.55, 0.35), (10.775, 1.0), (10.775, 67.4), (10.55, 68.5),
           (9.4, 69.05), (8.9, 69.05), (8.5, 69.4), (6.6, 69.4), (5.2, 69.5), (4.7, 70.15), (0.0, 70.15)]
    mats = [1, 0, 0, 0, 0, 0, 0, 1, 1, 3, 2, 2, 2, 2]
    return pts, mats


def build_cell(M, root):
    asm = empty("ASM_Cell", root, loc_m=PLACE["cell"], size=0.03)
    asm["assembly"] = "Molicel INR-21700-P50B class cell: Ø21.55 x 70.15 mm, 3.6 V, 5.0 Ah, 18 Wh, 60 A cont."
    h = CELL["h"]
    # display pedestal + plinth (display only, not part of the cell)
    ped = 348.0
    s_pl = sub("SUB_Cell_Plinth", asm, (0, 0, 0))
    bm = bmesh.new()
    bm_lathe(bm, [(0, 0), (60.0, 0), (60.0, 6.0), (46.0, 10.0), (44.0, ped - 10.0), (52.0, ped - 4.0),
                  (52.0, ped), (0, ped)], 128, mats=[0, 0, 0, 0, 0, 1, 1, 1])
    pd = obj("Cell_DisplayPedestal", bm_finish(bm, "ME_Cell_Pedestal", [M["satin_black"], M["alu"]]), s_pl,
             bevel_mm=1.0)
    pd["display_only"] = True
    bm = bmesh.new()
    bm_lathe(bm, [(0, ped), (34.0, ped), (34.0, ped + 10.0), (32.0, ped + 12.0), (0, ped + 12.0)], 96)
    pl = obj("Cell_DisplayPlinth", bm_finish(bm, "ME_Cell_Plinth", [M["gloss_black"]]), s_pl, bevel_mm=0.8)
    pl["display_only"] = True
    z0 = ped + 12.0
    s_can = sub("SUB_Cell_Can", asm, (0, 0, 0))
    bm = bmesh.new()
    bm_lathe(bm, [(0, z0), (10.2, z0), (10.68, z0 + 0.45), (10.68, z0 + 64.4), (10.25, z0 + 65.2), (10.25, z0 + 66.0),
                  (10.68, z0 + 66.8), (10.68, z0 + 68.9), (10.3, z0 + 69.6), (9.4, z0 + 69.8), (8.7, z0 + 69.5),
                  (8.4, z0 + 69.3), (0, z0 + 69.3)], 96)
    obj("Cell_Can_NickelPlatedSteel", bm_finish(bm, "ME_Cell_Can", [M["nickel"]]), s_can, bevel_mm=0.08)
    bm = bmesh.new()
    bm_lathe(bm, [(6.4, z0 + 69.3), (8.6, z0 + 69.3), (8.6, z0 + 69.55), (6.4, z0 + 69.55)], 96)
    obj("Cell_Gasket", bm_finish(bm, "ME_Cell_Gasket", [M["gasket"]]), s_can)
    s_wrap = sub("SUB_Cell_Wrap", asm, (34.0, 0, 0))
    bm = bmesh.new()
    outer = [(9.6, z0 + 0.05), (10.5, z0 + 0.25), (10.775, z0 + 0.9), (10.775, z0 + 67.6), (10.45, z0 + 68.7),
             (9.4, z0 + 69.05)]
    inner = [(9.4, z0 + 68.95), (10.37, z0 + 68.62), (10.695, z0 + 67.6), (10.695, z0 + 0.95), (10.42, z0 + 0.33),
             (9.6, z0 + 0.13)]
    bm_lathe(bm, outer + inner, 96)
    obj("Cell_Wrap_PVC", bm_finish(bm, "ME_Cell_Wrap", [M["wrap"]], angle=60), s_wrap)
    s_cap = sub("SUB_Cell_PositiveCap", asm, (0, 0, 22.0))
    bm = bmesh.new()
    bm_lathe(bm, [(0, z0 + 69.25), (6.3, z0 + 69.25), (6.3, z0 + 69.5), (5.2, z0 + 69.6), (4.75, h + z0 - 0.15),
                  (4.6, h + z0), (0, h + z0)], 96)
    obj("Cell_PositiveCap", bm_finish(bm, "ME_Cell_Cap", [M["nickel"]]), s_cap)
    bm = bmesh.new()  # 4 vent slots on the cap shoulder (dark recesses)
    for k in range(4):
        vs, _ = bm_box(bm, (0, 0, 0), (1.0, 2.4, 0.12))
        xform(bm, vs, Rz(TAU * k / 4 + math.pi / 4) @ T(5.6, 0, z0 + 69.6))
    obj("Cell_PositiveCap_Vents", bm_finish(bm, "ME_Cell_Vents", [M["gasket"]]), s_cap)
    s_ins = sub("SUB_Cell_InsulatorRing", asm, (0, 0, 34.0))
    bm = bmesh.new()
    bm_lathe(bm, [(6.6, z0 + 69.8), (10.2, z0 + 69.8), (10.2, z0 + 70.05), (6.6, z0 + 70.05)], 96)
    obj("Cell_InsulatorRing", bm_finish(bm, "ME_Cell_Insulator", [M["insulator"]]), s_ins)
    s_tab = sub("SUB_Cell_NickelTab", asm, (0, 0, 48.0))
    bm = bmesh.new()
    bm_box(bm, (9.0, 0, h + z0 + 0.1), (30.0, 7.0, 0.2))
    bm_box(bm, (24.0, 0, h + z0 - 4.0), (0.2, 7.0, 8.4))
    for x, y in ((-1.6, -1.6), (-1.6, 1.6), (1.6, -1.6), (1.6, 1.6)):
        vs, _ = bm_cyl(bm, 0.45, h + z0 + 0.2, h + z0 + 0.26, 12, mi=1)
        xform(bm, vs, T(x, y, 0))
    obj("Cell_NickelTab", bm_finish(bm, "ME_Cell_Tab", [M["nickel"], M["gasket"]]), s_tab, bevel_mm=0.05)
    return asm


def module_cells():
    L = MOD
    out = []
    for j in range(L["rows"]):
        for i in range(L["perRow"]):
            u = L["u0"] + L["pitch"] * i + (L["pitch"] / 2 if j % 2 else 0)
            x = L["length"] / 2 - u
            y = L["v0"] + L["rowPitch"] * j - L["width"] / 2
            out.append((i, j, x, y, (j + 1) % 2 == 0))  # group j+1 even -> + up
    return out


def row_y(j):
    return MOD["v0"] + MOD["rowPitch"] * j - MOD["width"] / 2


def bool_cut(target_me_obj, cutter_me, name):
    """Apply an EXACT boolean difference (target object, cutter mesh) and return a new baked mesh."""
    cut = bpy.data.objects.new("_cutter", cutter_me)
    PT_COLLECTION.objects.link(cut)
    md = target_me_obj.modifiers.new("Bool", "BOOLEAN")
    md.operation = "DIFFERENCE"
    md.solver = "EXACT"
    md.object = cut
    dg = bpy.context.evaluated_depsgraph_get()
    ev = target_me_obj.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev)
    me.name = name
    target_me_obj.modifiers.remove(md)
    bpy.data.objects.remove(cut)
    bpy.data.meshes.remove(cutter_me)
    return me


def build_module_meshes(M):
    """All module meshes, in module-local mm (x = length 760, y = width 212, z up from the base)."""
    L = MOD
    me = {}
    cells = module_cells()
    zc = L["bottomBar"]  # cells 8 ... 78.15
    # ---- cell block (310 cells, one mesh)
    prof, pm = cell_profile_lite()
    bm = bmesh.new()
    tmpl = bmesh.new()
    bm_lathe(tmpl, prof, 28, mats=pm)
    tmp_me = bpy.data.meshes.new("_cell_tmp")
    tmpl.to_mesh(tmp_me)
    tmpl.free()
    for (i, j, x, y, up) in cells:
        n0 = len(bm.verts)
        bm.from_mesh(tmp_me)
        bm.verts.ensure_lookup_table()
        vs = bm.verts[n0:]
        Mx = T(x, y, zc) if up else T(x, y, zc + CELL["h"]) @ Rx(math.pi)
        xform(bm, vs, Mx @ Rz((i * 0.37 + j) % TAU))
    bpy.data.meshes.remove(tmp_me)
    me["cells"] = bm_finish(bm, "ME_Module_Cells_310", [M["wrap"], M["nickel"], M["nickel"], M["gasket"]], angle=55)
    # ---- cutters for the holder and the busbars
    def cutter(r, z0, z1, name):
        b = bmesh.new()
        for (i, j, x, y, up) in cells:
            vs, _ = bm_cyl(b, r, z0, z1, 24)
            xform(b, vs, T(x, y, 0))
        return bm_finish(b, name, smooth=False)
    inner_w = L["width"] - 2 * L["sidePlate"] - 0.6
    inner_l = L["length"] - 2 * L["endPlate"] - 0.6
    # ---- lower holder (cells pass through it; solid plate, the cells intersect it)
    bm = bmesh.new(); bm_box(bm, (0, 0, (L["bottomBar"] + L["lowerTop"]) / 2), (inner_l, inner_w, L["lowerTop"] - L["bottomBar"]))
    me["holder_lower"] = bm_finish(bm, "ME_Module_HolderLower", [M["polymer"]])
    # ---- upper holder with 310 holes (r 9.5 < cell r 10.78: the holder lip sits on the cell shoulder)
    bm = bmesh.new(); bm_box(bm, (0, 0, (L["upperBottom"] + L["upperTop"]) / 2), (inner_l, inner_w, L["upperTop"] - L["upperBottom"]))
    tmp = bpy.data.objects.new("_holder", bm_finish(bm, "ME_tmp_holder", [M["polymer"]], smooth=False))
    PT_COLLECTION.objects.link(tmp)
    me["holder_upper"] = bool_cut(tmp, cutter(9.5, L["upperBottom"] - 1, L["upperTop"] + 1, "ME_cut_holder"),
                                  "ME_Module_HolderUpper")
    bpy.data.objects.remove(tmp)
    me["holder_upper"].shade_smooth(); me["holder_upper"].set_sharp_from_angle(angle=math.radians(35))
    # ---- top busbars (6, nodes 0,2,..,10) with holes r 7.2, bottom busbars (5) plain
    mids = [(row_y(j) + row_y(j + 1)) / 2 for j in range(L["rows"] - 1)]
    edge = L["width"] / 2 - L["sidePlate"] - 1.0
    top_groups = [[0], [1, 2], [3, 4], [5, 6], [7, 8], [9]]
    bars = []
    for gi, rows in enumerate(top_groups):
        y0 = -edge if rows[0] == 0 else mids[rows[0] - 1] + 0.7
        y1 = edge if rows[-1] == L["rows"] - 1 else mids[rows[-1]] - 0.7
        bars.append((gi * 2, y0, y1))
    me["busbars_top"] = []
    for node, y0, y1 in bars:
        bm = bmesh.new(); bm_box(bm, (0, (y0 + y1) / 2, (L["upperTop"] + L["topBar"]) / 2), (inner_l - 6.0, y1 - y0, L["topBar"] - L["upperTop"]))
        if node in (0, 10):  # terminal tab towards the -x end, bent up
            yt = (y0 + y1) / 2
            bm_box(bm, (-inner_l / 2 - 1.0, yt, L["topBar"] - 0.8), (12.0, 16.0, 1.6))
        tmp = bpy.data.objects.new("_bar", bm_finish(bm, "ME_tmp_bar", [M["nickel"]], smooth=False))
        PT_COLLECTION.objects.link(tmp)
        mb = bool_cut(tmp, cutter(7.2, L["upperTop"] - 1, L["topBar"] + 1, "ME_cut_bar"), f"ME_Module_BusbarTop_N{node:02d}")
        bpy.data.objects.remove(tmp)
        mb.shade_smooth(); mb.set_sharp_from_angle(angle=math.radians(35))
        me["busbars_top"].append((node, mb))
    me["busbars_bottom"] = []
    for k in range(5):
        rows = [2 * k, 2 * k + 1]
        y0 = -edge if rows[0] == 0 else mids[rows[0] - 1] + 0.7
        y1 = edge if rows[1] == L["rows"] - 1 else mids[rows[1]] - 0.7
        bm = bmesh.new(); bm_box(bm, (0, (y0 + y1) / 2, (L["spreader"] + L["bottomBar"]) / 2), (inner_l - 6.0, y1 - y0, L["bottomBar"] - L["spreader"]))
        me["busbars_bottom"].append((2 * k + 1, bm_finish(bm, f"ME_Module_BusbarBottom_N{2 * k + 1:02d}", [M["copper_bar"]])))
    # ---- wire bonds: 3 x Al Ø0.5 per cell, from the cell top to its busbar (towards the bar's other row)
    bm = bmesh.new()
    n_seg, n_side, rad = 10, 6, 0.25
    for (i, j, x, y, up) in cells:
        grp = next(g for g in top_groups if j in g)
        if len(grp) == 2:
            dirn = 1.0 if j == grp[0] else -1.0
        else:
            dirn = -1.0 if j == 0 else 1.0
        ztop = zc + CELL["h"] + 0.05
        for dx in (-1.3, 0.0, 1.3):
            pts = []
            for s in range(n_seg + 1):
                t = s / n_seg
                yy = 1.2 + (9.2 - 1.2) * t
                zz = ztop + (L["topBar"] + 0.05 - ztop) * t + 3.2 * math.sin(math.pi * t)
                pts.append(Vector((x + dx, y + dirn * yy, zz)))
            rings = []
            for s, p in enumerate(pts):
                tan = (pts[min(s + 1, n_seg)] - pts[max(s - 1, 0)]).normalized()
                nrm = tan.cross(Vector((1, 0, 0))).normalized()
                bin_ = tan.cross(nrm)
                rings.append([bm.verts.new(p + rad * (math.cos(TAU * q / n_side) * nrm + math.sin(TAU * q / n_side) * bin_))
                              for q in range(n_side)])
            for s in range(n_seg):
                for q in range(n_side):
                    q2 = (q + 1) % n_side
                    bm.faces.new((rings[s][q], rings[s][q2], rings[s + 1][q2], rings[s + 1][q]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me["bonds"] = bm_finish(bm, "ME_Module_WireBonds_930", [M["bond"]], angle=80)
    # ---- floor, oil spreader, side plates, end plates
    bm = bmesh.new(); bm_box(bm, (0, 0, L["floor"] / 2), (L["length"], L["width"], L["floor"]))
    me["floor"] = bm_finish(bm, "ME_Module_Floor", [M["alu"]])
    bm = bmesh.new(); bm_box(bm, (0, 0, (L["floor"] + L["spreader"]) / 2), (inner_l, inner_w, L["spreader"] - L["floor"]))
    me["spreader"] = bm_finish(bm, "ME_Module_OilSpreader", [M["polymer"]])
    bm = bmesh.new(); bm_box(bm, (0, 0, L["height"] / 2), (L["length"] - 2 * L["endPlate"], L["sidePlate"], L["height"]))
    me["side"] = bm_finish(bm, "ME_Module_SidePlate", [M["alu_dark"]])
    bm = bmesh.new()
    bm_box(bm, (0, 0, L["height"] / 2), (L["endPlate"], L["width"], L["height"]))
    for y in (-60.0, 60.0):  # stiffening ribs on the outside
        bm_box(bm, (L["endPlate"] / 2 + 2.0, y, L["height"] / 2), (4.0, 10.0, L["height"] - 8.0))
    me["end"] = bm_finish(bm, "ME_Module_EndPlate", [M["alu_dark"]])
    # ---- oil ports (+x end): inlet low, outlet high (model.mjs OIL)
    bm = bmesh.new()
    bm_lathe(bm, [(0, 0), (10.0, 0), (10.0, 6.0), (0, 6.0)], 40, mats=[0] * 4)
    bm_prism(bm, circle(8.0, 6, math.pi / 6), 6.0, 12.0, mi=0)
    bm_lathe(bm, [(0, 12.0), (5.0, 12.0), (5.0, 20.0), (5.8, 21.2), (4.6, 22.4), (0, 22.4)], 32, mats=[0] * 6)
    xform(bm, bm.verts[:], Ry(math.pi / 2))
    me["oilport"] = bm_finish(bm, "ME_Module_OilPort", [M["alu"]])
    # ---- BMS board on the -x end plate (vertical, y-z plane)
    bm = bmesh.new()
    bm_prism(bm, rrect(176.0, 60.0, 4.0), 0.0, 1.6)
    pcb_components(bm, 176.0, 60.0, 1.6, 70, seed=79, keepout=lambda x, y: abs(x) < 12 and abs(y) < 12)
    bm_box(bm, (0, 0, 2.2), (12.0, 12.0, 1.2), mi=1)                 # BQ79616-Q1 (TQFP-64)
    for k in range(16):                                              # its gull-wing leads
        for side in (-1, 1):
            bm_box(bm, (-6.6 + k * 0.88, side * 6.8, 1.75), (0.25, 1.4, 0.25), mi=2)
            bm_box(bm, (side * 6.8, -6.6 + k * 0.88, 1.75), (1.4, 0.25, 0.25), mi=2)
    bm_box(bm, (-70.0, 0, 6.0), (16.0, 34.0, 9.0), mi=6)              # daisy-chain / sense connectors
    bm_box(bm, (70.0, 0, 6.0), (16.0, 34.0, 9.0), mi=6)
    # board normal +z -> -x, long side x -> +y, short side y -> -z
    xform(bm, bm.verts[:], Matrix(((0, 0, -1, 0), (1, 0, 0, 0), (0, -1, 0, 0), (0, 0, 0, 1))))
    me["bms"] = bm_finish(bm, "ME_Module_BMS_Board", [M["pcb"], M["chip"], M["gold"], M["ceramic"], M["alu"],
                                                       M["ferrite"], M["white_plastic"]])
    # ---- terminals (-, +): orange shrouds over the bent busbar tabs
    bm = bmesh.new(); bm_box(bm, (0, 0, 0), (18.0, 26.0, 14.0))
    vs, _ = bm_cyl(bm, 4.0, 7.0, 10.5, 24, mi=1)
    me["terminal"] = bm_finish(bm, "ME_Module_TerminalShroud", [M["hv_orange"], M["steel"]])
    return me, bars


def place_module(M, parent, me, bars, prefix, explode=True):
    """Instantiate the module objects (sharing meshes) under `parent`. Returns nothing."""
    L = MOD
    def s_(name, off):
        return sub(f"SUB_{prefix}_{name}", parent, off if explode else (0, 0, 0))
    s_blk = s_("CellBlock", (0, 0, 70))
    obj(f"{prefix}_Cells_10s31p", me["cells"], s_blk)
    obj(f"{prefix}_HolderLower", me["holder_lower"], s_blk, bevel_mm=0.6)
    obj(f"{prefix}_HolderUpper", me["holder_upper"], s_blk, bevel_mm=0.4)
    s_bb = s_("BusbarsBottom", (0, 0, 35))
    for node, mb in me["busbars_bottom"]:
        obj(f"{prefix}_BusbarBottom_N{node:02d}", mb, s_bb, bevel_mm=0.3)
    s_bt = s_("BusbarsTop", (0, 0, 190))
    for node, mb in me["busbars_top"]:
        obj(f"{prefix}_BusbarTop_N{node:02d}", mb, s_bt, bevel_mm=0.3)
    obj(f"{prefix}_WireBonds_3xAl05", me["bonds"], s_bt)
    s_fl = s_("Floor", (0, 0, 0))
    obj(f"{prefix}_Floor", me["floor"], s_fl, bevel_mm=0.5)
    obj(f"{prefix}_OilSpreader", me["spreader"], s_fl, bevel_mm=0.4)
    for sy in (-1, 1):
        ss = s_(f"SidePlate_{'L' if sy > 0 else 'R'}", (0, sy * 150, 0))
        obj(f"{prefix}_SidePlate_{'L' if sy > 0 else 'R'}", me["side"], ss,
            loc_mm=(0, sy * (L["width"] / 2 - L["sidePlate"] / 2), 0), bevel_mm=0.6)
    for sx in (-1, 1):
        nm = "EndPlate_Pos" if sx > 0 else "EndPlate_Neg"
        se = s_(nm, (sx * 170, 0, 0))
        obj(f"{prefix}_{nm}", me["end"], se, loc_mm=(sx * (L["length"] / 2 - L["endPlate"] / 2), 0, 0),
            rot=Quaternion((0, 0, 1), 0 if sx > 0 else math.pi), bevel_mm=0.8)
        for k, (y, zz) in enumerate(((-80.0, 14.0), (80.0, 14.0), (-80.0, 68.0), (80.0, 68.0))):
            obj(f"{prefix}_{nm}_Bolt_{k + 1}", BOLT_M8, se, loc_mm=(sx * L["length"] / 2, y, zz),
                rot=q_from_z((sx, 0, 0)))
        if sx > 0:
            for nmp, (y, zz) in (("In", (-42.0, 16.0)), ("Out", (42.0, 40.0))):
                obj(f"{prefix}_OilPort_{nmp}", me["oilport"], se, loc_mm=(L["length"] / 2, y, zz), bevel_mm=0.3)
    s_bms = s_("BMS", (-260, 0, 0))
    obj(f"{prefix}_BMS_Board_BQ79616", me["bms"], s_bms, loc_mm=(-L["length"] / 2 - 6.0, 0, 41.0), bevel_mm=0.2)
    for k, (y, zz) in enumerate(((-80.0, 18.0), (80.0, 18.0), (-80.0, 64.0), (80.0, 64.0))):
        obj(f"{prefix}_BMS_Standoff_{k + 1}", SCREW_M4, s_bms, loc_mm=(-L["length"] / 2 - 5.0, y, zz),
            rot=q_from_z((-1, 0, 0)))
    s_t = s_("Terminals", (0, 0, 240))
    for node, y0, y1 in bars:
        if node in (0, 10):
            t = obj(f"{prefix}_Terminal_{'Neg' if node == 0 else 'Pos'}", me["terminal"], s_t,
                    loc_mm=(-L["length"] / 2 + 22.0, (y0 + y1) / 2, L["topBar"] + 7.0), bevel_mm=1.5)


def build_module(M, root, me, bars):
    asm = empty("ASM_BatteryModule", root, loc_m=PLACE["module"], rot=Quaternion((0, 0, 1), math.radians(-40)), size=0.15)
    asm["assembly"] = "battery module 10s31p, 760 x 212 x 82 mm, 36 V nom / 42 V max, 155 Ah, 5.58 kWh, direct oil cooling"
    place_module(M, asm, me, bars, "Module", explode=True)
    return asm


def build_module_proto(M, me, bars):
    """Lite proto collection for the 19 pack instances (shares every mesh with the hero module)."""
    global PT_COLLECTION
    keep = PT_COLLECTION
    col = bpy.data.collections.new("PROTO_BatteryModule")
    bpy.context.scene.collection.children.link(col)
    PT_COLLECTION = col
    root = empty("PROTO_Module_Root", None, size=0.1)
    place_module(M, root, me, bars, "Proto", explode=False)
    PT_COLLECTION = keep
    bpy.context.view_layer.layer_collection.children["PROTO_BatteryModule"].exclude = True
    return col


def build_pack(M, root, proto):
    P = PACK
    asm = empty("ASM_BatteryPack", root, loc_m=PLACE["pack"], rot=Quaternion((0, 0, 1), math.radians(15)), size=0.4)
    asm["assembly"] = "floor pack 190s31p, 19 modules, 5890 cells, 684 V nom (475-798 V), 155 Ah, 106 kWh"
    L, W = P["L"], P["W"]
    fl, wall, sill = P["floor"], P["wall"], P["sill"]
    ztop = fl + P["sillH"]  # 108
    # -------------------------------------------------------------- tray (floor + sills + end walls)
    s_tray = sub("SUB_Pack_Tray", asm, (0, 0, 0))
    bm = bmesh.new()
    bm_prism(bm, rrect(L, W, 40.0, 8), 0.0, fl)
    bm_ring_prism(bm, rrect(L, W, 40.0, 8), rrect(L - 2 * wall, W - 2 * sill, 8.0, 8), fl, ztop)
    # side mounting flanges (bolted to the body sills)
    for sy in (-1, 1):
        bm_box(bm, (0, sy * (W / 2 + 22.0), 66.0), (L - 160.0, 44.0, 8.0))
    obj("Pack_Tray", bm_finish(bm, "ME_Pack_Tray", [M["alu_dark"]]), s_tray, bevel_mm=2.0)
    k = 0
    for sy in (-1, 1):
        for i in range(14):
            k += 1
            x = -L / 2 + 120.0 + i * (L - 240.0) / 13
            obj(f"Pack_Flange_Bolt_{k:02d}", BOLT_M8, s_tray, loc_mm=(x, sy * (W / 2 + 26.0), 70.0))
    # cross members between the 10 rows
    x_back = -L / 2 + wall + P["lane"]
    row_x = [x_back + r * (P["slot"] + P["cross"]) + P["slot"] / 2 for r in range(P["rows"])]
    bm = bmesh.new()
    for r in range(P["rows"] - 1):
        bm_box(bm, (row_x[r] + P["slot"] / 2 + P["cross"] / 2, 0, fl + 44.0), (P["cross"], W - 2 * sill, 88.0))
    obj("Pack_CrossMembers", bm_finish(bm, "ME_Pack_Cross", [M["alu"]]), s_tray, bevel_mm=1.0)
    # -------------------------------------------------------------- cooling plates (under the modules)
    s_cool = sub("SUB_Pack_CoolingPlate", asm, (0, 0, 0))
    bm = bmesh.new()
    y_in = P["channel"] / 2 + P["endGap"]
    y_out = y_in + MOD["length"]
    for sy in (-1, 1):
        bm_box(bm, (0, sy * (y_in + y_out) / 2, fl + 4.0), (L - 2 * wall - 10, y_out - y_in, 8.0))
    obj("Pack_CoolingPlate", bm_finish(bm, "ME_Pack_CoolingPlate", [M["alu_blast"]]), s_cool, bevel_mm=0.8)
    # oil headers in the central channel (supply low, return high) + 2 stubs per module
    s_hdr = sub("SUB_Pack_OilHeaders", asm, (0, 0, 150))
    bm = bmesh.new()
    bm_box(bm, (0, 0, 20.0 + 8.0 + 8.0), (L - 2 * wall - 20, 16.0, 16.0))
    bm_box(bm, (0, 0, 20.0 + 30.0 + 8.0), (L - 2 * wall - 20, 16.0, 16.0))
    for r in range(P["rows"]):
        for sy in (-1, 1):
            if r == P["rows"] - 1 and sy < 0:
                continue  # BDU slot
            for dx, zz in ((-42.0, 20.0 + 16.0), (42.0, 20.0 + 40.0)):
                vs, _ = bm_cyl(bm, 4.5, 0.0, y_in - 8.0 + 2.0, 20)
                xform(bm, vs, T(row_x[r] + sy * dx, sy * 8.0, zz) @ Rx(-sy * math.pi / 2))
    obj("Pack_OilHeaders", bm_finish(bm, "ME_Pack_Headers", [M["alu"]]), s_hdr, bevel_mm=0.8)
    # -------------------------------------------------------------- 19 module instances (collection instances)
    s_mods = sub("SUB_Pack_Modules", asm, (0, 0, 300))
    n = 0
    for r in range(P["rows"]):
        for sy in (1, -1):
            if r == P["rows"] - 1 and sy < 0:
                continue
            n += 1
            e = bpy.data.objects.new(f"Pack_Module_{n:02d}", None)
            e.instance_type = "COLLECTION"
            e.instance_collection = proto
            e.parent = s_mods
            yc = sy * (y_in + MOD["length"] / 2)
            e.location = Vector((row_x[r], yc, fl + 8.0)) * S
            e.rotation_euler = (0, 0, -sy * math.pi / 2)  # module +x (oil ports) faces the channel
            link(e)
            set_props(e, (0, 0, 0), follows=s_mods.name)
            e["module_index"] = n
    # -------------------------------------------------------------- BDU / junction box (front right slot)
    s_bdu = sub("SUB_Pack_BDU", asm, (0, 0, 300))
    s_bdu_l = sub("SUB_Pack_BDU_Lid", asm, (0, 0, 470))
    bx, by = row_x[-1], -(y_in + MOD["length"] / 2)
    bm = bmesh.new()
    bm_prism(bm, rrect(200.0, 560.0, 10.0), fl + 8.0, fl + 12.0)
    bm_ring_prism(bm, rrect(200.0, 560.0, 10.0), rrect(190.0, 550.0, 6.0), fl + 12.0, fl + 90.0)
    obj("Pack_BDU_Housing", bm_finish(bm, "ME_Pack_BDU_Housing", [M["satin_black"]]), s_bdu, loc_mm=(bx, by, 0),
        bevel_mm=1.0)
    bm = bmesh.new()
    for yy in (-150.0, -50.0):  # 2 main contactors
        vs, _ = bm_cyl(bm, 30.0, fl + 12.0, fl + 72.0, 48, mi=0)
        xform(bm, vs, T(-20.0, yy, 0))
        for dx in (-12.0, 12.0):
            vs, _ = bm_cyl(bm, 6.0, fl + 72.0, fl + 82.0, 24, mi=1)
            xform(bm, vs, T(-20.0 + dx, yy, 0))
    vs, _ = bm_cyl(bm, 14.0, 0, 90.0, 40, mi=2); xform(bm, vs, T(40.0, 60.0, fl + 40.0) @ Rx(math.pi / 2))  # fuse
    vs, _ = bm_cyl(bm, 11.0, 0, 50.0, 32, mi=3); xform(bm, vs, T(40.0, 160.0, fl + 40.0) @ Rx(math.pi / 2))  # pyro
    bm_box(bm, (-40.0, 140.0, fl + 30.0), (40.0, 90.0, 30.0), mi=4)                                       # shunt
    bm_box(bm, (40.0, -200.0, fl + 30.0), (50.0, 60.0, 30.0), mi=2)                                       # precharge R
    bm_box(bm, (0, -100.0, fl + 76.0), (24.0, 360.0, 4.0), mi=1)                                          # busbar
    obj("Pack_BDU_Internals", bm_finish(bm, "ME_Pack_BDU_Int", [M["satin_black"], M["copper_bar"], M["ceramic"],
                                                                M["red"], M["tin"]]), s_bdu, loc_mm=(bx, by, 0),
        bevel_mm=0.8)
    bm = bmesh.new()
    bm_prism(bm, rrect(200.0, 560.0, 10.0), fl + 90.0, fl + 95.0)
    obj("Pack_BDU_Lid", bm_finish(bm, "ME_Pack_BDU_Lid", [M["alu_dark"]]), s_bdu_l, loc_mm=(bx, by, 0), bevel_mm=1.0)
    bm = bmesh.new()  # HV connectors through the front wall (orange) + LV connector
    for yy, w_ in ((-240.0, 70.0), (-140.0, 70.0)):
        vs, _ = bm_prism(bm, rrect(w_, 40.0, 10.0), 0.0, 46.0)
        xform(bm, vs, T(L / 2 - 6.0, by + yy + 0, 62.0) @ Ry(math.pi / 2))
    obj("Pack_HV_Connectors", bm_finish(bm, "ME_Pack_HVConn", [M["hv_orange"]]), s_bdu, bevel_mm=2.5)
    bm = bmesh.new()
    vs, _ = bm_prism(bm, rrect(56.0, 26.0, 5.0), 0.0, 34.0)
    xform(bm, vs, T(L / 2 - 6.0, by + 20.0, 62.0) @ Ry(math.pi / 2))
    obj("Pack_LV_Connector", bm_finish(bm, "ME_Pack_LVConn", [M["satin_black"]]), s_bdu, bevel_mm=1.5)
    # -------------------------------------------------------------- HV bus (orange) along the back lane and the channel
    s_hv = sub("SUB_Pack_HVBus", asm, (0, 0, 220))
    bm = bmesh.new()
    xl = -L / 2 + wall + P["lane"] / 2
    bm_box(bm, (xl, 0, fl + 70.0), (22.0, W - 2 * sill - 40.0, 8.0))
    bm_box(bm, (0, 0, fl + 92.0), (L - 2 * wall - 60.0, 26.0, 8.0))
    obj("Pack_HVBus", bm_finish(bm, "ME_Pack_HVBus", [M["hv_orange"]]), s_hv, bevel_mm=1.5)
    # -------------------------------------------------------------- lid (carbon composite) + perimeter bolts
    s_lid = sub("SUB_Pack_Lid", asm, (0, 0, 680))
    bm = bmesh.new()
    bm_prism(bm, rrect(L, W, 40.0, 8), ztop, ztop + 6.0, mi=1)                            # perimeter flange
    bm_prism(bm, rrect(L - 70.0, W - 130.0, 60.0, 8), ztop + 6.0, ztop + P["lidH"], mi=0)  # raised carbon skin
    for k in range(6):                                                                     # transverse beads
        x = -L / 2 + 260.0 + k * (L - 520.0) / 5
        bm_box(bm, (x, 0, ztop + P["lidH"] + 1.5), (34.0, W - 320.0, 3.0), mi=0)
    obj("Pack_Lid", bm_finish(bm, "ME_Pack_Lid", [M["carbon"], M["alu_dark"]]), s_lid, bevel_mm=3.0, bevel_seg=4)
    k = 0
    for i in range(16):
        x = -L / 2 + 20.0 + i * (L - 40.0) / 15
        for sy in (-1, 1):
            k += 1
            obj(f"Pack_Lid_Bolt_{k:02d}", BOLT_M6, s_lid, loc_mm=(x, sy * (W / 2 - 18.0), ztop + 6.0))
    for i in range(1, 9):
        y = -W / 2 + 18.0 + i * (W - 36.0) / 9
        for sx in (-1, 1):
            k += 1
            obj(f"Pack_Lid_Bolt_{k:02d}", BOLT_M6, s_lid, loc_mm=(sx * (L / 2 - 18.0), y, ztop + 6.0))
    return asm


# =============================================================================================== display stands
def build_stands(M, root):
    asm = empty("ASM_DisplayStands", root, size=0.1)
    asm["display_only"] = True
    bm = bmesh.new()
    # cradle: a block with a circular saddle cut, made as a lathe-free prism (profile in x-z, extruded along y)
    r = 170.5  # saddle radius: sits on the fin tips (r 170)
    zc = YM["axisZ"]
    a0 = math.acos(68.0 / r)
    prof = [(-80.0, 0.0), (80.0, 0.0), (80.0, zc - r * math.sin(a0) + 6.0)]
    for k in range(25):
        a = -a0 - (math.pi - 2 * a0) * k / 24.0
        prof.append((r * math.cos(a), zc + r * math.sin(a)))
    prof.append((-80.0, zc - r * math.sin(a0) + 6.0))
    vs, _ = bm_prism(bm, prof, -24.0, 24.0)
    xform(bm, vs, Rx(math.pi / 2))
    me = bm_finish(bm, "ME_Stand_Cradle", [M["satin_black"]], angle=40)
    for nm, x in (("Rear", -38.0), ("Front", 10.0)):
        o = obj(f"Stand_MotorCradle_{nm}", me, asm, loc_mm=(x, 0, 0), rot=Quaternion((0, 0, 1), math.pi / 2),
                bevel_mm=2.0, bevel_seg=4)
        o["display_only"] = True
        o["hide_when_exploded"] = True
    return asm


# =============================================================================================== studio
def build_studio(sc):
    col = bpy.data.collections.new("Studio")
    sc.collection.children.link(col)
    # infinite floor: a large disc, glossy near-black, slight roughness break-up
    bm = bmesh.new()
    bm_lathe(bm, [(0, -0.2), (1.0, -0.2), (1.0, 0.0), (0, 0.0)], 128)
    bmesh.ops.scale(bm, vec=(40.0, 40.0, 1.0), verts=bm.verts)  # mm-space radius 40 m after S
    me = bm_finish(bm, "ME_Studio_Floor", smooth=False)
    me.transform(Matrix.Diagonal((1000.0, 1000.0, 1.0, 1.0)))
    fl = bpy.data.objects.new("Studio_InfiniteFloor", me)
    col.objects.link(fl)
    m = mat("M_StudioFloor", (0.006, 0.006, 0.007), 0.0, 0.30, spec=0.05)
    add_noise_bump(m, scale=3.0, strength=0.0, rough_var=0.06)
    # fade the floor colour into the black far away so the horizon disappears
    nt = m.node_tree; p = _p(m)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    gd = nt.nodes.new("ShaderNodeTexGradient"); gd.gradient_type = "SPHERICAL"
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1 / 9.0, 1 / 9.0, 1 / 9.0)
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], gd.inputs["Vector"])
    mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"
    mx.inputs[6].default_value = (0.0015, 0.0015, 0.0018, 1)
    mx.inputs[7].default_value = (0.012, 0.012, 0.013, 1)
    nt.links.new(gd.outputs["Fac"], mx.inputs["Factor"])
    nt.links.new(mx.outputs[2], p.inputs["Base Color"])
    me.materials.append(m)
    # world: near black with a very faint cool top
    w = bpy.data.worlds.new("W_Studio")
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.0025, 0.0028, 0.0035, 1)
    bg.inputs["Strength"].default_value = 1.0
    return col


LIGHT_SCALE = 0.12  # the rig energies below were authored for a 1 m subject; the parts are small


def area_light(col, name, loc, target, size, size_y=None, energy=100.0, color=(1, 1, 1), spread=180.0):
    energy *= LIGHT_SCALE
    ld = bpy.data.lights.new(name, "AREA")
    ld.shape = "RECTANGLE" if size_y else "SQUARE"
    ld.size = size
    if size_y:
        ld.size_y = size_y
    ld.energy = energy
    ld.color = color
    ld.spread = math.radians(spread)
    o = bpy.data.objects.new(name, ld)
    o.location = Vector(loc)
    d = Vector(target) - Vector(loc)
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = d.to_track_quat("-Z", "Y")
    col.objects.link(o)
    return o


def look_cam(col, name, loc, target, lens, fstop, focus_obj=None):
    cd = bpy.data.cameras.new(name)
    cd.lens = lens
    cd.sensor_width = 36.0
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = fstop
    cd.dof.aperture_blades = 7
    cd.dof.aperture_rotation = math.radians(10)
    o = bpy.data.objects.new(name, cd)
    o.location = Vector(loc)
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y")
    col.objects.link(o)
    f = bpy.data.objects.new(name + "_Focus", None)
    f.location = Vector(focus_obj if focus_obj else target)
    col.objects.link(f)
    cd.dof.focus_object = f
    return o


def build_lights_and_cameras(sc):
    col = bpy.data.collections.new("Studio_Rigs")
    sc.collection.children.link(col)
    rigs = {}
    # ---- motor rig (subject around world (0.1, 0, 0.2))
    tgt = (0.12, 0.0, 0.2)
    rigs["motor"] = [
        area_light(col, "L_Motor_Key", (-0.7, -1.2, 2.2), tgt, 1.8, 1.4, 900.0, (1.0, 0.97, 0.93), 75),
        area_light(col, "L_Motor_StripTop", (0.2, -0.25, 1.6), tgt, 3.0, 0.12, 380.0, (0.95, 0.97, 1.0), 60),
        area_light(col, "L_Motor_StripSide", (0.2, -1.6, 0.35), (0.2, 0.0, 0.25), 3.0, 0.10, 260.0, (0.95, 0.97, 1.0), 70),
        area_light(col, "L_Motor_RimL", (-1.3, 1.3, 1.5), tgt, 0.5, 1.6, 650.0, (0.80, 0.88, 1.0), 70),
        area_light(col, "L_Motor_RimR", (1.6, 1.2, 1.3), tgt, 0.5, 1.6, 600.0, (1.0, 0.9, 0.8), 70),
        area_light(col, "L_Motor_Fill", (1.6, -1.6, 0.4), tgt, 1.0, 1.0, 90.0, (1.0, 1.0, 1.0), 180),
    ]
    # ---- battery rig
    btgt = (0.15, 2.5, 0.1)
    rigs["battery"] = [
        area_light(col, "L_Bat_Key", (-1.0, 1.2, 2.8), btgt, 2.4, 1.6, 1400.0, (1.0, 0.97, 0.93), 75),
        area_light(col, "L_Bat_StripA", (0.6, 2.2, 2.2), btgt, 3.6, 0.14, 520.0, (0.95, 0.97, 1.0), 70),
        area_light(col, "L_Bat_StripLow", (1.8, 1.0, 0.35), (0.2, 2.6, 0.1), 3.0, 0.12, 300.0, (0.95, 0.97, 1.0), 70),
        area_light(col, "L_Bat_RimL", (-2.4, 5.2, 1.8), btgt, 0.8, 2.2, 1300.0, (0.80, 0.88, 1.0), 70),
        area_light(col, "L_Bat_RimR", (2.0, 5.2, 1.7), btgt, 0.8, 2.2, 1100.0, (1.0, 0.9, 0.8), 70),
        area_light(col, "L_Bat_Fill", (1.6, 0.4, 0.6), btgt, 1.2, 1.2, 120.0, (1.0, 1.0, 1.0), 180),
    ]
    # ---- electronics rig (inverter + DC-DC)
    etgt = (-1.05, 0.5, 0.15)
    rigs["electronics"] = [
        area_light(col, "L_El_Key", (-1.4, -0.2, 2.6), etgt, 1.8, 1.4, 900.0, (1.0, 0.97, 0.93), 75),
        area_light(col, "L_El_Strip", (-0.8, -0.6, 1.8), etgt, 3.0, 0.12, 350.0, (0.95, 0.97, 1.0), 60),
        area_light(col, "L_El_RimL", (-2.3, 1.6, 2.4), etgt, 0.6, 1.6, 520.0, (0.80, 0.88, 1.0), 60),
        area_light(col, "L_El_RimR", (0.2, 1.8, 2.3), etgt, 0.6, 1.6, 480.0, (1.0, 0.9, 0.8), 60),
        area_light(col, "L_El_Fill", (0.2, -1.6, 0.5), etgt, 1.0, 1.0, 90.0, (1.0, 1.0, 1.0), 180),
    ]
    cams = {
        "motor": look_cam(col, "CAM_Motor_Hero", (0.78, -1.36, 0.70), (0.05, 0.0, 0.205), 60.0, 4.0, (0.05, -0.17, 0.22)),
        "motor_exploded": look_cam(col, "CAM_Motor_Exploded", (1.12, -1.86, 0.88), (0.22, 0.0, 0.19), 40.0, 8.0,
                                   (0.10, 0.0, 0.2)),
        "battery": look_cam(col, "CAM_Battery_Lineup", (1.28, 0.30, 0.66), (-0.15, 2.75, 0.04), 32.0, 14.0,
                            (0.92, 0.98, 0.38)),
        "electronics": look_cam(col, "CAM_Electronics", (-0.30, -1.20, 1.10), (-1.02, 0.52, 0.20), 40.0, 8.0,
                                (-0.75, 0.38, 0.2)),
    }
    return rigs, cams


# =============================================================================================== explode helper
EXPLODE_HELPER = '''# powertrain_explode.py  (stored in the .blend by media/blender/powertrain.py)
# Apply an explode factor f (0 = assembled, 1 = fully exploded) to an assembly hierarchy.
import bpy
from mathutils import Vector

def set_explode(asm_name, f, include_self=False):
    root = bpy.data.objects[asm_name]
    stack = [root]
    while stack:
        o = stack.pop()
        stack.extend(o.children)
        if o is root and not include_self:
            continue
        if "explode_offset" in o and "assembled_location" in o:
            o.location = Vector(o["assembled_location"]) + f * Vector(o["explode_offset"])

def key_explode(asm_name, frame_a, frame_b, include_self=False):
    """Keyframe location 0 -> 1 between two frames (smooth ease)."""
    for f, fr in ((0.0, frame_a), (1.0, frame_b)):
        set_explode(asm_name, f, include_self)
        root = bpy.data.objects[asm_name]
        stack = [root]
        while stack:
            o = stack.pop(); stack.extend(o.children)
            if "explode_offset" in o and any(abs(c) > 0 for c in o["explode_offset"]):
                o.keyframe_insert("location", frame=fr)
'''


def set_explode(asm, f, include_self=False):
    stack = [asm]
    while stack:
        o = stack.pop()
        stack.extend(o.children)
        if o is asm and not include_self:
            continue
        if "explode_offset" in o and "assembled_location" in o:
            o.location = Vector(o["assembled_location"]) + f * Vector(o["explode_offset"])


def finalize_world_offsets(root):
    bpy.context.view_layer.update()
    stack = [root]
    while stack:
        o = stack.pop()
        stack.extend(o.children)
        if "explode_offset" in o:
            pm = o.parent.matrix_world.to_3x3() if o.parent else Matrix.Identity(3)
            o["explode_offset_world"] = list(pm @ Vector(o["explode_offset"]))


# =============================================================================================== render settings / shots
def setup_render(sc, samples, res):
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.preview_samples = 8
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.03
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.max_bounces = 8
    sc.cycles.glossy_bounces = 4
    sc.cycles.diffuse_bounces = 3
    sc.cycles.transmission_bounces = 2
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.cycles.blur_glossy = 1.0
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = 0.0
    sc.render.use_persistent_data = False


def show_only(asms, keep, rigs, rig_on):
    for name, a in asms.items():
        vis = name in keep
        stack = [a]
        while stack:
            o = stack.pop(); stack.extend(o.children)
            o.hide_render = not vis
    for rname, lights in rigs.items():
        for l in lights:
            l.hide_render = rname != rig_on


SHOT_FILES = {
    "motor": "ym720_assembled.png",
    "motor_exploded": "ym720_gearbox_exploded.png",
    "battery": "battery_pack_module_cell_lineup.png",
    "electronics": "inverter_dcdc_exploded.png",
}


def render_shots(sc, args, asms, rigs, cams):
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    for shot in args["render"]:
        for a in asms.values():
            set_explode(a, 0.0)
        set_explode(asms["gearbox"], 0.0, include_self=True)
        if shot == "motor":
            show_only(asms, {"motor", "gearbox", "stands"}, rigs, "motor")
        elif shot == "motor_exploded":
            show_only(asms, {"motor", "gearbox"}, rigs, "motor")
            set_explode(asms["motor"], 1.0)
            set_explode(asms["gearbox"], 1.0, include_self=True)
        elif shot == "battery":
            show_only(asms, {"pack", "module", "cell"}, rigs, "battery")
            set_explode(asms["pack"], 0.35)  # modules / BDU float just above the tray walls
            lid = bpy.data.objects["SUB_Pack_Lid"]
            lid.location = Vector(lid["assembled_location"]) + 0.6 * Vector(lid["explode_offset"])
        elif shot == "electronics":
            show_only(asms, {"inverter", "dcdc"}, rigs, "electronics")
            set_explode(asms["inverter"], 0.75)
            set_explode(asms["dcdc"], 0.7)
        else:
            print("unknown shot", shot)
            continue
        sc.camera = cams[shot]
        sc.render.filepath = os.path.join(PREVIEW_DIR, SHOT_FILES[shot])
        print(f"[powertrain] rendering {shot} -> {sc.render.filepath}", flush=True)
        bpy.ops.render.render(write_still=True)
    for a in asms.values():
        set_explode(a, 0.0)
    set_explode(asms["gearbox"], 0.0, include_self=True)
    show_only(asms, set(asms.keys()), rigs, None)
    for lights in rigs.values():
        for l in lights:
            l.hide_render = False


# =============================================================================================== main
def main():
    global PT_COLLECTION, BOLT_M8, BOLT_M6, BOLT_SMALL, SCREW_M4
    args = parse_args()
    sc = reset_scene()
    PT_COLLECTION = bpy.data.collections.new("Powertrain")
    sc.collection.children.link(PT_COLLECTION)
    M = build_materials()
    BOLT_M8 = mesh_hex_bolt("ME_Bolt_M8", af=13.0, head_h=5.3, M=[M["steel"], M["steel"]])
    BOLT_M6 = mesh_hex_bolt("ME_Bolt_M6", af=10.0, head_h=4.0, M=[M["steel"], M["steel"]])
    BOLT_SMALL = mesh_socket_screw("ME_Screw_M6_Socket", r=5.0, h=5.5, M=[M["steel"]])
    SCREW_M4 = mesh_socket_screw("ME_Screw_M4_Socket", r=3.5, h=3.5, M=[M["steel"]])

    root = empty("PT_Root", None, size=0.5)
    root["description"] = "PMSM powertrain parts (YASA YM720 x3 in the car: 1 front + 2 rear) - explodable assets"
    asms = {}
    asms["motor"] = build_motor(M, root)
    asms["gearbox"] = build_gearbox(M, root)
    SICM = sic_module_meshes(M)
    asms["inverter"] = build_inverter(M, root, SICM)
    asms["dcdc"] = build_dcdc(M, root, SICM)
    asms["cell"] = build_cell(M, root)
    me, bars = build_module_meshes(M)
    asms["module"] = build_module(M, root, me, bars)
    proto = build_module_proto(M, me, bars)
    asms["pack"] = build_pack(M, root, proto)
    asms["stands"] = build_stands(M, root)
    finalize_world_offsets(root)

    build_studio(sc)
    rigs, cams = build_lights_and_cameras(sc)
    sc.camera = cams["motor"]
    setup_render(sc, args["samples"], args["res"])

    txt = bpy.data.texts.new("powertrain_explode.py")
    txt.write(EXPLODE_HELPER)

    if args["save"]:
        os.makedirs(BUILD_DIR, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH, compress=True)
        print(f"[powertrain] saved {BLEND_PATH}", flush=True)
    if args["render"]:
        render_shots(sc, args, asms, rigs, cams)
    n_obj = sum(1 for o in bpy.data.objects if o.name in PT_COLLECTION.all_objects)
    print(f"[powertrain] objects in Powertrain collection: {n_obj}", flush=True)


BOLT_M8 = BOLT_M6 = BOLT_SMALL = SCREW_M4 = None

if __name__ == "__main__":
    main()
