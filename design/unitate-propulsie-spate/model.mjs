// Unitatea de propulsie spate (una din cele două identice): YASA YM720 + reductor planetar 1:4 + invertor SiC.
// Modul pur (fără DOM): build.mjs îl importă, iar pagina îl include ca text, deci cititorul,
// mișcarea, legenda și textul de sub figură citesc aceleași numere.
// Rezultatele și datele proiectului (REZ) se citesc la construire din etapele 2–4 (design/kit/rezultate.mjs);
// aici rămân doar cotele de catalog nepreluate în etape (Ø, lungime, piesele invertorului) și alegerile desenului.
import { REZ } from "../kit/rezultate.mjs";

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- motorul (yasa.com, motoare de serie: date publicate)
// Catalogul, din etapa3-tema-motor/date/motor_ales.json; Ø și lungimea nu sunt în etape (yasa.com).
export const YM720 = {
  peakPower: REZ.motor.P_max, // W, vârf 30 s
  contPower: REZ.motor.P_n, // W, continuu
  peakTorque: REZ.motor.M_max, // N·m, vârf 30 s
  contTorque: REZ.motor.M_n, // N·m, continuu
  maxRpm: REZ.motor.n_max, // rot/min
  voltage: [REZ.motor.U_min, REZ.motor.U_max], // V c.c., clasa
  mass: REZ.motor.masa, // kg
  diameter: 345, // mm, anvelopa (aprox.)
  length: 123, // mm, lungimea axială (aprox.)
};

// Valorile modelului PMSM din etapa 3 (ipoteze verificate în Simscape). YASA nu publică polii și parametrii electrici.
export const MOTOR_MODEL = {
  p: REZ.pmsm.pp, // perechi de poli: IPOTEZĂ → 2p magneți pe fiecare disc rotoric
  magnets: 2 * REZ.pmsm.pp,
  slots: 2 * REZ.pmsm.pp - 2, // segmente statorice: ALES (YASA nu publică; Q = 2p − 2, bobine concentrate), ca în figura motorului
  Rs: REZ.pmsm.Rs, // Ω, derivată
  L: REZ.pmsm.Ld, // H, Ld = Lq
  psi: REZ.pmsm.psi, // Wb
  Kt: REZ.pmsm.Kt, // N·m/A
  Imax: REZ.pmsm.I_FOC, // A vârf = M_max / Kt
};

// ---------------------------------------------------------------- reductorul planetar (alegeri ale proiectului)
// Intrare pe soare, coroana fixă, ieșire pe portsatelit: i = 1 + Zr/Zs.
export const GEAR = {
  Zs: 24,
  Zp: 24,
  Zr: 72,
  planets: 3,
  module: 3, // mm: ALES (nepublicat), deci Ø divizare soare 72, coroană 216, distanța axelor 72 mm
  face: 40, // mm, lățimea danturii: ALEASĂ
  eta: REZ.tema.eta_rd, // randament: IPOTEZĂ a temei (etapa 3)
};
export const ratio = (g = GEAR) => 1 + g.Zr / g.Zs; // 4
export const meshOk = (g = GEAR) => g.Zr === g.Zs + 2 * g.Zp && (g.Zs + g.Zr) % g.planets === 0;

// Rulmenții principali: YASA nu îi publică. ALEȘI: doi rulmenți radiali cu bile 6912 (60 × 85 × 13 mm),
// pe arborele de Ø60, unul în butucul capacului față și unul în butucul capacului spate.
export const BEARING = { name: "6912", d: 60, D: 85, B: 13, balls: 16 };

// ---------------------------------------------------------------- roata și vehiculul
export const WHEEL = { rDyn: REZ.vehicul.r, vMax: REZ.vehicul.vmax_kmh }; // m, km/h (etapa 2: raza dinamică, viteza maximă cerută)

// ---------------------------------------------------------------- invertorul
export const INVERTER = {
  modules: 3, // Wolfspeed CAB760M12HM3, semipunte SiC
  module: { name: "CAB760M12HM3", v: 1200, a: 765, tc: 90, rds: 1.33e-3, size: [106, 62, 30] },
  driver: "Infineon 1EDI3035AS",
  dcLink: "Vishay MKP1848H",
  dcLinkV: 1100,
  sensor: "LEM HAH3DR",
  sensorA: 800,
  pwm: REZ.invertor.f_pwm, // Hz (etapa 4)
  bus: REZ.invertor.U_dc, // V (etapa 4)
};

