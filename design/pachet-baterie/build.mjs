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
import { REZ, potriveste } from "../kit/rezultate.mjs";
import * as M from "./model.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const THEME = process.argv.includes("--light") ? "light" : "dark";
const T0 = Date.now();

const CELL = M.CELL;
const MOD = M.moduleOf();
const PACK = M.packOf();
const SIZE = M.sizeOf();
const ro = M.ro;
// verificări: pachetul calculat din celulă și din numărul de module dă rezultatele etapei 2
potriveste("U_nom pachet", PACK.vNom, REZ.baterie.U_nom);
potriveste("U_min pachet", PACK.vMin, REZ.baterie.U_min);
potriveste("U_max pachet", PACK.vMax, REZ.baterie.U_max);
potriveste("celule", PACK.cells, REZ.baterie.N);
potriveste("Ah", PACK.ah, REZ.baterie.Ah);
potriveste("kWh", PACK.kwh, REZ.baterie.kWh, 1e-3);
potriveste("kg celule", PACK.cellsKg, REZ.baterie.m_celule, 1e-3);

// ------------------------------------------------------------------ layout (1 unitate = 4 mm)
const GM = M.GEOM;
const W = 1000;
const H = 720;
const AZ = 30;
const EL = 38;
const CH = GM.channel / 2; // 8, jumătatea canalului central
const ML = GM.moduleL; // 184
const MW = GM.moduleW; // 53
const X_IN = CH + ML + GM.endGap; // 193, fața interioară a longeronului
const X_OUT = X_IN + GM.sill; // 202
const Y_FRONT_IN = 283.5;
const LANE = GM.lane; // culoar de serviciu în spate (bara de trecere, ales)
const yTop = (r) => Y_FRONT_IN - (GM.slot + GM.cross) * r;
const yBot = (r) => yTop(r) - GM.slot;
const Y_REAR_IN = yBot(9) - LANE; // -293.5
const Y_FRONT = Y_FRONT_IN + GM.wall; // 287.5
const Y_REAR = Y_REAR_IN - GM.wall; // -297.5
const SILL_H = GM.sillH;
const FLOOR = -3;

// modul (coordonate locale u de-a lungul modulului, de la capătul interior; v pe lățime, de la marginea „−”)
const Z_CELL0 = 2; // fundul celulelor (suportul inferior)
const Z_CELL = Z_CELL0 + GM.cellH; // 19.54, vârful celulelor = marginea carcasei
const Z_LOW = 16.5; // fața suportului inferior; suportul superior (14 mm) prinde capetele celulelor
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
const U0 = 5.9;
const V0 = (MW - 9 * GM.row) / 2; // 5.07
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
const POST_U = 179.6;
const POST_R = 1.5;
const SHROUD = [176, 181.4]; // manșonul izolant al bornei, pe placa de sus
const POST_NEG = (PLATES[0][0] + PLATES[0][1]) / 2;
const POST_POS = (PLATES[5][0] + PLATES[5][1]) / 2;
const BOARD = { u0: 150, u1: 178, v0: 8, v1: 45 };
const COM_U = 157;
const COML = [17.5, 20];
const COMH = [33, 35.5];
// racordurile de ulei de pe placa de capăt interioară: tur jos (z 4), retur sus (z 14)
const PORTS = [
  [16, 4],
  [37, 14],
];
const NIP = 1.5; // lungimea niplului
const NIP_R = 1.2;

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
// capacul se ridică drept în sus; BDU, BMS master, distribuitorul de ulei și suportul superior
// al modulului 2 ies în sus din locașurile lor, fiecare cât să-și arate grosimea și ce e dedesubt
const LIFT = { lid: 40, bdu: 36, bms: 50, slave: 24, cell: 11, cooling: 26 };
const PIECES = {
  lid: { name: "Capac (secționat)", move: [0, 0, LIFT.lid] },
  bdu: { name: "BDU: contactoare, siguranță, pirosiguranță", move: [0, 0, LIFT.bdu] },
  bms: { name: "BMS master + punte BQ79600", move: [0, 0, LIFT.bms] },
  modules: { name: `${M.MODULES} module ${MOD.s}s${MOD.p}p`, move: [0, 0, 0] },
  slave: { name: "Suport superior, bare + BMS slave (modulul 2)", move: [0, 0, LIFT.slave] },
  cell: { name: "Celula Molicel P50B", move: [0, 0, LIFT.cell] },
  links: { name: "Bare HV între module + lanț daisy", move: [0, 0, 0] },
  cooling: { name: "Răcire cu ulei dielectric", move: [0, 0, LIFT.cooling] },
  tray: { name: "Cuvă + cadru anti-impact", move: [0, 0, 0] },
};
const WAIT = ["w1", "w2", "w3"];
for (const id of WAIT) PIECES[id] = { name: "", move: [0, 0, 0] };
const STAGGER = ["lid", ...WAIT, "bms", "bdu", "slave", "cell", "cooling", "modules", "links", "tray"];
const SPRING = { stagger: 0.05, stiffness: 64, damping: 14.2, substeps: 4 };
const ORDER = ["lid", "bdu", "bms", "modules", "slave", "cell", "links", "cooling", "tray"];

