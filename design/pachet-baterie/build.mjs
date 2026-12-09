// Fig. — Pachetul de tracțiune 190s31p: 19 module 10s31p și unitatea de deconectare (BDU).
// node build.mjs [--light] [--audit]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../kit/iso-kit.mjs";
import * as G from "../kit/lathe.mjs";
import { tubePieces, tubeSvg } from "../kit/tube.mjs";
import * as A from "../kit/audit.mjs";
import { kitScript } from "../scripts/inline-kit.mjs";
import * as M from "./model.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const THEME = process.argv.includes("--light") ? "light" : "dark";
const T0 = Date.now();

const CELL = M.CELL;
const MOD = M.moduleOf();
const PACK = M.packOf();
const SIZE = M.sizeOf();
const ro = M.ro;

// ------------------------------------------------------------------ layout (1 unitate = 4 mm)
const GM = M.GEOM;
const W = 1000;
const H = 840;
const AZ = 30;
const EL = 38;
const X_IN = 200; // fața interioară a longeronului
const X_OUT = X_IN + GM.sill; // 214
const Y_FRONT_IN = 283.5;
const LANE = 10; // culoar de serviciu în spate (bara de trecere, ales)
const yTop = (r) => Y_FRONT_IN - (GM.slot + GM.cross) * r;
const yBot = (r) => yTop(r) - GM.slot;
const Y_REAR_IN = yBot(9) - LANE; // -293.5
const Y_FRONT = Y_FRONT_IN + GM.wall; // 287.5
const Y_REAR = Y_REAR_IN - GM.wall; // -297.5
const SILL_H = 24;
const FLOOR = -3;
const CH = GM.channel / 2; // 8

// modul (coordonate locale u de-a lungul modulului, de la capătul interior; v pe lățime, de la marginea „−”)
const ML = GM.moduleL; // 190
const MW = GM.moduleW; // 53
const Z_CELL0 = 2; // fundul celulelor (suportul inferior)
const Z_CELL = Z_CELL0 + GM.cellH; // 19.54, vârful celulelor = marginea carcasei
const Z_CARRIER = 20.1; // suportul superior
const Z_TOP = 20.5; // fața barelor de sus
const Z_END = 21.5; // plăcile de capăt
const Z_POST = 22; // borna
const Z_LINK = 23; // bara de legătură
const Z_NUT = 24; // piulița
const Z_BOARD = 22.5; // placa BMS slave pe distanțieri
const Z_CONN = 25.5; // conectorii lanțului daisy
const Z_CABLE = 24.2;
const CAB_R = 0.55;
const R_CELL = GM.cellR;
const R_HOLE = 1.9;
const PITCH = GM.pitch;
const ROWG = GM.row;
const U0 = 6.6;
const V0 = 4.674;
const cellU = (i, j) => U0 + PITCH * i + (j % 2 ? PITCH / 2 : 0);
const cellV = (j) => V0 + ROWG * j;
const mids = [0, 2, 4, 6, 8].map((j) => cellV(j) + ROWG / 2);
const PLATES = [
  [1.2, mids[0] - 0.15, [0]],
  [mids[0] + 0.15, mids[1] - 0.15, [1, 2]],
  [mids[1] + 0.15, mids[2] - 0.15, [3, 4]],
  [mids[2] + 0.15, mids[3] - 0.15, [5, 6]],
  [mids[3] + 0.15, mids[4] - 0.15, [7, 8]],
  [mids[4] + 0.15, 51.8, [9]],
];
const POST_U = 184.2;
const POST_NEG = (PLATES[0][0] + PLATES[0][1]) / 2;
const POST_POS = (PLATES[5][0] + PLATES[5][1]) / 2;
const BOARD = { u0: 150, u1: 178, v0: 8, v1: 45 };
const COM_U = 170;
const COML = [17.5, 20];
const COMH = [33, 35.5];
const PORTS = [
  [16, 4],
  [37, 10],
];

// rânduri: 0 = față (BDU + modulul 19), 9 = spate
const MODS = [];
for (let n = 1; n <= 9; n++) MODS.push({ n, side: 1, row: n });
for (let n = 10; n <= 18; n++) MODS.push({ n, side: -1, row: 19 - n });
MODS.push({ n: 19, side: -1, row: 0 });
const HERO = 2;

function mapper(side, row) {
  const xy = (u, v) => [side > 0 ? CH + u : -CH - u, side > 0 ? yTop(row) - 0.5 - v : yBot(row) + 0.5 + v];
  const plan = (u0, u1, v0, v1, r = 0.4) => {
    const [ax, ay] = xy(u0, v0);
    const [bx, by] = xy(u1, v1);
    return { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), d: Math.abs(by - ay), r };
  };
  return { xy, plan, side, row, p3: (u, v, z) => [...xy(u, v), z] };
}

// ------------------------------------------------------------------ explode
const PIECES = {
  lid: { name: "Capac", move: [-330, -280, 40] },
  bdu: { name: "BDU: contactoare, siguranță, pirosiguranță", move: [0, 0, 30] },
  bducover: { name: "", move: [0, 0, 62] },
  bms: { name: "BMS master + punte BQ79600", move: [0, 0, 0] },
  modules: { name: "19 module 10s31p", move: [0, 0, 0] },
  slave: { name: "Bare de celule + BMS slave (modulul 2)", move: [0, 0, 44] },
  cell: { name: "Celula Molicel P50B", move: [0, 0, 24] },
  links: { name: "Bare HV între module + lanț daisy", move: [0, 0, 0] },
  cooling: { name: "Răcire cu ulei dielectric", move: [0, 0, 0] },
  tray: { name: "Cuvă + cadru anti-impact", move: [0, 0, 0] },
};
const WAIT = ["w1", "w2", "w3", "w4", "w5", "w6", "w7", "w8"];
for (const id of WAIT) PIECES[id] = { name: "", move: [0, 0, 0] };
const STAGGER = ["lid", ...WAIT, "bducover", "bdu", "slave", "cell", "bms", "modules", "links", "cooling", "tray"];
const SPRING = { stagger: 0.05, stiffness: 64, damping: 14.2, substeps: 4 };
const ORDER = ["lid", "bdu", "bms", "modules", "slave", "cell", "links", "cooling", "tray"];

// ------------------------------------------------------------------ camera
const LID_PLAN = { x: -X_OUT, y: Y_REAR, w: 2 * X_OUT, d: Y_FRONT - Y_REAR, r: 3 };
const lidAway = PIECES.lid.move;
const P = k.fitProjection(
  [
    ...k.boxCorners({ x: -X_OUT - 14, y: Y_REAR, w: 2 * X_OUT + 28, d: Y_FRONT - Y_REAR + 6 }, FLOOR, 32),
    ...k.boxCorners({ x: LID_PLAN.x + lidAway[0], y: LID_PLAN.y + lidAway[1], w: LID_PLAN.w, d: LID_PLAN.d }, 24 + lidAway[2], 32 + lidAway[2]),
  ],
  W,
  H,
  { pad: 26, azimuth: AZ, elevation: EL },
);
const V = G.viewOf(P);
const KS = G.scaleOf(P);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const Ln = (d, style) => k.lineSvg(d, style);
const Dots = (points, style) => k.dotsSvg(points, style);
const f1 = (v) => Math.round(v * 10) / 10;
const f2 = (v) => Math.round(v * 100) / 100;
const O = at([0, 0, 0]);
const EXs = G.sub3([...at([1, 0, 0]), 0], [...O, 0]);
const EYs = G.sub3([...at([0, 1, 0]), 0], [...O, 0]);
const EZs = G.sub3([...at([0, 0, 1]), 0], [...O, 0]);
const ELL_A = Math.hypot(EXs[0], EYs[0]); // semiaxa orizontală a unui cerc orizontal de rază 1
const ELL_B = Math.hypot(EXs[1], EYs[1]);
const ZS = -EZs[1]; // px pe unitate de înălțime

// elipse relative (arce SVG) pentru cercuri orizontale
const ellipse = ([cx, cy], r) => {
  const a = f2(r * ELL_A);
  const b = f2(r * ELL_B);
  return `M${f2(cx - a)} ${f2(cy)}a${a} ${b} 0 1 0 ${f2(2 * a)} 0a${a} ${b} 0 1 0 ${f2(-2 * a)} 0Z`;
};
// semilună (peretele găurii) între vârful găurii la Z_TOP și vârful celulei la Z_CELL
const CRESCENT = (() => {
  const a1 = R_HOLE * ELL_A;
  const b1 = R_HOLE * ELL_B;
  const a2 = R_CELL * ELL_A;
  const b2 = R_CELL * ELL_B;
  const d = (Z_TOP - Z_CELL) * ZS;
  let lo = -b1;
  let hi = b1;
  const f = (y) => a1 * a1 * (1 - (y * y) / (b1 * b1)) - a2 * a2 * (1 - ((y - d) * (y - d)) / (b2 * b2));
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (Math.sign(f(mid)) === Math.sign(f(lo))) lo = mid;
    else hi = mid;
  }
  const y0 = (lo + hi) / 2;
  const x0 = a1 * Math.sqrt(Math.max(0, 1 - (y0 * y0) / (b1 * b1)));
  return { rel: `m${f2(-x0)} ${f2(y0)}a${f2(a1)} ${f2(b1)} 0 ${y0 > 0 ? 1 : 0} 1 ${f2(2 * x0)} 0a${f2(a2)} ${f2(b2)} 0 0 0 ${f2(-2 * x0)} 0z`, d };
})();

