// YASA YM720: date adevărate și mărimi derivate, într-un modul pur (fără DOM).
// build.mjs îl importă, iar pagina îl include ca text, deci cititorul, mișcarea, legenda
// și legenda de sub figură citesc aceleași numere.
// Catalogul și modelul PMSM (REZ) se citesc la construire din etapa 3 (design/kit/rezultate.mjs):
// etapa3-tema-motor/date/motor_ales.json și rezultate/rezultate_python.json → pmsm.
import { REZ } from "../kit/rezultate.mjs";

// ---------------------------------------------------------------- date publicate (yasa.com, motoare de serie)
export const YM720 = {
  name: "YASA YM720",
  peakPower: REZ.motor.P_max, // W, vârf 30 s
  contPower: REZ.motor.P_n, // W, continuu
  peakTorque: REZ.motor.M_max, // N·m, vârf 30 s
  contTorque: REZ.motor.M_n, // N·m, continuu
  maxRpm: REZ.motor.n_max, // rot/min
  peakSeconds: REZ.motor.t_varf, // s
  voltage: [REZ.motor.U_min, REZ.motor.U_max], // V, clasa tensiunii de c.c.
  mass: REZ.motor.masa, // kg
  // Ø și lungimea nu sunt în etape: yasa.com (aprox.)
  diameter: 345, // mm, anvelopa (aprox.)
  length: 123, // mm, lungimea axială a corpului (aprox.); arborele de ieșire se termină în fața bosajului
  coolant: "ulei dielectric",
};

// ---------------------------------------------------------------- valorile modelului din proiect (etapa 3, pmsm)
// Ipoteze ale proiectului: YASA nu publică numărul de poli și nici parametrii electrici.
export const MODEL = {
  p: REZ.pmsm.pp, // perechi de poli (ipoteză) → 2p magneți pe fiecare disc rotoric
  magnetsPerRotor: 2 * REZ.pmsm.pp,
  Rs: REZ.pmsm.Rs, // Ω, rezistența pe fază (derivată în proiect)
  Ld: REZ.pmsm.Ld, // H (ipoteză, Ld = Lq: magneți de suprafață)
  Lq: REZ.pmsm.Lq, // H
  psi: REZ.pmsm.psi, // Wb, fluxul magneților (ipoteză)
  Kt: REZ.pmsm.Kt, // N·m/A = 1,5 · p · ψ
  Imax: REZ.pmsm.I_FOC, // A, amplitudine (vârf) = M_max / Kt
};

// ---------------------------------------------------------------- geometrie aleasă pentru figură (nepublicată)
// Toate cotele sunt în mm, de-a lungul axei s (s = 0 în planul median al statorului).
// Doar Ø345 și 123 mm sunt cote publicate; restul e ales plauzibil și ținut consecvent:
// - 18 segmente statorice (Q = 2p − 2, înfășurare concentrată, câte o bobină pe dinte), fiecare
//   cu talpa polară SMC ieșind 4 mm peste bobină și bobina 8 mm peste rășina de etanșare;
// - întrefier de 1 mm pe fiecare parte, magneți de 6 mm, jug rotoric de 8 mm;
// - cei doi rulmenți principali în butucul statorului (butucul static ține arborele);
// - arborele de ieșire are flanșă și e prins cu cele 6 șuruburi prin jugul rotorului din față în
//   flanșa arborelui central: cuplul celor două rotoare trece prin flanșă în arborele de ieșire;
//   canelura de ieșire e interioară (24 de dinți), tăiată în capătul arborelui, la fața bosajului;
// - capacul din față are doar simeringul (etanșarea) în jurul arborelui de ieșire;
// - rezolver de tip disc pe capacul din spate;
// - pe banc, motorul e prins de flanșa de montaj Ø345 cu două console (YASA se montează pe flanșă);
// - cutia de borne, racordurile de ulei și urechea de ridicare ies radial din anvelopa Ø345.
// Lungimea 123 mm = de la fața capacului din spate (−61,5) la fața bosajului din față (+61,5).
export const GEOM = {
  slots: 18,
  envelopeR: 172.5, // flanșa de montaj = anvelopa Ø345
  shellR: 162, // mantaua carcasei
  ribR: 165, // nervuri circumferențiale
  boreR: 157.5, // alezajul carcasei
  rotorR: 155,
  magnetIn: 100,
  magnetOut: 150,
  shoeIn: 104,
  shoeOut: 152,
  hubR: 100, // butucul statorului (suportul interior, cu rulmenții)
  shaftR: 30,
  flangeR: 50,
  outR: 24, // arborele de ieșire
  sealR: 24.6, // alezajul simeringului din capacul față
  splineIn: 13, // canelura interioară: fundul și vârful dinților
  splineOut: 15.5,
  // poziții axiale
  rearFace: -61.5, // fața din spate a capacului spate
  rearJoint: -53.5, // îmbinarea capac spate / carcasă
  stator: 27, // fețele tălpilor polare: ±27
  coilTop: 23, // fața bobinelor
  potting: 15, // fața rășinii între segmente
  gap: 1, // întrefier
  magnet: 6,
  yoke: 8,
  frontJoint: 27, // îmbinarea carcasă / capac față
  coverIn: 53.5, // fața interioară a capacului din față
  frontFace: 58.5, // fața plană a capacului din față
  boss: 61.5, // fața bosajului = capătul arborelui de ieșire (61,5 + 61,5 = 123)
  axisZ: 200, // înălțimea axei deasupra plăcii bancului
  mountHole: 168.2, // cercul găurilor flanșei de montaj (12 găuri)
};

