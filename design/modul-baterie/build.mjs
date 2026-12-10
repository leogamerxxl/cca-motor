// Fig. 7 — Modulul de baterie 10s31p (același modul ca în Fig. 6): 310 celule Molicel P50B în
// zece rânduri, bare colectoare cu legături de fir pe celulă, cablaj de măsură, BMS slave
// BQ79616-Q1, carcasă etanșă răcită direct cu ulei dielectric, pe un dispozitiv de test.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "../kit/iso-kit.mjs";
import * as G from "../kit/lathe.mjs";
import { tubePieces, tubeSvg } from "../kit/tube.mjs";
import * as A from "../kit/audit.mjs";
import { kitScript, modelScript } from "../scripts/inline-kit.mjs";
import { REZ, potriveste } from "../kit/rezultate.mjs";
import { CELL, MODULE, LAYOUT, BOND, OIL, moduleOf, packOf, bondOf, cellsOf, busbarsOf, rowY, sayings, ro } from "./model.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const QUICK = process.argv.includes("--quick");

// ---------------------------------------------------------------- truth
const M = moduleOf();
const PACK = packOf();
const BONDS = bondOf();
const SAY = sayings();
const CELLS = cellsOf();
const BUSBARS = busbarsOf();
if (CELLS.length !== M.cells) throw new Error("cell count");

// ---------------------------------------------------------------- world (mm)
const W = 1000;
const H = 640;
const AZIMUTH = 56;
const ELEVATION = 33;
const RC = CELL.diameter / 2;
const HL = LAYOUT.length / 2; // 380
const HW = LAYOUT.width / 2; // 106
const Z = { floor: LAYOUT.floor, spr: LAYOUT.spreader, bb: LAYOUT.bottomBar, lh: LAYOUT.lowerTop, uh: LAYOUT.upperBottom, top: LAYOUT.upperTop, tb: LAYOUT.topBar };
const CELL_TOP = Z.bb + CELL.height; // 78,15
const FILM = Z.tb + 0.3;
const RO = 7.6; // gaura din bară
const RH = 9.4; // buza suportului superior (mai mică decât celula, o ține)

const HOLD = { x: -368, y: -102, w: 736, d: 204, r: 2 };
const FLOOR = { x: -370, y: -HW, w: 740, d: 2 * HW, r: 1 };
const SPREAD = { x: -368, y: -102, w: 736, d: 204, r: 2 };
const END_P = { x: 370, y: -HW, w: 10, d: 2 * HW, r: 0.8 };
const END_M = { x: -380, y: -HW, w: 10, d: 2 * HW, r: 0.8 };
const SIDE_P = { x: -370, y: 103, w: 740, d: 3, r: 0.6 };
const SIDE_M = { x: -370, y: -HW, w: 740, d: 3, r: 0.6 };
const PALLET = { x: -505, y: -150, w: 960, d: 326, r: 8 };
const PALLET_H = 14;
const FOOT_H = 8;
const BUS_X0 = -358; // barele de sus încep după banda de măsură
const BUS_X1 = 367.2;
const POST_X = -350;
const FIX_X = -450;
const BOARD = { x: -350, y: -74, w: 112, d: 148, r: 1.2 };
const BZ = 90; // fața de jos a plăcii BMS
const BT = 1.6;
const BOARD_TOP = BZ + BT;
const LANE = { x0: -368.8, x1: -360 }; // folia de măsură
const DAISY = { y: 34, z: 96.1 }; // centre of the COML connector's face (board top 91,6 + 9 / 2)

// plate boundaries: halfway between rows, minus half of a 1,2 mm gap
const mid = (j) => (rowY(j) + rowY(j + 1)) / 2;
const EDGE = 101.2;
function barSpan(b) {
  const [first, last] = [b.rows[0], b.rows[b.rows.length - 1]];
  const y0 = first === 0 ? -EDGE : mid(first - 1) + 0.6;
  const y1 = last === LAYOUT.rows - 1 ? EDGE : mid(last) - 0.6;
  return [y0, y1];
}
const POST_Y = { "-": (barSpan(BUSBARS[0])[0] + barSpan(BUSBARS[0])[1]) / 2, "+": (barSpan(BUSBARS[10])[0] + barSpan(BUSBARS[10])[1]) / 2 };

// Assemblies. `ride` names the spring that moves an item; `piece` the assembly it highlights with.
const RIDES = {
  legatura: [0, 0, 80],
  bms: [0, 0, 95],
  senzori: [0, 0, 75],
  bare: [0, 0, 60],
  latP: [0, 70, 0],
  latM: [0, -50, 0],
  capP: [60, 0, 0],
  capM: [-40, 0, 0],
  bloc: [0, 0, 40],
  racire: [0, 0, 0],
  stand: [0, 0, 0],
};
const STAGGER = ["legatura", "bms", "senzori", "bare", "latP", "latM", "capP", "capM", "bloc", "racire", "stand"];
const SPRING = { stagger: 0.035, stiffness: 64, damping: 14.2, substeps: 4 };
const PIECES = {
  bloc: `Bloc de celule (${MODULE.series * MODULE.parallel} × P50B)`,
  bare: "Bare colectoare și fire de legătură",
  senzori: "Folie de măsură și termistori",
  bms: "BMS slave BQ79616-Q1",
  legatura: "Borne HV și bare spre dispozitiv",
  capete: "Plăci de capăt și șuruburi",
  laterale: "Pereți laterali",
  racire: "Răcire cu ulei dielectric",
  stand: "Dispozitiv de test",
};
const ORDER = ["bloc", "bare", "senzori", "bms", "legatura", "capete", "laterale", "racire"];

// ---------------------------------------------------------------- camera
const extent = [];
const boxPts = (x0, y0, z0, x1, y1, z1, move = [0, 0, 0]) => {
  for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) extent.push([x + move[0], y + move[1], z + move[2]]);
};
boxPts(PALLET.x, PALLET.y, -PALLET_H - FOOT_H, PALLET.x + PALLET.w, PALLET.y + PALLET.d, 0);
boxPts(-380, -HW, 0, 380, HW, 104);
boxPts(BOARD.x - 25, BOARD.y, BZ, BOARD.x + BOARD.w, BOARD.y + BOARD.d, 100, RIDES.bms);
boxPts(-HL, -HW, 80, HL, HW, 85, RIDES.bare);
boxPts(-470, -100, 88, -330, 100, 101, RIDES.legatura);
boxPts(370, -HW, 0, 404, HW, 82, RIDES.capP);
boxPts(-370, -HW, 3, 370, -103, 82, RIDES.latM);
boxPts(-370, 103, 3, 370, HW, 82, RIDES.latP);
const P = k.fitProjection(extent, W, H, { pad: 20, azimuth: AZIMUTH, elevation: ELEVATION });
const V = G.viewOf(P);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const Ln = (d, style) => k.lineSvg(d, style);
const Dots = (points, style) => k.dotsSvg(points, style);
const ringD = (x, y, r, z, steps = 20) => k.ring(x, y, r, z, P, steps);
const fillD = (d, shade = 1) => `<path class="iso-shade" data-shade="${shade}" d="${d}"/>`;
const topFill = (d) => `<path class="iso-top" d="${d}"/>`;
const TOWARD = k.towardViewer(P);