// ------------------------------------------------------------------ camera
// capacul acoperă doar rândurile 6–9: e secționat peste traversa dintre rândurile 5 și 6
const Y_CUT = yBot(5) - GM.cross / 2;
const BDU_Y0 = yBot(0) + 1; // cutia BDU ocupă locașul din dreapta al rândului 0
const BDU_Y1 = Y_FRONT_IN - 0.5;
const P = k.fitProjection(
  [
    ...k.boxCorners({ x: -X_OUT - 14, y: Y_REAR, w: 2 * X_OUT + 28, d: Y_FRONT - Y_REAR + 8 }, FLOOR, 32),
    ...k.boxCorners({ x: -X_OUT, y: Y_REAR, w: 2 * X_OUT, d: Y_CUT - Y_REAR }, 24 + LIFT.lid, 33 + LIFT.lid),
    ...k.boxCorners({ x: 12, y: BDU_Y0, w: X_IN - 14, d: BDU_Y1 - BDU_Y0 }, 1 + LIFT.bdu, 21 + LIFT.bdu),
  ],
  W,
  H,
  { pad: 22, azimuth: AZ, elevation: EL },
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
  return put(piece, centre(plan, z0, z1), (opts.pre ?? "") + slab(plan, z0, z1, style, opts) + (opts.extra ?? ""), [recSlab(id, plan, z0, z1, opts.meta)], { bias: opts.bias, ride: opts.ride, name: id });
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
  const cut = (side > 0 ? [X_IN + 3, X_IN + 6] : [-X_OUT + 3, -X_OUT + 6]).map((x) => k.segment([x, Y_FRONT, FLOOR], [x, Y_FRONT, SILL_H], P)).join("");
  const webs = [6, 15].map((z) => k.segment([plan.x + plan.r, Y_FRONT, z], [plan.x + plan.w - plan.r, Y_FRONT, z], P)).join("");
  // canelura ocolește colțul și se oprește în tăietura profilului de pe fața din față
  const groove =
    side > 0
      ? [5, 17]
          .map((z) => {
            const pts = [[face, Y_REAR + plan.r, z]];
            for (let i = 0; i <= 6; i++) {
              const t = (i / 6) * (Math.PI / 2);
              pts.push([face - plan.r + plan.r * Math.cos(t), Y_FRONT - plan.r + plan.r * Math.sin(t), z]);
            }
            pts.push([X_IN + 3, Y_FRONT, z]);
            return k.pathOf(pts.map((q) => k.iso(q, P)));
          })
          .join("")
      : "";
  const screws = SILL_SCREWS.map((y) => k.ring(plan.x + GM.sill / 2, y, 1.3, SILL_H, P, 12)).join("");
  block("tray", `stand.sill`, plan, FLOOR, SILL_H, { tone: "mid" }, {
    steps: 3,
    bevel: 0.8,
    inner: Ln(groove, { tone: "faint" }),
    extra: Ln(cut + webs, { tone: "faint" }) + Ln(screws, { tone: "lo" }) + Dots(SILL_SCREWS.map((y) => at([plan.x + GM.sill / 2, y, SILL_H])), { size: 0.35, tone: "lo" }),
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
// supapa de aerisire / rupere (membrană) pe peretele din față
{
  const F = G.frameOf([-110, Y_FRONT, 11], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  const id = "stand.vent";
  const dots = Dots(G.dotsOf(F, 4, 2.6, 8, P, { all: true }), { size: 0.4, tone: "lo" });
  const bolts = Dots(G.dotsOf(F, 2.2, 6.2, 4, P, { all: true, phase: Math.PI / 4 }), { size: 0.4, tone: "mid" });
  put("tray", [-110, Y_FRONT + 2, 11], S(G.disc(0, 2.2, 7.4, F, P, { bevel: 0.3 }), { tone: "mid" }) + bolts + S(G.disc(2.2, 4, 4, F, P, { bevel: 0.3 }), { tone: "hi" }) + Ln(G.circleOf(F, 4, 1.6, P, 20), { tone: "lo" }) + dots, [record(A.disc(F, 0, 2.2, 7.4, { name: id })), record(A.disc(F, 2.2, 4, 4, { name: id }))], { name: id });
}
// racorduri de ulei pe peretele din față: tur (jos, în dreptul colectorului de tur), retur (sus)
const SUP = { x0: -5, x1: -1, z0: 2, z1: 6 };
const RET = { x0: 1, x1: 5, z0: 12, z1: 16 };
for (const [h, nm] of [
  [SUP, "stand.coolant-in"],
  [RET, "stand.coolant-out"],
]) {
  const x = (h.x0 + h.x1) / 2;
  const F = G.frameOf([x, Y_FRONT, (h.z0 + h.z1) / 2], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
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
  put("tray", [x, Y_FRONT + 3.5, (h.z0 + h.z1) / 2], S(G.solidOf(prof, F, P, { steps: 28 }), { tone: "mid" }) + Ln(G.circleOf(F, 7, 1.1, P, 16), { tone: "lo" }), [record(A.solid(F, prof, { name: nm }))], { name: nm });
}
// conector HV (spre convertorul DC-DC) și conector LV pe peretele din față
{
  const plan = { x: 100, y: Y_FRONT, w: 56, d: 5.5, r: 1.5 };
  const sockets = [110, 146].map((x) => k.sideRing([x, Y_FRONT + 5.5, 12.5], 4, "y", P, 32) + k.sideRing([x, Y_FRONT + 5.5, 12.5], 2.2, "y", P, 24)).join("");
  const hvil = Dots([at([128, Y_FRONT + 5.5, 12.5]), at([136, Y_FRONT + 5.5, 12.5])], { size: 0.5, tone: "mid" });
  const id = R.nameFor("stand.hv-connector");
  put("tray", centre(plan, 5, 20), slab(plan, 5, 20, { tone: "hi" }, { steps: 3, bevel: 0.5 }) + Ln(sockets, { tone: "lo" }) + hvil + slab({ x: 124, y: Y_FRONT + 1, w: 16, d: 3, r: 0.6 }, 20, 21.6, { tone: "mid" }), [recSlab(id, plan, 5, 20), recSlab(id, { x: 124, y: Y_FRONT + 1, w: 16, d: 3 }, 20, 21.6)], { name: id });
  const lv = { x: 164, y: Y_FRONT, w: 16, d: 4, r: 1 };
  const pins = [];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) pins.push(at([167.5 + i * 3, Y_FRONT + 4, 10.5 + j * 3]));
  block("tray", "stand.lv-connector", lv, 8, 17, { tone: "mid" }, { steps: 2, bevel: 0.4, extra: Dots(pins, { size: 0.45, tone: "lo" }) });
}

// ================================================================== COOLING (distribuitor în canalul central)
// două colectoare extrudate 16 × 16 mm: turul jos (x −5…−1), returul sus (x 1…5); fiecare modul
// are un niplu de tur (z 4) și unul de retur (z 14) pe placa de capăt dinspre canal; un racord
// cu piuliță olandeză leagă niplul de colector. Colectoarele ies prin peretele din față.
const HDR_Y0 = yBot(9) + 11.5;
const HDR_Y1 = Y_FRONT_IN;
const CROSS_YS = [];
for (let r = 1; r <= 9; r++) CROSS_YS.push(yBot(r - 1) - GM.cross / 2);
for (const [h, nm, tone] of [
  [SUP, "cooling.supply", "mid"],
  [RET, "cooling.return", "hi"],
]) {
  const plan = { x: h.x0, y: HDR_Y0, w: h.x1 - h.x0, d: HDR_Y1 - HDR_Y0, r: 0.5 };
  const grooves = [h.x0 + 1.3, h.x1 - 1.3].map((x) => k.lineOnTop([x, HDR_Y0], [x, HDR_Y1], h.z1, P)).join("");
  const cap = slab({ x: h.x0 - 0.4, y: HDR_Y0 - 1.2, w: h.x1 - h.x0 + 0.8, d: 1.2, r: 0.3 }, h.z0 - 0.4, h.z1 + 0.4, { tone: "lo" }, { steps: 2, bevel: 0.15 });
  const capShape = recSlab(`${nm}-cap`, { x: h.x0 - 0.4, y: HDR_Y0 - 1.2, w: h.x1 - h.x0 + 0.8, d: 1.2 }, h.z0 - 0.4, h.z1 + 0.4, { owner: nm });
  const halo = `<path class="iso-halo pb-halo" d="${k.haloOf(plan, h.z0, h.z1 - h.z0, P)}"/>`;
  const id = R.nameFor(nm);
  put("cooling", centre(plan, h.z0, h.z1), halo + cap + slab(plan, h.z0, h.z1, { tone }, { steps: 2, bevel: 0.3, inner: "" }) + Ln(grooves, { tone: "faint" }), [capShape, recSlab(id, plan, h.z0, h.z1, { owner: nm })], { name: id });
}
// console sub colectoare, pe podea, în dreptul traverselor (rămân în cuvă)
for (const y of CROSS_YS) {
  block("cooling", "stand.hdr-pad", { x: SUP.x0 - 0.5, y: y - 2, w: SUP.x1 - SUP.x0 + 1, d: 4, r: 0.3 }, 0, SUP.z0, { tone: "lo" }, { steps: 2, ride: "tray" });
  block("cooling", "stand.hdr-post", { x: RET.x0 + 0.6, y: y - 1.6, w: RET.x1 - RET.x0 - 1.2, d: 3.2, r: 0.3 }, 0, RET.z0, { tone: "lo" }, { steps: 2, ride: "tray" });
}
// racordurile modul → colector (adăugate după ce se știu modulele)
function coolStub(m, v, z, kind) {
  const [, y] = m.xy(0, v);
  const x0 = m.side > 0 ? CH - NIP : -CH + NIP;
  const dir = -m.side;
  const h = kind === "supply" ? SUP : RET;
  const face = dir < 0 ? h.x1 : h.x0;
  const L = Math.abs(face - x0);
  const F = G.frameOf([x0, y, z], [dir, 0, 0], [0, 1, 0], [0, 0, 1]);
  const prof =
    L > 4
      ? [
          [0, 1.65],
          [1.4, 1.65],
          [1.4, 0.95],
          [L - 0.7, 0.95],
          [L - 0.7, 1.4],
          [L, 1.4],
        ]
      : [
          [0, 1.65],
          [L, 1.65],
        ];
  const id = R.nameFor(`cooling.stub-${kind}`);
  const svg = S(G.solidOf(prof, F, P, { steps: 24 }), { tone: kind === "supply" ? "mid" : "hi", inner: L > 4 ? Ln(G.arcOf(F, 0.7, 1.65, P), { tone: "faint" }) : "" });
  put("cooling", [x0 + (dir * L) / 2, y, z], svg, [record(A.solid(F, prof, { name: id, owner: `cooling.${kind}` }))], { name: id });
}

// ================================================================== MODULES
function moduleCells(m, { field = false } = {}) {
  // field = carcasa deschisă (modulul 2): vârfurile celulelor; altfel găurile din bare
  const rims = [];
  const crescents = [];
  const caps = [];
  const bonds = [];
  const tops = [];
  const sides = [];
  const holes = [];
  const a = f2(R_CELL * ELL_A);
  const b = f2(R_CELL * ELL_B);
  for (let j = 0; j < 10; j++)
    for (let i = 0; i < 31; i++) {
      const u = cellU(i, j);
      const v = cellV(j);
      const c = at(m.p3(u, v, Z_TOP));
      const cc = at(m.p3(u, v, Z_CELL));
      const plus = j % 2 === 1;
      if (field) {
        if (m.demo && m.demo[0] === i && m.demo[1] === j) continue;
        // capătul celulei iese din suportul inferior: flanc (de la Z_LOW) + capac
        const c0 = at(m.p3(u, v, Z_LOW));
        sides.push(`M${f2(cc[0] - a)} ${f2(cc[1])}L${f2(c0[0] - a)} ${f2(c0[1])}A${a} ${b} 0 0 0 ${f2(c0[0] + a)} ${f2(c0[1])}L${f2(cc[0] + a)} ${f2(cc[1])}Z`);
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
  return { rims: holes.join(""), crescents: crescents.join(""), caps: caps.join(""), bonds: bonds.join(""), tops: tops.join(""), sides: sides.join("") };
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
  for (const v0 of [COML[0], COMH[0]]) out.push(slab(m.plan(165, 169, v0, v0 + 2.5, 0.2), z + 0.4, z + 1.2, { tone: "mid" }, { steps: 2 }));
  // rezistențe de filtru (0603) în două rânduri, fiecare cu două plăcuțe închise, și traseele lor spre cip
  const pads = [];
  const traces = [];
  for (let i = 0; i < 6; i++)
    for (const v of [21.6, 30.2]) {
      const u = 154.6 + i * 1.2;
      pads.push(k.planOutline(m.plan(u, u + 0.7, v, v + 1.3, 0.1), z + 0.4, P, 1));
      traces.push(k.lineOnTop(m.xy(u + 0.35, v < 26 ? v + 1.3 : v), m.xy(u + 0.35, v < 26 ? 25.25 : 27.75), z + 0.4, P));
    }
  out.push(Ln(pads.join(""), { tone: "lo" }) + Ln(traces.join(""), { tone: "faint" }));
  // conectorul FPC
  out.push(slab(m.plan(148.5, 151.5, 24, 29, 0.2), Z_TOP, z, { tone: "lo" }, { steps: 2 }));
  return out.join("");
}

function fpcMarkup(m) {
  const strip = m.plan(145.5, 148.5, 1.6, 51.4, 0.3);
  const tabs = PLATES.map(([v0, v1]) => at(m.p3(147, (v0 + v1) / 2, Z_TOP + 0.15)));
  // termistori (8, bile NTC lipite pe bandă) și pinii de măsură ai celor 5 bare de jos, care urcă
  // prin fantele dintre barele de sus până la bandă
  const ntc = [5, 11, 17, 23, 30, 36, 42, 48].map((v) => cyl(...m.xy(147, v), 0.55, Z_TOP + 0.15, Z_TOP + 0.75, { tone: "hi" }, { steps: 10 }));
  const pins = mids.map((v) => at(m.p3(147, v, Z_TOP + 0.15)));
  const pinRings = mids.map((v) => k.ring(...m.xy(147, v), 0.7, Z_TOP + 0.15, P, 12)).join("");
  return slab(strip, Z_TOP, Z_TOP + 0.15, { tone: "lo" }, { steps: 2 }) + Dots(tabs, { size: 0.45, tone: "hi" }) + Ln(pinRings, { tone: "mid" }) + Dots(pins, { size: 0.35, tone: "mid" }) + ntc.join("");
}

// borna + / − cu manșon izolant (tonul spune polaritatea: − întunecat, + deschis)
function postsMarkup(m) {
  return [POST_NEG, POST_POS]
    .map((v, i) => {
      const [x, y] = m.xy(POST_U, v);
      const shroud = m.plan(SHROUD[0], SHROUD[1], v - 2.8, v + 2.8, 1);
      return slab(shroud, Z_TOP, Z_TOP + 0.8, { tone: i ? "mid" : "lo" }, { steps: 3, bevel: 0.2 }) + cyl(x, y, POST_R, Z_TOP + 0.8, Z_POST, { tone: "hi" }, { steps: 18, bevel: 0.2 });
    })
    .join("");
}
const shroudShapes = (m, id) =>
  [POST_NEG, POST_POS].map((v) => {
    const q = m.plan(SHROUD[0], SHROUD[1], v - 2.8, v + 2.8);
    return A.box([q.x, q.y, Z_TOP], [q.x + q.w, q.y + q.d, Z_TOP + 0.8], { name: `${id}.shroud`, owner: `${id}.term` });
  });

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
    out.push(S(G.disc(0, NIP, NIP_R, F, P, { bevel: 0.15 }), { tone: "mid" }));
    shapes.push(A.disc(F, 0, NIP, NIP_R, { name: `module${m.n}.port` }));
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
  const zBody = hero ? Z_LOW : Z_CARRIER;
  parts.push(slab(body, 0, zBody, { tone: "mid" }, { steps: 2, inner: Ln(seam, { tone: "faint" }) }));
  const shapes = [];
  shapes.push(A.box([body.x, body.y, 0], [body.x + body.w, body.y + body.d, zBody], { name: `${id}.body` }));
  if (hero) {
    // fața suportului inferior: capetele celor 309 celule ies 12 mm, + la grupele impare
    const inner = m.plan(3.2, ML - 3.2, 0.8, MW - 0.8, 0.4);
    parts.push(`<path class="pb-void" d="${k.planOutline(inner, Z_LOW, P, 2)}"/>`);
    const c = moduleCells(m, { field: true });
    parts.push(`<path class="iso-shade" data-shade="1" d="${c.sides}"/>` + Ln(c.sides, { tone: "lo" }) + `<path class="pb-celltop" d="${c.tops}"/>` + Ln(c.tops, { tone: "lo" }) + Ln(c.caps, { tone: "mid" }));
    const [dx, dy] = m.xy(cellU(...m.demo), cellV(m.demo[1]));
    parts.push(`<path class="pb-void" d="${ellipse(at([dx, dy, Z_LOW]), R_CELL)}"/>` + Ln(ellipse(at([dx, dy, Z_LOW]), R_CELL), { tone: "lo" }));
  } else {
    // marginile plăcilor laterale pe fața de sus, cu nituri, de la o placă de capăt la cealaltă
    const rails = [0.55, MW - 0.55].map((v) => k.lineOnTop(m.xy(2.5, v), m.xy(ML - 2.5, v), Z_CARRIER, P)).join("");
    const rivets = [];
    for (const v of [0.55, MW - 0.55]) for (let u = 2.5; u <= ML - 2.4; u += (ML - 5) / 6) rivets.push(at(m.p3(u, v, Z_CARRIER)));
    parts.push(Ln(rails, { tone: "faint" }) + Dots(rivets, { size: 0.3, tone: "mid" }));
  }
  if (!hero) {
    parts.push(...PLATES.map(([v0, v1]) => slab(m.plan(3.2, ML - 3.2, v0, v1, 0.2), Z_CARRIER, Z_TOP, { tone: "hi" }, { steps: 2 })));
    parts.push(holeMarkup(m));
    parts.push(fpcMarkup(m));
    if (m.side > 0) parts.push(boardMarkup(m), postsMarkup(m));
    else parts.push(postsMarkup(m), boardMarkup(m));
    shapes.push(A.box([body.x, body.y, Z_CARRIER], [body.x + body.w, body.y + body.d, Z_TOP], { name: `${id}.plates` }));
    shapes.push(...slaveShapes(m, id), ...shroudShapes(m, id));
  }
  if (!hero) parts.push(nearE.svg);
  if (m.side < 0) parts.push(nip.svg);
  shapes.push(A.box([farE.plan.x, farE.plan.y, 0], [farE.plan.x + farE.plan.w, farE.plan.y + farE.plan.d, Z_END], { name: `${id}.end` }));
  if (!hero) shapes.push(A.box([nearE.plan.x, nearE.plan.y, 0], [nearE.plan.x + nearE.plan.w, nearE.plan.y + nearE.plan.d, Z_END], { name: `${id}.end` }));
  else put("modules", centre(nearE.plan, 0, Z_END), nearE.svg, [record(A.box([nearE.plan.x, nearE.plan.y, 0], [nearE.plan.x + nearE.plan.w, nearE.plan.y + nearE.plan.d, Z_END], { name: `${id}.end-near` }))], { name: `${id}.end-near` });
  shapes.push(...nip.shapes);
  shapes.forEach(record);
  const c3 = m.p3(ML / 2, MW / 2, 10);
  return put("modules", c3, parts.join(""), shapes, { name: id });
}

function slaveShapes(m, id) {
  const out = [];
  const bp = m.plan(BOARD.u0, BOARD.u1, BOARD.v0, BOARD.v1);
  out.push(A.box([bp.x, bp.y, Z_BOARD], [bp.x + bp.w, bp.y + bp.d, Z_BOARD + 0.4], { name: `${id}.board` }));
  const fc = m.plan(148.5, 151.5, 24, 29);
  out.push(A.box([fc.x, fc.y, Z_TOP], [fc.x + fc.w, fc.y + fc.d, Z_BOARD], { name: `${id}.fpc-conn` }));
  for (const [u, v] of [
    [152, 10],
    [176, 10],
    [152, 43],
    [176, 43],
  ])
    out.push(A.cylinder(...m.xy(u, v), 0.7, Z_TOP, Z_BOARD - Z_TOP, { name: `${id}.standoff` }));
  for (const v of [POST_NEG, POST_POS]) out.push(A.cylinder(...m.xy(POST_U, v), POST_R, Z_TOP + 0.8, Z_POST - Z_TOP - 0.8, { name: `${id}.post`, owner: `${id}.term` }));
  return out;
}

// conectorii lanțului daisy (COML spre modulul anterior, COMH spre următorul), fiecare ca piesă proprie
function comItems(m, piece, ride) {
  for (const [v0, v1] of [COML, COMH]) {
    const cp = m.plan(COM_U - 3, COM_U + 3, v0, v1, 0.3);
    block(piece, `${piece}.com${m.n}`, cp, Z_BOARD + 0.4, Z_CONN, { tone: "mid" }, { steps: 2, bevel: 0.2, ride });
  }
}

// placa purtătoare a modulului 2, ridicabilă (găuri reale prin mască)
function heroCarrier(m) {
  const id = `slave.carrier`;
  const body = m.plan(2.5, ML - 2.5, 0.8, MW - 0.8, 0.3);
  const halo = `<path class="iso-halo pb-halo" d="${k.haloOf(body, Z_LOW, Z_TOP - Z_LOW, P)}"/>`;
  const c = moduleCells(m);
  const bb = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of k.boxCorners(m.plan(0, ML, 0, MW), Z_LOW, Z_TOP + 1)) {
    const s = at(p);
    bb[0] = Math.min(bb[0], s[0]);
    bb[1] = Math.min(bb[1], s[1]);
    bb[2] = Math.max(bb[2], s[0]);
    bb[3] = Math.max(bb[3], s[1]);
  }
  const mask = `<mask id="pb-holes" maskUnits="userSpaceOnUse" x="${f1(bb[0] - 4)}" y="${f1(bb[1] - 4)}" width="${f1(bb[2] - bb[0] + 8)}" height="${f1(bb[3] - bb[1] + 8)}"><rect x="${f1(bb[0] - 4)}" y="${f1(bb[1] - 4)}" width="${f1(bb[2] - bb[0] + 8)}" height="${f1(bb[3] - bb[1] + 8)}" fill="#fff"/><path d="${c.rims}" fill="#000"/></mask>`;
  const plates = PLATES.map(([v0, v1]) => slab(m.plan(3.2, ML - 3.2, v0, v1, 0.2), Z_CARRIER, Z_TOP, { tone: "hi" }, { steps: 2 })).join("");
  const svg =
    halo +
    `<defs>${mask}</defs><g mask="url(#pb-holes)">${slab(body, Z_LOW, Z_CARRIER, { tone: "mid" }, { steps: 2 })}${plates}</g>` +
    Ln(c.rims, { tone: "lo" }) +
    `<path class="pb-bond" d="${c.bonds}"/>` +
    fpcMarkup(m) +
    boardMarkup(m) +
    postsMarkup(m);
  // suportul superior: ramă (pe suportul inferior) + placa cu buzunare, deasupra capacelor celulelor
  const rim = [
    [2.5, ML - 2.5, 0.8, 2.1],
    [2.5, ML - 2.5, MW - 2.1, MW - 0.8],
    [2.5, 3.0, 2.1, MW - 2.1],
    [ML - 7.4, ML - 2.5, 2.1, MW - 2.1],
  ].map(([u0, u1, v0, v1]) => {
    const q = m.plan(u0, u1, v0, v1);
    return A.box([q.x, q.y, Z_LOW], [q.x + q.w, q.y + q.d, Z_CELL + 0.3], { name: `${id}.rim` });
  });
  const shapes = [...rim, A.box([body.x, body.y, Z_CELL + 0.3], [body.x + body.w, body.y + body.d, Z_TOP], { name: `${id}.plates` }), ...slaveShapes(m, id), ...shroudShapes(m, id)];
  shapes.forEach(record);
  return put("slave", m.p3(ML / 2, MW / 2, Z_TOP), svg, shapes, { name: id });
}

// celula scoasă din modulul 2: un cilindru real, decupat la fața suportului până iese
function demoCell(m) {
  const [x, y] = m.xy(cellU(...m.demo), cellV(m.demo[1]));
  const z0 = Z_CELL0;
  const z1 = Z_CELL;
  const zg = Z_LOW; // fața suportului inferior: celula iese de aici
  const body = k.cylinder(x, y, R_CELL, z0, z1 - z0, P, 40, 0.25);
  const sleeve = k.sideArc(x, y, R_CELL, z1 - 1.3, P, 28) + k.sideArc(x, y, R_CELL, z0 + 1.0, P, 28);
  const cap = cyl(x, y, 0.9, z1, z1 + 0.3, { tone: "hi" }, { steps: 16 });
  const vent = Ln(k.ring(x, y, 1.9, z1, P, 28), { tone: "faint" });
  // decupaj: tot ce e deasupra fetei suportului inferior + jumătatea din față a elipsei locașului
  const c = at([x, y, zg]);
  const a = R_CELL * ELL_A + 0.25;
  const b = R_CELL * ELL_B + 0.25;
  const clip = `M${f2(c[0] - a)} ${f2(c[1])}L${f2(c[0] - a)} ${f2(c[1] - 400)}L${f2(c[0] + a)} ${f2(c[1] - 400)}L${f2(c[0] + a)} ${f2(c[1])}A${f2(a)} ${f2(b)} 0 0 1 ${f2(c[0] - a)} ${f2(c[1])}Z`;
  const rimFront = `M${f2(c[0] - a + 0.25)} ${f2(c[1])}A${f2(a - 0.25)} ${f2(b - 0.25)} 0 0 0 ${f2(c[0] + a - 0.25)} ${f2(c[1])}`;
  const svg = `<clipPath id="pb-slot"><path data-hold d="${clip}"/></clipPath><g clip-path="url(#pb-slot)">${S(body, { tone: "hi", inner: Ln(sleeve, { tone: "faint" }) })}${vent}${cap}</g><path data-hold class="iso-line" data-tone="lo" d="${rimFront}"/>`;
  // la vedere e doar ce iese peste fața suportului: înregistrat ca o tijă care iese dintr-un locaș (A.slide)
  const shape = record(A.slide(G.frameOf([x, y, 0], [0, 0, 1], [1, 0, 0], [0, 1, 0]), zg, z1 + 0.3, R_CELL, { name: "cell.p50b" }));
  return put("cell", [x, y, (zg + z1) / 2], svg, [shape], { name: "cell.p50b", bias: 0.2 });
}

for (const m0 of MODS) {
  const m = { ...m0, ...mapper(m0.side, m0.row) };
  m0.m = m;
  if (m.n === HERO) {
    m.demo = [17, 5];
    moduleBody(m, { hero: true });
    heroCarrier(m);
    comItems(m, "slave");
    demoCell(m);
  } else {
    moduleBody(m);
    comItems(m, "modules");
  }
  for (const [[v, z], kind] of [
    [PORTS[0], "supply"],
    [PORTS[1], "return"],
  ])
    coolStub(m, v, z, kind);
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
  // cablurile modulului 2 rămân în conectorii plăcii BMS slave și se ridică odată cu ea;
  // capetele de la modulele 1 și 3 (carcase de conector) se desprind
  const hero = n === HERO || n + 1 === HERO;
  const free = n === HERO ? [false, true] : n + 1 === HERO ? [true, false] : [false, false];
  if (n === 9) {
    const yLane = yBot(9) + 8;
    cable("links", [p0, [p0[0], yLane, Z_CABLE], [p1[0], yLane, Z_CABLE], p1], { name: "links.daisy-rear", bend: 3 });
  } else cable("links", [p0, p1], { name: "links.daisy", free, ride: hero ? "slave" : undefined });
}

// ================================================================== BMS master (+ BQ79600), în cutia BDU, lângă peretele din spate
const BMS_PLAN = { x: 118, y: BDU_Y0 + 2, w: 58, d: 10, r: 1 };
const BMS_TOP = 12;
const BMS_CONN = [CH + COM_U, BMS_PLAN.y + BMS_PLAN.d / 2];
{
  const fins = [];
  for (let x = 121; x <= 153; x += 4) fins.push(k.planOutline({ x, y: BMS_PLAN.y + 2, w: 1.4, d: BMS_PLAN.d - 4, r: 0.6 }, BMS_TOP, P, 2));
  const screws = k.corners(BMS_PLAN, 1.6).map(([x, y]) => at([x, y, BMS_TOP]));
  const halo = `<path class="iso-halo pb-halo" d="${k.haloOf(BMS_PLAN, 1, BMS_TOP - 1, P)}"/>`;
  const label = { x: 157, y: BMS_PLAN.y + 1.6, w: 7, d: 6.8, r: 0.4 };
  const lines = [1.6, 3.2, 4.8].map((dy, i) => k.lineOnTop([label.x + 1.4, label.y + dy + 0.2], [label.x + 1.4 + [4.2, 3, 3.6][i], label.y + dy + 0.2], BMS_TOP + 0.3, P));
  block("bms", "bms.master", BMS_PLAN, 1, BMS_TOP, { tone: "hi" }, {
    steps: 3,
    bevel: 0.6,
    pre: halo,
    extra: Ln(fins.join(""), { tone: "faint" }) + Dots(screws, { size: 0.4, tone: "mid" }) + slab(label, BMS_TOP, BMS_TOP + 0.3, { tone: "mid" }, { steps: 2 }) + lines.map((d) => Ln(d, { tone: "lo", free: true })).join(""),
  });
  block("bms", "bms.conn-daisy", { x: BMS_CONN[0] - 2.5, y: BMS_CONN[1] - 2.5, w: 5, d: 5, r: 0.5 }, BMS_TOP, BMS_TOP + 2, { tone: "mid" }, { steps: 2, bevel: 0.2, meta: { owner: "bms.master" } });
  block("bms", "bms.conn-lv", { x: 125, y: BMS_CONN[1] - 2.5, w: 7, d: 5, r: 0.5 }, BMS_TOP, BMS_TOP + 2, { tone: "mid" }, { steps: 2, bevel: 0.2 });
  // cablul lanțului spre modulul 1: pleacă odată cu BMS master; capătul de la modulul 1 se desprinde
  const m1 = modByN(1);
  const start = comFace(m1, "L");
  cable("bms", [start, [start[0], BMS_CONN[1], Z_CABLE], [BMS_CONN[0], BMS_CONN[1], BMS_TOP + 2]], { name: "bms.daisy", bend: 3, free: [true, false] });
}

// ================================================================== BDU (rândul 0, dreapta)
// cutia (fund + pereți) rămâne în cuvă; tot ce e pe placa de bază iese în sus (LIFT.bdu)
const BDU = { x: CH + 2, y: BDU_Y0, w: X_IN - 2 - (CH + 2), d: BDU_Y1 - BDU_Y0, r: 1.2 };
const BDU_H = 21.5;
const BASE_Z = [1, 1.6]; // placa de bază izolantă a componentelor
const ZB = BASE_Z[1];
const L1 = [19.5, 20.3];
const AXIS_Y = 251;
const CONT_Y = 268;
const IN_Y = modByN(19).xy(POST_U, POST_POS)[1]; // borna + vine de la modulul 19
const NEG_X = modByN(1).xy(POST_U, POST_NEG)[0]; // borna − vine de la modulul 1
const AXIS_Z = 6;
{
  const piece = "bdu";
  const keep = { ride: "tray" };
  // cutia BDU: fund + patru pereți (rămân)
  const wallT = 1;
  block(piece, "bdu.floor", { x: BDU.x + wallT, y: BDU_Y0 + wallT, w: BDU.w - 2 * wallT, d: BDU.d - 2 * wallT, r: 0.4 }, 0, 1, { tone: "lo" }, { steps: 2, ...keep });
  const walls = [
    ["bdu.wall-rear", { x: BDU.x, y: BDU_Y0, w: BDU.w, d: wallT, r: 0.2 }],
    ["bdu.wall-left", { x: BDU.x, y: BDU_Y0 + wallT, w: wallT, d: BDU.d - 2 * wallT, r: 0.2 }],
    ["bdu.wall-right", { x: BDU.x + BDU.w - wallT, y: BDU_Y0 + wallT, w: wallT, d: BDU.d - 2 * wallT, r: 0.2 }],
    ["bdu.wall-front", { x: BDU.x, y: BDU_Y1 - wallT, w: BDU.w, d: wallT, r: 0.2 }],
  ];
  for (const [nm, plan] of walls) {
    block(piece, nm, plan, 0, BDU_H, { tone: "mid" }, { steps: 2, bevel: 0.25, ...keep });
  }
  // borna − pe peretele din spate (rămâne, cu bara de la modulul 1)
  block(piece, "bdu.in-neg", { x: NEG_X - 3.5, y: BDU_Y0 - 3.5, w: 7, d: 3.5, r: 0.4 }, 15.5, Z_POST, { tone: "hi" }, { steps: 2, bevel: 0.2, ...keep });

  // placa de bază: tot ce urmează stă pe ea și iese în sus cu ea
  const BASE = { x: BDU.x + 2.5, y: AXIS_Y - 8, w: BDU.w - 5, d: BDU_Y1 - 1.5 - (AXIS_Y - 8), r: 0.8 };
  const halo = `<path class="iso-halo pb-halo" d="${k.haloOf(BASE, BASE_Z[0], 18, P)}"/>`;
  const baseScrews = k.corners(BASE, 1.4).map(([x, y]) => at([x, y, ZB]));
  block(piece, "bdu.base", BASE, BASE_Z[0], ZB, { tone: "lo" }, { steps: 2, pre: halo, extra: Dots(baseScrews, { size: 0.4, tone: "mid" }), meta: { owner: "bdu.base" } });

  // borna + pe peretele stâng (o piesă cu bara de intrare)
  block(piece, "bdu.in-pos", { x: BDU.x - 3.5, y: IN_Y - 2, w: 3.5, d: 4, r: 0.4 }, 12, Z_POST, { tone: "hi" }, { steps: 2, bevel: 0.2 });

  // MSD (deconectare de service) cu mâner
  const MSD = { x: BDU.x + 4, y: 243.5, w: 20, d: 14, r: 1 };
  block(piece, "bdu.msd", MSD, ZB, 12, { tone: "mid" }, { steps: 3, bevel: 0.4, extra: Ln(k.planOutline(k.insetPlan(MSD, 1.5), 12, P, 2), { tone: "faint" }) });
  block(piece, "bdu.msd-plug", k.insetPlan(MSD, 2.5), 12, 15.5, { tone: "hi" }, { steps: 3, bevel: 0.3 });
  block(piece, "bdu.msd-grip", { x: MSD.x + 6, y: MSD.y + 4, w: 8, d: 3, r: 1.2 }, 15.5, 18.5, { tone: "hi" }, { steps: 3, bevel: 0.3 });
  const MSD_STUD = [MSD.x + 10, MSD.y + 12.5];
  post(piece, "bdu.msd-stud", ...MSD_STUD, 0.9, 12, L1[0], { tone: "hi" }, { steps: 12 });
  const X0 = MSD.x + MSD.w; // ieșirea MSD pe axa liniei +

  // linia + : MSD → pirosiguranță → siguranță (axa la y = AXIS_Y, z = 6)
  const AX = (x) => G.frameOf([x, AXIS_Y, AXIS_Z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  block(piece, "bdu.blade", { x: X0, y: AXIS_Y - 1.4, w: 2, d: 2.8, r: 0.2 }, AXIS_Z - 0.6, AXIS_Z + 0.6, { tone: "hi" }, { steps: 2 });
  const PY = X0 + 2; // Autoliv PSS-5: corp cilindric + conector de aprindere
  {
    const F = AX(PY);
    const prof = [
      [0, 3.0],
      [1.2, 3.0],
      [1.2, 3.8],
      [14.8, 3.8],
      [14.8, 3.0],
      [16, 3.0],
    ];
    put(piece, [PY + 8, AXIS_Y, AXIS_Z], S(G.solidOf(prof, F, P, { steps: 36 }), { tone: "hi", inner: Ln([4, 12].map((s) => G.arcOf(F, s, 3.8, P)).join(""), { tone: "faint" }) }), [record(A.solid(F, prof, { name: "bdu.pyro" }))], { name: "bdu.pyro" });
    for (const dx of [3.5, 10.5]) block(piece, "bdu.pyro-saddle", { x: PY + dx, y: AXIS_Y - 3, w: 2, d: 6, r: 0.3 }, ZB, AXIS_Z - 3.8 + 0.05, { tone: "lo" }, { steps: 2 });
    block(piece, "bdu.pyro-igniter", { x: PY + 5, y: AXIS_Y - 1.6, w: 4, d: 3.2, r: 0.6 }, AXIS_Z + 3.8 - 0.05, AXIS_Z + 6.4, { tone: "mid" }, { steps: 2, bevel: 0.2 });
  }
  block(piece, "bdu.blade", { x: PY + 16, y: AXIS_Y - 1.4, w: 6, d: 2.8, r: 0.2 }, AXIS_Z - 0.6, AXIS_Z + 0.6, { tone: "hi" }, { steps: 2 });
  const FU = PY + 22; // Mersen MEV100J500-4: corp ceramic + capace
  {
    const F = AX(FU);
    const prof = [
      [0, 3.4],
      [2, 3.4],
      [2, 4.4],
      [24, 4.4],
      [24, 3.4],
      [26, 3.4],
    ];
    const ribs = Ln([2.4, 23.6].map((s) => G.arcOf(F, s, 4.4, P)).join(""), { tone: "faint" });
    put(piece, [FU + 13, AXIS_Y, AXIS_Z], S(G.solidOf(prof, F, P, { steps: 40 }), { tone: "hi", inner: ribs }), [record(A.solid(F, prof, { name: "bdu.fuse" }))], { name: "bdu.fuse" });
    for (const dx of [4, 20]) block(piece, "bdu.fuse-saddle", { x: FU + dx, y: AXIS_Y - 2.4, w: 2, d: 4.8, r: 0.3 }, ZB, AXIS_Z - 4.4 + 0.05, { tone: "lo" }, { steps: 2 });
  }
  const RISER = FU + 36; // capătul barei de după siguranță
  block(piece, "bdu.blade", { x: FU + 26, y: AXIS_Y - 1.4, w: 10, d: 2.8, r: 0.2 }, AXIS_Z - 0.6, AXIS_Z + 0.6, { tone: "hi" }, { steps: 2 });
  block(piece, "bdu.riser", { x: RISER, y: AXIS_Y - 1.4, w: 2, d: 2.8, r: 0.2 }, AXIS_Z - 0.6, L1[0], { tone: "hi" }, { steps: 2 });

  // contactoare principale (clasa Gigavac HX460)
  const CP = RISER + 12; // contactorul +
  const CN = CP + 44; // contactorul −
  for (const [cx, nm] of [
    [CP, "bdu.contactor-pos"],
    [CN, "bdu.contactor-neg"],
  ]) {
    const cy = CONT_Y;
    const flange = { x: cx - 11, y: cy - 3.5, w: 22, d: 7, r: 1.5 };
    const id = R.nameFor(nm);
    const svg =
      slab(flange, ZB, ZB + 1.4, { tone: "lo" }, { steps: 4, bevel: 0.3 }) +
      Dots([at([cx - 9.5, cy, ZB + 1.4]), at([cx + 9.5, cy, ZB + 1.4])], { size: 0.45, tone: "mid" }) +
      cyl(cx, cy, 8, ZB + 1.4, 15, { tone: "hi" }, { steps: 56, bevel: 0.4, inner: Ln(k.sideArc(cx, cy, 8, 6, P, 40) + k.sideArc(cx, cy, 8, 13, P, 40), { tone: "faint" }) }) +
      cyl(cx, cy, 6.6, 15, 17, { tone: "mid" }, { steps: 48, bevel: 0.3 });
    const shapes = [recSlab(id, flange, ZB, ZB + 1.4), recCyl(id, cx, cy, 8, ZB + 1.4, 15), recCyl(id, cx, cy, 6.6, 15, 17)];
    put(piece, [cx, cy, 9], svg, shapes, { name: id });
    // bobina: conector lateral
    block(piece, `${nm}-coil`, { x: cx + 8 - 0.05, y: cy - 2, w: 3.2, d: 4, r: 0.4 }, 9, 13, { tone: "mid" }, { steps: 2, bevel: 0.2 });
    for (const dx of [-4, 4]) {
      const sid = R.nameFor(`${nm}-stud`);
      put(piece, [cx + dx, cy, 18.25], cyl(cx + dx, cy, 1.3, 17, L1[0], { tone: "hi" }, { steps: 16 }), [recCyl(sid, cx + dx, cy, 1.3, 17, L1[0])], { name: sid });
    }
  }
  // releu și rezistor de preîncărcare (50 Ω), în serie, în paralel cu contactorul +
  const RELAY = { x: CP - 8, y: 243.5, w: 14, d: 9, r: 1 };
  const RLY = [CP - 4, CP + 4];
  block(piece, "bdu.relay", RELAY, ZB, 16, { tone: "mid" }, { steps: 3, bevel: 0.3, inner: Ln(k.sideSeam(RELAY, 13, P, 3), { tone: "faint" }) });
  for (const x of RLY) post(piece, "bdu.relay-stud", x, 248, 0.9, 16, L1[0], { tone: "hi" }, { steps: 12 });
  const RES = { x: CP + 8, y: 244, w: 20, d: 8, r: 0.6 };
  const RP = [RES.x + 3, RES.x + RES.w - 3];
  {
    const fins = [];
    for (let x = RES.x + 6; x <= RES.x + 14; x += 2) fins.push(k.planOutline({ x, y: RES.y + 1.1, w: 0.9, d: 5.8, r: 0.4 }, 6, P, 2));
    block(piece, "bdu.resistor", RES, ZB, 6, { tone: "hi" }, { steps: 2, bevel: 0.3, extra: Ln(fins.join(""), { tone: "faint" }) });
  }
  for (const x of RP) post(piece, "bdu.res-post", x, 248, 0.8, 6, L1[0], { tone: "hi" }, { steps: 12 });
  // șunt Isabellenhütte IVT-S pe linia −
  const SH = { x: NEG_X - 7.5, y: 244, w: 9.5, d: 13, r: 1 };
  block(piece, "bdu.shunt", SH, ZB, L1[0], { tone: "mid" }, { steps: 3, bevel: 0.4, inner: Ln(k.sideSeam(SH, 14, P, 3), { tone: "faint" }) });
  block(piece, "bdu.shunt-conn", { x: SH.x - 3.5 + 0.05, y: 248, w: 3.5, d: 6, r: 0.4 }, 9, 15, { tone: "mid" }, { steps: 2, bevel: 0.2 });

  // bare la nivelul L1
  const bar = (nm, x0, y0, x1, y1, w = 2.8) => block(piece, nm, planOf([Math.min(x0, x1) - (x0 === x1 ? w / 2 : 0), Math.min(y0, y1) - (y0 === y1 ? w / 2 : 0)], [Math.max(x0, x1) + (x0 === x1 ? w / 2 : 0), Math.max(y0, y1) + (y0 === y1 ? w / 2 : 0)], 0.3), L1[0], L1[1], { tone: "hi" }, { steps: 2, bevel: 0.15, meta: { owner: "bdu.bus" } });
  bar("bdu.bar-in", BDU.x + 1, IN_Y, MSD_STUD[0] + 1.4, IN_Y);
  bar("bdu.bar-msd", MSD_STUD[0], MSD_STUD[1] - 1.4, MSD_STUD[0], IN_Y + 1.4);
  bar("bdu.bar-riser", RISER + 1, AXIS_Y - 1.4, RISER + 1, CONT_Y + 1.4);
  bar("bdu.bar-fuse", RISER - 0.4, CONT_Y, CP - 4 + 1.4, CONT_Y);
  bar("bdu.bar-pre", RLY[0], 248 - 1.4, RLY[0], CONT_Y + 1.4);
  bar("bdu.bar-rel-res", RLY[1] - 1.4, 248, RP[0] + 1.4, 248);
  bar("bdu.bar-res-up", RP[1], 248 - 1.4, RP[1], CONT_Y + 1.4);
  bar("bdu.bar-res-cont", RLY[1] - 1.4, CONT_Y, RP[1] + 1.4, CONT_Y);
  bar("bdu.bar-out-pos", RLY[1], CONT_Y - 1.4, RLY[1], BDU_Y1 - 1);
  bar("bdu.bar-neg-in", NEG_X, BDU_Y0 + 1, NEG_X, SH.y + SH.d / 2 + 1.4);
  bar("bdu.bar-shunt-out", NEG_X, SH.y + SH.d / 2, NEG_X, CONT_Y + 1.4);
  bar("bdu.bar-neg-cont", CN + 4 - 1.4, CONT_Y, NEG_X + 1.4, CONT_Y);
  bar("bdu.bar-out-neg", CN - 4, CONT_Y - 1.4, CN - 4, BDU_Y1 - 1);
  for (const [x, y] of [
    [CP - 4, CONT_Y],
    [CP + 4, CONT_Y],
    [CN - 4, CONT_Y],
    [CN + 4, CONT_Y],
    [RLY[0], 248],
    [RLY[1], 248],
    [RP[0], 248],
    [RP[1], 248],
    MSD_STUD,
  ])
    post(piece, "bdu.nut", x, y, 1.1, L1[1], L1[1] + 0.9, { tone: "hi" }, { steps: 6, bevel: 0.15 });
}
// legăturile HV spre BDU
{
  const m19 = modByN(19);
  const p = postXY(m19, POST_POS);
  // bara + trece peste canal: pleacă în sus cu BDU, înaintea distribuitorului de ulei
  hvLink("links", "links.hv-bdu-pos", p, [BDU.x - 1.75, p[1]], { ride: "bdu", standoffs: [-120, -40].map((x) => [x, p[1]]) });
  const m1 = modByN(1);
  const q = postXY(m1, POST_NEG);
  hvLink("links", "links.hv-bdu-neg", q, [q[0], BDU_Y0 - 1.75]);
}

// ================================================================== LID (secționat peste traversa dintre rândurile 5 și 6)
const LID_BOLTS = [];
{
  const top = 32;
  const T = 1.2; // tablă de aluminiu ambutisată
  const zt = top - T;
  const flangeR = { x: X_IN - T, y: Y_REAR, w: X_OUT - X_IN + T, d: Y_CUT - Y_REAR, r: 0.6 };
  const flangeL = { x: -X_OUT, y: Y_REAR, w: X_OUT - X_IN + T, d: Y_CUT - Y_REAR, r: 0.6 };
  const flangeB = { x: -X_IN + T, y: Y_REAR, w: 2 * (X_IN - T), d: GM.wall + T, r: 0.2 };
  const wallL = { x: -X_IN, y: Y_REAR_IN, w: T, d: Y_CUT - Y_REAR_IN, r: 0.2 };
  const wallR = { x: X_IN - T, y: Y_REAR_IN, w: T, d: Y_CUT - Y_REAR_IN, r: 0.2 };
  const wallB = { x: -X_IN + T, y: Y_REAR_IN, w: 2 * (X_IN - T), d: T, r: 0.2 };
  const sheet = { x: -X_IN, y: Y_REAR_IN, w: 2 * X_IN, d: Y_CUT - Y_REAR_IN, r: 0.4 };
  // nervuri de rigidizare: de la un perete la celălalt, de-a curmezișul tablei
  const beads = [];
  for (let y = Y_REAR_IN + 22; y <= Y_CUT - 14; y += 26) beads.push(k.lineOnTop([-X_IN, y], [X_IN, y], top, P), k.lineOnTop([-X_IN, y + 2.2], [X_IN, y + 2.2], top, P));
  // șuruburi pe flanșă (cap hexagonal + șaibă)
  for (const y of SILL_SCREWS) if (y < Y_CUT - 3) for (const x of [-X_IN - GM.sill / 2, X_IN + GM.sill / 2]) LID_BOLTS.push([x, y]);
  for (let x = -180; x <= 180; x += 40) LID_BOLTS.push([x, Y_REAR + 2.6]);
  const heads = LID_BOLTS.map(([x, y]) => cyl(x, y, 1.5, 25, 25.25, { tone: "lo" }, { steps: 14 }) + cyl(x, y, 1.05, 25.25, 25.9, { tone: "hi" }, { steps: 6, bevel: 0.15 })).join("");
  // plăcuța de identificare + plăcuța de avertizare HV
  const label = { x: 40, y: -230, w: 26, d: 60, r: 1 };
  // rânduri de text mărunt, paralele cu inscripția (care se citește spre −y)
  const labelLines = [10.5, 15, 19.5].map((dx, i) => k.lineOnTop([label.x + dx, label.y + 52], [label.x + dx, label.y + 52 - [30, 22, 26][i]], top + 0.5, P));
  const warn = { x: -90, y: -140, w: 30, d: 30, r: 1.5 };
  const tri = [
    [-75, -136],
    [-64.6, -118],
    [-85.4, -118],
  ];
  const bolt = [
    [-74.2, -131.5],
    [-77.6, -125.2],
    [-75.2, -125.2],
    [-76.4, -120.8],
    [-72.6, -127.4],
    [-75, -127.4],
  ];
  const warnArt = k.onTop(tri, top + 0.5, P, true) + k.onTop(bolt, top + 0.5, P, true);
  // supapa de egalizare a presiunii pe capac
  const vent = { x: 120, y: -200 };
  const FV = G.frameOf([vent.x, vent.y, top], [0, 0, 1], [1, 0, 0], [0, 1, 0]);
  const ventSvg =
    S(G.disc(0, 1.4, 6, FV, P, { bevel: 0.3 }), { tone: "mid" }) +
    Dots(G.dotsOf(FV, 1.4, 4.9, 6, P, { all: true }), { size: 0.4, tone: "lo" }) +
    S(G.disc(1.4, 2.8, 3.6, FV, P, { bevel: 0.3 }), { tone: "hi" }) +
    Ln(G.circleOf(FV, 2.8, 2.2, P, 24), { tone: "lo" }) +
    Dots(G.dotsOf(FV, 2.8, 1.3, 6, P, { all: true }), { size: 0.35, tone: "lo" });
  const lidPlan = { x: -X_OUT, y: Y_REAR, w: 2 * X_OUT, d: Y_CUT - Y_REAR, r: 0.6 };
  const halo = `<path class="iso-halo pb-halo" d="${k.haloOf(lidPlan, 24, 8, P)}"/>`;
  const svg =
    halo +
    slab(flangeL, 24, 25, { tone: "mid" }, { steps: 3, bevel: 0.3 }) +
    slab(flangeB, 24, 25, { tone: "mid" }, { steps: 2, bevel: 0.2 }) +
    slab(wallL, 25, zt, { tone: "lo" }, { steps: 2 }) +
    slab(wallB, 25, zt, { tone: "lo" }, { steps: 2 }) +
    slab(flangeR, 24, 25, { tone: "mid" }, { steps: 3, bevel: 0.3 }) +
    slab(wallR, 25, zt, { tone: "mid" }, { steps: 2 }) +
    heads +
    slab(sheet, zt, top, { tone: "mid" }, { steps: 4 }) +
    Ln(beads.join(""), { tone: "lo" }) +
    slab(label, top, top + 0.5, { tone: "hi" }, { steps: 2, bevel: 0.2 }) +
    Ln(k.planOutline(k.insetPlan(label, 1.5), top + 0.5, P, 2), { tone: "faint" }) +
    labelLines.map((d) => Ln(d, { tone: "lo", free: true })).join("") +
    k.faceTextSvg(k.topMatrix([label.x + 5.2, label.y + 52], top + 0.5, P, "y"), `${PACK.s}s${PACK.p}p · ${ro(PACK.kwh, 0)} kWh`, { size: 3.2, tone: "mid", anchor: "start" }) +
    slab(warn, top, top + 0.5, { tone: "hi" }, { steps: 2, bevel: 0.2 }) +
    Ln(warnArt, { tone: "lo" }) +
    ventSvg;
  const shapes = [
    A.box([flangeL.x, flangeL.y, 24], [flangeL.x + flangeL.w, flangeL.y + flangeL.d, 25], { name: "lid.flange", owner: "lid" }),
    A.box([flangeR.x, flangeR.y, 24], [flangeR.x + flangeR.w, flangeR.y + flangeR.d, 25], { name: "lid.flange", owner: "lid" }),
    A.box([flangeB.x, flangeB.y, 24], [flangeB.x + flangeB.w, flangeB.y + flangeB.d, 25], { name: "lid.flange", owner: "lid" }),
    A.box([wallL.x, wallL.y, 25], [wallL.x + T, wallL.y + wallL.d, zt], { name: "lid.wall", owner: "lid" }),
    A.box([wallR.x, wallR.y, 25], [wallR.x + T, wallR.y + wallR.d, zt], { name: "lid.wall", owner: "lid" }),
    A.box([wallB.x, wallB.y, 25], [wallB.x + wallB.w, wallB.y + T, zt], { name: "lid.wall", owner: "lid" }),
    A.box([sheet.x, sheet.y, zt], [sheet.x + sheet.w, sheet.y + sheet.d, top], { name: "lid.top", owner: "lid" }),
    A.box([label.x, label.y, top], [label.x + label.w, label.y + label.d, top + 0.5], { name: "lid.label", owner: "lid" }),
    A.box([warn.x, warn.y, top], [warn.x + warn.w, warn.y + warn.d, top + 0.5], { name: "lid.warn", owner: "lid" }),
    A.disc(FV, 0, 2.8, 6, { name: "lid.vent", owner: "lid" }),
  ];
  shapes.forEach(record);
  put("lid", [0, (Y_REAR + Y_CUT) / 2, top], svg, shapes, { name: "lid" });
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
const MOD_KG = M.moduleMassKg();
const SAY = {
  lid: `capac secționat · ${LID_BOLTS.length} șuruburi vizibile · supapă de presiune`,
  bdu: `BDU · 2 contactoare ≥ ${M.BDU.contactorV} V/${M.BDU.contactorA} A · PSS-5 ≈ ${M.BDU.pyroMs} ms`,
  bms: `BMS master + ${M.BMS.bridge.replace("TI ", "")} · lanț prin ${M.BMS.slaves} plăci`,
  modules: `${M.MODULES} × ${MOD.s}s${MOD.p}p · ${ro(MOD.vNom)} V · ${ro(MOD.kwh, 2)} kWh · ${ro(MOD.cellsKg)} kg celule`,
  slave: `modulul 2 · ${MOD.s} × (${ro(CELL.vMin, 1)}–${ro(CELL.vMax, 1)} V) = ${ro(MOD.vMin)}–${ro(MOD.vMax)} V`,
  cell: `P50B · ${ro(CELL.vNom, 1)} V · ${ro(CELL.ah, 1)} Ah · ${ro(CELL.wh, 0)} Wh · ${CELL.mass} g`,
  links: `${M.MODULES - 1} + 2 bare HV · ${M.MODULES} × ${ro(MOD.vNom)} V = ${ro(PACK.vNom)} V`,
  cooling: `ulei: tur jos, retur sus · ${M.MODULES * M.COOLING.stubsPerModule} racorduri`,
  tray: `cuvă · ${ro(SIZE.L)} × ${ro(SIZE.W)} × ${ro(SIZE.H)} mm`,
};
const IDLE = {
  rest: `${PACK.s}s${PACK.p}p · ${ro(PACK.vNom)} V · ${ro(PACK.kwh, 1)} kWh`,
  apart: `${ro(PACK.cells)} celule în ${M.MODULES} module`,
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

const LABEL_TEXT = `Pachet de baterie de tracțiune ${PACK.s}s${PACK.p}p, văzut de sus, în izometrie, cu capacul secționat peste rândurile din față: o cuvă din aluminiu cu longeroane extrudate și traverse, ${M.MODULES} module ${MOD.s}s${MOD.p}p în două coloane, alături de unitatea de deconectare (BDU) cu contactoare, siguranță, pirosiguranță, șunt, preîncărcare și BMS master; între coloane trec colectoarele de ulei dielectric, tur jos și retur sus, cu câte două racorduri pe modul; peste module, bare HV și cablul lanțului daisy al BMS.`;
const svg = k.figureSvg({ width: W, height: H, label: LABEL_TEXT, body: [...back, `<g class="pb-items">${groups.join("")}</g>`], className: "pb-svg" });

const PARTS = ORDER.map((id, index) => `<button type="button" class="pb-part" data-part="${id}"><span class="pb-num">${String(index + 1).padStart(2, "0")}</span>${PIECES[id].name}</button>`).join("");
const corners = `<div class="iso-plate-corners" aria-hidden="true"><span class="iso-plate-corner" data-corner="fig">Fig. 6</span><span class="iso-plate-corner" data-corner="title">Pachet ${PACK.s}s${PACK.p}p · BDU</span><span class="iso-plate-corner" data-corner="hint"><span class="pb-hint">Treceți cu mouse-ul peste pachet ca să-l desfaceți</span></span><span class="iso-plate-corner" data-corner="readout" data-readout>${IDLE.rest}</span></div>`;
const stage = `<div class="pb-stage" tabindex="0" role="slider" aria-label="Pachetul de baterie ${PACK.s}s${PACK.p}p. Treceți cu mouse-ul sau apăsați Spațiu ca să-l desfaceți; săgețile aleg subansamblurile, Escape îl închide." aria-valuemin="0" aria-valuemax="${ORDER.length}" aria-valuenow="0" aria-valuetext="Închis">${svg}<span class="pb-live" aria-live="polite" data-live></span></div>`;
const tau = M.tauMs();
const caption =
  `Pachetul de tracțiune ${PACK.s}s${PACK.p}p: ${M.MODULES} module ${MOD.s}s${MOD.p}p legate în serie, ${ro(PACK.cells)} de celule Molicel INR-21700-P50B, ${ro(PACK.vNom)} V nominal (${ro(PACK.vMin)}–${ro(PACK.vMax)} V), ${ro(PACK.ah)} Ah, ${ro(PACK.kwh, 1)} kWh; celulele cântăresc ${ro(PACK.cellsKg)} kg, pachetul cu carcasă ${PACK.massRange[0]}–${PACK.massRange[1]} kg. ` +
  `Un modul are ${ro(MOD.vNom)} V (maxim ${ro(MOD.vMax)} V, sub pragul de 60 V c.c. al clasei A din ISO 6469-3, deci se manipulează fără risc), ${ro(MOD.ah)} Ah, ${ro(MOD.kwh, 2)} kWh, ${ro(MOD.cellsKg)} kg de celule și ≈ ${ro(MOD_KG, 1)} kg cu structura; grupele de câte ${MOD.p} celule alternează sensul, așa că ${MOD.busbars} bare (${MOD.busbarsTop} sus, ${MOD.busbars - MOD.busbarsTop} jos) le leagă în serie, iar fiecare celulă are propria legătură prin fir, care o izolează dacă se scurtcircuitează. ` +
  `O placă BQ79616-Q1 pe fiecare modul măsoară cele ${MOD.s} grupe (barele de jos prin pini care urcă printre barele de sus) și ${MOD.thermistors} termistori și trimite datele, izolat, din placă în placă până la BMS master (punte BQ79600). ` +
  `În BDU, linia + trece prin MSD, pirosiguranța Autoliv PSS-5 (deschide în ≈ ${M.BDU.pyroMs} ms), siguranța Mersen MEV100J500-4 (${ro(M.BDU.fuseV)} V c.c., ${M.BDU.fuseA} A, ${M.BDU.fuseKA} kA) și contactorul +; linia − trece prin șuntul IVT-S (${ro(M.BDU.shuntA)} A) și contactorul −. ` +
  `La pornire se închide întâi contactorul −, apoi releul de preîncărcare, în serie cu rezistorul de ${M.BDU.prechargeOhm} Ω; pe condensatorul de ${ro(M.BDU.dcLinkUF)} µF constanta de timp este ${tau} ms, iar după 3τ = ${3 * tau} ms se închide contactorul + și releul de preîncărcare se deschide. ` +
  `Uleiul dielectric (ca la Mercedes-AMG) vine prin colectorul de tur, de jos, intră în fiecare modul prin niplul de jos și iese prin cel de sus în colectorul de retur. Capacul e desenat secționat peste rândurile 0–5. Cotele cuvei, ale modulului și ale BDU nu sunt publicate: sunt alese plauzibil (${ro(SIZE.L)} × ${ro(SIZE.W)} × ${ro(SIZE.H)} mm, între pragurile caroseriei).`;
const KEYS = [
  { mark: "lit", label: "Subansamblul ales" },
  { mark: "raised", label: `${M.MODULES} module × ${MOD.cells} celule = ${ro(PACK.cells)} celule` },
  { mark: "flat", label: `${M.MODULES - 1} + 2 bare HV, lanț daisy cu ${M.MODULES} plăci BMS` },
];
const keysHtml = `<span class="iso-keys">${KEYS.map((key) => `<span class="iso-key"><svg class="iso-swatch" data-mark="${key.mark}" viewBox="0 0 16 10" aria-hidden="true">${key.mark === "flat" ? `<path d="M2 6.5 8 3.5 14 6.5 8 9.5Z"/>` : `<path d="M2 4.5 8 1.5 14 4.5 14 6 8 9 2 6Z"/><path class="iso-swatch-crease" d="M2 4.5 8 7.5 14 4.5"/>`}</svg>${key.label}</span>`).join("")}</span>`;
const body = `<figure class="iso-figure pb"><div class="iso-plate">${corners}${stage}</div><figcaption class="iso-legend"><span class="pb-parts">${PARTS}</span>${keysHtml}<span class="iso-caption">${caption}</span></figcaption></figure>`;

const CSS = readFileSync(join(HERE, "pachet.css"), "utf8");
const LIVE = readFileSync(join(HERE, "live.js"), "utf8").replace("__DATA__", JSON.stringify(DATA));
const page = k.pageHtml({ title: `Pachet de baterie ${PACK.s}s${PACK.p}p`, theme: THEME, body: `<style>${CSS}</style>${body}`, script: kitScript() + LIVE, width: 1040 }).replace('<html lang="en">', '<html lang="ro">');
const name = THEME === "light" ? "pachet-baterie-light.html" : "pachet-baterie.html";
writeFileSync(join(HERE, name), page);
console.log("wrote", name, `${(page.length / 1024).toFixed(0)} KB`, `${items.length} items`, `${((Date.now() - T0) / 1000).toFixed(1)} s`);

// Longeronul e înregistrat ca o singură cutie înaltă (9 × 24); modelul lui de „tijă” din verificarea
// de aglomerare are raza jumătății de înălțime și acoperă pe ecran și partea ascunsă de module,
// deci atinge carcasele cablurilor daisy din coloana −x, deși pe desen sunt la ~20 px de prag.
A.auditOrExit(R, P, { crowd: [["links.daisy*", "stand.sill"]] });
