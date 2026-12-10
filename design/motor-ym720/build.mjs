// Fig: YASA YM720 pe un banc de montaj, desfăcut pe subansambluri.
// node build.mjs            → motor-ym720.html și motor-ym720-light.html
// node build.mjs --audit    → în plus, auditul geometriei (kit/audit.mjs)
// node build.mjs --quick    → ordinea de adâncime doar pe stările de capăt (pentru iterații)
//
// Obiectul: motorul e prins de flanșa de montaj Ø345 cu două console pe banc; trecând cu mouse-ul,
// capacele, rotoarele și capacul cutiei de borne ies pe direcția lor reală de demontare (de-a lungul
// axei, capacul de borne în sus), iar statorul cu cele 18 segmente rămâne în carcasă. Arborele de
// ieșire e înșurubat prin jugul rotorului din față în flanșa arborelui central și pleacă cu rotorul;
// capacul din față alunecă peste el. Asamblat, canelura interioară se rotește, iar cititorul arată
// turația, cuplul și puterea din anvelopa T = min(Tmax, Pmax/ω) a modelului.
//
// Lista de piese (grupate):
//  banc (stand): placă de bază 24 mm pe 6 picioare, 2 canale T închise, riglă pe muchia din față,
//    plăcuță de identificare, 4 șuruburi de colț; 2 console de flanșă (talpă, inimă, 2 nervuri,
//    2 șuruburi în canalele T), prinse cu câte un șurub în găurile flanșei
//  carcasă (static): manta turnată cu 4 nervuri, flanșa de montaj Ø345 cu 12 găuri, soclul cutiei
//    de borne cu conectorul HV (3 pini), 2 bosaje pentru ulei, urechea de ridicare
//  stator (în carcasă): 18 segmente SMC, fiecare cu talpă polară și bobină concentrată (prisme),
//    rășina de etanșare adâncită între ele, butucul
//  arbore: capac de rulment cu 6 șuruburi, gâtul și flanșa cu 6 găuri filetate, flanșa din spate;
//    arborele de ieșire (flanșă, 6 șuruburi, corp, canelura interioară cu 24 de dinți, semn)
//  rotor față: jug de oțel, 20 de magneți, bandaj, 6 buzunare de ușurare, 10 găuri de echilibrare
//  rotor spate: jug, 20 de magneți N/S, bandaj, rotorul rezolverului, 6 găuri, 6 buzunare
//  capac față: cupă turnată cu umăr, 8 nervuri radiale, 16 șuruburi, bosajul cu simering
//  capac spate: placă, prag de centrare, 16 găuri, statorul rezolverului cu 12 bobine, conector de semnal
//  borne: bloc izolator cu 2 caneluri, 3 bare U/V/W, 6 piulițe pe prezoane, 3 treceri izolate cu
//    conductoare spre conector, capac cu 4 șuruburi
//  răcire: 2 racorduri hexagonale cu niplu, 2 furtunuri cu tresă și 4 manșoane, bloc distribuitor
//    cu 2 bosaje și 4 șuruburi

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../kit/iso-kit.mjs";
import * as G from "../kit/lathe.mjs";
import { tubePieces, tubeSvg } from "../kit/tube.mjs";
import * as A from "../kit/audit.mjs";
import { kitScript, modelScript } from "../scripts/inline-kit.mjs";
import { potriveste } from "../kit/rezultate.mjs";
import { YM720, MODEL, GEOM, sayings, ro, phaseOf, baseRpm, envelope } from "./model.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const QUICK = process.argv.includes("--quick");
const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const SAY = sayings();

// ---------------------------------------------------------------- world (mm)
const W = 960;
const H = 800;
const AZIMUTH = 40;
const ELEVATION = 30;
const ZC = GEOM.axisZ;
const AX = G.frameOf([0, 0, ZC], [1, 0, 0], [0, 1, 0], [0, 0, 1]); // unghiul 0 spre +y, 90° spre +z
const ax = (s, r = 0, deg = 0) => G.pointOf(AX, s, r, deg * DEG);
const radial = (deg) => [0, Math.cos(deg * DEG), Math.sin(deg * DEG)];

