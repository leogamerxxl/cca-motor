// Fig. — Grupul de propulsie pe un șasiu „skateboard”: baterie + BDU, DC-DC 800 V, unitatea față (1 × YM720),
// unitatea spate (2 × YM720), încărcător 22 kW, DC-DC auxiliar 12 V, cabluri HV.
// node build.mjs [--light] [--audit] [--fast]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../kit/iso-kit.mjs";
import * as G from "../kit/lathe.mjs";
import { tubePieces, tubeSvg, crossingsOf } from "../kit/tube.mjs";
import * as A from "../kit/audit.mjs";
import { kitScript } from "../scripts/inline-kit.mjs";
import * as M from "./model.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const THEME = process.argv.includes("--light") ? "light" : "dark";
const T0 = Date.now();
const DEG = Math.PI / 180;
const ro = M.ro;
const GM = M.GEOM;
const ZW = GM.turntable + GM.tyreF.r; // înălțimea axelor roților (38,9)

// ------------------------------------------------------------------ explode (1 unitate = 10 mm)
const PIECES = {
  roti: { name: "Roțile (4)", move: [0, 0, 0] },
  rotiD: { name: "", move: [0, 56, 6] },
  rotiS: { name: "", move: [0, -56, 6] },
  fata: { name: "Unitatea față: YM720 + 1:4 + invertor + DCU", move: [72, 0, 24] },
  spate: { name: "Unitatea spate: 2 × YM720 + 2 × 1:4 + invertor dublu", move: [-72, 0, 8] },
  dcdc: { name: "Convertorul DC-DC 4 faze → 800 V", move: [0, 0, 92] },
  bduCapac: { name: "", move: [0, 0, 46] },
  bdu: { name: "BDU: contactoare, preîncărcare, pirosiguranță, siguranță, șunt", move: [0, 0, 0] },
  incarcator: { name: "Încărcătorul de 22 kW + priza AC", move: [0, 40, 78] },
  aux: { name: "DC-DC auxiliar + bateria de 12 V", move: [0, 0, 70] },
  baterie: { name: "Pachetul 190s31p (106 kWh)", move: [0, 0, 0] },
  cabluri: { name: "Cablurile HV", move: [0, 0, 0] },
  sasiu: { name: "Șasiul, brațele, planetarele", move: [0, 0, 0] },
  stand: { name: "", move: [0, 0, 0] },
};
const STAGGER = ["rotiD", "rotiS", "dcdc", "aux", "incarcator", "bduCapac", "fata", "spate", "bdu", "baterie", "cabluri", "sasiu", "roti", "stand"];
const SPRING = { stagger: 0.04, stiffness: 64, damping: 14.2, substeps: 4 };
const ORDER = ["roti", "fata", "spate", "dcdc", "bdu", "baterie", "incarcator", "aux", "cabluri", "sasiu"];

// ------------------------------------------------------------------ camera
const W = 1100;
const H = 640;
const AZ = 58;
const EL = 32;
const PLATE = { x: -262, y: -160, w: 524, d: 320, r: 12 };
const box3 = (x0, y0, z0, x1, y1, z1) => k.boxCorners({ x: x0, y: y0, w: x1 - x0, d: y1 - y0 }, z0, z1);
const P = k.fitProjection(
  [...k.boxCorners(PLATE, -24, 0), ...box3(118, 0, 100, 150, 44, 132), ...box3(-190, -155, 0, -116, -95, 84), ...box3(116, -155, 0, 190, -95, 84), ...box3(-110, 30, 90, -66, 74, 100)],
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
const planOf = (x0, y0, x1, y1, r = 0.6) => ({ x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), d: Math.abs(y1 - y0), r });
const YF = (o) => G.frameOf(o, [0, 1, 0], [1, 0, 0], [0, 0, 1]); // axă pe y: unghiul 0 spre +x, 90° spre +z
const XF = (o) => G.frameOf(o, [1, 0, 0], [0, 1, 0], [0, 0, 1]);
const ZF = (o) => G.frameOf(o, [0, 0, 1], [1, 0, 0], [0, 1, 0]);
const voidOf = (F, s, r) => `<path class="gp-void" d="${G.circleOf(F, s, r, P)}"/>`;

// ------------------------------------------------------------------ recorder
const R = A.recorder(P, { order: STAGGER, spring: SPRING });
const record = R.solid;
function put(piece, ref, svg, shapes, { bias = 0, ride, name, route, chunk, cls } = {}) {
  const r = ride ?? piece;
  return R.put({ piece, ride: r, at: ref, bias, svg: cls ? `<g class="${cls}">${svg}</g>` : svg, move: PIECES[r].move, shapes, name: name ?? R.nameFor(`${piece}.item`), route, chunk });
}
const meta = (owner, name, extra = {}) => ({ name, owner, ...extra });

function turned(piece, name, F, profile, { tone = "hi", extra = "", inner = "", bias = 0, bevel = 0, smooth, ride, owner, steps } = {}) {
  const id = R.nameFor(name);
  const paths = G.solidOf(profile, F, P, { bevel, ...(smooth ? { smooth } : {}), ...(steps ? { steps } : {}) });
  const mid = (profile[0][0] + profile[profile.length - 1][0]) / 2;
  const shape = record(A.solid(F, profile, { ...(smooth?.radius ? { radius: smooth.radius } : {}), ...meta(owner ?? id, id) }));
  put(piece, G.add3(F.o, G.mul3(F.a, mid)), S(paths, { tone, inner }) + extra, [shape], { bias, name: id, ride });
  return shape;
}
function discOn(piece, name, F, s0, s1, r, { tone = "hi", extra = "", inner = "", bias = 0, bevel = 0, ride, owner, rIn = 0 } = {}) {
  const id = R.nameFor(name);
  const paths = rIn ? G.ringBand(s0, s1, rIn, r, F, P, { bevel }) : G.disc(s0, s1, r, F, P, { bevel });
  const shape = record(rIn ? A.ring(F, s0, s1, rIn, r, meta(owner ?? id, id)) : A.disc(F, s0, s1, r, meta(owner ?? id, id)));
  put(piece, G.add3(F.o, G.mul3(F.a, (s0 + s1) / 2)), S(paths, { tone, inner }) + extra, [shape], { bias, name: id, ride });
  return shape;
}
function block(piece, name, plan, z0, z1, { tone = "mid", steps = 3, bevel = 0.5, extra = "", inner = "", bias = 0, ride, owner, lit } = {}) {
  const id = R.nameFor(name);
  const shape = record(A.box([plan.x, plan.y, z0], [plan.x + plan.w, plan.y + plan.d, z1], meta(owner ?? id, id)));
  put(piece, [plan.x + plan.w / 2, plan.y + plan.d / 2, (z0 + z1) / 2], S(k.slabOf(plan, z0, z1 - z0, P, steps, bevel), { tone, inner, lit }) + extra, [shape], { bias, name: id, ride });
  return shape;
}
function prismOn(piece, name, F, poly, s0, s1, { tone = "mid", extra = "", inner = "", bias = 0, ride, owner } = {}) {
  const id = R.nameFor(name);
  const shape = record(A.prism(F, poly, s0, s1, meta(owner ?? id, id)));
  const c = poly.reduce((acc, [u, v]) => [acc[0] + u / poly.length, acc[1] + v / poly.length], [0, 0]);
  const ref = G.add3(G.add3(F.o, G.mul3(F.a, (s0 + s1) / 2)), G.add3(G.mul3(F.u, c[0]), G.mul3(F.v, c[1])));
  put(piece, ref, S(G.prismOf(F, poly, s0, s1, P), { tone, inner }) + extra, [shape], { bias, name: id, ride });
  return shape;
}
// Șuruburi pe fața de sus a unei plăci: cercuri mici + puncte.
const screwsOn = (plan, z, inset = 2, r = 0.9) => Ln(k.corners(plan, inset).map(([x, y]) => k.ring(x, y, r, z, P, 12)).join(""), { tone: "lo" }) + Dots(k.corners(plan, inset).map(([x, y]) => at([x, y, z])), { size: 0.4 });
// Un capac cu contur, șuruburi și o cusătură pe flancuri.
const lidMarks = (plan, z, inset = 1.4) => Ln(k.planOutline(k.insetPlan(plan, inset), z, P, 3), { tone: "faint" }) + Dots(k.corners(plan, inset + 1.2).map(([x, y]) => at([x, y, z])), { size: 0.4 });

