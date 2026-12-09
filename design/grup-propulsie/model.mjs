// Grupul de propulsie complet pe un șasiu „skateboard” simplificat (fără caroserie):
// pachetul 190s31p cu BDU, convertorul DC-DC bidirecțional spre circuitul de 800 V, unitatea față (1 × YM720),
// unitatea spate (2 × YM720, câte una pe roată), încărcătorul de 22 kW cu priza AC, DC-DC-ul auxiliar 12 V,
// bateria de 12 V și cablurile HV.
// Modul pur (fără DOM, fără Node): build.mjs îl importă, iar pagina îl include ca text, deci cititorul,
// mișcarea, legenda și textul de sub figură citesc aceleași numere.
//
// Surse (în proiect): etapa2-calcule (P2, P3), etapa3-tema-motor (P4, C3, simularea B), etapa4-convertoare (P5, P6),
// PREZENTARE_PROIECT.md, figurile 6 (pachetul) și 8 (unitatea spate) din design/.

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- vehiculul (P2: vehiculul mediu; GT 63 pentru cote)
export const CAR = {
  ref: "Mercedes-AMG GT 63 4-Door Coupé",
  wheelbase: 3040, // mm, oficial
  length: 5094, // mm, oficial
  width: 1959, // mm, oficial
  mass: 2355.8, // kg, vehiculul mediu de proiectare (P2)
  rDyn: 0.35, // m, raza dinamică (P2)
  cx: 0.2596,
  S: 2.38, // m²
  rho: 1.293, // kg/m³
  muF: 0.013,
  muA: 0.8,
  g: 9.81,
  va: 100, // km/h, capătul probei 0–100
  // ALES (nepublicat în proiect): ecartament față / spate
  trackF: 1680, // mm
  trackR: 1650, // mm
};

// Anvelope (clasa cerută): 265/35 R21 față, 305/30 R21 spate.
export const TYRE = {
  front: { w: 265, ar: 0.35, rim: 21 },
  rear: { w: 305, ar: 0.3, rim: 21 },
};
export const tyreD = (t) => t.rim * 25.4 + 2 * t.w * t.ar; // mm: față 718,9, spate 716,4

// ---------------------------------------------------------------- bateria (figura 6, pachet-baterie/model.mjs)
export const PACK = {
  s: 190,
  p: 31,
  modules: 19, // 10s31p
  cells: 5890,
  cell: "Molicel INR-21700-P50B",
  vNom: 684,
  vMin: 475,
  vMax: 798,
  ah: 155,
  kwh: 106.0,
  cellsKg: 418.2,
  massRange: [627, 664], // kg cu carcasă
  // Cote: 1 712 × 140 mm ca în figura 6; lungimea, 2 340 mm în figura 6, se potrivește între anvelopele de Ø719 mm
  // pe ampatamentul de 3 040 mm (rămân 2 362 mm la înălțimea capacului), deci se păstrează.
  size: [2340, 1712, 140], // mm (L × l × h)
  ground: 130, // mm, garda la sol sub pachet: ALEASĂ
};

export const BDU = {
  contactors: 2, // Gigavac HX460 (clasa 1 500 V / 1 000 A; cerut ≥ 800 V c.c., ≥ 500 A)
  contactor: "Gigavac HX460",
  prechargeOhm: 50, // Ω (TI SDAA145: 800 V / 1 000 µF / 150 ms)
  prechargeMs: 150,
  pyro: "Autoliv PSS-5",
  pyroV: 1000,
  pyroMs: 1,
  fuse: "Mersen MEV100J500-4",
  fuseV: 1000,
  fuseA: 500,
  fuseKA: 20,
  shunt: "Isabellenhütte IVT-S",
  shuntA: 1000,
  bms: "BMS master + TI BQ79600",
  slaves: 19,
};

// ---------------------------------------------------------------- DC-DC bidirecțional, 4 faze intercalate (P5)
export const DCDC = {
  phases: 4,
  module: "Wolfspeed CAB760M12HM3", // semipunte SiC 1 200 V, una pe fază
  L: 107.1, // µH pe fază
  C: 1.78, // mF, DC-link
  fs: 20, // kHz
  power: 559, // kW, dimensionare
  bus: 800, // V
  ibatMax: 1202, // A
  losses: 2.6, // kW
};
export const dutyOf = (ubat, udc = DCDC.bus) => 1 - ubat / udc; // ridicător: D = 1 − U_bat/U_dc

