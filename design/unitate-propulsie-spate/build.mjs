// Fig. — Unitatea de propulsie spate: YASA YM720 + reductor planetar 1:4 + invertor SiC (3 × CAB760M12HM3).
// node build.mjs [--light] [--audit] [--fast]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../kit/iso-kit.mjs";
import * as G from "../kit/lathe.mjs";
import { tubePieces, tubeSvg } from "../kit/tube.mjs";
import * as A from "../kit/audit.mjs";
import { kitScript, modelScript } from "../scripts/inline-kit.mjs";
import { REZ, potriveste } from "../kit/rezultate.mjs";
import * as M from "./model.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const THEME = process.argv.includes("--light") ? "light" : "dark";
const T0 = Date.now();
const DEG = Math.PI / 180;
const TAU = Math.PI * 2;
const ro = M.ro;
const GM = M.GEOM;
const ZA = GM.ZA;
const BR = M.BEARING;

// ------------------------------------------------------------------ explode (1 unitate = 1 mm)
// Piesele coaxiale (rotoare, capace, coroana, sateliții, ieșirea) se pot desface doar pe axă: o mișcare laterală
// ar trece coroana prin sateliți. Coroana e deschisă spre ieșire, deci dantura ei interioară se vede din față.
// Invertorul nu mai urcă în coloană: capacul pleacă spre dreapta, placa de comandă spre cititor.
const PIECES = {
  capacInv: { name: "Capacul invertorului", move: [240, -60, 50] },
  comanda: { name: "Placa de comandă", move: [0, 150, 45] },
  drivere: { name: `${M.INVERTER.modules} plăci de driver de poartă`, move: [0, 0, 55] },
  putere: { name: `Etajul de putere: ${M.INVERTER.modules} module SiC, DC-link, senzori, bare`, move: [0, 0, 40] },
  carcasaInv: { name: "Cuva invertorului + placa rece", move: [0, 0, 0] },
  capacS: { name: "Capacul spate + rulment + rezolver", move: [-250, 0, 0] },
  rotorS: { name: `Rotorul spate (${M.MOTOR_MODEL.magnets} de magneți)`, move: [-150, 0, 0] },
  carcasa: { name: `Carcasa + statorul cu ${M.MOTOR_MODEL.slots} segmente`, move: [0, 0, 0] },
  segment: { name: "Un segment statoric cu bobina lui", move: [70, 5, 0] },
  rotorF: { name: "Rotorul față + arborele", move: [100, 0, 0] },
  capacF: { name: "Capacul față + rulmentul față", move: [175, 0, 0] },
  coroana: { name: `Coroana fixă (${M.GEAR.Zr} de dinți)`, move: [245, 0, 0] },
  planetar: { name: `Soare + ${M.GEAR.planets} sateliți + portsatelit`, move: [330, 0, 0] },
  iesire: { name: "Capacul reductorului + ieșirea + planetara", move: [400, 0, 0] },
  stand: { name: "", move: [0, 0, 0] },
};
const STAGGER = ["capacInv", "iesire", "capacS", "comanda", "planetar", "rotorS", "drivere", "coroana", "putere", "capacF", "rotorF", "segment"];
const SPRING = { stagger: 0.04, stiffness: 64, damping: 16, substeps: 4 };
const ORDER = ["capacInv", "comanda", "drivere", "putere", "carcasaInv", "capacS", "rotorS", "carcasa", "segment", "rotorF", "capacF", "coroana", "planetar", "iesire"];

// ------------------------------------------------------------------ camera
const W = 1100;
const H = 800;
const AZ = 60;
const EL = 30;
const PLATE = { x: -160, y: -200, w: 520, d: 400, r: 10 };
const TUB = GM.tub;
const RG = GM.ring;
const box3 = (x0, y0, z0, x1, y1, z1) => k.boxCorners({ x: x0, y: y0, w: x1 - x0, d: y1 - y0 }, z0, z1);
const moved = (points, [dx, dy, dz]) => points.map(([x, y, z]) => [x + dx, y + dy, z + dz]);
const LID_BOX = box3(TUB.x0, TUB.y0, TUB.z1, TUB.x1, TUB.y1, TUB.z1 + 9);
const BOARD_BOX = box3(-64, -92, 458, 134, 36, 466);
const REAR_BOX = box3(-75, -162, ZA - 162, -53.5, 162, ZA + 162);
const OUT_BOX = box3(140.5, -82, ZA - 82, 352, 82, ZA + 82);
// Încadrarea: tot ce se vede desfăcut (capacul spate, ieșirea, capacul invertorului, placa de comandă) și banca.
const P = k.fitProjection(
  [
    ...k.boxCorners(PLATE, -22, 0),
    ...LID_BOX,
    ...moved(REAR_BOX, PIECES.capacS.move),
    ...moved(OUT_BOX, PIECES.iesire.move),
    ...moved(LID_BOX, PIECES.capacInv.move),
    ...moved(BOARD_BOX, PIECES.comanda.move),
  ],
  W,
  H,
  { pad: 20, azimuth: AZ, elevation: EL },
);
const V = G.viewOf(P);
const KS = G.scaleOf(P);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const Ln = (d, style) => k.lineSvg(d, style);
const Dots = (points, style) => k.dotsSvg(points, style);
const Faded = (list, style) => k.fadedSvg(list, style);
const FADE = [0.04, 0.42];
const f1 = (v) => Math.round(v * 10) / 10;
const MF = G.frameOf([0, 0, ZA], [1, 0, 0], [0, 1, 0], [0, 0, 1]); // axa motorului: s = x, unghi din +y spre +z
const onAxis = (s) => [s, 0, ZA];
const polar = (s, r, deg) => G.pointOf(MF, s, r, deg * DEG);
const voidOf = (F, s, r) => `<path class="up-void" d="${G.circleOf(F, s, r, P)}"/>`;
const shellZ = (y) => ZA + Math.sqrt(Math.max(0, GM.shellR ** 2 - y * y));
let CLIPS = 0;
const clipped = (d, body, rule = "") => {
  const id = `up-cl${++CLIPS}`;
  return `<clipPath id="${id}"><path${rule ? ` clip-rule="${rule}"` : ""} d="${d}"/></clipPath><g clip-path="url(#${id})">${body}</g>`;
};

// Conturul unei roți dințate pe o față (dinți exteriori: rTip > rRoot; interiori: rTip < rRoot).
function gearPath(F, s, count, rTip, rRoot, phase = 0) {
  const points = [];
  for (let index = 0; index < count; index++) {
    const a0 = phase + (index / count) * TAU;
    const pitch = TAU / count;
    for (const [f, r] of [
      [0, rRoot],
      [0.2, rRoot],
      [0.36, rTip],
      [0.64, rTip],
      [0.8, rRoot],
    ])
      points.push(at(G.pointOf(F, s, r, a0 + f * pitch)));
  }
  return k.pathOf(points, true);
}
// Fața unui rulment cu bile: inel exterior, colivie cu bile, inel interior (linii pe fața de la s).
function bearingFace(F, s, rIn, rOut, count, { tone = "lo" } = {}) {
  const mid = (rIn + rOut) / 2;
  return (
    Ln(G.circleOf(F, s, rOut, P) + G.circleOf(F, s, rOut - 3.6, P) + G.circleOf(F, s, rIn + 3.6, P) + G.circleOf(F, s, rIn, P), { tone }) +
    Ln(G.circleOf(F, s, mid, P), { tone: "faint" }) +
    Dots(G.dotsOf(F, s, mid, count, P, { all: true }), { size: 1.5, tone: "mid" })
  );
}
const rectPoly = (deg, r0, r1, half) => {
  const c = Math.cos(deg * DEG);
  const sn = Math.sin(deg * DEG);
  return [
    [r0 * c + half * sn, r0 * sn - half * c],
    [r1 * c + half * sn, r1 * sn - half * c],
    [r1 * c - half * sn, r1 * sn + half * c],
    [r0 * c - half * sn, r0 * sn + half * c],
  ];
};

// ------------------------------------------------------------------ recorder
const R = A.recorder(P, { order: STAGGER, spring: SPRING });
const record = R.solid;
function put(piece, ref, svg, shapes, { bias = 0, ride, name, route, chunk } = {}) {
  const r = ride ?? piece;
  return R.put({ piece, ride: r, at: ref, bias, svg, move: PIECES[r].move, shapes, name: name ?? R.nameFor(`${piece}.item`), route, chunk });
}
const meta = (piece, name, extra = {}) => ({ name, owner: piece, ...extra });