// ------------------------------------------------------------------ cabluri
const ROUTES = [];
function cable(piece, name, control, r, { ride, hv = true, shells = [false, false], free = [false, false], bend = 3.6, bundle, group = "bus", reverse = false, touch, clamps = [] } = {}) {
  const route = G.fillet(control, Math.max(bend, r * 3), 12, { P, tube: r });
  const id = R.nameFor(name);
  const total = G.pathLength(route);
  const SHELL = 2.4;
  const gaps = [...clamps.flatMap(({ centre, axis, radius }) => crossingsOf(route, centre, axis, radius).map((x) => [x - 0.85, x + 0.85])), ...(shells[0] ? [[0, SHELL]] : []), ...(shells[1] ? [[total - SHELL, total]] : [])];
  const mover = ride ?? piece;
  R.route(id, route, r, { owner: id, bundle, limp: true, gaps, free, touch, rims: shells.map((on) => (on ? r * 1.9 : r)), piece, move: PIECES[mover].move, ride: mover });
  ROUTES.push({ id, piece, hv, group });
  // longimea pe ecran, de la capătul sursei (pentru semnele de curgere)
  const screen = route.map((p) => at(p));
  const sLen = [0];
  const wLen = [0];
  for (let i = 1; i < route.length; i++) {
    sLen.push(sLen[i - 1] + Math.hypot(screen[i][0] - screen[i - 1][0], screen[i][1] - screen[i - 1][1]));
    wLen.push(wLen[i - 1] + G.len3(G.sub3(route[i], route[i - 1])));
  }
  const screenAt = (w) => {
    let i = 1;
    while (i < wLen.length - 1 && wLen[i] < w) i++;
    const f = (w - wLen[i - 1]) / Math.max(1e-9, wLen[i] - wLen[i - 1]);
    return sLen[i - 1] + (sLen[i] - sLen[i - 1]) * Math.max(0, Math.min(1, f));
  };
  const sTotal = sLen[sLen.length - 1];
  tubePieces(route, r, P, { maxLength: 14, spacing: 0.8, gaps }).forEach((part, index) => {
    let flow = "";
    if (hv) {
      const a = Math.max(0, part.from - 0.5);
      const b = Math.min(total, part.to + 0.5);
      const pts = G.cut(route, a, b).map((p) => at(p));
      const d = k.pathOf ? k.pathOf(pts, false) : "M" + pts.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L");
      const o = reverse ? sTotal - screenAt(b) : screenAt(a);
      flow = `<path class="gp-flow" data-g="${group}"${reverse ? " data-rev" : ""} style="--o:${o.toFixed(1)}" d="${reverse ? "M" + pts.slice().reverse().map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L") : d}"/>`;
    }
    put(piece, part.mid, tubeSvg(part, { tone: hv ? "hi" : "mid" }) + flow, [A.tube(part.points, part.radii)], { bias: 0.05, ride: mover, name: `${id}:${index}`, route: id, chunk: index, cls: hv ? "gp-hv" : "gp-lv" });
  });
  [0, 1].forEach((index) => {
    if (!shells[index]) return;
    const end = index ? route[route.length - 1] : route[0];
    const tangent = G.tangentAlong(route, index ? total : 0);
    const F = G.frameAlong(end, tangent);
    const [s0, s1] = index ? [-SHELL, 0] : [0, SHELL];
    const sid = `${id}.shell`;
    put(piece, G.add3(end, G.mul3(tangent, (s0 + s1) / 2)), S(G.disc(s0, s1, r * 1.9, F, P, { bevel: 0.25 }), { tone: "mid" }) + (Math.abs(G.dot3(F.a, V)) > 0.2 ? Ln(G.circleOf(F, index ? s0 : s1, r * 1.05, P, 14), { tone: "faint" }) : ""), [record(A.disc(F, s0, s1, r * 1.9, { name: sid, owner: id }))], { bias: 0.12, ride: mover, name: R.nameFor(sid), cls: hv ? "gp-hvshell" : "" });
  });
  return route;
}
// Clemă pe capac: un disc în jurul cablului, care stă pe suprafața de dedesubt.
function clampAt(piece, centre, axis, r, { bundle } = {}) {
  const F = G.frameAlong(centre, axis);
  const id = R.nameFor(`${piece}.clamp`);
  put(piece, centre, S(G.disc(-0.8, 0.8, r, F, P), { tone: "mid" }), [record(A.disc(F, -0.8, 0.8, r, { name: id, anchor: false, bundle, fitting: true }))], { bias: 0.2, name: id });
  return { centre, axis, radius: r };
}

// ================================================================== STAND (banc de asamblare cu plăci rotitoare)
const back = [];
back.push(`<path class="iso-halo" d="${k.haloOf(PLATE, -24, 24, P)}"/>`);
const FEET = [-226, -76, 76, 226].flatMap((x) => [-134, 134].map((y) => [x, y])).sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
for (const [x, y] of FEET) {
  back.push(S(k.cylinder(x, y, 12, -24, 2, P, 28), { tone: "lo" }));
  back.push(S(k.cylinder(x, y, 9, -22, 8, P, 28), { tone: "mid" }));
}
back.push(S(k.slabOf(PLATE, -14, 14, P, 8, 1.6), { tone: "mid", inner: Ln(k.sideSeam(PLATE, -5, P, 8), { tone: "faint" }) }));
record(A.box([PLATE.x, PLATE.y, -14], [PLATE.x + PLATE.w, PLATE.y + PLATE.d, 0], { name: "stand.plate", owner: "stand" }));
back.push(Ln(k.planOutline(k.insetPlan(PLATE, 8), 0, P), { tone: "lo" }));
const PLATE_SCREWS = k.corners(PLATE, 18);
back.push(Ln(PLATE_SCREWS.map(([x, y]) => k.ring(x, y, 3.2, 0, P, 18)).join(""), { tone: "lo" }));
back.push(Dots(PLATE_SCREWS.map(([x, y]) => at([x, y, 0])), { size: 0.55 }));
// riglă pe marginea dinspre cititor (+y): 10 mm pe diviziune, 100 mm între gradațiile mari
const STRIP = { x: -200, y: PLATE.y + PLATE.d - 20, w: 400, d: 9, r: 1 };
back.push(S(k.slabOf(STRIP, 0, 0.8, P, 3), { tone: "lo", crease: "none" }));
{
  const ticks = k.topTicks(STRIP.x + 5, STRIP.x + STRIP.w - 5, 5, 10, STRIP.y + 0.8, 0.8, [2.4, 5], P);
  back.push(Ln(ticks.minor, { tone: "lo" }), Ln(ticks.major, { tone: "mid" }));
}
back.push(Dots([at([STRIP.x + 2.5, STRIP.y + 4.5, 0.8]), at([STRIP.x + STRIP.w - 2.5, STRIP.y + 4.5, 0.8])], { size: 0.45 }));
// plăcuța de identificare (singura etichetă gravată)
const LABEL = { x: 196, y: 98, w: 50, d: 40, r: 1.5 };
back.push(S(k.slabOf(LABEL, 0, 1, P, 3), { tone: "mid" }));
back.push(Ln(k.planOutline(k.insetPlan(LABEL, 2), 1, P, 3), { tone: "faint" }));
back.push(k.faceTextSvg(k.topMatrix([LABEL.x + 6, LABEL.y + 12], 1, P, "x"), "CCA · 3×YM720", { size: 4.4, tone: "lo" }));
back.push(Ln([0, 1, 2].map((row) => k.lineOnTop([LABEL.x + 6, LABEL.y + 20 + row * 6], [LABEL.x + 6 + [34, 26, 30][row], LABEL.y + 20 + row * 6], 1, P)).join(""), { tone: "lo", free: true }));
back.push(Dots([at([LABEL.x + 3, LABEL.y + 3, 1]), at([LABEL.x + LABEL.w - 3, LABEL.y + LABEL.d - 3, 1])], { size: 0.45 }));
// plăci rotitoare sub roți, cu gradații de unghi
const WHEELS = [
  { id: "fr", x: GM.axleF, y: GM.yF, t: GM.tyreF, ride: "rotiD" },
  { id: "fl", x: GM.axleF, y: -GM.yF, t: GM.tyreF, ride: "rotiS" },
  { id: "rr", x: GM.axleR, y: GM.yR, t: GM.tyreR, ride: "rotiD" },
  { id: "rl", x: GM.axleR, y: -GM.yR, t: GM.tyreR, ride: "rotiS" },
];
for (const w of [...WHEELS].sort((a, b) => k.depthOf([a.x, a.y, 0], P) - k.depthOf([b.x, b.y, 0], P))) {
  const TT = GM.turntable;
  back.push(S(k.cylinder(w.x, w.y, 33, 0, 1, P, 72, 0.4), { tone: "lo" }));
  back.push(S(k.cylinder(w.x, w.y, 30, 1, TT - 1, P, 72, 0.6), { tone: "mid" }));
  record(A.cylinder(w.x, w.y, 33, 0, TT, { name: "stand.turntable", owner: "stand" }));
  const ticks = k.radialTicks(w.x, w.y, 29.4, 72, 6, TT, [1.6, 3.2], P);
  back.push(Ln(ticks.minor, { tone: "lo" }), Ln(ticks.major, { tone: "mid" }));
  back.push(Ln(k.ring(w.x, w.y, 29.4, TT, P, 72), { tone: "lo" }));
  back.push(Dots([0, 90, 180, 270].map((a) => at([w.x + 31.5 * Math.cos(a * DEG), w.y + 31.5 * Math.sin(a * DEG), 1])), { size: 0.45 }));
}

