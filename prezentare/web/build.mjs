#!/usr/bin/env node
// Generatorul prezentării web CCA (P12): citește fișierele de rezultate ale proiectului și scrie index.html.
// Nicio cifră nu este scrisă de mână: fiecare valoare vine din etapa*/rezultate, etapa*/date, simulink/rezultate
// sau media/formule/src/date.json. O valoare care lipsește apare ca „—” cu fișierul din care trebuie să vină.
//
//   cd prezentare/web && node build.mjs
//   node build.mjs --blender-hd     # previzualizare: clipurile Blender tratate ca 1920×1080 oricare le-ar fi rezoluția
//
// Fără pachete npm. Opțional: ffmpeg/ffprobe (cadrele-afiș ale clipurilor, posters/*.jpg, și rezoluția clipurilor
// Blender) și python3 (starea testelor Simulink, simulink/stare_ci.py stare).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const AICI = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(AICI, '..', '..');
const LIPSA = [], AVERT = [];
const rd = (...p) => path.join(ROOT, ...p);
const exista = rel => fs.existsSync(rd(rel));
const U = rel => '../../' + rel;            // adresa unui fișier din depozit, relativ la index.html

// ---------------------------------------------------------------- citirea datelor
function J(rel) {
  try { return { d: JSON.parse(fs.readFileSync(rd(rel), 'utf8')), f: rel }; }
  catch (e) { LIPSA.push(rel); return { d: null, f: rel }; }
}
function get(S, p) {
  let o = S.d;
  for (const k of p.split('.')) { if (o == null) break; o = o[k]; }
  if (o == null || (typeof o === 'number' && !Number.isFinite(o))) { LIPSA.push(`${S.f} → ${p}`); return null; }
  return o;
}
// q(): o mărime cu sursa ei; op(): o mărime calculată din altele (sursele se păstrează)
const q = (S, p, mul = 1) => { const x = get(S, p); return { v: x == null ? null : (typeof x === 'number' ? x * mul : x), s: `${S.f} → ${p}` }; };
const op = (f, ...Qs) => ({ v: Qs.some(Q => Q.v == null) ? null : f(...Qs.map(Q => Q.v)), s: Qs.map(Q => Q.s).join(' ; ') });
function rx(rel, re, label) {   // o valoare citită dintr-un fișier text (README / model.mjs) cu o expresie regulată
  try { const m = fs.readFileSync(rd(rel), 'utf8').match(re); if (m) return { v: parseFloat(m[1].replace(/\s/g, '').replace(',', '.')), s: `${rel} (${label})` }; }
  catch (e) { /* lipsă */ }
  LIPSA.push(`${rel} (${label})`); return { v: null, s: `${rel} (${label})` };
}

const E2 = J('etapa2-calcule/rezultate/rezultate_python.json');
const E3 = J('etapa3-tema-motor/rezultate/rezultate_python.json');
const E4 = J('etapa4-convertoare/rezultate/rezultate_python.json');
const MOT = J('etapa3-tema-motor/date/motor_ales.json');
const CEL = J('etapa2-calcule/date/celula_aleasa.json');
const CONV = J('etapa4-convertoare/date/convertoare.json');
const DJ = J('media/formule/src/date.json');
const SP = J('simulink/rezultate/pmsm_pornire.json');
const SC = J('simulink/rezultate/pmsm_ciclu.json');
const SS = J('simulink/rezultate/pmsm_slabire_camp.json');
const VP = J('simulink/rezultate/vehicul_performanta.json');
const VC = J('simulink/rezultate/vehicul_cicluri.json');
const VA = J('simulink/rezultate/vehicul_autonomie.json');
const INC = J('simulink/rezultate/incarcator.json');
const PT = J('simulink/rezultate/parametri_tractiune.json');
const CIJ = J('simulink/rezultate/stare_ci.json');

// starea testelor din GitHub Actions: aceeași regulă ca simulink/README.md și raportul („în verificare” dacă
// fișierele citite de modele s-au schimbat după rularea testată)
let STARE = null;
try { STARE = JSON.parse(execFileSync('python3', [rd('simulink', 'stare_ci.py'), 'stare'], { encoding: 'utf8', timeout: 60000 })); }
catch (e) { AVERT.push('python3 simulink/stare_ci.py stare nu a rulat; se folosește doar stare_ci.json (fără „în verificare”)'); STARE = CIJ.d; }

// registrul vehiculelor (P1)
const VEH = (() => {
  const rel = 'etapa2-calcule/date/date_documentare.csv';
  try {
    const [h, ...rows] = fs.readFileSync(rd(rel), 'utf8').trim().split(/\r?\n/);
    const k = h.split(',');
    return rows.map(r => { const c = r.split(','); const o = {}; k.forEach((n, i) => { const x = parseFloat(c[i]); o[n] = i === 0 || !Number.isFinite(x) ? c[i] : x; }); return o; });
  } catch (e) { LIPSA.push(rel); return []; }
})();

// MATLAB/Octave = Python: aceeași regulă ca tools/rezumat_rezultate.py (toleranță relativă 1e-6)
function paritate(stage) {
  const m = J(`${stage}/rezultate/rezultate_matlab.json`).d, py = J(`${stage}/rezultate/rezultate_python.json`).d;
  if (!m || !py) return null;
  let nr = 0, dif = 0;
  const num = x => typeof x === 'number';
  if (stage === 'etapa2-calcule') {
    for (const ch of ['medie', 'gt63']) {
      for (const bl of ['p2', 'p3', 'baterie', 'date']) for (const [k, vm] of Object.entries(m[ch][bl])) {
        const vp = py[ch][bl][k];
        if (typeof vm === 'boolean' || typeof vp === 'boolean') { nr++; dif += Boolean(vm) !== Boolean(vp); continue; }
        if (!num(vm) || !num(vp)) continue;
        nr++; dif += Math.abs(vm - vp) > 1e-6 * Math.max(1, Math.abs(vm));
      }
      const dm = m[ch].p3_discretizare;
      for (let i = 0; i < dm.n.length; i++) for (const k of ['P01_med', 'W01_med', 'W01', 'eroare_W01_med_pct', 'eroare_W01_pct']) {
        nr++; const vp = py[ch].p3.disc[i][k]; dif += Math.abs(dm[k][i] - vp) > 1e-6 * Math.max(1, Math.abs(vp));
      }
    }
    return [nr, dif];
  }
  const rec = (a, b) => {
    if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) { for (const k of Object.keys(a)) if (k in b) rec(a[k], b[k]); }
    else if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) a.forEach((x, i) => rec(x, b[i]));
    else if (typeof a === 'boolean' || typeof b === 'boolean') { nr++; dif += Boolean(a) !== Boolean(b); }
    else if (num(a) && num(b)) { nr++; dif += Math.abs(a - b) > 1e-6 * Math.max(1, Math.abs(a)); }
    else if ((a == null) !== (b == null)) dif++;
  };
  try { rec(m, py); } catch (e) { return null; }
  return [nr, dif];
}
const PAR = { e2: paritate('etapa2-calcule'), e3: paritate('etapa3-tema-motor'), e4: paritate('etapa4-convertoare') };

// ciclurile de omologare din registru; media autonomiei folosește numai valorile WLTP (etapa2-calcule/python/calcule_p2_p3.py)
const CICLURI = [...new Set(VEH.map(v => String(v.ciclu || '').trim()).filter(Boolean))].join('/') || '—';
const EXCL = VEH.filter(v => String(v.ciclu || '').trim() && String(v.ciclu).trim() !== 'WLTP');
const CICL_EXCL = [...new Set(EXCL.map(v => String(v.ciclu).trim()))].join('/');
const ETICH_AUT = 'WLTP' + (CICL_EXCL ? `; ${CICL_EXCL} exclus` : '');
const NUME_EXCL = EXCL.map(v => v.vehicul.split(' ')[0]).filter((x, i, a) => a.indexOf(x) === i).join(' și ');
// numele scurt al unui vehicul (aceeași regulă ca prezentarea PPTX)
const numeScurt = s => String(s).replace(' 4MATIC+ 4-Door Coupé', ' electric 2026').replace(' (Weissach)', '').replace('GranTurismo ', 'GT ');

// ---------------------------------------------------------------- formatare (română: virgulă zecimală, spațiu la mii)
function ro(x, d = 0) {
  const s = Math.abs(x).toFixed(d);
  let [i, f] = s.split('.');
  if (i.length >= 4) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  const neg = x < 0 && Number(s) !== 0;
  return (neg ? '\u2212' : '') + i + (f ? ',' + f : '');
}
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fisier = s => s.split(' ; ').map(x => x.split(' → ')[0].split(' (')[0]).filter((x, i, a) => a.indexOf(x) === i).join(', ');
const miss = Q => `<span class="lipsa" title="${esc(Q.s)}">—<small>${esc(fisier(Q.s))}</small></span>`;
// n(): valoare formatată în HTML; c(): numărătoare animată; t(): text simplu pentru note
const n = (Q, d = 0, u = '') => Q.v == null ? miss(Q) : `<span class="v" title="${esc(Q.s)}">${ro(Q.v, d)}${u ? '\u00a0' + u : ''}</span>`;
const c = (Q, d = 0) => Q.v == null ? miss(Q) : `<span class="cnt" data-to="${Q.v}" data-d="${d}" title="${esc(Q.s)}">${ro(Q.v, d)}</span>`;
const t = (Q, d = 0, u = '') => Q.v == null ? `— (lipsește: ${fisier(Q.s)})` : (typeof Q.v === 'string' ? Q.v : ro(Q.v, d)) + (u ? '\u00a0' + u : '');
const s_ = Q => Q.v == null ? miss(Q) : esc(Q.v);   // text
const src = (...Qs) => `<div class="src">${esc([...new Set(Qs.flatMap(Q => fisier(Q.s).split(', ')))].join(' · '))}</div>`;
const stat = (Q, d, unit, label, cls = '') => `<div class="stat ${cls}"><div class="n">${c(Q, d)}${unit ? `<small>${unit}</small>` : ''}</div><div class="l">${label}</div></div>`;

// ---------------------------------------------------------------- mărimile folosite
const M = {
  // vehiculul mediu (P1–P3)
  masa: q(E2, 'medie.date.M'), Pdoc: q(E2, 'medie.date.P_doc', 1e-3), vmax: q(E2, 'medie.date.vmax', 3.6), tadoc: q(E2, 'medie.p2.ta_doc'),
  Wdoc: q(E2, 'medie.p3.W_bat_doc_kWh'), aut: q(E2, 'medie.date.autonomie', 1e-3), Cx: q(E2, 'medie.date.Cx'), S: q(E2, 'medie.date.S'),
  rho: q(E2, 'constante.rho'), muf: q(E2, 'constante.mu_f'), mua: q(E2, 'constante.mu_a'), g: q(E2, 'constante.g'), etaP3: q(E2, 'constante.eta'),
  rez: q(E2, 'constante.rezerva', 100), r: q(E2, 'constante.r'),
  Fra50: q(E2, 'medie.p3.Fra_V1'), Fra100: q(E2, 'medie.p2.Fra_Va'), Fravmax: q(E2, 'medie.p2.Fra_vmax'), Ff: q(E2, 'medie.p2.Ff'),
  Fa: q(E2, 'medie.p2.Fa'), a: q(E2, 'medie.p2.a'), ta: q(E2, 'medie.p2.ta'), muNec: q(E2, 'medie.p2.mu_necesar'), muGT: q(E2, 'gt63.p2.mu_necesar'),
  Ftvmax: q(E2, 'medie.p2.Ft_vmax'), Pmax: q(E2, 'medie.p2.P_max', 1e-3), Pnom: q(E2, 'medie.p2.P_nom', 1e-3), Pfara: q(E2, 'medie.p2.Pax_fara_aderenta', 1e-3),
  Va: q(E2, 'medie.p2.Va'), Wmec: q(E2, 'medie.p3.Wmec', 1 / 3.6e6), Wsto: q(E2, 'medie.p3.Wstocata_kWh'), Wbat: q(E2, 'medie.p3.Wbat_kWh'),
  P50: q(E2, 'medie.p3.P1p', 1e-3), Wbatdoc: q(E2, 'medie.p3.W_bat_doc_kWh'),
  // baterie
  Ns: q(E2, 'medie.baterie.Ns'), Np: q(E2, 'medie.baterie.Np'), Ncel: q(E2, 'medie.baterie.N'), Nmin: q(E2, 'medie.baterie.N_min'),
  NpE: q(E2, 'medie.baterie.Np_energie'), NpI: q(E2, 'medie.baterie.Np_curent'), Wreal: q(E2, 'medie.baterie.W_real_kWh'),
  Unom: q(E2, 'medie.baterie.U_nom'), Umaxb: q(E2, 'medie.baterie.U_max'), Uminb: q(E2, 'medie.baterie.U_min'), Ah: q(E2, 'medie.baterie.Cap_Ah'),
  Icel: q(E2, 'medie.baterie.I_celula'), mcel: q(E2, 'medie.baterie.m_celule'), mpac: q(E2, 'medie.baterie.m_pachet'), Uadm: q(E2, 'constante.U_bat_max_admis'),
  celNume: q(CEL, 'nume'), celU: q(CEL, 'U_nom'), celUmax: q(CEL, 'U_max'), celAh: q(CEL, 'Cap_Ah'), celI: q(CEL, 'I_max_cont'), celR: q(CEL, 'R_dc_mOhm'), celm: q(CEL, 'm_kg', 1000),
  celWh: q(DJ, 'baterie.W_cel_Wh'), PJ: q(DJ, 'baterie.P_J', 1e-3), Ibat: q(DJ, 'baterie.I_bat'), Rpac: q(DJ, 'baterie.R_pachet', 1e3), RcelF: q(DJ, 'baterie.R_cel_mOhm'),
  // comparația cu un pachet de ~400 V din aceleași celule (media/formule, clipul Baterie)
  Ns400: q(DJ, 'baterie.v400.Ns'), Np400: q(DJ, 'baterie.v400.Np'), U400: q(DJ, 'baterie.v400.U_nom'), R400: q(DJ, 'baterie.v400.R_pachet', 1e3),
  I400: q(DJ, 'baterie.v400.I_bat'), PJ400: q(DJ, 'baterie.v400.P_J', 1e-3), Icel400: q(DJ, 'baterie.v400.I_cel'), kCu400: q(DJ, 'baterie.v400.raport_cupru'), kI400: q(DJ, 'baterie.v400.raport_I'),
  // motor și temă
  motNume: q(MOT, 'nume'), N: q(E3, 'tema.N'), disp: q(MOT, 'dispunere'), Pn: q(MOT, 'P_n_kW'), Pm: q(MOT, 'P_max_kW'), Mn: q(MOT, 'M_n_Nm'), Mm: q(MOT, 'M_max_Nm'),
  nmax: q(MOT, 'n_max_rpm'), mmot: q(MOT, 'masa_kg'), nn: q(E3, 'tema.ME_n_n'), In: q(E3, 'tema.ME_I_n'), Imax: q(E3, 'tema.ME_I_max'), ImaxRms: q(E3, 'tema.ME_I_max_rms'),
  Udc: q(E3, 'tema.ME_U_dc'), krd: q(E3, 'tema.k_rd'), etard: q(E3, 'tema.eta_rd'), Prn: q(E3, 'tema.P_rn', 1e-3), nrn: q(E3, 'tema.n_rn'), Mrn: q(E3, 'tema.M_rn'),
  Prmax: q(E3, 'tema.P_rmax', 1e-3), Mrmax: q(E3, 'tema.M_rmax'), nmvmax: q(E3, 'tema.n_m_vmax'), Mrdisp: q(E3, 'tema.M_roti_disp'), Plim: q(E3, 'tema.P_lim_motor', 1e-3),
  afr: q(E3, 'tema.a_fr'), Trec: q(E3, 'tema.T_rec_max'), cotaRec: q(E3, 'tema.cota_rec', 100), Wnec: q(E3, 'tema.W_bat_nec', 1 / 3.6e6), Winst: q(E3, 'tema.W_bat_inst', 1 / 3.6e6),
  idv: q(E3, 'tema.id_n_nec'), iqv: q(E3, 'tema.iq_n_nec'), Iv: q(E3, 'tema.Im_n_nec'), Tad: q(E3, 'tema.Mm_max_nec'),
  pp: q(E3, 'pmsm.pp'), psi: q(E3, 'pmsm.psi'), Ld: q(E3, 'pmsm.Ld', 1e6), Rs: q(E3, 'pmsm.Rs', 1e3), Kt: q(E3, 'pmsm.Kt'), Vm: q(E3, 'pmsm.V_m'), kV: q(E3, 'pmsm.kV'),
  etaMax: q(E3, 'harta.eta_max', 100), nEta: q(E3, 'harta.n_eta_max'), TEta: q(E3, 'harta.T_eta_max'), cota95: q(E3, 'harta.cota_95', 100),
  nbT: q(E3, 'harta.n_baza_Tmax'), nb0: q(E3, 'harta.n_baza_T0'), idminH: q(E3, 'harta.id_min'),
  etaN: q(E3, 'puncte.0.eta', 100), eta50: q(E3, 'puncte.5.eta', 100), T50: q(E3, 'puncte.5.T'), etaV: q(E3, 'puncte.3.eta', 100),
  tau: q(E3, 'sim.A.tau_63', 1e3), tauT: q(E3, 'sim.A.tau_teoretic', 1e3), iqA: q(E3, 'sim.A.iq_final'), TA: q(E3, 'sim.A.T_em_final'),
  tB: q(E3, 'sim.B.t_100'), t200B: q(E3, 'sim.B.t_200'), idB: q(E3, 'sim.B.id_min'), vslB: q(E3, 'sim.B.v_slabire', 3.6),
  rez3s: q(E3, 'palier.0.rezerva', 100), rez1s: q(E3, 'palier.2.rezerva', 100), Pbat3: q(E3, 'palier.0.P_bat', 1e-3), Pbat1: q(E3, 'palier.2.P_bat', 1e-3),
  // reductor și cifrele clipurilor (date.json)
  Zs: q(DJ, 'reductor.Zs'), Zr: q(DJ, 'reductor.Zr'), Troata: q(DJ, 'reductor.T_roata'), Mnec: q(DJ, 'reductor.M_roti_nec'),
  Paer: q(DJ, 'aer.P_aer_vmax', 1e-3), Evmax: q(DJ, 'tensiune.E_vmax'), vsl: q(DJ, 'tensiune.v_slabire_kmh'),
  slVd: q(DJ, 'slabire.v_d'), slVq: q(DJ, 'slabire.v_q'), slU: q(DJ, 'slabire.U'), slVm: q(DJ, 'slabire.V_m'),
  slPCu: q(DJ, 'slabire.P_Cu', 1e-3), slPFe: q(DJ, 'slabire.P_Fe', 1e-3), slPCu0: q(DJ, 'slabire.P_Cu_fara', 1e-3), slPFe0: q(DJ, 'slabire.P_Fe_fara', 1e-3),
  nPCu: q(DJ, 'pierderi.nominal.P_Cu', 1e-3), nPFe: q(DJ, 'pierderi.nominal.P_Fe', 1e-3), nPfv: q(DJ, 'pierderi.nominal.P_fv', 1e-3), nP2: q(DJ, 'pierderi.nominal.P2', 1e-3),
  p50P2: q(DJ, 'pierderi.p50.P2', 1e-3), p50Fe: q(DJ, 'pierderi.p50.P_Fe', 1e-3), p50fv: q(DJ, 'pierderi.p50.P_fv', 1e-3),
  // convertoare
  nf: q(E4, 'dcdc.N_faze'), fs: q(E4, 'dcdc.f_s', 1e-3), Ldc: q(E4, 'dcdc.L', 1e6), Cdc: q(E4, 'dcdc.C', 1e3), Ibmax: q(E4, 'dcdc.I_bat_max'), etadc: q(E4, 'dcdc.eta_calc', 100),
  Pdc: q(E4, 'dcdc.P_dc_max', 1e-3), modul: q(E4, 'dcdc.modul'), fpwm: q(E4, 'invertor.f_pwm', 1e-3), etainv: q(E4, 'invertor.eta.0', 100), ID: q(E4, 'invertor.I_D'),
  Itr: q(E4, 'invertor.I_varf_tranz_Mmax'), rezI: q(E4, 'invertor.rezerva'), PAC: q(E4, 'incarcator.P_AC', 1e-3), ICC: q(E4, 'incarcator.I_CC'), UCV: q(E4, 'incarcator.U_CV'),
  tinc: q(E4, 'incarcator.t_total', 1 / 3600), SOC0: q(E4, 'incarcator.SOC0', 100),
  // Simulink
  iq: q(SP, 'iq_A'), iqr: q(SP, 'iq_ref_A'), id: q(SP, 'id_A'), Tmas: q(SP, 'T_masurat_Nm'), Tel: q(SP, 'T_electric_Nm'), UdcP0: q(SP, 'Udc_min_V'), UdcP1: q(SP, 'Udc_max_V'),
  fpI: q(SP, 'f_PWM_invertor_Hz', 1e-3), fpD: q(SP, 'f_PWM_dcdc_Hz', 1e-3), durP: q(SP, 'durata_s'),
  cU0: q(SC, 'Udc_range_V.0'), cU1: q(SC, 'Udc_range_V.1'), cI0: q(SC, 'Icel_range_A.0'), cI1: q(SC, 'Icel_range_A.1'), cv: q(SC, 'vmax_kmh'), cEb: q(SC, 'charge_during_braking_Wh'), cEd: q(SC, 'E_discharge_Wh'),
  sv: q(SS, 'v_max_kmh'), sid: q(SS, 'id_min_A'), si: q(SS, 'i_max_A'), sImax: q(SS, 'Imax_A'), sU0: q(SS, 'Udc_min_V'), sU1: q(SS, 'Udc_max_V'),
  t100: q(VP, 't_0_100_s.0'), t200: q(VP, 't_0_200_s.0'), vmaxS: q(VP, 'v_max_kmh.0'), amax: q(VP, 'a_max_ms2.0'), panta: q(VP, 'panta_maxima_pct'),
  ftp: q(VC, 'FTP75.consum_Wh_km'), ftpRec: q(VC, 'FTP75.recuperare_pct'), ftpAut: q(VC, 'FTP75.autonomie_estimata_km'), ftpErr: q(VC, 'FTP75.eroare_max_kmh'), ftpD: q(VC, 'FTP75.distanta_km'),
  aD: q(VA, 'distanta_km'), aE: q(VA, 'energie_kWh'), aC: q(VA, 'consum_Wh_km'), aRE: q(VA, 'rezerva_energie_pct'), aRS: q(VA, 'rezerva_pct'),
  uE: q(VA, 'un_motor.energie_kWh'), uC: q(VA, 'un_motor.consum_Wh_km'), uRE: q(VA, 'un_motor.rezerva_energie_pct'), uRS: q(VA, 'un_motor.rezerva_pct'),
  incI: q(INC, 'I_CC_A'), incU: q(INC, 'U_CV_ref_V'),
  // mașina 3D (limita modelului disponibil)
  scara: rx('media/blender/README.md', /scalat uniform cu \*\*([\d,]+)\*\*/, 'scara pachetului în scena cu mașina'),
  ampX290: rx('media/blender/README.md', /ampatament real ([\d\s]+) mm/, 'ampatamentul X290'),
  ampEV: rx('design/grup-propulsie/model.mjs', /wheelbase:\s*(\d+)/, 'ampatamentul GT 4-door electric'),
  Paux: rx('simulink/parametri_vehicul.m', /pv\.Paux\s*=\s*([\d.]+)/, 'consumul auxiliar'),
  bandaU: rx('simulink/README.md', /banda de ±(\d+) %/, 'banda de tensiune a testului de slăbire'),
  // curenții bateriei, fiecare cu punctul lui de funcționare
  PelMax: q(E2, 'medie.baterie.P_el_max', 1e-3), IbatE2: q(E2, 'medie.baterie.I_bat_max'), IbatNom: q(E2, 'medie.baterie.I_bat_nom'),
  PbatMax: q(E4, 'dcdc.P_bat_max', 1e-3), UbatMin4: q(E4, 'dcdc.U_bat_min'),
  // tensiunea maximă admisă de motor (fișa YM720)
  UdcMot: q(MOT, 'U_dc_max_V'),
  // ciclul P3 în modelul de vehicul: distanța și SOC-ul din același fișier
  socA: q(VA, 'soc_final', 100), socU: q(VA, 'un_motor.soc_final', 100),
  // rezerva de energie din clipul Autonomie: energiile (OCV) în kWh
  fE3: q(DJ, 'autonomie.trei.E_rest_kWh'), fE1: q(DJ, 'autonomie.unul.E_rest_kWh'), fEtot: q(DJ, 'autonomie.E_tot_ocv_kWh'),
};
M.nMod = op(x => x / 10, M.Ns);
M.Psys = op((a, b) => a * b, M.N, M.Pm);
M.ImaxSiC = op((a, b) => a * b, M.ID, M.rezI);
// 0–100 cu aderență mai mare (µ al GT 63): peste µ ≈ 1,03 limita devine cuplul motoarelor, nu aderența
M.tmu = q(DJ, 'aderenta.t_100_gt63_motoare'); M.muLim = q(DJ, 'aderenta.mu_limita_motoare'); M.Fmot = q(DJ, 'aderenta.F_motoare_roti', 1e-3);
M.tmuAd = op((v, mu, g) => v / (mu * g), M.Va, M.muGT, M.g);   // doar limita de aderență (fără limita motoarelor)
// frânarea recuperativă pe punți: față limitată de cuplul motorului, spate de aderență
M.FfFr = q(DJ, 'autonomie.F_fata_fr', 1e-3); M.FfAd = q(DJ, 'autonomie.F_fata_aderenta', 1e-3); M.FsFr = q(DJ, 'autonomie.F_spate_fr', 1e-3);
M.TgF = q(DJ, 'autonomie.T_gen_fata'); M.TgS = q(DJ, 'autonomie.T_gen_spate');
// turația de bază la cuplul maxim (U_dc = 800 V) și colțul anvelopei
M.nbM = q(DJ, 'tensiune.n_baza_Mmax'); M.nbC = q(DJ, 'tensiune.n_baza_colt'); M.TC = q(DJ, 'tensiune.T_colt');
M.Ncel1 = op(x => x, M.Ns);
// viteza vehiculului la turația de bază: v = n/k_rd · 2π/60 · r · 3,6
M.vb0 = op((nb, k, r) => nb / k * 2 * Math.PI / 60 * r * 3.6, M.nb0, M.krd, M.r);
M.vbT = op((nb, k, r) => nb / k * 2 * Math.PI / 60 * r * 3.6, M.nbM, M.krd, M.r);
M.sUpct = op((u, um) => (u / um - 1) * 100, M.sU1, M.UdcMot);       // vârful U_dc față de maximul motorului
M.pUpct = op((u, um) => (u / um - 1) * 100, M.UdcP1, M.UdcMot);     // pornire
M.cUpct = op((u, um) => (u / um - 1) * 100, M.cU1, M.UdcMot);       // ciclu
// consemnul care ar ține vârful de slăbire sub U_dc,max: U_ref · U_dc,max / vârf
M.Uref = op((u, um, v) => u * um / v, M.Udc, M.UdcMot, M.sU1);
// toleranța testului CI pentru 0–100 (simulink/README.md)
M.tolAcc = rx('simulink/README.md', /0–100 − [\d,]+ s \(P2\)\\\| < ([\d,]+) s/, 'toleranța testului 0–100');
M.Wutil = q(VC, 'FTP75.energie_utila_kWh');
M.fUtil = op((a, b) => a / b * 100, M.Wutil, M.Wreal);
M.PrmaxM = q(E3, 'tema.P_nec_max', 1e-3);   // puterea la axele motoarelor
M.etaDCi = q(CONV, 'dcdc.eta_dcdc_ipoteza');
M.t100pct = op((a, b) => (a / b - 1) * 100, M.t100, M.ta);          // 0–100 simulat față de P2
M.WcelA = op((a, b) => a - b, M.fEtot, M.fE3);                      // energia scoasă din celule (OCV), 3 motoare
M.WcelU = op((a, b) => a - b, M.fEtot, M.fE1);
M.pierdA = op((a, b) => a - b, M.WcelA, M.aE);                       // pierderile interne ale pachetului pe ciclu
M.consRed = op((a, u) => (1 - u / a) * 100, M.aC, M.uC);            // reducerea consumului prin decuplare