const TAU = Math.PI * 2;
export const omegaOf = (rpm) => (rpm * TAU) / 60;

// Anvelopa cuplu–turație: T = min(Tmax, Pmax / ω).
export function envelope(rpm, regime = "peak", motor = YM720) {
  const w = omegaOf(Math.max(0, rpm));
  const tMax = regime === "peak" ? motor.peakTorque : motor.contTorque;
  const pMax = regime === "peak" ? motor.peakPower : motor.contPower;
  const torque = w > 0 ? Math.min(tMax, pMax / w) : tMax;
  return { rpm, omega: w, torque, power: torque * w };
}

export const baseRpm = (regime = "peak", motor = YM720) =>
  regime === "peak" ? ((motor.peakPower / motor.peakTorque) * 60) / TAU : ((motor.contPower / motor.contTorque) * 60) / TAU;

// Mărimi electrice ale modelului (Ld = Lq, deci cuplul vine doar din Iq: T = Kt · Iq).
export function electrical(rpm, torque, model = MODEL) {
  const w = omegaOf(rpm);
  const iq = torque / model.Kt; // A, amplitudine
  return {
    iq,
    fe: (model.p * rpm) / 60, // Hz, frecvența electrică
    emf: model.psi * model.p * w, // V, amplitudinea t.e.m. pe fază
    copper: 1.5 * iq * iq * model.Rs, // W, pierderi în cupru (doar Iq)
  };
}

// Fazele bobinelor: la 18 crestături / 20 de poli, câte trei bobine vecine pe fază,
// cu sensuri alternate (A −A A), iar secvența se repetă de două ori pe circumferință.
export const phaseOf = (k) => ["U", "V", "W"][Math.floor(k / 3) % 3];
export const senseOf = (k) => (k % 2 === 0 ? 1 : -1);

// Numere în scriere românească: virgulă zecimală, spațiu la mii.
export const ro = (value, digits = 0) => {
  const fixed = Math.abs(value).toFixed(digits);
  const [whole, part] = fixed.split(".");
  const grouped = whole.length > 4 ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ") : whole;
  return (value < 0 ? "−" : "") + grouped + (part ? "," + part : "");
};

// Ce spune cititorul în fiecare stare.
export function sayings(motor = YM720, model = MODEL) {
  const peak = envelope(baseRpm("peak"), "peak");
  return {
    run: (rpm, regime) => {
      const e = envelope(rpm, regime);
      return `${regime === "peak" ? "vârf" : "continuu"} · ${ro(Math.round(rpm / 10) * 10)} rot/min · ${ro(e.torque)} N·m · ${ro(e.power / 1000)} kW`;
    },
    rest: `${ro(motor.peakPower / 1000)} kW · ${ro(motor.peakTorque)} N·m · ${motor.mass} kg`,
    apart: "desfăcut · 9 subansambluri",
    opening: "se desface",
    closing: "se asamblează",
    phase: (ph) => `faza ${ph} · 6 bobine din 18 · Iq ≤ ${ro(motor.peakTorque / model.Kt)} A`,
    pieces: {
      capacF: "capac față · simering pe arborele de ieșire",
      rotorF: `rotor față · ${model.magnetsPerRotor} magneți spre stator`,
      stator: `stator · 18 segmente SMC · p = ${model.p}`,
      carcasa: `carcasă · Ø${motor.diameter} × ${motor.length} mm · ${motor.mass} kg`,
      arbore: `arbore · ieșire canelată · ${ro(peak.torque)} N·m vârf`,
      rotorS: `rotor spate · ${model.magnetsPerRotor} magneți N/S`,
      capacS: "capac spate · rezolver de poziție",
      borne: `borne U/V/W · ${motor.voltage[0]}–${motor.voltage[1]} V c.c.`,
      racire: `ulei dielectric · ${ro(electrical(0, motor.peakTorque, model).copper / 1000, 1)} kW Cu la ${ro(model.Imax)} A`,
      stand: "banc · console pe flanșa Ø345",
    },
  };
}