// ================================================================== ȘASIUL (static)
const RAIL = { y0: 40, y1: 48, z0: 14, z1: 24 };
const PK = GM.pack;
for (const side of [-1, 1]) {
  const y0 = side > 0 ? PK.y : -PK.y - 6;
  const plan = planOf(-112, y0, 112, y0 + 6, 0.8);
  const bolts = side > 0 ? Dots([-90, -45, 0, 45, 90].flatMap((x) => [at([x, y0 + 6, 16]), at([x, y0 + 6, 22])]), { size: 0.42 }) : "";
  block("sasiu", "sasiu.sill", plan, 13, 25, { tone: "mid", bevel: 0.5, inner: Ln(k.sideSeam(plan, 19, P, 3), { tone: "faint" }), extra: bolts });
  for (const [x0, x1] of [
    [PK.x1, 222],
    [-230, PK.x0],
  ]) {
    const rail = planOf(x0, side * RAIL.y0, x1, side * RAIL.y1, 0.6);
    block("sasiu", "sasiu.rail", rail, RAIL.z0, RAIL.z1, { tone: "mid", inner: Ln(k.sideSeam(rail, 19, P, 3), { tone: "faint" }) });
  }
}
block("sasiu", "sasiu.cross-front", planOf(216, -40, 222, 40, 0.6), RAIL.z0, RAIL.z1, { tone: "mid" });
block("sasiu", "sasiu.cross-rear", planOf(-230, -40, -224, 40, 0.6), RAIL.z0, RAIL.z1, { tone: "mid" });
block("sasiu", "sasiu.beam-front", planOf(180, -40, 192, 40, 0.6), RAIL.z0, 20, { tone: "mid" });
block("sasiu", "sasiu.beam-rear", planOf(-160, -40, -144, 40, 0.6), RAIL.z0, 20, { tone: "mid" });
const TRAY = planOf(119, -48, 147, 48, 1);
block("sasiu", "sasiu.tray", TRAY, RAIL.z1, RAIL.z1 + 1.2, { tone: "mid", bevel: 0.3 });
// suporturi de cauciuc sub motoare (tangente la carcasă)
const MZ = ZW; // axele motoarelor = axele roților
const mountBottom = MZ - GM.motorR;
block("sasiu", "sasiu.mount", planOf(181, 6, 191, 15, 0.6), 20, mountBottom, { tone: "lo", bevel: 0 });
for (const side of [-1, 1]) block("sasiu", "sasiu.mount", planOf(-157, side * 8, -147, side * 16, 0.6), 20, mountBottom, { tone: "lo", bevel: 0 });

// suspensia și transmisia la fiecare roată: braț inferior, fuzetă, disc + etrier, planetara cu cele două articulații
const CORNER = {};
for (const w of WHEELS) {
  const s = Math.sign(w.y);
  const yi = Math.abs(w.y) - w.t.w / 2; // fața interioară a anvelopei
  const disc = [yi - 4, yi];
  const up = [disc[0] - 5.4, disc[0]];
  const cvo = [up[0] - 7, up[0]];
  CORNER[w.id] = { yi, disc, up, cvo };
  const own = `frana.${w.id}`;
  const ring = [
    [w.x - 14, s * RAIL.y1],
    [w.x + 14, s * RAIL.y1],
    [w.x + 4, s * up[0]],
    [w.x - 4, s * up[0]],
  ];
  {
    const id = R.nameFor("sasiu.arm");
    const shape = record(A.extruded(ring, 18, 4, meta(id, id)));
    put("sasiu", [w.x, s * (RAIL.y1 + up[0]) / 2, 20], S(k.extrude(ring, 18, 4, P, { bevel: 0.4 }), { tone: "mid" }) + Dots([at([w.x - 9, s * (RAIL.y1 + 2), 22]), at([w.x + 9, s * (RAIL.y1 + 2), 22])], { size: 0.42 }), [shape], { name: id });
  }
  const uplan = planOf(w.x - 5, s * up[0], w.x + 5, s * up[1], 0.8);
  block("sasiu", "sasiu.upright", uplan, 18, 51, { tone: "mid", inner: Ln(k.sideSeam(uplan, 46, P, 3), { tone: "faint" }), extra: Dots([at([w.x - 3, s * (up[0] + up[1]) / 2, 51]), at([w.x + 3, s * (up[0] + up[1]) / 2, 51])], { size: 0.42 }) });
  const F = YF([w.x, 0, ZW]);
  const sd = s > 0 ? disc : [-disc[1], -disc[0]];
  const faceS = s > 0 ? sd[1] : sd[0];
  discOn("sasiu", "sasiu.brake-disc", F, sd[0], sd[1], 19, { tone: "hi", owner: own, extra: Dots(G.dotsOf(F, faceS, 16.5, 24, P, { all: true }), { size: 0.34, tone: "lo" }) + Ln(G.circleOf(F, faceS, 12, P), { tone: "faint" }) });
  // etrierul pe marginea discului, sus-spate (între 125° și 145° de la +x)
  const pol = (r, a) => [r * Math.cos(a * DEG), r * Math.sin(a * DEG)];
  const calPoly = [pol(19.35, 125), pol(19.35, 145), pol(25, 147), pol(25, 123)];
  const cs = s > 0 ? [disc[0] - 0.6, disc[1]] : [-disc[1], -disc[0] + 0.6];
  prismOn("sasiu", "sasiu.caliper", F, calPoly, cs[0], cs[1], { tone: "hi", owner: own });
  // articulația exterioară (CV) și planetara
  const cvs = s > 0 ? cvo : [-cvo[1], -cvo[0]];
  const cvProfile = s > 0 ? [[cvs[0], 2.6], [cvs[0] + 1.6, 4.4], [cvs[1] - 1, 4.4], [cvs[1], 3.6]] : [[cvs[0], 3.6], [cvs[0] + 1, 4.4], [cvs[1] - 1.6, 4.4], [cvs[1], 2.6]];
  turned("sasiu", "sasiu.cv-outer", F, cvProfile, { tone: "mid", inner: Ln(G.arcOf(F, (cvs[0] + cvs[1]) / 2, 4.4, P), { tone: "faint" }) });
  CORNER[w.id].F = F;
}
// planetarele (semiarbori) cu articulațiile interioare, la ieșirile reductoarelor
const OUT = {
  fr: 5.5, // fața flanșei drepte a reductorului față
  fl: -15.5, // fața flanșei stângi (după DCU)
  rr: 32,
  rl: -32,
};
for (const w of WHEELS) {
  const s = Math.sign(w.y);
  const { F, cvo } = CORNER[w.id];
  const o = OUT[w.id];
  const cvi = s > 0 ? [o, o + 5] : [o - 5, o];
  const prof = s > 0 ? [[cvi[0], 3.4], [cvi[0] + 1, 4], [cvi[1] - 1.4, 4], [cvi[1], 2.4]] : [[cvi[0], 2.4], [cvi[0] + 1.4, 4], [cvi[1] - 1, 4], [cvi[1], 3.4]];
  turned("sasiu", "sasiu.cv-inner", F, prof, { tone: "mid", inner: Ln(G.arcOf(F, (cvi[0] + cvi[1]) / 2, 4, P), { tone: "faint" }) });
  const shaft = s > 0 ? [cvi[1], cvo[0]] : [-cvo[0], cvi[0]];
  discOn("sasiu", "sasiu.halfshaft", F, shaft[0], shaft[1], 1.6, { tone: "hi" });
}

