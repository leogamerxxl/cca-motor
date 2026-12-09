import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../kit/iso-kit.mjs";
import * as G from "../kit/lathe.mjs";
import { tubePieces, tubeSvg } from "../kit/tube.mjs";
import * as A from "../kit/audit.mjs";
import { kitScript } from "../scripts/inline-kit.mjs";
import { CELL, MODULE, LAYOUT, moduleOf, packOf, cellsOf, busbarsOf, sayings, ro } from "./model.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const QUICK = process.argv.includes("--quick");

// ---------------------------------------------------------------- truth
const M = moduleOf();
const PACK = packOf();
const SAY = sayings();
const CELLS = cellsOf();
const BUSBARS = busbarsOf();
if (CELLS.length !== M.cells) throw new Error("cell count");

// ---------------------------------------------------------------- world (mm)
const W = 900;
const H = 740;
const AZIMUTH = 50;
const ELEVATION = 34;
const COLX = (LAYOUT.pitch * Math.sqrt(3)) / 2;
const RC = CELL.diameter / 2;
const colX = (c) => (c - (LAYOUT.columns - 1) / 2) * COLX;

const HX = 203; // holder half length
const HOLD = { x: -HX, y: -187, w: 2 * HX, d: 386, r: 2 }; // +y side keeps a 12 mm lane for the sense FPC
const Z = { cp: 10, pad: 12, bb: 13.5, lh: 26, uh: 72, top: 86, tb: 87.5, fpc: 87.8 };
const CELL_TOP = Z.top - 1.35; // cell end sits 1.35 mm below the holder top
const COLD = { x: -232, y: -194, w: 464, d: 400, r: 3 };
const PAD = { x: -202, y: -186, w: 404, d: 384, r: 2 };
const SIDE_P = { x: -217, y: 199.8, w: 434, d: 3, r: 0.6 };
const SIDE_M = { x: -217, y: -190, w: 434, d: 3, r: 0.6 };
const END_Z = 80;
const END_P = { x: 203, y: -187, w: 14, d: 386.8, r: 0.8 };
const END_M = { x: -217, y: -187, w: 14, d: 386.8, r: 0.8 };
const PALLET = { x: -262, y: -222, w: 580, d: 474, r: 8 };
const PALLET_H = 14;
const FOOT_H = 8;
const POST = [284, 0];
const BOARD = { x: -20, y: 210.8, w: 190, d: 1.6, r: 0.3 };
const BDZ = -10; // the board sits 10 mm lower than its local layout, so its J1 plug stays clear of the busbar edge on screen
const BOARD_Z = [18 + BDZ, 76 + BDZ];
const BOARD_HOLES = [[-14, 24 + BDZ], [164, 24 + BDZ], [-14, 70 + BDZ], [164, 70 + BDZ]];
const BUS_Y = 185;
const TAB_Y = 197;
const STRAP_Y = 199;

// Assemblies. `ride` names the spring that moves an item; `piece` the assembly it highlights with.
const RIDES = {
  legatura: [0, 0, 150],
  senzori: [0, 70, 150],
  bms: [0, 95, 0],
  bare: [0, 0, 112],
  latP: [0, 52, 0],
  latM: [0, -52, 0],
  capP: [45, 0, 0],
  capM: [-52, 0, 0],
  bloc: [0, 0, 38],
  racire: [0, 0, 0],
  stand: [0, 0, 0],
};
const STAGGER = ["legatura", "senzori", "bms", "bare", "latP", "latM", "capP", "capM", "bloc", "racire", "stand"];
const SPRING = { stagger: 0.035, stiffness: 64, damping: 14.2, substeps: 4 };
const PIECES = {
  bloc: "Bloc de celule (310 × P50B)",
  bare: "Bare colectoare și fire de legătură",
  senzori: "Cablaj de măsură și termistori",
  bms: "BMS slave BQ79616-Q1",
  legatura: "Borne HV și bara spre modulul următor",
  capete: "Plăci de capăt și șuruburi",
  laterale: "Plăci laterale",
  racire: "Placă de răcire și pad termic",
  stand: "Dispozitiv de test",
};
const ORDER = ["bloc", "bare", "senzori", "bms", "legatura", "capete", "laterale", "racire"];

// ---------------------------------------------------------------- camera
const extent = [];
const boxPts = (x0, y0, z0, x1, y1, z1, move = [0, 0, 0]) => {
  for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) extent.push([x + move[0], y + move[1], z + move[2]]);
};
boxPts(PALLET.x, PALLET.y, -PALLET_H - FOOT_H, PALLET.x + PALLET.w, PALLET.y + PALLET.d, 0);
boxPts(-HX, 185, 70, HX, 225, 110, RIDES.senzori);
boxPts(-HX, -190, 80, HX, 200, 100, RIDES.bare);
boxPts(-20, 205, 8, 170, 222, 70, RIDES.bms);
boxPts(203, -190, 10, 221, 200, 90, RIDES.capP);
boxPts(-221, -190, 10, -203, 200, 90, RIDES.capM);
boxPts(-217, -190, 10, 217, -187, 86, RIDES.latM);
boxPts(200, -12, 87, 296, 12, 100, RIDES.legatura);
const P = k.fitProjection(extent, W, H, { pad: 22, azimuth: AZIMUTH, elevation: ELEVATION });
const V = G.viewOf(P);
const KS = G.scaleOf(P);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const Ln = (d, style) => k.lineSvg(d, style);
const Dots = (points, style) => k.dotsSvg(points, style);
const ringD = (x, y, r, z, steps = 20) => k.ring(x, y, r, z, P, steps);
const fillD = (d, shade = 1) => `<path class="iso-shade" data-shade="${shade}" d="${d}"/>`;
const topFill = (d) => `<path class="iso-top" d="${d}"/>`;

