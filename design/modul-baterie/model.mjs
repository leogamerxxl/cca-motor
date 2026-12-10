// Modul baterie 10s31p: date adevărate și mărimi derivate.
// Modul pur: fără DOM. build.mjs îl importă, iar pagina îl include ca text,
// deci cititorul, mișcarea și legenda citesc aceleași numere.
// Datele celulei și rezultatele proiectului (REZ) se citesc la construire din etapele 2 și 4
// (design/kit/rezultate.mjs); în pagină importul devine o constantă cu aceleași valori.
import { REZ } from "../kit/rezultate.mjs";
//
// Același modul apare în Fig. 6 (design/pachet-baterie): 760 × 212 × 82 mm, 10 rânduri de câte
// 31 de celule (un rând = un grup paralel) cu pas de 22,4 mm, răcire directă cu ulei dielectric
// (ca la Mercedes-AMG, platforma AMG.EA) prin două racorduri pe capătul modulului.

// Molicel INR-21700-P50B, fișa tehnică nr. 80122 v1.1. Valorile folosite în calcule vin din
// etapa2-calcule/date/celula_aleasa.json; cotele, energia, curentul de încărcare și capacitatea minimă,
// care nu sunt în fișierul etapei, sunt din fișa tehnică.
export const CELL = {
  name: "Molicel INR-21700-P50B",
  diameter: 21.55, // mm, maxim (fișa tehnică)
  height: 70.15, // mm, maxim (fișa tehnică)
  mass: REZ.celula.g, // g, maxim
  vNom: REZ.celula.U_nom, // V
  vMax: REZ.celula.U_max, // V, tensiune de încărcare
  vMin: REZ.celula.U_min, // V, tensiune de oprire la descărcare
  capacity: REZ.celula.Ah, // Ah, tipic
  capacityMin: 4.85, // Ah (fișa tehnică)
  energy: 18.0, // Wh (fișa tehnică)
  iCont: REZ.celula.I_cont, // A, descărcare continuă (oprire la 80 °C)
  iCharge: 25, // A, încărcare maximă (fișa tehnică)
  dcir: REZ.celula.R_mOhm, // mΩ, tipic la 50 % SOC
};

// Modul: 10 grupuri în serie (ales: sub 60 V c.c.), Np celule în paralel în fiecare grup (etapa 2).
// Ns / 10 module formează pachetul NsNp (etapa 2: 190s31p).
export const MODULE = { series: 10, parallel: REZ.baterie.Np, packModules: REZ.baterie.Ns / 10, classALimit: 60 };

// Geometria, aleasă (nepublicată) și aceeași ca în Fig. 6, în mm.
// x de-a lungul modulului (760), y pe lățime (212), z în sus de la fața paletului de test.
// Rândul j (0…9) este grupul j + 1; în rând, 31 de celule la pas de 22,4 mm (21,55 mm celulă +
// 0,85 mm perete); rândurile impare decalate cu jumătate de pas, deci rândurile stau la
// 22,4 · sin 60° = 19,40 mm (așezare hexagonală).
// Stiva pe verticală: fundul carcasei 0–3 (aluminiu), placa de distribuție a uleiului 3–6,5
// (polimer, cu fante), barele de jos 6,5–8 (Cu nichelat), suportul inferior 8–22, celulele 8–78,15,
// suportul superior 64–80,4 (etanș în jurul fiecărei celule: uleiul curge printre mantale, capetele
// și barele stau uscate deasupra), barele de sus 80,4–82. Capetele și pereții laterali închid
// cutia de ulei până la 82 mm.
export const LAYOUT = {
  length: 760,
  width: 212,
  height: 82,
  rows: 10,
  perRow: 31,
  pitch: 22.4,
  rowPitch: 22.4 * Math.sin(Math.PI / 3), // 19,40 mm
  u0: 26.4, // prima celulă de la capătul cu racordurile de ulei (ca în Fig. 6)
  v0: 18.7, // primul rând de la marginea „−”
  floor: 3,
  spreader: 6.5,
  bottomBar: 8,
  lowerTop: 22,
  upperBottom: 64,
  upperTop: 80.4,
  topBar: 82,
  endPlate: 10, // grosimea plăcilor de capăt
  sidePlate: 3,
};

// Legătura fiecărei celule cu bara: 3 fire de aluminiu Ø0,5 mm (ales), sudate ultrasonic.
// Formula lui Preece pentru aluminiu, I = 59,2 · d^1,5 (A, d în mm), dă curentul la care un fir
// lung, în aer, se topește: 20,9 A pe fir, 62,8 A pentru trei. Firele sunt scurte (circa 9 mm),
// cu ambele capete pe metal masiv, deci duc continuu cei 60 A ai celulei; vârful proiectului este
// curentul maxim al bateriei din etapa 4 (dcdc.I_bat_max, la puterea de dimensionare a DC-DC-ului),
// împărțit la Np celule.
// La un scurtcircuit intern, celelalte 30 de celule ale grupului împing prin cele trei fire
// curentul de mai jos (shortA), iar firele se topesc ca o siguranță.
export const BOND = { wires: 3, d: 0.5, length: 9, rho: 2.65e-5, preece: 59.2, packPeakA: REZ.dcdc.I_bat_max }; // rho în Ω·mm

// Racordurile de ulei pe capătul +x (ales: ca în Fig. 6, tur jos, retur sus).
export const OIL = { ports: 2, inlet: { y: -42, z: 16 }, outlet: { y: 42, z: 40 } };

const round = (value, digits) => Math.round(value * 10 ** digits) / 10 ** digits;