// ================================================================== ROȚILE
const HW = (t) => t.w / 2;
const SPIN = [];
for (const w of WHEELS) {
  const s = Math.sign(w.y);
  const hw = HW(w.t);
  const F = YF([w.x, w.y, ZW]);
  const rOut = w.t.r;
  const rIn = GM.rimR;
  const n = 6;
  const radius = (x) => rIn + (rOut - rIn) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x / hw), n)), 1 / n);
  const slope = (x) => {
    const u = Math.min(0.99999, Math.abs(x / hw));
    if (u < 1e-6) return 0;
    const inner = 1 - Math.pow(u, n);
    return -Math.sign(x) * (rOut - rIn) * Math.pow(inner, 1 / n - 1) * Math.pow(u, n - 1) / hw;
  };
  const knots = Array.from({ length: 33 }, (_, i) => {
    const x = -hw + (2 * hw * i) / 32;
    return [x, radius(x), i > 0 && i < 32 ? 1 : 0];
  });
  const profile = knots;
  const id = R.nameFor(`roti.tyre-${w.id}`);
  const paths = G.solidOf(profile, F, P, { smooth: { slope, radius, rows: 6 } });
  const shape = record(A.solid(F, profile, { radius, ...meta(id, id) }));
  const grooves = [-0.45, 0, 0.45].map((f) => G.arcOf(F, f * hw, radius(f * hw), P, { slope: slope(f * hw) })).join("");
  // fața dinspre cititor (+y): la roțile din dreapta e fața exterioară cu spițe, la cele din stânga fața interioară
  const face = hw;
  let extra = Ln(G.circleOf(F, face, rIn - 0.6, P, 96), { tone: "lo" }) + Ln(G.circleOf(F, face, rIn - 2.4, P, 96), { tone: "faint" });
  const cap = G.disc(face, face + 0.6, 5.2, F, P, { bevel: 0.2 });
  const spokeD = (i, base) => {
    const pair = Math.floor(i / 2);
    const side = i % 2 ? 1 : -1;
    const a = base + (pair / 5) * Math.PI * 2;
    const p0 = at(G.pointOf(F, face, 5.2, a + side * 0.2));
    const p1 = at(G.pointOf(F, face, rIn - 2.4, a + side * 0.07));
    return `M${p0[0].toFixed(2)} ${p0[1].toFixed(2)}L${p1[0].toFixed(2)} ${p1[1].toFixed(2)}`;
  };
  if (s > 0) {
    // 5 spițe duble, rotite de bucla paginii; piulițele sunt puncte pe un cerc de 75 mm
    const flip = w.x > 0 ? 0.4 : 1.1;
    const spokes = Array.from({ length: 10 }, (_, i) => `<path class="iso-line gp-spoke" data-tone="mid" data-w="${SPIN.length}" data-i="${i}" d="${spokeD(i, flip)}"/>`).join("");
    const nutAt = (i) => at(G.pointOf(F, face, 7.5, flip + Math.PI / 5 + (i / 5) * Math.PI * 2));
    extra += `<g class="gp-spin">${spokes}</g>` + S(cap, { tone: "mid" }) + `<g class="iso-dots gp-nuts" data-w="${SPIN.length}">${Array.from({ length: 5 }, (_, i) => `<circle r=".55" cx="${nutAt(i)[0].toFixed(2)}" cy="${nutAt(i)[1].toFixed(2)}"/>`).join("")}</g>`;
    const O = at(G.pointOf(F, face, 0, 0));
    const U = G.sub3(at(G.pointOf(F, face, 1, 0)), O);
    const Z = G.sub3(at(G.pointOf(F, face, 1, Math.PI / 2)), O);
    SPIN.push({ c: O, U: [U[0], U[1]], Z: [Z[0], Z[1]], r0: 5.2, r1: rIn - 2.4, nut: 7.5, flip });
    put("roti", F.o, S(paths, { tone: "hi", inner: Ln(grooves, { tone: "faint" }) }) + extra, [shape, record(A.disc(F, face, face + 0.6, 5.2, meta(id, `${id}.cap`)))], { ride: w.ride, name: id });
  } else {
    // fața interioară: butucul cu cele 5 prezoane, spre disc
    extra += Ln(G.circleOf(F, face, 8, P, 40), { tone: "faint" }) + Dots(G.dotsOf(F, face, 7.5, 5, P, { all: true }), { size: 0.5, tone: "mid" });
    put("roti", F.o, S(paths, { tone: "hi", inner: Ln(grooves, { tone: "faint" }) }) + extra, [shape], { ride: w.ride, name: id });
  }
}

// ================================================================== PACHETUL DE BATERIE (static)
const PACK_PLAN = planOf(PK.x0, -PK.y, PK.x1, PK.y, 2.5);
const LID_Z = 23.8;
{
  const seam = Ln(k.sideSeam(PACK_PLAN, 18, P, 6), { tone: "faint" });
  const ribs = [-70, -35, 0, 35, 70].map((x) => k.segment([x, PK.y, PK.z0], [x, PK.y, LID_Z], P)).join("");
  block("baterie", "baterie.tray", PACK_PLAN, PK.z0, LID_Z, { tone: "mid", steps: 6, bevel: 0.4, inner: seam + Ln(ribs, { tone: "faint" }) });
  // capacul: 10 rânduri de module dedesubt → 10 nervuri ștanțate, șuruburi pe margine
  const rows = [];
  for (let i = 0; i < 10; i++) {
    const x0 = PK.x0 + 6 + i * 22.4;
    rows.push(k.planOutline(planOf(x0 + 2, -78, x0 + 18, -6, 3), PK.z1, P, 4), k.planOutline(planOf(x0 + 2, 6, x0 + 18, 78, 3), PK.z1, P, 4));
  }
  const edge = [];
  for (let x = PK.x0 + 4; x <= PK.x1 - 4; x += 13) edge.push(at([x, PK.y - 2, PK.z1]), at([x, -PK.y + 2, PK.z1]));
  for (let y = -PK.y + 12; y <= PK.y - 12; y += 13) edge.push(at([PK.x0 + 2, y, PK.z1]), at([PK.x1 - 2, y, PK.z1]));
  block("baterie", "baterie.lid", PACK_PLAN, LID_Z, PK.z1, { tone: "hi", steps: 6, bevel: 0.8, extra: Ln(rows.join(""), { tone: "faint" }) + Dots(edge, { size: 0.36 }) + Ln(k.planOutline(k.insetPlan(PACK_PLAN, 4), PK.z1, P, 6), { tone: "lo" }) });
}
// distribuitorul de răcire pe peretele din față: două racorduri cu cuple rapide (dop)
for (const [y, tag] of [
  [52, "in"],
  [64, "out"],
]) {
  const F = XF([PK.x1, y, 18]);
  discOn("baterie", `baterie.cool-${tag}`, F, 0, 2.4, 2.2, { tone: "hi" });
  discOn("baterie", `baterie.cool-${tag}-cap`, F, 2.4, 3.6, 2.8, { tone: "mid", extra: Ln(G.circleOf(F, 3.6, 1.4, P, 16), { tone: "faint" }) });
}
// supapa de aerisire pe peretele din spate și urechile de prindere pe longeroane
{
  const F = XF([PK.x0, 30, 18]);
  discOn("baterie", "baterie.vent", F, -1.6, 0, 3, { tone: "hi", extra: Ln(G.circleOf(F, -1.6, 1.6, P, 16), { tone: "faint" }) });
}
// cutia de joncțiune din spate (intrarea încărcătorului) pe capac
const JB = planOf(-116, 48, -110, 60, 0.6);
block("baterie", "baterie.junction", JB, PK.z1, PK.z1 + 6, { tone: "mid", extra: lidMarks(JB, PK.z1 + 6, 0.8) });