// ---------------------------------------------------------------- recorder
const R = A.recorder(P, { order: STAGGER, spring: SPRING });
const { nameFor } = R;
const record = R.solid;
function put(piece, ref, svg, { ride = piece, bias = 0, shapes = [], name, data = {} } = {}) {
  return R.put({ piece, ride, at: ref, bias, svg, move: RIDES[ride], shapes, name: name ?? nameFor(`${piece}.item`), data });
}
const slabShape = (plan, z, h, meta) => record(A.slab(plan, z, h, meta, 4));
function slabItem(piece, plan, z, h, { ride = piece, tone = "mid", steps = 3, bevel = 0.5, crease, extra = "", inner = "", bias = 0, name, data, lit } = {}) {
  const id = nameFor(name ?? `${piece}.slab`);
  const svg = S(k.slabOf(plan, z, h, P, steps, bevel), { tone, crease, inner, lit }) + extra;
  return put(piece, [plan.x + plan.w / 2, plan.y + plan.d / 2, z + h / 2], svg, { ride, bias, name: id, data, shapes: [slabShape(plan, z, h, { name: id })] });
}
const boxSvg = (x0, y0, z0, x1, y1, z1, style = {}, bevel = 0) => S(k.slabOf({ x: x0, y: y0, w: x1 - x0, d: y1 - y0, r: Math.min(0.3, (x1 - x0) / 4, (y1 - y0) / 4) }, z0, z1 - z0, P, 2, bevel), style);
const hexRing = (cx, cy, r, phase = 0) => Array.from({ length: 6 }, (_, i) => [cx + r * Math.cos(phase + (i * Math.PI) / 3), cy + r * Math.sin(phase + (i * Math.PI) / 3)]);
const upFrame = (x, y, z) => G.frameOf([x, y, z], [0, 0, 1], [1, 0, 0], [0, 1, 0]);

// A closed rounded slot drawn in a vertical face plane: axis "y" (face y = c) or "x" (face x = c).
function faceSlot(axis, c, u0, u1, z0, z1, r) {
  const pts = [];
  const arc = (cu, cz, a0) => {
    for (let i = 0; i <= 5; i++) {
      const a = a0 + (i / 5) * (Math.PI / 2);
      const u = cu + r * Math.cos(a);
      const z = cz + r * Math.sin(a);
      pts.push(axis === "y" ? [u, c, z] : [c, u, z]);
    }
  };
  arc(u1 - r, z1 - r, 0);
  arc(u0 + r, z1 - r, Math.PI / 2);
  arc(u0 + r, z0 + r, Math.PI);
  arc(u1 - r, z0 + r, (3 * Math.PI) / 2);
  return k.pathOf(pts.map(at), true);
}

// Ellipse of a horizontal circle on screen, and the convex intersection of two of them:
// what shows of a cell end through a round hole (the hole's rim at one height, its wall's foot at another).
const ellipse = (x, y, r, z, n = 28) => Array.from({ length: n }, (_, i) => at([x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI), z]));
function clipConvex(subject, clip) {
  const area = clip.reduce((s, p, i) => s + p[0] * clip[(i + 1) % clip.length][1] - clip[(i + 1) % clip.length][0] * p[1], 0);
  const sign = Math.sign(area);
  let out = subject;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i];
    const b = clip[(i + 1) % clip.length];
    const inside = (p) => sign * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) >= 0;
    const cut = (p, q) => {
      const d1 = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
      const d2 = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
      const t = d1 / (d1 - d2);
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    };
    const next = [];
    for (let j = 0; j < out.length; j++) {
      const p = out[j];
      const q = out[(j + 1) % out.length];
      if (inside(q)) {
        if (!inside(p)) next.push(cut(p, q));
        next.push(q);
      } else if (inside(p)) next.push(cut(p, q));
    }
    out = next;
  }
  return out;
}
const lensOf = (c, r, zRim, zFoot) => k.pathOf(clipConvex(ellipse(c.x, c.y, r, zFoot), ellipse(c.x, c.y, r, zRim)), true);

// A hole with the cell end seen through it: dark wall, lit lens of cell end, rim, the + button.
function holeSvg(c, r, zRim, zFoot, zCap) {
  const rim = ringD(c.x, c.y, r, zRim, 28);
  let svg = fillD(rim, 0) + topFill(lensOf(c, r, zRim, zFoot)) + Ln(rim, { tone: "lo" });
  if (c.up === "+") svg += Ln(ringD(c.x, c.y, 3.6, zCap, 16), { tone: "mid" });
  return svg;
}