export function moduleOf(cell = CELL, module = MODULE) {
  const cells = module.series * module.parallel;
  return {
    cells,
    vNom: round(module.series * cell.vNom, 2),
    vMax: round(module.series * cell.vMax, 2),
    vMin: round(module.series * cell.vMin, 2),
    capacity: round(module.parallel * cell.capacity, 2),
    capacityMin: round(module.parallel * cell.capacityMin, 2),
    energyKWh: round((cells * cell.energy) / 1000, 3),
    massCells: round((cells * cell.mass) / 1000, 2),
    dcir: round((module.series * cell.dcir) / module.parallel, 2), // mΩ, doar celulele
    iCont: module.parallel * cell.iCont, // A, limita celulelor, nu a barelor
    iCharge: module.parallel * cell.iCharge,
    classA: module.series * cell.vMax < module.classALimit,
    size: [LAYOUT.length, LAYOUT.width, LAYOUT.height],
  };
}

export function bondOf(cell = CELL, module = MODULE, bond = BOND) {
  const perWire = bond.preece * bond.d ** 1.5;
  const area = (Math.PI * bond.d ** 2) / 4; // mm²
  const rWire = (bond.rho * bond.length) / area; // Ω
  const rBond = rWire / bond.wires;
  const others = module.parallel - 1;
  // 30 de celule în paralel, fiecare cu propriile fire, apoi firele celulei scurtcircuitate
  const rSource = (cell.dcir / 1000 + rBond) / others;
  return {
    perWire: round(perWire, 1),
    fuse: round(bond.wires * perWire, 1),
    peakPerCell: round(bond.packPeakA / module.parallel, 1),
    rBondMilli: round(rBond * 1000, 2),
    shortA: Math.round(cell.vNom / (rSource + rBond)),
  };
}

export function packOf(cell = CELL, module = MODULE) {
  const m = moduleOf(cell, module);
  const n = module.packModules;
  return {
    series: n * module.series,
    vNom: round(n * m.vNom, 1),
    vMax: round(n * m.vMax, 1),
    vMin: round(n * m.vMin, 1),
    energyKWh: round(n * m.energyKWh, 2),
    massCells: round(n * m.massCells, 1),
    cells: n * m.cells,
  };
}

// Centrele celulelor, în coordonatele figurii (x = 380 − u, y = v − 106): capătul cu racordurile
// de ulei este la +x, bornele și placa BMS la −x. Grupurile pare au borna + sus.
export const rowY = (j, layout = LAYOUT) => layout.v0 + layout.rowPitch * j - layout.width / 2;
export function cellsOf(layout = LAYOUT) {
  const list = [];
  for (let j = 0; j < layout.rows; j++)
    for (let i = 0; i < layout.perRow; i++) {
      const u = layout.u0 + layout.pitch * i + (j % 2 ? layout.pitch / 2 : 0);
      const group = j + 1;
      list.push({ i, j, group, x: layout.length / 2 - u, y: rowY(j, layout), up: group % 2 === 0 ? "+" : "-" });
    }
  return list;
}

// Nodul k (0…10) este potențialul după k grupuri. Nodurile pare sunt bare de sus, cele impare
// bare de jos. Nodul 0 este borna −, nodul 10 borna +. Bara acoperă rândurile `rows`.
export function busbarsOf(module = MODULE) {
  const list = [];
  for (let k = 0; k <= module.series; k++) {
    const groups = k === 0 ? [1] : k === module.series ? [module.series] : [k, k + 1];
    list.push({ node: k, top: k % 2 === 0, groups, rows: groups.map((g) => g - 1), terminal: k === 0 ? "-" : k === module.series ? "+" : null });
  }
  return list;
}

export const nodeVolts = (k, cell = CELL) => ({ nom: round(k * cell.vNom, 2), max: round(k * cell.vMax, 2) });

// Numere în scriere românească: virgulă zecimală, spațiu la mii.
export const ro = (value, digits = 1) => {
  const [whole, frac] = value.toFixed(digits).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return frac ? `${grouped},${frac}` : grouped;
};

// Ce spune cititorul pentru fiecare stare a figurii.
export function sayings(cell = CELL, module = MODULE) {
  const m = moduleOf(cell, module);
  const p = packOf(cell, module);
  const b = bondOf(cell, module);
  return {
    rest: `${ro(m.vNom)} V · ${m.capacity} Ah · ${ro(m.energyKWh, 2)} kWh · ${ro(m.massCells)} kg`,
    apart: "desfăcut · 8 subansambluri",
    opening: "se desface",
    closing: "se asamblează",
    group: (g) => `grupul ${g}/10 · 31p · ${m.capacity} Ah · +${ro(nodeVolts(g, cell).nom)} V`,
    node: (k) => {
      const v = ro(nodeVolts(k, cell).nom);
      if (k === 0) return `borna − · grupul 1 · ${v} V`;
      if (k === module.series) return `borna + · grupul 10 · +${v} V`;
      return `bara ${k} ${k % 2 ? "jos" : "sus"} · ${k}+ → ${k + 1}− · +${v} V`;
    },
    pieces: {
      bloc: `${m.cells} × P50B · ${module.parallel}p × ${module.series}s · ${ro(m.massCells)} kg`,
      bare: `6 bare sus + 5 jos · ${BOND.wires} fire Al Ø${ro(BOND.d)} / celulă`,
      senzori: "11 prize de tensiune · 8 termistori",
      bms: "BQ79616-Q1 · 10 din 16 canale · 8 NTC",
      legatura: `${ro(m.vNom)} V nom · ${ro(m.vMax)} V max < ${module.classALimit} V`,
      capete: "plăci de capăt · 8 șuruburi M8",
      laterale: "pereți laterali · etanșează uleiul",
      racire: `ulei dielectric · ${OIL.ports} racorduri · tur jos, retur sus`,
      stand: "dispozitiv de test",
    },
    pack: p,
    module: m,
    bond: b,
  };
}
