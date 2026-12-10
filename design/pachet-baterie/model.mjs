// Pachetul de baterie 190s31p (19 module 10s31p) cu unitatea de deconectare (BDU).
// Model pur: toate numerele afișate de figură (citire, legendă, text) vin din acest fișier.
//
// Surse:
//  - Molicel INR-21700-P50B, fișa tehnică nr. 80122 v1.1 (celula).
//  - TI BQ79616-Q1 (6–16 celule, 8 intrări de termistor, lanț daisy izolat), TI BQ79600-Q1 (punte).
//  - TI SDAA145 (exemplu de preîncărcare 800 V / 1000 µF / 150 ms → R ≈ 50 Ω).
//  - Autoliv PSS-5 (pirosiguranță 1000 V), Mersen MEV100J500-4 (1000 V c.c., 500 A, 20 kA),
//    Isabellenhütte IVT-S 1000 A (șunt), contactoare clasa Gigavac HX460 (≥ 800 V c.c., ≥ 500 A).
//  - Vehicul de referință: Mercedes-AMG GT 63 4-Door Coupé electric (106 kWh net, clasă 800 V,
//    celule cilindrice în module, răcire directă cu ulei dielectric).
//
// Datele celulei folosite în calcule și rezultatele etapei 2 (Np, Ns, masa pachetului) se citesc la construire
// prin design/kit/rezultate.mjs (etapa2-calcule/date/celula_aleasa.json și rezultate/rezultate_python.json).
//
// Unde o cotă nu este publicată (dimensiunile modulului, ale cuvei, ale BDU, masele structurii),
// s-a ales o valoare plauzibilă, marcată „ales” mai jos, și folosită consecvent în desen.
import { REZ } from "../kit/rezultate.mjs";

// ---------------------------------------------------------------- celula
export const CELL = {
  name: "Molicel INR-21700-P50B",
  sheet: "80122 v1.1",
  d: 21.55, // mm, max
  h: 70.15, // mm, max
  mass: REZ.celula.g, // g, max
  vNom: REZ.celula.U_nom, // V
  vMax: REZ.celula.U_max, // V (încărcare)
  vMin: REZ.celula.U_min, // V (descărcare)
  ah: REZ.celula.Ah, // Ah tipic (4.85 min)
  ahMin: 4.85, // fișa tehnică
  wh: 18.0, // Wh, fișa tehnică
  iCont: REZ.celula.I_cont, // A descărcare continuă (limită 80 °C)
  iCharge: 25, // A încărcare max, fișa tehnică
  dcir: REZ.celula.R_mOhm, // mΩ tipic la 50 % SOC
};

// ---------------------------------------------------------------- modulul 10s31p
export const S_MOD = 10; // ales: 10 grupuri în serie → 42 V max, sub 60 V c.c.
export const P = REZ.baterie.Np; // etapa 2
export const MODULES = REZ.baterie.Ns / S_MOD; // etapa 2: Ns = 190
export const S_PACK = S_MOD * MODULES; // 190

export function moduleOf(cell = CELL) {
  const cells = S_MOD * P;
  return {
    s: S_MOD,
    p: P,
    cells,
    vNom: S_MOD * cell.vNom, // 36 V
    vMax: S_MOD * cell.vMax, // 42 V  (< 60 V c.c. → clasa A de tensiune, ISO 6469-3)
    vMin: S_MOD * cell.vMin, // 25 V
    ah: P * cell.ah, // 155 Ah
    kwh: (cells * cell.wh) / 1000, // 5.58 kWh
    cellsKg: (cells * cell.mass) / 1000, // 22.0 kg
    dcir: (S_MOD * cell.dcir) / P, // 4.13 mΩ
    iCont: P * cell.iCont, // 1 860 A (limita celulelor)
    busbars: S_MOD + 1, // 11 bare: 6 sus, 5 jos (grupele alternează sensul)
    busbarsTop: 6,
    thermistors: 8, // intrările de termistor ale BQ79616-Q1
  };
}

// ---------------------------------------------------------------- pachetul 190s31p
// Masa structurii este estimată (ales): suma cade în intervalul publicat 627–664 kg.
export const MASS_BUDGET = {
  cells: (MODULES * S_MOD * P * CELL.mass) / 1000, // 418.2 kg
  moduleStructure: MODULES * 4.2, // suporturi, bare, plăci de capăt, plăci BMS (ales: 4.2 kg/modul)
  tray: 72, // cuvă + cadru anti-impact (ales)
  lid: 14, // capac (ales)
  bdu: 11, // BDU + BMS master (ales)
  cooling: 24, // distribuitor + ulei dielectric (ales)
  harness: 9, // bare HV între module, lanț daisy (ales)
  fasteners: 7, // (ales)
};
// kg, pachet cu carcasă: 627 din research_notes (106 kWh / (0,65 · 260 Wh/kg)); limita de sus = etapa 2 (m_pachet)
export const MASS_RANGE = [627, Math.round(REZ.baterie.m_pachet)];

