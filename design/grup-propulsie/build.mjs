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
import { kitScript, modelScript } from "../scripts/inline-kit.mjs";
import { REZ, potriveste } from "../kit/rezultate.mjs";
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
  rotiD: { name: "", move: [0, 42, 4] },
  rotiS: { name: "", move: [0, -42, 4] },
  fata: { name: `Unitatea față: YM720 + 1:${M.GEAR.ratio} + invertor + DCU`, move: [72, 0, 24] },
  spate: { name: `Unitatea spate: 2 × YM720 + 2 × 1:${M.GEAR.ratio} + 2 invertoare`, move: [-72, 0, 8] },
  dcdc: { name: `Convertorul DC-DC ${M.DCDC.phases} faze → ${M.DCDC.bus} V`, move: [0, -10, 40] },
  bduCapac: { name: "", move: [0, 0, 32] },
  bdu: { name: "BDU: contactoare, preîncărcare, pirosiguranță, siguranță, șunt", move: [0, 0, 0] },
  incarcator: { name: `Încărcătorul de ${ro(M.CHARGER.power)} kW + priza AC`, move: [0, 36, 84] },
  aux: { name: "DC-DC auxiliar + bateria de 12 V", move: [40, 0, 4] },
  baterie: { name: `Pachetul ${M.PACK.s}s${M.PACK.p}p (${ro(M.PACK.kwh)} kWh)`, move: [0, 0, 0] },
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
// Încadrarea: placa bancului și roțile la repaus, plus o rezervă simetrică deasupra; poziția desfăcută
// folosește și marginea de sus a cardului (plăcuța are 52 px de umplutură deasupra desenului).
const P = k.fitProjection(
  [...k.boxCorners(PLATE, -24, 0), ...box3(-190, -110, 0, -114, -70, 62), ...box3(114, 70, 0, 190, 110, 62), ...box3(-262, -160, 0, 262, 160, 30)],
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
const TRAY = planOf(126, -48, 138, 48, 1); // traversa din față (sub urcarea cablurilor spre unitatea față)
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
  const disc = [yi - 5.4, yi - 1.6]; // discul de 38 mm; între el și jantă rămâne loc pentru degetul etrierului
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
  const faceS = sd[1]; // fața dinspre +y (cea văzută la roțile din stânga)
  // butucul roții: flanșa pe care stau discul și janta (legătura dintre fuzetă, disc și roată)
  const hb = s > 0 ? [disc[1], yi] : [-yi, -disc[1]];
  discOn("sasiu", "sasiu.hub", F, hb[0], hb[1], 8.2, { tone: "mid", owner: own });
  discOn("sasiu", "sasiu.brake-disc", F, sd[0], sd[1], 19, { tone: "hi", owner: own, extra: Dots(G.dotsOf(F, faceS, 16.5, 24, P, { all: true }), { size: 0.34, tone: "lo" }) + Ln(G.circleOf(F, faceS, 12, P), { tone: "faint" }) });
  // etrierul flotant încalecă marginea discului, sus-spate (118°–152° de la +x): corpul cu pistoane pe partea
  // interioară, puntea peste margine (r ≥ 19,5) și degetul pe partea exterioară; fanta lasă discul să treacă.
  // Un suport îl prinde de fuzetă.
  const pol = (r, a) => [r * Math.cos(a * DEG), r * Math.sin(a * DEG)];
  const arc = (r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => pol(r, a0 + ((a1 - a0) * i) / n));
  const yr = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
  const body = [pol(13.5, 118), ...arc(21.6, 118, 152, 4), pol(13.5, 152)];
  const [b0, b1] = yr(disc[0] - 2.6, disc[0] - 0.1);
  prismOn("sasiu", "sasiu.caliper", F, body, b0, b1, { tone: "hi", owner: own, extra: s < 0 ? Dots([at(G.pointOf(F, b1, 17.6, 128 * DEG)), at(G.pointOf(F, b1, 17.6, 142 * DEG))], { size: 0.4 }) : "" });
  const [g0, g1] = yr(disc[0] - 0.1, yi - 1.5);
  prismOn("sasiu", "sasiu.caliper-bridge", F, [pol(20.2, 120), ...arc(21.6, 120, 150, 4), pol(20.2, 150)], g0, g1, { tone: "hi", owner: own });
  const [f0, f1] = yr(yi - 1.5, yi - 0.4);
  prismOn("sasiu", "sasiu.caliper-finger", F, [pol(15, 122), ...arc(21.6, 122, 148, 4), pol(15, 148)], f0, f1, { tone: "hi", owner: own });
  const mid = [(pol(13.5, 118)[0] + pol(13.5, 152)[0]) / 2, (pol(13.5, 118)[1] + pol(13.5, 152)[1]) / 2];
  prismOn("sasiu", "sasiu.caliper-bracket", F, [[-5, 5.5], [-5, 11.6], pol(13.5, 118), mid], b0, b1, { tone: "mid", owner: own, extra: s < 0 ? Dots([at([w.x - 6.4, b1, ZW + 9.6])], { size: 0.4 }) : "" });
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
// Jantele de 21": pe fața exterioară (roțile din dreapta, dinspre cititor) un butuc cu 5 piulițe, 5 spițe duble cu
// volum (fața frontală + flancurile, redesenate de pagină cât se rotește roata) pe fundul întunecat al jantei și
// buza jantei. Aceeași funcție (spokeGeom) desenează spițele aici și în pagină.
const HW = (t) => t.w / 2;
const SPIN = [];
const RIM = { lip: 2.4, depth: 1.0, hub: 7.6, hubH: 1.4, cap: 3.2, nut: 4.9, nutR: 0.85, spokeH: 0.8, r0: 6.2 };
const hull2 = (points) => {
  const p = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper = [];
  for (const q of p.reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
};
const poly2 = (pts) => "M" + pts.map((p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join("L") + "Z";
// spița i (0..9) la unghiul de bază `base`: { hull, front } ca trasee pe ecran
function spokeGeom(S, base, i) {
  const pair = Math.floor(i / 2);
  const side = i % 2 ? 1 : -1;
  const a = base + (pair / 5) * Math.PI * 2;
  const ah = a + side * 0.17;
  const am = a + side * 0.115;
  const h = [S.r0 * Math.cos(ah), S.r0 * Math.sin(ah)];
  const m = [S.r1 * Math.cos(am), S.r1 * Math.sin(am)];
  const dl = Math.hypot(m[0] - h[0], m[1] - h[1]);
  const n = [-(m[1] - h[1]) / dl, (m[0] - h[0]) / dl];
  const plane = [
    [h[0] + n[0] * 1.0, h[1] + n[1] * 1.0],
    [m[0] + n[0] * 0.75, m[1] + n[1] * 0.75],
    [m[0] - n[0] * 0.75, m[1] - n[1] * 0.75],
    [h[0] - n[0] * 1.0, h[1] - n[1] * 1.0],
  ];
  const scr = (q, d) => [S.c[0] + S.U[0] * q[0] + S.Z[0] * q[1] + S.A[0] * d, S.c[1] + S.U[1] * q[0] + S.Z[1] * q[1] + S.A[1] * d];
  const back = plane.map((q) => scr(q, 0));
  const front = plane.map((q) => scr(q, S.h));
  return { hull: poly2(hull2([...back, ...front])), front: poly2(front) };
}
// piulița j: inelul (elipsă) și centrul
function nutGeom(S, base, j) {
  const a = base + Math.PI / 5 + (j / 5) * Math.PI * 2;
  const q = [S.nut * Math.cos(a), S.nut * Math.sin(a)];
  const at2 = (u, v) => [S.c[0] + S.U[0] * u + S.Z[0] * v + S.A[0] * S.hubH, S.c[1] + S.U[1] * u + S.Z[1] * v + S.A[1] * S.hubH];
  const ring = Array.from({ length: 14 }, (_, t) => at2(q[0] + S.nutR * Math.cos((t / 14) * Math.PI * 2), q[1] + S.nutR * Math.sin((t / 14) * Math.PI * 2)));
  return { ring: poly2(ring), dot: at2(q[0], q[1]) };
}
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
  const tyre = S(paths, { tone: "hi", inner: Ln(grooves, { tone: "faint" }) });
  if (s > 0) {
    // fața exterioară: fundul jantei, spițele, buza, butucul, piulițele, capacul
    const face = hw;
    const rLip = rIn - RIM.lip;
    const O = at(G.pointOf(F, face, 0, 0));
    const U = G.sub3(at(G.pointOf(F, face, 1, 0)), O);
    const Z = G.sub3(at(G.pointOf(F, face, 1, Math.PI / 2)), O);
    const Ax = G.sub3(at(G.pointOf(F, face + 1, 0, 0)), O);
    const flip = w.x > 0 ? 0.4 : 1.1;
    const SP = { c: O, U: [U[0], U[1]], Z: [Z[0], Z[1]], A: [Ax[0], Ax[1]], r0: RIM.r0, r1: rLip, h: RIM.spokeH, nut: RIM.nut, nutR: RIM.nutR, hubH: RIM.hubH, flip };
    const wi = SPIN.length;
    const spokes = Array.from({ length: 10 }, (_, i) => {
      const g = spokeGeom(SP, flip, i);
      return `<g class="iso-solid gp-spoke" data-w="${wi}" data-i="${i}"><path class="iso-fill" d="${g.hull}"/><path class="iso-shade" data-shade="1" d="${g.hull}"/><path class="iso-top" d="${g.front}"/><path class="iso-line iso-edge" data-tone="mid" d="${g.hull}${g.front}"/></g>`;
    }).join("");
    const nuts = Array.from({ length: 5 }, (_, j) => nutGeom(SP, flip, j));
    const well = voidOf(F, face, rLip + 0.05);
    const lip = S(G.ringBand(face, face + RIM.depth, rLip, rIn - 0.3, F, P, { hole: [face + RIM.depth, rLip] }), { tone: "mid", inner: Ln(G.circleOf(F, face + RIM.depth, rIn - 1.3, P, 96), { tone: "faint" }) });
    const hub = S(G.disc(face, face + RIM.hubH, RIM.hub, F, P, { bevel: 0.25 }), { tone: "mid" });
    const nutSvg = `<g class="gp-nuts" data-w="${wi}">${nuts.map((g) => `<path class="iso-line gp-nut" data-tone="lo" d="${g.ring}"/>`).join("")}<g class="iso-dots" data-tone="hi">${nuts.map((g) => `<circle r=".42" cx="${g.dot[0].toFixed(2)}" cy="${g.dot[1].toFixed(2)}"/>`).join("")}</g></g>`;
    const cap = S(G.disc(face + RIM.hubH, face + RIM.hubH + 0.6, RIM.cap, F, P, { bevel: 0.2 }), { tone: "hi", inner: Ln(G.circleOf(F, face + RIM.hubH + 0.6, 1.4, P, 24), { tone: "faint" }) });
    SPIN.push(SP);
    const shapes = [shape, record(A.ring(F, face, face + RIM.depth, rLip, rIn - 0.3, meta(id, `${id}.lip`))), record(A.disc(F, face, face + RIM.hubH, RIM.hub, meta(id, `${id}.hub`))), record(A.disc(F, face + RIM.hubH, face + RIM.hubH + 0.6, RIM.cap, meta(id, `${id}.cap`)))];
    put("roti", F.o, tyre + well + `<g class="gp-spin">${spokes}</g>` + lip + hub + nutSvg + cap, shapes, { ride: w.ride, name: id });
  } else {
    // fața interioară: butucul cu cele 5 prezoane, spre disc
    const face = hw; // la roțile din stânga, +y e fața interioară
    const extra = Ln(G.circleOf(F, face, rIn - 0.6, P, 96), { tone: "lo" }) + Ln(G.circleOf(F, face, 8, P, 40), { tone: "faint" }) + Dots(G.dotsOf(F, face, 7.5, 5, P, { all: true }), { size: 0.5, tone: "mid" });
    put("roti", F.o, tyre + extra, [shape], { ride: w.ride, name: id });
  }
}

// ================================================================== PACHETUL DE BATERIE (static)
const PACK_PLAN = planOf(PK.x0, -PK.y, PK.x1, PK.y, 2.5);
const LID_Z = 23.8;
// rândul din față, partea dreaptă (y < 0): locașul celui de-al 20-lea modul e ocupat de BDU (ca în fig. 6)
const ROW_X = (i) => PK.x0 + 6 + i * 22.4;
{
  const seam = Ln(k.sideSeam(PACK_PLAN, 18, P, 6), { tone: "faint" });
  const ribs = [-70, -35, 0, 35, 70].map((x) => k.segment([x, PK.y, PK.z0], [x, PK.y, LID_Z], P)).join("");
  block("baterie", "baterie.tray", PACK_PLAN, PK.z0, LID_Z, { tone: "mid", steps: 6, bevel: 0.4, inner: seam + Ln(ribs, { tone: "faint" }) });
  // capacul: 10 rânduri × 2 locașuri = 19 module + BDU → 19 nervuri ștanțate, șuruburi pe margine
  const rows = [];
  for (let i = 0; i < 10; i++) {
    const x0 = ROW_X(i);
    if (i !== 9) rows.push(k.planOutline(planOf(x0 + 2, -78, x0 + 18, -6, 3), PK.z1, P, 4));
    rows.push(k.planOutline(planOf(x0 + 2, 6, x0 + 18, 78, 3), PK.z1, P, 4));
  }
  const edge = [];
  for (let x = PK.x0 + 4; x <= PK.x1 - 4; x += 13) edge.push(at([x, PK.y - 2, PK.z1]), at([x, -PK.y + 2, PK.z1]));
  for (let y = -PK.y + 12; y <= PK.y - 12; y += 13) edge.push(at([PK.x0 + 2, y, PK.z1]), at([PK.x1 - 2, y, PK.z1]));
  block("baterie", "baterie.lid", PACK_PLAN, LID_Z, PK.z1, { tone: "hi", steps: 6, bevel: 0.8, extra: Ln(rows.join(""), { tone: "faint" }) + Dots(edge, { size: 0.36 }) + Ln(k.planOutline(k.insetPlan(PACK_PLAN, 4), PK.z1, P, 6), { tone: "lo" }) });
}
// capacul canalului din mijloc: sub el trec lanțul daisy izolat (BQ79600 → 19 plăci slave) și bara HV
const CHAN = planOf(-108, -3, 48, 3, 1.2);
block("baterie", "baterie.chain-cover", CHAN, PK.z1, PK.z1 + 0.8, { tone: "mid", bevel: 0.2, extra: Dots([-100, -60, -20, 20, 42].map((x) => at([x, 0, PK.z1 + 0.8])), { size: 0.36 }) + Ln(k.planOutline(k.insetPlan(CHAN, 0.9), PK.z1 + 0.8, P, 3), { tone: "faint" }) });
// plăcuța de avertizare HV pe capac (trei rânduri de text, un triunghi)
const WARN = planOf(58, 46, 82, 66, 1);
block("baterie", "baterie.warning", WARN, PK.z1, PK.z1 + 0.4, { tone: "mid", bevel: 0.1, extra: Ln([0, 1, 2].map((row) => k.lineOnTop([WARN.x + 10, WARN.y + 5 + row * 4.4], [WARN.x + 10 + [11, 8, 10][row], WARN.y + 5 + row * 4.4], PK.z1 + 0.4, P)).join(""), { tone: "lo", free: true }) + Ln(k.pathOf([at([WARN.x + 3, WARN.y + 13, PK.z1 + 0.4]), at([WARN.x + 8, WARN.y + 10, PK.z1 + 0.4]), at([WARN.x + 3, WARN.y + 7, PK.z1 + 0.4])], true), { tone: "lo" }) });
// punctele de ridicare din colțurile capacului
for (const [x, y] of [[-110, -78], [-110, 78], [110, 78], [110, -78]]) {
  const F = ZF([x, y, PK.z1]);
  turned("baterie", "baterie.lift-eye", F, [[0, 2.2], [0.8, 2.2], [0.8, 1.5], [1.6, 1.5], [1.6, 0]], { tone: "mid", extra: voidOf(F, 1.6, 0.7) });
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
// supapa de aerisire pe peretele din spate
{
  const F = XF([PK.x0, 30, 18]);
  discOn("baterie", "baterie.vent", F, -1.6, 0, 3, { tone: "hi", extra: Ln(G.circleOf(F, -1.6, 1.6, P, 16), { tone: "faint" }) });
}
// cutia de joncțiune din spate (intrarea încărcătorului): în pachet e legată după contactoarele principale ale BDU
const JB = planOf(-116, 48, -110, 60, 0.6);
block("baterie", "baterie.junction", JB, PK.z1, PK.z1 + 6, { tone: "mid", extra: lidMarks(JB, PK.z1 + 6, 0.8) });

// ================================================================== BDU (pe capac, în locașul modulului 20)
const BDU = planOf(86, -33, 114, -5, 1.2);
const BZ = PK.z1;
block("bdu", "bdu.floor", BDU, BZ, BZ + 1, { tone: "lo", bevel: 0.2 });
const WALL = 0.9;
const BTOP = BZ + 9;
block("bdu", "bdu.wall-back", planOf(BDU.x, BDU.y, BDU.x + WALL, BDU.y + BDU.d, 0.3), BZ + 1, BTOP, { tone: "mid", bevel: 0 });
block("bdu", "bdu.wall-left", planOf(BDU.x + WALL, BDU.y, BDU.x + BDU.w - WALL, BDU.y + WALL, 0.3), BZ + 1, BTOP, { tone: "mid", bevel: 0 });
block("bdu", "bdu.wall-right", planOf(BDU.x + WALL, BDU.y + BDU.d - WALL, BDU.x + BDU.w - WALL, BDU.y + BDU.d, 0.3), BZ + 1, BTOP, { tone: "mid", bevel: 0, extra: Dots([0.2, 0.5, 0.8].map((f) => at([BDU.x + BDU.w * f, BDU.y + BDU.d, BZ + 5])), { size: 0.4 }) });
block("bdu", "bdu.wall-front", planOf(BDU.x + BDU.w - WALL, BDU.y, BDU.x + BDU.w, BDU.y + BDU.d, 0.3), BZ + 1, BTOP, { tone: "mid", bevel: 0 });
// Calea de putere (de la fața din față spre spate, unde iese spre DC-DC): intrarea din pachet (+, −) → pirosiguranța
// → siguranța → contactorul + → ieșirea +; − → contactorul − → șuntul → ieșirea −; releul și rezistorul de
// preîncărcare ocolesc contactorul +. mx oglindește cotele în lungul BDU-ului (86 ↔ 114).
const mx = (x) => 200 - x;
const pl = (x0, y0, x1, y1, r = 0.2) => planOf(mx(x0), y0, mx(x1), y1, r);
const BF = BZ + 1;
const BB = 0.6; // grosimea barelor
const bar = (name, x0, y0, x1, y1) => block("bdu", name, pl(x0, y0, x1, y1), BF, BF + BB, { tone: "hi", bevel: 0, steps: 2 });
const POS = -9.5;
const NEG = -28.5;
for (const [y, tag] of [
  [POS, "pos"],
  [NEG, "neg"],
]) turned("bdu", `bdu.entry-${tag}`, ZF([mx(88.6), y, BF]), [[0, 1.3], [1.2, 1.3], [1.2, 0.8], [2.2, 0.8], [2.2, 0]], { tone: "mid", extra: Dots([at([mx(88.6), y, BF + 2.2])], { size: 0.4, tone: "lo" }) });
bar("bdu.bar", 89.9, POS - 0.8, 91.3, POS + 0.8);
turned("bdu", "bdu.pyro", ZF([mx(93.5), POS, BF]), [[0, 2.2], [4.6, 2.2], [5.4, 1.4], [5.4, 0]], { tone: "hi", extra: Dots([at([mx(93.5), POS, BF + 5.4])], { size: 0.5, tone: "lo" }) });
bar("bdu.bar", 95.7, POS - 0.8, 97, POS + 0.8);
{
  const F = XF([mx(105.2), POS, BF + 2.2]);
  turned("bdu", "bdu.fuse", F, [[0, 1.4], [1.2, 2.2], [7, 2.2], [8.2, 1.4]], { tone: "hi", inner: Ln(G.arcOf(F, 2.2, 2.2, P) + G.arcOf(F, 6, 2.2, P), { tone: "faint" }) });
}
const CPOS = [109, -11.2];
const CNEG = [95, -27.2];
bar("bdu.bar", 105.2, POS - 0.8, CPOS[0] - 3.45, POS + 0.8);
for (const [[x, y], tag] of [
  [CPOS, "pos"],
  [CNEG, "neg"],
]) {
  const F = ZF([mx(x), y, BF]);
  turned("bdu", `bdu.contactor-${tag}`, F, [[0, 3.4], [1.2, 3.4], [1.2, 2.9], [6.2, 2.9], [6.8, 2.2], [6.8, 0]], { tone: "hi", inner: Ln(G.arcOf(F, 3.8, 2.9, P), { tone: "faint" }), extra: Dots(G.dotsOf(F, 6.8, 1.3, 2, P, { all: true }), { size: 0.45, tone: "lo" }) });
}
// ieșirea +: de la contactorul + la conectorul de pe peretele din spate (y = −18,4)
bar("bdu.bar", CPOS[0] - 0.8, -19.2, CPOS[0] + 0.8, CPOS[1] - 3.45);
bar("bdu.bar", CPOS[0] + 0.8, -19.2, BDU.x + BDU.w - WALL, -17.6);
// −: intrarea → contactorul − → șuntul → ieșirea − (y = −21,6)
bar("bdu.bar", 89.9, NEG - 0.8, CNEG[0] - 3.5, NEG + 0.8);
bar("bdu.bar", CNEG[0] + 3.5, NEG - 0.8, 100, NEG + 0.8);
block("bdu", "bdu.shunt", pl(100, NEG - 1.8, 107, NEG + 1.8, 0.4), BF, BF + 2.2, { tone: "hi", extra: Dots([at([mx(101.2), NEG, BF + 2.2]), at([mx(105.8), NEG, BF + 2.2])], { size: 0.5, tone: "lo" }) + Ln(k.lineOnTop([mx(102.6), NEG - 1.8], [mx(102.6), NEG + 1.8], BF + 2.2, P) + k.lineOnTop([mx(104.4), NEG - 1.8], [mx(104.4), NEG + 1.8], BF + 2.2, P), { tone: "faint" }) });
bar("bdu.bar", 107, NEG - 0.8, 111.6, NEG + 0.8);
bar("bdu.bar", 110, NEG + 0.8, 111.6, -21.6 + 0.8);
bar("bdu.bar", 111.6, -22.4, BDU.x + BDU.w - WALL, -20.8);
// preîncărcarea: releu + rezistor de 50 Ω, în paralel cu contactorul +
block("bdu", "bdu.precharge-relay", pl(99.5, -16.6, 103.5, -13, 0.4), BF, BF + 4, { tone: "hi", extra: Dots([at([mx(101.5), -14.8, BF + 4])], { size: 0.4, tone: "lo" }) });
block("bdu", "bdu.precharge-r", pl(97.6, -21.6, 104.6, -18.2, 0.4), BF, BF + 2, { tone: "mid", extra: Ln([0, 1, 2, 3, 4].map((i) => k.lineOnTop([mx(98.6 + i * 1.25), -21.6], [mx(98.6 + i * 1.25), -18.2], BF + 2, P)).join(""), { tone: "faint" }) });
// BMS master + puntea BQ79600 (lanțul daisy intră prin capac)
block("bdu", "bdu.bms", pl(87.6, -22.6, 95.6, -13.2, 0.4), BF, BF + 0.8, { tone: "mid", bevel: 0, extra: S(k.slabOf(pl(89, -21.4, 92.6, -17.8, 0.3), BF + 0.8, 0.8, P, 2), { tone: "hi" }) + S(k.slabOf(pl(93, -17, 94.8, -14.8, 0.3), BF + 0.8, 0.6, P, 2), { tone: "hi" }) + S(k.slabOf(pl(88.4, -15.6, 91.2, -13.8, 0.3), BF + 0.8, 1.2, P, 2), { tone: "mid" }) + Dots(k.dotGrid(mx(94.5), -22, 2, 3, 1.1, BF + 0.8, P), { size: 0.3, tone: "lo" }) });
// capacul BDU cu priza de service (MSD)
const BCAP = planOf(BDU.x, BDU.y, BDU.x + BDU.w, BDU.y + BDU.d, 1.2);
block("bdu", "bdu.cover", BCAP, BTOP, BTOP + 1.2, { tone: "hi", ride: "bduCapac", bevel: 0.5, extra: lidMarks(BCAP, BTOP + 1.2, 1.2) });
block("bdu", "bdu.msd", pl(90, -30, 98, -22, 0.8), BTOP + 1.2, BTOP + 3.4, { tone: "mid", ride: "bduCapac", extra: S(k.slabOf(pl(91.5, -28.5, 96.5, -23.5, 0.6), BTOP + 3.4, 1.2, P, 2, 0.2), { tone: "hi" }) });
// conectorul HV de ieșire (spre DC-DC) pe peretele din spate
const CZ = 31.8; // înălțimea perechii BDU → DC-DC
const BCON = planOf(BDU.x - 2.6, -24, BDU.x, -16, 0.5);
block("bdu", "bdu.hv-connector", BCON, CZ - 2.5, CZ + 2.5, { tone: "mid", bevel: 0.3 });

// ================================================================== DC-DC (pe capacul pachetului, în spatele BDU)
// 4 module SiC CAB760M12HM3 în rând, 4 bobine de 107 µH, condensatorul DC-link de 1,78 mF; carcasa e aleasă.
const DC = planOf(54, -44, 74, -6, 1.4);
const DZ0 = PK.z1;
const DZ1 = DZ0 + 11;
const PH = [-39.5, -32.5, -25.5, -18.5]; // y-ul celor 4 faze
block("dcdc", "dcdc.case", DC, DZ0, DZ1, { tone: "hi", steps: 4, bevel: 0.6, inner: Ln(k.sideSeam(DC, DZ0 + 3, P, 4), { tone: "faint" }), extra: Dots(k.corners(DC, 1.6).map(([x, y]) => at([x, y, DZ1])), { size: 0.42 }) });
PH.forEach((y) => {
  const F = ZF([DC.x + 4.4, y, DZ1]);
  turned("dcdc", "dcdc.inductor", F, [[0, 2.7], [2.2, 2.7], [2.2, 2.2], [2.8, 2.2], [2.8, 0]], { tone: "mid", extra: Ln(G.circleOf(F, 2.8, 1.1, P, 18), { tone: "faint" }) });
  const mod = planOf(DC.x + 9, y - 2.4, DC.x + 17.4, y + 2.4, 0.5);
  block("dcdc", "dcdc.sic", mod, DZ1, DZ1 + 1.4, { tone: "hi", bevel: 0.25, extra: Dots([at([DC.x + 10.4, y, DZ1 + 1.4]), at([DC.x + 16, y, DZ1 + 1.4])], { size: 0.42, tone: "lo" }) + Ln(k.lineOnTop([DC.x + 11.8, y - 2.4], [DC.x + 11.8, y + 2.4], DZ1 + 1.4, P) + k.lineOnTop([DC.x + 14.6, y - 2.4], [DC.x + 14.6, y + 2.4], DZ1 + 1.4, P), { tone: "faint" }) });
});
{
  const F = ZF([DC.x + 5, -11, DZ1]);
  turned("dcdc", "dcdc.dclink", F, [[0, 2.6], [4.4, 2.6, 1], [4.8, 2.4, 1], [5, 2, 1], [5, 0]], { tone: "hi", extra: Ln(G.circleOf(F, 5, 1.2, P, 18), { tone: "faint" }) + Ln(G.arcOf(F, 1.2, 2.6, P), { tone: "faint" }) });
}
// conectoarele: intrarea de la BDU și alimentarea DC-DC-ului auxiliar pe fața din față, ieșirea spre spate pe fața
// din spate, ieșirea spre față pe flancul stâng
const DIN = planOf(DC.x + DC.w, -24, DC.x + DC.w + 2.6, -16, 0.5);
block("dcdc", "dcdc.in", DIN, CZ - 2.5, CZ + 2.5, { tone: "mid", bevel: 0.3 });
const DOUT = planOf(DC.x - 2.6, -42.6, DC.x, -35.4, 0.5);
block("dcdc", "dcdc.out-rear", DOUT, DZ0 + 5, DZ0 + 10, { tone: "mid", bevel: 0.3 });
const HZ = PK.z1 + 1.55; // cablurile HV care stau pe capac (clemele lor ating capacul)
const DFRONT = planOf(DC.x + 9, DC.y + DC.d, DC.x + 17, DC.y + DC.d + 2.6, 0.5);
block("dcdc", "dcdc.out-front", DFRONT, PK.z1, HZ + 1.55, { tone: "mid", bevel: 0.3 });
const AUXZ = PK.z1 + 1.4; // cablul spre DC-DC-ul auxiliar (clemele lui ating capacul)
const DAUX = planOf(DC.x + DC.w, -42, DC.x + DC.w + 2.6, -38, 0.3);
block("dcdc", "dcdc.out-aux", DAUX, PK.z1, AUXZ + 1.4, { tone: "mid", bevel: 0.2 });

// ================================================================== AUX: DC-DC auxiliar + bateria de 12 V (în față, dreapta)
const TRAYA = planOf(194, -48, 222, -12, 1);
block("sasiu", "sasiu.tray-aux", TRAYA, RAIL.z1, RAIL.z1 + 1.2, { tone: "mid", bevel: 0.3, extra: Dots(k.corners(TRAYA, 1.8).map(([x, y]) => at([x, y, RAIL.z1 + 1.2])), { size: 0.4 }) });
const AZ0 = RAIL.z1 + 1.2;
const AX = planOf(197, -24, 211, -14, 1);
const AXZ = AZ0 + 10;
block("aux", "aux.case", AX, AZ0, AXZ, { tone: "hi", bevel: 0.5, inner: Ln(k.sideSeam(AX, AZ0 + 2.5, P, 3), { tone: "faint" }), extra: lidMarks(AX, AXZ, 1) });
const AXIN = planOf(194.6, -22, 197, -18, 0.3);
block("aux", "aux.hv-in", AXIN, AUXZ - 1.4, AUXZ + 1.4, { tone: "mid", bevel: 0.2 });
// ieșirea de 12 V: un bolț pe fața din față a cutiei (+x)
const STUD = [AX.x + AX.w + 1.6, -19, AZ0 + 6.5];
turned("aux", "aux.stud", XF([AX.x + AX.w, STUD[1], STUD[2]]), [[0, 1.3], [0.8, 1.3], [0.8, 0.8], [1.6, 0.8], [1.6, 0]], { tone: "mid" });
const B12 = planOf(197, -46, 219, -29, 1);
const B12Z = AZ0 + 11;
block("aux", "aux.battery", B12, AZ0, B12Z, { tone: "hi", steps: 3, bevel: 0.6, inner: Ln(k.sideSeam(B12, AZ0 + 8, P, 3), { tone: "faint" }), extra: Ln(k.planOutline(k.insetPlan(B12, 1.6), B12Z, P, 3), { tone: "faint" }) });
const POSTZ = B12Z + 2.4;
for (const x of [207.5, 214]) turned("aux", "aux.post", ZF([x, -33, B12Z]), [[0, 1.4], [1.6, 1.4], [1.6, 0.9], [2.4, 0.9], [2.4, 0]], { tone: "mid" });
// borna laterală + a bateriei (baterie cu borne duble), pe fața dinspre cutia DC-DC-ului auxiliar
const SIDE12 = [215.5, B12.y + B12.d, STUD[2]];
turned("aux", "aux.side-post", YF(SIDE12), [[0, 1.5], [0.6, 1.5], [0.6, 0.9], [1.4, 0.9], [1.4, 0]], { tone: "mid" });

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
// Cele două invertoare, câte unul pe motor, pe o placă între pachet și motoare. Fiecare are carcasa lui, capacul
// lui și cele trei borne de fază (U, V, W) spre motorul lui; circuitul de 800 V intră în invertorul din dreapta și
// trece în cel din stânga printr-o punte de bare DC.
const IPLATE = planOf(-134, -48, -119, 48, 0.6);
block("sasiu", "sasiu.inv-plate", IPLATE, RAIL.z1, RAIL.z1 + 1.4, { tone: "mid", bevel: 0.3, extra: Dots([-44, -30, 30, 44].map((y) => at([-126.5, y, RAIL.z1 + 1.4])), { size: 0.4 }) });
const RIZ0 = RAIL.z1 + 1.4;
const RIZ1 = RIZ0 + 18;
const RINV = [
  { side: 1, plan: planOf(-133.2, 1, -119.6, 19, 1.2) },
  { side: -1, plan: planOf(-133.2, -19, -119.6, -1, 1.2) },
];
for (const { side, plan } of RINV) {
  const yc = plan.y + plan.d / 2;
  block("spate", "spate.inverter", plan, RIZ0, RIZ1, { tone: "hi", steps: 4, bevel: 0.6, inner: Ln(k.sideSeam(plan, RIZ0 + 4, P, 4), { tone: "faint" }), extra: lidMarks(plan, RIZ1, 1.2) });
  for (const dy of [-4.6, 0, 4.6]) {
    const F = ZF([-130.2, yc + dy, RIZ1]);
    turned("spate", "spate.phase", F, [[0, 1.3], [0.9, 1.3], [0.9, 0.8], [1.9, 0.8], [1.9, 0]], { tone: "mid", extra: Dots([at([-130.2, yc + dy, RIZ1 + 1.9])], { size: 0.36, tone: "lo" }) });
  }
  if (side > 0)
    for (const x of [-129, -124]) {
      const F = YF([x, plan.y + plan.d, RIZ0 + 5]);
      discOn("spate", "spate.coolant", F, 0, 2, 1.3, { tone: "mid", extra: Ln(G.circleOf(F, 2, 0.6, P, 12), { tone: "faint" }) });
    }
}
block("spate", "spate.dc-bridge", planOf(-124.6, -6, -121.4, 6, 0.4), RIZ1, RIZ1 + 1.2, { tone: "hi", bevel: 0.2, extra: Dots([at([-123, -3.5, RIZ1 + 1.2]), at([-123, 3.5, RIZ1 + 1.2])], { size: 0.4, tone: "lo" }) });
const RCZ = 33.5; // înălțimea perechii la intrarea invertorului din dreapta
const RICON = planOf(-119.6, -14, -117, -6, 0.5);
block("spate", "spate.inv-connector", RICON, RCZ - 3, RCZ + 3, { tone: "mid", bevel: 0.3 });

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
// 1. BDU → DC-DC (intrarea bateriei), pereche scurtă
for (const y of [-21.6, -18.4]) cable("cabluri", "cabluri.bdu-dcdc", [[BCON.x, y, CZ], [DIN.x + DIN.w, y, CZ]], HVR, { shells: [false, true], free: [false, true], bundle: "bdu-dcdc", group: "bat", reverse: true });
// 2. DC-DC → unitatea spate: coboară pe capac, merge pe partea dreaptă prinsă cu cleme, se întoarce spre mijloc în
// spatele pachetului și urcă puțin în conectorul invertorului din dreapta; pereche
const yz = DZ0 + 7.5;
const CLAMPS = [];
for (const x of [10, -50]) for (const y of [-40.6, -37.4]) CLAMPS.push(clampAt("cabluri", [x, y, HZ], [1, 0, 0], HVR + 0.65, { bundle: "dcdc-spate" }));
for (const [y0, y1, xt] of [
  [-40.6, -11.6, -96],
  [-37.4, -8.4, -92.8],
]) {
  cable("cabluri", "cabluri.dcdc-spate", [[DOUT.x, y0, yz], [45, y0, yz], [36, y0, HZ], [xt, y0, HZ], [xt, y1, HZ], [-103, y1, HZ], [-110, y1, RCZ], [RICON.x + RICON.w, y1, RCZ]], HVR, { shells: [true, true], free: [true, true], bundle: "dcdc-spate", group: "bus", clamps: CLAMPS, touch: ["cabluri.clamp*"] });
}
// 3. DC-DC → unitatea față: iese pe flancul stâng, merge pe capac prinsă cu cleme, urcă în spatele reductorului și
// intră în invertor (al DC-DC-ului)
const FZ = FICON.z0 + 1.95; // jos pe conector, ca cotul de sus să nu cadă pe cablul auxiliar
const FCLAMPS = [];
for (const x of [100]) for (const y of [8, 11.2]) FCLAMPS.push(clampAt("dcdc", [x, y, HZ], [1, 0, 0], HVR + 0.65, { bundle: "dcdc-fata" }));
for (const [x, y] of [
  [DFRONT.x + DFRONT.w / 2 + 1.6, 8],
  [DFRONT.x + DFRONT.w / 2 - 1.6, 11.2],
]) {
  cable("dcdc", "cabluri.dcdc-fata", [[x, DFRONT.y + DFRONT.d, HZ], [x, y, HZ], [140, y, HZ], [140, y, FZ], [FICON.x, y, FZ]], HVR, { ride: "dcdc", shells: [false, true], free: [false, true], bundle: "dcdc-fata", group: "bus", clamps: FCLAMPS, touch: ["dcdc.clamp*"] });
}
// 4. DC-DC → DC-DC auxiliar (al subansamblului aux): pe capac pe partea dreaptă, pe sub planetara stângă, apoi spre
// fața DC-DC-ului auxiliar
// Subansamblul aux iese spre față aproape orizontal, ca acest cablu să alunece pe sub planetara stângă.
const ACLAMPS = [clampAt("aux", [100, -40, AUXZ], [1, 0, 0], 1.4, { bundle: "aux-hv" })];
cable("aux", "aux.hv-jumper", [[AXIN.x, -20, AUXZ], [188, -20, AUXZ], [188, -40, AUXZ], [DAUX.x + DAUX.w, -40, AUXZ]], 0.6, { ride: "aux", shells: [false, true], free: [false, true], group: "aux", reverse: true, clamps: ACLAMPS, touch: ["aux.clamp*"], bundle: "aux-hv" });
// 5. DC-DC auxiliar → borna + a bateriei de 12 V (cablu de 12 V, nu HV: gri)
cable("aux", "aux.cable12", [STUD, [SIDE12[0], STUD[1], STUD[2]], [SIDE12[0], SIDE12[1] + 1.4, STUD[2]]], 0.6, { ride: "aux", hv: false, bend: 2 });
// 6. Încărcător → cutia de joncțiune a pachetului (c.c., HV)
cable("cabluri", "cabluri.obc-pachet", [[OCON.x, 54, PK.z1 + 4], [JB.x + JB.w, 54, PK.z1 + 4]], 0.7, { shells: [true, false], free: [true, false], group: "ac" });
// 7. Priza AC → încărcător: 3 × 400 V c.a., 22 kW, tot HV (clasa B), deci portocaliu
cable("incarcator", "incarcator.ac-cable", [[INLET_X, PK.y + 11.8, 38], [INLET_X, PK.y + 11.8, 50], [INLET_X, 66, 50], [INLET_X, 66, OZ1 + 2.5]], 0.7, { ride: "incarcator", bend: 4, group: "ac" });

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

const MOVED = ORDER.filter((id) => R.items.some((item) => item.piece === id && item.move.some((v) => v !== 0)));
const SAY = M.sayings({ parts: ORDER.length, moved: MOVED.length });
// verificări: ce calculează figura trebuie să dea rezultatele proiectului
potriveste("P_ax max (P2)", M.pAxleMax(), REZ.vehicul.Pax_max);
potriveste("P_lim pe motor", (M.pAxleMax() / M.MOTOR.count) / 1000, M.MOTOR.limit);
potriveste("0–100 km/h al animației față de simularea B", SAY.t100, M.T100.simB, 0.01);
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
  `Grupul de propulsie al unei mașini electrice cu trei motoare, fără caroserie, pe un banc de asamblare cu patru plăci rotitoare: pachetul de baterie plat între roți, cu BDU-ul în față, în locul celui de-al 20-lea modul; convertorul DC-DC cu patru faze pe capacul pachetului, lângă BDU, cu cele patru module SiC, cele patru bobine și condensatorul DC-link deasupra; DC-DC-ul auxiliar și bateria de 12 V pe o tavă în colțul din față, legate printr-un cablu scurt la borna laterală; unitatea față cu un motor YASA YM720, reductor cu roți dințate, unitate de decuplare și invertor; unitatea spate cu două motoare YM720, câte unul pe roată, cu reductoare planetare, și două invertoare, câte unul pe motor; încărcătorul de ${ro(M.CHARGER.power)} kW pe capacul pachetului, cu priza AC pe longeron; cablurile HV portocalii, planetarele, brațele, fuzetele, discurile de frână cu etriere și cele patru roți cu jante cu spițe.`;
const svg = k.figureSvg({ width: W, height: H, label: LABEL_TEXT, body: [...back, `<g class="gp-items">${groups.join("")}</g>`], className: "gp-svg" });

const PARTS = ORDER.map((id, index) => `<button type="button" class="gp-part" data-part="${id}"><span class="gp-num">${String(index + 1).padStart(2, "0")}</span>${PIECES[id].name}</button>`).join("");
const MODES = `<span class="gp-modes" role="group" aria-label="Regim">${[
  ["drive", "Tracțiune 0–100"],
  ["regen", "Frânare recuperativă"],
  ["charge", `Încărcare ${ro(M.CHARGER.power)} kW`],
]
  .map(([id, label]) => `<button type="button" class="gp-mode" data-mode="${id}">${label}</button>`)
  .join("")}</span>`;
const corners = `<div class="iso-plate-corners" aria-hidden="true"><span class="iso-plate-corner" data-corner="fig">Fig. 10</span><span class="iso-plate-corner" data-corner="title">Grup de propulsie · ${M.DCDC.bus} V · ${M.MOTOR.count} × YM720</span><span class="iso-plate-corner" data-corner="hint"><span class="gp-hint">Treceți cu mouse-ul peste șasiu ca să-l desfaceți</span></span><span class="iso-plate-corner" data-corner="readout" data-readout>${SAY.rest}</span></div>`;
const stage = `<div class="gp-stage" tabindex="0" role="slider" aria-label="Grupul de propulsie. Treceți cu mouse-ul sau apăsați Spațiu ca să-l desfaceți; săgețile stânga și dreapta aleg subansamblurile; T pornește tracțiunea 0–100 km/h, R frânarea recuperativă, C încărcarea; Escape îl asamblează." aria-valuemin="0" aria-valuemax="${ORDER.length}" aria-valuenow="0" aria-valuetext="Asamblat, oprit">${svg}<span class="gp-live" aria-live="polite" data-live></span></div>`;
const caption =
  `Trei motoare cu flux axial YASA YM720 (${M.MOTOR.peak} kW / ${M.MOTOR.peakTorque} N·m vârf 30 s, ${M.MOTOR.mass} kg fiecare): unul în față, cu reductor 1:${M.GEAR.ratio}, o unitate de decuplare și invertorul lui, și două în spate, câte unul pe roată, fiecare cu reductorul planetar 1:${M.GEAR.ratio} și invertorul lui (cele două invertoare sunt legate la circuitul de ${M.DCDC.bus} V printr-o punte de bare), deci cuplul se poate împărți diferit între roțile spate (vectorizare). ` +
  `Pachetul ${M.PACK.s}s${M.PACK.p}p (${M.PACK.modules} module 10s31p, ${ro(M.PACK.cells)} celule ${M.PACK.cell}, ${M.PACK.vNom} V nominal, ${M.PACK.vMin}–${M.PACK.vMax} V, ${M.PACK.ah} Ah, ${ro(M.PACK.kwh, 1)} kWh, ${ro(M.PACK.cellsKg, 1)} kg de celule, ${M.PACK.massRange[0]}–${M.PACK.massRange[1]} kg cu carcasa) stă sub podea între roți, cu ${M.PACK.modules} module în 10 rânduri; BDU-ul ocupă locul celui de-al 20-lea modul, în rândul din față (ca în fig. 6), și are ${M.BDU.contactors} contactoare principale, releu și rezistor de preîncărcare de ${M.BDU.prechargeOhm} Ω, pirosiguranța ${M.BDU.pyro} (${ro(M.BDU.pyroV)} V, se deschide în ≈ ${M.BDU.pyroMs} ms), siguranța ${M.BDU.fuse} (${ro(M.BDU.fuseV)} V c.c., ${M.BDU.fuseA} A, ${M.BDU.fuseKA} kA), șuntul ${M.BDU.shunt} de ${ro(M.BDU.shuntA)} A, priza de service (MSD) și BMS-ul master cu ${M.BDU.bms.split("+ ")[1]}, de la care lanțul daisy izolat trece, sub capacul canalului din mijloc, prin cele ${M.BDU.slaves} plăci slave. ` +
  `Convertorul DC-DC bidirecțional cu ${M.DCDC.phases} faze intercalate (${M.DCDC.phases} × ${M.DCDC.module.replace("Wolfspeed ", "")}, ${M.DCDC.phases} × ${ro(M.DCDC.L, 1)} µH, DC-link ${ro(M.DCDC.C, 2)} mF, ${ro(M.DCDC.fs)} kHz, dimensionat la ${ro(M.DCDC.power, 1)} kW, cu vârful bateriei de ${ro(M.DCDC.ibatMax)} A) ridică ${M.PACK.vMin}–${M.PACK.vMax} V la ${M.DCDC.bus} V (D = 1 − U_bat/U_dc = ${ro(M.dutyOf(M.PACK.vNom), 3)} la ${M.PACK.vNom} V) și întoarce energia la frânare. ` +
  `Necesarul maxim, ${ro(M.pAxleMax() / 1000, 1)} kW la axele motoarelor (P2, limitat de aderență la ${ro(M.CAR.va)} km/h), împărțit la ${M.MOTOR.count} dă limita de ${ro(M.MOTOR.limit, 1)} kW pe motor. Cu ea, 0–${ro(M.CAR.va)} km/h durează ${ro(M.T100.simB, 2)} s în simularea B (etapa 3: comanda vectorială, cu inerția rotoarelor) și ${ro(M.T100.p2, 2)} s în P2 (fără inerția rotoarelor); animația modului „Tracțiune” integrează aceeași forță (aderența, apoi puterea) cu masa plus inerția celor ${M.MOTOR.count} rotoare și ajunge la ${ro(M.CAR.va)} km/h după ${ro(SAY.t100, 2)} s, iar ceasul ei (t = …) arată timpul scurs, nu timpul 0–${ro(M.CAR.va)}. La frânarea din P3 (${ro(M.BRAKE.a, 3)} m/s²) motoarele preiau ${ro(M.BRAKE.fEl / 1000, 2)} kN din ${ro(M.BRAKE.fP3 / 1000, 2)} kN (${ro((M.BRAKE.fEl / M.BRAKE.fP3) * 100, 1)} %), restul frânele mecanice. Pe puntea față limita este cuplul motorului: ${ro(M.BRAKE.fFata / 1000, 1)} kN din ${ro(M.BRAKE.fFataAd / 1000, 1)} kN permiși de aderență, adică ${ro(M.BRAKE.fFata * M.CAR.rDyn * M.GEAR.eta / M.GEAR.ratio, 0)} N·m generator; pe puntea spate limita este aderența: ${ro(M.BRAKE.fSpate / 1000, 1)} kN, adică ${ro(M.BRAKE.fSpate / (M.MOTOR.count - 1) * M.CAR.rDyn * M.GEAR.eta / M.GEAR.ratio, 0)} N·m pe fiecare motor spate. ` +
  `Încărcătorul de ${ro(M.CHARGER.power)} kW (PFC ${ro(M.CHARGER.pfc)} V + coborâtor) dă CC ${ro(M.CHARGER.icc, 2)} A până la ${ro(M.CHARGER.vcv)} V, apoi CV până la ${ro(M.CHARGER.icut, 2)} A: ${ro(M.CHARGER.socFrom)} → 100 % în ${ro(M.CHARGER.hours, 2)} h; ieșirea lui intră în pachet prin cutia de joncțiune din spate, legată în pachet după contactoarele principale, deci BDU-ul îl deconectează și pe el. DC-DC-ul auxiliar (${ro(M.AUX.pMin, 1)}–${ro(M.AUX.pMax, 1)} kW, ${M.AUX.vIn[0]}–${M.AUX.vIn[1]} V) încarcă bateria de 12 V. ` +
  `Ampatament ${ro(M.CAR.wheelbase)} mm (${M.CAR.ref}), masa de proiectare ${ro(M.CAR.mass, 1)} kg, anvelope ${M.TYRE.front.w}/${M.TYRE.front.ar * 100} R${M.TYRE.front.rim} față și ${M.TYRE.rear.w}/${M.TYRE.rear.ar * 100} R${M.TYRE.rear.rim} spate, raza dinamică ${ro(M.CAR.rDyn, 2)} m. Toate cablurile HV sunt portocalii, inclusiv cel de c.a. de la priză (3 × 400 V, clasa B); doar cablul de 12 V e gri. Ecartamentele, garda la sol, cutiile convertoarelor, așezarea lor, șasiul și traseele cablurilor nu sunt publicate: sunt alese plauzibil. Semnele de pe roți se rotesc de ${DATA.slow} de ori mai încet decât roțile.`;
const KEYS = [
  { mark: "lit", label: "Subansamblul ales" },
  { mark: "raised", label: "Cabluri HV (portocalii), cu sensul puterii" },
  { mark: "flat", label: `Pachet ${ro(M.PACK.kwh, 1)} kWh · DC-DC ${M.DCDC.bus} V · 3 × ${ro(M.MOTOR.limit, 1)} kW` },
];
const keysHtml = `<span class="iso-keys">${KEYS.map((key) => `<span class="iso-key"><svg class="iso-swatch" data-mark="${key.mark}" viewBox="0 0 16 10" aria-hidden="true">${key.mark === "flat" ? `<path d="M2 6.5 8 3.5 14 6.5 8 9.5Z"/>` : `<path d="M2 4.5 8 1.5 14 4.5 14 6 8 9 2 6Z"/><path class="iso-swatch-crease" d="M2 4.5 8 7.5 14 4.5"/>`}</svg>${key.label}</span>`).join("")}</span>`;
const body = `<figure class="iso-figure gp"><div class="iso-plate">${corners}${stage}${MODES}</div><figcaption class="iso-legend"><span class="gp-parts">${PARTS}</span>${keysHtml}<span class="iso-caption">${caption}</span></figcaption></figure>`;

const CSS = readFileSync(join(HERE, "grup.css"), "utf8");
const MODEL_SRC = await modelScript(join(HERE, "model.mjs"));
const LIVE = readFileSync(join(HERE, "live.js"), "utf8").replace("__DATA__", JSON.stringify(DATA));
const page = k.pageHtml({ title: "Grupul de propulsie", theme: THEME, body: `<style>${CSS}</style>${body}`, script: kitScript() + "\n" + MODEL_SRC + "\n" + LIVE, width: 1140 }).replace('<html lang="en">', '<html lang="ro">');
const name = THEME === "light" ? "grup-propulsie-light.html" : "grup-propulsie.html";
writeFileSync(join(HERE, name), page);
console.log("wrote", name, `${(page.length / 1024).toFixed(0)} KB`, `${items.length} items`, `${R.solids.length} solids`, `${ROUTES.length} cables`, `${((Date.now() - T0) / 1000).toFixed(1)} s`);

A.auditOrExit(R, P, {});