// ---------------------------------------------------------------- media
const IMG = {
  c1: 'media/blender/previews/cheie_1_vopsea.png', c2: 'media/blender/previews/cheie_2_xray.png', c3: 'media/blender/previews/cheie_3_schelet.png',
  c4: 'media/blender/previews/cheie_4_explodat.png', xr: 'media/blender/previews/masina_xray_it4.png', prof: 'media/blender/previews/masina_profil_grafit_it4.png',
  erou: 'media/blender/previews/masina_erou_34_grafit_it4.png', mexp: 'media/blender/previews/motor_explodat_it3.png', msec: 'media/blender/previews/motor_sectiune_it3.png',
  pexp: 'media/blender/previews/pachet_explodat_it3.png', cel: 'media/blender/previews/celula_macro_it3.png', plat: 'media/blender/previews/platforma_it3.png',
  us: 'media/blender/previews/unitate_spate_it3.png',
  vmot: 'media/blender/previews/video_motor_explodat.png', vpach: 'media/blender/previews/video_pachet_explodat.png',
};
// imaginile în care se vede caroseria X290 (sau roțile și suspensia ei): primesc creditul modelului 3D;
// cele în care grupul de propulsie este în scena cu mașina primesc și nota despre scara 0,79
const CU_MASINA = new Set([IMG.c1, IMG.c2, IMG.c3, IMG.c4, IMG.xr, IMG.prof, IMG.erou]);
const CU_PACHET_SCALAT = new Set([IMG.c2, IMG.c3, IMG.c4, IMG.xr]);
const VID = {
  turn: 'media/blender/video/masina_turnanta.mp4', xray: 'media/blender/video/xray_reveal.mp4', schel: 'media/blender/video/scheletul.mp4',
  motor: 'media/blender/video/motor_explodat.mp4', pachet: 'media/blender/video/pachet_explodat.mp4', celula: 'media/blender/video/celula.mp4',
};
for (const f of Object.values(IMG)) if (!exista(f)) AVERT.push('lipsește imaginea ' + f);
for (const f of Object.values(VID)) if (!exista(f)) AVERT.push(`video încă nerandat (se folosește imaginea-afiș): ${f}`);

// Clipurile Blender se randează din nou la 1920×1080 și se înlocuiesc pe loc; până atunci sunt la 960×540. Rezoluția se
// citește la fiecare construire (ffprobe): un clip cu înălțimea ≥ 1000 px se redă pe tot ecranul, unul mai mic stă într-un
// cadru la rezoluția lui. O nouă construire după randare trece automat diapozitivele pe tot ecranul.
const FORTEAZA_HD = process.argv.includes('--blender-hd');
function rezVideo(rel) {
  try {
    const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', rd(rel)], { encoding: 'utf8' }).trim().split(',').map(Number);
    return w > 0 && h > 0 ? { w, h } : null;
  } catch (e) { return null; }
}
const REZ = Object.fromEntries(Object.entries(VID).map(([k, f]) => [k, exista(f) ? rezVideo(f) : null]));
const HD = k => (FORTEAZA_HD ? exista(VID[k]) : ((REZ[k] || {}).h || 0) >= 1000);
// Afișul unui clip Blender redat pe tot ecranul: primul lui cadru, la rezoluția clipului (posters/blender_<nume>.jpg),
// ca trecerea de la imagine la clip să nu sară. Fără ffmpeg rămâne imaginea statică dată.
function afisBlender(k, rezerva) {
  const vid = rd(VID[k]), rel = `posters/blender_${path.basename(VID[k], '.mp4')}.jpg`, out = path.join(AICI, rel);
  try {
    if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(vid).mtimeMs) {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', vid, '-frames:v', '1', '-q:v', '3', out]);
    }
    return { src: rel, rel: null };
  } catch (e) { return { src: U(rezerva), rel: rezerva }; }
}
// Imaginile statice pe tot ecranul: previzualizările Blender sunt la 960×540 / 1280×720. Când clipul cu același cadru
// este randat la ≥ 1000 px înălțime, fundalul folosește un cadru extras din clip (posters/blender_<clip>_<t>.jpg);
// altfel rămâne previzualizarea și construirea avertizează.
const STILL_HD = {
  [IMG.c1]: ['turn', 0], [IMG.erou]: ['turn', 2], [IMG.prof]: ['turn', 'sf'],
  [IMG.c2]: ['xray', 'sf'], [IMG.xr]: ['xray', 2], [IMG.c3]: ['schel', 'sf'],
  [IMG.mexp]: ['motor', 'sf'], [IMG.cel]: ['celula', 'sf'], [IMG.pexp]: ['pachet', 'sf'],
};
function inaltimePng(rel) {
  try { const b = fs.readFileSync(rd(rel)).subarray(0, 24); return b.readUInt32BE(20); } catch (e) { return 0; }
}
const avertHD = new Set();
function fundalHD(img) {
  const m = STILL_HD[img];
  if (m && HD(m[0])) {
    const [k, t] = m, vid = rd(VID[k]), rel = `posters/blender_${path.basename(VID[k], '.mp4')}_${t}.jpg`, out = path.join(AICI, rel);
    try {
      if (!fs.existsSync(out) || fs.statSync(out).mtimeMs < fs.statSync(vid).mtimeMs) {
        fs.mkdirSync(path.dirname(out), { recursive: true });
        const poz = t === 'sf' ? ['-sseof', '-0.1'] : ['-ss', String(t)];
        execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...poz, '-i', vid, '-frames:v', '1', '-q:v', '2', out]);
      }
      return rel;
    } catch (e) { /* rămâne previzualizarea */ }
  }
  const h = inaltimePng(img);
  if (h < 1000 && !avertHD.has(img)) { avertHD.add(img); AVERT.push(`imagine pe tot ecranul sub 1000 px (${h} px): ${img}` + (m ? ` — se înlocuiește automat când ${VID[m[0]]} este la 1080p` : '')); }
  return null;
}
// fundal: imagine cu Ken Burns + video (dacă există sau apare mai târziu) peste ea
// cycle: clipul scurt rulează o dată, apoi se topește în imaginea fixă și reîncepe după o pauză, în loc să se reia
// brusc la fiecare 3–4 s
// img poate fi o cale din depozit sau { src } (o imagine din prezentare/web, de ex. un afiș extras din clip)
function bg({ img, video, cycle = false, kb = {}, shade = [], sweep = false, credit = true }) {
  const st = Object.entries(kb).map(([k, v]) => `--${k}:${v}`).join(';');
  const hd = typeof img === 'string' ? fundalHD(img) : null;
  const isrc = typeof img === 'object' ? img.src : hd || U(img);
  return `<div class="bg"><img class="kb" src="${isrc}" alt="" style="${st}">`
    + (video ? `<video data-src="${U(video)}" muted playsinline preload="none"${cycle ? ' data-cycle="1"' : ''}></video>` : '')
    + (sweep ? '<div class="sweep"></div>' : '') + shade.map(s => `<div class="shade ${s}"></div>`).join('') + '</div>'
    + (credit && CU_MASINA.has(img) ? credLine(CU_PACHET_SCALAT.has(img)) : '');
}
// creditul modelului 3D (și nota despre scară) pe fiecare diapozitiv în care apare caroseria
function credLine(pack) {
  return `<div class="cred">${CREDIT_SCURT}${pack ? `<br><span class="sc">${scaraScurt}</span>` : ''}</div>`;
}
// miniatura pentru prezentarea generală: prima captură luminoasă a figurii (design/<fig>/shots)
function shot(fig) {
  try { const l = fs.readdirSync(rd('design', fig, 'shots')).sort(); const f = l.find(x => x.includes('light')) || l[0]; return f ? U(`design/${fig}/shots/${f}`) : null; }
  catch (e) { return null; }
}
const figVar = fig => exista(`design/${fig}/${fig}-light.html`) ? `design/${fig}/${fig}-light.html` : `design/${fig}/${fig}.html`;
function liveFig(id, fig, box, titlu) {
  // varianta luminoasă: liniile figurii se văd și pe proiector (varianta întunecată are contrast prea mic)
  let f = `design/${fig}/${fig}-light.html`;
  if (!exista(f)) f = `design/${fig}/${fig}.html`;
  if (!exista(f)) AVERT.push('lipsește figura ' + f);
  return `<div class="live r" style="left:${box[0]}px;top:${box[1]}px;width:${box[2]}px;height:${box[3]}px;--d:.2s">`
    + `<iframe id="${id}" data-src="${U(f)}" title="${esc(titlu)}" allow="fullscreen"></iframe>`
    + `<div class="wait">Se încarcă figura interactivă…<br><span class="xs">Dacă rămâne goală din file://, porniți un server local: python3 -m http.server (vezi README)</span></div></div>`;
}
const figImg = (rel, style, cap = '', cls = '') => {
  if (!exista(rel)) { LIPSA.push(rel); return `<div class="fig r ${cls}" style="${style}"><div class="lipsa" style="padding:30px">— lipsește ${esc(rel)}</div></div>`; }
  return `<figure class="fig r ${cls}" style="margin:0;${style}"><img src="${U(rel)}" alt="${esc(cap || rel)}">${cap ? `<figcaption>${cap}</figcaption>` : ''}</figure>`;
};

// clipul Blender într-un cadru (sub 1000 px înălțime nu se întinde pe tot ecranul; pentru celulă, cadrul este ales)
function vpanel(img, video, box, { cycle = false, d = '.35s', cap = '' } = {}) {
  return `<div class="vpanel r" style="left:${box[0]}px;top:${box[1]}px;width:${box[2]}px;height:${box[3]}px;--d:${d}"><img src="${U(img)}" alt="">`
    + `<video data-src="${U(video)}" muted playsinline preload="none"${cycle ? ' data-cycle="1"' : ''}></video>${cap ? `<span class="vcap">${cap}</span>` : ''}</div>`;
}

// starea unui test Simulink (GitHub Actions); numele pașilor în română pe diapozitiv, identificatorii rămân în note
const PAS_RO = { build: 'construire', construire: 'construire', incarcator: 'încărcător', slabire: 'slăbirea câmpului', performanta: 'performanță',
  pornire: 'pornire', ciclu: 'ciclu de conducere', cicluri: 'cicluri de omologare', autonomie: 'autonomie', tractiune: 'tracțiune' };
function ci(flux, pas) {
  const S = STARE && STARE[flux];
  const r = S && S.pasi ? S.pasi[pas] : null;
  const st = r === 'success' ? 'TRECUT' : r === 'failure' ? 'EȘUAT' : 'nerulat';
  const sha = S && S.commit ? S.commit.slice(0, 7) : '—';
  const ver = S && S.actual === false ? ' · în verificare la versiunea curentă' : '';
  const nume = PAS_RO[pas] || pas;
  return { st, html: `<span class="chip ${st === 'TRECUT' ? 'pass' : st === 'EȘUAT' ? 'fail' : 'warn'}">${st}</span> <span class="xs">testul automat „${nume}”${ver}</span>`,
    txt: `${st} în GitHub Actions (pasul „${pas}”, commit ${sha}${ver})` };
}

// ---------------------------------------------------------------- diapozitivele
// verificarea tensiunii bus-ului față de maximul motorului (fișa YM720), aceeași pe toate testele Simscape
const verU = (Q, pct) => Q.v == null || M.UdcMot.v == null ? '' : Q.v > M.UdcMot.v
  ? `<span class="chip fail">${t(Q, 0, 'V')} &gt; ${t(M.UdcMot, 0, 'V')}</span> <span class="xs">vârful depășește U<sub>dc,max</sub> al motorului cu ${t(pct, 1)}\u00a0%</span>`
  : `<span class="chip pass">${t(Q, 0, 'V')} ≤ ${t(M.UdcMot, 0, 'V')}</span> <span class="xs">în domeniul motorului (U<sub>dc,max</sub>)</span>`;
const verUt = (Q, pct) => Q.v == null || M.UdcMot.v == null ? '' : Q.v > M.UdcMot.v
  ? `vârful de ${t(Q, 0, 'V')} depășește cu ${t(pct, 1)} % tensiunea maximă a motorului (${t(M.UdcMot, 0, 'V')}); consemnul bus-ului, ${t(M.Udc, 0, 'V')}, este chiar această limită, deci orice supracreștere iese din domeniul motorului`
  : `vârful de ${t(Q, 0, 'V')} rămâne sub tensiunea maximă a motorului (${t(M.UdcMot, 0, 'V')})`;
const SECT = [
  [1, 'Date de identificare'], [2, 'Tema de proiectare'], [3, 'Documentarea tehnică preparatorie'], [4, 'Alegerea principalelor componente'],
  [5, 'Schema bloc a acționării'], [6, 'Simulare'], [7, 'Prezentarea rezultatelor obținute'], [8, 'Optimizări posibile și concluzii'],
];
const SL = [];
const add = (sec, titlu, o) => SL.push(Object.assign({ sec, titlu, tr: 'fade', cls: '', thumb: null }, o));
const CREDIT = 'Mercedes-AMG GT 4-Door Coupé (X290) — model 3D de ZapupaNekra, Sketchfab, CC BY · grupul de propulsie electric este modelat în acest proiect';
const CREDIT_SCURT = 'Caroseria: Mercedes-AMG GT 4-Door Coupé (X290) — model 3D de ZapupaNekra, Sketchfab, CC BY · grupul de propulsie: modelat în acest proiect';
const scaraScurt = `Grupul de propulsie din scenă este scalat ${n(M.scara, 2)}: caroseria disponibilă este X290 cu motor termic (ampatament ${n(M.ampX290, 0, 'mm')}), nu GT 4-door electric (${n(M.ampEV, 0, 'mm')}).`;

function divider(nr, titlu, lead, media, note, extra = '') {
  add(nr, titlu, {
    tr: 'shutter', trb: 'shutter', cls: 'div lb', thumb: U(media.img),
    html: bg(Object.assign({ shade: ['b', 'vig'] }, media))
      + `<div class="num">${String(nr).padStart(2, '0')}</div>`
      + `<div class="who r" style="--d:.9s"><span class="kick">Secțiunea ${nr} din 8</span><br>Prezintă: <span class="ph">[Nume Prenume]</span></div>`
      + `<div class="t"><div class="kick r" style="--d:.55s">P12 · ${String(nr).padStart(2, '0')}</div><h1 class="r" style="--d:.65s">${titlu}</h1><p class="lead r" style="--d:.8s">${lead}</p></div>`
      + extra,
    note,
  });
}
function formula(o) {
  const vid = `media/formule/out/${o.id}.mp4`;
  if (!exista(vid)) AVERT.push('lipsește clipul ' + vid);
  add(o.sec, o.titlu, {
    tr: 'wipe', trb: 'wipe', thumb: `posters/${o.id}.jpg`,
    html: `<div class="fx"><div class="clip r fx-l" style="--d:.15s"><div class="frame"><img src="posters/${o.id}.jpg" alt="">`
      + `<video data-src="${U(vid)}" muted playsinline preload="none"></video><span class="replay">↻ clic pentru reluare</span></div>`
      + `<i class="tick a"></i><i class="tick b"></i><i class="tick c"></i><i class="tick d"></i>`
      + `<div class="cap" title="${esc(vid)}"><span class="kick">Clip animat · ${o.kick}</span></div></div>`
      + `<div class="side"><div class="r" style="--d:.35s"><div class="kick am">Premisa fizică</div><h2>${o.titlu}</h2></div>`
      + `<p class="prem r" style="--d:.5s">${o.prem}</p>`
      + `<div class="math r" style="--d:.65s">${o.math.replace(/ ?&nbsp;⇒&nbsp; ?/g, '<br>⇒ ').replace(/ &nbsp; /g, '<br>')}</div>`
      + `<div class="subst r" style="--d:.8s">${o.subst.join('')}</div>`
      + `<div class="res r" style="--d:.95s">${o.res.join('')}</div>`
      + `<p class="cons r" style="--d:1.1s">${o.cons}</p>`
      + `<div class="r" style="--d:1.2s">${src(...o.surse)}</div></div></div>`,
    note: o.note,
  });
}
const mi = s => `<i>${s}</i>`;   // simbol matematic italic
const lim = (lo, hi) => `<span class="lims"><sup>${hi}</sup><sub>${lo}</sub></span>`;   // limitele unei integrale