// Piese strunjite pe axa motorului (sau pe orice cadru F).
function turned(piece, name, profile, { F = MF, tone = "hi", extra = "", inner = "", bias = 0, bevel = 0, smooth, shapes, see, ride, fill } = {}) {
  const id = R.nameFor(name);
  const paths = G.solidOf(profile, F, P, { bevel, ...(smooth ? { smooth } : {}), ...(fill ? { fill } : {}) });
  const mid = (profile[0][0] + profile[profile.length - 1][0]) / 2;
  const r = ride ?? piece;
  const recorded = (shapes ?? [A.solid(F, profile, { ...(smooth?.radius ? { radius: smooth.radius } : {}) })]).map((shape) => record({ ...shape, ...meta(piece, id), move: PIECES[r].move, ride: r, piece }));
  put(piece, G.add3(F.o, G.mul3(F.a, mid)), S(paths, { tone, inner }) + extra, see ? see.map((shape) => ({ ...shape, name: id, owner: piece })) : recorded, { bias, name: id, ride });
  return recorded[0];
}
// Formă doar fizică (joc, sprijin, trecere prin altele), fără desen: miezuri ascunse, bolțuri, rulmenți.
function phys(piece, name, shape, ride = piece) {
  return record({ ...shape, ...meta(piece, R.nameFor(name)), move: PIECES[ride].move, ride, piece });
}
// `see`: forma pentru ordinea de desen = anvelopa vizibilă (un corp închis la vedere e plin);
// `shapes`: forma fizică reală (inele, alezaje) pentru joc și sprijin.
function discOn(piece, name, s0, s1, r, opts = {}) {
  const { F = MF, rIn = 0, hole = false } = opts;
  const id = R.nameFor(name);
  const paths = hole ? G.ringBand(s0, s1, rIn, r, F, P, { bevel: opts.bevel ?? 0 }) : G.disc(s0, s1, r, F, P, { bevel: opts.bevel ?? 0 });
  const ride = opts.ride ?? piece;
  const shapes = (opts.shapes ?? [rIn ? A.ring(F, s0, s1, rIn, r) : A.disc(F, s0, s1, r)]).map((shape) => record({ ...shape, ...meta(piece, id, opts.meta), move: PIECES[ride].move, ride, piece }));
  const see = opts.see ? opts.see.map((shape) => ({ ...shape, name: id, owner: piece })) : shapes;
  const body = S(paths, { tone: opts.tone ?? "hi", inner: opts.inner ?? "" });
  put(piece, G.add3(F.o, G.mul3(F.a, (s0 + s1) / 2)), (opts.before ?? "") + (opts.wrap ? opts.wrap(body) : body) + (opts.extra ?? ""), see, { bias: opts.bias ?? 0, name: id, ride: opts.ride });
  return shapes[0];
}
function prismOn(piece, name, poly, s0, s1, { F = MF, tone = "hi", extra = "", inner = "", bias = 0, ride, cut, wrap } = {}) {
  const id = R.nameFor(name);
  const shape = record(A.prism(F, poly, s0, s1, meta(piece, id, cut ? { cut } : {})));
  const c = poly.reduce((acc, [u, v]) => [acc[0] + u / poly.length, acc[1] + v / poly.length], [0, 0]);
  const ref = G.add3(G.add3(F.o, G.mul3(F.a, (s0 + s1) / 2)), G.add3(G.mul3(F.u, c[0]), G.mul3(F.v, c[1])));
  const body = S(G.prismOf(F, poly, s0, s1, P), { tone, inner });
  put(piece, ref, (wrap ? wrap(body) : body) + extra, [shape], { bias, name: id, ride });
  return shape;
}
const planOf = (x0, y0, x1, y1, r = 0.6) => ({ x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), d: Math.abs(y1 - y0), r });
function block(piece, name, plan, z0, z1, { tone = "mid", steps = 3, bevel = 0.5, extra = "", inner = "", bias = 0, ride, shapes } = {}) {
  const id = R.nameFor(name);
  const recorded = (shapes ?? [A.box([plan.x, plan.y, z0], [plan.x + plan.w, plan.y + plan.d, z1])]).map((shape) => record({ ...shape, ...meta(piece, id) }));
  put(piece, [plan.x + plan.w / 2, plan.y + plan.d / 2, (z0 + z1) / 2], S(k.slabOf(plan, z0, z1 - z0, P, steps, bevel), { tone, inner }) + extra, recorded, { bias, name: id, ride });
  return recorded[0];
}
function post(piece, name, x, y, r, z0, z1, { tone = "mid", extra = "", steps = 20, bevel = 0, bias = 0, ride } = {}) {
  const id = R.nameFor(name);
  const shape = record(A.cylinder(x, y, r, z0, z1 - z0, meta(piece, id)));
  put(piece, [x, y, (z0 + z1) / 2], S(k.cylinder(x, y, r, z0, z1 - z0, P, steps, bevel), { tone }) + extra, [shape], { bias, name: id, ride });
  return shape;
}
// Corp turnat pe carcasă: o cutie verticală a cărei bază urmează cilindrul carcasei (tăiată de el).
// Se desenează cutia întreagă, decupată deasupra curbei de intersecție, cu muchia de racord trasă.
function castBox(piece, name, plan, top, host, { tone = "mid", extra = "", inner = "", steps = 3, bevel = 0.5, bias = 0 } = {}) {
  const x0 = plan.x;
  const x1 = plan.x + plan.w;
  const y0 = plan.y;
  const y1 = plan.y + plan.d;
  const ys = Array.from({ length: 33 }, (_, index) => y1 - ((y1 - y0) * index) / 32);
  const low = Math.min(...ys.map(shellZ)) - 2;
  const curve = [[x0, y1, shellZ(y1)], ...ys.map((y) => [x1, y, shellZ(y)])].map(at);
  const first = curve[0];
  const last = curve[curve.length - 1];
  const clip = k.pathOf([[first[0], first[1] - 3000], ...curve, [last[0], last[1] - 3000]], true);
  const id = R.nameFor(name);
  const shape = record(A.box([x0, y0, low], [x1, y1, top], meta(piece, id, { seated: true, cut: host })));
  const svg = clipped(clip, S(k.slabOf(plan, low, top - low, P, steps, bevel), { tone, inner })) + Ln(k.pathOf(curve), { tone: "lo" }) + extra;
  put(piece, [(x0 + x1) / 2, (y0 + y1) / 2, (shellZ((y0 + y1) / 2) + top) / 2], svg, [shape], { bias, name: id });
  return shape;
}
// Picior turnat (saddle) pe o suprafață curbă: cilindru de rază a de-a lungul `axis`, de la gazdă la fața plată.
function padOn(piece, name, host, point, axis, a, h, { tone = "mid", extra = "", bias = 0.1, cut = host } = {}) {
  const F = G.frameAlong(point, G.unit3(axis));
  const inside = (p) => A.sdf(host, p) < 0;
  const start = (angle) => {
    let lo = -3 * a;
    let hi = h;
    if (!inside(G.pointOf(F, lo, a, angle))) return lo;
    for (let step = 0; step < 40; step++) {
      const mid = (lo + hi) / 2;
      if (inside(G.pointOf(F, mid, a, angle))) lo = mid;
      else hi = mid;
    }
    return hi;
  };
  const low = Math.min(...Array.from({ length: 48 }, (_, index) => start((index / 48) * Math.PI * 2)));
  const id = R.nameFor(name);
  const shape = record(A.disc(F, low - 0.05, h, a, meta(piece, id, { seated: true, cut })));
  put(piece, G.add3(point, G.mul3(F.a, h / 2)), S(G.saddleOf(F, a, start, h, P), { tone }) + extra, [shape], { bias, name: id });
  return G.add3(point, G.mul3(F.a, h));
}
// Țeavă, furtun sau cablu cu un fiting la fiecare capăt (flanșă, mufă sau presetupă), fixat pe piesa lui.
function pipe(piece, name, control, r, { tone = "hi", fit = 1.6, rings } = {}) {
  const line = G.fillet(control, Math.max(r * 2.6, 3), 12, { P, tube: r });
  const total = G.pathLength(line);
  const thick = Math.max(1.2, r * 0.55);
  const id = R.nameFor(name);
  const gaps = [
    [0, thick],
    [total - thick, total],
  ];
  R.route(id, line, r, { owner: id, gaps, rims: [r * fit, r * fit], piece, move: PIECES[piece].move, ride: piece });
  tubePieces(line, r, P, { maxLength: 18, spacing: 1.2, gaps, ...(rings ? { rings } : {}) }).forEach((part, index) =>
    put(piece, part.mid, tubeSvg(part, { tone }), [A.tube(part.points, part.radii)], { name: `${id}:${index}`, route: id, chunk: index }),
  );
  [
    [0, 1],
    [total, -1],
  ].forEach(([along, sign]) => {
    const tangent = G.tangentAlong(line, along);
    const centre = G.add3(G.pointAlong(line, along), G.mul3(tangent, (sign * thick) / 2));
    const F = G.frameAlong(centre, tangent);
    const fid = `${id}.flange`;
    const face = G.dot3(F.a, V) * -sign > 0 ? -sign * thick * 0.5 : sign * thick * 0.5;
    const bolts = Math.abs(G.dot3(F.a, V)) > 0.12 ? Dots(G.dotsOf(F, face, r * (fit - 0.35), 4, P, { all: true, phase: Math.PI / 4 }), { size: 0.4 }) : "";
    put(piece, centre, S(G.disc(-thick / 2, thick / 2, r * fit, F, P), { tone }) + bolts, [record(A.disc(F, -thick / 2, thick / 2, r * fit, { name: fid, owner: id }))], { name: R.nameFor(fid), bias: 0.05 });
  });
  return line;
}