// ---------------------------------------------------------------- motoarele și reductoarele (P4)
export const MOTOR = {
  name: "YASA YM720",
  count: 3, // 1 față + 2 spate
  peak: 350, // kW, 30 s
  cont: 180, // kW
  peakTorque: 700, // N·m
  maxRpm: 10000,
  mass: 33, // kg
  limit: 172.9, // kW / motor: P_max (P2) / 3, puterea sistemului
  tAdh: 545, // N·m / motor la limita de aderență
  tRec: 426.8, // N·m / motor la frânarea recuperativă
  iMax: 361, // A la 3 032 rot/min
  J: 0.2, // kg·m², rotorul (simularea B)
};
export const GEAR = { ratio: 4, eta: 0.99 };

// ---------------------------------------------------------------- încărcătorul (P6) și 12 V
export const CHARGER = {
  power: 22, // kW
  pfc: 880, // V, circuitul intermediar al PFC
  icc: 26.75, // A, CC (0,17C)
  vcv: 798, // V
  icut: 1.55, // A, sfârșitul CV
  hoursCc: 5.16,
  hours: 5.31, // 10 → 100 %
  socFrom: 10,
};
export const AUX = { pMin: 2.5, pMax: 3.5, vIn: [340, 850], vOut: 12 }; // kW, V

// ---------------------------------------------------------------- dinamica (P2, P3, simularea B)
const kmh = (v) => v / 3.6;
export const Fa = () => CAR.muA * CAR.mass * CAR.g; // 18 488 N
export const Ff = () => CAR.muF * CAR.mass * CAR.g; // 300,4 N
export const Fra = (v) => 0.5 * CAR.rho * CAR.cx * CAR.S * v * v; // N, v în m/s
export const pWheelLimit = () => Fa() * kmh(CAR.va); // 513,6 kW la roți = P_r (P2)
export const pAxleMax = () => pWheelLimit() / GEAR.eta; // 518,8 kW la axele motoarelor (P_ax, P2)
export const mEff = () => CAR.mass + MOTOR.count * MOTOR.J * (GEAR.ratio / CAR.rDyn) ** 2; // 2 434 kg cu rotoarele
export const motorRpm = (v) => (v / CAR.rDyn) * GEAR.ratio * (60 / TAU); // v în m/s

// Forța la roți la accelerare: aderența, apoi puterea sistemului (3 × 172,9 kW).
export function traction(v) {
  const F = v > 0.01 ? Math.min(Fa(), pWheelLimit() / v) : Fa();
  return { F, pAxle: (F * v) / GEAR.eta, adhesion: F >= Fa() - 1e-6 };
}

// Frânarea P3: decelerare 7,688 m/s²; forța electrică maximă 14,78 kN (cuplul motoarelor și aderența fiecărei punți),
// restul frâna mecanică. Forța cerută se calculează din masa P3 (fără rotoare), ca în proiect.
export const BRAKE = { a: 7.688, fEl: 14780, fP3: 17730, vP3: 50 };
export function regen(v) {
  const need = CAR.mass * BRAKE.a - Ff() - Fra(v);
  const el = Math.min(BRAKE.fEl, need);
  return { need, el, share: el / need, pAxle: el * v * GEAR.eta };
}

// Integrează 0 → v_a cu forța de mai sus și rezistențele (Ff + aer), masa cu inerția celor 3 rotoare.
export function launch(dt = 0.002) {
  const rows = [{ t: 0, v: 0 }];
  let t = 0;
  let v = 0;
  while (v < kmh(CAR.va)) {
    const a = (traction(v).F - Ff() - Fra(v)) / mEff();
    v = Math.min(kmh(CAR.va), v + a * dt);
    t += dt;
    rows.push({ t, v });
  }
  return { rows, t100: t };
}
export function braking(dt = 0.002) {
  const rows = [{ t: 0, v: kmh(CAR.va) }];
  let t = 0;
  let v = kmh(CAR.va);
  while (v > 0) {
    v = Math.max(0, v - BRAKE.a * dt);
    t += dt;
    rows.push({ t, v });
  }
  return { rows, t0: t };
}
export const at = (rows, t, key = "v") => {
  if (t <= rows[0].t) return rows[0][key];
  const last = rows[rows.length - 1];
  if (t >= last.t) return last[key];
  const dt = rows[1].t - rows[0].t;
  const index = Math.min(rows.length - 2, Math.floor(t / dt));
  const f = (t - rows[index].t) / dt;
  return rows[index][key] + (rows[index + 1][key] - rows[index][key]) * f;
};