// ================================================================ 1. DATE DE IDENTIFICARE
add(1, 'Deschidere', {
  tr: 'iris', cls: 'lb', thumb: U(IMG.c1),
  html: bg({ img: IMG.c1, video: VID.turn, cycle: true, sweep: true, kb: { s0: 1.0, s1: 1.14, kx: '-3%', ky: '-1.5%', kbt: '26s', ox: '62%', oy: '58%' }, shade: ['l', 'vig'] })
    + `<div style="position:absolute;left:120px;top:300px;width:1100px;z-index:6">`
    + `<div class="kick r" style="--d:1.2s;white-space:nowrap">UNSTPB · Concepția asistată de calculator a acționărilor electrice</div>`
    + `<h1 class="r" style="--d:1.6s;margin-top:26px">Acționarea electrică a unui AMG GT 63 <span style="white-space:nowrap">4-door</span></h1>`
    + `<p class="lead r" style="--d:2.2s;margin-top:28px">${n(M.N)} × ${s_(M.motNume)} · ${n(M.Udc, 0, 'V')} · ${s_(M.celNume)} ${n(M.Ns)}s${n(M.Np)}p</p></div>`,
  note: `Deschidere. Prezentăm sistemul de propulsie electrică al unui automobil de performanță din clasa Mercedes-AMG GT 63 4-door: ${t(M.N)} motoare sincrone cu magneți permanenți ${t(M.motNume)} (${t(M.disp)}), fiecare cu reductor planetar 1:${t(M.krd)} și invertor SiC propriu, un DC-DC cu ${t(M.nf)} faze care ține circuitul intermediar la ${t(M.Udc, 0, 'V')} și o baterie din ${t(M.Ncel)} celule ${t(M.celNume)}. Imaginile sunt randări Blender: caroseria este modelul 3D X290 al lui ZapupaNekra (Sketchfab, CC BY), iar grupul de propulsie electric este construit în acest proiect. Numele Mercedes-AMG este folosit doar descriptiv.`,
});
add(1, 'Date de identificare', {
  tr: 'iris', thumb: U(IMG.prof),
  html: bg({ img: IMG.prof, kb: { s0: 1.05, s1: 1.12, kx: '-2%', ky: '0%', ox: '80%' }, shade: ['l', 'dim'] })
    + `<div class="pad"><div class="kick r">Universitatea Națională de Știință și Tehnologie POLITEHNICA București</div>`
    + `<h2 class="r" style="--d:.35s">Sistem de propulsie electrică cu ${n(M.N)} PMSM</h2>`
    + `<p class="lead r" style="--d:.45s;margin-top:10px">Proiect la disciplina Concepția Asistată de Calculator a Acționărilor Electrice (CCA)</p>`
    + `<div class="grid2 r" style="--d:.6s;margin-top:54px;max-width:1500px">`
    + `<div class="card"><div class="xs">Facultatea</div><h3 class="ph">[Facultatea …]</h3><div class="xs" style="margin-top:18px">Subgrupa nr.</div><h3 class="ph">[nr.]</h3><div class="xs" style="margin-top:18px">Anul școlar</div><h3 class="ph">[2026–2027]</h3></div>`
    + `<div class="card"><div class="xs">Studenți participanți (nume, prenume, grupa, facultatea)</div>`
    + [1, 2, 3, 4].map(() => `<h3 class="ph" style="font-weight:600;font-size:28px;margin-top:10px">[Nume Prenume, grupa, facultatea]</h3>`).join('')
    + `<div class="xs" style="margin-top:22px">Cadru didactic coordonator</div><h3 class="ph" style="font-weight:600;font-size:28px">[titlu, Nume Prenume]</h3></div></div></div>`,
  note: 'Datele de identificare cerute de P12: universitatea, facultatea, titlul proiectului, subgrupa, studenții (nume, prenume, grupa, facultatea), cadrul didactic coordonator și anul școlar. Câmpurile portocalii între paranteze drepte se completează înainte de susținere (în build.mjs, secțiunea 1). Proiectul dimensionează și simulează acționarea electrică cu motoare sincrone cu magneți permanenți; mașina electrică este modelată numai ca PMSM (modelul d-q, slăbirea câmpului, harta de pierderi).',
});
const STRUCT = SL.length; add(1, 'Structura prezentării', { tr: 'wipe', html: '', note: '' });   // completat la final

// ================================================================ 2. TEMA DE PROIECTARE
divider(2, 'Tema de proiectare', 'Ce trebuie să poată face mașina și ce cerem, în consecință, motoarelor, reductorului și bateriei.',
  { img: IMG.c2, video: VID.xray, kb: { s0: 1.0, s1: 1.08, kx: '-1%', ky: '-1%' } },
  `Camera trece prin caroserie: scanarea X-ray arată grupul de propulsie modelat în proiect. Tema rezultă din calculele P2–P4 pentru vehiculul mediu al documentării; pe slide-ul următor este în forma cerută de P12.`,
  '');
add(2, 'Tema P4', {
  tr: 'wipe',
  html: `<div class="pad"><div class="kick r">P4 · Tema de proiectare</div><h2 class="r" style="--d:.3s">Să se proiecteze un sistem de propulsie cu acționare electrică</h2>`
    + `<div style="display:grid;grid-template-columns:900px 1fr;gap:56px;margin-top:40px">`
    + `<div class="r" style="--d:.5s"><h3 class="cy" style="margin-bottom:14px">1 · PMSM: ${n(M.N)} × ${s_(M.motNume)} (${s_(M.disp)})</h3><table class="tb"><tr><th>Simbol</th><th>Mărime</th><th class="n">Pe motor</th><th class="n">Sistem</th></tr>`
    + `<tr><td class="k">P<sub>n</sub></td><td>putere nominală</td><td class="n">${n(M.Pn, 0, 'kW')}</td><td class="n">${n(op((a, b) => a * b, M.N, M.Pn), 0, 'kW')}</td></tr>`
    + `<tr><td class="k">P<sub>max</sub></td><td>putere maximă (vârf)</td><td class="n">${n(M.Pm, 0, 'kW')}</td><td class="n">${n(M.Psys, 0, 'kW')}</td></tr>`
    + `<tr><td class="k">M<sub>n</sub> / M<sub>max</sub></td><td>cuplu nominal / maxim</td><td class="n">${n(M.Mn)} / ${n(M.Mm, 0, 'N·m')}</td><td class="n">${n(op((a, b) => a * b, M.N, M.Mm), 0, 'N·m')}</td></tr>`
    + `<tr><td class="k">n<sub>n</sub> / n<sub>max</sub></td><td>turație nominală / maximă</td><td class="n">${n(M.nn)} / ${n(M.nmax, 0, 'rot/min')}</td><td class="n">aceeași</td></tr>`
    + `<tr><td class="k">U<sub>dc</sub></td><td>tensiunea circuitului intermediar</td><td class="n">${n(M.Udc, 0, 'V')}</td><td class="n">comună</td></tr>`
    + `<tr><td class="k">I<sub>n</sub> / I<sub>max</sub></td><td>curent de fază, vârf (PMSM)</td><td class="n">${n(M.In, 1)} / ${n(M.Imax, 1, 'A')}</td><td class="n">pe invertor</td></tr></table></div>`
    + `<div class="col r" style="--d:.65s"><div><h3 class="am" style="margin-bottom:14px">2 · Reductor · 3 · Baterie</h3><table class="tb">`
    + `<tr><td class="k">k<sub>rd</sub></td><td>n<sub>motor</sub> / n<sub>roată</sub>, planetar</td><td class="n">${n(M.krd)} (η ${n(M.etard, 2)})</td></tr>`
    + `<tr><td class="k">W<sub>bat</sub></td><td>necesar / instalat</td><td class="n">${n(M.Wnec, 1)} / ${n(M.Winst, 1, 'kWh')}</td></tr>`
    + `<tr><td class="k">N<sub>s</sub>×N<sub>p</sub></td><td>${s_(M.celNume)}</td><td class="n">${n(M.Ns)}s${n(M.Np)}p</td></tr></table></div>`
    + `<div><h3 style="margin-bottom:14px">Vehiculul de propulsat (la roți)</h3><table class="tb">`
    + `<tr><td class="k">P<sub>rn</sub> · M<sub>rn</sub></td><td>la v<sub>max</sub></td><td class="n">${n(M.Prn, 1, 'kW')} · ${n(M.Mrn, 0, 'N·m')}</td></tr>`
    + `<tr><td class="k">n<sub>rn</sub></td><td>turația roții la v<sub>max</sub></td><td class="n">${n(M.nrn, 0, 'rot/min')}</td></tr>`
    + `<tr><td class="k">P<sub>rmax</sub> · M<sub>rmax</sub></td><td>la aderență</td><td class="n">${n(M.Prmax, 1, 'kW')} · ${n(M.Mrmax, 0, 'N·m')}</td></tr></table></div></div></div>`
    + `<div class="r" style="--d:.9s;position:absolute;left:120px;bottom:84px">${src(M.Pn, M.Prn, M.Ns)}</div>`,
  note: `Tema în forma cerută de P12. Motorul este ${t(M.motNume)} din catalogul YASA: ${t(M.Pm, 0, 'kW')} vârf, ${t(M.Pn, 0, 'kW')} nominal, ${t(M.Mm, 0, 'N·m')} / ${t(M.Mn, 0, 'N·m')}, ${t(M.nmax, 0, 'rot/min')}. Curenții sunt curenți de fază de vârf ai PMSM-ului: I_max = M_max/K_t = ${t(M.Imax, 1, 'A')} (${t(M.ImaxRms, 1, 'A')} RMS). Reductorul planetar are raportul ${t(M.krd)}: motorul se rotește de ${t(M.krd)} ori mai repede decât roata. Energia bateriei vine din ciclul P3 cu rezerva de ${t(M.rez)} %: necesar ${t(M.Wnec, 1, 'kWh')}, instalat ${t(M.Winst, 1, 'kWh')}. Mărimile vehiculului sunt la roți: cele nominale la viteza maximă, cele maxime la accelerarea limitată de aderență.`,
});
add(2, 'Vehiculul de calcul', {
  tr: 'fade', thumb: U(IMG.c2),
  html: bg({ img: IMG.c2, kb: { s0: 1.1, s1: 1.18, kx: '2%', ky: '-1%' }, shade: ['dim', 'vig'] })
    + `<div class="pad"><div class="kick r">P1–P3 · media celor ${VEH.length} vehicule de serie</div><h2 class="r" style="--d:.3s">Vehiculul mediu: ce trebuie să poată</h2>`
    + `<div class="grid4" style="margin-top:64px">`
    + [[M.masa, 1, 'kg', 'masa'], [M.Pdoc, 1, 'kW', 'puterea declarată'], [M.vmax, 1, 'km/h', 'viteza maximă'], [M.tadoc, 2, 's', '0–100 km/h declarat'],
      [M.Wdoc, 1, 'kWh', 'bateria medie'], [M.aut, 1, 'km', `autonomia declarată medie (${esc(ETICH_AUT)})`], [M.Cx, 4, '', 'coeficientul aerodinamic C<sub>x</sub>'], [M.S, 2, 'm²', 'aria frontală S']]
      .map((x, i) => `<div class="card r" style="--d:${0.45 + i * 0.08}s">${stat(x[0], x[1], x[2], x[3], 'md')}</div>`).join('')
    + `</div><div class="card r" style="--d:1.2s;margin-top:34px;display:flex;gap:40px;align-items:center"><span class="chip ghost">ipotezele cursului</span>`
    + `<span class="sm">ρ = ${n(M.rho, 3, 'kg/m³')} · µ<sub>f</sub> = ${n(M.muf, 3)} · µ<sub>a</sub> = ${n(M.mua, 1)} · r = ${n(M.r, 2, 'm')} · η<sub>P3</sub> = ${n(M.etaP3, 1)} · rezervă de energie la sfârșitul ciclului P3: <b>${n(M.rez, 0, '%')}</b></span></div></div>`
    + `<div style="position:absolute;left:120px;bottom:84px">${src(M.masa)}</div>`,
  note: `Tema nu este o mașină anume, ci media a ${VEH.length} automobile electrice de performanță de serie (conceptul AMG GT XX nu intră în medie): ${t(M.masa, 1, 'kg')}, ${t(M.Pdoc, 1, 'kW')} declarați, ${t(M.vmax, 1, 'km/h')}, 0–100 km/h în ${t(M.tadoc, 2, 's')}, ${t(M.aut, 1, 'km')} autonomie. Ipotezele cursului sunt acoperitoare: ρ = ${t(M.rho, 3)} kg/m³ (aer la 0 °C), µ_f = ${t(M.muf, 3)}, aderență µ_a = ${t(M.mua, 1)}. Cerința de energie: la sfârșitul ciclului P3 bateria trebuie să mai aibă ${t(M.rez)} % din energie. Vom vedea la rezultate că această cerință nu este îndeplinită.`,
});

// ================================================================ 3. DOCUMENTAREA TEHNICĂ PREPARATORIE
divider(3, 'Documentarea tehnică preparatorie', 'Zece automobile electrice de serie, legile mișcării din cursul C1 și trei forțe care decid totul: aerul, aderența, tracțiunea.',
  { img: IMG.xr, kb: { s0: 1.04, s1: 1.16, kx: '-3%', ky: '1%', ox: '40%' } },
  'Documentarea: registrul vehiculelor și relațiile din P2–P3. Fiecare formulă din această secțiune are un clip animat care arată de ce contează, urmat de valorile proiectului.');
{
  const max = Math.max(...VEH.map(v => v.P_max_kW));
  const avg = VEH.length ? VEH.reduce((s, v) => s + v.P_max_kW, 0) / VEH.length : null;
  const ref = VEH[0];
  add(3, 'Registrul vehiculelor', {
    tr: 'wipe',
    html: `<div class="pad"><div class="kick r">P1 · ${VEH.length} vehicule de la ${new Set(VEH.map(v => v.vehicul.split(' ')[0])).size} producători</div><h2 class="r" style="--d:.3s">Puterea declarată a celor ${VEH.length} vehicule</h2>`
      + `<div style="display:grid;grid-template-columns:1180px 1fr;gap:60px;margin-top:44px"><div class="bars r" style="--d:.4s;position:relative">`
      + VEH.map((v, i) => `<div class="b${i === 0 ? ' ref' : ''}"><span>${esc(numeScurt(v.vehicul))}</span><div class="tr"><i style="--w:${(v.P_max_kW / max * 100).toFixed(1)}%;--d:${(0.5 + i * 0.07).toFixed(2)}s"></i>`
        + (i === 0 && avg ? `<span class="avg" style="left:${(avg / max * 100).toFixed(1)}%"></span>` : '') + `</div><span class="val">${ro(v.P_max_kW)} kW</span></div>`).join('')
      + `</div><div class="col r" style="--d:.8s"><div class="card">${stat({ v: avg, s: 'etapa2-calcule/date/date_documentare.csv → P_max_kW' }, 1, 'kW', 'media (linia punctată) = puterea vehiculului de calcul', 'md')}</div>`
      + `<div class="card"><div class="xs">Vehicul de referință</div><h3 class="am">${esc(ref ? numeScurt(ref.vehicul) : '—')}</h3><p class="sm" style="margin-top:8px">${ref ? [`${ro(ref.P_max_kW)}\u00a0kW`, `${ro(ref.v_max_kmh)}\u00a0km/h`, `0–100 în ${ro(ref.t_acc_s, 1)}\u00a0s`, `${ro(ref.masa_kg)}\u00a0kg`, `${ro(ref.baterie_kWh)}\u00a0kWh`].join(' · ') : '—'}</p></div>`
      + `<p class="xs">Tabelul complet (vitezele, accelerațiile, masele, bateriile, C<sub>x</sub>) este în etapa1-documentare și etapa2-calcule/date.</p></div></div></div>`
      + `<div style="position:absolute;left:120px;bottom:84px"><div class="src">etapa2-calcule/date/date_documentare.csv · etapa2-calcule/rezultate/rezultate_python.json</div></div>`,
    note: `P12 cere date de la cel puțin 7 producători; registrul are ${VEH.length} vehicule de serie. Bara portocalie este vehiculul de referință, ${ref ? numeScurt(ref.vehicul) : '—'}. Linia punctată este media, ${avg ? ro(avg, 1) : '—'} kW, puterea vehiculului de calcul. Diferențele mari (de la ${ro(Math.min(...VEH.map(v => v.P_max_kW)))} la ${ro(max)} kW) arată de ce lucrăm cu media: tema nu copiază o mașină, ci clasa de performanță.`,
  });
}
formula({
  sec: 3, id: 'Aer', kick: 'rezistența aerului', titlu: 'Aerul crește cu pătratul vitezei',
  prem: 'La viteză mare mașina nu mai împinge masă, ci aer. Forța crește cu v², iar puterea cu v³: viteza maximă dimensionează puterea nominală.',
  math: `${mi('F')}<sub>ra</sub> = ½·${mi('ρ')}·${mi('S')}·${mi('C')}<sub>x</sub>·<span class="cy">${mi('v')}²</span>`,
  subst: [`<div>ρ = ${n(M.rho, 3, 'kg/m³')} · S = ${n(M.S, 2, 'm²')} · C<sub>x</sub> = ${n(M.Cx, 4)}</div>`,
    `<div>50 km/h: <b>${n(M.Fra50, 0, 'N')}</b> · 100 km/h: <b>${n(M.Fra100, 0, 'N')}</b> · ${n(M.vmax, 1, 'km/h')}: <b class="am">${n(M.Fravmax, 0, 'N')}</b></div>`],
  res: [stat(M.Paer, 1, 'kW', 'doar pentru aer la v<sub>max</sub>', 'md'), stat(M.Pnom, 1, 'kW', 'P<sub>n</sub> la ax, la v<sub>max</sub>', 'md')],
  cons: `De aceea <b>P<sub>n</sub> se calculează la viteza maximă</b>, unde accelerația este zero și aerul ia aproape tot.`,
  surse: [M.Fra50, M.Paer],
  note: `Prima premisă: rezistența aerului F_ra = ½·ρ·S·C_x·v². Cu valorile vehiculului mediu, la 50 km/h aerul cere ${t(M.Fra50, 0, 'N')}, la 100 km/h de patru ori mai mult, ${t(M.Fra100, 0, 'N')}, iar la ${t(M.vmax, 1, 'km/h')} ${t(M.Fravmax, 0, 'N')}. Puterea crește cu cubul vitezei: ${t(M.Paer, 1, 'kW')} doar pentru aer la viteza maximă. Așa rezultă puterea nominală la ax, P_n = ${t(M.Pnom, 1, 'kW')}.`,
});
formula({
  sec: 3, id: 'Aderenta', kick: 'aderența', titlu: 'Roata nu poate împinge mai mult decât o ține drumul',
  prem: 'Peste forța de aderență roata patinează. Accelerația declarată de producători cere o aderență pe care drumul obișnuit nu o are.',
  math: `${mi('F')}<sub>a</sub> = <span class="am">${mi('µ')}<sub>a</sub></span>·${mi('M')}·${mi('g')} &nbsp;⇒&nbsp; ${mi('a')} = (${mi('F')}<sub>a</sub> − ${mi('F')}<sub>f</sub> − ${mi('F')}<sub>ra</sub>)/${mi('M')}`,
  subst: [`<div>F<sub>a</sub> = ${n(M.mua, 1)} · ${n(M.masa, 1, 'kg')} · ${n(M.g, 2)} = <b>${n(M.Fa, 0, 'N')}</b> ⇒ a = <b>${n(M.a, 2, 'm/s²')}</b></div>`,
    `<div>aderența necesară pentru 0–100 în ${n(M.tadoc, 2, 's')}: µ = <b class="am">${n(M.muNec, 2)}</b></div>`],
  res: [stat(M.ta, 2, 's', '0–100 km/h cu µ<sub>a</sub> = ' + n(M.mua, 1), 'md'), stat(M.Pmax, 1, 'kW', 'P<sub>max</sub> utilă la ax', 'md'), stat(M.Pfara, 0, 'kW', 'fără limita de aderență', 'md')],
  cons: `Accelerarea este <b>limitată de aderență, nu de motoare</b>: puterea peste ${n(M.Pmax, 0, 'kW')} nu poate ajunge pe drum.`,
  surse: [M.Fa, M.muNec],
  note: `A doua premisă: roata poate transmite cel mult F_a = µ_a·M·g = ${t(M.Fa, 0, 'N')}. Asta limitează accelerația la ${t(M.a, 2, 'm/s²')} și 0–100 km/h la ${t(M.ta, 2, 's')}, nu ${t(M.tadoc, 2, 's')} ca în fișele producătorilor; pentru acelea ar trebui µ = ${t(M.muNec, 2)}. Fără limita de aderență ar fi nevoie de ${t(M.Pfara, 0, 'kW')}; cu ea, P_max = ${t(M.Pmax, 1, 'kW')} la ax.`,
});
formula({
  sec: 3, id: 'Tractiune', kick: 'ecuația tracțiunii', titlu: 'Forța de tracțiune și cele două puteri',
  prem: 'Motorul învinge patru rezistențe: aerul, rularea, inerția și panta. La pornire domină inerția, la viteză maximă aerul.',
  math: `${mi('F')}<sub>t</sub> = ${mi('F')}<sub>ra</sub> + ${mi('F')}<sub>f</sub> + ${mi('M')}·${mi('a')} + ${mi('M')}·${mi('g')}·sin ${mi('α')} &nbsp; ${mi('P')} = ${mi('F')}<sub>t</sub>·${mi('v')}/${mi('η')}<sub>rd</sub>`,
  subst: [`<div>la 100 km/h, accelerare la aderență: F<sub>t</sub> = <b>${n(M.Fa, 0, 'N')}</b></div>`,
    `<div>la ${n(M.vmax, 1, 'km/h')}, a = 0: F<sub>t</sub> = <b>${n(M.Ftvmax, 0, 'N')}</b> (F<sub>f</sub> = ${n(M.Ff, 0, 'N')})</div>`],
  res: [stat(M.Pmax, 1, 'kW', 'P<sub>max</sub> (accelerare)', 'md'), stat(M.Pnom, 1, 'kW', 'P<sub>n</sub> (viteză maximă)', 'md'), stat(M.Psys, 0, 'kW', `${t(M.N)} × ${t(M.motNume)} vârf`, 'md')],
  cons: `Cele ${n(M.N)} motoare acoperă ambele cerințe; puterea pe motor se limitează la <b>${n(M.Plim, 1, 'kW')}</b> (aderența).`,
  surse: [M.Pmax, M.Plim],
  note: `Ecuația tracțiunii din cursul C1: F_t = F_ra + F_f + M·a + M·g·sin α, pe drum orizontal α = 0. Două puncte dimensionează sistemul: accelerarea la aderență până la 100 km/h dă P_max = ${t(M.Pmax, 1, 'kW')}; viteza maximă, unde accelerația e zero, dă P_n = ${t(M.Pnom, 1, 'kW')}. Cele ${t(M.N)} motoare au împreună ${t(M.Psys, 0, 'kW')} vârf, deci comanda limitează puterea fiecăruia la ${t(M.Plim, 1, 'kW')}, cât poate transmite aderența.`,
});
add(3, 'Energia ciclului P3', {
  tr: 'wipe',
  html: `<div class="pad"><div class="kick r">P3 · ciclul de calcul al bateriei</div><h2 class="r" style="--d:.3s">De la energia la roată la energia din baterie</h2>`
    + figImg('etapa2-calcule/figuri/p3_ciclu.png', '--d:.45s;margin-top:40px;width:1100px;height:495px', 'Ciclul P3: accelerare, palier la 50 km/h pe toată autonomia, frânare')
    + `<div class="math r" style="--d:.7s;margin-top:44px;font-size:44px">${mi('W')}<sub>bat</sub> = ${mi('W')}<sub>mec</sub> / ${mi('η')} / (1 − rezerva)</div>`
    + `<p class="sm r" style="--d:.8s;margin-top:14px;max-width:1100px">= ${n(M.Wmec, 1)} / ${n(M.etaP3, 1)} / (1 − ${n(M.rez, 0)} %) = <b>${n(M.Wbat, 1, 'kWh')}</b>. Randamentul ${n(M.etaP3, 1)} al cursului este o ipoteză; la rezultate vedem cât valorează la 50 km/h.</p>`
    + `<div class="col r" style="--d:.6s;position:absolute;left:1190px;top:170px;width:490px;gap:18px">`
    + `<div class="card">${stat(M.Wmec, 1, 'kWh', 'energia mecanică pe ciclu (' + n(M.aut, 1, 'km') + ')', 'md')}</div>`
    + `<div class="card">${stat(M.Wsto, 1, 'kWh', '÷ η = ' + n(M.etaP3, 1) + ' → energia scoasă din baterie', 'md')}</div>`
    + `<div class="card" style="border-color:rgba(56,214,255,.5)">${stat(M.Wbat, 1, 'kWh', `÷ (1 − ${n(M.rez, 0, '%')}) → energia necesară`, 'md')}</div>`
    + `<div class="card" style="border-color:rgba(99,230,166,.55)">${stat(M.Wreal, 1, 'kWh', `bateria aleasă: ${t(M.Ns)}s${t(M.Np)}p ≥ ${t(M.Wbat, 1)} kWh`, 'md')}</div></div></div>`
    + `<div style="position:absolute;left:120px;bottom:84px">${src(M.Wmec, M.Wreal)}</div>`,
  note: `Ciclul P3: accelerare până la 50 km/h, palier pe toată autonomia medie (${t(M.aut, 1, 'km')}) și frânare. Energia mecanică este ${t(M.Wmec, 1, 'kWh')}; împărțită la randamentul de ${t(M.etaP3, 1)} din curs dă ${t(M.Wsto, 1, 'kWh')}, iar cu rezerva de ${t(M.rez)} % rezultă ${t(M.Wbat, 1, 'kWh')}. Bateria aleasă are ${t(M.Wreal, 1, 'kWh')}. Atenție: randamentul de 0,8 este o ipoteză; simularea arată că la 50 km/h trei motoare mari au randament mai mic, de aici rezerva finală sub 30 %.`,
});