// ------------------------------------------------------------------ recorder
const R = A.recorder(P, { order: STAGGER, spring: SPRING });
const record = R.solid;
function put(piece, ref, svg, shapes, { bias = 0, ride, name, route, chunk } = {}) {
  const r = ride ?? piece;
  return R.put({ piece, ride: r, at: ref, bias, svg, move: PIECES[r].move, shapes, name: name ?? R.nameFor(`${piece}.item`), route, chunk });
}
const box3 = (name, [x0, y0, z0], [x1, y1, z1], meta = {}) => record(A.box([x0, y0, z0], [x1, y1, z1], { name, ...meta }));
const planOf = ([x0, y0], [x1, y1], r = 0.4) => ({ x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), d: Math.abs(y1 - y0), r });
const slab = (plan, z0, z1, style = {}, { steps = 2, bevel = 0, inner = "" } = {}) => S(k.slabOf(plan, z0, z1 - z0, P, steps, bevel), { tone: "mid", ...style, inner });
const recSlab = (name, plan, z0, z1, meta = {}) => record(A.box([plan.x, plan.y, z0], [plan.x + plan.w, plan.y + plan.d, z1], { name, ...meta }));
const cyl = (x, y, r, z0, z1, style = {}, { steps = 24, bevel = 0, inner = "" } = {}) => S(k.cylinder(x, y, r, z0, z1 - z0, P, steps, bevel), { tone: "mid", ...style, inner });
const recCyl = (name, x, y, r, z0, z1, meta = {}) => record(A.cylinder(x, y, r, z0, z1 - z0, { name, ...meta }));
const centre = (plan, z0, z1) => [plan.x + plan.w / 2, plan.y + plan.d / 2, (z0 + z1) / 2];
function block(piece, name, plan, z0, z1, style = {}, opts = {}) {
  const id = R.nameFor(name);
  return put(piece, centre(plan, z0, z1), slab(plan, z0, z1, style, opts) + (opts.extra ?? ""), [recSlab(id, plan, z0, z1, opts.meta)], { bias: opts.bias, ride: opts.ride, name: id });
}
function post(piece, name, x, y, r, z0, z1, style = {}, opts = {}) {
  const id = R.nameFor(name);
  return put(piece, [x, y, (z0 + z1) / 2], cyl(x, y, r, z0, z1, style, opts) + (opts.extra ?? ""), [recCyl(id, x, y, r, z0, z1, opts.meta)], { bias: opts.bias, ride: opts.ride, name: id });
}
function discAlong(piece, name, F, s0, s1, r, style = {}, opts = {}) {
  const id = R.nameFor(name);
  const paths = G.disc(s0, s1, r, F, P, { bevel: opts.bevel ?? 0 });
  return put(piece, G.add3(F.o, G.mul3(F.a, (s0 + s1) / 2)), S(paths, { tone: "mid", ...style, inner: opts.inner ?? "" }) + (opts.extra ?? ""), [record(A.disc(F, s0, s1, r, { name: id, ...(opts.meta ?? {}) }))], { bias: opts.bias, ride: opts.ride, name: id });
}
const hexNut = (x, y, z0, h = 1, r = 1.25) => cyl(x, y, r, z0, z0 + h, { tone: "hi" }, { steps: 6, bevel: 0.2 });

// ------------------------------------------------------------------ cables (lanț daisy)
const CABLES = [];
function cable(piece, points, { ride, name, free = [false, false], bend = 2.4 } = {}) {
  const r = CAB_R;
  const route = G.fillet(points, bend, 10, { P, tube: r });
  CABLES.push({ piece, route });
  const total = G.pathLength(route);
  const SHELL = 2.2;
  const id = R.nameFor(name ?? `${piece}.cable`);
  const rr = ride ?? piece;
  R.route(id, route, r, { owner: id, limp: true, gaps: [[0, SHELL], [total - SHELL, total]], free, rims: [r * 2, r * 2], piece, move: PIECES[rr].move, ride: rr });
  tubePieces(route, r, P, { maxLength: 12, spacing: 1, gaps: [[0, SHELL], [total - SHELL, total]] }).forEach((part, index) =>
    put(piece, part.mid, tubeSvg(part, { tone: "mid" }), [A.tube(part.points, part.radii)], { ride, name: `${id}:${index}`, route: id, chunk: index }),
  );
  [0, 1].forEach((index) => {
    const end = index ? route[route.length - 1] : route[0];
    const tangent = G.tangentAlong(route, index ? total : 0);
    const F = G.frameAlong(end, tangent);
    const [s0, s1] = index ? [-SHELL, 0] : [0, SHELL];
    const sid = `${id}.shell${index}`;
    put(piece, G.add3(end, G.mul3(tangent, (s0 + s1) / 2)), S(G.disc(s0, s1, r * 2, F, P, { bevel: 0.2 }), { tone: "mid" }), [record(A.disc(F, s0, s1, r * 2, { name: sid, owner: id }))], { ride, bias: 0.05, name: sid });
  });
  return route;
}

// ================================================================== TRAY (cuvă, cadru, pereți)
const back = [];
const TRAY_PLAN = { x: -X_OUT, y: Y_REAR, w: 2 * X_OUT, d: Y_FRONT - Y_REAR, r: 3 };
back.push(`<path class="iso-halo" d="${k.haloOf(TRAY_PLAN, FLOOR, SILL_H - FLOOR, P)}"/>`);
back.push(slab({ x: -X_IN, y: Y_REAR_IN, w: 2 * X_IN, d: Y_FRONT_IN - Y_REAR_IN, r: 0.5 }, FLOOR, 0, { tone: "lo" }));
recSlab("stand.floor", { x: -X_IN, y: Y_REAR_IN, w: 2 * X_IN, d: Y_FRONT_IN - Y_REAR_IN }, FLOOR, 0);
// podea: nervuri și cordoane de etanșare (vizibile în canal și pe culoar)
back.push(Ln([-6, 6].map((x) => k.lineOnTop([x, Y_REAR_IN], [x, Y_FRONT_IN], 0, P)).join(""), { tone: "faint" }));

// longeroane extrudate (cadru anti-impact)
const SILL_SCREWS = [];
for (let y = Y_REAR + 14; y <= Y_FRONT - 13; y += 38.9) SILL_SCREWS.push(y);
for (const side of [-1, 1]) {
  const plan = { x: side > 0 ? X_IN : -X_OUT, y: Y_REAR, w: GM.sill, d: Y_FRONT - Y_REAR, r: 1 };
  const face = side > 0 ? X_OUT : -X_OUT;
  const cut = (side > 0 ? [X_IN + 3, X_IN + 7, X_IN + 11] : [-X_OUT + 3, -X_OUT + 7, -X_OUT + 11]).map((x) => k.segment([x, Y_FRONT, FLOOR], [x, Y_FRONT, SILL_H], P)).join("");
  const webs = [6, 15].map((z) => k.segment([plan.x, Y_FRONT, z], [plan.x + plan.w, Y_FRONT, z], P)).join("");
  const groove = side > 0 ? [5, 17].map((z) => k.segment([face, Y_REAR, z], [face, Y_FRONT, z], P)).join("") : "";
  const screws = SILL_SCREWS.map((y) => k.ring(plan.x + 7, y, 1.3, SILL_H, P, 12)).join("");
  block("tray", `stand.sill`, plan, FLOOR, SILL_H, { tone: "mid" }, {
    steps: 3,
    bevel: 0.8,
    inner: Ln(groove, { tone: "faint" }),
    extra: Ln(cut + webs, { tone: "faint" }) + Ln(screws, { tone: "lo" }) + Dots(SILL_SCREWS.map((y) => at([plan.x + 7, y, SILL_H])), { size: 0.35, tone: "lo" }),
  });
}
// pereți față / spate
for (const [y0, y1, nm] of [
  [Y_FRONT_IN, Y_FRONT, "stand.wall-front"],
  [Y_REAR, Y_REAR_IN, "stand.wall-rear"],
]) {
  const plan = { x: -X_IN, y: y0, w: 2 * X_IN, d: y1 - y0, r: 0.3 };
  block("tray", nm, plan, FLOOR, SILL_H, { tone: "mid" }, { steps: 2, bevel: 0.6 });
}
// traverse între rânduri (două jumătăți, canalul central rămâne liber)
for (let r = 1; r <= 9; r++) {
  const y1 = yBot(r - 1);
  for (const side of [-1, 1]) {
    const plan = { x: side > 0 ? CH : -X_IN, y: y1 - GM.cross, w: X_IN - CH, d: GM.cross, r: 0.3 };
    const holes = [40, 100, 160].map((d) => k.ring(side * (CH + d), y1 - GM.cross / 2, 0.8, 15, P, 10)).join("");
    block("tray", "stand.cross", plan, 0, 15, { tone: "lo" }, { steps: 2, extra: Ln(holes, { tone: "faint" }) });
  }
}
// urechi de prindere pe caroserie
for (const side of [-1, 1])
  for (const y of [-250, -150, -50, 50, 150, 250]) {
    const plan = { x: side > 0 ? X_OUT : -X_OUT - 13, y: y - 7, w: 13, d: 14, r: 2 };
    const hx = side * (X_OUT + 6.5);
    const id = R.nameFor("stand.ear");
    put("tray", [hx, y, 10.5], slab(plan, 8, 13, { tone: "mid" }, { steps: 3, bevel: 0.4 }) + Ln(k.ring(hx, y, 3, 13, P, 18), { tone: "lo" }) + cyl(hx, y, 2.1, 13, 15, { tone: "mid" }, { steps: 6, bevel: 0.25 }) + Dots([at([hx, y, 15])], { size: 0.4, tone: "lo" }), [recSlab(id, plan, 8, 13), recCyl(id, hx, y, 2.1, 13, 15)], { name: id });
  }