const S1 = GEOM.stator; // 27: fețele tălpilor polare și ale carcasei
const MAG0 = S1 + GEOM.gap; // 28
const MAG1 = MAG0 + GEOM.magnet; // 34
const YOKE1 = MAG1 + GEOM.yoke; // 42
const BED = { x: -140, y: -200, w: 280, d: 455, r: 10 };
const BED_H = 24;
const FOOT_H = 8;
const BOX = { x: -46, y: -40, w: 38, d: 80, r: 2 }; // soclul cutiei de borne, în plan
const BOX_Z = [356, 382];
const LID_H = 24;
const OIL = [
  { name: "intrare", s: -21, deg: -5, reach: 223 },
  { name: "iesire", s: 4, deg: -25, reach: 245 },
];
const OIL_PAD = 11;
const MANIFOLD = { x: -42, y: 204, w: 64, d: 36, r: 3 };
const MAN_H = 40;
// mounting brackets: under the flange holes at 225° and 315° (12 holes at 15° + 30°·i)
const MOUNT = [225, 315].map((deg) => ({ deg, y: GEOM.mountHole * Math.cos(deg * DEG), z: ZC + GEOM.mountHole * Math.sin(deg * DEG) }));
const WEB = [9, 19]; // the bracket web stands behind the flange's rear face (s = 19)

// Assemblies: `ride` names the spring that moves an item; `piece` the assembly it highlights with.
const RIDES = {
  lid: [0, 0, 60],
  capacF: [200, 0, 0],
  capacS: [-230, 0, 0],
  rotorF: [105, 0, 0],
  rotorS: [-140, 0, 0],
  fix: [0, 0, 0],
};
const STAGGER = ["lid", "capacF", "capacS", "rotorF", "rotorS", "fix"];
const SPRING = { stagger: 0.035, stiffness: 64, damping: 14.2, substeps: 4 };
const PIECES = {
  capacF: "Capac față cu simering",
  rotorF: "Rotor față",
  stator: "Stator: 18 segmente cu bobine",
  carcasa: "Carcasă și flanșă de montaj",
  arbore: "Arbore, rulmenți și ieșire canelată",
  rotorS: "Rotor spate",
  capacS: "Capac spate și rezolver",
  borne: "Cutie de borne U/V/W",
  racire: "Răcire cu ulei",
  stand: "Banc și console de flanșă",
};
const ORDER = ["capacF", "rotorF", "stator", "carcasa", "arbore", "rotorS", "capacS", "borne", "racire"];

// ---------------------------------------------------------------- camera
const extent = [];
const moved = (p, m) => [p[0] + m[0], p[1] + m[1], p[2] + m[2]];
extent.push(...k.boxCorners(BED, -BED_H - FOOT_H, 0));
for (const [s, r, m] of [
  [GEOM.rearFace, 172.5, RIDES.capacS],
  [GEOM.rearJoint, 172.5, RIDES.capacS],
  [S1, 172.5, RIDES.capacF],
  [GEOM.boss, 172.5, RIDES.capacF],
  [GEOM.rearFace, 172.5, [0, 0, 0]],
  [GEOM.boss, 172.5, [0, 0, 0]],
])
  for (let a = 0; a < 360; a += 10) extent.push(moved(ax(s, r, a), m));