// ================================================================== BDU (pe capac, în față)
const BDU = planOf(86, -22, 114, 22, 1.2);
const BZ = PK.z1;
block("bdu", "bdu.floor", BDU, BZ, BZ + 1, { tone: "lo", bevel: 0.2 });
// pereții (un perete față cu conectorul, unul spate, doi laterali)
const WALL = 0.9;
const BTOP = BZ + 9;
block("bdu", "bdu.wall-back", planOf(BDU.x, BDU.y, BDU.x + WALL, BDU.y + BDU.d, 0.3), BZ + 1, BTOP, { tone: "mid", bevel: 0 });
block("bdu", "bdu.wall-left", planOf(BDU.x + WALL, BDU.y, BDU.x + BDU.w - WALL, BDU.y + WALL, 0.3), BZ + 1, BTOP, { tone: "mid", bevel: 0 });
block("bdu", "bdu.wall-right", planOf(BDU.x + WALL, BDU.y + BDU.d - WALL, BDU.x + BDU.w - WALL, BDU.y + BDU.d, 0.3), BZ + 1, BTOP, { tone: "mid", bevel: 0, extra: Dots([0.2, 0.5, 0.8].map((f) => at([BDU.x + BDU.w * f, BDU.y + BDU.d, BZ + 5])), { size: 0.4 }) });
block("bdu", "bdu.wall-front", planOf(BDU.x + BDU.w - WALL, BDU.y, BDU.x + BDU.w, BDU.y + BDU.d, 0.3), BZ + 1, BTOP, { tone: "mid", bevel: 0 });
// conținutul: 2 contactoare, pirosiguranța, siguranța, șuntul, releul + rezistorul de preîncărcare, BMS master
const BF = BZ + 1;
for (const [x, y] of [
  [94, -12],
  [94, 12],
]) {
  const F = ZF([x, y, BF]);
  turned("bdu", "bdu.contactor", F, [[0, 3.4], [1.2, 3.4], [1.2, 2.9], [6.2, 2.9], [6.8, 2.2], [6.8, 0]], { tone: "hi", inner: Ln(G.arcOf(F, 3.8, 2.9, P), { tone: "faint" }), extra: Dots(G.dotsOf(F, 6.8, 1.3, 2, P, { all: true }), { size: 0.45, tone: "lo" }) });
}
{
  const F = ZF([104, -14, BF]);
  turned("bdu", "bdu.pyro", F, [[0, 2.2], [4.6, 2.2], [5.4, 1.4], [5.4, 0]], { tone: "hi", extra: Dots([at([104, -14, BF + 5.4])], { size: 0.5, tone: "lo" }) });
}
{
  const F = XF([100, 2, BF + 2.2]);
  turned("bdu", "bdu.fuse", F, [[0, 1.4], [1.2, 2.2], [7, 2.2], [8.2, 1.4]], { tone: "hi", inner: Ln(G.arcOf(F, 2.2, 2.2, P) + G.arcOf(F, 6, 2.2, P), { tone: "faint" }) });
  block("bdu", "bdu.fuse-foot", planOf(100.4, 0.2, 101.4, 3.8, 0.2), BF, BF + 0.8, { tone: "lo", bevel: 0, owner: "bdu.fuse" });
  block("bdu", "bdu.fuse-foot", planOf(106.8, 0.2, 107.8, 3.8, 0.2), BF, BF + 0.8, { tone: "lo", bevel: 0, owner: "bdu.fuse" });
}
block("bdu", "bdu.shunt", planOf(103, 6, 111, 9.5, 0.4), BF, BF + 2.4, { tone: "hi", extra: Dots([at([104.2, 7.75, BF + 2.4]), at([109.8, 7.75, BF + 2.4])], { size: 0.5, tone: "lo" }) });
block("bdu", "bdu.precharge-relay", planOf(103, 12, 107, 16, 0.4), BF, BF + 4, { tone: "hi" });
block("bdu", "bdu.precharge-r", planOf(108, 12, 112, 19.5, 0.4), BF, BF + 2, { tone: "mid", extra: Ln([0, 1, 2, 3].map((i) => k.lineOnTop([108 + 0.8 + i, 12], [108 + 0.8 + i, 19.5], BF + 2, P)).join(""), { tone: "faint" }) });
block("bdu", "bdu.bms", planOf(88.5, -6, 99, 6, 0.4), BF, BF + 0.8, { tone: "mid", bevel: 0, extra: S(k.slabOf(planOf(91, -3, 95, 1, 0.3), BF + 0.8, 0.8, P, 2), { tone: "hi" }) + S(k.slabOf(planOf(95.5, 2, 98, 4.5, 0.3), BF + 0.8, 0.6, P, 2), { tone: "hi" }) + Dots(k.dotGrid(89.5, -5, 8, 2, 1.2, BF + 0.8, P), { size: 0.3, tone: "lo" }) });
// capacul BDU cu priza de service (MSD)
const BCAP = planOf(BDU.x, BDU.y, BDU.x + BDU.w, BDU.y + BDU.d, 1.2);
block("bdu", "bdu.cover", BCAP, BTOP, BTOP + 1.2, { tone: "hi", ride: "bduCapac", bevel: 0.5, extra: lidMarks(BCAP, BTOP + 1.2, 1.2) });
block("bdu", "bdu.msd", planOf(92, -18, 100, -10, 0.8), BTOP + 1.2, BTOP + 3.4, { tone: "mid", ride: "bduCapac", extra: S(k.slabOf(planOf(93.5, -16.5, 98.5, -11.5, 0.6), BTOP + 3.4, 1.2, P, 2, 0.2), { tone: "hi" }) });
// conectorul HV din față (spre DC-DC): bloc pe peretele frontal
const BCON = planOf(BDU.x + BDU.w, 4, BDU.x + BDU.w + 2.6, 14, 0.5);
block("bdu", "bdu.hv-connector", BCON, BZ + 2.4, BZ + 7.4, { tone: "mid", bevel: 0.3 });

// ================================================================== DC-DC (pe tava din față)
const DC = planOf(126, 4, 146, 40, 1.4);
const DZ0 = RAIL.z1 + 1.2;
const DZ1 = DZ0 + 11;
{
  const fins = [];
  for (let y = 7; y <= 37; y += 3) fins.push(k.planOutline(planOf(129, y - 0.6, 143, y + 0.6, 0.5), DZ1, P, 2));
  block("dcdc", "dcdc.case", DC, DZ0, DZ1, { tone: "hi", steps: 4, bevel: 0.6, inner: Ln(k.sideSeam(DC, DZ0 + 3, P, 4), { tone: "faint" }), extra: Ln(fins.join(""), { tone: "faint" }) + Dots(k.corners(DC, 1.6).map(([x, y]) => at([x, y, DZ1])), { size: 0.42 }) });
  // cele 4 bobine de 107 µH: capace rotunde în rând pe flancul dinspre cititor
  for (let i = 0; i < 4; i++) {
    const F = YF([129.5 + i * 4.4, DC.y + DC.d, DZ0 + 5.5]);
    discOn("dcdc", "dcdc.inductor", F, 0, 1.2, 1.8, { tone: "mid", extra: Ln(G.circleOf(F, 1.2, 0.9, P, 14), { tone: "faint" }) });
  }
}
// conectoarele: intrarea de la baterie și ieșirea spre spate pe fața din spate, ieșirea spre față pe fața din față
const DIN = planOf(123.4, 7, 126, 17, 0.5);
block("dcdc", "dcdc.in", DIN, DZ0 + 3, DZ0 + 8, { tone: "mid", bevel: 0.3 });
const DOUT = planOf(123.4, 22.8, 126, 32.8, 0.5);
block("dcdc", "dcdc.out-rear", DOUT, DZ0 + 5, DZ0 + 10, { tone: "mid", bevel: 0.3 });
const DFRONT = planOf(137.5, 29.5, 143.5, 37.7, 0.5);
block("dcdc", "dcdc.out-front", DFRONT, DZ1, DZ1 + 2.5, { tone: "mid", bevel: 0.3 });
const DAUX = planOf(136, 2, 142, 4, 0.3); // ieșirea spre DC-DC-ul auxiliar
block("dcdc", "dcdc.out-aux", DAUX, DZ0 + 2, DZ0 + 5, { tone: "mid", bevel: 0.2 });