// supapa de aerisire / rupere pe longeronul drept
{
  const F = G.frameOf([X_OUT, 0, 12], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const id = "stand.vent";
  const dots = Dots(G.dotsOf(F, 4, 2.6, 8, P, { all: true }), { size: 0.4, tone: "lo" });
  put("tray", [X_OUT + 2, 0, 12], S(G.disc(0, 2.2, 5.2, F, P, { bevel: 0.3 }), { tone: "mid" }) + S(G.disc(2.2, 4, 4, F, P, { bevel: 0.3 }), { tone: "hi" }) + Ln(G.circleOf(F, 4, 1.6, P, 20), { tone: "lo" }) + dots, [record(A.disc(F, 0, 2.2, 5.2, { name: id })), record(A.disc(F, 2.2, 4, 4, { name: id }))], { name: id });
}
// racorduri de ulei (tur, retur) pe peretele din față
for (const [x, nm] of [
  [-4.6, "stand.coolant-in"],
  [4.6, "stand.coolant-out"],
]) {
  const F = G.frameOf([x, Y_FRONT, 9], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  const prof = [
    [0, 3.4],
    [1.2, 3.4],
    [1.2, 2.5],
    [4, 2.5],
    [4, 2.9],
    [5.4, 2.9],
    [5.4, 2.0],
    [7, 2.0],
  ];
  put("tray", [x, Y_FRONT + 3.5, 9], S(G.solidOf(prof, F, P, { steps: 28 }), { tone: "mid" }) + Ln(G.circleOf(F, 7, 1.1, P, 16), { tone: "lo" }), [record(A.solid(F, prof, { name: nm }))], { name: nm });
}
// conector HV (spre convertorul DC-DC) și conector LV pe peretele din față
{
  const plan = { x: 100, y: Y_FRONT, w: 64, d: 5.5, r: 1.5 };
  const sockets = [110, 154].map((x) => k.sideRing([x, Y_FRONT + 5.5, 12.5], 4, "y", P, 32) + k.sideRing([x, Y_FRONT + 5.5, 12.5], 2.2, "y", P, 24)).join("");
  const hvil = Dots([at([128, Y_FRONT + 5.5, 12.5]), at([136, Y_FRONT + 5.5, 12.5])], { size: 0.5, tone: "mid" });
  const id = R.nameFor("stand.hv-connector");
  put("tray", centre(plan, 5, 20), slab(plan, 5, 20, { tone: "hi" }, { steps: 3, bevel: 0.5 }) + Ln(sockets, { tone: "lo" }) + hvil + slab({ x: 124, y: Y_FRONT + 1, w: 16, d: 3, r: 0.6 }, 20, 21.6, { tone: "mid" }), [recSlab(id, plan, 5, 20), recSlab(id, { x: 124, y: Y_FRONT + 1, w: 16, d: 3 }, 20, 21.6)], { name: id });
  const lv = { x: 170, y: Y_FRONT, w: 16, d: 4, r: 1 };
  const pins = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) pins.push(at([173.5 + i * 3, Y_FRONT + 4, 10.5 + j * 3]));
  block("tray", "stand.lv-connector", lv, 8, 17, { tone: "mid" }, { steps: 2, bevel: 0.4, extra: Dots(pins, { size: 0.45, tone: "lo" }) });
}

// ================================================================== COOLING (distribuitor în canalul central)
{
  const plan = { x: -5, y: Y_REAR_IN, w: 10, d: Y_FRONT_IN - Y_REAR_IN, r: 0.6 };
  const grooves = [-2, 2].map((x) => k.lineOnTop([x, Y_REAR_IN], [x, Y_FRONT_IN], 14, P)).join("");
  const bolts = [];
  for (let r = 0; r <= 9; r++) bolts.push(at([0, (yTop(r) + yBot(r)) / 2, 14]));
  block("cooling", "cooling.rail", plan, 0, 14, { tone: "hi" }, { steps: 2, bevel: 0.5, extra: Ln(grooves, { tone: "faint" }) + Dots(bolts, { size: 0.45, tone: "mid" }) });
}

// ================================================================== MODULES
function moduleCells(m, { field = false } = {}) {
  // field = carcasa deschisă (modulul 2): vârfurile celulelor; altfel găurile din bare
  const rims = [];
  const crescents = [];
  const caps = [];
  const bonds = [];
  const tops = [];
  const holes = [];
  for (let j = 0; j < 10; j++)
    for (let i = 0; i < 31; i++) {
      const u = cellU(i, j);
      const v = cellV(j);
      const c = at(m.p3(u, v, Z_TOP));
      const cc = at(m.p3(u, v, Z_CELL));
      const plus = j % 2 === 1;
      if (field) {
        if (m.demo && m.demo[0] === i && m.demo[1] === j) continue;
        tops.push(ellipse(cc, R_CELL));
        if (plus) caps.push(ellipse(at(m.p3(u, v, Z_CELL + 0.15)), 0.9));
        continue;
      }
      holes.push(ellipse(c, R_HOLE));
      crescents.push(`M${f2(c[0])} ${f2(c[1])}${CRESCENT.rel}`);
      if (plus) caps.push(ellipse(cc, 0.9));
      const q = [m.p3(u + 0.6, v - 0.24, Z_CELL + 0.2), m.p3(u + 2.75, v - 0.24, Z_TOP), m.p3(u + 2.75, v + 0.24, Z_TOP), m.p3(u + 0.6, v + 0.24, Z_CELL + 0.2)].map(at);
      bonds.push(`M${q.map((p) => `${f2(p[0])} ${f2(p[1])}`).join("L")}Z`);
    }
  return { rims: holes.join(""), crescents: crescents.join(""), caps: caps.join(""), bonds: bonds.join(""), tops: tops.join("") };
}

function holeMarkup(m) {
  const c = moduleCells(m);
  return `<path class="pb-void" d="${c.crescents}"/>` + Ln(c.rims, { tone: "lo" }) + Ln(c.caps, { tone: "lo" }) + `<path class="pb-bond" d="${c.bonds}"/>`;
}

function boardMarkup(m) {
  const z = Z_BOARD;
  const out = [];
  for (const [u, v] of [
    [152, 10],
    [176, 10],
    [152, 43],
    [176, 43],
  ]) {
    const [x, y] = m.xy(u, v);
    out.push(cyl(x, y, 0.7, Z_TOP, z, { tone: "lo" }, { steps: 10 }));
  }
  const bp = m.plan(BOARD.u0, BOARD.u1, BOARD.v0, BOARD.v1, 0.8);
  const screw = [
    [152, 10],
    [176, 10],
    [152, 43],
    [176, 43],
  ].map(([u, v]) => k.ring(...m.xy(u, v), 0.9, z + 0.4, P, 12));
  out.push(slab(bp, z, z + 0.4, { tone: "hi" }, { steps: 2, inner: "" }) + Ln(screw.join(""), { tone: "lo" }));
  // BQ79616-Q1 (HTQFP-64, 10 × 10 mm)
  const chip = m.plan(161.75, 164.25, 25.25, 27.75, 0.15);
  out.push(Ln(k.planOutline(k.insetPlan(chip, -0.45), z + 0.4, P, 2), { tone: "faint" }));
  out.push(slab(chip, z + 0.4, z + 0.7, { tone: "mid" }, { steps: 2 }) + Dots([at(m.p3(161.75 + 0.5 + (m.side > 0 ? 0 : 1.5), 25.75, z + 0.7))], { size: 0.25, tone: "lo" }));
  // condensatoare de izolare și componente pasive
  for (const v0 of [COML[0], COMH[0]]) out.push(slab(m.plan(160, 164, v0, v0 + 2.5, 0.2), z + 0.4, z + 1.2, { tone: "mid" }, { steps: 2 }));
  const smd = [];
  for (let i = 0; i < 6; i++) smd.push(at(m.p3(155 + i * 1.4, 30.5, z + 0.4)), at(m.p3(155 + i * 1.4, 22.5, z + 0.4)));
  out.push(Dots(smd, { size: 0.3, tone: "lo" }));
  // conectori lanț daisy (COML spre modulul anterior, COMH spre următorul)
  for (const [v0, v1] of [COML, COMH]) {
    const cp = m.plan(COM_U - 3, COM_U + 3, v0, v1, 0.3);
    out.push(slab(cp, z + 0.4, Z_CONN, { tone: "mid" }, { steps: 2, bevel: 0.2 }));
  }
  // conectorul FPC
  out.push(slab(m.plan(148.5, 151.5, 24, 29, 0.2), Z_TOP, z, { tone: "lo" }, { steps: 2 }));
  return out.join("");
}

function fpcMarkup(m) {
  const strip = m.plan(145.5, 148.5, 1.6, 51.4, 0.3);
  const tabs = PLATES.map(([v0, v1]) => at(m.p3(147, (v0 + v1) / 2, Z_TOP + 0.15)));
  const ntc = [5, 11, 17, 23, 30, 36, 42, 48].map((v) => slab(m.plan(146.4, 147.6, v - 0.4, v + 0.4, 0.1), Z_TOP + 0.15, Z_TOP + 0.45, { tone: "hi" }, { steps: 2 }));
  return slab(strip, Z_TOP, Z_TOP + 0.15, { tone: "lo" }, { steps: 2 }) + Dots(tabs, { size: 0.45, tone: "hi" }) + ntc.join("");
}

function postsMarkup(m) {
  return [POST_NEG, POST_POS]
    .map((v) => {
      const [x, y] = m.xy(POST_U, v);
      return cyl(x, y, 1.6, Z_TOP, Z_POST, { tone: "hi" }, { steps: 18, bevel: 0.2 });
    })
    .join("");
}

function endPlate(m, outer) {
  const [u0, u1] = outer ? [ML - 2.5, ML] : [0, 2.5];
  const plan = m.plan(u0, u1, 0, MW, 0.4);
  // tiranți de compresie: capete pe fața vizibilă
  const faceX = m.side > 0 ? (outer ? CH + ML : CH) : outer ? -CH - ML : -CH;
  const visible = (m.side > 0 && outer) || (m.side < 0 && !outer);
  let extra = "";
  if (visible) {
    const heads = [];
    for (const v of [3.2, MW - 3.2]) for (const z of [4, 17.5]) heads.push(k.sideRing([faceX, m.xy(0, v)[1], z], 1.1, "x", P, 14));
    extra = Ln(heads.join(""), { tone: "lo" }) + Dots([3.2, MW - 3.2].flatMap((v) => [4, 17.5].map((z) => at([faceX, m.xy(0, v)[1], z]))), { size: 0.35, tone: "mid" });
  }
  return { svg: slab(plan, 0, Z_END, { tone: "mid" }, { steps: 2, bevel: 0.4 }) + extra, plan };
}

function nipples(m) {
  const out = [];
  const shapes = [];
  for (const [v, z] of PORTS) {
    const [, y] = m.xy(0, v);
    const x0 = m.side > 0 ? CH : -CH;
    const F = G.frameOf([x0, y, z], [-m.side, 0, 0], [0, 1, 0], [0, 0, 1]);
    out.push(S(G.disc(0, 3, 1.4, F, P, { bevel: 0.15 }), { tone: "mid" }));
    shapes.push(A.disc(F, 0, 3, 1.4, { name: `module${m.n}.port` }));
  }
  return { svg: out.join(""), shapes };
}

function moduleBody(m, { hero = false } = {}) {
  // carcasa (plăci laterale, bază) + plăci de capăt + porturi de ulei; la modulul 2 fără suportul superior
  const id = `module${m.n}`;
  const near = m.side > 0; // capătul exterior e mai aproape pentru coloana din dreapta
  const ep0 = endPlate(m, false);
  const ep1 = endPlate(m, true);
  const [farE, nearE] = near ? [ep0, ep1] : [ep1, ep0];
  const body = m.plan(2.5, ML - 2.5, 0, MW, 0.3);
  const seam = k.sideSeam(body, 10, P, 2);
  const nip = nipples(m);
  const parts = [];
  if (m.side > 0) parts.push(nip.svg);
  parts.push(farE.svg);
  const zBody = hero ? Z_CELL : Z_CARRIER;
  parts.push(slab(body, 0, zBody, { tone: "mid" }, { steps: 2, inner: Ln(seam, { tone: "faint" }) }));
  const shapes = [];
  const cellShape = m.demo ? A.cylinder(...m.xy(cellU(...m.demo), cellV(m.demo[1])), R_CELL, Z_CELL0, GM.cellH + 0.3, { name: "cell.p50b" }) : null;
  shapes.push(A.box([body.x, body.y, 0], [body.x + body.w, body.y + body.d, zBody], { name: `${id}.body`, ...(cellShape ? { cut: [cellShape] } : {}) }));
  if (hero) {
    // fundul vizibil: suportul inferior întunecat, vârfurile celulelor, + la grupele pare
    const inner = m.plan(3.2, ML - 3.2, 0.8, MW - 0.8, 0.4);
    parts.push(`<path class="pb-void" d="${k.planOutline(inner, Z_CELL, P, 2)}"/>`);
    const c = moduleCells(m, { field: true });
    parts.push(`<path class="pb-celltop" d="${c.tops}"/>` + Ln(c.tops, { tone: "lo" }) + Ln(c.caps, { tone: "mid" }));
    const [dx, dy] = m.xy(cellU(...m.demo), cellV(m.demo[1]));
    parts.push(`<path class="pb-void" d="${ellipse(at([dx, dy, Z_CELL]), R_CELL)}"/>` + Ln(ellipse(at([dx, dy, Z_CELL]), R_CELL), { tone: "lo" }));
  }
  if (!hero) {
    parts.push(...PLATES.map(([v0, v1]) => slab(m.plan(3.2, ML - 3.2, v0, v1, 0.2), Z_CARRIER, Z_TOP, { tone: "hi" }, { steps: 2 })));
    parts.push(holeMarkup(m));
    parts.push(fpcMarkup(m));
    if (m.side > 0) parts.push(boardMarkup(m), postsMarkup(m));
    else parts.push(postsMarkup(m), boardMarkup(m));
    shapes.push(A.box([body.x, body.y, Z_CARRIER], [body.x + body.w, body.y + body.d, Z_TOP], { name: `${id}.plates` }));
    shapes.push(...slaveShapes(m, id));
  }
  parts.push(nearE.svg);
  if (m.side < 0) parts.push(nip.svg);
  shapes.push(A.box([farE.plan.x, farE.plan.y, 0], [farE.plan.x + farE.plan.w, farE.plan.y + farE.plan.d, Z_END], { name: `${id}.end` }));
  shapes.push(A.box([nearE.plan.x, nearE.plan.y, 0], [nearE.plan.x + nearE.plan.w, nearE.plan.y + nearE.plan.d, Z_END], { name: `${id}.end` }));
  shapes.push(...nip.shapes);
  shapes.forEach(record);
  const c3 = m.p3(ML / 2, MW / 2, 10);
  return put("modules", c3, parts.join(""), shapes, { name: id });
}

function slaveShapes(m, id) {
  const out = [];
  const bp = m.plan(BOARD.u0, BOARD.u1, BOARD.v0, BOARD.v1);
  out.push(A.box([bp.x, bp.y, Z_BOARD], [bp.x + bp.w, bp.y + bp.d, Z_BOARD + 0.4], { name: `${id}.board` }));
  for (const [v0, v1] of [COML, COMH]) {
    const cp = m.plan(COM_U - 3, COM_U + 3, v0, v1);
    out.push(A.box([cp.x, cp.y, Z_BOARD + 0.4], [cp.x + cp.w, cp.y + cp.d, Z_CONN], { name: `${id}.com` }));
  }
  const fc = m.plan(148.5, 151.5, 24, 29);
  out.push(A.box([fc.x, fc.y, Z_TOP], [fc.x + fc.w, fc.y + fc.d, Z_BOARD], { name: `${id}.fpc-conn` }));
  for (const [u, v] of [
    [152, 10],
    [176, 10],
    [152, 43],
    [176, 43],
  ])
    out.push(A.cylinder(...m.xy(u, v), 0.7, Z_TOP, Z_BOARD - Z_TOP, { name: `${id}.standoff` }));
  for (const v of [POST_NEG, POST_POS]) out.push(A.cylinder(...m.xy(POST_U, v), 1.6, Z_TOP, Z_POST - Z_TOP, { name: `${id}.post` }));
  return out;
}

// placa purtătoare a modulului 2, ridicabilă (găuri reale prin mască)
function heroCarrier(m) {
  const id = `slave.carrier`;
  const body = m.plan(2.5, ML - 2.5, 0.8, MW - 0.8, 0.3);
  const c = moduleCells(m);
  const bb = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of k.boxCorners(m.plan(0, ML, 0, MW), Z_CELL, Z_TOP + 1)) {
    const s = at(p);
    bb[0] = Math.min(bb[0], s[0]);
    bb[1] = Math.min(bb[1], s[1]);
    bb[2] = Math.max(bb[2], s[0]);
    bb[3] = Math.max(bb[3], s[1]);
  }
  const mask = `<mask id="pb-holes" maskUnits="userSpaceOnUse" x="${f1(bb[0] - 4)}" y="${f1(bb[1] - 4)}" width="${f1(bb[2] - bb[0] + 8)}" height="${f1(bb[3] - bb[1] + 8)}"><rect x="${f1(bb[0] - 4)}" y="${f1(bb[1] - 4)}" width="${f1(bb[2] - bb[0] + 8)}" height="${f1(bb[3] - bb[1] + 8)}" fill="#fff"/><path d="${c.rims}" fill="#000"/></mask>`;
  const plates = PLATES.map(([v0, v1]) => slab(m.plan(3.2, ML - 3.2, v0, v1, 0.2), Z_CARRIER, Z_TOP, { tone: "hi" }, { steps: 2 })).join("");
  const svg =
    `<defs>${mask}</defs><g mask="url(#pb-holes)">${slab(body, Z_CELL, Z_CARRIER, { tone: "mid" }, { steps: 2 })}${plates}</g>` +
    Ln(c.rims, { tone: "lo" }) +
    `<path class="pb-bond" d="${c.bonds}"/>` +
    fpcMarkup(m) +
    boardMarkup(m) +
    postsMarkup(m);
  const shapes = [A.box([body.x, body.y, Z_CELL], [body.x + body.w, body.y + body.d, Z_TOP], { name: `${id}.plates` }), ...slaveShapes(m, id)];
  shapes.forEach(record);
  return put("slave", m.p3(ML / 2, MW / 2, Z_TOP), svg, shapes, { name: id });
}