// ================================================================ 4. ALEGEREA PRINCIPALELOR COMPONENTE
divider(4, 'Alegerea principalelor componente', 'Caroseria se ridică. Rămân bateria, motoarele, reductoarele, invertoarele și convertorul — fiecare ales dintr-un catalog real.',
  { img: IMG.c3, video: VID.schel, kb: { s0: 1.0, s1: 1.1, kx: '-1%', ky: '1%' } },
  `Caroseria iese din cadru și rămâne scheletul: roțile, suspensia și grupul de propulsie. Componentele sunt reale, cu fișe tehnice: ${t(M.motNume)}, celula ${t(M.celNume)}, modulul SiC ${t(M.modul)}. Observație onestă: în scena cu mașina pachetul este scalat ${t(M.scara, 2)}, pentru că singura caroserie 3D disponibilă este X290 cu motor termic (ampatament ${t(M.ampX290, 0, 'mm')}), nu mașina electrică (${t(M.ampEV, 0, 'mm')}).`,
  '');
formula({
  sec: 4, id: 'Baterie', kick: 'bateria', titlu: 'Celule în serie pentru tensiune, în paralel pentru energie',
  prem: 'În celule pierderile nu depind de tensiunea pachetului; tensiunea mare înjumătățește curentul și împarte la patru pierderile din cabluri, bare și conectoare.',
  math: `${mi('N')}<sub>s</sub> = ⌊${mi('U')}<sub>adm</sub>/${mi('U')}<sub>cel,max</sub>⌋ &nbsp; ${mi('N')}<sub>p</sub> = max(${mi('N')}<sub>p,W</sub>, ${mi('N')}<sub>p,I</sub>) &nbsp; ${mi('P')}<sub>J</sub> = ${mi('I')}²·${mi('N')}<sub>s</sub>·${mi('R')}<sub>cel</sub>/${mi('N')}<sub>p</sub>`,
  subst: [`<div>N<sub>s</sub> = ⌊${n(M.Uadm)} / ${n(M.celUmax, 1)}⌋ = <b>${n(M.Ns)}</b> · N<sub>p</sub> = max(${n(M.NpE)}, ${n(M.NpI)}) = <b>${n(M.Np)}</b></div>`,
    `<div>W = ${n(M.Ns)}·${n(M.Np)}·${n(M.celWh, 0, 'Wh')} = <b class="gr">${n(M.Wreal, 1, 'kWh')}</b></div>`,
    `<div class="cmp"><span>la ${n(M.PelMax, 0, 'kW')}</span><b>${n(M.Unom, 0, 'V')} · ${n(M.Ns)}s${n(M.Np)}p</b><b>~${n(M.U400, 0, 'V')} · ${n(M.Ns400)}s${n(M.Np400)}p</b>`
      + `<span>I · R<sub>pachet</sub></span><span>${n(M.Ibat, 0, 'A')} · ${n(M.Rpac, 1, 'mΩ')}</span><span>${n(M.I400, 0, 'A')} · ${n(M.R400, 1, 'mΩ')}</span>`
      + `<span>în celule</span><b>${n(M.PJ, 1, 'kW')}</b><b>${n(M.PJ400, 1, 'kW')}</b>`
      + `<span>în cupru</span><b class="gr">1×</b><b class="rd">${n(M.kCu400)}×</b></div>`],
  res: [stat(M.Ncel, 0, '', 'celule P50B', 'md'), stat(M.Icel, 1, 'A', `pe celulă la ${t(M.Uminb)} V (${t(M.IbatE2, 0)} A; limita ${t(M.celI)} A)`, 'md')],
  cons: `${n(M.Uminb)}–${n(M.Umaxb, 0, 'V')}; DC-DC-ul ridică tensiunea la ${n(M.Udc, 0, 'V')} constanți.`,
  surse: [M.Ns, M.PJ],
  note: `Numărul de celule în serie vine din tensiunea admisă: ⌊${t(M.Uadm)}/${t(M.celUmax, 1)}⌋ = ${t(M.Ns)}. Numărul în paralel este maximul dintre condiția de energie (${t(M.NpE)}) și cea de curent (${t(M.NpI)}), deci ${t(M.Np)}. Rezultă ${t(M.Ncel)} celule și ${t(M.Wreal, 1, 'kWh')}. De ce tensiune mare: puterea electrică maximă din etapa 2 este P_el,max = P_max/η = ${t(M.PelMax, 0, 'kW')}. La tensiunea nominală a pachetului, ${t(M.Unom, 0, 'V')}, asta înseamnă ${t(M.Ibat, 0, 'A')}; rezistența pachetului, ${t(M.Ns)} × ${t(M.RcelF, 1, 'mΩ')} / ${t(M.Np)} = ${t(M.Rpac, 1, 'mΩ')}, dă ${t(M.PJ, 1, 'kW')} pierduți în celule. Un pachet de ~400 V din aceleași celule (${t(M.Ns400)}s${t(M.Np400)}p, ${t(M.U400, 0, 'V')} nominal) ar duce ${t(M.I400, 0, 'A')}, dar cu rezistența de patru ori mai mică, ${t(M.R400, 1, 'mΩ')}: în celule tot ${t(M.PJ400, 1, 'kW')}, fiecare celulă având același curent, ${t(M.Icel400, 1, 'A')}. Câștigul tensiunii mari este în conductoarele cu secțiune dată, cabluri, bare și conectoare: la curent de ${t(M.kI400)} ori mai mic pierderile lor sunt de ${t(M.kCu400)} ori mai mici, sau secțiunea de cupru poate fi de ${t(M.kCu400)} ori mai mică. Clipul arată această comparație ca tabel. Cazul cel mai greu pentru celule este aceeași putere la tensiunea minimă, ${t(M.Uminb, 0, 'V')}: ${t(M.IbatE2, 0, 'A')} în pachet, adică ${t(M.Icel, 1, 'A')} pe celulă, sub limita fișei de ${t(M.celI)} A. Bateria nu stă niciodată la 800 V: aceasta este tensiunea bus-ului, după DC-DC.`,
});
// pachetul: pe tot ecranul dacă clipul este la ≥ 1000 px înălțime, altfel în cadru (inserția cu celula rămâne în cadru)
const hdPachet = HD('pachet');
const celulaInset = vpanel(IMG.cel, VID.celula, [0, 0, 400, 225], { cycle: true, d: '1.1s' }).replace('class="vpanel r"', 'class="vpanel r" data-inline="1"').replace('left:0px;top:0px;', 'position:relative;flex:none;')
  + `<div class="card" style="padding:20px 24px"><div class="kick" style="margin-bottom:10px">Celula P50B</div><p class="sm" style="color:var(--ink)">${n(M.celAh, 1, 'Ah')} · ${n(M.celU, 1, 'V')} · ${n(M.celR, 1, 'mΩ')}<br>${n(M.celI, 0, 'A')} continuu · ${n(M.celm, 0, 'g')}</p><p class="xs" style="margin-top:8px">pe barele de cupru ale modulului</p></div>`;
add(4, 'Pachetul 190s31p', {
  tr: 'wipe', cls: hdPachet ? 'full' : 'studio', thumb: U(IMG.vpach),
  html: (hdPachet ? bg({ img: afisBlender('pachet', IMG.vpach), video: VID.pachet, kb: { s0: 1.0, s1: 1.04, kx: '-1%', ky: '0%', ox: '60%' }, shade: ['l'], credit: false })
    + `<span class="bgcap r" style="--d:1.3s">Randare Blender · pachetul proiectat, scara 1:1</span>` : '')
    + `<div style="position:absolute;left:120px;top:150px;width:700px;z-index:6"><div class="kick r">Bateria · ${s_(M.celNume)}</div><h2 class="r" style="--d:.3s">${n(M.Ns)}s${n(M.Np)}p în ${n(M.nMod)} module</h2>`
    + `<div class="grid2" style="margin-top:36px;gap:30px 26px">${[[M.Ncel, 0, '', 'celule'], [M.Wreal, 1, 'kWh', 'energie'], [M.Unom, 0, 'V', `nominal (${t(M.Uminb)}–${t(M.Umaxb)} V)`], [M.Ah, 0, 'Ah', 'capacitate'], [M.mcel, 0, 'kg', 'masa celulelor'], [M.Ibmax, 0, 'A', `curent de baterie la P<sub>bat,max</sub> = ${t(M.PbatMax, 0)} kW și ${t(M.UbatMin4, 0)} V (dimensionarea DC-DC cu η<sub>DC-DC</sub> = ${t(M.etaDCi, 2)}, ipoteză)`]]
      .map((x, i) => `<div class="r" style="--d:${0.45 + i * 0.1}s">${stat(x[0], x[1], x[2], x[3], 'md')}</div>`).join('')}</div>`
    + `<div class="r" style="--d:1.2s;margin-top:28px">${src(M.Ncel, M.Ibmax)}</div></div>`
    + (hdPachet
      ? `<div class="r" style="--d:1.1s;position:absolute;right:120px;bottom:120px;display:flex;gap:30px;align-items:flex-start;z-index:6">${celulaInset}</div>`
      : vpanel(IMG.vpach, VID.pachet, [880, 150, 920, 518], { cap: 'Randare Blender · pachetul proiectat, scara 1:1' })
        + `<div class="r" style="--d:1.1s;position:absolute;left:880px;top:706px;display:flex;gap:30px;align-items:flex-start;width:920px">${celulaInset}</div>`),
  note: `Pachetul de tracțiune: ${t(M.Ncel)} celule ${t(M.celNume)}, ${t(M.Ns)} în serie și ${t(M.Np)} în paralel, împărțite în ${t(M.nMod)} module de 10s${t(M.Np)}p. Energia ${t(M.Wreal, 1, 'kWh')}, tensiunea ${t(M.Uminb)}–${t(M.Umaxb)} V (nominal ${t(M.Unom)} V), ${t(M.Ah)} Ah. Curentul de pe acest slide, ${t(M.Ibmax, 0, 'A')}, este cel de dimensionare a DC-DC-ului din etapa 4: puterea maximă cerută bateriei de cele trei invertoare prin DC-DC, ${t(M.PbatMax, 0, 'kW')}, la tensiunea minimă de ${t(M.UbatMin4, 0, 'V')}. Pe slide-ul cu formula bateriei apare un curent mai mare, ${t(M.IbatE2, 0, 'A')}: acela vine din ipoteza etapei 2, P_el,max = P_max/0,8 = ${t(M.PelMax, 0, 'kW')}, și a dimensionat numărul de celule în paralel. Cele două valori descriu deci două puncte de funcționare diferite, nu se contrazic. Randarea Blender arată pachetul proiectat la scara 1:1; inserția mică arată celula P50B pe barele de cupru ale modulului.`,
});
add(4, 'Pachetul și modulul (figuri interactive)', {
  tr: 'fade', thumb: shot('pachet-baterie'),
  html: liveFig('fig-pachet', 'pachet-baterie', [96, 110, 1060, 905], 'Pachetul și modulul de baterie — figură interactivă')
    + `<div class="col" style="position:absolute;left:1220px;top:110px;width:600px"><div class="r" style="--d:.3s"><div class="kick">Bateria desfăcută</div><h2 style="font-size:52px">Pachet ↔ modul</h2></div>`
    + `<div class="tabs r" style="--d:.4s" data-for="fig-pachet"><button class="on" data-src="${U(figVar('pachet-baterie'))}" data-cap="Pachetul: ${t(M.nMod)} module 10s${t(M.Np)}p, unitatea de deconectare (contactoare, siguranță, deconectare pirotehnică, senzor de curent), BMS-ul master, barele HV, răcirea, cuva.">Pachet ${t(M.Ns)}s${t(M.Np)}p</button>`
    + `<button data-src="${U(figVar('modul-baterie'))}" data-cap="Modulul 10s${t(M.Np)}p: blocul de celule, barele colectoare, foaia de măsură cu termistoare, BMS-ul slave BQ79616-Q1, bornele, carcasa, răcirea cu ulei.">Modul 10s${t(M.Np)}p</button></div>`
    + `<p class="sm r" id="fig-pachet-cap" style="--d:.5s">Pachetul: ${n(M.nMod)} module 10s${n(M.Np)}p, unitatea de deconectare (contactoare, siguranță, deconectare pirotehnică, senzor de curent), BMS-ul master, barele HV, răcirea, cuva.</p>`
    + `<div class="grid2 r" style="--d:.65s">${stat(M.mpac, 0, 'kg', 'masa estimată a pachetului', 'md')}${stat(M.Icel, 1, 'A', 'pe celulă la P<sub>max</sub>', 'md')}</div>`
    + `<p class="xs r" style="--d:.8s">Treceți cu mouse-ul peste figură ca s-o desfaceți. Butoanele schimbă figura.</p><div class="r" style="--d:.9s">${src(M.mpac)}</div></div>`,
  note: `Două figuri interactive în același cadru: pachetul (design/pachet-baterie) și modulul (design/modul-baterie). Pachetul are ${t(M.nMod)} module, unitatea de deconectare cu contactoare, siguranță, deconectare pirotehnică și senzor de curent, BMS-ul master, barele HV și răcirea. Modulul 10s${t(M.Np)}p are câte un circuit TI BQ79616-Q1 care măsoară tensiunea fiecărui grup de celule și temperaturile. Masa estimată a pachetului este ${t(M.mpac, 0, 'kg')}. Comutați între figuri cu butoanele din dreapta.`,
});
const hdMotor = HD('motor');
add(4, 'Motorul YASA YM720', {
  tr: 'wipe', cls: hdMotor ? 'full' : 'studio', thumb: U(IMG.vmot),
  html: (hdMotor
    ? bg({ img: afisBlender('motor', IMG.vmot), video: VID.motor, kb: { s0: 1.0, s1: 1.04, kx: '-1%', ky: '0%', ox: '60%' }, shade: ['l', 'l'], credit: false })   // motorul explodat ocupă toată lățimea: voal dublu sub text
      + `<span class="bgcap r" style="--d:1.3s">Randare Blender · motorul explodat de-a lungul axei</span>`
    : vpanel(IMG.vmot, VID.motor, [900, 170, 900, 506], { cap: 'Randare Blender · motorul explodat de-a lungul axei' }))
    + `<div style="position:absolute;left:120px;top:150px;width:720px;z-index:6"><div class="kick r">Motorul · ${n(M.N)} bucăți</div><h2 class="r" style="--d:.3s">${s_(M.motNume)}</h2>`
    + `<p class="sm r" style="--d:.4s;margin-top:12px">Mașină sincronă cu magneți permanenți, cu flux axial: doi rotori de o parte și de alta a statorului, răcire cu ulei.</p>`
    + `<div class="grid2" style="margin-top:40px">${[[M.Pm, 0, 'kW', 'putere vârf'], [M.Pn, 0, 'kW', 'putere nominală'], [M.Mm, 0, 'N·m', 'cuplu vârf'], [M.nmax, 0, 'rot/min', 'turație maximă'], [M.mmot, 0, 'kg', 'masă'], [M.UdcMot, 0, 'V', 'tensiune DC maximă (fișa)']]
      .map((x, i) => `<div class="r" style="--d:${0.5 + i * 0.1}s">${stat(x[0], x[1], x[2], x[3], 'md')}</div>`).join('')}</div>`
    + `<div class="r" style="--d:1.2s;margin-top:28px">${src(M.Pm)}</div></div>`,
  note: `${t(M.motNume)} este un motor de catalog YASA: ${t(M.Pm, 0, 'kW')} vârf, ${t(M.Pn, 0, 'kW')} nominal, ${t(M.Mm, 0, 'N·m')} vârf, ${t(M.nmax, 0, 'rot/min')}, ${t(M.mmot, 0, 'kg')}. Mercedes-AMG folosește motoare YASA cu flux axial făcute la comandă, cu date nepublicate; YM720 este înlocuitorul public cu fișă tehnică. Animația explodează motorul de-a lungul axei: capacele, cei doi rotori cu magneți, statorul cu bobinele, carcasa, arborele.`,
});
add(4, 'YM720 desfăcut (figură interactivă)', {
  tr: 'fade', thumb: shot('motor-ym720'),
  html: liveFig('fig-motor', 'motor-ym720', [96, 110, 1000, 905], 'Motorul YASA YM720 — figură interactivă')
    + `<div class="col" style="position:absolute;left:1160px;top:110px;width:660px"><div class="r" style="--d:.3s"><div class="kick">Modelul PMSM d-q · etapa 3</div><h2 style="font-size:52px">Parametrii mașinii</h2></div>`
    + `<table class="tb r" style="--d:.45s"><tr><th>Simbol</th><th>Mărime</th><th class="n">Valoare</th></tr>`
    + `<tr><td class="k">p</td><td>perechi de poli</td><td class="n">${n(M.pp)}</td></tr>`
    + `<tr><td class="k">ψ</td><td>fluxul magneților</td><td class="n">${n(M.psi, 3, 'Wb')}</td></tr>`
    + `<tr><td class="k">L<sub>d</sub> = L<sub>q</sub></td><td>inductanțe (magneți pe suprafață)</td><td class="n">${n(M.Ld, 0, 'µH')}</td></tr>`
    + `<tr><td class="k">R<sub>s</sub></td><td>rezistența fazei</td><td class="n">${n(M.Rs, 1, 'mΩ')}</td></tr>`
    + `<tr><td class="k">K<sub>t</sub></td><td>constanta de cuplu</td><td class="n">${n(M.Kt, 2, 'N·m/A')}</td></tr>`
    + `<tr><td class="k">V<sub>m</sub></td><td>tensiunea de fază maximă</td><td class="n">${n(M.Vm, 1, 'V')}</td></tr>`
    + `<tr><td class="k">I<sub>max</sub></td><td>curent de fază, vârf</td><td class="n">${n(M.Imax, 1, 'A')}</td></tr></table>`
    + `<p class="xs r" style="--d:.7s">YASA nu publică parametrii electrici: p, L și ψ sunt ipoteze, aceleași în modelul d-q și în blocul PMSM din Simscape; R<sub>s</sub> rezultă din pierderile în cupru la punctul nominal.</p>`
    + `<p class="xs r" style="--d:.8s;color:var(--cy)">Treceți cu mouse-ul peste figură ca s-o desfaceți; săgețile comandă figura cât timp mouse-ul este pe ea.</p>`
    + `<div class="r" style="--d:.9s">${src(M.pp)}</div></div>`,
  note: `Figura interactivă a motorului (design/motor-ym720): la trecerea cu mouse-ul se desface pe subansambluri, iar cititorul de jos arată turația, cuplul și puterea din anvelopa T = min(T_max, P_max/ω). Parametrii modelului d-q: p = ${t(M.pp)}, ψ = ${t(M.psi, 3)} Wb, L_d = L_q = ${t(M.Ld)} µH, R_s = ${t(M.Rs, 1)} mΩ, deci K_t = 1,5·p·ψ = ${t(M.Kt, 2)} N·m/A. Tensiunea de fază maximă folosită de comandă este V_m = k_V·U_dc/√3 = ${t(M.Vm, 1, 'V')}. YASA nu publică parametrii electrici, așa că sunt ipoteze verificate în Simscape.`,
});
formula({
  sec: 4, id: 'Reductor', kick: 'reductorul planetar', titlu: 'Turație schimbată pe cuplu',
  prem: 'Motorul este mic și rapid, roata lentă și puternică. Treapta planetară (soare intrare, coroană fixă, port-satelit ieșire) le potrivește.',
  math: `${mi('i')} = 1 + ${mi('Z')}<sub>coroană</sub>/${mi('Z')}<sub>soare</sub> &nbsp; ${mi('T')}<sub>roată</sub> = ${mi('i')}·${mi('T')}<sub>m</sub>·${mi('η')}`,
  subst: [`<div>i = 1 + ${n(M.Zr)}/${n(M.Zs)} = <b>${n(M.krd)}</b> · la v<sub>max</sub> motorul are <b>${n(M.nmvmax, 0, 'rot/min')}</b> ≤ ${n(M.nmax, 0)}</div>`,
    `<div>T<sub>roată</sub> = ${n(M.krd)} · ${n(M.Mm)} · ${n(M.etard, 2)} = <b class="am">${n(M.Troata, 0, 'N·m')}</b> pe motor</div>`],
  res: [stat(M.Mrdisp, 0, 'N·m', `la roți, ${t(M.N)} motoare`, 'md'), stat(M.Mnec, 0, 'N·m', 'necesar (aderență)', 'md')],
  cons: `Raportul rezultă din motor: cu ${n(M.nmax, 0, 'rot/min')}, 1:${n(M.krd)} ține motorul sub turația maximă la ${n(M.vmax, 1, 'km/h')}.`,
  surse: [M.Zs, M.Troata, M.nmvmax],
  note: `Reductorul este o treaptă planetară simplă: soarele de ${t(M.Zs)} dinți primește mișcarea de la motor, coroana de ${t(M.Zr)} dinți este fixă, port-satelitul antrenează roata: i = 1 + ${t(M.Zr)}/${t(M.Zs)} = ${t(M.krd)}. La viteza maximă motorul se rotește cu ${t(M.nmvmax, 0, 'rot/min')}, sub ${t(M.nmax, 0)}. Cuplul la roată este ${t(M.Troata, 0, 'N·m')} pe motor; cele ${t(M.N)} motoare dau ${t(M.Mrdisp, 0, 'N·m')} față de ${t(M.Mnec, 0, 'N·m')} necesari la aderență.`,
});
formula({
  sec: 4, id: 'Cuplu', kick: 'cuplul PMSM', titlu: 'Doar curentul pe axa q face cuplu',
  prem: 'Comanda vectorială așază curentul la 90° față de fluxul magneților, ca o cheie pe un șurub: tot curentul devine cuplu.',
  math: `${mi('T')}<sub>em</sub> = 1,5·${mi('p')}·${mi('ψ')}·<span class="cy">${mi('i')}<sub>q</sub></span> = ${mi('K')}<sub>t</sub>·<span class="cy">${mi('i')}<sub>q</sub></span>`,
  subst: [`<div>K<sub>t</sub> = 1,5 · ${n(M.pp)} · ${n(M.psi, 3, 'Wb')} = <b>${n(M.Kt, 2, 'N·m/A')}</b> (L<sub>d</sub> = L<sub>q</sub>, fără cuplu de reluctanță)</div>`,
    `<div>${n(M.Mm, 0, 'N·m')} ⇒ i<sub>q</sub> = ${n(M.Mm)} / ${n(M.Kt, 2)} = <b class="cy">${n(M.Imax, 1, 'A')}</b> vârf</div>`],
  res: [stat(M.Imax, 0, 'A', 'curent de fază vârf, pe invertor', 'md'), stat(M.ImaxRms, 0, 'A', 'RMS', 'md')],
  cons: `De aici se dimensionează <b>fiecare invertor SiC</b>: ${n(M.Imax, 0, 'A')} vârf pe fază la cuplul maxim.`,
  surse: [M.Kt, M.Imax],
  note: `Cuplul PMSM cu L_d = L_q este T = 1,5·p·ψ·i_q = K_t·i_q, cu K_t = ${t(M.Kt, 2)} N·m/A. Curentul pe axa d nu produce cuplu; îl vom folosi la slăbirea câmpului. Pentru cuplul maxim de ${t(M.Mm, 0, 'N·m')} este nevoie de i_q = ${t(M.Imax, 1, 'A')} vârf, ${t(M.ImaxRms, 1, 'A')} RMS: acesta este curentul de dimensionare al invertoarelor.`,
});
add(4, 'Unitatea de propulsie spate', {
  tr: 'wipe', thumb: U(IMG.us),
  html: liveFig('fig-unitate', 'unitate-propulsie-spate', [96, 110, 1040, 905], 'Unitatea de propulsie spate — figură interactivă')
    + `<div class="col" style="position:absolute;left:1200px;top:110px;width:620px"><div class="r" style="--d:.3s"><div class="kick">Puntea spate · 2 unități</div><h2 style="font-size:52px">Motor + reductor + invertor</h2></div>`
    + `<p class="sm r" style="--d:.4s">Fiecare roată spate are unitatea ei: ${s_(M.motNume)}, treapta planetară 1:${n(M.krd)} și un invertor SiC cu trei semipunți ${s_(M.modul)}.</p>`
    + `<div class="grid2 r" style="--d:.55s">${stat(M.Troata, 0, 'N·m', 'cuplu la roată, pe motor', 'md')}${stat(M.Plim, 1, 'kW', 'putere limitată pe motor', 'md')}${stat(M.TgS, 0, 'N·m', 'generator spate, pe motor (limita: aderența)', 'md')}${stat(M.cotaRec, 1, '%', 'din frânarea de calcul preiau motoarele', 'md')}</div>`
    + `<figure class="fig dark r" style="--d:.75s;margin:0;width:620px;height:250px"><img src="${U(IMG.us)}" alt="Randarea unității spate"></figure>`
    + `<div class="r" style="--d:.9s">${src(M.Troata, M.TgS)}</div></div>`,
  note: `Unitatea spate (design/unitate-propulsie-spate): motorul, reductorul planetar 1:${t(M.krd)} și invertorul SiC, 13 piese. Pe motor: ${t(M.Troata, 0, 'N·m')} la roată; comanda limitează puterea la ${t(M.Plim, 1, 'kW')}. La frânare motoarele devin generatoare. Pe puntea spate limita este aderența: ${t(M.FsFr, 1, 'kN')} la roți, deci ${t(M.TgS, 0, 'N·m')} pe fiecare motor spate. Pe puntea față limita este cuplul motorului: ${t(M.FfFr, 1, 'kN')} din cei ${t(M.FfAd, 1, 'kN')} permiși de aderență, adică ${t(M.TgF, 0, 'N·m')} la motorul față. Împreună preiau ${t(M.cotaRec, 1)} % din frânarea de calcul (a = ${t(M.afr, 2, 'm/s²')}), restul este frâna mecanică. Imaginea mică este randarea Blender a aceleiași unități.`,
});
add(4, 'Convertoarele', {
  tr: 'wipe',
  html: `<div class="pad"><div class="kick r">P5–P6 · electronica de putere SiC</div><h2 class="r" style="--d:.3s">De la baterie la cele trei motoare</h2>`
    + `<div style="display:grid;grid-template-columns:860px 1fr;gap:44px;margin-top:34px;align-items:start"><div class="col" style="gap:18px">`
    + [[`DC-DC bidirecțional`, `${n(M.nf)} faze intercalate`, stat(M.Pdc, 1, 'kW', 'puterea maximă la ieșire', 'md'), `f = ${n(M.fs, 0, 'kHz')} · L = ${n(M.Ldc, 1, 'µH')}/fază · C = ${n(M.Cdc, 2, 'mF')} · η = ${n(M.etadc, 2, '%')}`],
      [`Invertor trifazat × ${n(M.N)}`, `3 semipunți SiC pe motor`, stat(M.fpwm, 0, 'kHz', 'frecvența PWM', 'md'), `η = ${n(M.etainv, 2, '%')} la dimensionare · ${s_(M.modul)}`],
      [`Încărcător de bord`, `CC-CV, ${n(M.PAC, 0, 'kW')}`, stat(M.tinc, 2, 'h', `de la SOC = ${t(M.SOC0, 0)} %`, 'md'), `CC ${n(M.ICC, 2, 'A')} → CV ${n(M.UCV, 0, 'V')}`]]
      .map((c, k) => `<div class="card r" style="--d:${(0.45 + k * 0.1).toFixed(2)}s;padding:20px 28px;display:grid;grid-template-columns:1fr 260px;gap:4px 24px;align-items:center">`
        + `<div><div class="kick">${c[0]}</div><h3 style="margin:10px 0 0">${c[1]}</h3></div><div style="grid-row:span 2">${c[2]}</div><p class="sm" style="font-size:22px">${c[3]}</p></div>`).join('')
    + `<div class="card r" style="--d:.8s;border-color:rgba(255,138,61,.55);padding:20px 28px"><span class="chip warn">rezervă sub 20 %</span><p class="sm" style="margin-top:12px">La M<sub>max</sub> tranzistorul vede <b>${n(M.Itr, 1, 'A')}</b> ≤ I<sub>D</sub> = ${n(M.ID, 0, 'A')}, dar peste rezerva de 20 % (≤ ${n(M.ImaxSiC, 0, 'A')}). Asumat; soluția este în secțiunea 8.</p></div></div>`
    + `<div class="col">${figImg('etapa4-convertoare/figuri/p5_dcdc_intercalare.png', '--d:.7s;width:100%;height:560px', 'Curenții celor 4 faze intercalate ai DC-DC-ului')}</div></div></div>`
    + `<div style="position:absolute;left:120px;bottom:60px">${src(M.Pdc, M.Itr)}</div>`,
  note: `Trei convertoare, toate cu modulul SiC ${t(M.modul)}. DC-DC-ul bidirecțional are ${t(M.nf)} faze intercalate la ${t(M.fs)} kHz: ondulațiile se anulează parțial, deci bobinele (${t(M.Ldc, 1)} µH pe fază) și condensatorul (${t(M.Cdc, 2)} mF) sunt mici; randamentul calculat este ${t(M.etadc, 2)} %. Fiecare motor are invertorul lui trifazat la ${t(M.fpwm)} kHz, ${t(M.etainv, 2)} % la dimensionare. Încărcătorul de ${t(M.PAC)} kW încarcă în ${t(M.tinc, 2)} h. Onest: la cuplul maxim curentul de vârf prin tranzistor, ${t(M.Itr, 1, 'A')}, este sub I_D = ${t(M.ID)} A, dar peste rezerva de 20 % pe care ne-am propus-o.`,
});