// ---------------------------------------------------------------- anvelopa și transmisia
export const omegaOf = (rpm) => (rpm * TAU) / 60;
export const baseRpm = (m = YM720) => ((m.peakPower / m.peakTorque) * 60) / TAU; // 4 775

// T = min(Tmax, Pmax / ω), în regim de vârf (30 s).
export function envelope(rpm, m = YM720) {
  const w = omegaOf(Math.max(0, rpm));
  const torque = w > 0 ? Math.min(m.peakTorque, m.peakPower / w) : m.peakTorque;
  return { torque, power: torque * w };
}

// Tot lanțul pentru o turație a motorului (vârf, accelerație maximă).
export function drive(motorRpm, g = GEAR, wheel = WHEEL, mm = MOTOR_MODEL, inv = INVERTER) {
  const i = ratio(g);
  const e = envelope(motorRpm);
  const wheelRpm = motorRpm / i;
  const kmh = omegaOf(wheelRpm) * wheel.rDyn * 3.6;
  const wheelTorque = e.torque * i * g.eta;
  const iq = e.torque / mm.Kt; // A vârf (Ld = Lq: cuplul vine numai din Iq)
  const fe = (mm.p * motorRpm) / 60; // Hz
  return { motorRpm, wheelRpm, kmh, torque: e.torque, power: e.power, wheelTorque, wheelPower: e.power * g.eta, force: wheelTorque / wheel.rDyn, iq, fe, pulses: fe > 0 ? inv.pwm / fe : Infinity };
}

// Turația motorului la viteza maximă: 315,9 km/h pe roata de 0,35 m → 9 577 rot/min.
export const rpmAtKmh = (kmh, g = GEAR, wheel = WHEEL) => ((kmh / 3.6 / wheel.rDyn) * 60 * ratio(g)) / TAU;

// Numere în scriere românească: virgulă zecimală, spațiu la mii.
export const ro = (value, digits = 0) => {
  const fixed = Math.abs(value).toFixed(digits);
  const [whole, part] = fixed.split(".");
  const grouped = whole.length > 4 ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, " ") : whole;
  return (value < 0 ? "−" : "") + grouped + (part ? "," + part : "");
};

// ---------------------------------------------------------------- geometria figurii (mm; nepublicată, aleasă plauzibil)
// Axa motorului e axa x a lumii (s = x, s = 0 în planul median al statorului), la ZA deasupra plăcii bancului.
// Ca în figura motorului YM720: segmente cu tălpi polare la ±27, întrefier 1, magneți 6, jug 8, carcasă Ø324,
// flanșă de montaj Ø345 (anvelopa publicată), capace față/spate; 61,5 + 61,5 = 123 mm (lungimea publicată).
// Reductorul (modul 3): coroana Ø216 în carcasa Ø260; portsatelit cu 3 brațe; flanșa de ieșire Ø140.
// Invertorul: o cuvă de aluminiu pe patru picioare turnate pe carcasa motorului, cu placa rece în fund.
export const GEOM = {
  ZA: 200,
  shellR: 162,
  boreR: 157.5,
  flangeR: 172.5,
  rotorR: 155,
  magnetIn: 100,
  magnetOut: 150,
  shoeIn: 104,
  shoeOut: 152,
  hubR: 100,
  shaftR: 30,
  stubR: 24,
  rearFace: -61.5,
  rearJoint: -53.5,
  shoe: 27,
  frontJoint: 27.5,
  frontFace: 61.5,
  stubEnd: 105.5,
  // reductor (alese): coroana e o carcasă deschisă spre ieșire, cu dantura interioară până la fața ei;
  // capacul reductorului (cu ieșirea) o închide. Stațiile pe axă (mm):
  ringPitchR: 108, // Zr · m / 2
  ringTipR: 105, // vârfurile dinților interiori: 108 − m
  ringRootR: 111.75, // fundul golurilor: 108 + 1,25 m
  sunPitchR: 36, // Zs · m / 2 (și sateliții, Zp = Zs)
  gearTipR: 39, // 36 + m
  gearRootR: 32.25, // 36 − 1,25 m
  centre: 72, // (Zs + Zp) · m / 2
  gearS: [85, 125], // lățimea danturii 40
  ringHousingR: 130,
  ring: { f0: 61.5, f1: 69.5, flangeR: 140, bore: 112, t0: 83, end: 131 },
  carrier: [125.5, 130.5], // placa portsatelitului, cu gaura centrală canelată de Ø83,2 prin care se vede soarele
  carrierHole: 41.6,
  cover: [131, 139], // capacul reductorului, pe fața coroanei, cu alezajul de Ø84 pentru butucul de ieșire
  hub: [128, 141], // butucul de ieșire (Ø83), canelat în portsatelit
  outHubR: 41.5,
  // ieșire
  outFlangeR: 82,
  halfShaftR: 15,
  // invertor
  tub: { x0: -70, x1: 140, y0: -120, y1: 120, z0: 388, z1: 470 },
};