// celula scoasă din modulul 2: un cilindru real, decupat la fața suportului până iese
function demoCell(m) {
  const [x, y] = m.xy(cellU(...m.demo), cellV(m.demo[1]));
  const z0 = Z_CELL0;
  const z1 = Z_CELL;
  const body = k.cylinder(x, y, R_CELL, z0, z1 - z0, P, 40, 0.25);
  const sleeve = k.sideArc(x, y, R_CELL, z1 - 1.3, P, 28) + k.sideArc(x, y, R_CELL, z0 + 1.0, P, 28);
  const cap = cyl(x, y, 0.9, z1, z1 + 0.3, { tone: "hi" }, { steps: 16 });
  const vent = Ln(k.ring(x, y, 1.9, z1, P, 28), { tone: "faint" });
  // decupaj: tot ce e deasupra planului z1 + jumătatea din față a elipsei găurii
  const c = at([x, y, z1]);
  const a = R_CELL * ELL_A + 0.25;
  const b = R_CELL * ELL_B + 0.25;
  const clip = `M${f2(c[0] - a)} ${f2(c[1])}L${f2(c[0] - a)} ${f2(c[1] - 400)}L${f2(c[0] + a)} ${f2(c[1] - 400)}L${f2(c[0] + a)} ${f2(c[1])}A${f2(a)} ${f2(b)} 0 0 1 ${f2(c[0] - a)} ${f2(c[1])}Z`;
  const rimFront = `M${f2(c[0] - a + 0.25)} ${f2(c[1])}A${f2(a - 0.25)} ${f2(b - 0.25)} 0 0 0 ${f2(c[0] + a - 0.25)} ${f2(c[1])}`;
  const svg = `<clipPath id="pb-slot"><path data-hold d="${clip}"/></clipPath><g clip-path="url(#pb-slot)">${S(body, { tone: "hi", inner: Ln(sleeve, { tone: "faint" }) })}${vent}${cap}</g><path data-hold class="iso-line" data-tone="lo" d="${rimFront}"/>`;
  const shape = record(A.cylinder(x, y, R_CELL, z0, z1 + 0.3 - z0, { name: "cell.p50b" }));
  return put("cell", [x, y, z1 - 2], svg, [shape], { name: "cell.p50b", bias: 0.2 });
}