extent.push(moved([BOX.x, BOX.y, BOX_Z[1] + LID_H], RIDES.lid), moved([BOX.x + BOX.w, BOX.y + BOX.d, BOX_Z[1] + LID_H], RIDES.lid));
const P = k.fitProjection(extent, W, H, { pad: 14, azimuth: AZIMUTH, elevation: ELEVATION });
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
const BED_FEET = [...k.corners(BED, 28), [BED.x + 28, BED.y + BED.d / 2], [BED.x + BED.w - 28, BED.y + BED.d / 2]];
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
// two T-slots along the axis, under the bracket feet: closed outlines
for (const { y } of MOUNT) {
  const slot = { x: BED.x + 26, y: y - 5, w: BED.w - 70, d: 10, r: 4 };
  back.push(shadeFill(k.planOutline(slot, 0, P, 4), 0) + Ln(k.planOutline(slot, 0, P, 4), { tone: "lo" }) + Ln(k.planOutline(k.insetPlan(slot, 2.4), -0.01, P, 4), { tone: "faint" }));
}
// ruler strip along the front (+x) edge: 10 mm ticks, a major every 50
const RULER = { x: BED.x + BED.w - 18, y: BED.y + 26, w: 8, d: BED.d - 52, r: 1 };
back.push(S(k.slabOf(RULER, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
record(A.slab(RULER, 0, 0.6, { name: "stand.ruler" }));
const TICKS = k.topTicks(RULER.y + 5, RULER.y + RULER.d - 5, 10, 5, RULER.x + 0.8, 0.6, [2.4, 4.4], P, "y");
back.push(Ln(TICKS.minor, { tone: "lo" }), Ln(TICKS.major, { tone: "mid" }));
back.push(Dots([at([RULER.x + 4, RULER.y + 2.5, 0.6]), at([RULER.x + 4, RULER.y + RULER.d - 2.5, 0.6])], { size: 0.45 }));
// identification plate with the one engraved label
const PLATE = { x: 30, y: 176, w: 84, d: 40, r: 2 };
back.push(S(k.slabOf(PLATE, 0, 1, P, 4), { tone: "lo" }));
record(A.slab(PLATE, 0, 1, { name: "stand.plate" }));
back.push(Ln(k.planOutline(k.insetPlan(PLATE, 2.2), 1, P, 4), { tone: "faint" }));
back.push(k.faceTextSvg(k.topMatrix([PLATE.x + 8, PLATE.y + 14], 1, P, "x"), "YASA YM720", { size: 7.4, tone: "lo" }));
back.push(Ln([0, 1, 2].map((i) => k.lineOnTop([PLATE.x + 8, PLATE.y + 21 + i * 6], [PLATE.x + PLATE.w - 10 - i * 14, PLATE.y + 21 + i * 6], 1, P)).join(""), { tone: "lo", free: true }));
back.push(Dots(k.corners(PLATE, 3.6).map(([x, y]) => at([x, y, 1])), { size: 0.45 }));

// ---------------------------------------------------------------- housing, stator and hub: one static item
// The stator is potted into the housing, so they are one rigid body: one drawn item with its own
// back-to-front order (shell → stator recess with its 18 segments → box socket and HV connector →
// oil pads → lifting eye), and inner groups that light up separately (data-part).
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
const POT = GEOM.potting;
const COIL_TOP = GEOM.coilTop;
const HOUSING = [[GEOM.rearJoint, GEOM.boreR], ...OUTER, [S1, GEOM.boreR], [POT, GEOM.boreR], [POT, GEOM.hubR], [S1, GEOM.hubR], [S1, GEOM.shaftR], [-S1, GEOM.shaftR], [-S1, GEOM.boreR]];
const SLOT = TAU / GEOM.slots;
const COIL = { in: 101.5, out: 155.5, half: SLOT / 2 - 0.9 * DEG };
const SHOE = { in: GEOM.shoeIn + 4, out: GEOM.shoeOut - 4, half: SLOT / 2 - 3.4 * DEG };
// angle of tooth k: tooth 0 straight up (+z), counting toward +y
const toothAt = (kk) => Math.PI / 2 - kk * SLOT;
const HV = { x: -27, z: 368 }; // HV connector on the socket's +y wall
{
  const parts = { carcasa: [], stator: [], borne: [] };
  const shapes = [];
  const owner = "carcasa.body";
  // the shell: outer profile closed to the axis, shaded smoothly round the mantle
  const shell = G.solidOf(OUTER, AX, P, { bevel: 0, smooth: true });
  const holeAt = (i) => G.frameOf(ax(S1, GEOM.mountHole, i * 30 + 15), AX.a, AX.u, AX.v);
  const mountHoles = Array.from({ length: 12 }, (_, i) => G.circleOf(holeAt(i), 0, 2.9, P, 16)).join("");
  // the two bracket bolts show as their ends in the holes at 225° and 315°
  const boltEnds = Dots(MOUNT.map(({ deg }) => at(ax(S1, GEOM.mountHole, deg))), { size: 0.9, tone: "mid" });
  parts.carcasa.push(S(shell, { tone: "mid" }) + `<path class="iso-shade" data-shade="0" d="${mountHoles}"/>` + Ln(mountHoles, { tone: "lo" }) + boltEnds);
  shapes.push(record(A.body(AX, HOUSING, { name: "carcasa.body", owner })));
  // the stator recess: everything inside the bore is seen through the opening at s = S1
  const opening = G.circleOf(AX, S1, GEOM.boreR, P, 160);
  const statorSvg = [];
  statorSvg.push(`<clipPath id="ym-recess"><path d="${opening}"/></clipPath>`);
  statorSvg.push(`<path class="iso-shade" data-shade="1" d="${opening}"/>`); // the lip's inner wall
  statorSvg.push('<g clip-path="url(#ym-recess)">');
  statorSvg.push(`<path class="iso-shade" data-shade="0" fill-rule="evenodd" d="${G.circleOf(AX, POT, GEOM.boreR, P, 160) + G.circleOf(AX, POT, GEOM.hubR, P, 120)}"/>`);
  // 18 segments: a coil band (s POT..COIL_TOP) round each tooth, the SMC pole shoe standing 2 mm proud
  const segments = Array.from({ length: GEOM.slots }, (_, kk) => kk).map((kk) => {
    const t = toothAt(kk);
    const coilPoly = sector(COIL.in, COIL.out, t - COIL.half, t + COIL.half, 10);
    const shoePoly = sector(SHOE.in, SHOE.out, t - SHOE.half, t + SHOE.half, 8);
    shapes.push(record(A.prism(AX, coilPoly, POT, COIL_TOP, { name: "stator.coil", owner })));
    shapes.push(record(A.prism(AX, shoePoly, POT, S1, { name: "stator.shoe", owner })));
    const coilTop = faceLoop(AX, COIL_TOP, coilPoly.map(([x, y]) => [Math.hypot(x, y), Math.atan2(y, x)]));
    const shoeTop = faceLoop(AX, S1, shoePoly.map(([x, y]) => [Math.hypot(x, y), Math.atan2(y, x)]));
    const turns = [0.36, 0.7].map((f) => sectorLoop(AX, COIL_TOP, COIL.in + (SHOE.in - COIL.in) * f, COIL.out - (COIL.out - SHOE.out) * f, t - COIL.half + (COIL.half - SHOE.half) * f, t + COIL.half - (COIL.half - SHOE.half) * f)).join("");
    const svg =
      `<g data-g="${phaseOf(kk)}">` +
      S(G.prismOf(AX, coilPoly, POT, COIL_TOP, P), { tone: "mid", crease: "lo" }) +
      shadeFill(coilTop, 2) + Ln(turns, { tone: "lo" }) +
      S(G.prismOf(AX, shoePoly, COIL_TOP - 0.01, S1, P), { tone: "hi", crease: "lo" }) +
      `<path class="iso-top" d="${shoeTop}"/>` + Ln(shoeTop, { tone: "hi" }) +
      "</g>";
    return { depth: G.dot3(ax(COIL_TOP, 128, t / DEG), V), svg };
  });
  segments.sort((a, b) => a.depth - b.depth);
  statorSvg.push(...segments.map((x) => x.svg));
  // the hub stands up through the potting to the shoe plane
  statorSvg.push(S(G.disc(POT, S1, GEOM.hubR, AX, P, { bevel: 0.4 }), { tone: "mid" }));
  statorSvg.push("</g>");
  statorSvg.push(Ln(opening, { tone: "lo" }));
  parts.stator.push(statorSvg.join(""));
  // hub face: seal of the front bearing between the shaft neck and the cap
  parts.stator.push(Ln(G.circleOf(AX, S1, 72, P) + G.circleOf(AX, S1, 90, P), { tone: "faint" }));
  // terminal-box socket on top, its base buried in the shell, with the HV connector on its +y wall
  const sock = S(k.slabOf(BOX, BOX_Z[0], BOX_Z[1] - BOX_Z[0], P, 3, 0.6), { tone: "mid", inner: Ln(k.sideSeam(BOX, BOX_Z[0] + 12, P, 3), { tone: "faint" }) });
  parts.borne.push(sock + Ln(k.planOutline(k.insetPlan(BOX, 3), BOX_Z[1], P, 3), { tone: "faint" }));
  shapes.push(record(A.slab(BOX, BOX_Z[0], BOX_Z[1] - BOX_Z[0], { name: "carcasa.box", owner }, 3)));
  {
    const HF = G.frameOf([HV.x, BOX.y + BOX.d, HV.z], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
    let svg = S(G.disc(0, 4, 10, HF, P, { bevel: 0.3 }), { tone: "mid" }) + S(G.disc(4, 9, 8.4, HF, P), { tone: "hi" }) + Faded(G.ribsOf(HF, 4.6, 8.4, 8.4, 22, P, { fade: [0.1, 0.55], seams: true }), { tone: "lo" });
    const pins = [0, 1, 2].map((i) => G.circleOf(G.frameOf(G.pointOf(HF, 9, 3.6, (i * TAU) / 3 + Math.PI / 2), HF.a, HF.u, HF.v), 0, 1.2, P, 12)).join("");
    svg += voidFill(pins) + Ln(pins + G.circleOf(HF, 9, 6.4, P, 32), { tone: "lo" });
    parts.borne.push(svg);
    shapes.push(discShape(HF, 0, 4, 10, { name: "borne.hv", owner }), discShape(HF, 4, 9, 8.4, { name: "borne.hv", owner }));
  }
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
    `<g data-part="carcasa">${parts.carcasa[0]}</g>` +
    `<g data-part="stator">${parts.stator.join("")}</g>` +
    `<g data-part="borne">${parts.borne.join("")}</g>` +
    `<g data-part="carcasa">${parts.carcasa.slice(1).join("")}</g>`;
  put("carcasa", ax(-10), svg, { name: "carcasa.body", shapes, data: { multi: "" } });
}

// ---------------------------------------------------------------- flange brackets on the bench
// Two cast angle brackets: a foot in a T-slot, a web behind the flange (its top cut on a chord
// 2 mm clear of the shell), two gussets in front, and one bolt through the flange hole above.
for (const mount of MOUNT) {
  const yc = mount.y;
  const out = Math.sign(yc);
  const shapes = [];
  const owner = "stand.bracket";
  const foot = { x: -24, y: yc - 20, w: 58, d: 40, r: 2 };
  let svg = S(k.slabOf(foot, 0, 10, P, 3, 0.6), { tone: "mid", inner: Ln(k.sideSeam(foot, 5, P, 3), { tone: "faint" }) });
  shapes.push(record(A.slab(foot, 0, 10, { name: owner, owner }, 3)));
  const bolt = (x) => {
    const hex = hexagon(4.2).map(([u, v]) => [x + u, yc + v]);
    shapes.push(record(A.extruded(hex, 10, 3.4, { name: "stand.bracket-bolt", owner })));
    return S(k.extrude(hex, 10, 3.4, P, { bevel: 0.25 }), { tone: "hi" }) + Ln(k.ring(x, yc, 2.2, 13.4, P, 12), { tone: "faint" });
  };
  svg += bolt(-15);
  const topZ = (y) => ZC - Math.sqrt(165.5 ** 2 - y * y);
  const yIn = yc - out * 14;
  const yOut = yc + out * 14;
  const FX = G.frameOf([0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const web = [[yIn, 10], [yOut, 10], [yOut, topZ(yOut)], [yIn, topZ(yIn)]];
  if (out < 0) web.reverse();
  svg += S(G.prismOf(FX, web, WEB[0], WEB[1], P), { tone: "mid", crease: "lo" });
  shapes.push(record(A.prism(FX, web, WEB[0], WEB[1], { name: owner, owner })));
  const gusset = (dy) => {
    const FG = G.frameOf([0, yc + dy, 0], [0, 1, 0], [0, 0, 1], [1, 0, 0]);
    const tri = [[10, WEB[1]], [52, WEB[1]], [10, 34]];
    shapes.push(record(A.prism(FG, tri, -2, 2, { name: owner, owner })));
    return S(G.prismOf(FG, tri, -2, 2, P), { tone: "mid", crease: "lo" });
  };
  svg += gusset(-9) + bolt(29) + gusset(9);
  R.put({ piece: "stand", ride: "fix", at: [14, yc, 40], svg, move: RIDES.fix, shapes, name: nameFor("stand.bracket") });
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
    // the output shaft's flange (r 50) covers the middle; the six bolts are drawn on it
    parts.push(S(yoke, { tone: "hi", inner: "" }) + shadeFill(pockets, 1) + Ln(pockets, { tone: "lo" }) + shadeFill(balance, 0) + Ln(balance, { tone: "lo" }) + Ln(G.circleOf(AX, sy1, 102, P), { tone: "faint" }));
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

// ---------------------------------------------------------------- the output shaft: bolted through the front rotor
// Its flange clamps the front rotor's yoke to the shaft flange with six bolts, so the torque of both
// rotors reaches it; it runs through the seal in the cover boss and ends flush with the boss face,
// where the internal spline (24 teeth) is cut into it. It leaves with the front rotor.
const OUT = { flange: [YOKE1, YOKE1 + 4], end: GEOM.boss, r: GEOM.outR };
const SPLINE_TEETH = 24;
// the internal spline as one closed outline in the end face's own (u, v) mm, turned by a matrix live
const SPLINE_D = (() => {
  const pts = [];
  for (let i = 0; i < SPLINE_TEETH; i++) {
    const t = (i / SPLINE_TEETH) * TAU;
    const w = TAU / SPLINE_TEETH;
    for (const [f, r] of [[0.05, GEOM.splineOut], [0.3, GEOM.splineIn], [0.7, GEOM.splineIn], [0.95, GEOM.splineOut]]) pts.push([r * Math.cos(t + f * w), r * Math.sin(t + f * w)]);
  }
  return "M" + pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L") + "Z";
})();
const END_C = at(ax(OUT.end));
const EYv = ((p) => [p[0] - END_C[0], p[1] - END_C[1]])(at(ax(OUT.end, 1, 0)));
const EZv = ((p) => [p[0] - END_C[0], p[1] - END_C[1]])(at(ax(OUT.end, 1, 90)));
const splineMatrix = (th) => {
  const c = Math.cos(th);
  const n = Math.sin(th);
  const a = [c * EYv[0] + n * EZv[0], c * EYv[1] + n * EZv[1]];
  const b = [-n * EYv[0] + c * EZv[0], -n * EYv[1] + c * EZv[1]];
  return `matrix(${[...a, ...b, ...END_C].map((v) => v.toFixed(4)).join(" ")})`;
};
{
  const shapes = [];
  const owner = "arbore.output";
  const parts = [];
  parts.push(S(G.disc(OUT.flange[0], OUT.flange[1], GEOM.flangeR, AX, P, { bevel: 0.4 }), { tone: "hi", inner: Ln(G.arcOf(AX, OUT.flange[0] + 2, GEOM.flangeR, P), { tone: "faint" }) }));
  shapes.push(discShape(AX, OUT.flange[0], OUT.flange[1], GEOM.flangeR, { name: "arbore.output-flange", owner }));
  const bolts = [];
  for (let i = 0; i < 6; i++) {
    const head = screwHead(AX, OUT.flange[1], 40, i * (TAU / 6), 4.2, 3.2);
    bolts.push({ depth: G.dot3(ax(OUT.flange[1], 40, i * 60), V), svg: head.svg });
    shapes.push(head.shape({ name: "arbore.output-bolt", owner }));
  }
  bolts.sort((a, b) => a.depth - b.depth);
  // bolts on the far side go under the shaft body, the near ones over it
  const body = S(G.disc(OUT.flange[1], OUT.end, OUT.r, AX, P), { tone: "hi", lit: true });
  const near = bolts.filter((x) => x.depth > G.dot3(ax(OUT.flange[1]), V));
  const far = bolts.filter((x) => x.depth <= G.dot3(ax(OUT.flange[1]), V));
  parts.push(...far.map((x) => x.svg), body, ...near.map((x) => x.svg));
  shapes.push(discShape(AX, OUT.flange[1], OUT.end, OUT.r, { name: "arbore.output-shaft", owner }));
  // the end face: chamfer ring, the internal spline (turned live) and a mark
  const markAt = at(ax(OUT.end, 19.5, 90));
  parts.push(
    Ln(G.circleOf(AX, OUT.end, OUT.r - 1.4, P), { tone: "faint" }) +
      `<g data-spline transform="${splineMatrix(0)}"><path class="ym-void" d="${SPLINE_D}"/><path class="iso-line" data-tone="lo" vector-effect="non-scaling-stroke" d="${SPLINE_D}"/></g>` +
      `<circle class="ym-mark" data-mark cx="${markAt[0].toFixed(1)}" cy="${markAt[1].toFixed(1)}" r="1.5"/>`,
  );
  put("arbore", ax(YOKE1 + 2), parts.join(""), { ride: "rotorF", name: owner, shapes });
}

// ---------------------------------------------------------------- front cover with the seal boss
const COVER_R = 161;
const SH0 = 46; // the shoulder starts here
const SH_DROP = 7;
const SH_L = GEOM.frontFace - SH0;
const FACE_R = COVER_R - SH_DROP; // 154
const BOSS_R = 46;
const shoulder = (s) => (s <= SH0 ? COVER_R : COVER_R - SH_DROP * ((s - SH0) / SH_L) ** 2);
const shoulderSlope = (s) => (s <= SH0 || s >= GEOM.frontFace ? (s >= GEOM.frontFace ? (-2 * SH_DROP) / SH_L : 0) : (-2 * SH_DROP * (s - SH0)) / (SH_L * SH_L));
const SHOULDER_PTS = Array.from({ length: 16 }, (_, i) => {
  const s = SH0 + (SH_L * i) / 15;
  return [s, shoulder(s), i < 15 ? 1 : 0];
});
{
  const owner = "capacF.cup";
  // the cup up to the flat face, open in the middle where the boss stands
  const meridian = [[S1, 0], [S1, 166.5], [31, 166.5], [31, COVER_R], ...SHOULDER_PTS, [GEOM.frontFace, BOSS_R]];
  const cup = G.lathe(meridian, AX, P, { hole: [GEOM.frontFace, BOSS_R], smooth: { slope: (s) => (s > 31 && s < GEOM.frontFace ? shoulderSlope(s) : 0), rows: 6 } });
  const shapes = [record(A.body(AX, [[S1, GEOM.boreR], [S1, 166.5], [31, 166.5], [31, COVER_R], ...SHOULDER_PTS.map(([s, r]) => [s, r]), [GEOM.frontFace, BOSS_R], [GEOM.boss, BOSS_R], [GEOM.boss, GEOM.sealR], [GEOM.coverIn, GEOM.sealR], [GEOM.coverIn, GEOM.boreR]], { name: owner, owner }))];
  const screws = [];
  // a screw on the far half of the rim step is behind the cup's body: its line of sight passes
  // within the body's radius before it clears the face, so only the near ones are drawn
  const clear = (t) => {
    let least = Infinity;
    for (let tau = 0; tau <= (GEOM.frontFace - 31) / V[0]; tau += 0.5) {
      const p = G.add3(ax(31, 163.8, t / DEG), G.mul3(V, tau));
      least = Math.min(least, Math.hypot(p[1], p[2] - ZC));
    }
    return least;
  };
  for (let i = 0; i < 16; i++) {
    const t = i * (TAU / 16) + TAU / 32;
    const head = screwHead(AX, 31, 163.8, t, 1.9, 1.6);
    if (clear(t) > COVER_R + 2.1) screws.push({ depth: G.dot3(ax(31, 163.8, t / DEG), V), svg: head.svg });
    shapes.push(head.shape({ name: "capacF.screw", owner }));
  }
  screws.sort((a, b) => a.depth - b.depth);
  // the flat face takes a lighter tone than its facet bucket, so the subject's largest face reads in dark
  const faceTone = `<path class="ym-face" fill-rule="evenodd" d="${G.circleOf(AX, GEOM.frontFace, FACE_R, P, 160) + G.circleOf(AX, GEOM.frontFace, BOSS_R, P, 80)}"/>`;
  // eight cast radial ribs and the boss, painted far to near
  const stack = [];
  for (let i = 0; i < 8; i++) {
    const t = i * (TAU / 8) + TAU / 16;
    const c = Math.cos(t);
    const sn = Math.sin(t);
    const w = 3;
    const poly = [[52 * c - w * sn, 52 * sn + w * c], [138 * c - w * sn, 138 * sn + w * c], [140 * c, 140 * sn], [138 * c + w * sn, 138 * sn - w * c], [52 * c + w * sn, 52 * sn - w * c]];
    stack.push({ depth: G.dot3(ax(GEOM.frontFace, 95, t / DEG), V), svg: S(G.prismOf(AX, poly, GEOM.frontFace, GEOM.frontFace + 3, P), { tone: "mid" }) });
    shapes.push(record(A.prism(AX, poly, GEOM.frontFace, GEOM.frontFace + 3, { name: "capacF.rib", owner })));
  }
  const boss = SR(G.ringBand(GEOM.frontFace, GEOM.boss, GEOM.sealR, BOSS_R, AX, P, { hole: [GEOM.boss, GEOM.sealR], bevel: 0.4 }), { tone: "hi" });
  const bossFace = `<path class="ym-face" fill-rule="evenodd" d="${G.circleOf(AX, GEOM.boss, BOSS_R - 0.4, P, 80) + G.circleOf(AX, GEOM.boss, GEOM.sealR, P, 60)}"/>`;
  // the seal lip and its retaining ring on the boss face
  const seal = Ln(G.circleOf(AX, GEOM.boss, GEOM.sealR + 2.2, P, 60) + G.circleOf(AX, GEOM.boss, 34, P, 60), { tone: "faint" }) + Ln(G.circleOf(AX, GEOM.boss, GEOM.sealR, P, 60), { tone: "lo" });
  stack.push({ depth: G.dot3(ax(GEOM.frontFace), V) + 0.01, svg: boss + bossFace + seal });
  stack.sort((a, b) => a.depth - b.depth);
  const svg = SR(cup, { tone: "hi", inner: Ln(G.arcOf(AX, 40, COVER_R, P), { tone: "faint" }) }) + screws.map((x) => x.svg).join("") + faceTone + Ln(G.circleOf(AX, GEOM.frontFace, FACE_R - 0.3, P, 160), { tone: "lo" }) + stack.map((x) => x.svg).join("");
  put("capacF", ax(56), svg, { name: owner, shapes });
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

// ---------------------------------------------------------------- terminal box: block, busbars, leads, lid
// The stator's three phase leads come up through the block onto the inner studs (y −17); each bar's
// outer end sits on a lead that drops into an insulated bushing over the HV connector on the socket wall.
{
  const block = { x: -42, y: -29, w: 30, d: 58, r: 1.5 };
  const z0 = BOX_Z[1];
  const z1 = z0 + 8;
  const shapes = [record(A.slab(block, z0, 8, { name: "borne.block", owner: "borne.block" }, 3))];
  const grooves = Ln([-12, 12].map((y) => k.lineOnTop([block.x, y], [block.x + block.w, y], z1, P)).join(""), { tone: "faint" });
  const parts = [S(k.slabOf(block, z0, 8, P, 3, 0.4), { tone: "lo" }) + grooves];
  const LEAD_Y = 33.5;
  const bars = [-37, -27, -17].map((x, i) => {
    const plan = { x: x - 3, y: -24, w: 6, d: LEAD_Y + 1.5 + 24, r: 0.8 };
    // bushing on the socket top and the lead up to the bar's end
    let svg = `<g data-g="${"UVW"[i]}">` + S(k.cylinder(x, LEAD_Y, 2.4, z0, 3, P, 18), { tone: "lo" }) + S(k.cylinder(x, LEAD_Y, 1.3, z0 + 3, z1 - z0 - 3, P, 14), { tone: "hi" });
    shapes.push(record(A.cylinder(x, LEAD_Y, 2.4, z0, 3, { name: "borne.bushing", owner: "borne.block" })), record(A.cylinder(x, LEAD_Y, 1.3, z0 + 3, z1 - z0 - 3, { name: "borne.lead", owner: "borne.block" })));
    shapes.push(record(A.slab(plan, z1, 2, { name: "borne.bar", owner: "borne.block" }, 2)));
    svg += S(k.slabOf(plan, z1, 2, P, 2, 0.2), { tone: "hi" });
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
  const svg = lid + Ln(k.planOutline(k.insetPlan(BOX, 7), top, P, 3), { tone: "faint" }) + Ln(lidScrews.map(([x, y]) => k.ring(x, y, 1.9, top, P, 12)).join(""), { tone: "lo" }) + Dots(lidScrews.map(([x, y]) => at([x, y, top])), { size: 0.45 });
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
const LABEL = `Motorul cu flux axial YASA YM720 pe un banc de montaj, prins de flanșa de montaj de Ø${YM720.diameter} mm cu două console; în carcasă, statorul din 18 segmente de material magnetic moale, fiecare cu talpa polară și bobina lui, între două discuri rotorice cu câte ${MODEL.magnetsPerRotor} de magneți; arborele de ieșire cu canelură interioară e înșurubat prin rotorul din față în flanșa arborelui central și iese prin simeringul capacului din față; capacul din spate poartă rezolverul, cutia de borne U/V/W cu conectorul HV stă deasupra, iar două furtunuri de ulei merg spre blocul distribuitor de pe banc.`;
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
  end: { c: END_C, u: EYv, v: EZv },
  mark: { c: END_C, r: 19.5 },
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
  `Cuplul ambelor rotoare ajunge la ieșire prin flanșa arborelui central: cele 6 șuruburi strâng jugul rotorului din față între ea și flanșa arborelui de ieșire, care trece prin simeringul capacului și poartă canelura interioară la fața bosajului. ` +
  `Alese plauzibil, nepublicate: numărul de segmente (18), cotele interioare, rulmenții în butucul statorului, rezolverul de tip disc, arborele de ieșire cu canelură interioară, cutia de borne cu conectorul HV pe soclu și consolele de banc (YASA se montează pe flanșă). ` +
  `${YM720.length} mm măsoară de la fața capacului din spate la fața bosajului din față, cu arborele la nivel cu ea; radial, cutia de borne (până la ${ro(BOX_Z[1] + LID_H - ZC)} mm de axă), racordurile de ulei (${ro(184)} mm) și urechea de ridicare (${ro(188)} mm) ies din anvelopa de Ø${YM720.diameter} mm.`;
const body = `<figure class="iso-figure ym"><div class="iso-plate">${corners}${stage}${controls}</div><figcaption class="iso-legend"><span class="ym-parts">${PARTS}</span><span class="iso-caption">${caption}</span></figcaption></figure>`;

const CSS = readFileSync(join(HERE, "motor-ym720.css"), "utf8");
// verificare: K_t = 1,5 · p · ψ și I_max = M_max / K_t, ca în etapa 3
potriveste("K_t", 1.5 * MODEL.p * MODEL.psi, MODEL.Kt);
potriveste("I_max", YM720.peakTorque / MODEL.Kt, MODEL.Imax);
const MODEL_SRC = await modelScript(join(HERE, "model.mjs"));
const LIVE = readFileSync(join(HERE, "live.js"), "utf8").replace("__DATA__", JSON.stringify(DATA));
for (const theme of ["dark", "light"]) {
  const page = k
    .pageHtml({ title: "YASA YM720", theme, body: `<style>${CSS}</style>${body}`, script: kitScript() + MODEL_SRC + LIVE, width: 1000 })
    .replace('<html lang="en">', '<html lang="ro">');
  const name = theme === "light" ? "motor-ym720-light.html" : "motor-ym720.html";
  writeFileSync(join(HERE, name), page);
  console.log("wrote", name, `${(page.length / 1024).toFixed(0)} KB`, `${R.items.length} items`, `${R.solids.length} solids`);
}

// The output shaft is seen through the seal bore of the front cover: the cover is drawn over it with
// a real hole (evenodd), which no single painter's key can express, so the pair is excused by name.
A.auditOrExit(R, P, { crowd: [], allow: [["arbore.output*", "capacF.cup*"]] });