// ================================================================== AUX: DC-DC auxiliar + bateria de 12 V
const AX = planOf(127, -18, 143, -6, 1);
const AXZ = DZ0 + 6.5;
block("aux", "aux.case", AX, DZ0, AXZ, { tone: "hi", bevel: 0.5, extra: lidMarks(AX, AXZ, 1) });
const AXIN = planOf(136, -6, 142, -4, 0.3);
block("aux", "aux.hv-in", AXIN, DZ0 + 1.5, DZ0 + 4.5, { tone: "mid", bevel: 0.2 });
// borna de 12 V pe capacul DC-DC-ului auxiliar
const STUD = [130, -11.5, AXZ + 1.6];
turned("aux", "aux.stud", ZF([STUD[0], STUD[1], AXZ]), [[0, 1.3], [0.8, 1.3], [0.8, 0.8], [1.6, 0.8], [1.6, 0]], { tone: "mid" });
const B12 = planOf(124, -46, 141.5, -20, 1);
const B12Z = DZ0 + 19;
block("aux", "aux.battery", B12, DZ0, B12Z, { tone: "hi", steps: 3, bevel: 0.6, inner: Ln(k.sideSeam(B12, DZ0 + 15, P, 3), { tone: "faint" }), extra: Ln(k.planOutline(k.insetPlan(B12, 1.6), B12Z, P, 3), { tone: "faint" }) });
const POSTZ = B12Z + 2.4;
for (const y of [-26, -42]) turned("aux", "aux.post", ZF([128, y, B12Z]), [[0, 1.4], [1.6, 1.4], [1.6, 0.9], [2.4, 0.9], [2.4, 0]], { tone: "mid" });