export function packOf(cell = CELL) {
  const m = moduleOf(cell);
  const cells = MODULES * m.cells;
  const mass = Object.values(MASS_BUDGET).reduce((a, b) => a + b, 0);
  return {
    s: S_PACK,
    p: P,
    modules: MODULES,
    cells, // 5 890
    vNom: S_PACK * cell.vNom, // 684 V
    vMax: S_PACK * cell.vMax, // 798 V
    vMin: S_PACK * cell.vMin, // 475 V
    ah: P * cell.ah, // 155 Ah
    kwh: (cells * cell.wh) / 1000, // 106.0 kWh
    cellsKg: (cells * cell.mass) / 1000, // 418.2 kg
    massEstimate: mass, // ≈ 635 kg
    massRange: MASS_RANGE,
    dcir: (S_PACK * cell.dcir) / P, // 78.5 mΩ (doar celulele)
    whPerKg: (cells * cell.wh) / mass,
  };
}

// ---------------------------------------------------------------- BDU și BMS
export const BDU = {
  contactor: "Gigavac HX460 (clasa 1500 V / 1000 A)",
  contactorV: 800, // V c.c., minim cerut
  contactorA: 500, // A, minim cerut
  contactors: 2,
  prechargeOhm: 50, // Ω (TI SDAA145)
  dcLinkUF: 1000, // µF
  prechargeMs: 150, // ms
  pyro: "Autoliv PSS-5",
  pyroV: 1000,
  pyroMs: 1, // deschide în ≈ 1 ms
  fuse: "Mersen MEV100J500-4",
  fuseV: 1000,
  fuseA: 500,
  fuseKA: 20,
  shunt: "Isabellenhütte IVT-S",
  shuntA: 1000,
};
export const tauMs = () => (BDU.prechargeOhm * BDU.dcLinkUF) / 1000; // 50 ms → 3τ = 150 ms

// secvența de pornire (preîncărcare): contactorul − întâi, apoi releul de preîncărcare,
// după 3τ contactorul +, apoi releul de preîncărcare se deschide.
export const PRECHARGE_STEPS = ["contactorul −", "releul de preîncărcare", "contactorul + (după 3τ)", "releul se deschide"];

// distribuitorul de ulei (ales): două colectoare extrudate în canalul central
export const COOLING = {
  headers: 2, // tur (jos) și retur (sus)
  headerMm: 16, // secțiune pătrată 16 × 16 mm
  stubsPerModule: 2,
};

// masa unui modul: celule + structură (structura e aleasă)
export const moduleMassKg = (cell = CELL) => (S_MOD * P * cell.mass) / 1000 + MASS_BUDGET.moduleStructure / MODULES;

export const BMS = {
  slave: "TI BQ79616-Q1",
  slaveRange: [6, 16],
  slaveUsed: S_MOD,
  slaves: MODULES,
  thermistors: 8,
  bridge: "TI BQ79600-Q1",
};

// ---------------------------------------------------------------- geometria (desen)
// O unitate a desenului = 4 mm.
export const U = 4;
export const GEOM = {
  cellR: CELL.d / 2 / U, // 2.69
  cellH: CELL.h / U, // 17.54
  pitch: 22.0 / U, // pas în rând (ales: 0,45 mm între celule, suport polimeric)
  row: (22.0 * Math.sin(Math.PI / 3)) / U, // 4.76, rânduri decalate (hexagonal)
  moduleL: 184, // 736 mm (ales)
  moduleW: 53, // 212 mm (ales)
  moduleH: 20.5, // 82 mm (ales)
  rows: 10, // rânduri de pachet = 10 rânduri de module (BDU + modulul 19 în față)
  slot: 54, // locașul unui rând de module în y
  cross: 3, // traversă între rânduri (12 mm)
  lane: 10, // culoar în spate pentru bara HV de trecere și lanțul daisy (40 mm, ales)
  channel: 16, // canalul central cu distribuitorul de ulei (64 mm)
  endGap: 1, // joc între capătul modulului și longeron (4 mm)
  sill: 9, // longeron lateral extrudat (36 mm, ales; cadrul anti-impact principal e pragul caroseriei)
  wall: 4, // pereți față / spate (16 mm)
  floor: 3, // podea (12 mm)
  sillH: 24, // înălțimea cuvei deasupra podelei (96 mm)
  lidH: 8, // capac (32 mm)
};

// dimensiunile de ansamblu, în mm
export function sizeOf() {
  const g = GEOM;
  const inner = g.rows * g.slot + (g.rows - 1) * g.cross + g.lane;
  const L = (inner + 2 * g.wall) * U;
  const W = (2 * (g.moduleL + g.endGap) + g.channel + 2 * g.sill) * U; // 1 616 mm, între praguri
  const H = (g.floor + g.sillH + g.lidH) * U;
  return { L, W, H };
}

// formatare românească
export const ro = (value, digits = 0) =>
  value.toLocaleString("ro-RO", { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: true }).replace(/\./g, " ");
