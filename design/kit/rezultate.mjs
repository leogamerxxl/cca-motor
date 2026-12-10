// Rezultatele proiectului, citite din fișierele etapelor în momentul construirii figurilor.
// Niciun rezultat nu se scrie de mână în design/: model.mjs al fiecărei figuri importă REZ de aici
// (în Node, la `node build.mjs`), iar în pagina HTML linia de import este înlocuită cu valorile
// citite acum (vezi scripts/inline-kit.mjs → modelScript). Dacă etapele se recalculează, o nouă
// construire a figurilor preia valorile noi.
//
// Valorile rămân nerotunjite; rotunjirea se face numai la afișare.
// În afară de rezultate, aici se citesc și datele de intrare ale proiectului (fișa celulei, catalogul
// motorului), ca să existe o singură sursă.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const json = (file) => JSON.parse(readFileSync(join(ROOT, file), "utf8"));

export const SURSE = {
  E2: "etapa2-calcule/rezultate/rezultate_python.json",
  CELULA: "etapa2-calcule/date/celula_aleasa.json",
  E3: "etapa3-tema-motor/rezultate/rezultate_python.json",
  MOTOR: "etapa3-tema-motor/date/motor_ales.json",
  E4: "etapa4-convertoare/rezultate/rezultate_python.json",
  PERF: "simulink/rezultate/vehicul_performanta.json",
};

const E2 = json(SURSE.E2);
const CEL = json(SURSE.CELULA);
const E3 = json(SURSE.E3);
const MOT = json(SURSE.MOTOR);
const E4 = json(SURSE.E4);
const PERF = json(SURSE.PERF);

// Citire cu verificare: o cheie lipsă oprește construirea în loc să scrie „undefined” în figură.
function q(obj, path, file) {
  const value = path.split(".").reduce((o, key) => (o == null ? undefined : o[key]), obj);
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`design/kit/rezultate.mjs: ${file} → ${path} lipsește sau nu e număr`);
  return value;
}
const e2 = (p) => q(E2, p, SURSE.E2);
const cel = (p) => q(CEL, p, SURSE.CELULA);
const e3 = (p) => q(E3, p, SURSE.E3);
const mot = (p) => q(MOT, p, SURSE.MOTOR);
const e4 = (p) => q(E4, p, SURSE.E4);