// ---------------------------------------------------------------- back layer: the test pallet
const back = [];
back.push(`<path class="iso-halo" d="${k.haloOf(PALLET, -PALLET_H - FOOT_H, PALLET_H, P)}"/>`);
const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P));
for (const [x, y] of byDepth(k.corners(PALLET, 30))) {
  back.push(S(k.cylinder(x, y, 13, -PALLET_H - FOOT_H, 2, P, 32), { tone: "lo" }));
  back.push(S(k.cylinder(x, y, 10, -PALLET_H - FOOT_H + 2, FOOT_H - 2, P, 32), { tone: "mid" }));
  record(A.cylinder(x, y, 13, -PALLET_H - FOOT_H, 2, { name: "stand.foot-flange" }));
  record(A.cylinder(x, y, 10, -PALLET_H - FOOT_H + 2, FOOT_H - 2, { name: "stand.foot" }));
}
back.push(S(k.slabOf(PALLET, -PALLET_H, PALLET_H, P, 8, 1.6), { tone: "mid", inner: Ln(k.sideSeam(PALLET, -PALLET_H / 2, P, 8), { tone: "faint" }) }));
record(A.slab(PALLET, -PALLET_H, PALLET_H, { name: "stand.pallet" }, 8));
back.push(Ln(k.planOutline(k.insetPlan(PALLET, 8), 0, P), { tone: "lo" }));
const PALLET_SCREWS = k.corners(PALLET, 16);
back.push(Ln(PALLET_SCREWS.map(([x, y]) => ringD(x, y, 3, 0, 18)).join(""), { tone: "lo" }));
back.push(Dots(PALLET_SCREWS.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
// ruler strip along the front edge, 10 mm ticks with a major every 50 mm
const RULER = { x: -420, y: 160, w: 820, d: 8, r: 1 };
back.push(S(k.slabOf(RULER, 0, 0.6, P, 3), { tone: "lo", crease: "none" }));
record(A.slab(RULER, 0, 0.6, { name: "stand.ruler" }));
const ticks = k.topTicks(RULER.x + 10, RULER.x + RULER.w - 10, 10, 5, RULER.y + 0.8, 0.6, [2.4, 4.4], P);
back.push(Ln(ticks.minor, { tone: "lo" }), Ln(ticks.major, { tone: "mid" }));
back.push(Dots([at([RULER.x + 4, RULER.y + 4, 0.6]), at([RULER.x + RULER.w - 4, RULER.y + 4, 0.6])], { size: 0.45 }));
// fixture label plate
const PLABEL = { x: -492, y: 124, w: 44, d: 28, r: 1.5 };
back.push(S(k.slabOf(PLABEL, 0, 0.8, P, 4), { tone: "lo" }));
record(A.slab(PLABEL, 0, 0.8, { name: "stand.label" }));
back.push(Ln(k.planOutline(k.insetPlan(PLABEL, 1.8), 0.8, P, 4), { tone: "faint" }));
back.push(Ln([0, 1, 2].map((i) => k.lineOnTop([PLABEL.x + 7, PLABEL.y + 8 + i * 6], [PLABEL.x + PLABEL.w - 7 - i * 8, PLABEL.y + 8 + i * 6], 0.8, P)).join(""), { tone: "lo", free: true }));
back.push(Dots([at([PLABEL.x + 3.6, PLABEL.y + 3.6, 0.8]), at([PLABEL.x + PLABEL.w - 3.6, PLABEL.y + PLABEL.d - 3.6, 0.8])], { size: 0.42 }));
// locating pins outside the module's corners (clear of every explode path)
for (const [x, y] of [[-390, -116], [390, -116], [-390, 116], [390, 116]]) {
  back.push(S(k.cylinder(x, y, 3, 0, 9, P, 20, 0.3), { tone: "mid" }));
  record(A.cylinder(x, y, 3, 0, 9, { name: "stand.pin" }));
}

// ---------------------------------------------------------------- oil cooling (racire): housing floor and spreader plate
{
  slabItem("racire", FLOOR, 0, Z.floor, { tone: "mid", steps: 3, bevel: 0.4, name: "racire.floor" });
  // the spreader plate: oil from the inlet runs along it and rises through slots between the rows
  const slots = [];
  for (let j = 0; j < LAYOUT.rows - 1; j++) {
    const y = mid(j);
    for (let n = 0; n < 9; n++) {
      const x0 = -340 + n * 78;
      slots.push(k.planOutline({ x: x0, y: y - 2.2, w: 56, d: 4.4, r: 2.2 }, Z.spr, P, 3));
    }
  }
  const header = k.planOutline({ x: 330, y: -60, w: 28, d: 120, r: 4 }, Z.spr, P, 4);
  slabItem("racire", SPREAD, Z.floor, Z.spr - Z.floor, { tone: "lo", steps: 3, bevel: 0.3, name: "racire.spreader", extra: Ln(slots.join(""), { tone: "faint" }) + Ln(header, { tone: "lo" }), inner: Ln(k.sideSeam(SPREAD, (Z.floor + Z.spr) / 2, P, 3), { tone: "faint" }) });
}

// ---------------------------------------------------------------- cell block (bloc)
{
  const lowSlots = [];
  for (let n = 0; n < 15; n++) lowSlots.push(faceSlot("y", 102, -350 + n * 48, -322 + n * 48, 11.5, 18.5, 3));
  const endSlots = [];
  for (let n = 0; n < 4; n++) endSlots.push(faceSlot("x", 368, -88 + n * 46, -58 + n * 46, 11.5, 18.5, 3));
  slabItem("bloc", HOLD, Z.bb, Z.lh - Z.bb, { tone: "mid", steps: 3, bevel: 0.5, name: "bloc.holder-low", extra: Ln(lowSlots.join("") + endSlots.join(""), { tone: "lo" }), data: { z: (Z.bb + Z.lh) / 2 } });
  // the 310 cells are one item: they stand side by side at one height, so they sort among
  // themselves by depth, and every other part is wholly in front of or behind the field
  const field = [...CELLS].sort((a, b) => k.depthOf([a.x, a.y, 0], P) - k.depthOf([b.x, b.y, 0], P));
  const cellSvg = (c) => S(k.cylinder(c.x, c.y, RC, Z.lh, Z.uh - Z.lh, P, 28), { tone: "hi", crease: "none" });
  put("bloc", [0, 0, (Z.lh + Z.uh) / 2], field.map((c) => `<g data-g="${c.group}">${cellSvg(c)}</g>`).join(""), {
    name: "bloc.cells",
    data: { z: (Z.lh + Z.uh) / 2 },
    shapes: CELLS.map((c) => record(A.cylinder(c.x, c.y, RC, Z.lh, Z.uh - Z.lh, { name: `bloc.cell-${c.j}-${c.i}`, owner: "bloc.cells" }))),
  });
  const groups = Array.from({ length: MODULE.series }, (_, i) => i + 1).map((g) => {
    const list = CELLS.filter((c) => c.group === g);
    return `<g data-g="${g}">${list.map((c) => holeSvg(c, RH, Z.top, CELL_TOP, CELL_TOP)).join("")}</g>`;
  });
  const gasket = Ln(k.sideSeam(HOLD, 77, P, 3), { tone: "faint" });
  slabItem("bloc", HOLD, Z.uh, Z.top - Z.uh, { tone: "mid", steps: 3, bevel: 0.5, name: "bloc.holder-up", inner: gasket, extra: groups.join(""), data: { z: Z.top } });
}

// ---------------------------------------------------------------- busbars (bare)
const topBars = BUSBARS.filter((b) => b.top);
const bottomBars = BUSBARS.filter((b) => !b.top);
const BOND_START = RO + 3; // the wire leaves the bar 3 mm back from the hole's rim
{
  for (const b of topBars) {
    const [y0, y1] = barSpan(b);
    const plan = { x: BUS_X0, y: y0, w: BUS_X1 - BUS_X0, d: y1 - y0, r: 0.8 };
    const id = `bare.busbar-${b.node}`;
    const groups = b.groups.map((g) => {
      const list = CELLS.filter((c) => c.group === g);
      const bonds = [];
      const feet = [];
      for (const c of list) {
        const rf = c.up === "+" ? 1.6 : 5;
        for (const o of [-1.2, 0, 1.2]) {
          const s = [c.x + BOND_START, c.y + o, Z.tb];
          const f = [c.x + rf, c.y + o, Z.top];
          const a = [c.x + (BOND_START + rf) / 2, c.y + o, Z.tb + 2.6];
          const pts = Array.from({ length: 7 }, (_, i) => {
            const t = i / 6;
            return [0, 1, 2].map((d) => (1 - t) * (1 - t) * s[d] + 2 * (1 - t) * t * a[d] + t * t * f[d]);
          });
          bonds.push(k.pathOf(pts.map(at)));
          feet.push(at(s), at(f));
        }
      }
      return `<g data-g="${g}">${list.map((c) => holeSvg(c, RO, Z.tb, Z.top, Z.top)).join("")}${Ln(bonds.join(""), { tone: "mid" })}${Dots(feet, { size: 0.3, tone: "hi" })}</g>`;
    });
    put("bare", [plan.x + plan.w / 2, (y0 + y1) / 2, Z.tb], S(k.slabOf(plan, Z.top, Z.tb - Z.top, P, 2, 0.3), { tone: "hi" }) + groups.join(""), {
      name: id,
      data: { sub: b.node },
      shapes: [slabShape(plan, Z.top, Z.tb - Z.top, { name: id })],
    });
  }
  // bottom busbars ride with the cell block; each climbs the block's −x end to the sense lane
  for (const b of bottomBars) {
    const [y0, y1] = barSpan(b);
    const yc = (y0 + y1) / 2;
    const id = `bare.busbar-${b.node}`;
    const plan = { x: -368.8, y: y0, w: 366 + 368.8, d: y1 - y0, r: 0.8 };
    slabItem("bare", plan, Z.spr, Z.bb - Z.spr, { ride: "bloc", tone: "hi", steps: 2, bevel: 0.2, name: id, data: { sub: b.node } });
    const strap = { x: -368.8, y: yc - 4, w: 0.8, d: 8, r: 0.2 };
    slabItem("bare", strap, Z.bb, Z.top - Z.bb, { ride: "bloc", tone: "hi", steps: 2, bevel: 0, name: `bare.strap-${b.node}`, data: { sub: b.node } });
    const leg = { x: -368.8, y: yc - 4, w: 2.8, d: 8, r: 0.2 };
    slabItem("bare", leg, Z.top, Z.tb - Z.top, { ride: "bloc", tone: "hi", steps: 2, bevel: 0, name: `bare.strap-top-${b.node}`, data: { sub: b.node } });
  }
}

// ---------------------------------------------------------------- terminals: boss, stud and the link bars
// The stud stays on its busbar (or on the fixture post); the link bar is a slotted lug whose slot
// opens toward the viewer, so the stud stands in front of the lug, and the nut rings the stud.
function slotted(ring, studs, w) {
  // splice a slot from each stud centre toward the viewer, out through the outline
  let poly = ring;
  const d = TOWARD;
  const n = [-d[1], d[0]];
  for (const [sx, sy] of studs) {
    const hit = (ox, oy) => {
      let best = null;
      for (let i = 0; i < poly.length; i++) {
        const [ax, ay] = poly[i];
        const [bx, by] = poly[(i + 1) % poly.length];
        const ex = bx - ax;
        const ey = by - ay;
        const den = d[0] * ey - d[1] * ex;
        if (Math.abs(den) < 1e-9) continue;
        const t = ((ax - ox) * ey - (ay - oy) * ex) / den;
        const u = ((ax - ox) * d[1] - (ay - oy) * d[0]) / den;
        if (t > 0 && u >= 0 && u <= 1 && (!best || t < best.t)) best = { t, i, p: [ox + d[0] * t, oy + d[1] * t] };
      }
      return best;
    };
    const left = hit(sx + n[0] * w, sy + n[1] * w);
    const right = hit(sx - n[0] * w, sy - n[1] * w);
    // CCW ring: the walk meets the right side (−n) first, then the left side (+n)
    const out = [left.p];
    for (let i = (left.i + 1) % poly.length; ; i = (i + 1) % poly.length) {
      out.push(poly[i]);
      if (i === right.i) break;
    }
    out.push(right.p, [sx - n[0] * w, sy - n[1] * w]);
    const a0 = Math.atan2(-n[1], -n[0]);
    for (let s = 1; s < 12; s++) {
      const a = a0 - (s / 12) * Math.PI;
      out.push([sx + w * Math.cos(a), sy + w * Math.sin(a)]);
    }
    out.push([sx + n[0] * w, sy + n[1] * w]);
    poly = out;
  }
  return poly;
}
const ccw = (ring) => {
  const area = ring.reduce((s, p, i) => s + p[0] * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * p[1], 0);
  return area < 0 ? [...ring].reverse() : ring;
};
const STUD_R = 4;
const Z_BOSS = 88;
const Z_BAR = 92;
const Z_NUT = 98;
// The nuts are cap (acorn) nuts, M8 DIN 1587: the stud ends inside a blind bore, so while a nut
// rides up it never rings the stud on screen; the bore is cut from the nut's recorded shape.
const Z_STUD = Z_NUT - 1;
const DOME = [[0, 6.3], [1.2, 5.9], [2.2, 4.8], [3, 3.2], [3.4, 1.2], [3.45, 0]];
function studItems(piece, ride, x, y, base) {
  const sid = nameFor(`${piece}.stud`);
  put(piece, [x, y, (Z_BOSS + Z_STUD) / 2], S(k.cylinder(x, y, STUD_R, Z_BOSS, Z_STUD - Z_BOSS, P, 24, 0.4), { tone: "hi", crease: "none" }), {
    ride,
    name: sid,
    shapes: [record(A.cylinder(x, y, STUD_R, Z_BOSS, Z_STUD - Z_BOSS, { name: sid, owner: base }))],
  });
}
function nutItem(x, y) {
  const id = nameFor("legatura.nut");
  const hex = hexRing(x, y, 7.4, Math.PI / 6);
  const F = upFrame(x, y, Z_NUT);
  const svg = S(k.extrude(hex, Z_BAR, Z_NUT - Z_BAR, P, { bevel: 0.5 }), { tone: "hi" }) + S(G.solidOf(DOME, F, P), { tone: "hi" });
  const bore = A.cylinder(x, y, STUD_R + 0.1, Z_BAR - 0.2, Z_STUD + 0.2 - (Z_BAR - 0.2), { name: `${id}.bore` });
  put("legatura", [x, y, (Z_BAR + Z_NUT) / 2], svg, {
    name: id,
    shapes: [record(A.extruded(hex, Z_BAR, Z_NUT - Z_BAR, { name: id, owner: id, cut: bore })), record(A.solid(F, DOME, { name: `${id}.dome`, owner: id }))],
  });
}
{
  for (const sign of ["-", "+"]) {
    const y = POST_Y[sign];
    // boss on the end busbar
    const bid = `bare.boss${sign === "+" ? "-plus" : "-minus"}`;
    put("bare", [POST_X, y, (Z.tb + Z_BOSS) / 2], S(k.cylinder(POST_X, y, 6.4, Z.tb, Z_BOSS - Z.tb, P, 32, 0.3), { tone: "hi" }), {
      name: bid,
      data: { sub: sign === "+" ? 10 : 0 },
      shapes: [record(A.cylinder(POST_X, y, 6.4, Z.tb, Z_BOSS - Z.tb, { name: bid }))],
    });
    studItems("bare", "bare", POST_X, y, bid);
    // the fixture's HV post: porcelain-style insulator with three creepage sheds and a metal cap
    const stack = [[13, 0, 4, "mid"], [9, 4, 18, "mid"], [12.5, 18, 20.5, "mid"], [9, 20.5, 36, "mid"], [12.5, 36, 38.5, "mid"], [9, 38.5, 54, "mid"], [12.5, 54, 56.5, "mid"], [9, 56.5, 72, "mid"], [11, 72, Z_BOSS, "hi"]];
    const pid = nameFor("stand.hv-post");
    const bolts = Dots([45, 135, 225, 315].map((a) => at([FIX_X + 11 * Math.cos((a * Math.PI) / 180), y + 11 * Math.sin((a * Math.PI) / 180), 4])), { size: 0.42 });
    const postSvg = stack.map(([r, z0, z1, tone]) => S(k.cylinder(FIX_X, y, r, z0, z1 - z0, P, 40, r > 10 ? 0.4 : 0), { tone })).join("") + bolts;
    put("stand", [FIX_X, y, 40], postSvg, { name: pid, shapes: stack.map(([r, z0, z1]) => record(A.cylinder(FIX_X, y, r, z0, z1 - z0, { name: pid, owner: pid }))) });
    studItems("stand", "stand", FIX_X, y, pid);
    // the link bar: Cu, nickel-plated, slotted lugs at both ends, a shrink sleeve between
    const plan = { x: FIX_X - 12, y: y - 10, w: POST_X - FIX_X + 22, d: 20, r: 9.9 };
    const ring = slotted(ccw(k.ringOf(plan, 10)), [[POST_X, y], [FIX_X, y]], STUD_R + 0.25);
    const lid = nameFor("legatura.bar");
    const SLEEVE = { x: FIX_X + 26, y: y - 10.7, w: 46, d: 21.4, r: 2.2 };
    const sleeveSeams = Ln(k.sideSeam(SLEEVE, Z_BOSS + 2.1, P, 3), { tone: "faint" });
    const svg = S(k.extrude(ring, Z_BOSS, Z_BAR - Z_BOSS, P, { convex: false, bevel: 0.3 }), { tone: "hi" }) + S(k.slabOf(SLEEVE, Z_BOSS - 0.6, Z_BAR - Z_BOSS + 1.2, P, 4, 0.3), { tone: "lo", inner: sleeveSeams });
    put("legatura", [(POST_X + FIX_X) / 2, y, Z_BOSS + 2], svg, { name: lid, shapes: [record(A.extruded(ring, Z_BOSS, Z_BAR - Z_BOSS, { name: lid, owner: lid })), record(A.slab(SLEEVE, Z_BOSS - 0.6, Z_BAR - Z_BOSS + 1.2, { name: `${lid}.sleeve`, owner: lid }, 4))] });
    nutItem(POST_X, y);
    nutItem(FIX_X, y);
  }
}

// ---------------------------------------------------------------- end plates (capete) and side plates (laterale)
{
  for (const [plan, ride, sign] of [[END_P, "capP", 1], [END_M, "capM", -1]]) {
    const outer = sign > 0 ? plan.x + plan.w : plan.x;
    const lift = [-60, 60].flatMap((y) => [[outer - sign * 5, y]]);
    const extra = Ln(lift.map(([x, y]) => ringD(x, y, 2.6, Z.tb, 16)).join(""), { tone: "lo" }) + Dots(lift.map(([x, y]) => at([x, y, Z.tb])), { size: 0.45 });
    slabItem("capete", plan, 0, Z.tb, { ride, tone: "mid", steps: 3, bevel: 0.6, name: `capete.plate-${ride}`, inner: Ln(k.sideSeam(plan, 41, P, 3), { tone: "faint" }), extra });
    // socket-head cap screws M8 into the side plates' flanges
    for (const y of [-93.2, 93.2])
      for (const z of [16, 70]) {
        const F = G.frameOf([outer, y, z], [sign, 0, 0], [0, 1, 0], [0, 0, 1]);
        const id = nameFor(`capete.bolt-${ride}`);
        const profile = [[0, 6.5], [5, 6.5]];
        const face = G.dot3(F.a, V) > 0.12 ? Ln(G.circleOf(F, 5, 2.6, P, 6), { tone: "lo" }) + Ln(G.circleOf(F, 5, 5.4, P, 28), { tone: "faint" }) : "";
        const knurl = G.ribsOf(F, 0, 5, 6.5, 20, P, { fade: [0.1, 0.55], seams: true });
        put("capete", G.pointOf(F, 2.5, 0, 0), S(G.solidOf(profile, F, P), { tone: "hi" }) + k.fadedSvg(knurl, { tone: "faint" }) + face, { ride, name: id, bias: 0.2, shapes: [record(A.solid(F, profile, { name: id }))] });
      }
  }
  // oil ports on the +x end: inlet low, outlet high, quick couplings under transport caps
  for (const [port, label] of [[OIL.inlet, "inlet"], [OIL.outlet, "outlet"]]) {
    const F = G.frameOf([380, port.y, port.z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
    const profile = [[0, 9], [2, 9], [2, 6.4], [8, 6.4], [8, 4.6], [10, 4.6], [10, 5.6], [18, 5.6], [18, 4.8], [23, 4.8], [23.6, 4.2]];
    const id = nameFor(`racire.port-${label}`);
    const ribs = G.ribsOf(F, 10, 18, 5.6, 18, P, { fade: [0.1, 0.55], seams: true });
    const bolts = G.dot3(F.a, V) > 0.12 ? Dots(G.dotsOf(F, 2, 7.7, 4, P, { all: true, phase: Math.PI / 4 }), { size: 0.4 }) + Ln(G.circleOf(F, 23.6, 3.2, P, 24), { tone: "faint" }) : "";
    const hexes = G.ribsOf(F, 2, 8, 6.4, 6, P, { fade: [0.1, 0.55], seams: true });
    put("racire", G.pointOf(F, 10, 0, 0), S(G.solidOf(profile, F, P), { tone: "hi" }) + k.fadedSvg(ribs, { tone: "lo" }) + k.fadedSvg(hexes, { tone: "faint" }) + bolts, { ride: "capP", name: id, bias: 0.3, shapes: [record(A.solid(F, profile, { name: id }))] });
  }

  // side plates: bolt rows top and bottom, two pressed beads, the HV warning plate and the label plate on +y
  for (const [plan, ride, face] of [[SIDE_P, "latP", SIDE_P.y + SIDE_P.d], [SIDE_M, "latM", SIDE_M.y]]) {
    const screws = [];
    for (let n = 0; n < 10; n++) for (const z of [9, 76]) screws.push([-333 + n * 74, face, z]);
    const bead = (x0, x1, z0, z1, rr) => faceSlot("y", face, x0, x1, z0, z1, rr);
    const extra =
      Ln(screws.map((p) => k.sideRing(p, 2.8, "y", P, 18)).join("") + bead(-350, -110, 19, 66, 9) + bead(-30, 150, 19, 66, 9), { tone: "faint" }) + Dots(screws.map(at), { size: 0.45 });
    slabItem("laterale", plan, Z.floor, Z.tb - Z.floor, { ride, tone: "mid", steps: 2, bevel: 0.4, name: `laterale.plate-${ride}`, extra });
  }
  const YF = SIDE_P.y + SIDE_P.d;
  // HV warning plate: a raised plate with the lightning triangle embossed (closed outlines)
  {
    const WP = { x: -96, y: YF, w: 52, d: 0.8, r: 0.3 };
    const zc = 42.5;
    const fy = YF + 0.8;
    const tri = [[-70, 56], [-56.5, 31], [-83.5, 31]].map(([x, z]) => [x, fy, z]);
    const triIn = [[-70, 52.4], [-59.6, 33.2], [-80.4, 33.2]].map(([x, z]) => [x, fy, z]);
    const bolt = [[-68.6, 50], [-73.4, 42.4], [-69.6, 42.4], [-71.6, 35], [-66.6, 44.2], [-70.2, 44.2]].map(([x, z]) => [x, fy, z]);
    const corners = [[-93, 29], [-47, 29], [-93, 56], [-47, 56]].map(([x, z]) => [x, fy, z]);
    const marks = Ln(k.pathOf(tri.map(at), true) + k.pathOf(triIn.map(at), true), { tone: "mid" }) + Ln(k.pathOf(bolt.map(at), true), { tone: "hi" }) + Dots(corners.map(at), { size: 0.42 });
    slabItem("laterale", WP, 26, 33, { ride: "latP", tone: "lo", steps: 2, bevel: 0, name: "laterale.warning", bias: 0.2, extra: marks, data: { z: zc } });
  }
  // label plate: the one engraved label
  {
    const LBL = { x: 190, y: YF, w: 160, d: 0.8, r: 0.3 };
    const lz = [24, 62];
    const fy = YF + 0.8;
    const frame = k.pathOf([[194, fy, lz[0] + 4], [346, fy, lz[0] + 4], [346, fy, lz[1] - 4], [194, fy, lz[1] - 4]].map(at), true);
    const rules = [0, 1, 2].map((i) => k.segment([204, fy, lz[0] + 17 - i * 5.5], [300 - i * 30, fy, lz[0] + 17 - i * 5.5], P)).join("");
    const text = k.faceTextSvg(k.sideMatrix([204, fy], lz[1] - 14, P, "left"), "10S31P · 36 V", { size: 8, tone: "mid" });
    const screws = [[192.6, lz[0] + 1.8], [347.4, lz[0] + 1.8], [192.6, lz[1] - 1.8], [347.4, lz[1] - 1.8]].map(([x, z]) => at([x, fy, z]));
    slabItem("laterale", LBL, lz[0], lz[1] - lz[0], { ride: "latP", tone: "lo", steps: 2, bevel: 0, name: "laterale.label", bias: 0.2, extra: Ln(frame, { tone: "faint" }) + Ln(rules, { tone: "lo", free: true }) + text + Dots(screws, { size: 0.42 }) });
  }
}

// ---------------------------------------------------------------- sense film, thermistors, nickel tabs (senzori)
const NTC_NODES = [1, 2, 3, 4, 6, 7, 8, 9];
const senseY = (b) => {
  const [y0, y1] = barSpan(b);
  return (y0 + y1) / 2;
};
{
  const RAIL = { x: -366, y: -100, w: 6, d: 200, r: 0.6 };
  const FILM_PLAN = { x: LANE.x0, y: -100, w: LANE.x1 - LANE.x0, d: 200, r: 1 };
  const TAIL = { x: LANE.x1 - 0.5, y: -5, w: -341 - LANE.x1 + 0.5, d: 10, r: 0.6 };
  const pads = [];
  const welds = [];
  for (const b of BUSBARS) {
    const y = senseY(b);
    if (b.top) welds.push(at([-356, y, Z.tb + 0.2]));
    else welds.push(at([-367.4, y, FILM]));
    pads.push(ringD(b.top ? -362 : -367.4, y, 1.4, FILM, 12));
  }
  const traces = Ln(k.lineOnTop([-364.6, -98], [-364.6, 98], FILM, P) + k.lineOnTop([-362.6, -98], [-362.6, 98], FILM, P), { tone: "faint", free: true });
  const film = S(k.slabOf(FILM_PLAN, Z.tb, FILM - Z.tb, P, 3), { tone: "mid", crease: "none" });
  const tail = S(k.slabOf(TAIL, Z.tb, FILM - Z.tb, P, 2), { tone: "mid", crease: "none" }) + Ln(k.lineOnTop([LANE.x1 + 1, -2], [-343, -2], FILM, P) + k.lineOnTop([LANE.x1 + 1, 2], [-343, 2], FILM, P), { tone: "faint", free: true });
  const tabs = topBars.map((b) => {
    const y = senseY(b);
    return S(k.slabOf({ x: -361, y: y - 3, w: 7, d: 6, r: 0.3 }, Z.tb, 0.25, P, 2), { tone: "hi", crease: "none" });
  });
  const id = "senzori.fpc";
  const shapes = [slabShape(RAIL, Z.top, Z.tb - Z.top, { name: `${id}.rail`, owner: id }), slabShape(FILM_PLAN, Z.tb, FILM - Z.tb, { name: id, owner: id }), slabShape(TAIL, Z.tb, FILM - Z.tb, { name: `${id}.tail`, owner: id })];
  for (const b of topBars) shapes.push(slabShape({ x: -361, y: senseY(b) - 3, w: 7, d: 6, r: 0.3 }, Z.tb, 0.25, { name: `${id}.tab`, owner: id }));
  const ntcs = NTC_NODES.map((node) => {
    const y = senseY(BUSBARS[node]) + 5.5;
    shapes.push(slabShape({ x: -366.2, y: y - 1.6, w: 3.4, d: 3.2, r: 0.3 }, FILM, 1.1, { name: `${id}.ntc`, owner: id }));
    return boxSvg(-366.2, y - 1.6, FILM, -362.8, y + 1.6, FILM + 1.1, { tone: "hi" });
  });
  const svg = S(k.slabOf(RAIL, Z.top, Z.tb - Z.top, P, 2), { tone: "lo" }) + film + traces + tail + tabs.join("") + Ln(pads.join(""), { tone: "lo" }) + Dots(welds, { size: 0.5, tone: "hi" }) + ntcs.join("");
  put("senzori", [-362, 0, Z.tb], svg, { name: id, shapes });
  // receptacle on the tail's end; the board's header plugs into it from above
  const REC = { x: -349, y: -5, w: 8, d: 10, r: 0.6 };
  slabItem("senzori", REC, FILM, 86 - FILM, { tone: "mid", steps: 2, bevel: 0.3, name: "senzori.receptacle", extra: Ln(k.planOutline(k.insetPlan(REC, 1.2), 86, P, 2), { tone: "faint" }) });
}

// ---------------------------------------------------------------- BMS slave board (bms)
// standoffs land between three cells of one busbar, where the bar is solid
function standoffAt(target, rows) {
  let best = null;
  const list = CELLS.filter((c) => rows.includes(c.j));
  for (const a of list)
    for (const b of list)
      for (const c of list) {
        if (a === b || b === c || a === c) continue;
        const cx = (a.x + b.x + c.x) / 3;
        const cy = (a.y + b.y + c.y) / 3;
        const near = Math.min(...CELLS.map((q) => Math.hypot(q.x - cx, q.y - cy)));
        if (near < 12.5) continue;
        const dist = Math.hypot(cx - target[0], cy - target[1]);
        if (!best || dist < best.dist) best = { x: cx, y: cy, dist };
      }
  return [best.x, best.y];
}
const nearRows = (rows, x0) => CELLS.filter((c) => rows.includes(c.j) && Math.abs(c.x - x0) < 40);
const STANDOFFS = [
  [[-252, -60], [1, 2]],
  [[-252, 60], [7, 8]],
  [[-320, -60], [1, 2]],
  [[-320, 60], [7, 8]],
].map(([target, rows]) => {
  const list = nearRows(rows, target[0]);
  let best = null;
  for (const a of list)
    for (const b of list)
      for (const c of list) {
        if (a === b || b === c || a === c || !(a.j !== b.j || b.j !== c.j)) continue;
        const cx = (a.x + b.x + c.x) / 3;
        const cy = (a.y + b.y + c.y) / 3;
        const near = Math.min(...CELLS.map((q) => Math.hypot(q.x - cx, q.y - cy)));
        if (near < 12.5) continue;
        const dist = Math.hypot(cx - target[0], cy - target[1]);
        if (!best || dist < best.dist) best = { x: cx, y: cy, dist };
      }
  return [best.x, best.y];
});
{
  for (const [x, y] of STANDOFFS) {
    const id = nameFor("bms.standoff");
    put("bms", [x, y, (Z.tb + BZ) / 2], S(k.cylinder(x, y, 2.8, Z.tb, BZ - Z.tb, P, 18), { tone: "lo" }), { name: id, shapes: [record(A.cylinder(x, y, 2.8, Z.tb, BZ - Z.tb, { name: id }))] });
  }
  const HEADER = { x: -349, y: -5, w: 8, d: 10, r: 0.6 };
  slabItem("bms", HEADER, 86, BZ - 86, { tone: "lo", steps: 2, bevel: 0, name: "bms.header" });

  const parts = [];
  const shapes = [];
  const id = "bms.board";
  const z0 = BOARD_TOP;
  const comp = (x0, y0, x1, y1, h, tone = "mid", bevel = 0, extra = "") => {
    parts.push({ key: k.depthOf([(x0 + x1) / 2, (y0 + y1) / 2, 0], P), svg: boxSvg(x0, y0, z0, x1, y1, z0 + h, { tone }, bevel) + extra });
    shapes.push(record(A.box([x0, y0, z0], [x1, y1, z0 + h], { name: id, owner: id })));
  };
  shapes.push(record(A.box([BOARD.x, BOARD.y, BZ], [BOARD.x + BOARD.w, BOARD.y + BOARD.d, BOARD_TOP], { name: id, owner: id })));
  const board = S(k.slabOf(BOARD, BZ, BT, P, 3, 0.3), { tone: "mid" });
  const bx = (u) => BOARD.x + u; // local board coordinates: u from the −x edge
  // ground pour outline, mounting holes with screw heads
  const pour = Ln(k.planOutline(k.insetPlan(BOARD, 2.6), BOARD_TOP, P, 3), { tone: "faint" });
  const holes = Ln(STANDOFFS.map(([x, y]) => ringD(x, y, 3.6, BOARD_TOP, 18) + ringD(x, y, 2.2, BOARD_TOP, 12)).join(""), { tone: "lo" }) + Dots(STANDOFFS.map(([x, y]) => at([x, y, BOARD_TOP])), { size: 0.45 });
  // BQ79616-Q1 (HTQFP-64, 10 × 10 mm) with its silkscreen outline and lead rows
  const CHIP = [bx(54), -5, bx(64), 5];
  const silk = Ln(k.planOutline({ x: CHIP[0] - 2, y: CHIP[1] - 2, w: 14, d: 14, r: 0.4 }, BOARD_TOP, P, 2), { tone: "faint" });
  comp(CHIP[0], CHIP[1], CHIP[2], CHIP[3], 1.2, "hi", 0.2, Dots([at([CHIP[0] + 1.2, CHIP[3] - 1.2, z0 + 1.2])], { size: 0.4, tone: "lo" }));
  const leads = [];
  for (let i = 0; i < 12; i++) {
    const t = -4.4 + i * 0.8;
    leads.push(k.lineOnTop([CHIP[0], t], [CHIP[0] - 1.2, t], z0, P), k.lineOnTop([CHIP[2], t], [CHIP[2] + 1.2, t], z0, P));
    leads.push(k.lineOnTop([CHIP[0] + 0.6 + i * 0.8, CHIP[1]], [CHIP[0] + 0.6 + i * 0.8, CHIP[1] - 1.2], z0, P), k.lineOnTop([CHIP[0] + 0.6 + i * 0.8, CHIP[3]], [CHIP[0] + 0.6 + i * 0.8, CHIP[3] + 1.2], z0, P));
  }
  // 10 RC input filters (one per cell group) between the sense header and the monitor, with traces
  const traces = [];
  const vias = [];
  for (let i = 0; i < 11; i++) {
    const y = -30 + i * 6;
    comp(bx(22), y - 0.8, bx(25), y + 0.8, 0.6, "lo");
    comp(bx(30), y - 0.8, bx(33), y + 0.8, 0.9, "mid");
    const pin = -4 + i * 0.8;
    const pts = [[bx(33), y], [bx(40), y], [bx(48), pin], [CHIP[0] - 1.2, pin]];
    traces.push(k.onTop(pts, z0, P));
    const start = [[bx(13), y], [bx(22), y]];
    traces.push(k.onTop(start, z0, P));
    vias.push(at([bx(13), y, z0]));
  }
  // header pins come up through the board here: a via per channel
  const viaRings = vias.map((p) => p);
  // isolated daisy chain: two isolation transformers, coupling capacitors, COMH and COML connectors
  comp(bx(18), 40, bx(28), 50, 5, "mid", 0.3);
  comp(bx(18), -50, bx(28), -40, 5, "mid", 0.3);
  for (const y of [41, 46, -45, -50]) comp(bx(31), y, bx(34), y + 2, 1.2, "lo");
  const connector = (x0, y0) => {
    const h = 9;
    const pins = [];
    for (const dy of [2.5, 6, 9.5]) for (const dx of [3, 6.5]) pins.push(at([x0 + dx, y0 + dy, z0 + h]));
    comp(x0, y0, x0 + 12, y0 + 12, h, "hi", 0.4, Ln(k.planOutline({ x: x0 + 1.4, y: y0 + 1.4, w: 9.2, d: 9.2, r: 0.4 }, z0 + h, P, 2), { tone: "faint" }) + Dots(pins, { size: 0.42, tone: "mid" }));
  };
  connector(bx(3), DAISY.y - 6); // COML: to the test interface
  connector(bx(3), -DAISY.y - 6); // COMH: to the next module (open on the fixture)
  // NTC bias resistors, 5 V regulator (SOT-223), status LED, TVS diodes, decoupling, test points
  for (let i = 0; i < 8; i++) comp(bx(76), -28 + i * 8, bx(79), -26.4 + i * 8, 0.6, "lo");
  comp(bx(92), 44, bx(100), 51, 1.8, "mid", 0.2);
  comp(bx(93), 51, bx(99), 53, 0.4, "lo");
  comp(bx(104), 60, bx(106), 62, 0.9, "hi");
  for (const y of [38, -38]) comp(bx(38), y, bx(40.6), y + 2, 1, "lo");
  for (let i = 0; i < 6; i++) comp(bx(68), -40 + i * 3.2, bx(70), -38.6 + i * 3.2, 0.7, "lo");
  const tps = [0, 1, 2, 3, 4].map((i) => [bx(104), -64 + i * 6]);
  const tpSvg = Ln(tps.map(([x, y]) => ringD(x, y, 1.3, z0, 12)).join(""), { tone: "lo" }) + Dots(tps.map(([x, y]) => at([x, y, z0])), { size: 0.4 });
  // power traces from the stack's top tap to the regulator, and the NTC returns to the chip
  traces.push(k.onTop([[bx(96), 44], [bx(96), 20], [CHIP[2] + 1.2, 3.6]], z0, P));
  for (let i = 0; i < 8; i++) {
    const y = -27.2 + i * 8;
    traces.push(k.onTop([[bx(76), y], [bx(72), y], [CHIP[2] + 1.2, -3.6 + i * 0.8]], z0, P));
  }
  parts.sort((a, b) => a.key - b.key);
  const svg =
    board + pour + silk + holes + Ln(traces.join(""), { tone: "lo" }) + Dots(viaRings, { size: 0.45, tone: "mid" }) + Ln(viaRings.map(() => "").join(""), {}) + tpSvg + parts.map((p) => p.svg).join("") + Ln(leads.join(""), { tone: "lo" });
  put("bms", [bx(56), 0, BOARD_TOP], svg, { name: id, shapes });
}

// ---------------------------------------------------------------- the isolated daisy-chain cable to the test interface
{
  // the fixture's interface box on a post, its receptacle facing +x
  const BOX = { x: -458, y: DAISY.y - 12, w: 20, d: 24, r: 1.2 };
  const pid = "stand.daisy-post";
  put("stand", [-448, DAISY.y, 42], S(k.cylinder(-448, DAISY.y, 6, 0, 84, P, 24), { tone: "mid" }) + S(k.cylinder(-448, DAISY.y, 10, 0, 3, P, 32), { tone: "lo" }), {
    name: pid,
    shapes: [record(A.cylinder(-448, DAISY.y, 6, 0, 84, { name: pid })), record(A.cylinder(-448, DAISY.y, 10, 0, 3, { name: `${pid}.flange`, owner: pid }))],
  });
  const boxScrews = [[-455, DAISY.y - 9], [-441, DAISY.y + 9]];
  slabItem("stand", BOX, 84, 20, { tone: "mid", steps: 3, bevel: 0.4, name: "stand.daisy-box", extra: Ln(boxScrews.map(([x, y]) => ringD(x, y, 1.6, 104, 12)).join(""), { tone: "lo" }) + Dots(boxScrews.map(([x, y]) => at([x, y, 104])), { size: 0.42 }) });
  const RF = G.frameOf([-438, DAISY.y, DAISY.z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const rid = "stand.daisy-receptacle";
  put("stand", G.pointOf(RF, 2, 0, 0), S(G.disc(0, 4, 5.2, RF, P, { bevel: 0.2 }), { tone: "hi" }), { name: rid, bias: 0.1, shapes: [record(A.disc(RF, 0, 4, 5.2, { name: rid }))] });

  // the cable: plug on COML, straight run, plug on the fixture's receptacle; it leaves with the board
  const r = 2.2;
  const start = [BOARD.x + 3, DAISY.y, DAISY.z];
  const end = [-434, DAISY.y, DAISY.z];
  const route = [start, [(start[0] + end[0]) / 2, DAISY.y, DAISY.z], end];
  const total = G.pathLength(route);
  const SHELL = 6;
  const cid = "bms.daisy";
  R.route(cid, route, r, { owner: cid, limp: true, gaps: [[0, SHELL], [total - SHELL, total]], rims: [4, 4], free: [false, true], piece: "bms", move: RIDES.bms, ride: "bms" });
  // the plug at the fixture end faces the viewer, so it is drawn in one item with the run's last
  // piece (plug first, cable over it); the plug on the board's connector stands alone
  const shell = (s0, s1, tag) => {
    const F = G.frameOf([start[0] - s0, DAISY.y, DAISY.z], [-1, 0, 0], [0, 1, 0], [0, 0, 1]);
    const sid = `${cid}.shell-${tag}`;
    const grip = G.ribsOf(F, 1, SHELL - 1, 4, 14, P, { fade: [0.1, 0.55], seams: true });
    return { F, sid, at: G.pointOf(F, (s1 - s0) / 2, 0, 0), svg: S(G.disc(0, s1 - s0, 4, F, P, { bevel: 0.2 }), { tone: "hi" }) + k.fadedSvg(grip, { tone: "lo" }), shape: record(A.disc(F, 0, s1 - s0, 4, { name: sid, owner: cid })) };
  };
  const plugA = shell(0, SHELL, "a");
  const plugB = shell(total - SHELL, total, "b");
  put("bms", plugA.at, plugA.svg, { name: plugA.sid, bias: 0.1, shapes: [plugA.shape] });
  const parts = tubePieces(route, r, P, { maxLength: 18, spacing: 1, gaps: [[0, SHELL], [total - SHELL, total]], rings: { pitch: 2.4, fade: [0.1, 0.55] } });
  parts.forEach((part, index) => {
    const last = index === parts.length - 1;
    put("bms", part.mid, (last ? plugB.svg : "") + tubeSvg(part, { tone: "mid" }), { name: `${cid}:${index}`, shapes: [A.tube(part.points, part.radii), ...(last ? [plugB.shape] : [])] });
  });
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

const LABEL = `Modul de baterie ${MODULE.series}s${MODULE.parallel}p, 760 × 212 × 82 mm, pe un dispozitiv de test: ${M.cells} de celule cilindrice Molicel P50B în zece rânduri, între un suport inferior și unul superior etanș, bare colectoare de cupru nichelat cu câte trei fire de aluminiu pe celulă, o folie de măsură cu 8 termistori, o placă BMS slave cu BQ79616-Q1 și cablul lanțului izolat, borne HV legate de două izolatoare ale dispozitivului, pereți laterali și plăci de capăt care închid o cutie de ulei dielectric, cu două racorduri pe capăt și o placă de distribuție pe fund.`;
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
  rowY0: rowY(0),
  rowPitch: LAYOUT.rowPitch,
  rides: RIDES,
  stagger: STAGGER,
  spring: SPRING,
  order: ORDER,
  names: PIECES,
};

const PARTS = ORDER.map((id, index) => `<button type="button" class="mb-part" data-part="${id}"><span class="mb-num">${String(index + 1).padStart(2, "0")}</span>${PIECES[id]}</button>`).join("");
const corners = `<div class="iso-plate-corners" aria-hidden="true"><span class="iso-plate-corner" data-corner="fig">Fig. 7</span><span class="iso-plate-corner" data-corner="title">Modul baterie ${MODULE.series}s${MODULE.parallel}p</span><span class="iso-plate-corner" data-corner="readout" data-readout>${SAY.rest}</span></div>`;
const controls = `<div class="mb-controls"><span class="mb-hint">Treceți cu mouse-ul peste modul ca să-l desfaceți</span><span class="mb-live" aria-live="polite" data-live></span></div>`;
const stage = `<div class="mb-stage" tabindex="0" role="slider" aria-label="Modul de baterie ${MODULE.series}s${MODULE.parallel}p. Treceți cu mouse-ul sau folosiți săgețile stânga și dreapta ca să-l desfaceți pe subansambluri; săgețile sus și jos aleg un grup de celule sau o bară; Spațiu desface sau asamblează; Escape îl asamblează la loc." aria-valuemin="0" aria-valuemax="${ORDER.length}" aria-valuenow="0" aria-valuetext="Asamblat">${backSvg}${frontSvg}</div>`;
const caption =
  `${M.cells} de celule ${CELL.name} (Ø${ro(CELL.diameter, 2)} × ${ro(CELL.height, 2)} mm max, ${CELL.mass} g max, ${ro(CELL.vNom)} V, ${ro(CELL.capacity)} Ah, ${ro(CELL.energy)} Wh, ${CELL.iCont} A continuu) stau în ${LAYOUT.rows} rânduri de câte ${MODULE.parallel}, la pas de ${ro(LAYOUT.pitch)} mm: un rând este un grup paralel, iar ${MODULE.series} grupuri în serie dau ${ro(M.vNom)} V nominal (${ro(M.vMax)} V încărcat, sub pragul de ${MODULE.classALimit} V c.c. al clasei A din ISO 6469-3), ${M.capacity} Ah și ${ro(M.energyKWh, 2)} kWh, cu ${ro(M.massCells)} kg de celule, într-un modul de ${LAYOUT.length} × ${LAYOUT.width} × ${LAYOUT.height} mm (același din Fig. 6). ` +
  `Rândurile alternează orientarea, așa că 6 bare sus și 5 jos le leagă în serie; fiecare celulă atinge bara prin ${BOND.wires} fire de aluminiu Ø${ro(BOND.d)} mm: după formula lui Preece se topesc abia la ${BOND.wires} × ${ro(BONDS.perWire)} ≈ ${ro(BONDS.fuse, 0)} A, peste cei ${CELL.iCont} A continuu ai celulei și mult peste vârful proiectului, ${ro(BONDS.peakPerCell)} A pe celulă, dar la un scurtcircuit intern celelalte ${MODULE.parallel - 1} celule împing prin ele circa ${ro(BONDS.shortA, 0)} A și firele se topesc ca o siguranță. ` +
  `Uleiul dielectric intră jos pe capătul modulului, curge prin placa de distribuție și printre mantalele celulelor și iese sus; suportul superior etanș ține capetele celulelor și barele uscate. ` +
  `BQ79616-Q1 măsoară cele 11 noduri de tensiune și 8 termistori și vorbește prin lanțul izolat cu modulul următor (pe dispozitiv, cu interfața de test). ${MODULE.packModules} module formează pachetul ${PACK.series}s${MODULE.parallel}p: ${ro(PACK.vNom, 0)} V nominal, ${ro(PACK.vMax, 0)} V maxim, ${ro(PACK.energyKWh, 1)} kWh. ` +
  `Cotele modulului și ale pieselor lui nu sunt publicate: sunt alese plauzibil, aceleași ca în Fig. 6.`;
const body = `<figure class="iso-figure mb"><div class="iso-plate">${corners}${stage}${controls}</div><figcaption class="iso-legend"><span class="mb-parts">${PARTS}</span><span class="iso-caption">${caption}</span></figcaption></figure>`;

const CSS = readFileSync(join(HERE, "modul-baterie.css"), "utf8");
// verificări: modulul înmulțit cu numărul de module dă pachetul din etapa 2
potriveste("celule pe rând (desen) = N_p", LAYOUT.perRow, MODULE.parallel);
potriveste("U_nom pachet", PACK.vNom, REZ.baterie.U_nom);
potriveste("celule în pachet", PACK.cells, REZ.baterie.N);
potriveste("kWh pachet", PACK.energyKWh, REZ.baterie.kWh, 1e-3);
const MODEL = await modelScript(join(HERE, "model.mjs"));
const LIVE = readFileSync(join(HERE, "live.js"), "utf8").replace("__DATA__", JSON.stringify(DATA));
// one settle, both themes: the drawing is the same, only the tokens differ
for (const theme of ["dark", "light"]) {
  const page = k
    .pageHtml({ title: `Modul baterie ${MODULE.series}s${MODULE.parallel}p`, theme, body: `<style>${CSS}</style>${body}`, script: kitScript() + MODEL + LIVE, width: 1040 })
    .replace('<html lang="en">', '<html lang="ro">');
  const name = theme === "light" ? "modul-baterie-light.html" : "modul-baterie.html";
  writeFileSync(join(HERE, name), page);
  console.log("wrote", name, `${(page.length / 1024).toFixed(0)} KB`, `${R.items.length} items`, `${R.solids.length} solids`);
}

A.auditOrExit(R, P, {});