// ================================================================ 5. SCHEMA BLOC A ACȚIONĂRII
divider(5, 'Schema bloc a acționării', 'Grupul de propulsie desfăcut: de la celulă la roată, fiecare bloc are un calcul și un bloc Simulink.',
  { img: IMG.c4, kb: { s0: 1.0, s1: 1.12, kx: '-1.5%', ky: '-1%', ox: '50%', oy: '45%' } },
  `Vederea explodată a grupului de propulsie: pachetul cu capacul ridicat, cele trei unități motor-reductor-invertor, DC-DC-ul. Schema bloc urmează exact acest drum al energiei. Pachetul din scena cu mașina este scalat ${t(M.scara, 2)} (limita modelului 3D X290); componentele proiectate au dimensiunile reale.`,
  '');
{
  // schema bloc animată (SVG); toate etichetele numerice vin din date
  const B = (x, y, w, h, cls, t1, t2, v) => `<g class="blk ${cls}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/><text class="t" x="${x + 22}" y="${y + 40}">${t1}</text><text class="s" x="${x + 22}" y="${y + 70}">${t2}</text>${v ? `<text class="${cls === 'm' ? 'vm' : 'v'}" x="${x + 22}" y="${y + h - 20}">${v}</text>` : ''}</g>`;
  const T = (Q, d, u) => Q.v == null ? '—' : ro(Q.v, d) + (u ? ' ' + u : '');
  const rows = [[150, 'Față'], [400, 'Spate stânga'], [650, 'Spate dreapta']];
  let svg = `<svg class="flow r" style="--d:.4s;position:absolute;left:150px;top:186px" width="1620" height="750" viewBox="0 0 1728 800">`;
  svg += B(0, 300, 250, 190, 'e', 'Baterie', `${T(M.Ns)}s${T(M.Np)}p · P50B`, `${T(M.Uminb)}–${T(M.Umaxb)} V`);
  svg += B(290, 300, 250, 190, 'e', 'DC-DC', `${T(M.nf)} faze · ${T(M.fs)} kHz`, `→ ${T(M.Udc)} V · ${T(M.etadc, 2)} %`);
  svg += `<path class="e" d="M250 395 H290"/><path class="e" d="M540 395 H580"/>`;
  svg += `<g class="blk e"><rect x="580" y="80" width="40" height="640" rx="8"/></g><text class="v" x="500" y="60">bus ${T(M.Udc)} V</text>`;
  rows.forEach(([y, nume]) => {
    svg += `<path class="e" d="M620 ${y + 75} H660"/>` + B(660, y, 310, 150, 'e', 'Invertor SiC', `${nume} · ${T(M.fpwm)} kHz`, `≤ ${T(M.Imax, 0)} A vârf`);
    svg += `<path class="e" d="M970 ${y + 75} H1010"/>` + B(1010, y, 300, 150, 'e', 'PMSM YM720', `FOC · slăbire de câmp`, `≤ ${T(M.Plim, 1)} kW`);
    svg += `<path class="m" d="M1310 ${y + 75} H1350"/>` + B(1350, y, 200, 150, 'm', 'Planetar', `1:${T(M.krd)} · η ${T(M.etard, 2)}`, `${T(M.Troata, 0)} N·m`);
    svg += `<path class="m" d="M1550 ${y + 75} H1590"/><g class="blk m"><circle cx="1640" cy="${y + 75}" r="50" fill="rgba(255,255,255,.04)" stroke="rgba(255,138,61,.6)" stroke-width="1.5"/></g><text class="s" x="1610" y="${y + 82}">roată</text>`;
  });
  svg += B(290, 560, 250, 150, '', 'Încărcător', `CC-CV · ${T(M.PAC)} kW`, '');
  svg += `<path class="e" d="M415 560 V490"/>`;
  svg += `<text class="s" x="0" y="170">frânare: ← energie înapoi în baterie</text><text class="v" x="0" y="205">generator: față ${T(M.TgF, 0)} · spate ${T(M.TgS, 0)} N·m</text>`
    + `<text class="s" x="0" y="240">${T(M.cotaRec, 1)} % din frânarea de calcul</text>`;
  svg += '</svg>';
  add(5, 'Schema bloc', {
    tr: 'wipe',
    html: `<div class="pad"><div class="kick r">P4 · schema bloc</div><h2 class="r" style="--d:.3s">Drumul energiei: baterie → bus 800 V → 3 × PMSM → roți</h2></div>${svg}`
      + `<div class="r" style="--d:1s;position:absolute;left:120px;bottom:70px;display:flex;gap:26px;align-items:center"><span class="chip ghost">— electric</span><span class="chip" style="color:var(--am);border-color:rgba(255,138,61,.5)">— mecanic</span>${src(M.Udc, M.Pdc, M.Troata)}</div>`,
    note: `Schema bloc cerută în P4, desenată din datele proiectului. Bateria ${t(M.Ns)}s${t(M.Np)}p (${t(M.Uminb)}–${t(M.Umaxb)} V) alimentează DC-DC-ul cu ${t(M.nf)} faze, care ține bus-ul la ${t(M.Udc)} V indiferent de starea de încărcare. Din bus, trei invertoare SiC la ${t(M.fpwm)} kHz alimentează cele trei PMSM: unul pe puntea față, două pe puntea spate. Fiecare are comanda vectorială proprie, cu slăbire de câmp. Reductoarele planetare 1:${t(M.krd)} duc cuplul la roți. La frânare săgețile se inversează: motoarele devin generatoare: ${t(M.TgF, 0, 'N·m')} la motorul față (limitat de cuplul lui) și ${t(M.TgS, 0, 'N·m')} la fiecare motor spate (limitat de aderență). Încărcătorul de ${t(M.PAC)} kW este pe partea bateriei.`,
  });
}
add(5, 'Grupul de propulsie (figură interactivă)', {
  tr: 'fade', thumb: U(IMG.plat),
  html: liveFig('fig-grup', 'grup-propulsie', [96, 110, 1100, 905], 'Grupul de propulsie complet — figură interactivă')
    + `<div class="col" style="position:absolute;left:1260px;top:110px;width:560px"><div class="r" style="--d:.3s"><div class="kick">Fluxul de putere</div><h2 style="font-size:50px">Tracțiune · frânare · încărcare</h2></div>`
    + `<p class="sm r" style="--d:.4s">Figura animă cele trei regimuri pe șasiu: alegeți regimul din figură și urmăriți energia.</p>`
    + `<div class="col r" style="--d:.55s;gap:16px">${stat(M.Pmax, 1, 'kW', `la axele motoarelor (${t(M.Prmax, 1)} kW la roți), limita aderenței`, 'md')}${stat(M.Plim, 1, 'kW', `pe motor × ${t(M.N)}`, 'md')}${stat(M.Pdc, 1, 'kW', 'la ieșirea DC-DC', 'md')}</div>`
    + `<figure class="fig dark r" style="--d:.8s;margin:0;width:560px;height:220px"><img src="${U(IMG.plat)}" alt="Platforma randată"></figure>`
    + `<div class="r" style="--d:.9s">${src(M.Pmax, M.Pdc)}</div></div>`,
  note: `Figura interactivă a grupului de propulsie (design/grup-propulsie) pe un șasiu simplificat: roțile, unitatea față, unitățile spate, DC-DC-ul cu 4 faze, unitatea de deconectare, pachetul, încărcătorul de 22 kW, DC-DC-ul de 12 V și cablurile HV. Cele trei moduri animă fluxul de putere: tracțiune 0–100, frânare recuperativă și încărcare. La accelerare ${t(M.Pmax, 1, 'kW')} ajung la axele motoarelor (${t(M.Prmax, 1, 'kW')} la roți, limita aderenței); DC-DC-ul dă cel mult ${t(M.Pdc, 1, 'kW')}.`,
});
formula({
  sec: 5, id: 'Tensiune', kick: 'limita de tensiune', titlu: 'Motorul este și generator',
  prem: 'Rotorul cu magneți induce o tensiune proporțională cu turația. Peste turația de bază ea ar depăși tensiunea pe care o poate da invertorul.',
  math: `|${mi('v')}<sub>dq</sub>| ≤ ${mi('V')}<sub>m</sub> = ${mi('k')}<sub>V</sub>·<span class="cy">${mi('U')}<sub>dc</sub></span>/√3 &nbsp; ${mi('v')}<sub>q</sub> ≈ ${mi('ω')}<sub>e</sub>·${mi('ψ')}`,
  subst: [`<div>V<sub>m</sub> = ${n(M.kV, 2)} · ${n(M.Udc)} / √3 = <b class="cy">${n(M.Vm, 1, 'V')}</b></div>`,
    `<div>turația de bază: <b>${n(M.nbM, 0)}</b> rot/min la M<sub>max</sub> (≈ ${n(M.vbT, 0, 'km/h')}), ${n(M.nb0, 0)} rot/min în gol (≈ ${n(M.vb0, 0, 'km/h')})</div>`,
    `<div>în simularea B (cuplu sub T<sub>max</sub>, între cele două cazuri) slăbirea începe la ≈ <b class="cy">${n(M.vsl, 0, 'km/h')}</b></div>`],
  res: [stat(M.Evmax, 0, 'V', 'tensiune indusă la v<sub>max</sub>, fără slăbire', 'md'), stat(M.Vm, 1, 'V', 'disponibil', 'md')],
  cons: `Fără slăbirea câmpului, <b>${n(M.vmax, 1, 'km/h')} ar fi imposibili</b> cu bus-ul de ${n(M.Udc, 0, 'V')}.`,
  surse: [M.Vm, M.Evmax],
  note: `Invertorul poate da pe fază cel mult V_m = k_V·U_dc/√3 = ${t(M.Vm, 1, 'V')}, cu k_V = ${t(M.kV, 2)} rezervă pentru reglare. Tensiunea indusă de magneți crește cu turația: la viteza maximă ar fi ${t(M.Evmax, 0, 'V')}. Turația de bază, de la care |v_dq| atinge limita, este ${t(M.nbM, 0, 'rot/min')} la cuplul maxim (${t(M.Mm, 0, 'N·m')}), adică ${t(M.vbT, 0, 'km/h')} cu reductorul 1:${t(M.krd)} și roata de ${t(M.r, 2, 'm')}, și ${t(M.nb0, 0, 'rot/min')} în gol, adică ${t(M.vb0, 0, 'km/h')}. În simularea B de accelerare, la viteza aceea cuplul cerut este sub cuplul maxim, deci turația de bază este între cele două cazuri: acolo slăbirea începe la ${t(M.vsl, 0, 'km/h')}. Peste turația de bază este nevoie de slăbirea câmpului, slide-ul următor.`,
});
formula({
  sec: 5, id: 'Slabire', kick: 'slăbirea câmpului', titlu: 'Curent negativ pe axa d contra magneților',
  prem: 'Fluxul magneților nu se poate opri, dar se poate contrabalansa: un curent i<sub>d</sub> negativ scade fluxul rezultant și tensiunea indusă.',
  math: `${mi('v')}<sub>q</sub> ≈ ${mi('ω')}<sub>e</sub>·(${mi('ψ')} + ${mi('L')}<sub>d</sub>·<span class="cy">${mi('i')}<sub>d</sub></span>) &nbsp; √(${mi('v')}<sub>d</sub>² + ${mi('v')}<sub>q</sub>²) ≤ ${mi('V')}<sub>m</sub> &nbsp; |${mi('i')}| = √(${mi('i')}<sub>d</sub>² + ${mi('i')}<sub>q</sub>²) ≤ ${mi('I')}<sub>max</sub>`,
  subst: [`<div>la v<sub>max</sub>: i<sub>d</sub> = <b class="cy">${n(M.idv, 0, 'A')}</b>, i<sub>q</sub> = ${n(M.iqv, 0, 'A')} ⇒ |i| = <b>${n(M.Iv, 0, 'A')}</b> ≤ ${n(M.Imax, 0, 'A')}</div>`,
    `<div>v<sub>q</sub> = ${n(M.slVq, 0, 'V')}, v<sub>d</sub> = ${n(M.slVd, 0, 'V')} ⇒ |v| = <b>${n(M.slU, 1, 'V')}</b> = V<sub>m</sub> (la limită)</div>`,
    `<div>prețul: P<sub>Cu</sub> ${n(M.slPCu0, 1)} → <b class="rd">${n(M.slPCu, 1, 'kW')}</b>; câștigul: P<sub>Fe</sub> ${n(M.slPFe0, 1)} → <b class="gr">${n(M.slPFe, 1, 'kW')}</b></div>`],
  res: [stat(M.etaV, 1, '%', 'randament la v<sub>max</sub>', 'md'), stat(M.idminH, 0, 'A', 'i<sub>d</sub> minim pe hartă (n<sub>max</sub>)', 'md')],
  cons: `Viteza maximă se atinge cu <b>|i| = ${n(M.Iv, 0, 'A')}</b>, mult sub limita de ${n(M.Imax, 0, 'A')}.`,
  surse: [M.idv, M.slPCu, M.slVd],
  note: `Slăbirea câmpului: comanda injectează curent negativ pe axa d, care reduce fluxul rezultant ψ + L_d·i_d, deci și tensiunea. La viteza maximă: i_d = ${t(M.idv, 1, 'A')}, i_q = ${t(M.iqv, 1, 'A')}, |i| = ${t(M.Iv, 1, 'A')}, sub I_max = ${t(M.Imax, 1, 'A')}. Pierderile se mută din fier în cupru: P_Cu crește de la ${t(M.slPCu0, 1)} la ${t(M.slPCu, 1, 'kW')}, P_Fe scade de la ${t(M.slPFe0, 1)} la ${t(M.slPFe, 1, 'kW')}. Tensiunea, verificată complet ca în clip: v_q = R_s·i_q + ω_e·(ψ + L_d·i_d) = ${t(M.slVq, 0, 'V')} și v_d = R_s·i_d − ω_e·L_q·i_q = ${t(M.slVd, 0, 'V')}, deci |v| = ${t(M.slU, 1, 'V')}, exact la limita V_m = ${t(M.slVm, 1, 'V')}: punctul de la viteza maximă stă pe limita de tensiune a invertorului. Randamentul la v_max rămâne ${t(M.etaV, 1)} %. Toate cele de mai sus sunt din modelul d-q cvasistatic al etapei 3.`,
});