// Încărcarea (P6, model mediu): CC 26,75 A până la 798 V (5,16 h), apoi CV până la 1,55 A; 10 → 100 % în 5,31 h.
export function charging(hours) {
  const ccRate = (CHARGER.icc / PACK.ah) * 100; // %/h
  if (hours <= CHARGER.hoursCc) return { soc: Math.min(100, CHARGER.socFrom + ccRate * hours), phase: "CC", amps: CHARGER.icc };
  const cv = CHARGER.hours - CHARGER.hoursCc;
  const x = Math.min(1, (hours - CHARGER.hoursCc) / cv);
  const socCc = CHARGER.socFrom + ccRate * CHARGER.hoursCc;
  const amps = CHARGER.icc * Math.pow(CHARGER.icut / CHARGER.icc, x);
  return { soc: socCc + (100 - socCc) * (1 - Math.pow(1 - x, 2)), phase: "CV", amps };
}

// Numere în scriere românească: virgulă zecimală, spațiu la mii.
export const ro = (value, digits = 0) => {
  const fixed = Math.abs(value).toFixed(digits);
  const [whole, part] = fixed.split(".");
  const grouped = whole.length > 4 ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ") : whole;
  return (value < 0 ? "−" : "") + grouped + (part ? "," + part : "");
};

// ---------------------------------------------------------------- geometria desenului
// 1 unitate = 10 mm. x înainte, y spre stânga mașinii (partea dinspre cititor), z în sus; z = 0 e fața bancului.
// Ce nu e publicat e ALES plauzibil și folosit consecvent: ecartamentele, garda la sol, cutiile convertoarelor,
// cotele șasiului, ale brațelor și ale cablurilor.
// Așezarea (ALEASĂ, nepublicată): BDU-ul stă în locul celui de-al 20-lea modul, în rândul din față, partea dreaptă,
// ca în figura 6 (deci capacul are 19 nervuri de modul); DC-DC-ul de 800 V pe capacul pachetului, chiar în spatele BDU-ului (bobinele și modulele SiC pe fața de sus, vizibile); DC-DC-ul
// auxiliar și bateria de 12 V pe o tavă în colțul din față-dreapta; cele două invertoare spate (câte unul pe motor,
// legate printr-o punte de bare DC) pe o placă între pachet și motoare; ieșirea încărcătorului intră printr-o cutie
// de joncțiune în spatele capacului, legată în pachet după contactoarele principale ale BDU.
export const U = 10;
export const GEOM = {
  axleF: CAR.wheelbase / 2 / U, // 152
  axleR: -CAR.wheelbase / 2 / U,
  yF: CAR.trackF / 2 / U, // 84
  yR: CAR.trackR / 2 / U, // 82,5
  tyreF: { r: tyreD(TYRE.front) / 2 / U, w: TYRE.front.w / U },
  tyreR: { r: tyreD(TYRE.rear) / 2 / U, w: TYRE.rear.w / U },
  rimR: (21 * 25.4) / 2 / U, // 26,67
  turntable: 3, // plăcile rotitoare ale standului
  pack: { x0: -117, x1: 117, y: 85.6, z0: 13, z1: 27 },
  motorR: 16.2, // carcasa YM720 (figura 8: Ø324)
  motorFlangeR: 17.25, // anvelopa Ø345
  motorLen: 12.3, // 123 mm
  gearR: 13, // carcasa reductorului (figura 8: Ø260)
};