// ================================================================== STAND (banc de montaj)
const back = [];
back.push(`<path class="iso-halo" d="${k.haloOf(PLATE, -22, 22, P)}"/>`);
const FEET = [
  [-140, -180],
  [340, -180],
  [-140, 180],
  [340, 180],
  [100, -180],
  [100, 180],
].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
for (const [x, y] of FEET) {
  back.push(S(k.cylinder(x, y, 11, -22, 2, P, 28), { tone: "lo" }));
  back.push(S(k.cylinder(x, y, 8, -20, 6, P, 28), { tone: "mid" }));
}
back.push(S(k.slabOf(PLATE, -14, 14, P, 8, 1.6), { tone: "mid" }));
record(A.box([PLATE.x, PLATE.y, -14], [PLATE.x + PLATE.w, PLATE.y + PLATE.d, 0], { name: "stand.plate", owner: "stand" }));
back.push(Ln(k.planOutline(k.insetPlan(PLATE, 7), 0, P), { tone: "lo" }));
const PLATE_SCREWS = k.corners(PLATE, 16);
back.push(Ln(PLATE_SCREWS.map(([x, y]) => k.ring(x, y, 3, 0, P, 18)).join(""), { tone: "lo" }));
back.push(Dots(PLATE_SCREWS.map(([x, y]) => at([x, y, 0])), { size: 0.55 }));
// riglă pe marginea din față (+y) și plăcuța de identificare
const STRIP = { x: -40, y: PLATE.y + PLATE.d - 18, w: 380, d: 8, r: 1 };
back.push(S(k.slabOf(STRIP, 0, 0.8, P, 3), { tone: "lo", crease: "none" }));
const TICKS = k.topTicks(STRIP.x + 5, STRIP.x + STRIP.w - 5, 5, 5, STRIP.y + 0.8, 0.8, [2.4, 4.6], P);
back.push(Ln(TICKS.minor, { tone: "lo" }), Ln(TICKS.major, { tone: "mid" }));
back.push(Dots([at([STRIP.x + 2.4, STRIP.y + 4, 0.8]), at([STRIP.x + STRIP.w - 2.4, STRIP.y + 4, 0.8])], { size: 0.45 }));
const LABEL = { x: 272, y: -112, w: 60, d: 34, r: 1.5 };
back.push(S(k.slabOf(LABEL, 0, 1, P, 3), { tone: "mid" }));
back.push(Ln(k.planOutline(k.insetPlan(LABEL, 2), 1, P, 3), { tone: "faint" }));
back.push(Ln([0, 1, 2].map((row) => k.lineOnTop([LABEL.x + 7, LABEL.y + 9 + row * 8], [LABEL.x + 7 + [40, 30, 34][row], LABEL.y + 9 + row * 8], 1, P)).join(""), { tone: "lo", free: true }));
back.push(Dots([at([LABEL.x + 3, LABEL.y + 3, 1]), at([LABEL.x + LABEL.w - 3, LABEL.y + LABEL.d - 3, 1])], { size: 0.45 }));
// două leagăne cu câte două tălpi înclinate, tangente la carcasă (35° de la verticală)
function cradle(name, x0, x1, R0) {
  const t = Math.sin(35 * DEG);
  const c = Math.cos(35 * DEG);
  const F = G.frameOf([x0, 0, ZA], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const reach = R0 * t - 10 * c;
  const tie = planOf(x0, -reach, x1, reach, 1);
  block("stand", `stand.${name}-tie`, tie, 0, 12, { tone: "mid", extra: Dots([at([x0 + 3.5, 0, 12]), at([x1 - 3.5, 0, 12])], { size: 0.45 }) });
  for (const side of [-1, 1]) {
    const contact = [side * R0 * t, -R0 * c];
    const tangent = [side * c, t];
    const p1 = [contact[0] - tangent[0] * 10, contact[1] - tangent[1] * 10];
    const p2 = [contact[0] + tangent[0] * 24, contact[1] + tangent[1] * 24];
    const poly = [p1, p2, [p2[0], -ZA], [p1[0], -ZA]];
    prismOn("stand", `stand.${name}-horn`, poly, 0, x1 - x0, { F, tone: "mid", bias: -0.1 });
  }
}
cradle("a", -49, -35, GM.shellR);
cradle("b", 4, 18, GM.shellR);
// blocul de racorduri al lichidului de răcire și cutia de joncțiune HV, pe bancă (spre −y, în afara cilindrului
// prin care trec capacele și reductorul când se desfac)
const COOL = planOf(170, -197, 232, -166, 2);
const HVBOX = planOf(240, -198, 292, -164, 2);
block("stand", "stand.coolant-block", COOL, 0, 22, { tone: "mid", bevel: 0.6, inner: Ln(k.sideSeam(COOL, 6, P, 3), { tone: "faint" }), extra: Dots(k.corners(COOL, 4).map(([x, y]) => at([x, y, 22])), { size: 0.45 }) });
block("stand", "stand.hv-block", HVBOX, 0, 26, {
  tone: "mid",
  bevel: 0.6,
  inner: Ln(k.sideSeam(HVBOX, 8, P, 3), { tone: "faint" }),
  extra: Dots(k.corners(HVBOX, 4).map(([x, y]) => at([x, y, 26])), { size: 0.45 }) + Ln(k.planOutline(k.insetPlan(HVBOX, 3), 26, P, 3), { tone: "faint" }),
});

// ================================================================== CARCASA + STATOR
// Carcasa se vede ca un corp închis (capacele o închid): pentru ordinea de desen e plină, fizic e un inel.
const SHELL = { ...A.disc(MF, -49.5, 20, GM.shellR), name: "carcasa.shell", owner: "carcasa", piece: "carcasa", ride: "carcasa", move: [0, 0, 0] };
const FACE = 27.5; // fața flanșei de montaj = fața statorului
discOn("carcasa", "carcasa.rear-flange", -53.5, -49.5, 166, { rIn: GM.boreR, see: [A.disc(MF, -53.5, -49.5, 166)], tone: "hi", bevel: 0.6, extra: Dots(G.dotsOf(MF, -49.5, 164.2, 24, P, { fade: FADE }), { size: 0.45, tone: "mid" }) });
{
  const ribs = G.ribsOf(MF, -45, 15, GM.shellR, 96, P, { fade: [0.1, 0.55], seams: true });
  discOn("carcasa", "carcasa.shell", -49.5, 20, GM.shellR, { rIn: GM.boreR, see: [A.disc(MF, -49.5, 20, GM.shellR)], tone: "hi", extra: Faded(ribs, { tone: "faint" }) });
}
discOn("carcasa", "carcasa.flange", 20, FACE, GM.flangeR, {
  rIn: GM.boreR,
  see: [A.disc(MF, 20, FACE, GM.flangeR)],
  tone: "hi",
  bevel: 0.8,
  // canalul garniturii O pe fața de îmbinare cu capacul față, apoi cercul de șuruburi al flanșei de montaj Ø345
  extra: Ln(G.circleOf(MF, FACE, 160, P), { tone: "faint" }) + Dots(G.dotsOf(MF, FACE, 167, 12, P, { all: true, phase: 15 * DEG }), { size: 0.55, tone: "mid" }),
});
// statorul: butuc + rășină (ascunse, doar fizic), o placă de față la FACE și tălpile polare ieșite 1 mm
const SEG_DEG = 0;
const trap = (deg, half, r0, r1) => [
  [r0 * Math.cos((deg - half) * DEG), r0 * Math.sin((deg - half) * DEG)],
  [r1 * Math.cos((deg - half) * DEG), r1 * Math.sin((deg - half) * DEG)],
  [r1 * Math.cos((deg + half) * DEG), r1 * Math.sin((deg + half) * DEG)],
  [r0 * Math.cos((deg + half) * DEG), r0 * Math.sin((deg + half) * DEG)],
];
const POCKET_POLY = trap(SEG_DEG, 9, GM.shoeIn, GM.boreR + 0.1);
const POCKET = A.prism(MF, POCKET_POLY, -24.5, FACE + 0.6, { name: "carcasa.pocket" });
phys("carcasa", "carcasa.stator-hub", A.ring(MF, -24, 24, 30.1, GM.hubR));
phys("carcasa", "carcasa.stator-resin", { ...A.ring(MF, -24, FACE, GM.hubR, GM.boreR), cut: POCKET });
{
  const id = "carcasa.stator";
  const plate = { ...A.ring(MF, FACE, FACE + 0.5, 30.1, GM.boreR), cut: POCKET };
  const pocket = POCKET_POLY.map(([u, v]) => at(G.add3(onAxis(FACE + 0.5), [0, Math.min(u, GM.boreR * 0.999), v])));
  const face =
    voidOf(MF, FACE + 0.5, 30.1) +
    `<path class="up-void" d="${k.pathOf(pocket, true)}"/>` +
    Ln(G.circleOf(MF, FACE + 0.5, GM.hubR, P) + G.circleOf(MF, FACE + 0.5, 40, P), { tone: "faint" }) +
    Dots(G.dotsOf(MF, FACE + 0.5, 70, 8, P, { all: true, phase: 22.5 * DEG }), { size: 0.45, tone: "mid" });
  put("carcasa", onAxis(FACE), S(G.disc(FACE, FACE + 0.5, GM.boreR, MF, P), { tone: "mid" }) + face, [{ ...plate, name: id, owner: "carcasa" }], { name: id });
  record({ ...plate, ...meta("carcasa", id), move: [0, 0, 0], ride: "carcasa", piece: "carcasa" });
}
for (let slot = 1; slot < M.MOTOR_MODEL.slots; slot++) {
  const deg = SEG_DEG + slot * (360 / M.MOTOR_MODEL.slots);
  prismOn("carcasa", "carcasa.shoe", trap(deg, 9, GM.shoeIn, GM.shoeOut), FACE + 0.5, FACE + 1.4, { tone: "mid" });
}
// picioarele invertorului: patru bosaje turnate, pătrate, cu baza după cilindrul carcasei
for (const [x, y] of [
  [-36, -80],
  [-36, 80],
  [4, -80],
  [4, 80],
]) {
  const plan = planOf(x - 11, y - 11, x + 11, y + 11, 2);
  castBox("carcasa", "carcasa.inv-foot", plan, TUB.z0, SHELL, { tone: "mid", inner: Ln(k.sideSeam(plan, TUB.z0 - 6, P, 3), { tone: "faint" }) });
}
// cutia de borne: o cutie turnată pe flancul carcasei, cu capac plat; bornele U, V, W ies prin capac prin bucșe izolante
const TERM = { top: 330, lid: 334, post: 350 };
const PHASES = [
  { id: "U", c: -28, x: -35.5, y: 126 },
  { id: "V", c: 36, x: -20, y: 132 },
  { id: "W", c: 100, x: -4, y: 138 },
];
{
  const plan = planOf(-46, 112, 6, 148, 2);
  castBox("carcasa", "carcasa.term-box", plan, TERM.top, SHELL, { tone: "hi", inner: Ln(k.sideSeam(plan, TERM.top - 6, P, 3), { tone: "faint" }) });
  const lid = planOf(-47, 111, 7, 149, 2.5);
  block("carcasa", "carcasa.term-lid", lid, TERM.top, TERM.lid, {
    tone: "mid",
    bevel: 0.6,
    extra: Dots(k.corners(lid, 3.2).map(([x, y]) => at([x, y, TERM.lid])), { size: 0.5 }),
  });
  for (const ph of PHASES) {
    post("carcasa", "carcasa.term-bush", ph.x, ph.y, 7, TERM.lid, TERM.lid + 4, { tone: "mid", steps: 20, bevel: 0.3 });
    post("carcasa", "carcasa.term-post", ph.x, ph.y, 4.5, TERM.lid + 4, TERM.post, { tone: "hi", steps: 18, bevel: 0.4 });
  }
}
// ulei: două porturi pe flanc (−45°), țevi spre blocul pompă/filtru de pe banc
const OIL = { x0: -36, x1: 6, y0: 122, y1: 146, top: 30 };
block("stand", "stand.oil-block", planOf(OIL.x0, OIL.y0, OIL.x1, OIL.y1, 2), 0, OIL.top, {
  tone: "mid",
  bevel: 0.6,
  extra: Ln(k.planOutline(k.insetPlan(planOf(OIL.x0, OIL.y0, OIL.x1, OIL.y1, 2), 2.5), OIL.top, P, 3), { tone: "faint" }),
});
for (const x of [-25, -6]) {
  const n = [0, Math.cos(45 * DEG), -Math.sin(45 * DEG)];
  const base = G.add3([x, 0, ZA], G.mul3(n, GM.shellR - 1));
  const top = padOn("carcasa", "carcasa.oil-boss", SHELL, base, n, 8, 11, { tone: "hi" });
  const p1 = G.add3(top, G.mul3(n, 14));
  pipe("carcasa", "carcasa.oil", [top, p1, [x, p1[1], OIL.top]], 4.5, { tone: "hi" });
}

// ================================================================== SEGMENTUL (scos în față)
{
  const deg = SEG_DEG;
  prismOn("segment", "segment.shoe-rear", trap(deg, 9, GM.shoeIn, GM.shoeOut), -27, -24, { tone: "mid" });
  const coil = trap(deg, 8.3, 106.5, 149.5);
  const outer = [coil[1], coil[2]];
  const turnsIn = (a, b) => {
    const list = [];
    for (let s = -22.8; s <= 22.9; s += 2.4) if (s > a + 0.3 && s < b - 0.3) list.push(k.pathOf(outer.map(([u, v]) => at([s, u, ZA + v]))));
    return Ln(list.join(""), { tone: "lo" });
  };
  prismOn("segment", "segment.coil", coil, -24, 20, { tone: "hi", extra: turnsIn(-24, 20) });
  prismOn("segment", "segment.coil", coil, 20, 24, { tone: "hi", extra: turnsIn(20, 24) });
  prismOn("segment", "segment.core", trap(deg, 6.4, 112, 144), 24, FACE, { tone: "mid" });
  prismOn("segment", "segment.shoe", trap(deg, 9, GM.shoeIn, GM.shoeOut), FACE, FACE + 1.4, { tone: "mid" });
}

// ================================================================== ROTOARE ȘI ARBORE
const ROTOR_F = [FACE + 2.4, FACE + 16.4]; // întrefier 1 mm după tălpi, jug + magneți 14 mm
const HUB_F = ROTOR_F[1] + 5; // butucul rotorului față
const SHAFT_END = -71; // capătul din spate al arborelui, în rulmentul din capacul spate
// rotorul spate: jug + 20 de magneți pe fața spre stator (+x), N/S alternativ
discOn("rotorS", "rotorS.yoke", -42, -34, GM.rotorR, {
  rIn: 30.1,
  hole: true,
  see: [A.disc(MF, -42, -34, GM.rotorR)],
  tone: "hi",
  bevel: 0.6,
  extra: voidOf(MF, -34, 30.1) + Ln(G.circleOf(MF, -34, 44, P), { tone: "faint" }) + Dots(G.dotsOf(MF, -34, 62, 10, P, { all: true }), { size: 0.5, tone: "mid" }),
});
for (let index = 0; index < M.MOTOR_MODEL.magnets; index++) {
  const deg = index * (360 / M.MOTOR_MODEL.magnets) + 9;
  prismOn("rotorS", "rotorS.magnet", trap(deg, 7.3, GM.magnetIn, GM.magnetOut), -34, -28.5, { tone: index % 2 ? "mid" : "hi" });
}
// rotorul rezolverului: un inel cu lobi pe o bucșă a rotorului spate, în alezajul statorului rezolverului
// (mereu ascuns în spatele jugului, deci doar formă fizică)
phys("rotorS", "rotorS.resolver", A.ring(MF, -52.5, -42, 31, 37));
// arborele: o formă fizică; desenat în bucăți, fiecare într-un singur corp care o ascunde la repaus
phys("rotorF", "rotorF.shaft-body", A.disc(MF, SHAFT_END, 65.5, GM.shaftR));
{
  const cuts = [SHAFT_END, -61.5, -53.5, -50, -49.5, -42, -34, 20, FACE, FACE + 0.5, ROTOR_F[0], ROTOR_F[1], HUB_F, GM.frontFace, 65.5];
  for (let index = 0; index + 1 < cuts.length; index++) {
    const [s0, s1] = [cuts[index], cuts[index + 1]];
    discOn("rotorF", "rotorF.shaft", s0, s1, GM.shaftR, { tone: "hi", shapes: [], see: [A.disc(MF, s0, s1, GM.shaftR)], inner: s0 < -24 && s1 > -24 ? Ln(G.arcOf(MF, -24, GM.shaftR, P), { tone: "faint" }) : "" });
  }
}
// rotorul față: jugul (magneții lui sunt pe fața dinspre stator, nu se văd), butucul cu șuruburi și găurile de echilibrare
discOn("rotorF", "rotorF.yoke", ROTOR_F[0], ROTOR_F[1], GM.rotorR, {
  rIn: GM.shaftR,
  see: [A.disc(MF, ROTOR_F[0], ROTOR_F[1], GM.rotorR)],
  tone: "hi",
  bevel: 0.6,
  inner: Ln(G.arcOf(MF, ROTOR_F[0] + 6, GM.rotorR, P), { tone: "faint" }),
  extra:
    Ln(G.circleOf(MF, ROTOR_F[1], 100, P) + G.circleOf(MF, ROTOR_F[1], 142, P), { tone: "faint" }) +
    Array.from({ length: 12 }, (_, index) => voidOf(G.frameOf(polar(ROTOR_F[1], 121, index * 30 + 15), [1, 0, 0], [0, 1, 0], [0, 0, 1]), 0, 4.2)).join("") +
    Ln(Array.from({ length: 12 }, (_, index) => G.circleOf(G.frameOf(polar(ROTOR_F[1], 121, index * 30 + 15), [1, 0, 0], [0, 1, 0], [0, 0, 1]), 0, 4.2, P)).join(""), { tone: "lo" }) +
    Dots(G.dotsOf(MF, ROTOR_F[1], 62, 10, P, { all: true }), { size: 0.5, tone: "mid" }),
});
discOn("rotorF", "rotorF.hub", ROTOR_F[1], HUB_F, 46, {
  shapes: [A.ring(MF, ROTOR_F[1], HUB_F, GM.shaftR, 46)],
  see: [A.disc(MF, ROTOR_F[1], HUB_F, 46)],
  tone: "hi",
  bevel: 0.4,
  extra: Dots(G.dotsOf(MF, HUB_F, 39, 8, P, { all: true, phase: 22.5 * DEG }), { size: 0.7, tone: "mid" }),
});
{
  const ribs = G.ribsOf(MF, 70, GM.stubEnd - 2, GM.stubR, 24, P, { fade: [0.1, 0.55], seams: true });
  discOn("rotorF", "rotorF.spline", 65.5, GM.stubEnd, GM.stubR, { tone: "hi", bevel: 0.4, extra: Faded(ribs, { tone: "lo" }) + Ln(G.circleOf(MF, GM.stubEnd, 8, P), { tone: "faint" }) });
}

// ================================================================== CAPACE
// capacul spate: fața interioară are canalul garniturii O, șase nervuri, două galerii de ulei astupate,
// statorul rezolverului și, prin alezajul lui, rulmentul spate din butucul de afară.
discOn("capacS", "capacS.cover", GM.rearFace, GM.rearJoint, GM.shellR, {
  shapes: [A.ring(MF, GM.rearFace, GM.rearJoint, BR.D / 2, GM.shellR)],
  see: [A.disc(MF, GM.rearFace, GM.rearJoint, GM.shellR)],
  tone: "hi",
  bevel: 0.8,
  extra: Ln(G.circleOf(MF, GM.rearJoint, 156, P), { tone: "faint" }) + Dots(G.dotsOf(MF, GM.rearJoint, 159.5, 16, P, { all: true }), { size: 0.45, tone: "mid" }),
});
discOn("capacS", "capacS.hub", -75, GM.rearFace, 52, { shapes: [A.ring(MF, -72, GM.rearFace, BR.D / 2, 52), A.disc(MF, -75, -72, 52)], see: [A.disc(MF, -75, GM.rearFace, 52)], tone: "mid", bevel: 0.5 });
phys("capacS", "capacS.bearing", A.ring(MF, -72, -59, BR.d / 2 + 0.05, BR.D / 2));
const RES1 = -50; // fața statorului rezolverului (3,5 mm sub fața flanșei din spate a carcasei)
{
  // statorul rezolverului; prin alezajul lui (peretele alezajului, apoi fundul lui) se vede rulmentul spate
  const near = G.circleOf(MF, RES1, 38, P);
  const far = G.circleOf(MF, GM.rearJoint, 38, P);
  const inside =
    `<path class="iso-shade" data-shade="1" d="${near}"/>` +
    clipped(
      far,
      `<path class="up-void" d="${far}"/>` +
        S(G.ringBand(-59.5, -59, BR.d / 2 + 0.05, BR.D / 2, MF, P), { tone: "mid" }) +
        bearingFace(MF, -59, BR.d / 2 + 0.05, BR.D / 2, BR.balls) +
        voidOf(MF, -59, BR.d / 2 + 0.05),
    ) +
    clipped(near, Ln(G.arcOf(MF, GM.rearJoint, 38, P, { inward: true }), { tone: "lo" }));
  discOn("capacS", "capacS.resolver", GM.rearJoint, RES1, 54, {
    rIn: 38,
    hole: true,
    see: [A.ring(MF, GM.rearJoint, RES1, 38, 54)],
    tone: "mid",
    bevel: 0.3,
    before: inside,
    wrap: (body) => clipped(`M-4000 -4000H6000V6000H-4000Z${near}`, body, "evenodd"),
    extra: Ln(near + G.circleOf(MF, RES1, 44, P), { tone: "lo" }) + Ln(G.spokesOf(MF, RES1, 38, 44, 16, P), { tone: "lo" }) + Dots(G.dotsOf(MF, RES1, 49, 16, P, { all: true, phase: TAU / 32 }), { size: 1.1, tone: "lo" }),
  });
}
for (const deg of [30, 90, 150, 210, 270, 330]) prismOn("capacS", "capacS.web", rectPoly(deg, 54.2, 153, 4), GM.rearJoint, -50, { tone: "mid" });
for (const deg of [60, 240]) {
  const F = G.frameOf(polar(0, 110, deg), [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  discOn("capacS", "capacS.gallery", GM.rearJoint, -51, 8, { F, tone: "mid", bevel: 0.3, extra: voidOf(F, -51, 3.5) + Ln(G.circleOf(F, -51, 3.5, P), { tone: "lo" }) });
}
// capacul față: butucul cu rulmentul față, șase nervuri în cavitatea reductorului, două galerii de ulei,
// canalul garniturii O și găurile filetate pentru flanșa coroanei
const CF = { plate: 55.5, face: GM.frontFace, boss: 65.5 };
discOn("capacF", "capacF.cover", FACE, CF.face, GM.shellR, {
  tone: "hi",
  bevel: 0.8,
  shapes: [A.ring(MF, FACE, CF.plate, GM.boreR + 0.1, GM.shellR), A.ring(MF, CF.plate, CF.face, BR.D / 2, GM.shellR)],
  see: [A.disc(MF, FACE, CF.face, GM.shellR)],
  inner: Ln(G.arcOf(MF, 33, GM.shellR, P), { tone: "faint" }),
  extra:
    Dots(G.dotsOf(MF, CF.face, 151, 16, P, { all: true, phase: 11.25 * DEG }), { size: 0.5, tone: "mid" }) +
    Ln(G.circleOf(MF, CF.face, 140.5, P) + G.circleOf(MF, CF.face, 118, P), { tone: "faint" }) +
    Dots(G.dotsOf(MF, CF.face, 135, 12, P, { all: true }), { size: 0.6, tone: "lo" }) +
    [30, 210].map((deg) => voidOf(G.frameOf(polar(CF.face, 82, deg), [1, 0, 0], [0, 1, 0], [0, 0, 1]), 0, 4) + Ln(G.circleOf(G.frameOf(polar(CF.face, 82, deg), [1, 0, 0], [0, 1, 0], [0, 0, 1]), 0, 6.5, P), { tone: "lo" })).join(""),
});
phys("capacF", "capacF.bearing", A.ring(MF, CF.boss - BR.B, CF.boss, BR.d / 2 + 0.05, BR.D / 2));
discOn("capacF", "capacF.boss", CF.face, CF.boss, 50, {
  rIn: BR.D / 2,
  see: [A.disc(MF, CF.face, CF.boss, 50)],
  tone: "hi",
  bevel: 0.4,
  extra: bearingFace(MF, CF.boss, BR.d / 2 + 0.05, BR.D / 2, BR.balls) + voidOf(MF, CF.boss, BR.d / 2 + 0.05),
});
for (const deg of [0, 60, 120, 180, 240, 300]) prismOn("capacF", "capacF.rib", rectPoly(deg, 50, 100, 3), CF.face, CF.boss, { tone: "mid" });

// ================================================================== REDUCTORUL PLANETAR
const [GS0, GS1] = GM.gearS;
const SAT = [90, 210, 330];
const [CA0, CA1] = GM.carrier;
// coroana: carcasa reductorului, cu dantura interioară de 72 de dinți până la fața deschisă spre ieșire
{
  const ribs = G.ribsOf(MF, 74, RG.end - 4, GM.ringHousingR, 48, P, { fade: [0.1, 0.55], seams: true });
  const id = R.nameFor("coroana.housing");
  const shapes = [A.ring(MF, RG.f0, RG.f1, RG.bore, RG.flangeR), A.ring(MF, RG.f1, RG.t0, RG.bore, GM.ringHousingR), A.ring(MF, RG.t0, RG.end, GM.ringPitchR, GM.ringHousingR)].map((shape) =>
    record({ ...shape, ...meta("coroana", id), move: PIECES.coroana.move, ride: "coroana", piece: "coroana" }),
  );
  const teeth = gearPath(MF, RG.end, M.GEAR.Zr, GM.ringTipR, GM.ringRootR, TAU / M.GEAR.Zr / 2);
  const svg =
    S(G.disc(RG.f0, RG.f1, RG.flangeR, MF, P, { bevel: 0.8 }), { tone: "hi" }) +
    Dots(G.dotsOf(MF, RG.f1, 135, 12, P, { all: true }), { size: 0.5, tone: "mid" }) +
    S(G.disc(RG.f1, RG.end, GM.ringHousingR, MF, P, { bevel: 0.8 }), { tone: "hi" }) +
    Faded(ribs, { tone: "faint" }) +
    `<path class="up-void" d="${teeth}"/>` +
    Ln(teeth, { tone: "lo" }) +
    Ln(G.circleOf(MF, RG.end, 116, P), { tone: "faint" }) +
    Dots(G.dotsOf(MF, RG.end, 123, 16, P, { all: true, phase: 11.25 * DEG }), { size: 0.5, tone: "mid" });
  put("coroana", onAxis((RG.f0 + RG.end) / 2), svg, [{ ...A.disc(MF, RG.f0, RG.f1, RG.flangeR), name: id, owner: "coroana" }, { ...A.disc(MF, RG.f1, RG.end, GM.ringHousingR), name: id, owner: "coroana" }], { name: id });
  void shapes;
}
{
  // soarele (24 de dinți), canelat pe capătul arborelui; se vede prin gaura portsatelitului
  const ribs = G.ribsOf(MF, GS0, GS1, GM.gearTipR, M.GEAR.Zs, P, { fade: [0.08, 0.5], seams: true });
  discOn("planetar", "planetar.sun", GS0, GS1, GM.gearTipR, {
    rIn: GM.stubR + 0.1,
    hole: true,
    shapes: [A.ring(MF, GS0, GS1, GM.stubR + 0.1, GM.sunPitchR)],
    see: [A.disc(MF, GS0, GS1, GM.sunPitchR)],
    tone: "hi",
    extra: Faded(ribs, { tone: "lo" }) + voidOf(MF, GS1, GM.stubR + 0.1) + Ln(gearPath(MF, GS1, M.GEAR.Zs, GM.gearTipR, GM.gearRootR) + G.circleOf(MF, GS1, GM.stubR + 0.1, P), { tone: "lo" }),
  });
}
for (const deg of SAT) {
  const c = polar(0, GM.centre, deg);
  const F = G.frameOf([GS0, c[1], c[2]], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const ribs = G.ribsOf(F, 0, GS1 - GS0, GM.gearTipR, M.GEAR.Zp, P, { fade: [0.08, 0.5], seams: true });
  discOn("planetar", "planetar.planet", 0, GS1 - GS0, GM.gearTipR, {
    F,
    tone: "hi",
    shapes: [A.ring(F, 0, GS1 - GS0, 10.1, GM.sunPitchR)],
    see: [A.disc(F, 0, GS1 - GS0, GM.sunPitchR)],
    extra: Faded(ribs, { tone: "lo" }) + Ln(gearPath(F, GS1 - GS0, M.GEAR.Zp, GM.gearTipR, GM.gearRootR, deg * DEG) + G.circleOf(F, GS1 - GS0, 16, P), { tone: "lo" }) + Dots([at(G.add3(F.o, [GS1 - GS0, 0, 0]))], { size: 1.6, tone: "lo" }),
  });
  phys("planetar", "planetar.pin", A.disc(F, 0, CA1 - GS0, 10));
}
{
  // portsatelitul: o placă cu trei brațe și o gaură centrală (în ea intră butucul de ieșire)
  const circles = [...SAT.map((deg) => [GM.centre * Math.cos(deg * DEG), GM.centre * Math.sin(deg * DEG), 18]), [0, 0, 54]];
  const pts = circles.flatMap(([u, v, r]) => Array.from({ length: 36 }, (_, index) => [u + r * Math.cos((index / 36) * Math.PI * 2), v + r * Math.sin((index / 36) * Math.PI * 2)]));
  const hull = G.hullOf(pts);
  const bolts = SAT.map((deg) => at(G.add3(onAxis(CA1), [0, GM.centre * Math.cos(deg * DEG), GM.centre * Math.sin(deg * DEG)])));
  const hole = G.circleOf(MF, CA1, GM.carrierHole, P);
  const window = `M-4000 -4000H6000V6000H-4000Z${hole}`;
  prismOn("planetar", "planetar.carrier", hull, CA0, CA1, {
    tone: "hi",
    cut: A.disc(MF, CA0 - 0.1, CA1 + 0.1, GM.carrierHole),
    wrap: (body) => clipped(window, body, "evenodd"),
    extra:
      Ln(hole, { tone: "lo" }) +
      Ln(G.arcOf(MF, CA0, GM.carrierHole, P, { inward: true }), { tone: "faint" }) +
      Dots(bolts, { size: 1.1, tone: "mid" }) +
      Ln(SAT.map((deg) => G.circleOf(G.frameOf(polar(CA1, GM.centre, deg), [1, 0, 0], [0, 1, 0], [0, 0, 1]), 0, 6, P)).join(""), { tone: "faint" }) +
      Ln(G.circleOf(MF, CA1, 50, P), { tone: "faint" }),
  });
}

// ================================================================== IEȘIREA: capacul reductorului, butucul, flanșa, articulația homocinetică, planetara
const [CV0, CV1] = GM.cover;
const [HB0, HB1] = GM.hub;
// butucul de ieșire: canelat în portsatelit, trece prin alezajul capacului; se vede doar fâșia dintre capac și flanșă
phys("iesire", "iesire.hub-body", A.disc(MF, HB0, CV1, GM.outHubR));
discOn("iesire", "iesire.hub", CV1, HB1, GM.outHubR, { tone: "mid", bevel: 0.3 });
discOn("iesire", "iesire.cover", CV0, CV1, GM.ringHousingR, {
  rIn: 42,
  see: [A.disc(MF, CV0, CV1, GM.ringHousingR)],
  shapes: [A.ring(MF, CV0, CV1, 42, GM.ringHousingR)],
  tone: "hi",
  bevel: 0.8,
  extra:
    voidOf(MF, CV1, 42) +
    Ln(G.circleOf(MF, CV1, 42, P) + G.circleOf(MF, CV1, 48, P) + G.circleOf(MF, CV1, 112, P), { tone: "faint" }) +
    Dots(G.dotsOf(MF, CV1, 123, 16, P, { all: true, phase: 11.25 * DEG }), { size: 0.55, tone: "mid" }),
});
{
  // dopul de aerisire și dopul de umplere pe capacul reductorului
  for (const [deg, r] of [
    [100, 8],
    [200, 6.5],
  ]) {
    const F = G.frameOf(polar(CV1, 92, deg), [1, 0, 0], [0, 1, 0], [0, 0, 1]);
    discOn("iesire", "iesire.plug", 0, 3, r, { F, tone: "mid", bevel: 0.3, extra: Ln(G.circleOf(F, 3, r * 0.55, P), { tone: "lo" }) });
  }
}
const SPIN = { s: 150.5, r: 71, count: 8 };
{
  const dots = G.dotsOf(MF, SPIN.s, SPIN.r, SPIN.count, P, { all: true });
  const spin = `<g class="up-spin">${Dots(dots, { size: 0.9, tone: "mid" })}${Ln(k.pathOf([at(polar(SPIN.s, 64, 90)), at(polar(SPIN.s, 79.5, 90))]), { tone: "lit", free: "end", className: "up-index" })}</g>`;
  discOn("iesire", "iesire.flange", HB1, SPIN.s, GM.outFlangeR, { tone: "hi", bevel: 0.6, extra: Ln(G.circleOf(MF, SPIN.s, 64, P), { tone: "faint" }) + spin });
}
const bell = (s) => 46 + 16 * Math.sqrt(Math.max(0, 1 - ((s - 163) / 36.5) ** 2));
const bellSlope = (s) => {
  const q = (s - 163) / 36.5;
  return (-16 * q) / (36.5 * Math.sqrt(Math.max(1e-4, 1 - q * q)));
};
{
  const knots = Array.from({ length: 25 }, (_, index) => {
    const s = SPIN.s + (199 - SPIN.s) * (index / 24);
    return [s, bell(s), index && index < 24 ? 1 : 0];
  });
  turned("iesire", "iesire.bell", knots, { tone: "hi", smooth: { slope: bellSlope, rows: 5 }, inner: Ln(G.arcOf(MF, 163, bell(163), P), { tone: "faint" }) });
}
// burduful articulației: patru pliuri, fiecare un inel strunjit al lui (o față de vale comună cu vecinul), cu
// contur convex, deci pliul din față acoperă curat valea din spatele lui
const BOOT = [199, 247];
const BOOT_A = 2.6;
const FOLDS = 4;
const boot = (s) => {
  const t = (s - BOOT[0]) / (BOOT[1] - BOOT[0]);
  return 41 - 24 * t + BOOT_A * Math.sin(Math.PI * FOLDS * t) ** 2;
};
const bootSlope = (s) => {
  const L = BOOT[1] - BOOT[0];
  const t = (s - BOOT[0]) / L;
  return (-24 + BOOT_A * Math.sin(Math.PI * 2 * FOLDS * t) * Math.PI * FOLDS) / L;
};
for (let fold = 0; fold < FOLDS; fold++) {
  const step = (BOOT[1] - BOOT[0]) / FOLDS;
  const knots = Array.from({ length: 13 }, (_, index) => {
    const s = BOOT[0] + step * (fold + index / 12);
    return [s, boot(s), index && index < 12 ? 1 : 0];
  });
  turned("iesire", "iesire.boot", knots, { tone: "mid", fill: "hull", smooth: { slope: bootSlope, radius: boot, rows: 4 } });
}
discOn("iesire", "iesire.shaft", BOOT[1], 330, GM.halfShaftR, { tone: "hi" });
{
  const ribs = G.ribsOf(MF, 333, 349, 13, 20, P, { fade: [0.1, 0.55], seams: true });
  discOn("iesire", "iesire.spline", 330, 352, 13, { tone: "hi", bevel: 0.4, extra: Faded(ribs, { tone: "lo" }) });
}

// ================================================================== INVERTORUL
// cuva (fixă pe picioarele turnate ale carcasei) + placa rece + conectorul HV + racordurile de lichid
const CP = { z0: TUB.z0 + 8, z1: TUB.z0 + 18 }; // placa rece 396..406
const NOTCH = 430;
const STANDOFFS = [
  [-61.5, -83],
  [-61.5, 30],
  [131.5, -83],
  [131.5, 30],
];
const XF = (y, z) => G.frameOf([TUB.x1, y, z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
const HV = { y0: -20, y1: 60, z0: 408, z1: 456, pins: [0, 40], z: 432, face: TUB.x1 + 27 };
{
  const floor = planOf(TUB.x0, TUB.y0, TUB.x1, TUB.y1, 6);
  const seam = k.sideSeam(floor, TUB.z0 + 4, P, 6);
  block("carcasaInv", "carcasaInv.floor", floor, TUB.z0, TUB.z0 + 8, { tone: "mid", steps: 6, bevel: 0.8, inner: Ln(seam, { tone: "faint" }) });
  block("carcasaInv", "carcasaInv.wall-back", planOf(TUB.x0, TUB.y0, TUB.x1, TUB.y0 + 6, 0.5), TUB.z0 + 8, TUB.z1, { tone: "mid", bevel: 0.5 });
  block("carcasaInv", "carcasaInv.wall-rear", planOf(TUB.x0, TUB.y0 + 6, TUB.x0 + 6, TUB.y1 - 6, 0.5), TUB.z0 + 8, TUB.z1, { tone: "mid", bevel: 0.5 });
  block("carcasaInv", "carcasaInv.wall-front", planOf(TUB.x1 - 6, TUB.y0 + 6, TUB.x1, TUB.y1 - 6, 0.5), TUB.z0 + 8, TUB.z1, { tone: "mid", bevel: 0.5 });
  // peretele +y: o bandă jos și patru stâlpi între cele trei crestături ale barelor de fază
  block("carcasaInv", "carcasaInv.wall-side", planOf(TUB.x0, TUB.y1 - 6, TUB.x1, TUB.y1, 0.5), TUB.z0 + 8, NOTCH, { tone: "mid", bevel: 0 });
  const cuts = [TUB.x0, ...PHASES.flatMap((ph) => [ph.c - 4, ph.c + 4]), TUB.x1];
  for (let index = 0; index < cuts.length; index += 2) block("carcasaInv", "carcasaInv.wall-post", planOf(cuts[index], TUB.y1 - 6, cuts[index + 1], TUB.y1, 0.5), NOTCH, TUB.z1, { tone: "mid", bevel: 0.5 });
  const cold = planOf(TUB.x0 + 6, TUB.y0 + 6, TUB.x1 - 6, TUB.y1 - 6, 1);
  block("carcasaInv", "carcasaInv.coldplate", cold, CP.z0, CP.z1, { tone: "lo", bevel: 0.4, extra: Ln(k.planOutline(k.insetPlan(cold, 4), CP.z1, P, 2), { tone: "faint" }) });
  for (const [x, y] of STANDOFFS) post("carcasaInv", "carcasaInv.standoff", x, y, 2.5, CP.z1, 458, { tone: "mid", steps: 6 });
  // clemele izolante care țin barele de fază pe peretele +y, sub crestături
  for (const ph of PHASES) {
    const clip = planOf(ph.x - 5, TUB.y1, ph.x + 5, ph.y - 1.5, 0.4);
    block("carcasaInv", "carcasaInv.bar-clip", clip, 398, 408, { tone: "lo", bevel: 0.3, extra: Dots([at([ph.x, TUB.y1 + (ph.y - 1.5 - TUB.y1) / 2, 408])], { size: 0.5 }) });
  }
  // racordurile plăcii reci și conectorul HV c.c. pe peretele din față (+x)
  for (const y of [-92, -58]) {
    discOn("carcasaInv", "carcasaInv.coolant", 0, 9, 7, { F: XF(y, 414), tone: "hi", bevel: 0.3 });
    discOn("carcasaInv", "carcasaInv.coolant-nut", 9, 15, 9, { F: XF(y, 414), tone: "mid", extra: voidOf(XF(y, 414), 15, 4.5) });
  }
  block("carcasaInv", "carcasaInv.hv-plate", planOf(TUB.x1, HV.y0 - 6, TUB.x1 + 3, HV.y1 + 6, 0.5), HV.z0 - 4, HV.z1 + 4, { tone: "mid", bevel: 0 });
  const screws = [
    [HV.y0 - 3, HV.z0 - 1],
    [HV.y1 + 3, HV.z0 - 1],
    [HV.y0 - 3, HV.z1 + 1],
    [HV.y1 + 3, HV.z1 + 1],
  ].map(([y, z]) => at([TUB.x1 + 3, y, z]));
  block("carcasaInv", "carcasaInv.hv", planOf(TUB.x1 + 3, HV.y0, HV.face, HV.y1, 3), HV.z0, HV.z1, { tone: "hi", bevel: 0.6, extra: Dots(screws, { size: 0.5 }) });
  // mufele cablurilor DC+ și DC− în conector
  for (const y of HV.pins) {
    const F = G.frameOf([HV.face, y, HV.z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
    discOn("carcasaInv", "carcasaInv.hv-plug", 0, 12, 9.5, { F, tone: "mid", bevel: 0.4, extra: Ln(G.circleOf(F, 12, 6.5, P), { tone: "lo" }) });
  }
}
// furtunurile de lichid (tur, retur) și cablurile HV (DC+, DC−) coboară la bancă prin spatele unității (−y)
pipe("carcasaInv", "carcasaInv.hose", [[TUB.x1 + 15, -92, 414], [185, -92, 414], [185, -188, 414], [185, -188, 22]], 4.5, { tone: "mid", fit: 1.7 });
pipe("carcasaInv", "carcasaInv.hose", [[TUB.x1 + 15, -58, 414], [215, -58, 414], [215, -176, 414], [215, -176, 22]], 4.5, { tone: "mid", fit: 1.7 });
pipe("carcasaInv", "carcasaInv.hv-cable", [[HV.face + 12, 0, HV.z], [254, 0, HV.z], [254, -188, HV.z], [254, -188, 26]], 4, { tone: "lo", fit: 1.65 });
pipe("carcasaInv", "carcasaInv.hv-cable", [[HV.face + 12, 40, HV.z], [278, 40, HV.z], [278, -178, HV.z], [278, -178, 26]], 4, { tone: "lo", fit: 1.65 });
// capacul invertorului (singura inscripție din desen)
{
  const lid = planOf(TUB.x0, TUB.y0, TUB.x1, TUB.y1, 6);
  const top = TUB.z1 + 8;
  const screws = [];
  for (let x = TUB.x0 + 8; x <= TUB.x1 - 7; x += 48.5) for (const y of [TUB.y0 + 5, TUB.y1 - 5]) screws.push([x, y]);
  for (const y of [-40, 40]) for (const x of [TUB.x0 + 5, TUB.x1 - 5]) screws.push([x, y]);
  const plate = planOf(-20, -40, 60, 40, 3);
  const extra =
    Ln(screws.map(([x, y]) => k.ring(x, y, 2, top, P, 12)).join(""), { tone: "lo" }) +
    Dots(screws.map(([x, y]) => at([x, y, top])), { size: 0.45 }) +
    S(k.slabOf(plate, top, 1.2, P, 3, 0.3), { tone: "hi" }) +
    Ln(k.planOutline(k.insetPlan(plate, 2.5), top + 1.2, P, 3), { tone: "faint" }) +
    k.faceTextSvg(k.topMatrix([-10, 4], top + 1.2, P, "x"), `SiC · ${M.INVERTER.bus} V`, { size: 9, tone: "mid" });
  block("capacInv", "capacInv.lid", lid, TUB.z1, top, { tone: "hi", steps: 6, bevel: 1.2, extra, inner: Ln(k.sideSeam(lid, TUB.z1 + 3, P, 6), { tone: "faint" }) });
}
// etajul de putere: 3 module SiC (lung pe y), condensatorii DC-link, bara DC laminată, barele de fază și senzorii
const MOD = { y0: -80, y1: 26, base: CP.z1, plate: CP.z1 + 4, top: CP.z1 + 26, pad: CP.z1 + 30 }; // 406, 410, 432, 436
const BAR = { z0: MOD.pad, z1: MOD.pad + 12, half: 1.5 };
const SLEEVE = [110, 125]; // manșonul izolant al barei prin crestătura peretelui
for (const ph of PHASES) {
  const c = ph.c;
  const basePlan = planOf(c - 31, MOD.y0, c + 31, MOD.y1, 1);
  block("putere", "putere.baseplate", basePlan, MOD.base, MOD.plate, { tone: "hi", bevel: 0.3, extra: Dots(k.corners(basePlan, 3.5).map(([x, y]) => at([x, y, MOD.plate])), { size: 0.55 }) });
  const body = planOf(c - 27, MOD.y0 + 3, c + 27, MOD.y1 - 3, 3);
  const label = [0, 1, 2].map((row) => k.lineOnTop([c + 6 + row * 5, MOD.y0 + 30], [c + 6 + row * 5, MOD.y0 + 30 + [34, 26, 30][row]], MOD.top, P)).join("");
  block("putere", "putere.module", body, MOD.plate, MOD.top, { tone: "mid", steps: 4, bevel: 0.8, inner: Ln(k.sideSeam(body, MOD.plate + 6, P, 4), { tone: "faint" }), extra: Ln(label, { tone: "lo", free: true }) });
  for (const [x, y, r] of [
    [c - 12, -68, 5],
    [c + 12, -68, 5],
    [c, 12, 6],
  ])
    post("putere", "putere.terminal", x, y, r, MOD.top, MOD.pad, { tone: "hi", steps: 6, extra: Dots([at([x, y, MOD.pad])], { size: 0.7, tone: "lo" }) });
  for (const y of [-44, -12]) block("putere", "putere.gate-pins", planOf(c - 25, y, c - 21, y + 8, 0.4), MOD.top, 444, { tone: "lo", bevel: 0 });
  // bara de fază: tronson pe y până la senzor, senzor, tronson până la manșon, manșon, tronson afară, tronson pe x, coborârea
  const y1 = ph.y + 1.5;
  block("putere", "putere.bar", planOf(c - BAR.half, 6, c + BAR.half, 60, 0.3), BAR.z0, BAR.z1, { tone: "hi", bevel: 0 });
  const sensorPlan = planOf(c - 13, 60, c + 13, 78, 1.5);
  const win = [
    [c - 3, 78, BAR.z0 - 1.5],
    [c + 3, 78, BAR.z0 - 1.5],
    [c + 3, 78, BAR.z1 + 1.5],
    [c - 3, 78, BAR.z1 + 1.5],
  ].map(at);
  const sensorShapes = [
    A.box([c - 13, 60, CP.z1], [c + 13, 78, BAR.z0 - 1.5]),
    A.box([c - 13, 60, BAR.z1 + 1.5], [c + 13, 78, BAR.z1 + 6]),
    A.box([c - 13, 60, BAR.z0 - 1.5], [c - 3, 78, BAR.z1 + 1.5]),
    A.box([c + 3, 60, BAR.z0 - 1.5], [c + 13, 78, BAR.z1 + 1.5]),
  ];
  block("putere", "putere.sensor", sensorPlan, CP.z1, BAR.z1 + 6, { tone: "mid", bevel: 0.5, shapes: sensorShapes, extra: `<path class="up-void" d="${k.pathOf(win, true)}"/>` + Ln(k.pathOf(win, true), { tone: "lo" }) });
  block("putere", "putere.bar", planOf(c - BAR.half, 78, c + BAR.half, SLEEVE[0], 0.3), BAR.z0, BAR.z1, { tone: "hi", bevel: 0 });
  block("putere", "putere.sleeve", planOf(c - 3, SLEEVE[0], c + 3, SLEEVE[1], 0.8), BAR.z0 - 1.5, BAR.z1 + 1.5, { tone: "lo", bevel: 0.3, inner: Ln(k.sideSeam(planOf(c - 3, SLEEVE[0], c + 3, SLEEVE[1], 0.8), BAR.z0 + 6, P, 3), { tone: "faint" }) });
  // bara de fază de afară: coborârea, tronsonul pe x și tronsonul pe y, ca o singură piesă (desenate de la spate la față)
  {
    const xa = c > ph.x ? ph.x + 6 : ph.x - 6;
    const xb = c > ph.x ? c - BAR.half : c + BAR.half;
    const runs = [
      [planOf(ph.x - 6, ph.y - 1.5, ph.x + 6, ph.y + 1.5, 0.3), TERM.post, BAR.z1],
      ...(Math.abs(xb - xa) > 0.6 ? [[planOf(xa, ph.y - 1.5, xb, ph.y + 1.5, 0.3), BAR.z0, BAR.z1]] : []),
      [planOf(c - BAR.half, SLEEVE[1], c + BAR.half, y1, 0.3), BAR.z0, BAR.z1],
    ];
    const id = R.nameFor("putere.phase");
    const shapes = runs.map(([plan, z0, z1]) => record({ ...A.box([plan.x, plan.y, z0], [plan.x + plan.w, plan.y + plan.d, z1]), ...meta("putere", id), move: PIECES.putere.move, ride: "putere", piece: "putere" }));
    const svg = runs.map(([plan, z0, z1]) => S(k.slabOf(plan, z0, z1 - z0, P, 3, 0), { tone: "hi" })).join("") + Dots([at([ph.x, ph.y + 1.5, TERM.post + 5])], { size: 0.8, tone: "lo" });
    put("putere", [c, ph.y, BAR.z0], svg, shapes, { name: id });
  }
}
{
  // condensatorii DC-link (4 cutii MKP1848H) și bara DC laminată peste bornele DC ale modulelor
  for (const [x0, x1] of [
    [-60, -14],
    [-12, 34],
    [36, 82],
    [84, 130],
  ]) {
    const plan = planOf(x0, -112, x1, -86, 1.5);
    block("putere", "putere.cap", plan, CP.z1, MOD.pad, { tone: "hi", bevel: 0.6, inner: Ln(k.sideSeam(plan, MOD.pad - 5, P, 3), { tone: "faint" }) });
  }
  const bus = planOf(-57, -112, 127, -60, 1.5);
  const nuts = PHASES.flatMap((ph) => [at([ph.c - 12, -68, MOD.pad + 4]), at([ph.c + 12, -68, MOD.pad + 4])]);
  block("putere", "putere.dc-bus", bus, MOD.pad, MOD.pad + 4, { tone: "mid", bevel: 0.4, inner: Ln(k.sideSeam(bus, MOD.pad + 2, P, 3), { tone: "faint" }), extra: Dots(nuts, { size: 0.9, tone: "lo" }) });
}
// driverele: trei plăci (câte două 1EDI3035AS) pe pinii de poartă ai modulelor
for (const ph of PHASES) {
  const c = ph.c;
  const plan = planOf(c - 28, -50, c + 20, 4, 1);
  const chips = [
    [-16, -36],
    [-16, -16],
  ];
  const extra =
    chips.map(([dx, y]) => S(k.slabOf(planOf(c + dx, y, c + dx + 8, y + 12, 0.4), 446, 1.6, P, 2), { tone: "mid" })).join("") +
    S(k.slabOf(planOf(c + 2, -42, c + 14, -30, 0.6), 446, 3, P, 2, 0.2), { tone: "mid" }) +
    Ln(k.planOutline(k.insetPlan(plan, 2), 446, P, 2), { tone: "faint" }) +
    Dots(k.dotGrid(c + 4, -20, 4, 2, 3.5, 446, P), { size: 0.4, tone: "lo" });
  block("drivere", "drivere.board", plan, 444, 446, { tone: "hi", bevel: 0, extra });
}
// placa de comandă pe distanțieri: microcontrolerul, conectorul semnalelor, conectorul rezolverului, componente
{
  const plan = planOf(-64, -92, 134, 36, 2);
  const chip = planOf(10, -40, 38, -12, 1);
  const parts =
    S(k.slabOf(chip, 460, 2.4, P, 2, 0.3), { tone: "mid" }) +
    S(k.slabOf(planOf(70, 18, 104, 32, 0.6), 460, 6, P, 2, 0.3), { tone: "mid" }) +
    S(k.slabOf(planOf(-40, 18, -14, 32, 0.6), 460, 5, P, 2, 0.3), { tone: "mid" }) +
    S(k.slabOf(planOf(60, -70, 78, -52, 0.6), 460, 2, P, 2, 0.2), { tone: "mid" }) +
    S(k.slabOf(planOf(-30, -70, -12, -52, 0.6), 460, 2, P, 2, 0.2), { tone: "mid" }) +
    Ln(k.planOutline(k.insetPlan(plan, 3), 460, P, 2), { tone: "faint" }) +
    Dots(STANDOFFS.map(([x, y]) => at([x, y, 460])), { size: 0.9, tone: "lo" }) +
    Dots(k.dotGrid(-50, -80, 12, 3, 4, 460, P), { size: 0.4, tone: "lo" }) +
    Dots(k.dotGrid(50, -24, 6, 2, 4, 460, P), { size: 0.4, tone: "lo" });
  block("comanda", "comanda.board", plan, 458, 460, { tone: "hi", bevel: 0, extra: parts });
}

// ================================================================== settle + page
console.log(`geometry ${((Date.now() - T0) / 1000).toFixed(1)} s · ${R.items.length} items · ${R.solids.length} solids`);
const FAST = process.argv.includes("--fast");
A.settle(R, P, FAST ? { states: [0, 1, ...A.prefixStates(STAGGER)], step: 0.5 } : { step: 0.5 });
console.log(`settled ${((Date.now() - T0) / 1000).toFixed(1)} s`);
const items = R.items.slice().sort((a, b) => a.key - b.key);
const groups = items.map((item, index) => {
  const [mx, my, mz] = item.move;
  return `<g class="it" data-piece="${item.piece}"${item.ride !== item.piece ? ` data-ride="${item.ride}"` : ""} data-k="${item.key.toFixed(2)}" data-m="${f1(mx)},${f1(my)},${f1(mz)}" data-i="${index}">${item.svg}</g>`;
});

// Camera: asamblată, unitatea e încadrată strâns și centrată; desfăcută, cadrul se lărgește lin până cuprinde tot.
const boundsOn = (points) => {
  const screen = points.map(at);
  const xs = screen.map((p) => p[0]);
  const ys = screen.map((p) => p[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};
const ASSEMBLED = boundsOn([...k.boxCorners(PLATE, -22, 0), ...LID_BOX, ...REAR_BOX, ...OUT_BOX]);
const CAM = (() => {
  const w = ASSEMBLED.x1 - ASSEMBLED.x0;
  const h = ASSEMBLED.y1 - ASSEMBLED.y0;
  const a = Math.min(1.12, (W * 0.66) / w, (H - 40) / h);
  const cx = (ASSEMBLED.x0 + ASSEMBLED.x1) / 2;
  const cy = (ASSEMBLED.y0 + ASSEMBLED.y1) / 2;
  return { a: f1(a * 1000) / 1000, tx: f1(W / 2 - a * cx), ty: f1(H / 2 - a * cy) };
})();
console.log("camera", CAM, "assembled", ASSEMBLED);

const SAY = M.sayings();
const O = at([0, 0, 0]);
const vec = (p) => {
  const q = at(p);
  return [q[0] - O[0], q[1] - O[1]];
};
const DATA = {
  V,
  EX: vec([1, 0, 0]),
  EY: vec([0, 1, 0]),
  EZ: vec([0, 0, 1]),
  cam: CAM,
  spin: { centre: at(onAxis(SPIN.s)), U: vec([0, 1, 0]), Z: vec([0, 0, 1]), r: SPIN.r, count: SPIN.count, index: [64, 79.5] },
  topRpm: M.rpmAtKmh(M.WHEEL.vMax),
  slow: 40,
  pieces: Object.fromEntries(Object.entries(PIECES).map(([id, p]) => [id, { name: p.name, say: SAY.pieces[id] ?? "" }])),
  stagger: STAGGER,
  spring: SPRING,
  order: ORDER,
  idle: { rest: SAY.rest, apart: SAY.apart(STAGGER.length), opening: SAY.opening, closing: SAY.closing },
};

const top = M.drive(DATA.topRpm);
const base = M.drive(M.baseRpm());
const inv = M.INVERTER;
const LABEL_TEXT =
  "Unitatea de propulsie spate, în izometrie, pe un banc de montaj: motorul cu flux axial YASA YM720 culcat pe două leagăne, cu carcasa, capacele, flanșa de montaj și cutia de borne turnată pe flanc; în față reductorul planetar, capacul lui, flanșa de ieșire, articulația homocinetică și planetara spre roată; deasupra, invertorul SiC într-o cuvă pe patru bosaje turnate pe carcasă, cu capac, conector HV și cablurile lui spre bancă, două furtune de lichid și trei bare de fază care coboară prin manșoane și cleme la bornele motorului; dedesubt, două țevi de ulei spre blocul pompei. Desfăcut, se văd rotoarele, statorul cu segmente, un segment cu bobina lui, rulmenții și rezolverul din capace, dantura interioară a coroanei, soarele prin portsatelit, sateliții, modulele SiC, plăcile de driver și placa de comandă.";
const svg = k.figureSvg({ width: W, height: H, label: LABEL_TEXT, body: [`<g class="up-cam">`, ...back, `<g class="up-items">${groups.join("")}</g>`, `</g>`], className: "up-svg" });

const PARTS = ORDER.map((id, index) => `<button type="button" class="up-part" data-part="${id}"><span class="up-num">${String(index + 1).padStart(2, "0")}</span>${PIECES[id].name}</button>`).join("");
const corners = `<div class="iso-plate-corners" aria-hidden="true"><span class="iso-plate-corner" data-corner="fig">Fig. 8</span><span class="iso-plate-corner" data-corner="title">Unitate spate · YM720 + 1:${M.ratio()} + SiC</span><span class="iso-plate-corner" data-corner="hint"><span class="up-hint">Treceți cu mouse-ul peste unitate ca s-o desfaceți</span></span><span class="iso-plate-corner" data-corner="readout" data-readout>${SAY.rest}</span></div>`;
const stage = `<div class="up-stage" tabindex="0" role="slider" aria-label="Unitatea de propulsie spate. Treceți cu mouse-ul sau apăsați Spațiu ca s-o desfaceți; săgețile stânga și dreapta aleg subansamblurile, săgețile sus și jos schimbă turația, Escape o asamblează." aria-valuemin="0" aria-valuemax="${ORDER.length}" aria-valuenow="0" aria-valuetext="Asamblată">${svg}<span class="up-live" aria-live="polite" data-live></span></div>`;
const caption =
  `Una din cele două unități spate identice (mașina are 3 motoare: unul față, două spate, fiecare cu reductorul lui spre roata lui; ca la unitatea spate Mercedes-AMG cu două motoare cu flux axial). ` +
  `YASA YM720 (${ro(M.YM720.peakPower / 1000)} kW / ${ro(M.YM720.peakTorque)} N·m vârf 30 s, ${ro(M.YM720.contPower / 1000)} kW / ${ro(M.YM720.contTorque)} N·m continuu, ${ro(M.YM720.maxRpm)} rot/min, ${M.YM720.mass} kg, Ø${M.YM720.diameter} × ${M.YM720.length} mm, răcit cu ulei dielectric) are un singur stator din segmente separate, fiecare cu miez SMC și bobina lui, fără jug, între două discuri rotorice cu magneți. YASA nu publică numărul de segmente, de poli, rulmenții sau dantura: figura folosește alegerile proiectului, ${M.MOTOR_MODEL.slots} segmente (ales), câte ${M.MOTOR_MODEL.magnets} de magneți pe disc (p = ${M.MOTOR_MODEL.p}, ipoteză) și doi rulmenți ${BR.name} (aleși). ` +
  `Reductorul are dantura aleasă de proiect: soarele (${M.GEAR.Zs} d.) e canelat pe arbore, coroana (${M.GEAR.Zr} d.) e fixă, iar portsatelitul cu ${M.GEAR.planets} sateliți (${M.GEAR.Zp} d.) dă ieșirea: i = 1 + ${M.GEAR.Zr}/${M.GEAR.Zs} = ${M.ratio()}, deci ${ro(M.YM720.peakTorque)} N·m devin ${ro(base.wheelTorque)} N·m la roată (η = ${ro(M.GEAR.eta, 2)}, ipoteză), adică ${ro(base.force)} N pe roata de ${ro(M.WHEEL.rDyn, 2)} m până la ${ro(base.motorRpm)} rot/min. ` +
  `La ${ro(M.WHEEL.vMax, 1)} km/h motorul face ${ro(top.motorRpm)} rot/min și roata ${ro(top.wheelRpm)}; cuplul la roată scade la ${ro(top.wheelTorque)} N·m. Comanda de turație se oprește la ${ro(top.motorRpm)} rot/min: atât cere viteza maximă a mașinii, deși motorul ar permite ${ro(M.YM720.maxRpm)}. ` +
  `Invertorul: ${inv.modules} semipunți ${inv.module.name} (${ro(inv.module.v)} V, ${inv.module.a} A la ${inv.module.tc} °C, ${ro(inv.module.rds * 1000, 2)} mΩ) pe o placă rece cu lichid, drivere izolate ${inv.driver} (câte două pe semipunte), condensatori DC-link ${inv.dcLink} (${ro(inv.dcLinkV)} V c.c.), senzori de curent ${inv.sensor} (${inv.sensorA} A), PWM ${ro(inv.pwm / 1000)} kHz și control vectorial de curent; la ${ro(top.motorRpm)} rot/min frecvența electrică e ${ro(top.fe)} Hz, deci ${ro(top.pulses, 1)} impulsuri PWM pe perioadă. ` +
  `Semnele de pe flanșa de ieșire se rotesc de ${DATA.slow} de ori mai încet decât roata. Modulul danturii (${M.GEAR.module} mm), cotele reductorului, ale cuvei și ale băncii nu sunt publicate: sunt alese plauzibil.`;
const KEYS = [
  { mark: "lit", label: "Subansamblul ales" },
  { mark: "raised", label: `${M.MOTOR_MODEL.slots} segmente · 2 × ${M.MOTOR_MODEL.magnets} magneți · soare ${M.GEAR.Zs}, sateliți ${M.GEAR.Zp}, coroană ${M.GEAR.Zr} (alese)` },
  { mark: "flat", label: `3 bare de fază U, V, W spre cutia de borne` },
];
const keysHtml = `<span class="iso-keys">${KEYS.map((key) => `<span class="iso-key"><svg class="iso-swatch" data-mark="${key.mark}" viewBox="0 0 16 10" aria-hidden="true">${key.mark === "flat" ? `<path d="M2 6.5 8 3.5 14 6.5 8 9.5Z"/>` : `<path d="M2 4.5 8 1.5 14 4.5 14 6 8 9 2 6Z"/><path class="iso-swatch-crease" d="M2 4.5 8 7.5 14 4.5"/>`}</svg>${key.label}</span>`).join("")}</span>`;
const body = `<figure class="iso-figure up"><div class="iso-plate">${corners}${stage}</div><figcaption class="iso-legend"><span class="up-parts">${PARTS}</span>${keysHtml}<span class="iso-caption">${caption}</span></figcaption></figure>`;

const CSS = readFileSync(join(HERE, "unitate.css"), "utf8");
// verificări: dantura aleasă dă raportul temei, iar turația la v_max e cea din etapa 3
potriveste("raportul reductorului", M.ratio(), REZ.tema.k_rd);
potriveste("turația motorului la v_max", M.rpmAtKmh(M.WHEEL.vMax), REZ.tema.n_m_vmax);
const MODEL_SRC = await modelScript(join(HERE, "model.mjs"));
const LIVE = readFileSync(join(HERE, "live.js"), "utf8").replace("__DATA__", JSON.stringify(DATA));
const page = k.pageHtml({ title: "Unitatea de propulsie spate", theme: THEME, body: `<style>${CSS}</style>${body}`, script: kitScript() + "\n" + MODEL_SRC + "\n" + LIVE, width: 1140 }).replace('<html lang="en">', '<html lang="ro">');
const name = THEME === "light" ? "unitate-propulsie-spate-light.html" : "unitate-propulsie-spate.html";
writeFileSync(join(HERE, name), page);
console.log("wrote", name, `${(page.length / 1024).toFixed(0)} KB`, `${items.length} items`, `${((Date.now() - T0) / 1000).toFixed(1)} s`);

// Perechi care se întrepătrund pe ecran doar în zbor, verificate la 8× (numite una câte una).
// Arborele iese din alezajele carcasei și ale capacului spate, segmentul din buzunarul lui, rotorul spate prin
// flanșa din spate, canelura prin butucul capacului față, sateliții și soarele prin fața deschisă a coroanei.
const ALLOW = [
  ["rotorF.shaft*", "carcasa.shell"],
  ["rotorF.shaft*", "carcasa.flange"],
  ["rotorF.shaft*", "carcasa.stator"],
  ["rotorF.shaft*", "carcasa.rear-flange"],
  ["rotorF.shaft*", "rotorS.yoke"],
  ["rotorF.shaft*", "capacS.cover"],
  ["rotorF.shaft*", "capacS.hub"],
  ["rotorF.shaft*", "capacS.resolver"],
  ["rotorF.shaft*", "capacF.cover"],
  ["rotorF.spline", "capacF.boss"],
  ["rotorF.spline", "capacF.cover"],
  ["segment.coil*", "carcasa.shell"],
  ["segment.coil*", "carcasa.flange"],
  ["segment.coil*", "carcasa.stator"],
  ["segment.core", "carcasa.flange"],
  ["segment.core", "carcasa.stator"],
  ["segment.shoe-rear", "carcasa.shell"],
  ["segment.shoe-rear", "carcasa.flange"],
  ["segment.shoe-rear", "carcasa.stator"],
  ["rotorS.magnet*", "carcasa.rear-flange"],
  ["rotorS.yoke", "carcasa.rear-flange"],
  ["planetar.planet*", "coroana.housing"],
  ["planetar.sun", "coroana.housing"],
  ["planetar.carrier", "coroana.housing"],
];
A.auditOrExit(R, P, { allow: ALLOW });