// ================================================================ 6. SIMULARE
divider(6, 'Simulare', 'Aceleași fișiere de date intră în calculele MATLAB/Python și în patru modele Simulink. GitHub Actions le rulează și le verifică.',
  { img: IMG.mexp, kb: { s0: 1.0, s1: 1.1, kx: '-1.5%', ky: '0%', ox: '60%' } },
  'Simularea: întâi modelele MATLAB ale etapei 3 (bucla de curent, accelerarea), apoi modelele Simscape cu PMSM și PWM real și modelul la nivel de vehicul. Nicio valoare nu se introduce de mână: scripturile parametri_*.m citesc rezultatele etapelor.');
{
  const P = k => PAR[k] ? `${ro(PAR[k][0])} mărimi, ${ro(PAR[k][1])} diferențe` : '—';
  const steps = [['simscape', 'build', 'construirea modelelor Simscape'], ['simscape', 'pornire', 'pornirea cu PWM real'], ['simscape', 'ciclu', 'ciclul P3 scurtat (valori medii)'],
    ['simscape', 'slabire', 'slăbirea câmpului până la 220 km/h'], ['simscape', 'incarcator', 'încărcătorul CC-CV'], ['vehicul', 'cicluri', 'ciclul FTP75'],
    ['vehicul', 'performanta', 'accelerare pe pante 0–30 %'], ['vehicul', 'autonomie', 'ciclul P3 complet']];
  add(6, 'Modelele și verificarea automată', {
    tr: 'wipe',
    html: `<div class="pad"><div class="kick r">C3 · C4 · P4–P6</div><h2 class="r" style="--d:.3s">Patru modele Simulink, verificate la fiecare commit</h2>`
      + `<div style="display:grid;grid-template-columns:1fr 760px;gap:56px;margin-top:40px"><div class="col r" style="--d:.45s">`
      + `<div class="card"><h3>1 · Tracțiune cu PWM real</h3><p class="sm">PMSM Simscape, 3 invertoare + 4 faze DC-DC comutate, pas 1 µs: curenții de fază și ondulațiile.</p></div>`
      + `<div class="card"><h3>2 · Aceeași tracțiune, valori medii</h3><p class="sm">Ciclul P3 scurtat cu frânare recuperativă, rampa cu slăbirea câmpului.</p></div>`
      + `<div class="card"><h3>3 · Încărcătorul CC-CV · 4 · Vehiculul</h3><p class="sm">Powertrain Blockset: FTP75, accelerare pe pante, ciclul P3 complet de ${n(M.aD, 0, 'km')}, cu harta de pierderi a PMSM-ului.</p></div>`
      + `<div class="card"><h3>Calculele etapelor: MATLAB/Octave = Python</h3><p class="sm">etapa 2: ${P('e2')} · etapa 3: ${P('e3')} · etapa 4: ${P('e4')} (toleranță relativă 10⁻⁶)</p></div></div>`
      + `<div class="card r" style="--d:.6s"><div class="kick" style="margin-bottom:14px">GitHub Actions · MATLAB R2023b</div><table class="tb">`
      + steps.map(([f, p, d]) => { const r = ci(f, p); return `<tr><td>${d}</td><td class="n"><span class="chip ${r.st === 'TRECUT' ? 'pass' : r.st === 'EȘUAT' ? 'fail' : 'warn'}">${r.st}</span></td></tr>`; }).join('')
      + `</table><p class="xs" style="margin-top:14px">${STARE && STARE.simscape && STARE.simscape.actual === false ? 'în verificare la versiunea curentă' : 'rezultatele corespund fișierelor actuale'}</p>`
      + `<p class="xs" style="margin-top:22px;padding-top:18px;border-top:1px solid var(--line)">Schemele modelelor nu sunt exportate ca imagini: modelele sunt în simulink/modele/*.slx, se construiesc din scripturi (model_tractiune.m, model_vehicul.m) și se deschid în Simulink.</p></div></div></div>`
      + `<div style="position:absolute;left:120px;bottom:84px"><div class="src">simulink/rezultate/stare_ci.json · etapa*/rezultate/rezultate_matlab.json ↔ rezultate_python.json</div></div>`,
    note: `Două niveluri de simulare. Modelul cu PMSM și comutație arată cum se obțin cuplul și curenții, dar este lent; modelul la nivel de vehicul păstrează aceleași limite și pierderi și rulează ore de ciclu. Modelele se construiesc din scripturi (model_tractiune.m, model_vehicul.m) și citesc datele etapelor prin parametri_tractiune.m și parametri_vehicul.m. GitHub Actions rulează testele pe MATLAB R2023b: ${steps.map(([f, p, d]) => d + ' ' + ci(f, p).st).join(', ')} (commit ${STARE && STARE.simscape && STARE.simscape.commit ? STARE.simscape.commit.slice(0, 7) : '—'}; starea se citește cu python3 simulink/stare_ci.py stare). Calculele etapelor sunt scrise de două ori, în MATLAB/Octave și Python: etapa 2 ${P('e2')}, etapa 3 ${P('e3')}, etapa 4 ${P('e4')}.`,
  });
}
add(6, 'Simulările MATLAB A și B (etapa 3)', {
  tr: 'fade',
  html: `<div class="pad"><div class="kick r">C3 · modelul d-q, RK4</div><h2 class="r" style="--d:.3s">Bucla de curent și accelerarea cu slăbire de câmp</h2>`
    + `<div style="display:grid;grid-template-columns:1fr 1fr;gap:44px;margin-top:36px">`
    + `<div class="col">${figImg('etapa3-tema-motor/figuri/sim_A_curent_foc.png', '--d:.4s;width:100%;height:520px', 'A · treaptă de i<sub>q</sub>* = I<sub>max</sub>')}`
    + `<div class="row r" style="--d:.6s;gap:44px">${stat(M.tau, 3, 'ms', `τ simulat (teoretic ${t(M.tauT, 3)} ms)`, 'md')}${stat(M.TA, 1, 'N·m', 'cuplul atins', 'md')}</div></div>`
    + `<div class="col">${figImg('etapa3-tema-motor/figuri/sim_B_accelerare.png', '--d:.5s;width:100%;height:520px', 'B · accelerare la maxim cu FOC')}`
    + `<div class="row r" style="--d:.7s;gap:44px">${stat(M.tB, 2, 's', '0–100 km/h', 'md')}${stat(M.idB, 0, 'A', 'i<sub>d</sub> minim', 'md')}</div></div></div></div>`
    + `<div style="position:absolute;left:120px;bottom:84px">${src(M.tau, M.tB)}</div>`,
  note: `Simularea A: bucla de curent PI cu compensare pol-zero primește o treaptă la I_max; constanta de timp simulată ${t(M.tau, 3)} ms este cea teoretică (${t(M.tauT, 3)} ms), iar cuplul atinge ${t(M.TA, 1, 'N·m')}. Simularea B: accelerare la maxim cu comanda vectorială și slăbire de câmp, cuplul limitat de aderență: 0–100 km/h în ${t(M.tB, 2, 's')} (P2 dă ${t(M.ta, 2, 's')} fără inerția rotoarelor), 0–200 în ${t(M.t200B, 2, 's')}, i_d coboară până la ${t(M.idB, 0, 'A')}.`,
});
{
  const r = ci('simscape', 'pornire');
  add(6, 'Pornirea cu PWM real (Simscape)', {
    tr: 'wipe',
    html: `<div class="pad"><div class="kick r">Simscape Electrical · PMSM + comutație · pas 1 <span class="nu">µs</span></div><h2 class="r" style="--d:.3s">Pornirea: trei invertoare și patru faze DC-DC comutate</h2>`
      + `<div style="display:grid;grid-template-columns:1080px 1fr;gap:50px;margin-top:32px">${figImg('simulink/rezultate/pmsm_pornire_pwm.png', '--d:.4s;width:1080px;height:784px')}`
      + `<div class="col r" style="--d:.55s"><div>${r.html}</div>${stat(M.iq, 1, 'A', `i<sub>q</sub> măsurat (referința ${t(M.iqr, 1)} A)`, 'md')}${stat(M.id, 1, 'A', 'i<sub>d</sub> (referința 0)', 'md')}`
      + `${stat(M.Tmas, 0, 'N·m', `cuplul măsurat (electric ${t(M.Tel, 0)} N·m)`, 'md')}<p class="sm">U<sub>dc</sub> = ${n(M.UdcP0, 0)}…${n(M.UdcP1, 0, 'V')} · PWM ${n(M.fpI, 0)} / ${n(M.fpD, 0, 'kHz')}</p><div>${verU(M.UdcP1, M.pUpct)}</div>${src(M.iq, M.UdcMot)}</div></div></div>`,
    note: `Primele ${t(M.durP, 2, 's')} cu comutație reală în toate cele trei invertoare și în cele patru faze ale DC-DC-ului. Curentul pe axa q urmărește referința: ${t(M.iq, 1, 'A')} față de ${t(M.iqr, 1, 'A')}, i_d rămâne ${t(M.id, 1, 'A')}, iar tensiunea bus-ului rămâne între ${t(M.UdcP0, 0)} și ${t(M.UdcP1, 0, 'V')}: ${verUt(M.UdcP1, M.pUpct)}. Testul automat cere i_q la cel mult 10 % de referință, i_d aproape de zero și cuplul la cel mult 15 % de cel comandat. Rezultat: ${r.txt}.`,
  });
}
{
  const r = ci('simscape', 'slabire');
  add(6, 'Slăbirea câmpului (Simscape)', {
    tr: 'fade',
    html: `<div class="pad"><div class="kick r">Simscape · PMSM cu valori medii · rampă de viteză impusă</div><h2 class="r" style="--d:.3s">Slăbirea câmpului în modelul Simscape</h2>`
      + `<div style="display:grid;grid-template-columns:760px 1fr;gap:56px;margin-top:28px"><div class="col" style="gap:14px">${figImg('simulink/rezultate/pmsm_slabire_camp.png', '--d:.4s;width:760px;height:720px')}<div class="r" style="--d:.6s">${src(M.sv, M.UdcMot)}</div></div>`
      + `<div class="col r" style="--d:.55s"><div>${r.html}</div><div class="grid2">${stat(M.sv, 1, 'km/h', 'viteza atinsă pe rampă', 'md')}${stat(M.sid, 0, 'A', 'i<sub>d</sub> minim', 'md')}${stat(M.si, 0, 'A', `|i| maxim (limita ${t(M.sImax, 0)} A)`, 'md')}${stat(M.sU1, 0, 'V', `U<sub>dc</sub> maxim (minim ${t(M.sU0, 0)} V)`, 'md rd')}</div>`
      + `<div class="card" style="border-color:rgba(255,90,110,.6);padding:20px 26px">${verU(M.sU1, M.sUpct)}<p class="sm" style="margin-top:12px">Testul trece banda de ±${n(M.bandaU, 0, '%')}, dar vârful iese din domeniul motorului; și pornirea (${n(M.UdcP1, 0, 'V')}) și ciclul (${n(M.cU1, 0, 'V')}) trec de ${n(M.UdcMot, 0, 'V')}, pentru că consemnul este chiar U<sub>dc,max</sub>. În zona de slăbire curenții și tensiunea oscilează tot mai mult (figura). Remediu: consemn sub U<sub>dc,max</sub> sau un motor pentru peste ${n(M.UdcMot, 0, 'V')} (secțiunea 8).</p></div>`
      + `<div class="card" style="border-color:rgba(255,138,61,.5);padding:20px 26px"><p class="sm"><b>Limita testului:</b> rampa acoperă doar începutul zonei de slăbire; slăbirea adâncă până la v<sub>max</sub> (i<sub>d</sub> = ${n(M.idv, 0, 'A')}) este verificată cu modelul d-q al etapei 3 și prin harta din modelul de vehicul. Timpii rampei nu sunt performanța vehiculului.</p></div>`
      + `</div></div></div>`,
    note: `Modelul Simscape cu PMSM, varianta cu valori medii, urmărește o rampă de viteză până la ${t(M.sv, 1, 'km/h')}. Peste viteza de bază comanda produce i_d negativ, până la ${t(M.sid, 0, 'A')}, iar curentul total rămâne sub ${t(M.si, 0, 'A')} din ${t(M.sImax, 0, 'A')}. Rezultat: ${r.txt}. Două lucruri spunem deschis. Primul: în același test bus-ul urcă până la ${t(M.sU1, 0, 'V')}, cu ${t(M.sUpct, 1)} % peste tensiunea maximă a motoarelor din fișa YM720 (${t(M.UdcMot, 0, 'V')}). Criteriul testului este banda de ±${t(M.bandaU, 0)} % în jurul valorii de ${t(M.Udc, 0, 'V')}, deci testul trece, dar vârful iese din domeniul motorului. În figură se vede și cauza: din momentul în care începe slăbirea câmpului, curenții i_d și i_q, tensiunea bus-ului și curentul bateriei oscilează din ce în ce mai mult, iar vârful de tensiune apare la sfârșitul rampei, când cuplul cade brusc. Remediile sunt o buclă de tensiune mai rapidă în DC-DC sau limitarea puterii recuperate. Al doilea: testul acoperă doar începutul zonei de slăbire; slăbirea adâncă până la viteza maximă (i_d = ${t(M.idv, 0, 'A')}) este verificată doar cu modelul cvasistatic al etapei 3 și prin harta de pierderi folosită de modelul de vehicul.`,
  });
}
formula({
  sec: 6, id: 'Pierderi', kick: 'randamentul', titlu: 'Unde se duce puterea',
  prem: 'Un motor de 180 kW care împinge mașina la 50 km/h lucrează la câțiva N·m: cuprul aproape nu se încălzește, dar fierul și frecările rămân.',
  math: `${mi('η')} = ${mi('P')}<sub>2</sub> / (${mi('P')}<sub>2</sub> + <span class="am">${mi('P')}<sub>Cu</sub></span> + <span class="am">${mi('P')}<sub>Fe</sub></span> + <span class="am">${mi('P')}<sub>fv</sub></span>)`,
  subst: [`<div>nominal: ${n(M.nP2, 1)} / (${n(M.nP2, 1)} + ${n(M.nPCu, 1)} + ${n(M.nPFe, 1)} + ${n(M.nPfv, 1)}) = <b class="gr">${n(M.etaN, 2, '%')}</b></div>`,
    `<div>50 km/h (${n(M.T50, 1, 'N·m')}/motor): P<sub>2</sub> = ${n(M.p50P2, 2, 'kW')}, fier ${n(M.p50Fe, 2)} + frecări ${n(M.p50fv, 2, 'kW')} ⇒ <b class="rd">${n(M.eta50, 1, '%')}</b></div>`],
  res: [stat(M.etaMax, 2, '%', `η<sub>max</sub> la ${t(M.nEta, 0)} rot/min, ${t(M.TEta, 0)} N·m`, 'md'), stat(M.eta50, 1, '%', 'la 50 km/h, 3 motoare', 'md')],
  cons: `Aici se pierde rezerva bateriei: la 50 km/h <b>trei motoare mari lucrează aproape în gol</b>.`,
  surse: [M.etaN, M.eta50],
  note: `Randamentul motorului din modelul d-q cu pierderi în cupru, în fier (histerezis și curenți turbionari) și mecanice. În punctul nominal: ${t(M.etaN, 2)} %; maximul hărții este ${t(M.etaMax, 2)} % la ${t(M.nEta, 0, 'rot/min')} și ${t(M.TEta, 0, 'N·m')}. La 50 km/h constant fiecare din cele trei motoare dă doar ${t(M.T50, 1, 'N·m')}, iar randamentul scade la ${t(M.eta50, 1)} %, pentru că pierderile în fier și mecanice nu depind de cuplu. Aceasta este cauza principală a rezervei de energie insuficiente de la secțiunea 7.`,
});
add(6, 'Harta de randament a PMSM', {
  tr: 'wipe',
  html: `<div class="pad"><div class="kick r">Modelul PMSM d-q · grilă 120 × 120 · valori de vârf pe fază</div><h2 class="r" style="--d:.3s">Harta de randament folosită de modelul de vehicul</h2>`
    + `<div style="display:grid;grid-template-columns:960px 1fr;gap:50px;margin-top:30px">${figImg('etapa3-tema-motor/figuri/c3_harta_randament_pmsm.png', '--d:.4s;width:960px;height:770px')}`
    + `<div class="col r" style="--d:.55s">${stat(M.etaN, 2, '%', 'în punctul nominal', 'md')}${stat(M.etaMax, 2, '%', `maxim, la ${t(M.nEta, 0)} rot/min și ${t(M.TEta, 0)} N·m`, 'md')}${stat(M.cota95, 1, '%', 'din anvelopă are η > 95 %', 'md')}`
    + figImg('etapa3-tema-motor/figuri/c3_pierderi_pmsm.png', '--d:.7s;width:100%;height:270px', 'Împărțirea pierderilor')
    + `${src(M.etaMax, M.cota95)}</div></div></div>`,
  note: `Harta se calculează punct cu punct din ecuațiile d-q ale mașinii, cu slăbire de câmp peste viteza de bază (linia din figură). Parametrii de catalog dau anvelopa și punctul nominal; R_s și coeficienții pierderilor în fier și mecanice sunt calibrați astfel încât punctul nominal să aibă 96 % cu împărțirea pierderilor din literatură. Rezultă ${t(M.etaN, 2)} % nominal, maximul ${t(M.etaMax, 2)} %, iar ${t(M.cota95, 1)} % din anvelopă are randament peste 95 %. Aceasta este harta care intră în modelul de vehicul pentru consum și autonomie.`,
});