// ---------------------------------------------------------------- texte
export function sayings({ parts = 10, moved = 7 } = {}) {
  const L = launch();
  const B = braking();
  const per = pAxleMax() / 1000 / MOTOR.count;
  return {
    t100: L.t100,
    tStop: B.t0,
    rest: `${ro(PACK.kwh, 1)} kWh · ${PACK.vNom} V → ${DCDC.bus} V · 3 × ${MOTOR.name} · ${ro(pAxleMax() / 1000, 1)} kW la axe`,
    apart: `desfăcut · ${parts} subansambluri, ${moved} scoase din loc`,
    opening: "se desface",
    closing: "se asamblează",
    launch: (t, v) => {
      const T = traction(v);
      return `tracțiune · ${ro(t, 1)} s · ${ro(v * 3.6)} km/h · ${ro(T.pAxle / 1000)} kW la axe · ${T.adhesion ? "aderență" : "putere"}`;
    },
    top: `0–100 km/h în ${ro(L.t100, 1)} s · ${ro(pAxleMax() / 1000, 1)} kW = 3 × ${ro(per, 1)} kW`,
    regen: (v) => {
      const R = regen(v);
      return `recuperare · ${ro(v * 3.6)} km/h · ${ro(R.el / 1000, 2)} din ${ro(R.need / 1000, 2)} kN electric (${ro(R.share * 100)} %) · ${ro(R.pAxle / 1000)} kW`;
    },
    stop: `oprit · la 50 km/h (P3) ${ro(BRAKE.fEl / 1000, 2)} / ${ro(BRAKE.fP3 / 1000, 2)} kN = ${ro((BRAKE.fEl / BRAKE.fP3) * 100, 1)} % recuperat`,
    charge: (h) => {
      const C = charging(h);
      return `încărcare ${CHARGER.power} kW · ${ro(h, 2)} h · ${C.phase} ${ro(C.amps, 2)} A · SOC ${ro(C.soc)} %`;
    },
    charged: `încărcat · ${CHARGER.socFrom} → 100 % în ${ro(CHARGER.hours, 2)} h (CC ${ro(CHARGER.icc, 2)} A până la ${CHARGER.vcv} V)`,
    pieces: {
      roti: `4 roți · 265/35 R21 față, 305/30 R21 spate · r dinamic ${ro(CAR.rDyn, 2)} m · ampatament ${ro(CAR.wheelbase)} mm`,
      fata: `unitatea față · 1 × ${MOTOR.name} + reductor 1:${GEAR.ratio} + invertor · decuplare (DCU)`,
      spate: `unitatea spate · 2 × ${MOTOR.name}, câte unul pe roată · 2 × 1:${GEAR.ratio} · 2 invertoare, câte unul pe motor · vectorizarea cuplului`,
      dcdc: `DC-DC ${DCDC.phases} faze · ${DCDC.phases} × ${DCDC.module.replace("Wolfspeed ", "")} · ${DCDC.phases} × ${ro(DCDC.L, 1)} µH · ${ro(DCDC.C, 2)} mF · ${DCDC.fs} kHz · ${PACK.vMin}–${PACK.vMax} V → ${DCDC.bus} V`,
      bdu: `BDU în locul modulului 20 · ${BDU.contactors} contactoare · preîncărcare ${BDU.prechargeOhm} Ω · pirosiguranță ${BDU.pyroMs} ms · siguranță ${BDU.fuseA} A · șunt ${ro(BDU.shuntA)} A`,
      baterie: `pachet ${PACK.s}s${PACK.p}p · ${PACK.modules} module · ${ro(PACK.cells)} celule · ${PACK.vNom} V (${PACK.vMin}–${PACK.vMax}) · ${PACK.ah} Ah · ${ro(PACK.kwh, 1)} kWh · lanț daisy prin ${BDU.slaves} plăci slave`,
      incarcator: `încărcător ${CHARGER.power} kW · PFC ${CHARGER.pfc} V + coborâtor · CC ${ro(CHARGER.icc, 2)} A până la ${CHARGER.vcv} V · intră după contactoarele BDU`,
      aux: `DC-DC auxiliar ${ro(AUX.pMin, 1)}–${ro(AUX.pMax, 1)} kW · ${AUX.vIn[0]}–${AUX.vIn[1]} V → ${AUX.vOut} V · bateria de 12 V`,
      cabluri: `cabluri HV portocalii, ecranate · bateria, circuitul de ${DCDC.bus} V, încărcătorul și priza AC · 12 V: gri`,
    },
  };
}