// ---------------------------------------------------------------- texte (ce spune cititorul)
export function sayings() {
  const i = ratio();
  const peak = drive(baseRpm());
  const top = drive(rpmAtKmh(WHEEL.vMax));
  const m = INVERTER.module;
  return {
    run: (rpm) => {
      const d = drive(rpm);
      return `motor ${ro(Math.round(d.motorRpm))} rot/min · roată ${ro(Math.round(d.wheelRpm))} rot/min · ${ro(d.wheelTorque)} N·m la roată · ${ro(d.power / 1000)} kW · ${ro(d.kmh)} km/h`;
    },
    rest: `${ro(YM720.peakPower / 1000)} kW · ${ro(YM720.peakTorque)} N·m × ${i} × ${ro(GEAR.eta, 2)} = ${ro(peak.wheelTorque)} N·m la roată`,
    apart: (count) => `desfăcut · ${count} subansambluri`,
    opening: "se desface",
    closing: "se asamblează",
    pieces: {
      capacInv: `capac invertor · ${ro(INVERTER.bus)} V c.c. · PWM ${ro(INVERTER.pwm / 1000)} kHz`,
      comanda: `placa de comandă · control vectorial de curent · PWM ${ro(INVERTER.pwm / 1000)} kHz`,
      drivere: `3 plăci de driver · ${2 * INVERTER.modules} × ${INVERTER.driver.replace("Infineon ", "")} izolate, două pe fiecare semipunte`,
      putere: `${INVERTER.modules} × ${m.name} · ${ro(m.v)} V · ${m.a} A la ${m.tc} °C · ${INVERTER.sensor.replace("LEM ", "")} ${INVERTER.sensorA} A · Iq vârf ${ro(MOTOR_MODEL.Imax)} A`,
      carcasaInv: `cuvă + placă rece lichidă · conector HV ${ro(INVERTER.bus)} V c.c. cu cablurile lui · 2 furtune de lichid`,
      capacS: `capac spate · rulment ${BEARING.name} (ales) · statorul rezolverului · nervuri, galerii de ulei`,
      rotorS: `rotor spate · ${MOTOR_MODEL.magnets} magneți N/S · p = ${MOTOR_MODEL.p} (ipoteză)`,
      carcasa: `stator YASA · ${MOTOR_MODEL.slots} segmente SMC (număr ales), fără jug · Ø${YM720.diameter} × ${YM720.length} mm · ${YM720.mass} kg`,
      segment: `un segment: miez SMC + bobină concentrată · Kt ${ro(MOTOR_MODEL.Kt, 2)} N·m/A`,
      rotorF: `rotor față + arbore canelat · ${ro(YM720.peakTorque)} N·m vârf · ${ro(YM720.maxRpm)} rot/min max`,
      capacF: `capac față · rulment ${BEARING.name} (ales) în butuc · nervuri, galerii de ulei`,
      coroana: `coroană fixă ${GEAR.Zr} d. (aleasă) · modul ${GEAR.module} mm (ales) · deschisă spre sateliți`,
      planetar: `soare ${GEAR.Zs} d. → 3 sateliți ${GEAR.Zp} d. → portsatelit · i = 1 + ${GEAR.Zr}/${GEAR.Zs} = ${i} (dantură aleasă)`,
      iesire: `capacul reductorului + flanșa de ieșire + planetara · ${ro(top.wheelRpm)} rot/min la ${ro(WHEEL.vMax, 1)} km/h`,
    },
  };
}