for (const m0 of MODS) {
  const m = { ...m0, ...mapper(m0.side, m0.row) };
  m0.m = m;
  if (m.n === HERO) {
    m.demo = [17, 5];
    moduleBody(m, { hero: true });
    heroCarrier(m);
    demoCell(m);
  } else moduleBody(m);
}
const modByN = (n) => MODS.find((x) => x.n === n).m;

// ================================================================== LINKS: bare HV între module, lanț daisy
function hvLink(piece, name, [x0, y0], [x1, y1], { ride, standoffs = [], nuts = [true, true] } = {}) {
  const alongX = Math.abs(x1 - x0) > Math.abs(y1 - y0);
  const plan = alongX ? planOf([Math.min(x0, x1) - 2, y0 - 2], [Math.max(x0, x1) + 2, y0 + 2], 1.8) : planOf([x0 - 2, Math.min(y0, y1) - 2], [x0 + 2, Math.max(y0, y1) + 2], 1.8);
  const id = R.nameFor(name);
  const shapes = [record(A.box([plan.x, plan.y, Z_POST], [plan.x + plan.w, plan.y + plan.d, Z_LINK], { name: id }))];
  let svg = "";
  for (const [sx, sy] of standoffs) {
    svg += cyl(sx, sy, 1.2, Z_TOP, Z_POST, { tone: "lo" }, { steps: 14 });
    shapes.push(record(A.cylinder(sx, sy, 1.2, Z_TOP, Z_POST - Z_TOP, { name: `${id}.standoff`, owner: id })));
  }
  const sleeve = alongX ? [] : [];
  svg += slab(plan, Z_POST, Z_LINK, { tone: "hi" }, { steps: 6, bevel: 0.3 });
  [
    [x0, y0],
    [x1, y1],
  ].forEach(([x, y], i) => {
    if (!nuts[i]) return;
    svg += hexNut(x, y, Z_LINK);
    shapes.push(record(A.cylinder(x, y, 1.25, Z_LINK, 1, { name: `${id}.nut`, owner: id })));
  });
  return put(piece, [(x0 + x1) / 2, (y0 + y1) / 2, Z_LINK], svg + sleeve.join(""), shapes, { ride, name: id });
}
const postXY = (m, v) => m.xy(POST_U, v);
for (let n = 1; n < 19; n++) {
  const a = modByN(n);
  const b = modByN(n + 1);
  const pa = postXY(a, POST_POS);
  const pb = postXY(b, POST_NEG);
  const ride = n === HERO || n + 1 === HERO ? "slave" : undefined;
  if (n === 9) {
    // trecerea din spate, pe distanțieri izolanți
    hvLink("links", "links.hv-rear", pa, pb, { standoffs: [100, 30, -30, -100].map((x) => [x, pa[1]]) });
  } else hvLink("links", "links.hv", pa, pb, { ride });
}
// daisy chain: COMH(n) → COML(n+1)
const comFace = (m, which) => {
  const v = which === "L" ? COML[0] : COMH[1];
  return [...m.xy(COM_U, v), Z_CABLE];
};
for (let n = 1; n < 19; n++) {
  const a = modByN(n);
  const b = modByN(n + 1);
  const p0 = comFace(a, "H");
  const p1 = comFace(b, "L");
  const ride = n === HERO || n + 1 === HERO ? "slave" : undefined;
  const free = n === HERO ? [false, true] : n + 1 === HERO ? [true, false] : [false, false];
  if (n === 9) {
    const yLane = yBot(9) + 8;
    cable("links", [p0, [p0[0], yLane, Z_CABLE], [p1[0], yLane, Z_CABLE], p1], { name: "links.daisy-rear", bend: 3 });
  } else cable("links", [p0, p1], { ride, name: "links.daisy", free });
}

// ================================================================== BMS master (+ BQ79600) pe culoarul din fața rândului 1
const BMS_PLAN = { x: 120, y: yBot(0) + 1, w: 64, d: 10, r: 1 };
const BMS_TOP = 14;
const BMS_CONN = [178, BMS_PLAN.y + BMS_PLAN.d / 2];
{
  const fins = [];
  for (let x = 124; x <= 160; x += 4) fins.push(k.planOutline({ x, y: BMS_PLAN.y + 2, w: 1.4, d: BMS_PLAN.d - 4, r: 0.6 }, BMS_TOP, P, 2));
  const screws = k.corners(BMS_PLAN, 1.6).map(([x, y]) => at([x, y, BMS_TOP]));
  block("bms", "bms.master", BMS_PLAN, 0, BMS_TOP, { tone: "hi" }, { steps: 3, bevel: 0.6, extra: Ln(fins.join(""), { tone: "faint" }) + Dots(screws, { size: 0.4, tone: "mid" }) });
  block("bms", "bms.conn-daisy", { x: BMS_CONN[0] - 2.5, y: BMS_CONN[1] - 2.5, w: 5, d: 5, r: 0.5 }, BMS_TOP, BMS_TOP + 2, { tone: "mid" }, { steps: 2, bevel: 0.2 });
  block("bms", "bms.conn-lv", { x: 166, y: BMS_CONN[1] - 2.5, w: 7, d: 5, r: 0.5 }, BMS_TOP, BMS_TOP + 2, { tone: "mid" }, { steps: 2, bevel: 0.2 });
  const m1 = modByN(1);
  const start = comFace(m1, "L");
  cable("links", [start, [start[0], BMS_CONN[1], Z_CABLE], [BMS_CONN[0], BMS_CONN[1], BMS_TOP + 2]], { name: "links.daisy-bms", bend: 3 });
}

