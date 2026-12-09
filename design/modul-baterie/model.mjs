// Modul baterie 10s31p: date adevărate și mărimi derivate.
// Modul pur: fără DOM, fără Node. build.mjs îl importă, iar pagina îl include ca text,
// deci cititorul, mișcarea și legenda citesc aceleași numere.

// Molicel INR-21700-P50B, fișa tehnică nr. 80122 v1.1.
export const CELL = {
  name: "Molicel INR-21700-P50B",
  diameter: 21.55, // mm, maxim
  height: 70.15, // mm, maxim
  mass: 71, // g, maxim
  vNom: 3.6, // V
  vMax: 4.2, // V, tensiune de încărcare
  vMin: 2.5, // V, tensiune de oprire la descărcare
  capacity: 5.0, // Ah, tipic (minim 4,85)
  capacityMin: 4.85, // Ah
  energy: 18.0, // Wh
  iCont: 60, // A, descărcare continuă (oprire la 80 °C)
  iCharge: 25, // A, încărcare maximă
  dcir: 12.8, // mΩ, tipic la 50 % SOC
};

// Modul: 10 grupuri în serie, 31 de celule în paralel în fiecare grup.
// 19 module formează pachetul 190s31p.
export const MODULE = { series: 10, parallel: 31, packModules: 19, classALimit: 60 };

// Geometrie aleasă (nepublicată): pas hexagonal 23,0 mm între centre (21,55 mm celulă
// + 1,45 mm perete de suport), 20 de coloane alternând 16 și 15 celule, două coloane pe grup.
// Stiva pe verticală (mm, de la fața plăcii de răcire): placă de răcire 10, pad termic 2
// (izolant electric), bare de jos 1,5 Cu nichelat, suport inferior, celule, suport superior,
// bare de sus 1,5 Cu nichelat cu fir de aluminiu Ø0,4 mm per celulă (siguranță).
export const LAYOUT = {
  pitch: 23.0,
  columns: 20,
  perColumn: [16, 15],
  coldPlate: 10,
  gapPad: 2,
  busbar: 1.5,
  bondWire: 0.4, // mm, aluminiu, ales
};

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

// Celulele, coloană cu coloană. Grupul g (1…10) ocupă coloanele 2g−2 și 2g−1.
// Grupurile impare au borna − sus, cele pare borna + sus, deci barele de sus și de jos
// leagă grupurile vecine în serie.
export function cellsOf(layout = LAYOUT) {
  const colX = (layout.pitch * Math.sqrt(3)) / 2;
  const list = [];
  for (let c = 0; c < layout.columns; c++) {
    const n = layout.perColumn[c % 2];
    const group = Math.floor(c / 2) + 1;
    for (let j = 0; j < n; j++)
      list.push({ c, j, group, x: (c - (layout.columns - 1) / 2) * colX, y: (j - (n - 1) / 2) * layout.pitch, up: group % 2 === 0 ? "+" : "-" });
  }
  return list;
}

// Nodul k (0…10) este potențialul după k grupuri. Nodurile pare sunt bare de sus, cele impare
// bare de jos. Nodul 0 este borna −, nodul 10 borna +.
export function busbarsOf(module = MODULE) {
  const list = [];
  for (let k = 0; k <= module.series; k++) {
    const first = Math.max(1, k);
    const last = Math.min(module.series, k + 1);
    const groups = k === 0 ? [1] : k === module.series ? [module.series] : [k, k + 1];
    const colFrom = 2 * (groups[0] - 1);
    const colTo = 2 * groups[groups.length - 1] - 1;
    list.push({ node: k, top: k % 2 === 0, groups, colFrom, colTo, terminal: k === 0 ? "-" : k === module.series ? "+" : null, first, last });
  }
  return list;
}

export const nodeVolts = (k, cell = CELL) => ({ nom: round(k * cell.vNom, 2), max: round(k * cell.vMax, 2) });

// Numere în scriere românească: virgulă zecimală.
export const ro = (value, digits = 1) => value.toFixed(digits).replace(".", ",");

// Ce spune cititorul pentru fiecare stare a figurii.
export function sayings(cell = CELL, module = MODULE) {
  const m = moduleOf(cell, module);
  const p = packOf(cell, module);
  return {
    rest: `${ro(m.vNom)} V · ${m.capacity} Ah · ${ro(m.energyKWh, 2)} kWh`,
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
      bare: `11 bare Cu-Ni · ${m.cells} fire = siguranțe`,
      senzori: "11 prize de tensiune · 8 termistori",
      bms: "BQ79616-Q1 · 10 din 16 canale · 8 NTC",
      legatura: `${ro(m.vNom)} V nom · ${ro(m.vMax)} V max < ${module.classALimit} V`,
      capete: "plăci de capăt · 4 șuruburi M8",
      laterale: "plăci laterale · închid blocul",
      racire: "placă de răcire · pad termic 2 mm",
      stand: "dispozitiv de test",
    },
    pack: p,
    module: m,
  };
}