// ---------------------------------------------------------------- recorder
const R = A.recorder(P, { order: STAGGER, spring: SPRING });
const { nameFor } = R;
const record = R.solid;
function put(piece, ref, svg, { ride = piece, bias = 0, shapes = [], name, data = {} } = {}) {
  return R.put({ piece, ride, at: ref, bias, svg, move: RIDES[ride], shapes, name: name ?? nameFor(`${piece}.item`), data });
}
const boxShape = (x0, y0, z0, x1, y1, z1, meta) => record(A.box([x0, y0, z0], [x1, y1, z1], meta));
const slabShape = (plan, z, h, meta) => record(A.slab(plan, z, h, meta, 4));

function slabItem(piece, plan, z, h, { ride = piece, tone = "mid", steps = 3, bevel = 0.5, crease, extra = "", inner = "", bias = 0, name, data, lit } = {}) {
  const id = nameFor(name ?? `${piece}.slab`);
  const svg = S(k.slabOf(plan, z, h, P, steps, bevel), { tone, crease, inner, lit }) + extra;
  return put(piece, [plan.x + plan.w / 2, plan.y + plan.d / 2, z + h / 2], svg, { ride, bias, name: id, data, shapes: [slabShape(plan, z, h, { name: id })] });
}

// A plain box drawn as a slab, recorded as a box (for small components and boards).
const boxSvg = (x0, y0, z0, x1, y1, z1, style = {}, bevel = 0) => S(k.slabOf({ x: x0, y: y0, w: x1 - x0, d: y1 - y0, r: Math.min(0.3, (x1 - x0) / 4, (y1 - y0) / 4) }, z0, z1 - z0, P, 2, bevel), style);

const hexRing = (cx, cy, r, phase = 0) => Array.from({ length: 6 }, (_, i) => [cx + r * Math.cos(phase + (i * Math.PI) / 3), cy + r * Math.sin(phase + (i * Math.PI) / 3)]);

function nut(piece, cx, cy, z, { ride = piece, name, bias = 0.2 } = {}) {
  const id = nameFor(name ?? `${piece}.nut`);
  const hex = hexRing(cx, cy, 7.4, Math.PI / 6);
  const h = 6.5;
  const studH = 3.2;
  const svg =
    S(k.extrude(hex, z, h, P, { bevel: 0.5 }), { tone: "hi" }) +
    Ln(ringD(cx, cy, 6.2, z + h, 24), { tone: "faint" }) +
    S(k.cylinder(cx, cy, 4, z + h, studH, P, 24, 0.3), { tone: "hi" }) +
    Ln(ringD(cx, cy, 2.4, z + h + studH, 16), { tone: "faint" });
  return put(piece, [cx, cy, z + h / 2], svg, {
    ride,
    bias,
    name: id,
    shapes: [record(A.extruded(hex, z, h, { name: id, owner: id })), record(A.cylinder(cx, cy, 4, z + h, studH, { name: `${id}.stud`, owner: id }))],
  });
}

