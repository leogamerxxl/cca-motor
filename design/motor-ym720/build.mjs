// Fig: YASA YM720 pe un banc de montaj, desfăcut pe subansambluri.
// node build.mjs            → motor-ym720.html și motor-ym720-light.html
// node build.mjs --audit    → în plus, auditul geometriei (kit/audit.mjs)
// node build.mjs --quick    → ordinea de adâncime doar pe stările de capăt (pentru iterații)
//
// Obiectul: motorul stă în carcasă pe banc; trecând cu mouse-ul, capacele, rotoarele și capacul
// cutiei de borne ies pe direcția lor reală de demontare (de-a lungul axei, capacul de borne în sus),
// iar statorul cu cele 18 segmente rămâne în carcasă. Asamblat, capătul canelat se rotește, iar
// cititorul arată turația, cuplul și puterea din anvelopa T = min(Tmax, Pmax/ω) a modelului.
//
// Lista de piese (grupate):
//  banc (stand): placă de bază 24 mm, 8 picioare (flanșă + picior), 3 canale T închise, rigla cu
//    diviziuni, plăcuță de identificare, 4 șuruburi de colț, 2 tălpi de reazem cu câte 4 șuruburi,
//  carcasă (static): manta turnată cu 4 nervuri, buza din spate, flanșa de montaj Ø345 cu 12 găuri,
//    2 picioare turnate, soclul cutiei de borne, 2 bosaje (pad-uri) pentru ulei, 24 de duze de ulei
//  stator (în carcasă): 18 bobine concentrate, 18 tălpi polare SMC, rășina de etanșare, butucul
//  arbore: capac de rulment cu 6 șuruburi, rulmentul din față (fața etanșării), gâtul și flanșa
//    din față cu 6 găuri filetate, flanșa din spate (ascunsă)
//  rotor față: jug de oțel, 20 de magneți, bandaj, 6 șuruburi, 6 buzunare de ușurare, 10 găuri de echilibrare
//  rotor spate: jug, 20 de magneți N/S, bandaj, rotorul rezolverului, 6 găuri, 6 buzunare
//  capac față: cupă turnată cu umăr rotunjit, 8 nervuri radiale, 16 șuruburi, bosajul simeringului,
//    capătul de ieșire canelat (24 de caneluri, teșitură, gaură de centrare, semn de rotație)
//  capac spate: placă, prag de centrare, 16 găuri, statorul rezolverului cu 12 bobine, conector de semnal
//  borne: bloc izolator cu 2 caneluri, 3 bare U/V/W, 6 piulițe pe prezoane, capac cu 4 șuruburi,
//    conector HV cu 3 pini
//  răcire: 2 racorduri hexagonale cu niplu, 2 furtunuri cu tresă și 4 manșoane, bloc distribuitor
//    cu 2 bosaje și 4 șuruburi

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../kit/iso-kit.mjs";
import * as G from "../kit/lathe.mjs";
import { tubePieces, tubeSvg } from "../kit/tube.mjs";
import * as A from "../kit/audit.mjs";
import { kitScript } from "../scripts/inline-kit.mjs";
import { YM720, MODEL, GEOM, sayings, ro, phaseOf, baseRpm, envelope } from "./model.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const QUICK = process.argv.includes("--quick");
const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const SAY = sayings();

// ---------------------------------------------------------------- world (mm)
const W = 960;
const H = 660;
const AZIMUTH = 50;
const ELEVATION = 30;
const ZC = GEOM.axisZ;
const AX = G.frameOf([0, 0, ZC], [1, 0, 0], [0, 1, 0], [0, 0, 1]); // unghiul 0 spre +y, 90° spre +z
const ax = (s, r = 0, deg = 0) => G.pointOf(AX, s, r, deg * DEG);
const radial = (deg) => [0, Math.cos(deg * DEG), Math.sin(deg * DEG)];

const S1 = GEOM.stator; // 27: fețele statorului și ale carcasei
const MAG0 = S1 + GEOM.gap; // 28
const MAG1 = MAG0 + GEOM.magnet; // 34
const YOKE1 = MAG1 + GEOM.yoke; // 42
const BED = { x: -400, y: -195, w: 750, d: 465, r: 10 };
const BED_H = 24;
const FOOT_H = 8;
const FEET_S = [-40, 8];
const BOX = { x: -46, y: -34, w: 38, d: 68, r: 2 }; // cutia de borne, în plan
const BOX_Z = [358, 376];
const LID_H = 24;
const OIL = [
  { name: "intrare", s: -21, deg: -5, reach: 223 },
  { name: "iesire", s: 4, deg: -25, reach: 245 },
];
const OIL_PAD = 11;
const MANIFOLD = { x: -42, y: 204, w: 64, d: 36, r: 3 };
const MAN_H = 40;
const PORT_Y = 222;

// Assemblies: `ride` names the spring that moves an item; `piece` the assembly it highlights with.
const RIDES = {
  lid: [0, 0, 90],
  capacF: [215, 0, 0],
  capacS: [-285, 0, 0],
  rotorF: [116, 0, 0],
  rotorS: [-168, 0, 0],
  fix: [0, 0, 0],
};
const STAGGER = ["lid", "capacF", "capacS", "rotorF", "rotorS", "fix"];
const SPRING = { stagger: 0.035, stiffness: 64, damping: 14.2, substeps: 4 };
const PIECES = {
  capacF: "Capac față și capăt canelat",
  rotorF: "Rotor față",
  stator: "Stator: 18 segmente cu bobine",
  carcasa: "Carcasă și flanșă de montaj",
  arbore: "Arbore și rulmenți",
  rotorS: "Rotor spate",
  capacS: "Capac spate și rezolver",
  borne: "Cutie de borne U/V/W",
  racire: "Răcire cu ulei",
  stand: "Banc de montaj",
};
const ORDER = ["capacF", "rotorF", "stator", "carcasa", "arbore", "rotorS", "capacS", "borne", "racire"];

// ---------------------------------------------------------------- camera
const extent = [];
const moved = (p, m) => [p[0] + m[0], p[1] + m[1], p[2] + m[2]];
extent.push(...k.boxCorners(BED, -BED_H - FOOT_H, 0));
for (const [s, r, m] of [
  [GEOM.rearFace, 172.5, RIDES.capacS],
  [GEOM.stubEnd, 172.5, RIDES.capacF],
  [GEOM.rearFace, 172.5, [0, 0, 0]],
  [GEOM.stubEnd, 172.5, [0, 0, 0]],
])
  for (let a = 0; a < 360; a += 15) extent.push(moved(ax(s, r, a), m));
extent.push(moved([BOX.x, BOX.y, BOX_Z[1] + LID_H + 12], RIDES.lid), moved([BOX.x + BOX.w, BOX.y + BOX.d + 12, BOX_Z[1] + LID_H + 12], RIDES.lid));
const P = k.fitProjection(extent, W, H, { pad: 18, azimuth: AZIMUTH, elevation: ELEVATION });
const V = G.viewOf(P);
const KS = G.scaleOf(P);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const Ln = (d, style) => k.lineSvg(d, style);
const Dots = (points, style) => k.dotsSvg(points, style);
const Faded = (list, style) => k.fadedSvg(list, style);
// a ring band whose fill keeps its hole (the hole circle is part of the fill path)
const SR = (paths, style) => S(paths, style).replace('class="iso-fill"', 'class="iso-fill" fill-rule="evenodd"');
const FADE = [0.04, 0.42];
const shadeFill = (d, shade = 1) => (d ? `<path class="iso-shade" data-shade="${shade}" d="${d}"/>` : "");
const voidFill = (d) => (d ? `<path class="ym-void" d="${d}"/>` : "");
const faces = (F, s) => G.dot3(F.a, V) * Math.sign(s || 1);