// ================================================================== UNITATEA FAȚĂ
const FX = 186; // axa motorului față
const MF = YF([FX, 0, MZ]);
{
  const id = R.nameFor("fata.motor");
  const ribs = G.ribsOf(MF, 5.4, 15, GM.motorR, 72, P, { fade: [0.1, 0.55], seams: true });
  discOn("fata", "fata.motor-flange", MF, 4, 5.4, GM.motorFlangeR, { tone: "hi", bevel: 0.4, owner: id });
  discOn("fata", "fata.motor-shell", MF, 5.4, 15, GM.motorR, { tone: "hi", owner: id, extra: Faded(ribs, { tone: "faint" }) });
  discOn("fata", "fata.motor-cover", MF, 15, 16.3, 15, { tone: "mid", owner: id, extra: Ln(G.circleOf(MF, 16.3, 6, P), { tone: "faint" }) + Dots(G.dotsOf(MF, 16.3, 11, 12, P, { all: true }), { size: 0.4 }) + voidOf(MF, 16.3, 2.4) });
}
// carcasa reductorului cu roți dințate drepte: un stadion de la axa roților la axa motorului
const GF = G.frameOf([GM.axleF, -6, MZ], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
prismOn("fata", "fata.gearbox", GF, G.stadium(10, 14, FX - GM.axleF), 0, 10, { tone: "hi", extra: Dots(G.dotsOf(YF([FX, 0, MZ]), 4, 12, 10, P, { all: true, phase: 0.3 }), { size: 0.4 }) + Ln(G.circleOf(YF([GM.axleF, 0, MZ]), 4, 6.5, P), { tone: "faint" }) });
{
  const FA = YF([GM.axleF, 0, MZ]);
  discOn("fata", "fata.out-right", FA, 4, OUT.fr, 5, { tone: "mid", extra: Dots(G.dotsOf(FA, OUT.fr, 3.6, 6, P, { all: true }), { size: 0.38 }) });
  // unitatea de decuplare (DCU) pe ieșirea stângă, cu actuatorul deasupra
  discOn("fata", "fata.dcu", FA, -14, -6, 7, { tone: "hi", inner: Ln(G.arcOf(FA, -10, 7, P), { tone: "faint" }) });
  discOn("fata", "fata.out-left", FA, OUT.fl, -14, 5, { tone: "mid" });
  const act = planOf(GM.axleF - 4, -13, GM.axleF + 4, -7, 0.6);
  block("fata", "fata.dcu-actuator", act, MZ + 7, MZ + 11.5, { tone: "mid", extra: lidMarks(act, MZ + 11.5, 0.8) });
}
// invertorul față pe motor (tangent la carcasă), cu conectorul HV pe fața din spate
const FINV = planOf(172, 0, 200, 18, 1.4);
const FIZ0 = MZ + GM.motorFlangeR;
const FIZ1 = FIZ0 + 10.5;
block("fata", "fata.inverter", FINV, FIZ0, FIZ1, { tone: "hi", steps: 4, bevel: 0.6, inner: Ln(k.sideSeam(FINV, FIZ0 + 2.6, P, 4), { tone: "faint" }), extra: lidMarks(FINV, FIZ1, 1.4) + Ln(k.planOutline(planOf(178, 4, 194, 14, 1.4), FIZ1, P, 3), { tone: "lo" }) });
const FICON = Object.assign(planOf(169.4, 6, 172, 14, 0.5), { z0: FIZ0 + 2, z1: FIZ0 + 9.2 });
block("fata", "fata.inv-connector", FICON, FICON.z0, FICON.z1, { tone: "mid", bevel: 0.3 });
for (const x of [190, 195]) {
  const F = YF([x, FINV.y + FINV.d, FIZ0 + 5]);
  discOn("fata", "fata.coolant", F, 0, 2, 1.3, { tone: "mid", extra: Ln(G.circleOf(F, 2, 0.6, P, 12), { tone: "faint" }) });
}

// ================================================================== UNITATEA SPATE (2 motoare, câte unul pe roată)
const RX = GM.axleR;
const RF = YF([RX, 0, MZ]);
for (const side of [-1, 1]) {
  const sg = (a, b) => (side > 0 ? [a, b] : [-b, -a]);
  const id = R.nameFor("spate.motor");
  const [c0, c1] = sg(6, 7.3);
  discOn("spate", "spate.motor-cover", RF, c0, c1, 15, { tone: "mid", owner: id });
  const [h0, h1] = sg(7.3, 17.1);
  const ribs = G.ribsOf(RF, h0 + 0.4, h1 - 0.4, GM.motorR, 72, P, { fade: [0.1, 0.55], seams: true });
  discOn("spate", "spate.motor-shell", RF, h0, h1, GM.motorR, { tone: "hi", owner: id, extra: Faded(ribs, { tone: "faint" }) });
  const [f0, f1] = sg(17.1, 18.3);
  discOn("spate", "spate.motor-flange", RF, f0, f1, GM.motorFlangeR, { tone: "hi", bevel: 0.4, owner: id });
  const [p0, p1] = sg(18.3, 30.3);
  const face = side > 0 ? p1 : p0;
  discOn("spate", "spate.planetary", RF, p0, p1, GM.gearR, { tone: "hi", inner: Ln(G.arcOf(RF, (p0 + p1) / 2, GM.gearR, P), { tone: "faint" }), extra: side > 0 ? Dots(G.dotsOf(RF, face, 11, 12, P, { all: true }), { size: 0.4 }) : "" });
  const [o0, o1] = sg(30.3, 32);
  discOn("spate", "spate.out", RF, o0, o1, 6, { tone: "mid", extra: side > 0 ? Dots(G.dotsOf(RF, o1, 4.4, 6, P, { all: true }), { size: 0.38 }) : "" });
}
block("spate", "spate.bracket", planOf(RX - 8, -6, RX + 8, 6, 0.8), 20, MZ + 8, { tone: "mid", extra: Dots([at([RX - 5, 6, MZ + 4]), at([RX + 5, 6, MZ + 4]), at([RX - 5, 6, 26]), at([RX + 5, 6, 26])], { size: 0.42 }) });
const RINV = planOf(RX - 14, -19, RX + 12, 19, 1.4);
const RIZ0 = MZ + GM.motorFlangeR;
const RIZ1 = RIZ0 + 10.5;
block("spate", "spate.inverter", RINV, RIZ0, RIZ1, { tone: "hi", steps: 4, bevel: 0.6, inner: Ln(k.sideSeam(RINV, RIZ0 + 2.6, P, 4), { tone: "faint" }), extra: lidMarks(RINV, RIZ1, 1.4) + Ln(k.planOutline(planOf(RX - 10, -15, RX + 8, -2, 1.4), RIZ1, P, 3) + k.planOutline(planOf(RX - 10, 2, RX + 8, 15, 1.4), RIZ1, P, 3), { tone: "lo" }) });
const RICON = planOf(RX + 1, 3, RX + 7, 13, 0.5);
const RICZ = RIZ1 + 3.5;
block("spate", "spate.inv-connector", RICON, RIZ1, RICZ, { tone: "mid", bevel: 0.3 });

// ================================================================== ÎNCĂRCĂTORUL (pe capac, spate-dreapta) + PRIZA AC
const OBC = planOf(-100, 40, -68, 72, 1.2);
const OZ1 = PK.z1 + 9;
{
  const fins = [];
  for (let x = -96; x <= -72; x += 3) fins.push(k.planOutline(planOf(x - 0.6, 44, x + 0.6, 68, 0.5), OZ1, P, 2));
  block("incarcator", "incarcator.case", OBC, PK.z1, OZ1, { tone: "hi", steps: 4, bevel: 0.6, inner: Ln(k.sideSeam(OBC, PK.z1 + 3, P, 4), { tone: "faint" }), extra: Ln(fins.join(""), { tone: "faint" }) + Dots(k.corners(OBC, 1.6).map(([x, y]) => at([x, y, OZ1])), { size: 0.42 }) });
}
const OCON = planOf(-102.6, 50, -100, 58, 0.5);
block("incarcator", "incarcator.dc-out", OCON, PK.z1 + 2, PK.z1 + 6, { tone: "mid", bevel: 0.3 });
const OAC = planOf(-92, 62, -84, 70, 0.5);
block("incarcator", "incarcator.ac-in", OAC, OZ1, OZ1 + 2.5, { tone: "mid", bevel: 0.3 });
// priza AC (tip 2) pe un suport prins de longeronul din dreapta
const INLET_X = -88;
const IN_BR = planOf(INLET_X - 5, PK.y + 6, INLET_X + 5, PK.y + 10, 0.6);
block("incarcator", "incarcator.inlet-bracket", IN_BR, 17, 31, { tone: "mid", bevel: 0.3 });
{
  const F = YF([INLET_X, PK.y + 10, 32]);
  discOn("incarcator", "incarcator.inlet", F, 0, 3.6, 6, { tone: "hi", bevel: 0.4 });
  // priza de tip 2: 5 contacte de putere în cerc și 2 de semnal
  const pins = [0, 1, 2, 3, 4].map((i) => G.pointOf(F, 4.4, 3.2, (90 + 72 * i) * DEG)).concat([G.pointOf(F, 4.4, 1.3, 0), G.pointOf(F, 4.4, 1.3, Math.PI)]);
  discOn("incarcator", "incarcator.inlet-face", F, 3.6, 4.4, 5, { tone: "mid", extra: Ln(G.circleOf(F, 4.4, 4.3, P, 40), { tone: "lo" }) + Dots(pins.map((p) => at(p)), { size: 0.55, tone: "hi" }) });
}

// ================================================================== CABLURILE
const HVR = 0.9; // Ø18 mm: cablu HV ecranat
// 1. BDU → DC-DC (intrarea bateriei), pereche
for (const y of [9.4, 12.6]) {
  const z = DZ0 + 5.5;
  cable("cabluri", "cabluri.bdu-dcdc", [[BCON.x + BCON.w, y, z], [DIN.x, y, z]], HVR, { shells: [false, true], free: [false, true], bundle: "bdu-dcdc", group: "bat" });
}
// 2. DC-DC → unitatea spate: pe capac, prinsă cu cleme, apoi urcă la conectorul invertorului dublu; pereche
const HZ = PK.z1 + 1.55;
const yz = DZ0 + 7.5;
const CLAMPS = [];
for (const x of [80, 30, -80]) for (const y of x > -40 ? [24.4, 27.6] : [6.4, 9.6]) CLAMPS.push(clampAt("cabluri", [x, y, HZ], [1, 0, 0], HVR + 0.65, { bundle: "dcdc-spate" }));
for (const [y0, y1] of [
  [24.4, 6.4],
  [27.6, 9.6],
]) {
  const xc = RICON.x + RICON.w / 2;
  cable("cabluri", "cabluri.dcdc-spate", [[DOUT.x, y0, yz], [114, y0, yz], [102, y0, HZ], [-30, y0, HZ], [-48, y1, HZ], [-100, y1, HZ], [-108, y1, HZ], [-108, y1, RICZ + 7], [xc, y1, RICZ + 7], [xc, y1, RICZ]], HVR, { shells: [true, true], free: [true, true], bundle: "dcdc-spate", group: "bus", clamps: CLAMPS, touch: ["cabluri.clamp*"] });
}
// 3. DC-DC → unitatea față: pe sub planetara dreaptă, urcă în fața ei și intră în invertor (al DC-DC-ului)
for (const [i, y] of [
  [0, 32],
  [1, 35.2],
]) {
  const zc = FICON.z0 + 2 + i * 3.2;
  cable("dcdc", "cabluri.dcdc-fata", [[140.5, y, DZ1 + 2.5], [140.5, y, zc], [140.5, 10, zc], [FICON.x, 10, zc]], HVR, { ride: "dcdc", shells: [false, true], free: [false, true], bundle: "dcdc-fata", group: "bus" });
}
// 4. DC-DC → DC-DC auxiliar (al subansamblului aux)
cable("aux", "aux.hv-jumper", [[139, AXIN.y + AXIN.d, DZ0 + 3], [139, DAUX.y, DZ0 + 3]], 0.6, { ride: "aux", shells: [false, true], free: [false, true], group: "aux", reverse: true });
// 5. DC-DC auxiliar → bateria de 12 V (cablu de 12 V, nu HV)
cable("aux", "aux.cable12", [[STUD[0], STUD[1], STUD[2]], [STUD[0], STUD[1], 62], [128, -26, 62], [128, -26, POSTZ]], 0.6, { ride: "aux", hv: false, bend: 6.4 });
// 6. Încărcător → cutia de joncțiune a pachetului
cable("cabluri", "cabluri.obc-pachet", [[OCON.x, 54, PK.z1 + 4], [JB.x + JB.w, 54, PK.z1 + 4]], 0.7, { shells: [true, false], free: [true, false], group: "ac" });
// 7. Priza AC → încărcător (al subansamblului încărcătorului)
cable("incarcator", "incarcator.ac-cable", [[INLET_X, PK.y + 11.8, 38], [INLET_X, PK.y + 11.8, 50], [INLET_X, 66, 50], [INLET_X, 66, OZ1 + 2.5]], 0.7, { ride: "incarcator", hv: false, bend: 4 });

// ================================================================== settle + page
console.log(`geometry ${((Date.now() - T0) / 1000).toFixed(1)} s · ${R.items.length} items · ${R.solids.length} solids`);
const FAST = process.argv.includes("--fast");
A.settle(R, P, FAST ? { states: [0, 1, ...A.prefixStates(STAGGER)] } : {});
console.log(`settled ${((Date.now() - T0) / 1000).toFixed(1)} s`);
const items = R.items.slice().sort((a, b) => a.key - b.key);
const groups = items.map((item, index) => {
  const [mx, my, mz] = item.move;
  return `<g class="it" data-piece="${item.piece}"${item.ride !== item.piece ? ` data-ride="${item.ride}"` : ""} data-k="${item.key.toFixed(2)}" data-m="${f1(mx)},${f1(my)},${f1(mz)}" data-i="${index}">${item.svg}</g>`;
});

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
  spin: SPIN,
  slow: 40,
  pieces: Object.fromEntries(Object.entries(PIECES).map(([id, p]) => [id, { name: p.name, say: SAY.pieces[id] ?? "" }])),
  stagger: STAGGER,
  spring: SPRING,
  order: ORDER,
};
const LABEL_TEXT =
  "Grupul de propulsie al unei mașini electrice cu trei motoare, fără caroserie, pe un banc de asamblare cu patru plăci rotitoare: pachetul de baterie plat între roți, cu BDU-ul deasupra în față, convertorul DC-DC pe o tavă în față, alături de DC-DC-ul auxiliar și bateria de 12 V; unitatea față cu un motor YASA YM720, reductor cu roți dințate, unitate de decuplare și invertor; unitatea spate cu două motoare YM720, câte unul pe roată, cu reductoare planetare și un invertor dublu; încărcătorul de 22 kW pe capacul pachetului, cu priza AC pe longeron; cablurile HV portocalii, planetarele, brațele, fuzetele, discurile de frână și cele patru roți.";
const svg = k.figureSvg({ width: W, height: H, label: LABEL_TEXT, body: [...back, `<g class="gp-items">${groups.join("")}</g>`], className: "gp-svg" });