export const REZ = {
  // etapa 2: constantele temei, vehiculul mediu (P2, P3) și bateria
  vehicul: {
    M: e2("medie.date.M"), // kg, masa de proiectare
    r: e2("constante.r"), // m, raza dinamică
    Cx: e2("medie.date.Cx"),
    S: e2("medie.date.S"), // m²
    rho: e2("constante.rho"), // kg/m³
    muF: e2("constante.mu_f"),
    muA: e2("constante.mu_a"),
    g: e2("constante.g"),
    Va_kmh: e2("constante.Va_kmh"), // capătul probei 0–Va
    V1_kmh: e2("constante.V1_kmh"), // viteza de frânare din P3
    vmax_kmh: e2("medie.p2.vmax") * 3.6, // viteza maximă cerută
    ta_P2: e2("medie.p2.ta"), // s, 0–100 km/h din P2 (fără inerția rotoarelor)
    Pax_max: e2("medie.p2.P_max"), // W, necesarul maxim la axe (P2)
  },
  baterie: {
    Ns: e2("medie.baterie.Ns"),
    Np: e2("medie.baterie.Np"),
    N: e2("medie.baterie.N"),
    U_nom: e2("medie.baterie.U_nom"),
    U_min: e2("medie.baterie.U_min"),
    U_max: e2("medie.baterie.U_max"),
    Ah: e2("medie.baterie.Cap_Ah"),
    kWh: e2("medie.baterie.W_real_kWh"),
    m_celule: e2("medie.baterie.m_celule"), // kg
    m_pachet: e2("medie.baterie.m_pachet"), // kg, cu carcasa (k = 0,63)
  },
  // fișa celulei Molicel INR-21700-P50B, așa cum o folosește proiectul (etapa 2, date)
  celula: {
    U_nom: cel("U_nom"),
    U_max: cel("U_max"),
    U_min: cel("U_min"),
    Ah: cel("Cap_Ah"),
    g: cel("m_kg") * 1000,
    I_cont: cel("I_max_cont"),
    R_mOhm: cel("R_dc_mOhm"),
  },
  // catalogul YASA YM720 (etapa 3, date)
  motor: {
    P_n: mot("P_n_kW") * 1000, // W
    P_max: mot("P_max_kW") * 1000,
    M_n: mot("M_n_Nm"),
    M_max: mot("M_max_Nm"),
    n_max: mot("n_max_rpm"),
    U_min: mot("U_dc_min_V"),
    U_max: mot("U_dc_max_V"),
    masa: mot("masa_kg"),
    t_varf: mot("durata_varf_s"),
    N: mot("numar_motoare"),
  },
  // etapa 3: modelul PMSM (ipoteze verificate), tema, frânarea, simularea B
  pmsm: {
    pp: e3("pmsm.pp"),
    Rs: e3("pmsm.Rs"), // Ω
    Ld: e3("pmsm.Ld"), // H
    Lq: e3("pmsm.Lq"),
    psi: e3("pmsm.psi"), // Wb
    Kt: e3("pmsm.Kt"), // N·m/A
    I_FOC: e3("pmsm.I_FOC"), // A vârf = M_max / Kt
    J_rotor: e3("calibrare.J_rotor"), // kg·m²
  },
  tema: {
    k_rd: e3("tema.k_rd"),
    eta_rd: e3("tema.eta_rd"),
    P_lim_motor: e3("tema.P_lim_motor"), // W pe motor
    T_ad: e3("tema.Mm_max_nec"), // N·m pe motor la limita de aderență
    n_m_vmax: e3("tema.n_m_vmax"), // rot/min
    a_fr: e3("tema.a_fr"), // m/s², frânarea P3
    F_rec_max: e3("tema.F_rec_max"), // N, forța electrică maximă (motoare + aderența punților)
    F_fr_nec: e3("tema.F_fr_nec"), // N, forța de frânare cerută
    cota_rec: e3("tema.cota_rec"),
    T_rec_max: e3("tema.T_rec_max"), // N·m pe motor
    F_fata_fr: e3("tema.F_fata_fr"), // N, puntea față: min(aderența, cuplul motorului față)
    F_spate_fr: e3("tema.F_spate_fr"), // N, puntea spate: min(aderența, cuplul celor 2 motoare)
    f_fata_fr: e3("tema.f_fata_fr"), // fracțiunea din greutate pe puntea față la frânare
  },
  simB: {
    t_100: e3("sim.B.t_100"), // s, 0–100 km/h cu comanda vectorială (simularea B)
    t_200: e3("sim.B.t_200"),
  },
  // Simulink, modelul vehiculului: 0–100 km/h pe drum orizontal (prima pantă din listă)
  simulink: {
    t_100: (() => {
      const i = PERF.pante_pct.indexOf(0);
      if (i < 0) throw new Error(`${SURSE.PERF}: lipsește panta 0 %`);
      return q(PERF, `t_0_100_s.${i}`, SURSE.PERF);
    })(),
  },
  // etapa 4: convertoarele
  dcdc: {
    faze: e4("dcdc.N_faze"),
    L: e4("dcdc.L"), // H pe fază
    C: e4("dcdc.C"), // F, DC-link
    f_s: e4("dcdc.f_s"), // Hz
    U_dc: e4("dcdc.U_dc"), // V
    P_dc_max: e4("dcdc.P_dc_max"), // W, dimensionare
    I_bat_max: e4("dcdc.I_bat_max"), // A, vârful bateriei
    D_nom: e4("dcdc.D_nom"),
  },
  invertor: {
    f_pwm: e4("invertor.f_pwm"), // Hz
    U_dc: e4("invertor.U_dc"),
  },
  incarcator: {
    P_AC: e4("incarcator.P_AC"), // W
    U_PFC: e4("incarcator.U_dc"), // V, circuitul intermediar al PFC
    I_CC: e4("incarcator.I_CC"), // A
    U_CV: e4("incarcator.U_CV"), // V
    I_taiere: e4("incarcator.I_taiere"), // A
    h_CC: e4("incarcator.t_CC") / 3600, // h
    h_total: e4("incarcator.t_total") / 3600, // h
    SOC0: e4("incarcator.SOC0") * 100, // %
  },
};

// Verificare la construire: o mărime pe care figura o calculează singură (din cote sau din fișa
// celulei) trebuie să dea rezultatul proiectului; altfel construirea se oprește.
export function potriveste(nume, calculat, rezultat, tol = 1e-6) {
  const err = Math.abs(calculat - rezultat) / Math.max(1e-12, Math.abs(rezultat));
  if (err > tol) throw new Error(`design: ${nume} = ${calculat} în figură, dar ${rezultat} în rezultatele proiectului`);
}