// ---------------------------------------------------------------- recorder
const R = A.recorder(P, { order: STAGGER, spring: SPRING });
const { nameFor } = R;
const record = R.solid;
const RIDE_OF = { capacF: "capacF", rotorF: "rotorF", rotorS: "rotorS", capacS: "capacS" };
function put(piece, ref, svg, { ride = RIDE_OF[piece] ?? "fix", bias = 0, shapes = [], name, data = {} } = {}) {
  return R.put({ piece, ride, at: ref, bias, svg, move: RIDES[ride], shapes, name: name ?? nameFor(`${piece}.item`), data });
}

// Helpers that draw and record the same thing.
const discShape = (F, s0, s1, r, meta) => record(A.disc(F, Math.min(s0, s1), Math.max(s0, s1), r, meta));
const ringShape = (F, s0, s1, rIn, rOut, meta) => record(A.ring(F, Math.min(s0, s1), Math.max(s0, s1), rIn, rOut, meta));
const hexagon = (r, phase = Math.PI / 6) => Array.from({ length: 6 }, (_, i) => [r * Math.cos(phase + (i * Math.PI) / 3), r * Math.sin(phase + (i * Math.PI) / 3)]);
// A sector of an annulus in the frame's u-v plane, its inner edge a chord so the polygon stays convex.
function sector(r0, r1, a0, a1, steps = 8) {
  const out = [];
  for (let i = 0; i <= steps; i++) {
    const t = a0 + ((a1 - a0) * i) / steps;
    out.push([r1 * Math.cos(t), r1 * Math.sin(t)]);
  }
  out.push([r0 * Math.cos(a1), r0 * Math.sin(a1)], [r0 * Math.cos(a0), r0 * Math.sin(a0)]);
  return out;
}
// A closed outline on the face s of frame F (points given as [r, angle]).
const faceLoop = (F, s, list) => k.pathOf(list.map(([r, t]) => at(G.pointOf(F, s, r, t))), true);
const sectorLoop = (F, s, r0, r1, a0, a1, steps = 10) => {
  const list = [];
  for (let i = 0; i <= steps; i++) list.push([r1, a0 + ((a1 - a0) * i) / steps]);
  for (let i = steps; i >= 0; i--) list.push([r0, a0 + ((a1 - a0) * i) / steps]);
  return faceLoop(F, s, list);
};
// A screw head standing on a face: a short disc along the face normal with a socket.
function screwHead(F, s, r, angle, head, height, dir = 1) {
  const centre = G.pointOf(F, s, r, angle);
  const HF = G.frameOf(centre, G.mul3(F.a, dir), F.u, F.v);
  const paths = G.disc(0, height, head, HF, P, { bevel: 0.25 });
  const socket = Ln(k.pathOf(hexagon(head * 0.5).map(([x, y]) => at(G.add3(G.add3(centre, G.mul3(HF.a, height)), G.add3(G.mul3(F.u, x), G.mul3(F.v, y))))), true), { tone: "lo" });
  return { svg: S(paths, { tone: "mid" }) + (G.dot3(HF.a, V) > 0.12 ? socket : ""), shape: (meta) => record(A.disc(HF, 0, height, head, meta)) };
}