// ================================================================ 7. REZULTATE
divider(7, 'Prezentarea rezultatelor obținute', 'Performanța, consumul și autonomia măsurate în simulare, comparate cinstit cu cerințele temei.',
  { img: IMG.erou, kb: { s0: 1.0, s1: 1.12, kx: '-2%', ky: '0%', ox: '55%' } },
  'Rezultatele: întâi performanța (accelerare, viteză maximă, pante), apoi consumul pe FTP75 și ciclul P3 complet. La final, cerință cu cerință: ce este îndeplinit și ce nu.',
  '');
{
  const r = ci('vehicul', 'performanta');
  const pante = (VP.d && VP.d.pante_pct) || [];
  const tv = (VP.d && VP.d.t_0_100_s) || [], vv = (VP.d && VP.d.v_max_kmh) || [];
  const vmx = Math.max(...vv, 1);
  add(7, 'Performanța', {
    tr: 'wipe', thumb: U('simulink/rezultate/vehicul_performanta.png'),
    html: `<div class="pad"><div class="kick r">Modelul la nivel de vehicul · Powertrain Blockset</div><h2 class="r" style="--d:.3s">Accelerare și viteză maximă</h2>`
      + `<div class="grid4" style="margin-top:38px">`
      + `<div class="card r" style="--d:.4s">${stat(M.t100, 2, 's', '0–100 km/h (limita de aderență)', 'big')}</div><div class="card r" style="--d:.5s">${stat(M.vmaxS, 1, 'km/h', `viteza maximă (cerut ${t(M.vmax, 1)})`, 'big')}</div>`
      + `<div class="card r" style="--d:.6s">${stat(M.amax, 2, 'm/s²', 'accelerația maximă', 'big')}</div><div class="card r" style="--d:.7s">${stat(M.panta, 1, '%', 'panta maximă la pornire (calcul analitic, limita de aderență)', 'big')}</div></div>`
      + `<div style="display:grid;grid-template-columns:900px 1fr;gap:50px;margin-top:34px">${figImg('simulink/rezultate/vehicul_performanta.png', '--d:.8s;width:900px;height:430px')}`
      + `<div class="col r" style="--d:.9s"><div>${r.html}</div><div class="bars">`
      + pante.map((p, i) => `<div class="b" style="grid-template-columns:110px 1fr 300px"><span>${ro(p)} %</span><div class="tr"><i style="--w:${(vv[i] / vmx * 100).toFixed(1)}%;--d:${(1 + i * .07).toFixed(2)}s"></i></div><span class="val">${ro(vv[i], 0)} km/h · ${ro(tv[i], 2)} s</span></div>`).join('')
      + `</div><p class="xs">Viteza maximă și 0–100 km/h pe pante de 0–30 %.</p>${src(M.t100)}</div></div></div>`,
    note: `Accelerare la maxim cu modelul de vehicul. Pe drum orizontal: 0–100 km/h în ${t(M.t100, 2, 's')} (P2 dă ${t(M.ta, 2, 's')} fără inerția rotoarelor; limita este aderența µ = ${t(M.mua, 1)}), 0–200 în ${t(M.t200, 2, 's')}, viteza maximă ${t(M.vmaxS, 1, 'km/h')}, peste ținta de ${t(M.vmax, 1, 'km/h')}, accelerația maximă ${t(M.amax, 2, 'm/s²')}. Pe pante viteza maximă scade, pentru că puterea limitată se împarte între pantă și rezistențe; panta maximă la pornire este ${t(M.panta, 1)} %. Rezultat: ${r.txt}.`,
  });
}
{
  const r = ci('vehicul', 'cicluri'), r2 = ci('simscape', 'ciclu');
  add(7, 'Consumul: FTP75 și ciclul P3 scurtat', {
    tr: 'fade', thumb: U('simulink/rezultate/vehicul_cicluri.png'),
    html: `<div class="pad"><div class="kick r">Ciclu de conducere impus · regulator PI de viteză (șoferul)</div><h2 class="r" style="--d:.3s">Consumul pe ciclul urban FTP75</h2>`
      + `<div style="display:grid;grid-template-columns:1000px 1fr;gap:50px;margin-top:30px"><div class="col">${figImg('simulink/rezultate/vehicul_cicluri.png', '--d:.4s;width:1000px;height:690px')}<div class="r" style="--d:.6s">${r.html}</div></div>`
      + `<div class="col r" style="--d:.5s">${stat(M.ftp, 1, 'Wh/km', 'consum la baterie, FTP75', 'big')}${stat(M.ftpRec, 1, '%', 'din energie revine prin frânare recuperativă', 'md')}${stat(M.ftpAut, 0, 'km', `autonomie estimată pe FTP75 (cu ${t(M.Wutil, 1)} kWh utilizabili, ${t(M.fUtil, 0)} % din ${t(M.Wreal, 1)} kWh)`, 'md')}`
      + `<div class="card"><div class="kick" style="margin-bottom:8px">Simscape · ciclul P3 scurtat</div><p class="sm">U<sub>dc</sub> = ${n(M.cU0, 1)}…${n(M.cU1, 1, 'V')} · celula ${n(M.cI0, 1)}…${n(M.cI1, 1, 'A')} · ${n(M.cEb, 1, 'Wh')} recuperați la frânare</p><div style="margin-top:10px">${verU(M.cU1, M.cUpct)}</div><div style="margin-top:10px">${r2.html}</div></div>${src(M.ftp, M.cU0, M.UdcMot)}</div></div></div>`,
    note: `Ciclul FTP75 cu regulatorul de viteză care urmărește profilul cu eroare de cel mult ${t(M.ftpErr, 2, 'km/h')}. Consumul la baterie este ${t(M.ftp, 1, 'Wh/km')}; ${t(M.ftpRec, 1)} % din energia descărcată se întoarce prin frânarea recuperativă; autonomia estimată pe acest ciclu este ${t(M.ftpAut, 0, 'km')}, cu ${t(M.Wutil, 1, 'kWh')} utilizabili (${t(M.fUtil, 0)} % din ${t(M.Wreal, 1, 'kWh')}). În modelul Simscape cu PMSM, ciclul P3 scurtat ține bus-ul între ${t(M.cU0, 1)} și ${t(M.cU1, 1, 'V')}, curentul pe celulă între ${t(M.cI0, 1)} și ${t(M.cI1, 1, 'A')} și recuperează ${t(M.cEb, 1, 'Wh')} la frânare; ${verUt(M.cU1, M.cUpct)}. Rezultate: FTP75 ${r.st}, ciclul P3 scurtat ${r2.st}.`,
  });
}
formula({
  sec: 7, id: 'Autonomie', kick: 'autonomia', titlu: 'Energia rămasă la sfârșitul ciclului P3',
  prem: 'La 50 km/h trei motoare cuplate își plătesc tot drumul pierderile de mers în gol; unul singur ajunge.',
  math: `${mi('E')} = ∫${mi('P')}<sub>bat</sub> d${mi('t')} &nbsp; ${mi('f')}<sub>E</sub> = ∫${lim('0', 'SOC')}OCV d${mi('q')} / ∫${lim('0', '1')}OCV d${mi('q')} ≥ <span class="am">${n(M.rez, 0, '%')}</span>`,
  subst: [`<div>3 motoare: <b>${n(M.aE, 1, 'kWh')}</b> ⇒ SOC ${n(M.socA, 1, '%')} ⇒ <i>f</i><sub>E</sub> = <b class="rd">${n(M.aRE, 1, '%')}</b></div>`,
    `<div>1 motor: <b>${n(M.uE, 1, 'kWh')}</b> ⇒ SOC ${n(M.socU, 1, '%')} ⇒ <i>f</i><sub>E</sub> = <b class="rd">${n(M.uRE, 1, '%')}</b></div>`,
    `<div style="font-size:22px">din celule ${n(M.fEtot, 2)} − ${n(M.fE3, 2)} = ${n(M.WcelA, 1, 'kWh')}, la borne ${n(M.aE, 1)}: ${n(M.pierdA, 1, 'kWh')} pierderi interne</div>`],
  res: [stat(M.aRE, 1, '%', 'energie rămasă, 3 motoare', 'md'), stat(M.uRE, 1, '%', 'motoarele nefolosite decuplate', 'md'), `<div class="stat"><span class="chip fail" style="font-size:22px;padding:11px 20px">cerința de ${t(M.rez)} %: NU</span></div>`],
  cons: `Clipul arată aceeași rezervă, cu energiile OCV: ${n(M.fE3, 2)} / ${n(M.fEtot, 2, 'kWh')} = ${n(op((a, b) => a / b * 100, M.fE3, M.fEtot), 1, '%')} și ${n(M.fE1, 2)} / ${n(M.fEtot, 2, 'kWh')} = ${n(op((a, b) => a / b * 100, M.fE1, M.fEtot), 1, '%')}.`,
  surse: [M.aRE, M.uRE, M.Wreal, M.fE3],
  note: `Ciclul P3 complet în modelul de vehicul, cu ${t(M.Paux, 0, 'W')} consum auxiliar: ${t(M.aD, 1, 'km')} la 50 km/h (distanța nominală a ciclului P3 este autonomia declarată medie, ${t(M.aut, 2, 'km')}; simularea se oprește după ${t(M.aD, 2, 'km')}). Cu trei motoare cuplate bateria dă la borne ${t(M.aE, 1, 'kWh')}, iar SOC-ul final este ${t(M.socA, 1)} %. Cerința P3 este însă o rezervă de energie, nu de sarcină: energia rămasă se calculează cu tensiunea de circuit deschis, f = ∫ de la 0 la SOC din OCV dq împărțit la ∫ de la 0 la 1 din OCV dq, pentru că la SOC mic fiecare amper-oră are tensiune mai mică și deci mai puțină energie. Rezultă ${t(M.aRE, 1)} % cu trei motoare și ${t(M.uRE, 1)} % cu un singur motor activ (SOC ${t(M.socU, 1)} %, ${t(M.uE, 1, 'kWh')} la borne). Din celule s-au scos ${t(M.WcelA, 1, 'kWh')}; la borne au ajuns ${t(M.aE, 1, 'kWh')}, diferența fiind pierderile Joule interne ale pachetului. De aceea rezerva nu se calculează ca 1 − ∫P_bat dt / W_bat, care amestecă energia de la borne cu capacitatea nominală; clipul folosește aceeași formulă exactă ca slide-ul, cu energiile OCV: ${t(M.fE3, 2)} din ${t(M.fEtot, 2, 'kWh')} cu trei motoare și ${t(M.fE1, 2)} din ${t(M.fEtot, 2, 'kWh')} cu un singur motor activ. Cerința de ${t(M.rez)} % nu este îndeplinită în niciun caz, deși decuplarea aproape o atinge. Calculul static al etapei 3, fără auxiliare și cu η_DC-DC = 0,98, dădea ${t(M.rez3s, 1)} % / ${t(M.rez1s, 1)} %.`,
});
{
  const ok = (cond) => cond == null ? '<span class="chip warn">—</span>' : cond ? '<span class="chip pass">DA</span>' : '<span class="chip fail">NU</span>';
  const cmp = (a, f) => a.v == null ? null : f(a.v);
  // 0–100 simulat față de P2: „≈ DA” cu abaterea afișată; toleranța este cea a testului CI (simulink/README.md)
  const dT = op((a, b) => a - b, M.t100, M.ta);
  const okT = dT.v == null || M.tolAcc.v == null ? ok(null) : dT.v <= 0 ? ok(true) : Math.abs(dT.v) < M.tolAcc.v ? `<span class="chip pass">≈ DA</span>` : ok(false);
  const rowsB = [
    ['Viteza maximă', `≥ ${n(M.vmax, 1, 'km/h')}`, n(M.vmaxS, 1, 'km/h'), ok(op((a, b) => a >= b, M.vmaxS, M.vmax).v)],
    ['0–100 km/h cu µ<sub>a</sub> = ' + n(M.mua, 1), `≈ ${n(M.ta, 2, 's')} (P2)`, `${n(M.t100, 2, 's')} <span class="mu" style="font-weight:400">(+${n(dT, 2, 's')}; toleranța testului ±${n(M.tolAcc, 1, 's')})</span>`, okT],
    ['0–100 km/h declarat (media vehiculelor)', `${n(M.tadoc, 2, 's')}`, `${n(M.t100, 2, 's')} <span class="mu" style="font-weight:400">(ar cere µ = ${n(M.muNec, 2)})</span>`, ok(op((a, b) => a <= b, M.t100, M.tadoc).v)],
    ['Puterea la ax', `${n(M.Pmax, 1)} / ${n(M.Pnom, 1, 'kW')}`, `${n(M.Psys, 0, 'kW')} vârf`, ok(op((a, b) => a >= b, M.Psys, M.Pmax).v)],
    ['Curentul pe celulă la P<sub>el,max</sub>', `≤ ${n(M.celI, 0, 'A')}`, n(M.Icel, 1, 'A'), ok(op((a, b) => a <= b, M.Icel, M.celI).v)],
    ['Energia rămasă, ciclul P3 (3 motoare)', `≥ ${n(M.rez, 0, '%')}`, n(M.aRE, 1, '%'), ok(op((a, b) => a >= b, M.aRE, M.rez).v)],
    ['Energia rămasă, motoare decuplate', `≥ ${n(M.rez, 0, '%')}`, n(M.uRE, 1, '%'), ok(op((a, b) => a >= b, M.uRE, M.rez).v)],
    ['Frânarea preluată de motoare', '100 %', n(M.cotaRec, 1, '%'), ok(cmp(M.cotaRec, x => x >= 100))],
    ['Rezerva modulului SiC la M<sub>max</sub>', `≤ ${n(M.ImaxSiC, 0, 'A')}`, n(M.Itr, 1, 'A'), ok(op((a, b) => a <= b, M.Itr, M.ImaxSiC).v)],
    ['U<sub>dc</sub> în domeniul motorului (Simscape: pornire / ciclu / slăbire)', `≤ ${n(M.UdcMot, 0, 'V')}`, `${n(M.UdcP1, 0)} / ${n(M.cU1, 0)} / ${n(M.sU1, 0, 'V')}`, ok(op((a, b, c, m) => Math.max(a, b, c) <= m, M.UdcP1, M.cU1, M.sU1, M.UdcMot).v)],
  ];
  add(7, 'Cerință cu cerință', {
    tr: 'wipe',
    html: `<div class="pad"><div class="kick r">Bilanțul temei</div><h2 class="r" style="--d:.3s">Ce este îndeplinit și ce nu</h2>`
      + `<div style="display:grid;grid-template-columns:1180px 1fr;gap:46px;margin-top:14px"><table class="tb sc r" style="--d:.45s"><tr><th>Cerința</th><th class="n">Ținta</th><th class="n">Obținut</th><th class="n"></th></tr>`
      + rowsB.map(r => `<tr><td>${r[0]}</td><td class="n" style="color:var(--ink2);font-weight:400">${r[1]}</td><td class="n">${r[2]}</td><td class="n">${r[3]}</td></tr>`).join('')
      + `</table><div class="col r" style="--d:.6s">`
      + `<div class="card" style="border-color:rgba(255,90,110,.5)"><div class="kick" style="color:var(--rd);margin-bottom:12px">Cauza principală</div><p class="sm">La 50 km/h cele trei motoare mari lucrează aproape în gol: randament ${n(M.eta50, 1, '%')}. Decuplarea a două motoare urcă rezerva la ${n(M.uRE, 1, '%')}.</p></div>`
      + `<div class="card"><div class="kick am" style="margin-bottom:12px">Asumate prin proiect</div><p class="sm">Frâna mecanică preia restul frânării; rezerva SiC se recâștigă cu module în paralel; consemnul bus-ului este chiar U<sub>dc,max</sub> al motorului: se coboară sub el sau se alege un motor pentru tensiune mai mare (secțiunea 8).</p></div>`
      + `<div class="card"><div class="kick" style="margin-bottom:12px">0–100 declarat</div><p class="sm">Cere µ = ${n(M.muNec, 2)}; tema are µ<sub>a</sub> = ${n(M.mua, 1)}, deci ținta realistă este P2.</p></div></div></div></div>`
      + `<div style="position:absolute;left:120px;right:120px;bottom:52px">${src(M.vmaxS, M.aRE, M.Itr, M.cotaRec, M.sU1, M.UdcMot)}</div>`,
    note: `Fiecare cerință comparată cu valoarea obținută, citite din fișierele de rezultate. Viteza maximă este depășită: ${t(M.vmaxS, 1, 'km/h')} față de ${t(M.vmax, 1, 'km/h')}. Accelerarea 0–100 km/h durează ${t(M.t100, 2, 's')} în modelul de vehicul, cu ${t(M.t100pct, 1)} % peste cele ${t(M.ta, 2, 's')} din calculul P2, care nu include inerția rotoarelor; o considerăm îndeplinită cu toleranța testului automat, ±${t(M.tolAcc, 1, 's')} față de P2 (simulink/README.md), pe care o spunem explicit. Valoarea declarată de producători, ${t(M.tadoc, 2, 's')}, nu este atinsă: ea ar cere o aderență µ = ${t(M.muNec, 2)}, peste cea a temei. Curentul pe celulă rămâne sub limita fișei. Nu sunt îndeplinite: rezerva de energie pe ciclul P3, ${t(M.aRE, 1)} % cu trei motoare și ${t(M.uRE, 1)} % cu motoarele decuplate, sub ${t(M.rez)} %; frânarea recuperativă preia ${t(M.cotaRec, 1)} %, restul este frâna mecanică; tranzistorul SiC la cuplul maxim (${t(M.Itr, 1, 'A')}) depășește rezerva de 20 %; în toate cele trei teste Simscape bus-ul trece de maximul de ${t(M.UdcMot, 0, 'V')} al motorului: ${t(M.UdcP1, 0, 'V')} la pornire, ${t(M.cU1, 0, 'V')} pe ciclu și ${t(M.sU1, 0, 'V')} la slăbirea câmpului, pentru că consemnul de ${t(M.Udc, 0, 'V')} este chiar această limită. Le spunem deschis și le tratăm în secțiunea 8.`,
  });
}

// ================================================================ 8. OPTIMIZĂRI ȘI CONCLUZII
divider(8, 'Optimizări posibile și concluzii', 'Ce am schimba, cuantificat cu aceleași date, și ce rămâne din proiect.',
  { img: IMG.c1, video: VID.turn, cycle: true, kb: { s0: 1.12, s1: 1.0, kx: '1%', ky: '0%', ox: '62%', oy: '58%' } },
  'Optimizările rezultă direct din rezultate: rezerva de energie, accelerarea limitată de aderență, rezerva modulului SiC, raportul reductorului. Camera revine la mașina din deschidere.',
  '');
{
  const items = [
    ['Decuplarea motoarelor nefolosite', 'gr', `La 50 km/h ajunge un motor. Simulink: energia rămasă crește de la ${n(M.aRE, 1, '%')} la ${n(M.uRE, 1, '%')} (consum −${n(M.consRed, 0, '%')}: ${n(M.aC, 0)} → ${n(M.uC, 0, 'Wh/km')}); calculul static: ${n(M.rez3s, 1)} → ${n(M.rez1s, 1, '%')}. Aproape de ${n(M.rez, 0, '%')}, încă nu peste.`],
    ['Restul până la 30 %', 'cy', `Consumul auxiliar (${n(M.Paux, 0, 'W')}) și pierderile în fier la cuplu mic: pierderi în fier reduse pe motorul față (tole mai subțiri). Nu un motor față mai mic: el limitează deja frânarea recuperativă (06).`],
    ['Aderența anvelopelor', 'am', `µ<sub>a</sub> = ${n(M.mua, 1)} limitează 0–100 la ${n(M.ta, 2, 's')}. Peste µ ≈ ${n(M.muLim, 2)} limita devine cuplul motoarelor (${n(M.Fmot, 1, 'kN')} la roți): 0–100 ≈ ${n(M.tmu, 2, 's')}. Cele ${n(M.tadoc, 2, 's')} declarate cer și motoare mai puternice.`],
    ['Electronica de putere', 'rd', `SiC: ${n(M.Itr, 1, 'A')} > ${n(M.ImaxSiC, 0, 'A')}; două module în paralel pe fază readuc rezerva. Bus: consemnul ${n(M.Udc, 0, 'V')} = U<sub>dc,max</sub>; consemn ≤ ${n(M.Uref, 0, 'V')} (V<sub>m</sub> și turațiile de bază recalculate) sau un motor pentru peste ${n(M.UdcMot, 0, 'V')}.`],
    ['Raportul reductorului', 'cy', `YM720 (${n(M.nmax, 0, 'rot/min')}) impune 1:${n(M.krd)}. Un motor mai rapid cu raport mai mare dă același cuplu la roată cu un motor mai mic și mai ușor.`],
    ['Frânarea recuperativă', 'gr', `Motoarele preiau ${n(M.cotaRec, 1, '%')}. Față: cuplul motorului (${n(M.FfFr, 1, 'kN')} din ${n(M.FfAd, 1, 'kN')} permiși, ${n(M.TgF, 0, 'N·m')}); spate: aderența (${n(M.FsFr, 1, 'kN')}, ${n(M.TgS, 0, 'N·m')}/motor). Remediu: un motor față mai puternic sau două motoare față.`],
  ];
  add(8, 'Optimizări posibile', {
    tr: 'wipe',
    html: `<div class="pad"><div class="kick r">Cuantificate cu datele proiectului</div><h2 class="r" style="--d:.3s">Optimizări posibile</h2>`
      + `<div class="grid3" style="margin-top:40px">` + items.map((it, i) => `<div class="card r" style="--d:${(0.4 + i * 0.1).toFixed(1)}s;min-height:330px"><div class="kick ${it[1] === 'am' ? 'am' : ''}" style="color:var(--${it[1]})">${String(i + 1).padStart(2, '0')}</div><h3 style="margin:12px 0 14px">${it[0]}</h3><p class="sm">${it[2]}</p></div>`).join('')
      + `</div></div><div style="position:absolute;left:120px;bottom:84px">${src(M.uRE, M.rez1s, M.tmu, M.Itr, M.sU1, M.UdcMot, M.TgF)}</div>`,
    note: `Șase direcții, toate cu numere din proiect. Prima și cea mai importantă: decuplarea motoarelor nefolosite. La viteză constantă mică un singur motor ajunge; celelalte două, decuplate, nu mai au pierderi de mers în gol. În Simulink consumul scade de la ${t(M.aC, 1, 'Wh/km')} la ${t(M.uC, 1, 'Wh/km')}, cu ${t(M.consRed, 1)} %, iar energia rămasă crește de la ${t(M.aRE, 1)} % la ${t(M.uRE, 1)} %: aproape, dar tot sub ${t(M.rez)} %. Restul trebuie căutat în consumul auxiliar de ${t(M.Paux, 0, 'W')} și în pierderile în fier la cuplu mic. Accelerarea este limitată de aderență la µ_a = ${t(M.mua, 1)}; peste µ ≈ ${t(M.muLim, 2)} limita devine cuplul motoarelor, ${t(M.Fmot, 1, 'kN')} la roți, iar 0–100 nu coboară sub ≈ ${t(M.tmu, 2, 's')}. Rezerva modulului SiC se recâștigă cu module în paralel pe fază. Tensiunea bus-ului: consemnul de ${t(M.Udc, 0, 'V')} este chiar tensiunea maximă a motorului, iar vârfurile simulate ajung la ${t(M.UdcP1, 0, 'V')} (pornire), ${t(M.cU1, 0, 'V')} (ciclu) și ${t(M.sU1, 0, 'V')} (slăbire). Remediul real este un consemn sub U_dc,max, de exemplu ${t(M.Uref, 0, 'V')}, cu V_m și turațiile de bază recalculate, sau un motor dimensionat pentru peste ${t(M.UdcMot, 0, 'V')}; o buclă de tensiune DC-DC mai rapidă doar micșorează vârful. Frânarea recuperativă: pe față limita este cuplul motorului (${t(M.TgF, 0, 'N·m')} generator), pe spate aderența (${t(M.TgS, 0, 'N·m')} pe motor); un motor față mai puternic sau două motoare față ar crește partea recuperată. Raportul reductorului rezultă din turația maximă a motorului ales.`,
  });
}
add(8, 'Concluzii', {
  tr: 'fade', thumb: U(IMG.prof),
  html: bg({ img: IMG.prof, kb: { s0: 1.05, s1: 1.12, kx: '-1%', ky: '0%', ox: '75%' }, shade: ['l', 'dim'] })
    + `<div class="pad"><div class="kick r">Concluzii</div><h2 class="r" style="--d:.3s">Ce am obținut</h2>`
    + `<div class="grid4" style="margin-top:40px">`
    + `<div class="card r" style="--d:.4s">${stat(M.vmaxS, 1, 'km/h', 'viteza maximă simulată', 'big')}</div><div class="card r" style="--d:.5s">${stat(M.t100, 2, 's', '0–100 km/h (aderență)', 'big')}</div>`
    + `<div class="card r" style="--d:.6s">${stat(M.ftp, 1, 'Wh/km', 'consum FTP75', 'big')}</div><div class="card r" style="--d:.7s;border-color:rgba(255,90,110,.5)">${stat(M.aRE, 1, '%', `energie rămasă P3 (cerut ${t(M.rez)} %)`, 'big rd')}</div></div>`
    + `<ul class="r" style="--d:.9s;margin-top:48px;max-width:1640px;padding-left:30px;display:flex;flex-direction:column;gap:18px;font-size:29px;color:var(--ink2)">`
    + `<li>Vehiculul mediu (${n(M.masa, 1, 'kg')}) cere ${n(M.Pmax, 1, 'kW')} la axele motoarelor la accelerare (${n(M.Prmax, 1, 'kW')} la roți, limita aderenței) și ${n(M.Pnom, 1, 'kW')} la ${n(M.vmax, 1, 'km/h')}.</li>`
    + `<li>${n(M.N)} × ${s_(M.motNume)} cu planetar 1:${n(M.krd)}, baterie ${n(M.Ns)}s${n(M.Np)}p de ${n(M.Wreal, 1, 'kWh')}, DC-DC SiC cu ${n(M.nf)} faze la ${n(M.Udc, 0, 'V')}: componente reale, cu fișe tehnice.</li>`
    + `<li>Modelul PMSM d-q cu slăbire de câmp, Simscape cu PWM real și modelul de vehicul folosesc aceleași date, fără valori introduse de mână.</li>`
    + `<li>Consemnul bus-ului (${n(M.Udc, 0, 'V')}) este chiar maximul motorului: vârfurile simulate ajung la <b class="rd">${n(M.UdcP1, 0)} / ${n(M.cU1, 0)} / ${n(M.sU1, 0, 'V')}</b> (pornire / ciclu / slăbire).</li>`
    + `<li><b class="rd">Cerința de ${n(M.rez, 0, '%')} energie rămasă nu este îndeplinită</b>: ${n(M.aRE, 1, '%')} cu 3 motoare, ${n(M.uRE, 1, '%')} cu motoarele decuplate.</li></ul></div>`,
  note: `Concluziile urmează cele opt secțiuni. Performanța cerută este atinsă: ${t(M.vmaxS, 1, 'km/h')}, 0–100 în ${t(M.t100, 2, 's')}, limitat de aderență. Componentele sunt reale. Modelele folosesc aceleași fișiere de date, iar calculele sunt verificate de două ori (MATLAB/Octave și Python) și rulate automat în GitHub Actions. Cerința de energie rămasă de ${t(M.rez)} % pe ciclul P3 nu este îndeplinită: ${t(M.aRE, 1)} % cu trei motoare, ${t(M.uRE, 1)} % cu motoarele nefolosite decuplate. Am arătat de ce și ce am schimba.`,
});
add(8, 'Mulțumiri și surse', {
  tr: 'iris', cls: 'lb', thumb: U(IMG.erou),
  html: bg({ img: IMG.erou, video: null, kb: { s0: 1.0, s1: 1.1, kx: '-2%', ky: '0%', ox: '55%', kbt: '30s' }, sweep: true, shade: ['l', 'vig'], credit: false })
    + `<div style="position:absolute;left:120px;top:210px;width:820px;z-index:6;text-shadow:0 2px 18px rgba(0,0,0,.9)"><div class="kick r">Vă mulțumim</div><h1 class="r" style="--d:.4s;margin-top:20px">Întrebări?</h1>`
    + `<div class="col r" style="--d:.8s;margin-top:50px;gap:14px;font-size:21px;color:var(--ink2)">`
    + `<div><b>Model 3D:</b> Mercedes-AMG GT 4-Door Coupé (X290) — model 3D de ZapupaNekra, <a href="https://sketchfab.com" target="_blank" rel="noopener">Sketchfab</a>, licența <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Grupul de propulsie electric (motoare, reductoare, invertoare, DC-DC, pachet) este modelat în acest proiect. În scenele cu mașina el este scalat ${n(M.scara, 2)}: caroseria disponibilă este X290 cu motor termic (ampatament ${n(M.ampX290, 0, 'mm')}), nu GT 4-door electric (${n(M.ampEV, 0, 'mm')}).</div>`
    + `<div><b>Randări:</b> Blender 4.2 (Cycles), scripturile din media/blender. <b>Formule animate:</b> Remotion, media/formule. <b>Figuri interactive:</b> design/.</div>`
    + `<div><b>Date:</b> etapa2-calcule, etapa3-tema-motor, etapa4-convertoare (MATLAB/Octave + Python), simulink/rezultate (GitHub Actions).</div>`
    + `<div class="xs">Numele Mercedes-AMG și AMG GT sunt folosite doar descriptiv, pentru clasa vehiculului de referință; proiectul nu este afiliat producătorului. Sigla vizibilă pe caroserie face parte din modelul 3D. Fonturi: Inter (OFL), KaTeX (OFL).</div></div></div>`,
  note: 'Mulțumim. Creditele: caroseria 3D este modelul X290 al lui ZapupaNekra de pe Sketchfab, sub licența CC BY; tot grupul de propulsie electric din randări este construit în acest proiect, din aceleași cote ca figurile interactive. Randările sunt făcute cu Blender, formulele animate cu Remotion, iar toate numerele din prezentare sunt citite din fișierele de rezultate la generarea prezentării (prezentare/web/build.mjs).',
});