// ================================================================== BDU (rândul 0, dreapta)
const BDU = { x: 9, y: yBot(0) + 11.5, w: 188, d: Y_FRONT_IN - 0.5 - (yBot(0) + 11.5), r: 1.2 };
const BDU_Y0 = BDU.y;
const BDU_Y1 = BDU.y + BDU.d;
const BDU_H = 21.5;
const L1 = [19.5, 20.3];
const AXIS_Y = 273;
const AXIS_Z = 6;
{
  const piece = "bdu";
  // cuva BDU: fund + patru pereți
  const wallT = 1;
  block(piece, "bdu.floor", { x: BDU.x + wallT, y: BDU_Y0 + wallT, w: BDU.w - 2 * wallT, d: BDU.d - 2 * wallT, r: 0.4 }, 0, 1, { tone: "lo" }, { steps: 2 });
  const walls = [
    ["bdu.wall-rear", { x: BDU.x, y: BDU_Y0, w: BDU.w, d: wallT, r: 0.2 }],
    ["bdu.wall-left", { x: BDU.x, y: BDU_Y0 + wallT, w: wallT, d: BDU.d - 2 * wallT, r: 0.2 }],
    ["bdu.wall-right", { x: BDU.x + BDU.w - wallT, y: BDU_Y0 + wallT, w: wallT, d: BDU.d - 2 * wallT, r: 0.2 }],
    ["bdu.wall-front", { x: BDU.x, y: BDU_Y1 - wallT, w: BDU.w, d: wallT, r: 0.2 }],
  ];
  for (const [nm, plan] of walls) block(piece, nm, plan, 0, BDU_H, { tone: "mid" }, { steps: 2, bevel: 0.25 });

  // bornele de intrare: + (de la modulul 19) pe peretele stâng, − (de la modulul 1) pe peretele din spate
  block(piece, "bdu.in-pos", { x: 5.5, y: AXIS_Y + 5.9 - 2, w: 3.5, d: 4, r: 0.4 }, 12, Z_POST, { tone: "hi" }, { steps: 2, bevel: 0.2 });
  block(piece, "bdu.in-neg", { x: 188.7, y: BDU_Y0 - 3.5, w: 7, d: 3.5, r: 0.4 }, 12, Z_POST, { tone: "hi" }, { steps: 2, bevel: 0.2 });

  // MSD (deconectare de service) cu mâner
  block(piece, "bdu.msd", { x: 12, y: 265, w: 20, d: 16, r: 1 }, 1, 12, { tone: "mid" }, { steps: 3, bevel: 0.4, extra: Ln(k.planOutline({ x: 13.5, y: 266.5, w: 17, d: 13, r: 0.8 }, 12, P, 2), { tone: "faint" }) });
  block(piece, "bdu.msd-plug", { x: 15, y: 268, w: 14, d: 10, r: 1.2 }, 12, 15.5, { tone: "hi" }, { steps: 3, bevel: 0.3 });
  block(piece, "bdu.msd-grip", { x: 20, y: 269.5, w: 4, d: 7, r: 1.2 }, 15.5, 19, { tone: "hi" }, { steps: 3, bevel: 0.3 });

  // linia + : MSD → pirosiguranță → siguranță (axa la y = 273, z = 6)
  const AX = (x) => G.frameOf([x, AXIS_Y, AXIS_Z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  block(piece, "bdu.blade", { x: 32, y: AXIS_Y - 1.4, w: 2, d: 2.8, r: 0.2 }, AXIS_Z - 0.6, AXIS_Z + 0.6, { tone: "hi" }, { steps: 2 });
  // Autoliv PSS: corp cilindric + conector de aprindere
  {
    const F = AX(34);
    const prof = [
      [0, 3.0],
      [1.2, 3.0],
      [1.2, 3.8],
      [14.8, 3.8],
      [14.8, 3.0],
      [16, 3.0],
    ];
    put(piece, [42, AXIS_Y, AXIS_Z], S(G.solidOf(prof, F, P, { steps: 36 }), { tone: "hi", inner: Ln([4, 12].map((s) => G.arcOf(F, s, 3.8, P)).join(""), { tone: "faint" }) }), [record(A.solid(F, prof, { name: "bdu.pyro" }))], { name: "bdu.pyro" });
    block(piece, "bdu.pyro-saddle", { x: 37.5, y: AXIS_Y - 3, w: 2, d: 6, r: 0.3 }, 1, AXIS_Z - 3.8 + 0.05, { tone: "lo" }, { steps: 2 });
    block(piece, "bdu.pyro-saddle", { x: 44.5, y: AXIS_Y - 3, w: 2, d: 6, r: 0.3 }, 1, AXIS_Z - 3.8 + 0.05, { tone: "lo" }, { steps: 2 });
    block(piece, "bdu.pyro-igniter", { x: 39, y: AXIS_Y - 1.6, w: 4, d: 3.2, r: 0.6 }, AXIS_Z + 3.8 - 0.05, AXIS_Z + 6.4, { tone: "mid" }, { steps: 2, bevel: 0.2 });
  }
  block(piece, "bdu.blade", { x: 50, y: AXIS_Y - 1.4, w: 6, d: 2.8, r: 0.2 }, AXIS_Z - 0.6, AXIS_Z + 0.6, { tone: "hi" }, { steps: 2 });
  // Mersen MEV100J500-4: corp ceramic + capace
  {
    const F = AX(56);
    const prof = [
      [0, 3.4],
      [2, 3.4],
      [2, 4.4],
      [24, 4.4],
      [24, 3.4],
      [26, 3.4],
    ];
    const ribs = Ln([2.4, 23.6].map((s) => G.arcOf(F, s, 4.4, P)).join(""), { tone: "faint" });
    put(piece, [69, AXIS_Y, AXIS_Z], S(G.solidOf(prof, F, P, { steps: 40 }), { tone: "hi", inner: ribs }), [record(A.solid(F, prof, { name: "bdu.fuse" }))], { name: "bdu.fuse" });
    block(piece, "bdu.fuse-saddle", { x: 57, y: AXIS_Y - 2.4, w: 1.5, d: 4.8, r: 0.3 }, 1, AXIS_Z - 3.4 + 0.05, { tone: "lo" }, { steps: 2 });
    block(piece, "bdu.fuse-saddle", { x: 79.5, y: AXIS_Y - 2.4, w: 1.5, d: 4.8, r: 0.3 }, 1, AXIS_Z - 3.4 + 0.05, { tone: "lo" }, { steps: 2 });
  }
  block(piece, "bdu.blade", { x: 82, y: AXIS_Y - 1.4, w: 10, d: 2.8, r: 0.2 }, AXIS_Z - 0.6, AXIS_Z + 0.6, { tone: "hi" }, { steps: 2 });
  block(piece, "bdu.riser", { x: 92, y: AXIS_Y - 1.4, w: 2, d: 2.8, r: 0.2 }, AXIS_Z - 0.6, L1[1], { tone: "hi" }, { steps: 2 });

  // contactoare principale (clasa Gigavac HX460)
  const STUDS = {};
  for (const [cx, nm] of [
    [106, "bdu.contactor-pos"],
    [150, "bdu.contactor-neg"],
  ]) {
    const cy = AXIS_Y;
    const flange = { x: cx - 11, y: cy - 3.5, w: 22, d: 7, r: 1.5 };
    const id = R.nameFor(nm);
    const svg =
      slab(flange, 1, 2.4, { tone: "lo" }, { steps: 4, bevel: 0.3 }) +
      Dots([at([cx - 9, cy, 2.4]), at([cx + 9, cy, 2.4])], { size: 0.45, tone: "mid" }) +
      cyl(cx, cy, 8, 2.4, 15, { tone: "hi" }, { steps: 56, bevel: 0.4, inner: Ln(k.sideArc(cx, cy, 8, 6, P, 40) + k.sideArc(cx, cy, 8, 13, P, 40), { tone: "faint" }) }) +
      cyl(cx, cy, 6.6, 15, 17, { tone: "mid" }, { steps: 48, bevel: 0.3 });
    const shapes = [recSlab(id, flange, 1, 2.4), recCyl(id, cx, cy, 8, 2.4, 15), recCyl(id, cx, cy, 6.6, 15, 17)];
    put(piece, [cx, cy, 9], svg, shapes, { name: id });
    // bobina: conector lateral
    block(piece, `${nm}-coil`, { x: cx + 8 - 0.05, y: cy - 2, w: 3.2, d: 4, r: 0.4 }, 9, 13, { tone: "mid" }, { steps: 2, bevel: 0.2 });
    for (const dx of [-4, 4]) {
      const sid = R.nameFor(`${nm}-stud`);
      put(piece, [cx + dx, cy, 18.25], cyl(cx + dx, cy, 1.3, 17, L1[0], { tone: "hi" }, { steps: 16 }), [recCyl(sid, cx + dx, cy, 1.3, 17, L1[0])], { name: sid });
      STUDS[`${nm}${dx}`] = [cx + dx, cy];
    }
  }
  // releu și rezistor de preîncărcare (50 Ω), în serie, în paralel cu contactorul +
  block(piece, "bdu.relay", { x: 99, y: 243, w: 14, d: 9, r: 1 }, 1, 16, { tone: "mid" }, { steps: 3, bevel: 0.3, extra: Ln(k.sideSeam({ x: 99, y: 243, w: 14, d: 9, r: 1 }, 13, P, 3), { tone: "faint" }) });
  for (const x of [102, 110]) post(piece, "bdu.relay-stud", x, 247.5, 0.9, 16, L1[0], { tone: "hi" }, { steps: 12 });
  block(piece, "bdu.res-pedestal", { x: 107, y: 255, w: 6, d: 8, r: 0.4 }, 1, 12, { tone: "lo" }, { steps: 2 });
  {
    const rp = { x: 105.5, y: 253.5, w: 9, d: 10, r: 0.6 };
    const fins = [];
    for (let x = 106.8; x <= 112.8; x += 1.5) fins.push(k.planOutline({ x, y: 255.2, w: 0.7, d: 6.6, r: 0.3 }, 16, P, 2));
    block(piece, "bdu.resistor", rp, 12, 16, { tone: "hi" }, { steps: 2, bevel: 0.3, extra: Ln(fins.join(""), { tone: "faint" }) });
  }
  for (const y of [254.6, 262.4]) post(piece, "bdu.res-post", 110, y, 0.7, 16, L1[0], { tone: "hi" }, { steps: 12 });
  // șunt Isabellenhütte IVT-S pe linia −
  block(piece, "bdu.shunt", { x: 141, y: 247, w: 10, d: 14, r: 1 }, 1, L1[0], { tone: "mid" }, { steps: 3, bevel: 0.4, extra: Ln(k.sideSeam({ x: 141, y: 247, w: 10, d: 14, r: 1 }, 14, P, 3), { tone: "faint" }) });
  block(piece, "bdu.shunt-conn", { x: 151, y: 250, w: 3.5, d: 6, r: 0.4 }, 9, 15, { tone: "mid" }, { steps: 2, bevel: 0.2 });

  // bare la nivelul L1
  const bar = (nm, x0, y0, x1, y1, w = 2.8) => block(piece, nm, planOf([Math.min(x0, x1) - (x0 === x1 ? w / 2 : 0), Math.min(y0, y1) - (y0 === y1 ? w / 2 : 0)], [Math.max(x0, x1) + (x0 === x1 ? w / 2 : 0), Math.max(y0, y1) + (y0 === y1 ? w / 2 : 0)], 0.3), L1[0], L1[1], { tone: "hi" }, { steps: 2, bevel: 0.15, meta: { owner: "bdu.bus" } });
  bar("bdu.bar-fuse", 92, AXIS_Y, 103.4, AXIS_Y);
  bar("bdu.bar-pre", 102, 246.1, 102, 274.4);
  bar("bdu.bar-rel-res", 110, 246.1, 110, 256);
  bar("bdu.bar-res-cont", 110, 261, 110, 274.4);
  bar("bdu.bar-out-pos", 110, 271.6, 110, BDU_Y1 - 1);
  bar("bdu.bar-neg-in", 144.6, BDU_Y0 + 2.4, 195.7, BDU_Y0 + 2.4, 2.8);
  bar("bdu.bar-shunt", 146, BDU_Y0 + 1, 146, 274.4);
  bar("bdu.bar-out-neg", 154, 271.6, 154, BDU_Y1 - 1);
  for (const [x, y] of [
    [102, AXIS_Y],
    [110, AXIS_Y],
    [146, AXIS_Y],
    [154, AXIS_Y],
    [102, 247.5],
    [110, 247.5],
    [110, 254.6],
    [110, 262.4],
  ])
    post(piece, "bdu.nut", x, y, 1.1, L1[1], L1[1] + 0.9, { tone: "hi" }, { steps: 6, bevel: 0.15 });
}
// capacul BDU
{
  const plan = { ...BDU };
  const panel = k.insetPlan(plan, 5);
  const screws = [];
  for (const sx of [BDU.x + 2.2, BDU.x + BDU.w / 2, BDU.x + BDU.w - 2.2]) for (const sy of [BDU_Y0 + 2.2, BDU_Y1 - 2.2]) screws.push([sx, sy]);
  const id = "bdu.cover";
  put(
    "bdu",
    centre(plan, BDU_H, BDU_H + 1.5),
    slab(plan, BDU_H, BDU_H + 1.2, { tone: "mid" }, { steps: 3, bevel: 0.4 }) + slab(panel, BDU_H + 1.2, BDU_H + 1.7, { tone: "mid" }, { steps: 3, bevel: 0.3 }) + Ln(screws.map(([x, y]) => k.ring(x, y, 0.9, BDU_H + 1.2, P, 10)).join(""), { tone: "lo" }) + Dots(screws.map(([x, y]) => at([x, y, BDU_H + 1.2])), { size: 0.3, tone: "mid" }),
    [recSlab(id, plan, BDU_H, BDU_H + 1.2), recSlab(id, panel, BDU_H + 1.2, BDU_H + 1.7)],
    { ride: "bducover", name: id },
  );
}
// legăturile HV spre BDU
{
  const m19 = modByN(19);
  const p = postXY(m19, POST_POS);
  hvLink("links", "links.hv-bdu-pos", p, [7.25, p[1]], { ride: "bdu", standoffs: [-120, -40].map((x) => [x, p[1]]) });
  const m1 = modByN(1);
  const q = postXY(m1, POST_NEG);
  hvLink("links", "links.hv-bdu-neg", q, [q[0], BDU_Y0 - 1.75], { ride: "bdu" });
}

// ================================================================== LID
{
  const flange = { x: -X_OUT, y: Y_REAR, w: 2 * X_OUT, d: Y_FRONT - Y_REAR, r: 3 };
  const bodyP = { x: -X_IN, y: Y_REAR_IN, w: 2 * X_IN, d: Y_FRONT_IN - Y_REAR_IN, r: 6 };
  const top = 32;
  const beads = [];
  for (const x of [-150, -100, -50, 50, 100, 150]) beads.push(k.planOutline({ x: x - 4, y: Y_REAR_IN + 24, w: 8, d: Y_FRONT_IN - Y_REAR_IN - 48, r: 4 }, top, P, 6));
  beads.push(k.planOutline({ x: -24, y: Y_REAR_IN + 24, w: 48, d: Y_FRONT_IN - Y_REAR_IN - 48, r: 8 }, top, P, 6));
  const bolts = [];
  for (const y of SILL_SCREWS) for (const x of [-X_OUT + 7, X_OUT - 7]) bolts.push([x, y]);
  for (let x = -180; x <= 180; x += 40) for (const y of [Y_FRONT - 2, Y_REAR + 2]) bolts.push([x, y]);
  const label = { x: 40, y: -40, w: 26, d: 60, r: 1 };
  const labelLines = [12, 24, 36].map((dy, i) => k.lineOnTop([label.x + 6, label.y + dy], [label.x + 6 + [14, 10, 12][i], label.y + dy], top + 0.5, P));
  const svg =
    slab(flange, 24, 25, { tone: "mid" }, { steps: 6, bevel: 0.6 }) +
    Ln(bolts.map(([x, y]) => k.ring(x, y, 1.1, 25, P, 8)).join(""), { tone: "lo" }) +
    Dots(bolts.map(([x, y]) => at([x, y, 25])), { size: 0.35, tone: "mid" }) +
    slab(bodyP, 25, top, { tone: "mid" }, { steps: 8, bevel: 1.2 }) +
    Ln(beads.join(""), { tone: "lo" }) +
    slab(label, top, top + 0.5, { tone: "hi" }, { steps: 2, bevel: 0.2 }) +
    Ln(k.planOutline(k.insetPlan(label, 1.5), top + 0.5, P, 2), { tone: "faint" }) +
    labelLines.map((d) => Ln(d, { tone: "lo", free: true })).join("") +
    k.faceTextSvg(k.topMatrix([label.x + 3.5, label.y + 52], top + 0.5, P, "y"), "190s31p · 106 kWh", { size: 3.2, tone: "mid", anchor: "start" });
  const T = 1.2;
  const shapes = [
    A.box([-X_OUT, Y_REAR, 24], [-X_IN, Y_FRONT, 25], { name: "lid.flange" }),
    A.box([X_IN, Y_REAR, 24], [X_OUT, Y_FRONT, 25], { name: "lid.flange" }),
    A.box([-X_IN, Y_FRONT_IN, 24], [X_IN, Y_FRONT, 25], { name: "lid.flange" }),
    A.box([-X_IN, Y_REAR, 24], [X_IN, Y_REAR_IN, 25], { name: "lid.flange" }),
    A.box([-X_IN, Y_REAR_IN, top - T], [X_IN, Y_FRONT_IN, top], { name: "lid.top" }),
    A.box([-X_IN, Y_REAR_IN, 25], [-X_IN + T, Y_FRONT_IN, top], { name: "lid.wall" }),
    A.box([X_IN - T, Y_REAR_IN, 25], [X_IN, Y_FRONT_IN, top], { name: "lid.wall" }),
    A.box([-X_IN, Y_FRONT_IN - T, 25], [X_IN, Y_FRONT_IN, top], { name: "lid.wall" }),
    A.box([-X_IN, Y_REAR_IN, 25], [X_IN, Y_REAR_IN + T, top], { name: "lid.wall" }),
    A.box([label.x, label.y, top], [label.x + label.w, label.y + label.d, top + 0.5], { name: "lid.label" }),
  ];
  shapes.forEach(record);
  put("lid", [0, 0, top], svg, shapes, { name: "lid" });
}

// ================================================================== settle + page
console.log(`geometry ${((Date.now() - T0) / 1000).toFixed(1)} s · ${R.items.length} items`);
const SETTLE_STATES = process.argv.includes("--fast") ? [0, 1, ...A.prefixStates(STAGGER)] : undefined;
A.settle(R, P, SETTLE_STATES ? { states: SETTLE_STATES } : {});
console.log(`settled ${((Date.now() - T0) / 1000).toFixed(1)} s`);
const items = R.items.slice().sort((a, b) => a.key - b.key);
const groups = items.map((item, index) => {
  const [mx, my, mz] = item.move;
  return `<g class="it" data-piece="${item.piece}"${item.ride !== item.piece ? ` data-ride="${item.ride}"` : ""} data-k="${item.key.toFixed(2)}" data-m="${f1(mx)},${f1(my)},${f1(mz)}" data-i="${index}">${item.svg}</g>`;
});

// ------------------------------------------------------------------ texte (din model)
const SAY = {
  lid: `capac din aluminiu · ${SILL_SCREWS.length * 2} șuruburi pe longeroane`,
  bdu: `BDU · ${M.BDU.contactors} contactoare ≥ ${M.BDU.contactorV} V/${M.BDU.contactorA} A · siguranță ${M.BDU.fuseA} A · pirosiguranță ≈ ${M.BDU.pyroMs} ms`,
  bms: `BMS master + ${M.BMS.bridge.replace("TI ", "")} · lanț izolat prin ${M.BMS.slaves} plăci`,
  modules: `${M.MODULES} × ${MOD.s}s${MOD.p}p în serie · ${ro(MOD.vNom)} V · ${ro(MOD.ah)} Ah · ${ro(MOD.kwh, 2)} kWh fiecare`,
  slave: `modulul 2 · ${MOD.busbarsTop} bare sus, ${MOD.busbars - MOD.busbarsTop} jos · BQ79616 · ${MOD.thermistors} termistori`,
  cell: `P50B · ${ro(CELL.vNom, 1)} V · ${ro(CELL.ah, 1)} Ah · ${ro(CELL.wh, 1)} Wh · ${CELL.mass} g · ${ro(CELL.dcir, 1)} mΩ`,
  links: `${M.MODULES - 1} bare între module + 2 spre BDU · lanț daisy prin ${M.MODULES} plăci`,
  cooling: `ulei dielectric · tur jos, retur sus · 2 racorduri pe modul`,
  tray: `cuvă + cadru · ${ro(SIZE.L)} × ${ro(SIZE.W)} × ${ro(SIZE.H)} mm`,
};
const IDLE = {
  rest: `${PACK.s}s${PACK.p}p · ${ro(PACK.vNom)} V · ${ro(PACK.kwh, 1)} kWh`,
  apart: `desfăcut · ${ro(PACK.cells)} celule în ${M.MODULES} module`,
  opening: "se desface",
  closing: "se închide",
};

const DATA = {
  V,
  EX: [EXs[0], EXs[1]],
  EY: [EYs[0], EYs[1]],
  EZ: [EZs[0], EZs[1]],
  pieces: Object.fromEntries(Object.entries(PIECES).map(([id, p]) => [id, { name: p.name, say: SAY[id] ?? "" }])),
  stagger: STAGGER,
  spring: SPRING,
  order: ORDER,
  idle: IDLE,
};

const LABEL_TEXT = `Pachet de baterie de tracțiune 190s31p, văzut de sus, în izometrie: o cuvă din aluminiu cu longeroane extrudate și traverse, 19 module 10s31p așezate în două coloane de câte nouă plus unul în față, alături de unitatea de deconectare (BDU) cu contactoare, siguranță, pirosiguranță, șunt și preîncărcare; între coloane trece distribuitorul de ulei dielectric, peste module bare HV și cablul lanțului daisy al BMS; un capac închide totul.`;
const svg = k.figureSvg({ width: W, height: H, label: LABEL_TEXT, body: [...back, `<g class="pb-items">${groups.join("")}</g>`], className: "pb-svg" });

const PARTS = ORDER.map((id, index) => `<button type="button" class="pb-part" data-part="${id}"><span class="pb-num">${String(index + 1).padStart(2, "0")}</span>${PIECES[id].name}</button>`).join("");
const corners = `<div class="iso-plate-corners" aria-hidden="true"><span class="iso-plate-corner" data-corner="fig">Fig. 6</span><span class="iso-plate-corner" data-corner="title">Pachet 190s31p · BDU</span><span class="iso-plate-corner" data-corner="hint"><span class="pb-hint">Treceți cu mouse-ul peste pachet ca să-l desfaceți</span></span><span class="iso-plate-corner" data-corner="readout" data-readout>${IDLE.rest}</span></div>`;
const stage = `<div class="pb-stage" tabindex="0" role="slider" aria-label="Pachetul de baterie 190s31p. Treceți cu mouse-ul sau apăsați Spațiu ca să-l desfaceți; săgețile aleg subansamblurile, Escape îl închide." aria-valuemin="0" aria-valuemax="${ORDER.length}" aria-valuenow="0" aria-valuetext="Închis">${svg}<span class="pb-live" aria-live="polite" data-live></span></div>`;
const tau = M.tauMs();
const caption =
  `Pachetul de tracțiune 190s31p: ${M.MODULES} module ${MOD.s}s${MOD.p}p legate în serie, ${ro(PACK.cells)} de celule Molicel INR-21700-P50B, ${ro(PACK.vNom)} V nominal (${ro(PACK.vMin)}–${ro(PACK.vMax)} V), ${ro(PACK.ah)} Ah, ${ro(PACK.kwh, 1)} kWh; celulele cântăresc ${ro(PACK.cellsKg)} kg, pachetul cu carcasă ${PACK.massRange[0]}–${PACK.massRange[1]} kg. ` +
  `Un modul are ${ro(MOD.vNom)} V (maxim ${ro(MOD.vMax)} V, sub pragul de 60 V c.c. al clasei A din ISO 6469-3, deci se manipulează fără risc), ${ro(MOD.ah)} Ah, ${ro(MOD.kwh, 2)} kWh și ${ro(MOD.cellsKg)} kg de celule; grupele de câte ${MOD.p} celule alternează sensul, așa că ${MOD.busbars} bare (${MOD.busbarsTop} sus, ${MOD.busbars - MOD.busbarsTop} jos) le leagă în serie, iar fiecare celulă are propria legătură prin fir, care o izolează dacă se scurtcircuitează. ` +
  `O placă BQ79616-Q1 pe fiecare modul măsoară cele ${MOD.s} grupe și ${MOD.thermistors} termistori și trimite datele, izolat, din placă în placă până la BMS master (punte BQ79600). ` +
  `În BDU, linia + trece prin MSD, pirosiguranța Autoliv PSS-5 (deschide în ≈ ${M.BDU.pyroMs} ms), siguranța Mersen MEV100J500-4 (${ro(M.BDU.fuseV)} V c.c., ${M.BDU.fuseA} A, ${M.BDU.fuseKA} kA) și contactorul +; linia − trece prin șuntul IVT-S (${ro(M.BDU.shuntA)} A) și contactorul −. ` +
  `Preîncărcarea închide întâi releul cu rezistorul de ${M.BDU.prechargeOhm} Ω: în ${ro(M.BDU.dcLinkUF)} µF constanta de timp este ${tau} ms, iar după 3τ = ${3 * tau} ms se închide contactorul +. ` +
  `Uleiul dielectric (ca la Mercedes-AMG) intră pe la baza fiecărui modul din distribuitorul central și iese pe sus. Cotele cuvei, ale modulului și ale BDU nu sunt publicate: sunt alese plauzibil (${ro(SIZE.L)} × ${ro(SIZE.W)} × ${ro(SIZE.H)} mm).`;
const KEYS = [
  { mark: "lit", label: "Subansamblul ales" },
  { mark: "raised", label: `${M.MODULES} module × ${MOD.cells} celule = ${ro(PACK.cells)} celule` },
  { mark: "flat", label: `${M.MODULES - 1} + 2 bare HV, lanț daisy cu ${M.MODULES} plăci BMS` },
];
const keysHtml = `<span class="iso-keys">${KEYS.map((key) => `<span class="iso-key"><svg class="iso-swatch" data-mark="${key.mark}" viewBox="0 0 16 10" aria-hidden="true">${key.mark === "flat" ? `<path d="M2 6.5 8 3.5 14 6.5 8 9.5Z"/>` : `<path d="M2 4.5 8 1.5 14 4.5 14 6 8 9 2 6Z"/><path class="iso-swatch-crease" d="M2 4.5 8 7.5 14 4.5"/>`}</svg>${key.label}</span>`).join("")}</span>`;
const body = `<figure class="iso-figure pb"><div class="iso-plate">${corners}${stage}</div><figcaption class="iso-legend"><span class="pb-parts">${PARTS}</span>${keysHtml}<span class="iso-caption">${caption}</span></figcaption></figure>`;

const CSS = readFileSync(join(HERE, "pachet.css"), "utf8");
const LIVE = readFileSync(join(HERE, "live.js"), "utf8").replace("__DATA__", JSON.stringify(DATA));
const page = k.pageHtml({ title: "Pachet de baterie 190s31p", theme: THEME, body: `<style>${CSS}</style>${body}`, script: kitScript() + LIVE, width: 1040 }).replace('<html lang="en">', '<html lang="ro">');
const name = THEME === "light" ? "pachet-baterie-light.html" : "pachet-baterie.html";
writeFileSync(join(HERE, name), page);
console.log("wrote", name, `${(page.length / 1024).toFixed(0)} KB`, `${items.length} items`, `${((Date.now() - T0) / 1000).toFixed(1)} s`);

A.auditOrExit(R, P, {});