// ---------------------------------------------------------------- back layer: the assembly bench
const back = [];
back.push(`<path class="iso-halo" d="${k.haloOf(BED, -BED_H - FOOT_H, BED_H, P)}"/>`);
const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
const BED_FEET = [...k.corners(BED, 30), [BED.x + BED.w / 2, BED.y + 30], [BED.x + BED.w / 2, BED.y + BED.d - 30], [BED.x + 30, BED.y + BED.d / 2], [BED.x + BED.w - 30, BED.y + BED.d / 2]];
for (const [x, y] of byDepth(BED_FEET)) {
  back.push(S(k.cylinder(x, y, 13, -BED_H - FOOT_H, 2.4, P, 36), { tone: "lo" }));
  back.push(S(k.cylinder(x, y, 10, -BED_H - FOOT_H + 2.4, FOOT_H - 2.4, P, 36), { tone: "mid" }));
  record(A.cylinder(x, y, 13, -BED_H - FOOT_H, 2.4, { name: "stand.foot-flange", ground: true }));
  record(A.cylinder(x, y, 10, -BED_H - FOOT_H + 2.4, FOOT_H - 2.4, { name: "stand.foot", ground: true }));
}
back.push(S(k.slabOf(BED, -BED_H, BED_H, P, 8, 1.6), { tone: "mid", inner: Ln(k.sideSeam(BED, -BED_H / 2, P, 8), { tone: "faint" }) }));
record(A.slab(BED, -BED_H, BED_H, { name: "stand.bed" }, 8));
back.push(Ln(k.planOutline(k.insetPlan(BED, 8), 0, P), { tone: "lo" }));
const BED_SCREWS = k.corners(BED, 16);
back.push(Ln(BED_SCREWS.map(([x, y]) => k.ring(x, y, 3.4, 0, P, 18)).join(""), { tone: "lo" }), Dots(BED_SCREWS.map(([x, y]) => at([x, y, 0])), { size: 0.55 }));
// three T-slots along x, closed outlines
for (const y of [-120, 0, 120]) {
  const slot = { x: BED.x + 40, y: y - 5, w: BED.w - 80, d: 10, r: 4 };
  back.push(shadeFill(k.planOutline(slot, 0, P, 4), 0) + Ln(k.planOutline(slot, 0, P, 4), { tone: "lo" }) + Ln(k.planOutline(k.insetPlan(slot, 2.4), -0.01, P, 4), { tone: "faint" }));
}
// ruler strip along the front edge: 10 mm ticks, a major every 50
const RULER = { x: BED.x + 40, y: BED.y + BED.d - 17, w: BED.w - 80, d: 8, r: 1 };
back.push(S(k.slabOf(RULER, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
record(A.slab(RULER, 0, 0.6, { name: "stand.ruler" }));
const TICKS = k.topTicks(RULER.x + 5, RULER.x + RULER.w - 5, 10, 5, RULER.y + 0.8, 0.6, [2.4, 4.4], P);
back.push(Ln(TICKS.minor, { tone: "lo" }), Ln(TICKS.major, { tone: "mid" }));
back.push(Dots([at([RULER.x + 2.5, RULER.y + 4, 0.6]), at([RULER.x + RULER.w - 2.5, RULER.y + 4, 0.6])], { size: 0.45 }));
// identification plate with the one engraved label
const PLATE = { x: 222, y: 150, w: 96, d: 44, r: 2 };
back.push(S(k.slabOf(PLATE, 0, 1, P, 4), { tone: "lo" }));
record(A.slab(PLATE, 0, 1, { name: "stand.plate" }));
back.push(Ln(k.planOutline(k.insetPlan(PLATE, 2.2), 1, P, 4), { tone: "faint" }));
back.push(k.faceTextSvg(k.topMatrix([PLATE.x + 8, PLATE.y + 15], 1, P, "x"), "YASA YM720", { size: 7.4, tone: "lo" }));
back.push(Ln([0, 1, 2].map((i) => k.lineOnTop([PLATE.x + 8, PLATE.y + 23 + i * 6], [PLATE.x + PLATE.w - 10 - i * 16, PLATE.y + 23 + i * 6], 1, P)).join(""), { tone: "lo", free: true }));
back.push(Dots(k.corners(PLATE, 3.6).map(([x, y]) => at([x, y, 1])), { size: 0.45 }));
// rest pads under the housing feet, bolted to the bed
for (const s of FEET_S) {
  const pad = { x: s - 18, y: -62, w: 36, d: 124, r: 2 };
  back.push(S(k.slabOf(pad, 0, 14, P, 3, 0.6), { tone: "mid", inner: Ln(k.sideSeam(pad, 7, P, 3), { tone: "faint" }) }));
  record(A.slab(pad, 0, 14, { name: "stand.pad" }, 3));
  for (const [x, y] of byDepth([[s - 10, -50], [s + 10, -50], [s - 10, 50], [s + 10, 50]])) {
    back.push(S(k.extrude(hexagon(4.2).map(([u, v]) => [x + u, y + v]), 14, 3.4, P, { bevel: 0.25 }), { tone: "hi" }) + Ln(k.ring(x, y, 2.2, 17.4, P, 12), { tone: "faint" }));
    record(A.extruded(hexagon(4.2).map(([u, v]) => [x + u, y + v]), 14, 3.4, { name: "stand.pad-bolt" }));
  }
}

// ---------------------------------------------------------------- housing, stator and hub: one static item
// The stator is potted into the housing, so they are one rigid body: one drawn item with its own
// back-to-front order (feet → shell → front face → stator → box socket → oil pads), and inner groups
// that light up separately (data-part).
const OUTER = [
  [GEOM.rearJoint, 166],
  [-49.5, 166],
  [-49.5, GEOM.shellR],
  [-47, GEOM.shellR], [-47, GEOM.ribR], [-43, GEOM.ribR], [-43, GEOM.shellR],
  [-40, GEOM.shellR], [-40, GEOM.ribR], [-36, GEOM.ribR], [-36, GEOM.shellR],
  [-9.5, GEOM.shellR], [-9.5, GEOM.ribR], [-7.5, GEOM.ribR], [-7.5, GEOM.shellR],
  [19, GEOM.shellR],
  [19, GEOM.envelopeR],
  [S1, GEOM.envelopeR],
];
const HOUSING = [[GEOM.rearJoint, GEOM.boreR], ...OUTER, [S1, GEOM.shaftR], [-S1, GEOM.shaftR], [-S1, GEOM.boreR]];
const SLOT = TAU / GEOM.slots;
const COIL = { in: 101, out: 155.5, half: SLOT / 2 - 0.6 * DEG };
const SHOE = { in: GEOM.shoeIn + 4, out: GEOM.shoeOut - 4, half: SLOT / 2 - 3.4 * DEG };
// angle of tooth k: tooth 0 straight up (+z), counting toward +y
const toothAt = (kk) => Math.PI / 2 - kk * SLOT;
{
  const parts = { carcasa: [], stator: [], borne: [] };
  const shapes = [];
  const owner = "carcasa.body";
  // feet: cast into the shell, their tops buried in it
  for (const s of FEET_S) {
    const foot = { x: s - 12, y: -35, w: 24, d: 70, r: 2 };
    parts.carcasa.push(S(k.slabOf(foot, 14, 28.2, P, 3, 0.5), { tone: "mid" }));
    shapes.push(record(A.slab(foot, 14, 28.2, { name: "carcasa.foot", owner }, 3)));
  }
  // the shell: outer profile closed to the axis (its cavity opens away from the viewer)
  const shell = G.solidOf(OUTER, AX, P, { bevel: 0 });
  const mountHoles = Array.from({ length: 12 }, (_, i) => G.circleOf(G.frameOf(ax(S1, 168.2, i * 30 + 15), AX.a, AX.u, AX.v), 0, 2.9, P, 16)).join("");
  const mountHoleRim = Ln(mountHoles, { tone: "lo" });
  parts.carcasa.push(S(shell, { tone: "mid" }) + shadeFill(mountHoles, 0) + mountHoleRim);
  shapes.push(record(A.body(AX, HOUSING, { name: "carcasa.body", owner })));
  // front face of the stator: potting, 18 coils, 18 SMC pole shoes, the hub, the oil spray ring
  const potting = G.circleOf(AX, S1, GEOM.boreR, P) + G.circleOf(AX, S1, GEOM.hubR, P);
  const statorSvg = [];
  statorSvg.push(`<path class="iso-shade" data-shade="0" fill-rule="evenodd" d="${potting}"/>`);
  statorSvg.push(Ln(G.circleOf(AX, S1, GEOM.hubR, P), { tone: "lo" }));
  const coils = Array.from({ length: GEOM.slots }, (_, kk) => kk).map((kk) => {
    const t = toothAt(kk);
    const coil = sectorLoop(AX, S1, COIL.in, COIL.out, t - COIL.half, t + COIL.half);
    const shoe = sectorLoop(AX, S1, SHOE.in, SHOE.out, t - SHOE.half, t + SHOE.half);
    const turns = [0.33, 0.66].map((f) => sectorLoop(AX, S1, COIL.in + (SHOE.in - COIL.in) * f, COIL.out - (COIL.out - SHOE.out) * f, t - COIL.half + (COIL.half - SHOE.half) * f, t + COIL.half - (COIL.half - SHOE.half) * f)).join("");
    return `<g data-g="${phaseOf(kk)}">${shadeFill(coil, 1)}${Ln(coil, { tone: "mid" })}${Ln(turns, { tone: "lo" })}<path class="iso-top" d="${shoe}"/>${Ln(shoe, { tone: "hi" })}</g>`;
  });
  statorSvg.push(...coils);
  // 24 oil spray holes on the housing lip, just outside the coils
  statorSvg.push(Dots(G.dotsOf(AX, S1, 156.4, 36, P, { all: true, phase: SLOT / 4 }), { size: 0.42, tone: "lo" }));
  parts.stator.push(statorSvg.join(""));
  // hub face: seal of the front bearing between the shaft neck and the cap
  parts.stator.push(Ln(G.circleOf(AX, S1, 72, P) + G.circleOf(AX, S1, 90, P), { tone: "faint" }));
  // terminal-box socket on top, its base buried in the shell
  const sock = S(k.slabOf(BOX, BOX_Z[0], BOX_Z[1] - BOX_Z[0], P, 3, 0.6), { tone: "mid", inner: Ln(k.sideSeam(BOX, BOX_Z[0] + 14, P, 3), { tone: "faint" }) });
  parts.borne.push(sock + Ln(k.planOutline(k.insetPlan(BOX, 3), BOX_Z[1], P, 3), { tone: "faint" }));
  shapes.push(record(A.slab(BOX, BOX_Z[0], BOX_Z[1] - BOX_Z[0], { name: "carcasa.box", owner }, 3)));
  // oil bosses: saddle pads on the shell
  for (const oil of OIL) {
    const F = G.frameAlong([oil.s, 0, ZC], radial(oil.deg));
    const pad = G.saddleOf(F, OIL_PAD, GEOM.shellR, 171, P);
    parts.carcasa.push(S(pad, { tone: "mid" }));
    shapes.push(record(A.disc(F, GEOM.shellR - 2, 171, OIL_PAD, { name: "carcasa.oil-pad", owner, seated: true })));
    oil.F = F;
  }
  // lifting eye on top: a saddle pad and a ring standing across the axis
  {
    const F = G.frameAlong([10, 0, ZC], [0, 0, 1]);
    parts.carcasa.push(S(G.saddleOf(F, 7, GEOM.shellR, 167, P), { tone: "mid" }));
    shapes.push(record(A.disc(F, GEOM.shellR - 1, 167, 7, { name: "carcasa.eye-pad", owner, seated: true })));
    const EF = G.frameOf([10, 0, ZC + 177], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
    parts.carcasa.push(SR(G.ringBand(-3, 3, 6, 11, EF, P, { hole: [3, 6], bevel: 0.3 }), { tone: "mid" }));
    shapes.push(ringShape(EF, -3, 3, 6, 11, { name: "carcasa.eye", owner }));
  }
  const svg =
    `<g data-part="carcasa">${parts.carcasa.slice(0, 2).join("")}${parts.carcasa[2]}</g>` +
    `<g data-part="stator">${parts.stator.join("")}</g>` +
    `<g data-part="borne">${parts.borne.join("")}</g>` +
    `<g data-part="carcasa">${parts.carcasa.slice(3).join("")}</g>`;
  put("carcasa", ax(-10), svg, { name: "carcasa.body", shapes, data: { multi: "" } });
}

// ---------------------------------------------------------------- shaft and bearings (static)
{
  // front: bearing cap with six screws, the neck and the flange the front rotor bolts to
  const items = [];
  const shapes = [];
  const cap = G.ringBand(S1, S1 + 3, 36, 64, AX, P, { bevel: 0.4, hole: [S1 + 3, 36] });
  items.push(SR(cap, { tone: "hi", inner: Ln(G.circleOf(AX, S1 + 3, 40, P), { tone: "faint" }) }));
  shapes.push(ringShape(AX, S1, S1 + 3, 36, 64, { name: "arbore.cap" }));
  // bearing seal lips seen in the gap between the neck and the cap
  items.push(Ln(G.circleOf(AX, S1, 33, P), { tone: "faint" }));
  for (let i = 0; i < 6; i++) {
    const head = screwHead(AX, S1 + 3, 56, i * (TAU / 6) + TAU / 12, 3.4, 2.6);
    items.push(head.svg);
    shapes.push(head.shape({ name: "arbore.cap-screw", owner: "arbore.cap" }));
  }
  const neck = G.disc(S1, 30.5, GEOM.shaftR, AX, P);
  items.push(S(neck, { tone: "hi" }));
  shapes.push(discShape(AX, S1, 30.5, GEOM.shaftR, { name: "arbore.neck" }));
  const flange = G.disc(30.5, MAG1, GEOM.flangeR, AX, P, { bevel: 0.4 });
  const tapped = Array.from({ length: 6 }, (_, i) => G.circleOf(G.frameOf(ax(MAG1, 40, i * 60), AX.a, AX.u, AX.v), 0, 2.4, P, 14)).join("");
  items.push(S(flange, { tone: "hi" }) + shadeFill(tapped, 0) + Ln(tapped, { tone: "lo" }) + Ln(G.circleOf(AX, MAG1, 18, P), { tone: "faint" }));
  shapes.push(discShape(AX, 30.5, MAG1, GEOM.flangeR, { name: "arbore.flange" }));
  put("arbore", ax(30), items.join(""), { name: "arbore.front", shapes });
  // rear: neck and flange behind the stator (hidden by the housing, kept for the rear rotor to land on)
  const rearShapes = [discShape(AX, -30.5, -S1, GEOM.shaftR, { name: "arbore.neck-rear" }), discShape(AX, -MAG1, -30.5, GEOM.flangeR, { name: "arbore.flange-rear" })];
  put("arbore", ax(-30), S(G.disc(-MAG1, -30.5, GEOM.flangeR, AX, P), { tone: "hi" }) + S(G.disc(-30.5, -S1, GEOM.shaftR, AX, P), { tone: "hi" }), { name: "arbore.rear", shapes: rearShapes });
}

// ---------------------------------------------------------------- rotors
const POLE = TAU / MODEL.magnetsPerRotor;
const ARC = POLE * 0.8;
function rotor(piece, sign) {
  // sign +1: front rotor (magnets face −x, away from the viewer); −1: rear rotor (magnets face +x)
  const id = `${piece}.disc`;
  const shapes = [];
  const parts = [];
  const sm0 = sign * MAG0;
  const sm1 = sign * MAG1;
  const sy1 = sign * YOKE1;
  const magnets = Array.from({ length: MODEL.magnetsPerRotor }, (_, i) => {
    const t = Math.PI / 2 + i * POLE;
    const poly = sector(GEOM.magnetIn, GEOM.magnetOut, t - ARC / 2, t + ARC / 2, 10);
    shapes.push(record(A.prism(AX, poly, sm0, sm1, { name: `${piece}.magnet`, owner: id })));
    const paths = G.prismOf(AX, poly, Math.min(sm0, sm1), Math.max(sm0, sm1), P);
    const mid = ax((sm0 + sm1) / 2, 125, t / DEG);
    return { depth: G.dot3(mid, V), svg: S(paths, { tone: i % 2 ? "mid" : "hi", crease: "lo" }) };
  });
  magnets.sort((a, b) => a.depth - b.depth);
  const yoke = G.disc(Math.min(sm1, sy1), Math.max(sm1, sy1), GEOM.rotorR, AX, P, { bevel: 0.6 });
  shapes.push(discShape(AX, sm1, sy1, GEOM.rotorR, { name: `${piece}.yoke`, owner: id }));
  const band = [Math.min(sm0, sm1 + sign * -0.0), Math.max(sm0, sm1)];
  const bandPaths = G.ringBand(band[0], band[1], 150.6, 153, AX, P, sign > 0 ? {} : { hole: [band[1], 150.6] });
  shapes.push(ringShape(AX, band[0], band[1], 150.6, 153, { name: `${piece}.band`, owner: id }));
  // face of the yoke that the viewer sees (+x): front rotor at +42, rear rotor at −34 inside the magnet ring
  const pockets = Array.from({ length: 6 }, (_, i) => {
    const t = i * (TAU / 6) + TAU / 12;
    return sectorLoop(AX, sign > 0 ? sy1 : sm1, 58, 88, t - 0.33, t + 0.33, 8);
  }).join("");
  const holes = Array.from({ length: 6 }, (_, i) => G.circleOf(G.frameOf(ax(sign > 0 ? sy1 : sm1, 40, i * 60), AX.a, AX.u, AX.v), 0, 2.6, P, 14)).join("");
  if (sign > 0) {
    // front rotor: magnets behind (only their edges peek under the rim), band, yoke, then its +x face
    parts.push(...magnets.map((m) => m.svg));
    parts.push(S(bandPaths, { tone: "mid" }));
    const balance = Array.from({ length: 10 }, (_, i) => G.circleOf(G.frameOf(ax(sy1, 128, i * 36 + 9), AX.a, AX.u, AX.v), 0, 4.2, P, 16)).join("");
    parts.push(S(yoke, { tone: "hi", inner: "" }) + shadeFill(pockets, 1) + Ln(pockets, { tone: "lo" }) + shadeFill(balance, 0) + Ln(balance, { tone: "lo" }) + Ln(G.circleOf(AX, sy1, 24, P) + G.circleOf(AX, sy1, 102, P), { tone: "faint" }) + Dots(G.dotsOf(AX, sy1, 24, 6, P, { all: true, phase: TAU / 12 }), { size: 0.5, tone: "mid" }));
    for (let i = 0; i < 6; i++) {
      const head = screwHead(AX, sy1, 40, i * (TAU / 6), 4.2, 3.2);
      parts.push(head.svg);
      shapes.push(head.shape({ name: `${piece}.bolt`, owner: id }));
    }
  } else {
    // rear rotor: resolver rotor on its back, yoke, band, magnets seen through the band's ring
    const rr = G.ringBand(-YOKE1 - 5, -YOKE1, 20, 40, AX, P);
    parts.push(S(rr, { tone: "mid" }));
    shapes.push(ringShape(AX, -YOKE1 - 5, -YOKE1, 20, 40, { name: `${piece}.resolver-rotor`, owner: id }));
    parts.push(S(yoke, { tone: "mid" }));
    parts.push(SR(bandPaths, { tone: "mid" }));
    const clip = `ym-clip-${piece}`;
    parts.push(`<clipPath id="${clip}"><path d="${G.circleOf(AX, sm0, 150.6, P, 96)}"/></clipPath><g clip-path="url(#${clip})">${magnets.map((m) => m.svg).join("")}</g>`);
    parts.push(shadeFill(pockets, 1) + Ln(pockets, { tone: "lo" }) + shadeFill(holes, 0) + Ln(holes, { tone: "lo" }) + Ln(G.circleOf(AX, sm1, GEOM.flangeR, P), { tone: "faint" }));
  }
  put(piece, ax((sm0 + sy1) / 2), parts.join(""), { name: id, shapes });
}
rotor("rotorF", 1);
rotor("rotorS", -1);

// ---------------------------------------------------------------- front cover and the splined output end
const SHOULDER = 11.5;
const COVER_R = 161;
const ell = (s) => GEOM.frontFace - SHOULDER + 0.0; // shoulder starts here
const shoulder = (s) => COVER_R - SHOULDER + SHOULDER * Math.sqrt(Math.max(0, 1 - ((s - ell()) / SHOULDER) ** 2));
const shoulderSlope = (s) => {
  const t = Math.max(-0.995, Math.min(0.995, (s - ell()) / SHOULDER));
  return (-SHOULDER * t) / (SHOULDER * Math.sqrt(1 - t * t));
};
const SHOULDER_PTS = Array.from({ length: 13 }, (_, i) => {
  const s = ell() + SHOULDER * Math.sin((i / 12) * (Math.PI / 2));
  return [s, shoulder(s), i && i < 12 ? 1 : 0];
});
{
  const owner = "capacF.cup";
  const profile = [[S1, 166.5], [31, 166.5], [31, COVER_R], ...SHOULDER_PTS.slice(0, -1), [GEOM.frontFace, COVER_R - SHOULDER], [GEOM.frontFace, 46], [GEOM.boss, 46]];
  const cup = G.solidOf(profile, AX, P, { smooth: { slope: (s) => (s > ell() && s < GEOM.frontFace ? shoulderSlope(s) : 0), rows: 5 } });
  const screws = [];
  const shapes = [record(A.body(AX, [[S1, 157.5], [S1, 166.5], [31, 166.5], [31, COVER_R], ...SHOULDER_PTS.map(([s, r]) => [s, r]), [GEOM.frontFace, 46], [GEOM.boss, 46], [GEOM.boss, 0], [53.5, 0], [53.5, 157.5]], { name: owner, owner }))];
  for (let i = 0; i < 16; i++) {
    const head = screwHead(AX, 31, 163.8, i * (TAU / 16) + TAU / 32, 1.9, 1.6);
    screws.push({ depth: G.dot3(ax(31, 163.8, (i * 360) / 16 + 11.25), V), svg: head.svg });
    shapes.push(head.shape({ name: "capacF.screw", owner }));
  }
  screws.sort((a, b) => a.depth - b.depth);
  // eight cast radial ribs on the front face
  const ribs = [];
  for (let i = 0; i < 8; i++) {
    const t = i * (TAU / 8) + TAU / 16;
    const c = Math.cos(t);
    const sn = Math.sin(t);
    const w = 3;
    const poly = [[52 * c - w * sn, 52 * sn + w * c], [138 * c - w * sn, 138 * sn + w * c], [140 * c, 140 * sn], [138 * c + w * sn, 138 * sn - w * c], [52 * c + w * sn, 52 * sn - w * c]];
    ribs.push({ depth: G.dot3(ax(GEOM.frontFace, 95, t / DEG), V), svg: S(G.prismOf(AX, poly, GEOM.frontFace, GEOM.frontFace + 3, P), { tone: "mid" }) });
    shapes.push(record(A.prism(AX, poly, GEOM.frontFace, GEOM.frontFace + 3, { name: "capacF.rib", owner })));
  }
  ribs.sort((a, b) => a.depth - b.depth);
  const face = Ln(G.circleOf(AX, GEOM.frontFace, 50, P) + G.circleOf(AX, GEOM.boss, 31, P), { tone: "faint" });
  const svg = S(cup, { tone: "hi", inner: Ln(G.arcOf(AX, 40, COVER_R, P), { tone: "faint" }) }) + screws.map((x) => x.svg).join("") + face + ribs.map((x) => x.svg).join("") + Ln(G.circleOf(AX, GEOM.boss, 26, P), { tone: "lo" });
  put("capacF", ax(48), svg, { name: owner, shapes });
}
// the splined output end: 24 splines, a chamfer, a centre hole and a mark that turns
const STUB_F = AX;
const SPLINES = 24;
const SPLINE_FRAMES = 32;
const SPL = [74, 100.5];
const stubProfile = [[GEOM.boss, GEOM.stubR], [72, GEOM.stubR], [72, 23], [102.5, 23], [GEOM.stubEnd, 20]];
const splineFrame = (phase) => Faded(G.ribsOf(STUB_F, SPL[0], SPL[1], 23, SPLINES, P, { phase, fade: [0.08, 0.5], seams: true }), { tone: "lo" });
const SPLINE_SVG = Array.from({ length: SPLINE_FRAMES }, (_, i) => splineFrame((i / SPLINE_FRAMES) * (TAU / SPLINES)));
{
  const paths = G.solidOf(stubProfile, AX, P);
  const end = voidFill(G.circleOf(AX, GEOM.stubEnd, 6, P)) + Ln(G.circleOf(AX, GEOM.stubEnd, 6, P), { tone: "lo" });
  const markAt = at(ax(GEOM.stubEnd, 13, 90));
  const svg = S(paths, { tone: "hi", lit: true, inner: Ln(G.arcOf(AX, 72, 23, P), { tone: "faint" }) }) + `<g data-spline>${SPLINE_SVG[0]}</g>` + end + `<circle class="ym-mark" data-mark cx="${markAt[0].toFixed(1)}" cy="${markAt[1].toFixed(1)}" r="1.5"/>`;
  put("capacF", ax(85), svg, { name: "capacF.stub", bias: 0.2, shapes: [record(A.solid(AX, stubProfile, { name: "capacF.stub", owner: "capacF.stub" }))] });
}

// ---------------------------------------------------------------- rear cover with the resolver stator
{
  const owner = "capacS.plate";
  const shapes = [];
  const parts = [];
  const plate = G.disc(GEOM.rearFace, GEOM.rearJoint, 165, AX, P, { bevel: 0.6 });
  shapes.push(discShape(AX, GEOM.rearFace, GEOM.rearJoint, 165, { name: owner, owner }));
  const holes = Array.from({ length: 16 }, (_, i) => G.circleOf(G.frameOf(ax(GEOM.rearJoint, 161.2, i * 22.5 + 11.25), AX.a, AX.u, AX.v), 0, 1.7, P, 12)).join("");
  parts.push(S(plate, { tone: "mid" }) + shadeFill(holes, 0) + Ln(holes, { tone: "lo" }));
  // cast stiffening ring and six radial ribs on the inner face
  const ring = G.ringBand(GEOM.rearJoint, -50.5, 112, 118, AX, P, { hole: [-50.5, 112] });
  const ribList = [];
  for (let i = 0; i < 6; i++) {
    const t = i * (TAU / 6) + TAU / 12;
    const c = Math.cos(t);
    const sn = Math.sin(t);
    const w = 3;
    const poly = [[56 * c - w * sn, 56 * sn + w * c], [112 * c - w * sn, 112 * sn + w * c], [112 * c + w * sn, 112 * sn - w * c], [56 * c + w * sn, 56 * sn - w * c]];
    ribList.push({ depth: G.dot3(ax(-52, 84, t / DEG), V), svg: S(G.prismOf(AX, poly, GEOM.rearJoint, -50.5, P), { tone: "mid" }) });
    shapes.push(record(A.prism(AX, poly, GEOM.rearJoint, -50.5, { name: "capacS.rib", owner })));
  }
  ribList.sort((a, b) => a.depth - b.depth);
  parts.push(...ribList.map((r) => r.svg), SR(ring, { tone: "mid" }));
  shapes.push(ringShape(AX, GEOM.rearJoint, -50.5, 112, 118, { name: "capacS.ring", owner }));
  parts.push(Ln(G.circleOf(AX, GEOM.rearJoint, 140, P), { tone: "faint" }));
  // centring spigot that enters the housing bore
  parts.push(SR(G.ringBand(GEOM.rearJoint, -50, 153, 157.2, AX, P, { hole: [-50, 153] }), { tone: "mid" }));
  shapes.push(ringShape(AX, GEOM.rearJoint, -50, 153, 157.2, { name: "capacS.spigot", owner }));
  // resolver stator: a ring with 12 coils facing the resolver rotor on the rear rotor
  parts.push(SR(G.ringBand(GEOM.rearJoint, -49.6, 26, 46, AX, P, { hole: [-49.6, 26], bevel: 0.3 }), { tone: "hi" }));
  shapes.push(ringShape(AX, GEOM.rearJoint, -49.6, 26, 46, { name: "capacS.resolver", owner }));
  const resolverCoils = [];
  for (let i = 0; i < 12; i++) {
    const t = i * (TAU / 12);
    const poly = sector(30, 43, t - 0.18, t + 0.18, 4);
    resolverCoils.push({ depth: G.dot3(ax(-49, 37, t / DEG), V), svg: S(G.prismOf(AX, poly, -49.6, -49, P), { tone: "mid", crease: "lo" }) });
    shapes.push(record(A.prism(AX, poly, -49.6, -49, { name: "capacS.resolver-coil", owner })));
  }
  resolverCoils.sort((a, b) => a.depth - b.depth);
  parts.push(...resolverCoils.map((c) => c.svg));
  parts.push(Dots(G.dotsOf(AX, GEOM.rearJoint, 49.5, 3, P, { all: true, phase: 0.4 }), { size: 0.5, tone: "mid" }));
  // signal connector on the rim
  const CF = G.frameAlong(ax(-57.5), radial(62));
  parts.push(S(G.disc(164.8, 170, 3.6, CF, P, { bevel: 0.2 }), { tone: "mid" }) + S(G.disc(170, 176, 3.1, CF, P), { tone: "hi" }) + Faded(G.ribsOf(CF, 171, 175.4, 3.1, 14, P, { fade: [0.1, 0.55], seams: true }), { tone: "lo" }));
  shapes.push(discShape(CF, 164.8, 170, 3.6, { name: "capacS.connector", owner }), discShape(CF, 170, 176, 3.1, { name: "capacS.connector", owner }));
  put("capacS", ax(-55), parts.join(""), { name: owner, shapes });
}

// ---------------------------------------------------------------- terminal box: block, busbars, lid
{
  const block = { x: -42, y: -29, w: 30, d: 58, r: 1.5 };
  const z0 = BOX_Z[1];
  const z1 = z0 + 8;
  const shapes = [record(A.slab(block, z0, 8, { name: "borne.block", owner: "borne.block" }, 3))];
  const grooves = Ln([-12, 12].map((y) => k.lineOnTop([block.x, y], [block.x + block.w, y], z1, P)).join(""), { tone: "faint" });
  const parts = [S(k.slabOf(block, z0, 8, P, 3, 0.4), { tone: "lo" }) + grooves];
  const bars = [-37, -27, -17].map((x, i) => {
    const plan = { x: x - 3, y: -24, w: 6, d: 48, r: 0.8 };
    shapes.push(record(A.slab(plan, z1, 2, { name: "borne.bar", owner: "borne.block" }, 2)));
    let svg = `<g data-g="${"UVW"[i]}">` + S(k.slabOf(plan, z1, 2, P, 2, 0.2), { tone: "hi" });
    for (const y of [-17, 17]) {
      const hex = hexagon(3.6).map(([u, v]) => [x + u, y + v]);
      svg += S(k.extrude(hex, z1 + 2, 3, P, { bevel: 0.2 }), { tone: "mid" }) + S(k.cylinder(x, y, 1.8, z1 + 5, 2.4, P, 14), { tone: "hi" });
      shapes.push(record(A.extruded(hex, z1 + 2, 3, { name: "borne.nut", owner: "borne.block" })), record(A.cylinder(x, y, 1.8, z1 + 5, 2.4, { name: "borne.stud", owner: "borne.block" })));
    }
    return svg + "</g>";
  });
  parts.push(...bars);
  put("borne", [-27, 0, z1], parts.join(""), { name: "borne.block", shapes });
  // the lid: a cup that opens downward, recorded as its top and four walls
  const lz = BOX_Z[1];
  const lid = S(k.slabOf(BOX, lz, LID_H, P, 3, 0.7), { tone: "hi", inner: Ln(k.sideSeam(BOX, lz + 6, P, 3), { tone: "faint" }) });
  const lidShapes = [
    record(A.box([BOX.x, BOX.y, lz + LID_H - 3], [BOX.x + BOX.w, BOX.y + BOX.d, lz + LID_H], { name: "borne.lid", owner: "borne.lid" })),
    record(A.box([BOX.x, BOX.y, lz], [BOX.x + 3, BOX.y + BOX.d, lz + LID_H], { name: "borne.lid", owner: "borne.lid" })),
    record(A.box([BOX.x + BOX.w - 3, BOX.y, lz], [BOX.x + BOX.w, BOX.y + BOX.d, lz + LID_H], { name: "borne.lid", owner: "borne.lid" })),
    record(A.box([BOX.x, BOX.y, lz], [BOX.x + BOX.w, BOX.y + 3, lz + LID_H], { name: "borne.lid", owner: "borne.lid" })),
    record(A.box([BOX.x, BOX.y + BOX.d - 3, lz], [BOX.x + BOX.w, BOX.y + BOX.d, lz + LID_H], { name: "borne.lid", owner: "borne.lid" })),
  ];
  const top = lz + LID_H;
  const lidScrews = k.corners(BOX, 4.2);
  let svg = lid + Ln(k.planOutline(k.insetPlan(BOX, 7), top, P, 3), { tone: "faint" }) + Ln(lidScrews.map(([x, y]) => k.ring(x, y, 1.9, top, P, 12)).join(""), { tone: "lo" }) + Dots(lidScrews.map(([x, y]) => at([x, y, top])), { size: 0.45 });
  // HV connector on the lid's +y wall: shell, bayonet ring, three pins
  const HF = G.frameOf([-27, BOX.y + BOX.d, lz + 12.5], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  svg += S(G.disc(0, 4, 10, HF, P, { bevel: 0.3 }), { tone: "mid" }) + S(G.disc(4, 9, 8.4, HF, P), { tone: "hi" }) + Faded(G.ribsOf(HF, 4.6, 8.4, 8.4, 22, P, { fade: [0.1, 0.55], seams: true }), { tone: "lo" });
  const pins = [0, 1, 2].map((i) => G.circleOf(G.frameOf(G.pointOf(HF, 9, 3.6, (i * TAU) / 3 + Math.PI / 2), HF.a, HF.u, HF.v), 0, 1.2, P, 12)).join("");
  svg += voidFill(pins) + Ln(pins + G.circleOf(HF, 9, 6.4, P, 32), { tone: "lo" });
  lidShapes.push(discShape(HF, 0, 4, 10, { name: "borne.hv", owner: "borne.lid" }), discShape(HF, 4, 9, 8.4, { name: "borne.hv", owner: "borne.lid" }));
  put("borne", [-27, 0, top - 4], svg, { ride: "lid", name: "borne.lid", shapes: lidShapes });
}

// ---------------------------------------------------------------- oil cooling: fittings, braided hoses, manifold
const HOSE_R = 7;
{
  // manifold block on the bed with two ports on top
  const shapes = [record(A.slab(MANIFOLD, 0, MAN_H, { name: "racire.manifold", owner: "racire.manifold" }, 3))];
  let svg = S(k.slabOf(MANIFOLD, 0, MAN_H, P, 3, 0.6), { tone: "mid", inner: Ln(k.sideSeam(MANIFOLD, 12, P, 3), { tone: "faint" }) });
  const screws = k.corners(MANIFOLD, 5);
  svg += Ln(screws.map(([x, y]) => k.ring(x, y, 2.2, MAN_H, P, 12)).join(""), { tone: "lo" }) + Dots(screws.map(([x, y]) => at([x, y, MAN_H])), { size: 0.45 });
  for (const oil of OIL) {
    const py = oil.reach * Math.cos(oil.deg * DEG);
    const F = G.frameOf([oil.s, py, 0], [0, 0, 1], [1, 0, 0], [0, 1, 0]);
    svg += S(G.disc(MAN_H, MAN_H + 4, 11, F, P, { bevel: 0.3 }), { tone: "mid" });
    shapes.push(discShape(F, MAN_H, MAN_H + 4, 11, { name: "racire.port", owner: "racire.manifold" }));
    svg += S(G.prismOf(F, hexagon(9.4), MAN_H + 4, MAN_H + 10, P), { tone: "hi" }) + S(G.disc(MAN_H + 10, MAN_H + 16, 7.6, F, P), { tone: "hi" });
    shapes.push(record(A.prism(F, hexagon(9.4), MAN_H + 4, MAN_H + 10, { name: "racire.port-hex", owner: "racire.manifold" })), discShape(F, MAN_H + 10, MAN_H + 16, 7.6, { name: "racire.port-nipple", owner: "racire.manifold" }));
    oil.port = [oil.s, py, MAN_H + 16];
  }
  put("racire", [-10, 222, 20], svg, { name: "racire.manifold", shapes });
  // fittings on the housing pads
  for (const oil of OIL) {
    const F = oil.F;
    const fit = S(G.prismOf(F, hexagon(9.6), 171, 178, P), { tone: "hi" }) + S(G.disc(178, 184, 7.6, F, P), { tone: "hi" });
    put("racire", G.pointOf(F, 178, 0, 0), fit, { name: `racire.fitting-${oil.name}`, shapes: [record(A.prism(F, hexagon(9.6), 171, 178, { name: "racire.fitting", owner: `racire.fitting-${oil.name}` })), discShape(F, 178, 184, 7.6, { name: "racire.nipple", owner: `racire.fitting-${oil.name}` })] });
    oil.start = G.pointOf(F, 184, 0, 0);
    oil.out = G.pointOf(F, oil.reach, 0, 0);
  }
  // braided hoses: out along the fitting axis, across to the manifold line, down onto the port
  const FERRULE = 9;
  for (const oil of OIL) {
    const id = `racire.hose-${oil.name}`;
    const control = [oil.start, oil.out, [oil.s, oil.out[1], oil.port[2]]];
    const route = G.fillet(control, 22, 14, { P, tube: HOSE_R });
    const total = G.pathLength(route);
    const gaps = [[0, FERRULE], [total - FERRULE, total]];
    R.route(id, route, HOSE_R, { owner: id, limp: true, gaps, rims: [HOSE_R, HOSE_R], piece: "racire", move: RIDES.fix, ride: "fix" });
    tubePieces(route, HOSE_R, P, { maxLength: 22, spacing: 1.4, gaps, rings: { pitch: 2.6, twist: 1.2, cross: true, fade: [0.1, 0.55] } }).forEach((part, index) =>
      put("racire", part.mid, tubeSvg(part, { tone: "mid" }), { name: `${id}:${index}`, shapes: [A.tube(part.points, part.radii)] }),
    );
    for (const [along, sign] of [[FERRULE / 2, 1], [total - FERRULE / 2, -1]]) {
      const F = G.frameAlong(G.pointAlong(route, along), G.tangentAlong(route, along));
      const fid = `${id}.ferrule`;
      put("racire", F.o, S(G.disc(-FERRULE / 2, FERRULE / 2, 8.6, F, P, { bevel: 0.3 }), { tone: "hi", inner: Ln(G.arcOf(F, 0, 8.6, P), { tone: "faint" }) }), { name: nameFor(fid), bias: 0.1, shapes: [discShape(F, -FERRULE / 2, FERRULE / 2, 8.6, { name: fid, owner: id })] });
    }
  }
}

// ---------------------------------------------------------------- settle, emit
const DEPTH_STATES = QUICK ? [0, 1, ...A.prefixStates(STAGGER)] : A.explodeStates(STAGGER, SPRING, { stride: 12 }).depth;
console.log("depth states", DEPTH_STATES.length);
console.time("settle");
A.settle(R, P, { states: DEPTH_STATES, step: 0.5 });
console.timeEnd("settle");
R.items.sort((a, b) => a.key - b.key);
const attr = (data) => Object.entries(data ?? {}).map(([key, value]) => ` data-${key}="${value}"`).join("");
const groupsSvg = R.items.map((item, index) => {
  const [mx, my, mz] = item.move;
  return `<g class="it" data-piece="${item.piece}"${item.ride !== item.piece ? ` data-ride="${item.ride}"` : ""} data-k="${item.key.toFixed(2)}" data-m="${mx},${my},${mz}" data-i="${index}"${attr(item.data)}>${item.svg}</g>`;
});

const unit = (vector) => {
  const o = at([0, 0, 0]);
  const p = at(vector);
  return [p[0] - o[0], p[1] - o[1]];
};
const peak = envelope(baseRpm("peak"), "peak");
const LABEL = `Motorul cu flux axial YASA YM720 pe un banc de montaj: carcasa turnată cu flanșa de montaj de Ø${YM720.diameter} mm stă pe două tălpi; în ea, statorul din 18 segmente de material magnetic moale, fiecare cu bobina lui, între două discuri rotorice cu câte ${MODEL.magnetsPerRotor} de magneți; capacul din față cu capătul canelat de ieșire, capacul din spate cu rezolverul, cutia de borne U/V/W deasupra și două furtunuri de ulei spre blocul distribuitor de pe banc.`;
const backSvg = k.figureSvg({ width: W, height: H, label: LABEL, body: back, className: "ym-back" });
const frontSvg = `<svg xmlns="http://www.w3.org/2000/svg" class="iso-svg ym-front" viewBox="0 0 ${W} ${H}" aria-hidden="true"><g class="ym-motor">${groupsSvg.join("")}</g></svg>`;
const DATA = {
  W,
  H,
  V,
  EX: unit([1, 0, 0]),
  EY: unit([0, 1, 0]),
  EZ: unit([0, 0, 1]),
  rides: RIDES,
  stagger: STAGGER,
  spring: SPRING,
  order: ORDER,
  names: PIECES,
  spline: SPLINE_SVG,
  splineStep: TAU / SPLINES / SPLINE_FRAMES,
  mark: { c: at(ax(GEOM.stubEnd)), r: 13 },
};

const PARTS = ORDER.map((id, index) => `<button type="button" class="ym-part" data-part="${id}"><span class="ym-num">${String(index + 1).padStart(2, "0")}</span>${PIECES[id]}</button>`).join("");
const corners = `<div class="iso-plate-corners" aria-hidden="true"><span class="iso-plate-corner" data-corner="fig">Fig 1</span><span class="iso-plate-corner" data-corner="title">YASA YM720 · flux axial</span><span class="iso-plate-corner" data-corner="readout" data-readout>${SAY.rest}</span></div>`;
const controls = `<div class="ym-controls"><span class="ym-hint">Treceți cu mouse-ul ca să-l desfaceți</span><span class="ym-keys">↑↓ turația · C regimul</span><span class="ym-live" aria-live="polite" data-live></span></div>`;
const stage = `<div class="ym-stage" tabindex="0" role="slider" aria-label="Motorul YASA YM720 pe banc. Treceți cu mouse-ul sau folosiți săgețile stânga și dreapta ca să-l desfaceți pe subansambluri; săgețile sus și jos schimbă turația motorului asamblat; tasta C schimbă regimul între vârf și continuu; Spațiu desface sau asamblează; Escape îl asamblează la loc." aria-valuemin="0" aria-valuemax="${ORDER.length}" aria-valuenow="0" aria-valuetext="Asamblat, oprit">${backSvg}${frontSvg}</div>`;
const caption =
  `Motor sincron cu magneți permanenți și flux axial, topologie YASA („yokeless and segmented armature”): un singur stator fără jug, din ${GEOM.slots} segmente de material magnetic moale (SMC), fiecare cu bobina ei concentrată, turnate în rășină în carcasă, între două discuri rotorice cu magneți de suprafață; fluxul trece axial dintr-un rotor în celălalt prin fiecare dinte. ` +
  `Date YASA: ${ro(YM720.peakPower / 1000)} kW și ${ro(YM720.peakTorque)} N·m vârf (${YM720.peakSeconds} s), ${ro(YM720.contPower / 1000)} kW și ${ro(YM720.contTorque)} N·m continuu, ${ro(YM720.maxRpm)} rot/min, clasa ${YM720.voltage[0]}–${YM720.voltage[1]} V, ${YM720.mass} kg, Ø${YM720.diameter} × ${YM720.length} mm, răcit cu ulei dielectric. ` +
  `Cititorul urmează anvelopa T = min(Tmax, Pmax/ω): cuplul de vârf ține până la ${ro(Math.round(baseRpm("peak")))} rot/min, apoi puterea rămâne ${ro(peak.power / 1000)} kW. ` +
  `Ipotezele proiectului: p = ${MODEL.p} perechi de poli (${MODEL.magnetsPerRotor} de magneți pe disc, nepublicat), Rs = ${ro(MODEL.Rs * 1000, 1)} mΩ, Ld = Lq = ${ro(MODEL.Ld * 1e6)} µH, ψ = ${ro(MODEL.psi, 3)} Wb, Kt = 1,5·p·ψ = ${ro(MODEL.Kt, 2)} N·m/A, deci ${ro(YM720.peakTorque)} N·m cer Iq = ${ro(MODEL.Imax)} A. ` +
  `Numărul de segmente (18), cotele interioare, rulmenții în butucul statorului, rezolverul de tip disc și capătul canelat sunt alese plauzibil, nepublicate; capătul canelat nu intră în cei ${YM720.length} mm.`;
const body = `<figure class="iso-figure ym"><div class="iso-plate">${corners}${stage}${controls}</div><figcaption class="iso-legend"><span class="ym-parts">${PARTS}</span><span class="iso-caption">${caption}</span></figcaption></figure>`;

const strip = (text) => text.replace(/^export /gm, "");
const CSS = readFileSync(join(HERE, "motor-ym720.css"), "utf8");
const MODEL_SRC = strip(readFileSync(join(HERE, "model.mjs"), "utf8"));
const LIVE = readFileSync(join(HERE, "live.js"), "utf8").replace("__DATA__", JSON.stringify(DATA));
for (const theme of ["dark", "light"]) {
  const page = k
    .pageHtml({ title: "YASA YM720", theme, body: `<style>${CSS}</style>${body}`, script: kitScript() + MODEL_SRC + LIVE, width: 1000 })
    .replace('<html lang="en">', '<html lang="ro">');
  const name = theme === "light" ? "motor-ym720-light.html" : "motor-ym720.html";
  writeFileSync(join(HERE, name), page);
  console.log("wrote", name, `${(page.length / 1024).toFixed(0)} KB`, `${R.items.length} items`, `${R.solids.length} solids`);
}

A.auditOrExit(R, P, { crowd: [] });