// ---------------------------------------------------------------- notele complete ale secțiunilor scurte
// (fiecare secțiune P12 este prezentată de un student, ~5 min; aici se completează explicațiile orale)
const EXTRA = {
  'Deschidere': `Ce urmează: întâi tema, adică ce trebuie să poată face mașina; apoi documentarea și cele trei forțe care dimensionează totul (aerul, aderența, tracțiunea); apoi componentele alese din cataloage reale, schema bloc, simulările și, la final, rezultatele comparate cinstit cu cerințele. Proiectul are patru etape de calcul, fiecare scrisă de două ori, în MATLAB/Octave și în Python, cu rezultate identice, plus patru modele Simulink verificate automat. Toate cifrele de pe diapozitive vin din fișierele acestor etape. Vehiculul de referință este noul AMG GT 4-door electric, cu ampatament de ${t(M.ampEV, 0, 'mm')}; caroseria 3D din randări este însă generația X290 cu motor termic, cu ampatament de ${t(M.ampX290, 0, 'mm')}, singura disponibilă cu licență liberă. De aceea în scenele cu mașina grupul de propulsie este scalat ${t(M.scara, 2)}; componentele proiectate și figurile interactive au dimensiunile reale.`,
  'Date de identificare': `Pe scurt, cine a făcut ce: fiecare student a lucrat la o parte a proiectului și o prezintă în secțiunea lui. Prima secțiune este introducerea; a doua tema de proiectare; a treia documentarea și relațiile de calcul; a patra alegerea componentelor (bateria, motorul, reductorul, convertoarele); a cincea schema bloc; a șasea simulările; a șaptea rezultatele; a opta optimizările și concluziile. Pe fiecare diapozitiv cu cifre, în colțul de jos, este fișierul din care vin valorile; dacă cineva întreabă de unde vine o cifră, răspunsul este acolo. Proiectul nu folosește date secrete ale producătorului: motorul, celula și modulul SiC sunt produse de catalog, cu fișe tehnice publice, iar acolo unde fișa nu dă o valoare (de exemplu parametrii electrici ai motorului) spunem explicit că este o ipoteză și cum am verificat-o.`,
  'Tema de proiectare': `Tema răspunde la trei întrebări. Câtă putere trebuie: ${t(M.Pmax, 1, 'kW')} la axele motoarelor (${t(M.Prmax, 1, 'kW')} la roți, limita aderenței) la accelerare și ${t(M.Pnom, 1, 'kW')} la viteza maximă de ${t(M.vmax, 1, 'km/h')}. Câtă forță și cuplu la roți: cât permite aderența, ${t(M.Fa, 0, 'N')} pentru vehiculul mediu de ${t(M.masa, 1, 'kg')}. Câtă energie: cât cere ciclul P3 cu rezerva de ${t(M.rez)} %, adică ${t(M.Wbat, 1, 'kWh')}. Din aceste trei cifre rezultă motoarele, reductorul și bateria. Cifrele vin din calculele P2 și P3 ale etapei 2, iar forma tabelului este cea cerută de P4.`,
  'Tema P4': `Citim tabelul rând cu rând. Pe motor avem ${t(M.Pn, 0, 'kW')} nominal și ${t(M.Pm, 0, 'kW')} vârf, deci ${t(M.Psys, 0, 'kW')} pentru cele ${t(M.N)} motoare: mai mult decât cei ${t(M.Pmax, 1, 'kW')} la axele motoarelor (${t(M.Prmax, 1, 'kW')} la roți) pe care îi permite aderența, de aceea comanda limitează puterea fiecărui motor la ${t(M.Plim, 1, 'kW')}. Cuplul maxim de ${t(M.Mm, 0, 'N·m')} pe motor, înmulțit cu raportul ${t(M.krd)} al reductorului, dă la roată ${t(M.Troata, 0, 'N·m')} pe motor. Turația maximă de ${t(M.nmax, 0, 'rot/min')} limitează raportul: la ${t(M.vmax, 1, 'km/h')} motorul are ${t(M.nmvmax, 0, 'rot/min')}. Tensiunea circuitului intermediar, ${t(M.Udc, 0, 'V')}, este ținută constantă de DC-DC, oricare ar fi starea de încărcare a bateriei. Bateria are ${t(M.Ns)} celule în serie și ${t(M.Np)} în paralel, ${t(M.Winst, 1, 'kWh')} instalați față de ${t(M.Wnec, 1, 'kWh')} necesari. Partea din dreapta jos este vehiculul văzut de la roți: puterea și cuplul nominale la viteza maximă, ${t(M.Prn, 1, 'kW')} și ${t(M.Mrn, 0, 'N·m')} la ${t(M.nrn, 0, 'rot/min')} ale roții, iar cele maxime la accelerarea limitată de aderență, ${t(M.Prmax, 1, 'kW')} și ${t(M.Mrmax, 0, 'N·m')}. Acestea sunt cerințele; tot restul proiectului verifică dacă motoarele, reductoarele și bateria le pot acoperi.`,
  'Vehiculul de calcul': `De ce media și nu o mașină anume: producătorii publică date diferite și uneori optimiste, iar cerința P12 este să proiectăm pentru clasa de performanță. Coeficientul aerodinamic ${t(M.Cx, 4)} și aria frontală ${t(M.S, 2, 'm²')} decid puterea la viteză mare; masa de ${t(M.masa, 1, 'kg')} decide forța la accelerare. Dintre ipotezele cursului, cea mai importantă este aderența µ_a = ${t(M.mua, 1)}: ea limitează accelerația, iar consecințele se văd până la rezultate. Densitatea aerului la 0 °C și coeficientul de rulare ${t(M.muf, 3)} sunt acoperitoare, adică dau puteri puțin mai mari decât în realitate.`,
  'Documentarea tehnică preparatorie': `În această secțiune construim relațiile de calcul. Pornim de la registrul celor ${VEH.length} vehicule, apoi trei formule, fiecare cu un clip scurt care arată fizica din spatele ei, urmate de valorile proiectului.`,
  'Registrul vehiculelor': `Pentru fiecare vehicul registrul are puterea, viteza maximă, accelerația, masa, cuplul, bateria, autonomia și ciclul de omologare (${esc(CICLURI)}), coeficientul aerodinamic și anvelopele. Media lor devine vehiculul de calcul. Media autonomiei folosește numai valorile WLTP; ${NUME_EXCL || '—'} (${CICL_EXCL || '—'}) sunt excluse, pentru că ciclul chinezesc dă autonomii mai mari.`,
  'Aerul crește cu pătratul vitezei': `Clipul arată de ce: dublând viteza, forța crește de patru ori, iar puterea de opt ori.`,
  'Roata nu poate împinge mai mult decât o ține drumul': `Clipul arată roata care patinează când forța depășește aderența; de aici vine limita de ${t(M.Fa, 0, 'N')} folosită peste tot în proiect. Diferența dintre ${t(M.ta, 2, 's')} și ${t(M.tadoc, 2, 's')} nu este o greșeală de calcul: producătorii măsoară pe asfalt pregătit și cu anvelope de performanță, cu aderență mult peste ipoteza cursului.`,
  'Forța de tracțiune și cele două puteri': `Cele două puncte de funcționare, accelerarea și viteza maximă, sunt cele pe care le vom regăsi în harta de randament și în simulări.`,
  'Energia ciclului P3': `Ciclul P3 este ciclul de calcul al cursului pentru baterie: o accelerare, un palier lung la 50 km/h și o frânare. Este simplu, dar arată bine problema mașinilor cu motoare mari: la viteză mică motoarele lucrează departe de punctul lor bun. Energia mecanică pe tot ciclul este mică pentru că viteza e mică; problema apare la împărțirea la randament: dacă randamentul real e mai mic decât ${t(M.etaP3, 1)}, energia scoasă din baterie crește și rezerva scade.`,
  'Schema bloc a acționării': `În această secțiune urmărim energia de la celulă la roată: întâi schema bloc desenată din datele proiectului, apoi figura interactivă a grupului de propulsie și două formule care explică de ce este nevoie de slăbirea câmpului.`,
  'Schema bloc': `Fiecare bloc din schemă are un calcul în etape și un bloc în modelele Simulink: bateria cu celulele P50B, DC-DC-ul cu ${t(M.nf)} faze, cele trei invertoare SiC, cele trei PMSM cu comandă vectorială și reductoarele. Săgețile albastre sunt energie electrică, cele portocalii energie mecanică.`,
  'Grupul de propulsie (figură interactivă)': `Figura se poate comanda în timpul prezentării: regimul de tracțiune arată energia care pleacă din pachet spre cele trei unități, regimul de frânare o arată întorcându-se, iar regimul de încărcare arată încărcătorul de bord. Merită arătat fiecare regim câteva secunde.`,
  'Optimizări posibile și concluzii': `Rezultatele au arătat ce merge și ce nu. În această ultimă secțiune spunem ce am schimba, cu cifre din aceleași fișiere, și ce rămâne din proiect. Cele mai importante două probleme sunt rezerva de energie pe ciclul P3, ${t(M.aRE, 1)} % față de ${t(M.rez)} %, și tensiunea bus-ului: consemnul de ${t(M.Udc, 0, 'V')} este chiar maximul motorului, iar vârfurile simulate ajung la ${t(M.sU1, 0, 'V')}.`,
  'Optimizări posibile': `Pe rând. Unu: decuplarea motoarelor nefolosite este cea mai ieftină soluție, pentru că motoarele există deja; costul este un cuplaj sau un ambreiaj pe fiecare unitate. Doi: consumul auxiliar de ${t(M.Paux, 0, 'W')} contează mult la 50 km/h, pentru că ciclul durează ore. Trei: aderența anvelopelor. µ ≈ ${t(M.muGT, 2)} este valoarea cerută de GT 63 pentru accelerația lui declarată, nu de media declarată (aceea cere ${t(M.muNec, 2)}). Peste µ ≈ ${t(M.muLim, 2)} nu mai aderența limitează, ci cuplul motoarelor (${t(M.Fmot, 1, 'kN')} la roți), deci cu anvelope de performanță aceleași motoare dau 0–100 în ≈ ${t(M.tmu, 2, 's')}, nu în ${t(M.tmuAd, 2, 's')} cât ar permite doar aderența; valoarea declarată cere și motoare mai puternice. Patru: electronica de putere, unde rezerva de curent a modulului SiC și vârful de tensiune al bus-ului se rezolvă fără să schimbăm motoarele. Cinci: raportul reductorului, legat de turația maximă a motorului. Șase: frânarea recuperativă. Pe puntea față limita este cuplul motorului (${t(M.FfFr, 1, 'kN')} din ${t(M.FfAd, 1, 'kN')} permiși de aderență), pe spate aderența (${t(M.FsFr, 1, 'kN')}); un motor față mai puternic sau două motoare față ar recupera mai mult.`,
  'Concluzii': `Ce rămâne din proiect: un lanț de calcul complet, de la documentare la simulare, în care fiecare cifră se poate urmări până la fișierul ei, verificat de două ori și rulat automat. Performanța este atinsă, cu componente reale. Cerința de energie nu este atinsă și am arătat exact de ce: pierderile de mers în gol ale celor trei motoare mari la viteză mică.`,
  'Mulțumiri și surse': `Întrebări probabile. De ce trei motoare și nu două: nu puterea este limita, pentru că două motoare de ${t(M.Pm, 0, 'kW')} dau ${t(op(x => 2 * x, M.Pm), 0, 'kW')}, peste cei ${t(M.Pmax, 1, 'kW')} ceruți la axele motoarelor (${t(M.Prmax, 1, 'kW')} la roți). Limita este cuplul: două motoare dau la roți 2 × ${t(M.Troata, 0, 'N·m')} = ${t(op(x => 2 * x, M.Troata), 0, 'N·m')}, sub cei ${t(M.Mnec, 1, 'N·m')} necesari ca accelerarea să ajungă la limita de aderență; trei dau ${t(M.Mrdisp, 0, 'N·m')}. De ce bus de ${t(M.Udc, 0, 'V')}: la aceeași putere curentul este pe jumătate față de 400 V, deci pierderile în cabluri, bare și conectoare sunt de ${t(M.kCu400)} ori mai mici; în celule pierderile nu depind de tensiune (${t(M.PJ, 1, 'kW')} în ambele cazuri). De ce rezerva nu este atinsă: randamentul motoarelor la 50 km/h, ${t(M.eta50, 1)} % cu trei motoare. De ce pachetul din mașină este scalat: caroseria 3D disponibilă este X290, cu ampatament mai mic decât al mașinii electrice.`,
};
SL.forEach(sl => { if (EXTRA[sl.titlu]) sl.note = (sl.note ? sl.note + ' ' : '') + EXTRA[sl.titlu]; });
const extraNefolosite = Object.keys(EXTRA).filter(k => !SL.some(sl => sl.titlu === k));
if (extraNefolosite.length) AVERT.push('note suplimentare fără diapozitiv: ' + extraNefolosite.join(', '));

// ---------------------------------------------------------------- durata estimată, din note (nu un „~5 min” fix)
// 130 de cuvinte pe minut; pe un diapozitiv cu clip, cel puțin durata clipului
const CUV_MIN = 130;
const durClip = rel => { try { return parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', rd(rel)], { encoding: 'utf8' })) || 0; } catch (e) { return 0; } };
const cuvinte = s => String(s || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
SL.forEach(s => {
  const m = /data-src="\.\.\/\.\.\/(media\/formule\/out\/[^"]+\.mp4)"/.exec(s.html || '');
  s.sec_s = Math.max(cuvinte(s.note) / CUV_MIN * 60, m ? durClip(m[1]) : 0);
});
// ---------------------------------------------------------------- structura prezentării (acum se cunosc numerele)
const SECTIUNI = SECT.map(([nr, titlu]) => {
  const idx = SL.map((s, i) => [s, i]).filter(([s]) => s.sec === nr).map(([, i]) => i);
  return { nr, titlu, start: idx[0], n: idx.length };
});
{
  const thumbs = [IMG.c1, IMG.c2, IMG.xr, IMG.c3, IMG.c4, IMG.mexp, IMG.erou, IMG.prof];
  const S = SL[STRUCT];
  S.thumb = null;
  S.note = `Prezentarea urmează structura cerută în P12, în opt secțiuni, fiecare deschisă de un diapozitiv de separare cu numele celui care prezintă. `
    + SECTIUNI.map(x => `Secțiunea ${x.nr}, ${x.titlu}, are ${x.n} diapozitive`).join('; ') + `. Total: ${SL.length} diapozitive. `
    + `Durata fiecărei secțiuni scrisă pe carduri este calculată de generator din notele prezentatorului (${CUV_MIN} de cuvinte pe minut, iar pe diapozitivele cu clip cel puțin durata clipului), nu este o cifră fixă. `
    + `Imaginile urmăresc un singur drum al camerei: mașina vopsită, scanarea X-ray, scheletul fără caroserie, vederea explodată, apoi fiecare componentă de aproape, iar la final mașina din nou. `
    + `Toate numerele de pe diapozitive sunt citite din fișierele de rezultate ale etapelor la generarea prezentării; dacă o valoare lipsește, apare o liniuță și numele fișierului din care trebuie să vină. Navigare: săgețile sau spațiul, N pentru note, O pentru toate diapozitivele, F pentru ecran complet.`;
  S.sec_s = cuvinte(S.note) / CUV_MIN * 60;
  SECTIUNI.forEach(x => { x.min = SL.slice(x.start, x.start + x.n).reduce((a, sl) => a + (sl.sec_s || 0), 0) / 60; });
  const fmin = m => ro(Math.max(0.5, Math.round(m * 2) / 2), Math.round(m * 2) % 2 ? 1 : 0);
  S.html = `<div class="pad"><div class="kick r">P12 · structura prezentării</div><h2 class="r" style="--d:.3s">Opt secțiuni, un singur film</h2>`
    + `<div class="grid4" style="margin-top:32px;gap:22px">`
    + SECTIUNI.map((s, i) => `<div class="card r" style="--d:${(0.35 + i * 0.08).toFixed(2)}s;padding:0;overflow:hidden"><div style="height:140px;background:url('${U(thumbs[i])}') center/cover"></div>`
      + `<div style="padding:16px 22px 20px"><div class="kick" style="letter-spacing:.14em;white-space:nowrap">${String(s.nr).padStart(2, '0')} · diap. ${s.start + 1}–${s.start + s.n}</div><h3 style="font-size:27px;margin:10px 0 8px;min-height:62px">${s.titlu}</h3>`
      + `<div class="xs">Prezintă: <span class="ph">[Nume Prenume]</span><br><span style="white-space:nowrap">≈ ${fmin(s.min)} min, după notele prezentatorului</span></div></div></div>`).join('')
    + `</div></div>`
    + credLine(true);
}

// ---------------------------------------------------------------- cadrele-afiș ale clipurilor (posters/*.jpg)
try {
  execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
  fs.mkdirSync(path.join(AICI, 'posters'), { recursive: true });
  for (const id of ['Aer', 'Aderenta', 'Tractiune', 'Baterie', 'Reductor', 'Cuplu', 'Tensiune', 'Slabire', 'Pierderi', 'Autonomie']) {
    const vid = rd('media/formule/out', id + '.mp4'), out = path.join(AICI, 'posters', id + '.jpg');
    if (!fs.existsSync(vid)) continue;
    if (fs.existsSync(out) && fs.statSync(out).mtimeMs >= fs.statSync(vid).mtimeMs) continue;
    const dur = parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', vid], { encoding: 'utf8' }));
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', String(Math.max(0, dur - 1.2)), '-i', vid, '-frames:v', '1', '-vf', 'scale=1280:-1', '-q:v', '4', out]);
  }
} catch (e) { AVERT.push('ffmpeg indisponibil: cadrele-afiș existente din posters/ rămân neschimbate'); }

// ---------------------------------------------------------------- pagina
const meta = {
  sectiuni: SECTIUNI,
  slides: SL.map(s => ({ sec: s.sec, titlu: s.titlu.replace(/<[^>]+>/g, ''), note: esc(s.note), thumb: s.thumb })),
  generat: new Date().toISOString(), lipsa: [...new Set(LIPSA)],
};
const html = `<!doctype html>
<html lang="ro">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Acționarea electrică AMG GT 4-door — CCA</title>
<meta name="description" content="Prezentarea de susținere (P12) a proiectului CCA: 3 × YASA YM720 PMSM, 800 V, baterie Molicel P50B 190s31p. Generată de prezentare/web/build.mjs din fișierele de rezultate.">
<link rel="stylesheet" href="vendor/fonturi.css">
<link rel="stylesheet" href="deck.css">
</head>
<body>
<!-- GENERAT de prezentare/web/build.mjs la ${meta.generat}. Nu editați: modificați build.mjs și rulați din nou. -->
<div id="stage">
${SL.map((s, i) => `<section class="slide ${s.cls}" id="s${i + 1}" data-sec="${s.sec}" data-tr="${s.tr}"${s.trb ? ` data-trb="${s.trb}"` : ''} aria-label="${esc(s.titlu)}">\n${s.html}\n</section>`).join('\n')}
<div id="fx-flash"></div><div id="fx-beam"></div><div id="fx-bars"><i></i><i></i></div>
</div>
<div id="vig"></div><div id="grain"></div>
<div id="prog"></div><div id="notes"></div><div id="ov"></div><div id="hint"></div>
<script id="meta" type="application/json">${JSON.stringify(meta).replace(/</g, '\\u003c')}</script>
<script src="deck.js"></script>
</body>
</html>
`;
// fonturile încorporate (data: URI) — funcționează și din file://
{
  const sursa = fs.readFileSync(path.join(AICI, 'vendor/fonturi.src.css'), 'utf8');
  const css = sursa.replace(/url\((vendor\/fonts\/[^)]+\.woff2)\)/g, (_, rel) =>
    `url(data:font/woff2;base64,${fs.readFileSync(path.join(AICI, rel)).toString('base64')})`);
  fs.writeFileSync(path.join(AICI, 'vendor/fonturi.css'), '/* GENERAT de build.mjs din vendor/fonturi.src.css — nu editați */\n' + css);
}
fs.writeFileSync(path.join(AICI, 'index.html'), html);

console.log(`index.html: ${SL.length} diapozitive în ${SECTIUNI.length} secțiuni`);
SECTIUNI.forEach(s => console.log(`  ${s.nr}. ${s.titlu}: ${s.n} (de la ${s.start + 1})`));
SECTIUNI.forEach(s => { if (s.min < 4) AVERT.push(`secțiunea ${s.nr} (${s.titlu}) are note pentru doar ≈ ${ro(s.min, 1)} min (ținta P12: ~5 min de student)`); });
console.log('Durata estimată din note: ' + SECTIUNI.map(s => `${s.nr}: ${ro(s.min, 1)} min`).join(' · ') + ` · total ${ro(SECTIUNI.reduce((a, s) => a + s.min, 0), 1)} min`);
console.log(`MATLAB = Python (mărimi, diferențe): etapa 2 ${PAR.e2.join(" / ")}, etapa 3 ${PAR.e3.join(" / ")}, etapa 4 ${PAR.e4.join(" / ")}`);
if (AVERT.length) { console.log('Avertismente:'); [...new Set(AVERT)].forEach(a => console.log('  - ' + a)); }
if (LIPSA.length) { console.log('Valori lipsă (afișate „—”):'); [...new Set(LIPSA)].forEach(a => console.log('  - ' + a)); }