// ---------------------------------------------------------------- back layer: the test pallet
const back = [];
back.push(`<path class="iso-halo" d="${k.haloOf(PALLET, -PALLET_H - FOOT_H, PALLET_H, P)}"/>`);
const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
for (const [x, y] of byDepth(k.corners(PALLET, 26))) {
  back.push(S(k.cylinder(x, y, 11, -PALLET_H - FOOT_H, 2, P, 32), { tone: "lo" }));
  back.push(S(k.cylinder(x, y, 8.5, -PALLET_H - FOOT_H + 2, FOOT_H - 2, P, 32), { tone: "mid" }));
  record(A.cylinder(x, y, 11, -PALLET_H - FOOT_H, 2, { name: "stand.foot-flange" }));
  record(A.cylinder(x, y, 8.5, -PALLET_H - FOOT_H + 2, FOOT_H - 2, { name: "stand.foot" }));
}
back.push(S(k.slabOf(PALLET, -PALLET_H, PALLET_H, P, 8, 1.6), { tone: "mid", inner: Ln(k.sideSeam(PALLET, -PALLET_H / 2, P, 8), { tone: "faint" }) }));
record(A.slab(PALLET, -PALLET_H, PALLET_H, { name: "stand.pallet" }, 8));
back.push(Ln(k.planOutline(k.insetPlan(PALLET, 7), 0, P), { tone: "lo" }));
const PALLET_SCREWS = k.corners(PALLET, 14);
back.push(Ln(PALLET_SCREWS.map(([x, y]) => ringD(x, y, 3, 0, 18)).join(""), { tone: "lo" }));
back.push(Dots(PALLET_SCREWS.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
// ruler strip along the front edge, 10 mm ticks with a major every 50 mm
const RULER = { x: -248, y: 236, w: 552, d: 8, r: 1 };
back.push(S(k.slabOf(RULER, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
record(A.slab(RULER, 0, 0.6, { name: "stand.ruler" }));
const ticks = k.topTicks(RULER.x + 6, RULER.x + RULER.w - 6, 10, 5, RULER.y + 0.8, 0.6, [2.4, 4.4], P);
back.push(Ln(ticks.minor, { tone: "lo" }), Ln(ticks.major, { tone: "mid" }));
back.push(Dots([at([RULER.x + 3, RULER.y + 4, 0.6]), at([RULER.x + RULER.w - 3, RULER.y + 4, 0.6])], { size: 0.45 }));
// fixture label plate
const PLABEL = { x: -252, y: 206, w: 40, d: 24, r: 1.5 };
back.push(S(k.slabOf(PLABEL, 0, 0.8, P, 4), { tone: "lo" }));
record(A.slab(PLABEL, 0, 0.8, { name: "stand.label" }));
back.push(Ln(k.planOutline(k.insetPlan(PLABEL, 1.8), 0.8, P, 4), { tone: "faint" }));
back.push(Ln([0, 1, 2].map((i) => k.lineOnTop([PLABEL.x + 6, PLABEL.y + 7 + i * 5], [PLABEL.x + PLABEL.w - 6 - i * 7, PLABEL.y + 7 + i * 5], 0.8, P)).join(""), { tone: "lo", free: true }));
back.push(Dots([at([PLABEL.x + 3.4, PLABEL.y + 3.4, 0.8]), at([PLABEL.x + PLABEL.w - 3.4, PLABEL.y + PLABEL.d - 3.4, 0.8])], { size: 0.42 }));
// locating pins at the cold plate's back corners
for (const [x, y] of [[COLD.x - 6, COLD.y + 14], [COLD.x + COLD.w + 6, COLD.y + 14]]) {
  back.push(S(k.cylinder(x, y, 3, 0, 9, P, 20, 0.3), { tone: "mid" }));
  record(A.cylinder(x, y, 3, 0, 9, { name: "stand.pin" }));
}

// ---------------------------------------------------------------- cold plate (racire)
{
  const id = "racire.plate";
  const seam = Ln(k.sideSeam(COLD, 5, P, 4), { tone: "faint" });
  const screws = [[-227, -150], [-227, 0], [-227, 150], [227, -150], [227, 0], [227, 150]];
  const extra = Ln(screws.map(([x, y]) => ringD(x, y, 2.6, Z.cp, 16)).join(""), { tone: "lo" }) + Dots(screws.map(([x, y]) => at([x, y, Z.cp])), { size: 0.45 });
  put("racire", [0, 6, 5], S(k.slabOf(COLD, 0, Z.cp, P, 4, 0.9), { tone: "mid", inner: seam }) + extra, { name: id, shapes: [slabShape(COLD, 0, Z.cp, { name: id })] });
  slabItem("racire", PAD, Z.cp, Z.pad - Z.cp, { tone: "lo", steps: 3, bevel: 0, name: "racire.gap-pad", bias: 0.1 });
  // coolant ports on the +y face: quick-connect fittings with blanking caps
  for (const x of [-200, -172]) {
    const F = G.frameOf([x, COLD.y + COLD.d, 5], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
    const profile = [[0, 4.5], [2.5, 4.5], [2.5, 3.5], [7, 3.5], [7, 4.3], [11, 4.3], [11, 3.3], [14, 3.3], [14, 3.8], [17, 3.8]];
    const pid = nameFor("racire.port");
    const ribs = G.ribsOf(F, 7, 11, 4.3, 18, P, { fade: [0.1, 0.55], seams: true });
    const face = G.dot3(F.a, V) > 0.12 ? Ln(G.circleOf(F, 17, 2, P, 16), { tone: "faint" }) : "";
    put("racire", G.pointOf(F, 8, 0, 0), S(G.solidOf(profile, F, P), { tone: "hi" }) + k.fadedSvg(ribs, { tone: "lo" }) + face, { name: pid, bias: 0.3, shapes: [record(A.solid(F, profile, { name: pid }))] });
  }
}

// ---------------------------------------------------------------- cell block (bloc)
// lower holder, 310 cells (the drawn part is what shows between the holders), upper holder
const capDetail = (c, z, steps = 18) => {
  if (c.up === "+") return Ln(ringD(c.x, c.y, 6.2, z, steps), { tone: "faint" }) + topFill(ringD(c.x, c.y, 4.3, z, 14)) + Ln(ringD(c.x, c.y, 4.3, z, 14), { tone: "mid" });
  return Ln(ringD(c.x, c.y, 2.2, z, 10), { tone: "faint" });
};
{
  slabItem("bloc", HOLD, Z.bb, Z.lh - Z.bb, { tone: "mid", steps: 3, bevel: 0.5, name: "bloc.holder-low", inner: Ln(k.sideSeam(HOLD, (Z.bb + Z.lh) / 2, P, 3), { tone: "faint" }), data: { z: (Z.bb + Z.lh) / 2 } });
  // the 310 cells are one item: they stand side by side at one height, so they sort among
  // themselves by depth, and every other part is wholly in front of or behind the field
  const field = [...CELLS].sort((a, b) => k.depthOf([a.x, a.y, 0], P) - k.depthOf([b.x, b.y, 0], P));
  const cellSvg = (c) => S(k.cylinder(c.x, c.y, RC, Z.lh, Z.uh - Z.lh, P, 28), { tone: "hi", crease: "none", inner: Ln(k.sideArc(c.x, c.y, RC, 44, P, 16) + k.sideArc(c.x, c.y, RC, 54, P, 16), { tone: "faint" }) });
  put("bloc", [0, 0, (Z.lh + Z.uh) / 2], field.map((c) => `<g data-g="${c.group}">${cellSvg(c)}</g>`).join(""), {
    name: "bloc.cells",
    data: { z: (Z.lh + Z.uh) / 2 },
    shapes: CELLS.map((c) => record(A.cylinder(c.x, c.y, RC, Z.lh, Z.uh - Z.lh, { name: `bloc.cell-${c.c}-${c.j}`, owner: "bloc.cells" }))),
  });
  const groups = Array.from({ length: MODULE.series }, (_, i) => i + 1).map((g) => {
    const list = CELLS.filter((c) => c.group === g);
    const holes = list.map((c) => ringD(c.x, c.y, 9.4, Z.top, 22)).join("");
    return `<g data-g="${g}">${fillD(holes, 1)}${Ln(holes, { tone: "lo" })}${list.map((c) => capDetail(c, Z.top)).join("")}</g>`;
  });
  const lane = Ln(k.planOutline({ x: -HX + 4, y: 188, w: 2 * HX - 8, d: 9.6, r: 1.5 }, Z.top, P, 3), { tone: "faint" });
  slabItem("bloc", HOLD, Z.uh, Z.top - Z.uh, { tone: "mid", steps: 3, bevel: 0.5, name: "bloc.holder-up", inner: Ln(k.sideSeam(HOLD, (Z.uh + Z.top) / 2, P, 3), { tone: "faint" }), extra: lane + groups.join(""), data: { z: Z.top } });
}

// ---------------------------------------------------------------- busbars (bare)
const busX = (b) => {
  const left = b.colFrom === 0 ? -HX + 1 : colX(b.colFrom - 0.5) + 1.5;
  const right = b.colTo === LAYOUT.columns - 1 ? HX - 1 : colX(b.colTo + 0.5) - 1.5;
  return [left, right];
};
const tabX = (b) => {
  const [l, r] = busX(b);
  return (l + r) / 2;
};
const SENSE = BUSBARS.map((b) => ({ node: b.node, x: tabX(b), top: b.top }));
const NTC_NODES = [1, 2, 3, 4, 6, 7, 8, 9];
{
  const RO = 7.6;
  for (const b of BUSBARS.filter((bar) => bar.top)) {
    const [l, r] = busX(b);
    const tx = tabX(b);
    const ring = [[l, -BUS_Y], [r, -BUS_Y]];
    if (b.terminal === "+") ring.push([r, -16], [215, -16], [215, 16], [r, 16]);
    ring.push([r, BUS_Y], [tx + 4, BUS_Y], [tx + 4, TAB_Y], [tx - 4, TAB_Y], [tx - 4, BUS_Y], [l, BUS_Y]);
    if (b.terminal === "-") ring.push([l, 16], [-215, 16], [-215, -16], [l, -16]);
    const id = `bare.busbar-${b.node}`;
    const groups = b.groups.map((g) => {
      const list = CELLS.filter((c) => c.group === g);
      const holes = list.map((c) => ringD(c.x, c.y, RO, Z.tb, 20)).join("");
      const bonds = list.map((c) => {
        const rf = c.up === "+" ? 1.6 : 3.2;
        const s = [c.x, c.y - RO, Z.tb];
        const f = [c.x, c.y - rf, Z.tb];
        const a = [c.x, c.y - (RO + rf) / 2, Z.tb + 2.4];
        const pts = Array.from({ length: 7 }, (_, i) => {
          const t = i / 6;
          return [0, 1, 2].map((d) => (1 - t) * (1 - t) * s[d] + 2 * (1 - t) * t * a[d] + t * t * f[d]);
        });
        return k.pathOf(pts.map(at));
      });
      const feet = list.map((c) => at([c.x, c.y - (c.up === "+" ? 1.6 : 3.2), Z.tb]));
      return `<g data-g="${g}">${fillD(holes, 1)}${Ln(holes, { tone: "lo" })}${list.map((c) => capDetail(c, Z.tb, 16)).join("")}${Ln(bonds.join(""), { tone: "mid" })}${Dots(feet, { size: 0.42, tone: "hi" })}</g>`;
    });
    const weld = Dots([at([tx, 191, Z.tb])], { size: 0.5, tone: "mid" });
    put("bare", [(l + r) / 2, 0, Z.tb], S(k.extrude(ring, Z.top, Z.tb - Z.top, P, { convex: false, bevel: 0.3 }), { tone: "hi" }) + groups.join("") + weld, {
      name: id,
      data: { sub: b.node },
      shapes: [record(A.extruded(ring, Z.top, Z.tb - Z.top, { name: id }))],
    });
  }
  // bottom busbars ride with the cell block; each has a strap that climbs the +y face to the sense lane
  for (const b of BUSBARS.filter((bar) => !bar.top)) {
    const [l, r] = busX(b);
    const tx = tabX(b);
    const ring = [[l, -BUS_Y], [r, -BUS_Y], [r, BUS_Y], [tx + 4, BUS_Y], [tx + 4, STRAP_Y + 0.8], [tx - 4, STRAP_Y + 0.8], [tx - 4, BUS_Y], [l, BUS_Y]];
    const id = `bare.busbar-${b.node}`;
    put("bare", [(l + r) / 2, 0, (Z.pad + Z.bb) / 2], S(k.extrude(ring, Z.pad, Z.bb - Z.pad, P, { convex: false, bevel: 0.3 }), { tone: "hi" }), { ride: "bloc", name: id, data: { sub: b.node }, shapes: [record(A.extruded(ring, Z.pad, Z.bb - Z.pad, { name: id }))] });
    const strap = { x: tx - 4, y: STRAP_Y, w: 8, d: 0.8, r: 0.2 };
    slabItem("bare", strap, Z.bb, Z.top - Z.bb, { ride: "bloc", tone: "hi", steps: 2, bevel: 0, name: `bare.strap-${b.node}`, data: { sub: b.node } });
    const leg = { x: tx - 4, y: 188, w: 8, d: STRAP_Y + 0.8 - 188, r: 0.2 };
    slabItem("bare", leg, Z.top, Z.tb - Z.top, { ride: "bloc", tone: "hi", steps: 2, bevel: 0, name: `bare.strap-top-${b.node}`, data: { sub: b.node }, extra: Dots([at([tx, 191, Z.tb])], { size: 0.5, tone: "mid" }) });
  }
  // terminal studs: the − terminal carries its nut; the + terminal's nut clamps the link bar
  nut("bare", -209, 0, Z.tb, { name: "bare.nut-minus" });
}

// ---------------------------------------------------------------- end plates (capete) and side plates (laterale)
{
  for (const [plan, ride, sign] of [[END_P, "capP", 1], [END_M, "capM", -1]]) {
    const outer = sign > 0 ? plan.x + plan.w : plan.x;
    slabItem("capete", plan, Z.cp, END_Z - Z.cp, { ride, tone: "mid", steps: 3, bevel: 0.6, name: `capete.plate-${ride}`, inner: Ln(k.sideSeam(plan, 18, P, 3), { tone: "faint" }) });
    // cast ribs on the outer face
    for (const y of [-165, -110, 110, 165]) {
      const rib = { x: sign > 0 ? outer : outer - 4, y: y - 3, w: 4, d: 6, r: 0.8 };
      slabItem("capete", rib, Z.cp, END_Z - Z.cp, { ride, tone: "mid", steps: 2, bevel: 0.3, name: `capete.rib-${ride}` });
    }
    // terminal insulator on top, with two creepage grooves running edge to edge
    const ins = { x: sign > 0 ? 204.5 : -216, y: -22, w: 11.5, d: 44, r: 1 };
    const grooves = Ln([-14, 14].map((y) => k.lineOnTop([ins.x, y], [ins.x + ins.w, y], Z.top, P)).join(""), { tone: "faint" });
    slabItem("capete", ins, END_Z, Z.top - END_Z, { ride, tone: "lo", steps: 3, bevel: 0.3, name: `capete.insulator-${ride}`, extra: grooves });
    // retaining bolts M8 into the cold plate, on washers
    for (const y of [-150, 150]) {
      const cx = sign > 0 ? 210 : -210;
      const id = nameFor(`capete.bolt-${ride}`);
      const socket = hexRing(cx, y, 2.6);
      const svg =
        S(k.cylinder(cx, y, 6.6, END_Z, 1, P, 28), { tone: "lo" }) +
        S(k.cylinder(cx, y, 5.6, END_Z + 1, 6, P, 28, 0.4), { tone: "hi" }) +
        Ln(k.onTop(socket, END_Z + 7, P, true), { tone: "lo" }) +
        Ln(k.knurl(cx, y, 5.6, END_Z + 1.4, END_Z + 6.6, 22, P, 0.3), { tone: "faint" });
      put("capete", [cx, y, END_Z + 3.5], svg, { ride, name: id, shapes: [record(A.cylinder(cx, y, 6.6, END_Z, 1, { name: `${id}.washer`, owner: id })), record(A.cylinder(cx, y, 5.6, END_Z + 1, 6, { name: id, owner: id }))] });
    }
  }
  // label plate on the +x face, between the inner ribs
  const LBL = { x: 217, y: -64, w: 0.8, d: 128, r: 0.3 };
  const lz = [26, 66];
  const rules = [0, 1, 2].map((i) => k.segment([217.8, 40 - i * 26, lz[1] - 13 - i * 7], [217.8, -52 + i * 10, lz[1] - 13 - i * 7], P)).join("");
  const frame = k.pathOf([[217.8, -60, lz[0] + 3], [217.8, 60, lz[0] + 3], [217.8, 60, lz[1] - 3], [217.8, -60, lz[1] - 3]].map(at), true);
  const text = k.faceTextSvg(k.sideMatrix([217.8, 56], lz[1] - 6.5, P, "right"), "10S31P · 36 V", { size: 6.2, tone: "mid" });
  slabItem("capete", LBL, lz[0], lz[1] - lz[0], { ride: "capP", tone: "lo", steps: 2, bevel: 0, name: "capete.label", bias: 0.2, extra: Ln(frame, { tone: "faint" }) + Ln(rules, { tone: "lo", free: true }) + text + Dots([at([217.8, -58, lz[0] + 1.6]), at([217.8, 58, lz[0] + 1.6]), at([217.8, -58, lz[1] - 1.6]), at([217.8, 58, lz[1] - 1.6])], { size: 0.42 }) });

  for (const [plan, ride, face] of [[SIDE_P, "latP", SIDE_P.y + SIDE_P.d], [SIDE_M, "latM", SIDE_M.y]]) {
    const screws = [-210, 210].flatMap((x) => [22, 70].map((z) => [x, face, z]));
    const bead = [];
    const loop = (x0, x1, z0, z1, rr) => {
      const pts = [];
      const arc = (cx, cz, a0) => {
        for (let i = 0; i <= 6; i++) {
          const a = a0 + (i / 6) * (Math.PI / 2);
          pts.push([cx + rr * Math.cos(a), face, cz + rr * Math.sin(a)]);
        }
      };
      arc(x1 - rr, z1 - rr, 0);
      arc(x0 + rr, z1 - rr, Math.PI / 2);
      arc(x0 + rr, z0 + rr, Math.PI);
      arc(x1 - rr, z0 + rr, (3 * Math.PI) / 2);
      return k.pathOf(pts.map(at), true);
    };
    bead.push(loop(-196, -32, 30, 62, 8), loop(-12, 196, 30, 62, 8));
    const extra = Ln(screws.map(([x, y, z]) => k.sideRing([x, y, z], 2.8, "y", P, 18)).join("") + bead.join(""), { tone: "faint" }) + Dots(screws.map(at), { size: 0.45 });
    slabItem("laterale", plan, Z.cp, Z.top - Z.cp, { ride, tone: "mid", steps: 2, bevel: 0.4, name: `laterale.plate-${ride}`, extra });
  }
  // stand-offs that carry the BMS board, screwed to the +y side plate
  for (const [x, z] of BOARD_HOLES) {
    const F = G.frameOf([x, SIDE_P.y + SIDE_P.d, z], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
    const id = nameFor("laterale.standoff");
    put("laterale", G.pointOf(F, 4, 0, 0), S(G.disc(0, BOARD.y - (SIDE_P.y + SIDE_P.d), 3, F, P), { tone: "mid" }), { ride: "latP", name: id, bias: 0.1, shapes: [record(A.disc(F, 0, BOARD.y - (SIDE_P.y + SIDE_P.d), 3, { name: id }))] });
  }
}

// ---------------------------------------------------------------- BMS slave board (bms)
{
  const y0 = BOARD.y;
  const y1 = BOARD.y + BOARD.d;
  const [bz0, bz1] = BOARD_Z;
  const parts = [];
  const shapes = [];
  const id = "bms.board";
  const comp = (x0, za, x1, zb, h, tone = "mid", bevel = 0) => {
    const z0 = za + BDZ;
    const z1 = zb + BDZ;
    parts.push({ key: x0 + z0 * 0.001, svg: boxSvg(x0, y1, z0, x1, y1 + h, z1, { tone }, bevel) });
    shapes.push(record(A.box([x0, y1, z0], [x1, y1 + h, z1], { name: id, owner: id })));
  };
  const board = boxSvg(BOARD.x, y0, bz0, BOARD.x + BOARD.w, y1, bz1, { tone: "mid" }, 0.3);
  shapes.push(record(A.box([BOARD.x, y0, bz0], [BOARD.x + BOARD.w, y1, bz1], { name: id, owner: id })));
  const face = (x, z) => [x, y1, z + BDZ];
  // mounting holes over the stand-offs
  const holes = BOARD_HOLES;
  const holeRings = Ln(holes.map(([x, z]) => k.sideRing(face(x, z), 2.6, "y", P, 16)).join(""), { tone: "lo" }) + Dots(holes.map(([x, z]) => at(face(x, z))), { size: 0.45 });
  // BQ79616-Q1 in HTQFP-64 on its lead frame
  comp(28.6, 35.6, 41.4, 48.4, 0.35, "lo");
  comp(30, 37, 40, 47, 1.2, "hi", 0.2);
  const leads = [];
  for (let i = 0; i < 8; i++) {
    const t = 38 + i * 1.15;
    leads.push(k.segment([30, y1 + 0.35, t + BDZ], [28.6, y1 + 0.35, t + BDZ], P), k.segment([40, y1 + 0.35, t + BDZ], [41.4, y1 + 0.35, t + BDZ], P));
    const u = 31 + i * 1.15;
    leads.push(k.segment([u, y1 + 0.35, 37 + BDZ], [u, y1 + 0.35, 35.6 + BDZ], P), k.segment([u, y1 + 0.35, 47 + BDZ], [u, y1 + 0.35, 48.4 + BDZ], P));
  }
  // 16-channel RC input filters between J1 and the monitor
  for (let i = 0; i < 16; i++) {
    const x = 47 + i * 2.75;
    comp(x, 57, x + 1.6, 59.2, 0.6, "lo");
    comp(x, 62, x + 1.6, 64.2, 0.8, "mid");
  }
  // isolated daisy chain: two isolation transformers, coupling capacitors, COMH and COML connectors
  comp(118, 28, 129, 37, 6, "mid", 0.3);
  comp(118, 42, 129, 51, 6, "mid", 0.3);
  for (const z of [29, 33, 43, 47]) comp(133, z, 136, z + 2, 1.2, "lo");
  comp(143, 26, 163, 37, 8.5, "hi", 0.4);
  comp(143, 42, 163, 53, 8.5, "hi", 0.4);
  const pins = [];
  for (const zc of [31.5, 47.5]) for (const dx of [148, 153, 158]) for (const dz of [-2, 2]) pins.push(at([dx, y1 + 8.5, zc + dz + BDZ]));
  // J1: 20-way sense and NTC connector on the top edge, mating from above
  comp(90, 66, 110, 76, 8.6, "hi", 0.4);
  // eight NTC bias resistors, a 5 V regulator (SOT-223), TVS diodes by the daisy-chain connectors, status LED
  for (let i = 0; i < 8; i++) comp(52 + i * 4.6, 28, 54 + i * 4.6, 29.4, 0.6, "lo");
  comp(4, 52, 14, 59, 1.8, "mid", 0.2);
  comp(6, 59, 12, 61.6, 0.4, "lo");
  for (const z of [38.5, 54.5]) comp(140, z, 142, z + 2.6, 1, "lo");
  comp(150, 66, 152, 68, 0.9, "hi");
  // decoupling, test points
  for (let i = 0; i < 6; i++) comp(6 + i * 3.4, 40, 8 + i * 3.4, 41.4, 0.7, "lo");
  const tps = [0, 1, 2, 3, 4].map((i) => face(2 + i * 6, 24));
  parts.sort((a, b) => a.key - b.key);
  const pin1 = Dots([at([31.2, y1 + 1.55, 45.8 + BDZ])], { size: 0.45, tone: "hi" });
  const svg =
    board +
    holeRings +
    Ln(tps.map((p) => k.sideRing(p, 1.3, "y", P, 12)).join(""), { tone: "lo" }) +
    Dots(tps.map(at), { size: 0.4 }) +
    parts.map((p) => p.svg).join("") +
    Ln(leads.join(""), { tone: "lo" }) +
    pin1 +
    Dots(pins, { size: 0.5, tone: "mid" });
  put("bms", [75, y1, 47 + BDZ], svg, { name: id, shapes });
}

// ---------------------------------------------------------------- sense FPC, thermistors and harness (senzori)
const FPC = { x: -196, y: 189, w: 392, d: 8, r: 1.5 };
{
  const pads = SENSE.map((s) => ringD(s.x, 191, 1.8, Z.fpc, 12)).join("");
  const traces = Ln(k.lineOnTop([FPC.x, 195.4], [FPC.x + FPC.w, 195.4], Z.fpc, P) + k.lineOnTop([FPC.x, 192.8], [FPC.x + FPC.w, 192.8], Z.fpc, P), { tone: "faint" });
  const id = "senzori.fpc";
  put("senzori", [0, 193, Z.fpc], S(k.slabOf(FPC, Z.tb, Z.fpc - Z.tb, P, 3), { tone: "mid", crease: "none" }) + traces + Ln(pads, { tone: "lo" }) + Dots(SENSE.map((s) => at([s.x, 191, Z.fpc])), { size: 0.5, tone: "hi" }), {
    name: id,
    shapes: [slabShape(FPC, Z.tb, Z.fpc - Z.tb, { name: id })],
  });
  for (const node of NTC_NODES) {
    const x = SENSE.find((s) => s.node === node).x;
    const plan = { x: x - 1.8, y: 193.6, w: 3.6, d: 1.8, r: 0.3 };
    slabItem("senzori", plan, Z.fpc, 1.1, { tone: "hi", steps: 2, bevel: 0, name: "senzori.ntc", extra: Dots([at([x - 2.4, 194.5, Z.fpc]), at([x + 2.4, 194.5, Z.fpc])], { size: 0.4, tone: "mid" }) });
  }
  // FPC connector and the round harness down to J1 on the board
  const CON = { x: 92, y: 189.5, w: 16, d: 7, r: 0.8 };
  const conTop = Z.fpc + 6;
  slabItem("senzori", CON, Z.fpc, 6, { tone: "hi", steps: 3, bevel: 0.4, name: "senzori.connector", extra: Ln(k.planOutline(k.insetPlan(CON, 1.4), conTop, P, 2), { tone: "faint" }) });
  const r = 2.2;
  const j1 = [100, BOARD.y + BOARD.d + 4.3, 76 + BDZ];
  const route = G.fillet([[100, 193, conTop], [100, 193, 108], [100, j1[1], 108], j1], 8, 12, { P, tube: r });
  const total = G.pathLength(route);
  const SHELL = 5;
  const cid = "senzori.harness";
  R.route(cid, route, r, { owner: cid, limp: true, gaps: [[total - SHELL, total]], rims: [r, 3.8], free: [false, true], piece: "senzori", move: RIDES.senzori, ride: "senzori" });
  tubePieces(route, r, P, { maxLength: 14, spacing: 1, gaps: [[total - SHELL, total]], rings: { pitch: 2.2, fade: [0.1, 0.55] } }).forEach((part, index) =>
    put("senzori", part.mid, tubeSvg(part, { tone: "mid" }) + (part.rings ? "" : ""), { name: `${cid}:${index}`, shapes: [A.tube(part.points, part.radii)], data: {} }),
  );
  const tangent = G.tangentAlong(route, total);
  const F = G.frameAlong(j1, tangent);
  const shellId = `${cid}.shell`;
  put("senzori", G.add3(j1, G.mul3(tangent, -SHELL / 2)), S(G.disc(-SHELL, 0, 3.8, F, P, { bevel: 0.25 }), { tone: "hi" }) + Ln(G.arcOf(F, -SHELL + 1.2, 3.8, P), { tone: "faint" }), { name: shellId, bias: 0.1, shapes: [record(A.disc(F, -SHELL, 0, 3.8, { name: shellId, owner: cid }))] });
}

// ---------------------------------------------------------------- HV link and the fixture's HV post
{
  // porcelain-style insulator: a base flange, a body with three creepage sheds, a metal cap
  const stack = [[13, 0, 4, "mid"], [9, 4, 18, "mid"], [12.5, 18, 20.5, "mid"], [9, 20.5, 36, "mid"], [12.5, 36, 38.5, "mid"], [9, 38.5, 54, "mid"], [12.5, 54, 56.5, "mid"], [9, 56.5, 70, "mid"], [11, 70, Z.tb, "hi"]];
  const id = "stand.hv-post";
  const [px, py] = POST;
  const bolts = Dots([45, 135, 225, 315].map((a) => at([px + 11 * Math.cos((a * Math.PI) / 180), py + 11 * Math.sin((a * Math.PI) / 180), 4])), { size: 0.42 });
  const postSvg = stack.map(([r, z0, z1, tone]) => S(k.cylinder(px, py, r, z0, z1 - z0, P, 40, r > 10 ? 0.4 : 0), { tone })).join("") + bolts;
  put("stand", [px, py, 40], postSvg, { name: id, shapes: stack.map(([r, z0, z1]) => record(A.cylinder(px, py, r, z0, z1 - z0, { name: id, owner: id }))) });
  const BAR = { x: 203.5, y: -10, w: POST[0] + 11 - 203.5, d: 20, r: 1.5 };
  const SLEEVE = { x: 222, y: -10.7, w: 48, d: 21.4, r: 2.2 };
  const lid = "legatura.bar";
  const sleeveSeams = Ln(k.sideSeam(SLEEVE, 89, P, 3), { tone: "faint" });
  const svg = S(k.slabOf(BAR, Z.tb, 3, P, 3, 0.4), { tone: "hi" }) + S(k.slabOf(SLEEVE, Z.tb - 0.6, 4.2, P, 4, 0.3), { tone: "lo", inner: sleeveSeams });
  put("legatura", [250, 0, Z.tb + 1.5], svg, { name: lid, shapes: [record(A.slab(BAR, Z.tb, 3, { name: lid, owner: lid }, 3)), record(A.slab(SLEEVE, Z.tb - 0.6, 4.2, { name: `${lid}.sleeve`, owner: lid }, 4))] });
  nut("legatura", 209.5, 0, Z.tb + 3, { name: "legatura.nut-plus" });
  nut("legatura", POST[0], POST[1], Z.tb + 3, { name: "legatura.nut-post" });
}

// ---------------------------------------------------------------- settle, emit
// depth is solved on the uniform shares, the prefix states and every 12th replayed spring frame
// (opening, closing and reversals at every stagger boundary) on a 0.5 px raster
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

const LABEL = `Modul de baterie 10s31p pe un dispozitiv de test: ${M.cells} de celule cilindrice Molicel P50B în două suporturi de polimer, bare colectoare de cupru nichelat cu un fir de legătură pentru fiecare celulă, cablaj de măsură cu 8 termistori, o placă BMS slave cu BQ79616-Q1 pe latura din față, plăci de capăt și laterale, borne HV cu bara spre modulul următor și placa de răcire de dedesubt.`;
const backSvg = k.figureSvg({ width: W, height: H, label: LABEL, body: back, className: "mb-back" });
const frontSvg = `<svg xmlns="http://www.w3.org/2000/svg" class="iso-svg mb-front" viewBox="0 0 ${W} ${H}" aria-hidden="true"><g class="mb-module">${groupsSvg.join("")}</g></svg>`;

const unit = (vector) => {
  const o = at([0, 0, 0]);
  const p = at(vector);
  return [p[0] - o[0], p[1] - o[1]];
};
const DATA = {
  W,
  H,
  V,
  EX: unit([1, 0, 0]),
  EY: unit([0, 1, 0]),
  EZ: unit([0, 0, 1]),
  origin: at([0, 0, 0]),
  colX: COLX,
  columns: LAYOUT.columns,
  rides: RIDES,
  stagger: STAGGER,
  spring: SPRING,
  order: ORDER,
  names: PIECES,
  rideOf: { capete: ["capP", "capM"], laterale: ["latP", "latM"] },
};

const PARTS = ORDER.map((id, index) => `<button type="button" class="mb-part" data-part="${id}"><span class="mb-num">${String(index + 1).padStart(2, "0")}</span>${PIECES[id]}</button>`).join("");
const corners = `<div class="iso-plate-corners" aria-hidden="true"><span class="iso-plate-corner" data-corner="fig">Fig 1</span><span class="iso-plate-corner" data-corner="title">Modul baterie 10s31p</span><span class="iso-plate-corner" data-corner="readout" data-readout>${SAY.rest}</span></div>`;
const controls = `<div class="mb-controls"><span class="mb-hint">Treceți cu mouse-ul peste modul ca să-l desfaceți</span><span class="mb-live" aria-live="polite" data-live></span></div>`;
const stage = `<div class="mb-stage" tabindex="0" role="slider" aria-label="Modul de baterie 10s31p. Treceți cu mouse-ul sau folosiți săgețile stânga și dreapta ca să-l desfaceți pe subansambluri; săgețile sus și jos aleg un grup de celule sau o bară; Spațiu desface sau asamblează; Escape îl asamblează la loc." aria-valuemin="0" aria-valuemax="${ORDER.length}" aria-valuenow="0" aria-valuetext="Asamblat">${backSvg}${frontSvg}</div>`;
const caption =
  `${M.cells} de celule ${CELL.name} (Ø${ro(CELL.diameter, 2)} × ${ro(CELL.height, 2)} mm, ${ro(CELL.vNom)} V, ${ro(CELL.capacity)} Ah, ${ro(CELL.energy)} Wh, ${CELL.iCont} A continuu): câte ${MODULE.parallel} în paralel formează un grup, iar ${MODULE.series} grupuri în serie dau ${ro(M.vNom)} V nominal (${ro(M.vMax)} V încărcat, sub pragul de ${MODULE.classALimit} V c.c. al clasei A din ISO 6469-3), ${M.capacity} Ah și ${ro(M.energyKWh, 2)} kWh, cu ${ro(M.massCells)} kg de celule. ` +
  `Grupurile alternează orientarea, așa că 6 bare sus și 5 jos le leagă în serie; fiecare celulă atinge bara printr-un fir de aluminiu care se topește ca o siguranță dacă celula se scurtcircuitează. ` +
  `BQ79616-Q1 măsoară cele 11 noduri de tensiune și 8 termistori și vorbește prin lanțul izolat cu modulul următor. ${MODULE.packModules} module formează pachetul ${PACK.series}s${MODULE.parallel}p: ${ro(PACK.vNom, 0)} V nominal, ${ro(PACK.vMax, 0)} V maxim, ${ro(PACK.energyKWh, 1)} kWh. ` +
  `Pasul celulelor (23 mm), carcasa, placa de răcire și dispozitivul de test au dimensiuni alese plauzibil, nepublicate.`;
const body = `<figure class="iso-figure mb"><div class="iso-plate">${corners}${stage}${controls}</div><figcaption class="iso-legend"><span class="mb-parts">${PARTS}</span><span class="iso-caption">${caption}</span></figcaption></figure>`;

const strip = (text) => text.replace(/^export /gm, "");
const CSS = readFileSync(join(HERE, "modul-baterie.css"), "utf8");
const MODEL = strip(readFileSync(join(HERE, "model.mjs"), "utf8"));
const LIVE = readFileSync(join(HERE, "live.js"), "utf8").replace("__DATA__", JSON.stringify(DATA));
// one settle, both themes: the drawing is the same, only the tokens differ
for (const theme of ["dark", "light"]) {
  const page = k
    .pageHtml({ title: "Modul baterie 10s31p", theme, body: `<style>${CSS}</style>${body}`, script: kitScript() + MODEL + LIVE, width: 960 })
    .replace('<html lang="en">', '<html lang="ro">');
  const name = theme === "light" ? "modul-baterie-light.html" : "modul-baterie.html";
  writeFileSync(join(HERE, name), page);
  console.log("wrote", name, `${(page.length / 1024).toFixed(0)} KB`, `${R.items.length} items`, `${R.solids.length} solids`);
}

// The harness rises from the FPC connector beside busbar 8's sense tab and drops over the side plate
// to J1. The audit takes the thin busbar plate for a rod whose radius is half its width, so the
// harness's bend over the module edge "lands" on it; at 8x the bend is clear of the plate's edge
// and every crossing is on a straight (shots/zoom-harness.png), so this pair is excused.
const CROWD_OK = [["senzori.harness", "bare.busbar-8"]];
A.auditOrExit(R, P, { crowd: CROWD_OK });