const PARTS = ORDER.map((id, index) => `<button type="button" class="gp-part" data-part="${id}"><span class="gp-num">${String(index + 1).padStart(2, "0")}</span>${PIECES[id].name}</button>`).join("");
const MODES = `<span class="gp-modes" role="group" aria-label="Regim">${[
  ["drive", "Tracțiune 0–100"],
  ["regen", "Frânare recuperativă"],
  ["charge", "Încărcare 22 kW"],
]
  .map(([id, label]) => `<button type="button" class="gp-mode" data-mode="${id}">${label}</button>`)
  .join("")}</span>`;
const corners = `<div class="iso-plate-corners" aria-hidden="true"><span class="iso-plate-corner" data-corner="fig">Fig. 10</span><span class="iso-plate-corner" data-corner="title">Grup de propulsie · 800 V · 3 × YM720</span><span class="iso-plate-corner" data-corner="hint"><span class="gp-hint">Treceți cu mouse-ul peste șasiu ca să-l desfaceți</span></span><span class="iso-plate-corner" data-corner="readout" data-readout>${SAY.rest}</span></div>`;
const stage = `<div class="gp-stage" tabindex="0" role="slider" aria-label="Grupul de propulsie. Treceți cu mouse-ul sau apăsați Spațiu ca să-l desfaceți; săgețile stânga și dreapta aleg subansamblurile; T pornește tracțiunea 0–100 km/h, R frânarea recuperativă, C încărcarea; Escape îl asamblează." aria-valuemin="0" aria-valuemax="${ORDER.length}" aria-valuenow="0" aria-valuetext="Asamblat, oprit">${svg}<span class="gp-live" aria-live="polite" data-live></span></div>`;
const caption =
  `Trei motoare cu flux axial YASA YM720 (${M.MOTOR.peak} kW / ${M.MOTOR.peakTorque} N·m vârf 30 s, ${M.MOTOR.mass} kg fiecare): unul în față, cu reductor 1:${M.GEAR.ratio} și o unitate de decuplare, și două în spate, câte unul pe roată, fiecare cu reductorul planetar 1:${M.GEAR.ratio} al lui, deci cuplul se poate împărți diferit între roțile spate (vectorizare). ` +
  `Pachetul ${M.PACK.s}s${M.PACK.p}p (${M.PACK.modules} module 10s31p, ${ro(M.PACK.cells)} celule ${M.PACK.cell}, ${M.PACK.vNom} V nominal, ${M.PACK.vMin}–${M.PACK.vMax} V, ${M.PACK.ah} Ah, ${ro(M.PACK.kwh, 1)} kWh, ${ro(M.PACK.cellsKg, 1)} kg de celule, ${M.PACK.massRange[0]}–${M.PACK.massRange[1]} kg cu carcasa) stă sub podea între roți; BDU-ul de deasupra are ${M.BDU.contactors} contactoare principale, releu și rezistor de preîncărcare de ${M.BDU.prechargeOhm} Ω, pirosiguranța ${M.BDU.pyro} (${ro(M.BDU.pyroV)} V, se deschide în ≈ ${M.BDU.pyroMs} ms), siguranța ${M.BDU.fuse} (${ro(M.BDU.fuseV)} V c.c., ${M.BDU.fuseA} A, ${M.BDU.fuseKA} kA), șuntul ${M.BDU.shunt} de ${ro(M.BDU.shuntA)} A, priza de service (MSD) și BMS-ul master cu ${M.BDU.bms.split("+ ")[1]}. ` +
  `Convertorul DC-DC bidirecțional cu ${M.DCDC.phases} faze intercalate (${M.DCDC.phases} × ${M.DCDC.module.replace("Wolfspeed ", "")}, ${M.DCDC.phases} × ${ro(M.DCDC.L, 1)} µH, DC-link ${ro(M.DCDC.C, 2)} mF, ${M.DCDC.fs} kHz) ridică ${M.PACK.vMin}–${M.PACK.vMax} V la ${M.DCDC.bus} V (D = 1 − U_bat/U_dc = ${ro(M.dutyOf(M.PACK.vNom), 3)} la ${M.PACK.vNom} V) și întoarce energia la frânare. ` +
  `Necesarul maxim, ${ro(M.pAxleMax() / 1000, 1)} kW la axele motoarelor (P2, limitat de aderență la 100 km/h), împărțit la trei dă limita de ${ro(M.MOTOR.limit, 1)} kW pe motor; cu ea modelul de aici face 0–100 km/h în ${ro(SAY.t100, 2)} s (simularea B: 3,71 s; P2: 3,66 s). La frânarea din P3 (${ro(M.BRAKE.a, 3)} m/s²) motoarele preiau ${ro(M.BRAKE.fEl / 1000, 2)} kN din ${ro(M.BRAKE.fP3 / 1000, 2)} kN (${ro((M.BRAKE.fEl / M.BRAKE.fP3) * 100, 1)} %, ${ro(M.MOTOR.tRec, 1)} N·m pe motor), restul frânele mecanice. ` +
  `Încărcătorul de ${M.CHARGER.power} kW (PFC ${M.CHARGER.pfc} V + coborâtor) dă CC ${ro(M.CHARGER.icc, 2)} A până la ${M.CHARGER.vcv} V, apoi CV până la ${ro(M.CHARGER.icut, 2)} A: ${M.CHARGER.socFrom} → 100 % în ${ro(M.CHARGER.hours, 2)} h. DC-DC-ul auxiliar (${ro(M.AUX.pMin, 1)}–${ro(M.AUX.pMax, 1)} kW, ${M.AUX.vIn[0]}–${M.AUX.vIn[1]} V) încarcă bateria de 12 V. ` +
  `Ampatament ${ro(M.CAR.wheelbase)} mm (${M.CAR.ref}), masa de proiectare ${ro(M.CAR.mass, 1)} kg, anvelope 265/35 R21 față și 305/30 R21 spate, raza dinamică ${ro(M.CAR.rDyn, 2)} m. Ecartamentele, garda la sol, cutiile convertoarelor, șasiul și traseele cablurilor nu sunt publicate: sunt alese plauzibil. Semnele de pe roți se rotesc de ${DATA.slow} de ori mai încet decât roțile.`;
const KEYS = [
  { mark: "lit", label: "Subansamblul ales" },
  { mark: "raised", label: "Cabluri HV (portocalii), cu sensul puterii" },
  { mark: "flat", label: `Pachet ${ro(M.PACK.kwh, 1)} kWh · DC-DC ${M.DCDC.bus} V · 3 × ${ro(M.MOTOR.limit, 1)} kW` },
];
const keysHtml = `<span class="iso-keys">${KEYS.map((key) => `<span class="iso-key"><svg class="iso-swatch" data-mark="${key.mark}" viewBox="0 0 16 10" aria-hidden="true">${key.mark === "flat" ? `<path d="M2 6.5 8 3.5 14 6.5 8 9.5Z"/>` : `<path d="M2 4.5 8 1.5 14 4.5 14 6 8 9 2 6Z"/><path class="iso-swatch-crease" d="M2 4.5 8 7.5 14 4.5"/>`}</svg>${key.label}</span>`).join("")}</span>`;
const body = `<figure class="iso-figure gp"><div class="iso-plate">${corners}${stage}${MODES}</div><figcaption class="iso-legend"><span class="gp-parts">${PARTS}</span>${keysHtml}<span class="iso-caption">${caption}</span></figcaption></figure>`;

const CSS = readFileSync(join(HERE, "grup.css"), "utf8");
const MODEL_SRC = readFileSync(join(HERE, "model.mjs"), "utf8").replace(/^export /gm, "");
const LIVE = readFileSync(join(HERE, "live.js"), "utf8").replace("__DATA__", JSON.stringify(DATA));
const page = k.pageHtml({ title: "Grupul de propulsie", theme: THEME, body: `<style>${CSS}</style>${body}`, script: kitScript() + "\n" + MODEL_SRC + "\n" + LIVE, width: 1140 }).replace('<html lang="en">', '<html lang="ro">');
const name = THEME === "light" ? "grup-propulsie-light.html" : "grup-propulsie.html";
writeFileSync(join(HERE, name), page);
console.log("wrote", name, `${(page.length / 1024).toFixed(0)} KB`, `${items.length} items`, `${R.solids.length} solids`, `${ROUTES.length} cables`, `${((Date.now() - T0) / 1000).toFixed(1)} s`);

A.auditOrExit(R, P, {});
