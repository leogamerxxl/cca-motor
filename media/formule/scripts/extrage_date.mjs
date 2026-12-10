#!/usr/bin/env node
// Extrage numerele proiectului din fișierele JSON de rezultate și scrie src/date.json.
// Rulare (din media/formule):  node scripts/extrage_date.mjs
// Se poate rula oricând din nou: citește ce există acum în rezultate; o cheie lipsă devine null
// (cu avertisment), nu oprește scriptul. Toate numerele afișate în animații vin din src/date.json.

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const AICI = path.dirname(fileURLToPath(import.meta.url));
const PROIECT = path.resolve(AICI, '..');
const RADACINA = path.resolve(PROIECT, '..', '..');
const IESIRE = path.join(PROIECT, 'src', 'date.json');

const avertismente = [];
const citeste = (rel) => {
	const p = path.join(RADACINA, rel);
	try {
		return JSON.parse(fs.readFileSync(p, 'utf8'));
	} catch (e) {
		avertismente.push(`nu pot citi ${rel}: ${e.message}`);
		return {};
	}
};
// get(obiect, 'a.b.c') -> valoare sau null (+ avertisment)
const get = (obj, cale, sursa) => {
	const v = cale.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
	if (v === undefined || v === null || (typeof v === 'number' && !Number.isFinite(v))) {
		avertismente.push(`lipsește ${sursa}:${cale}`);
		return null;
	}
	return v;
};

const E2 = citeste('etapa2-calcule/rezultate/rezultate_python.json');
const E3 = citeste('etapa3-tema-motor/rezultate/rezultate_python.json');
const E4 = citeste('etapa4-convertoare/rezultate/rezultate_python.json');
const IPOTEZE3 = citeste('etapa3-tema-motor/date/ipoteze_masina.json');
const PERF = citeste('simulink/rezultate/vehicul_performanta.json');
const AUT = citeste('simulink/rezultate/vehicul_autonomie.json');
const TR = citeste('simulink/rezultate/parametri_tractiune.json');

const e2 = (c) => get(E2, c, 'etapa2');
const e4 = (c) => get(E4, c, 'etapa4');
// Structura fișierelor etapa3/etapa4 s-a schimbat între versiuni (ex. „motor.P_max” → „calibrare.P_max”
// / „tema.ME_P_max”); `primul` încearcă pe rând căile date și avertizează doar dacă lipsesc toate.
const gaseste = (obj, cale) => {
	const v = cale.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
	return v === undefined || v === null || (typeof v === 'number' && !Number.isFinite(v)) ? null : v;
};
const primul = (obj, sursa, ...cai) => {
	for (const c of cai) {
		const v = gaseste(obj, c);
		if (v != null) return v;
	}
	avertismente.push(`lipsește ${sursa}:${cai.join(' | ')}`);
	return null;
};
const ALIAS_E3 = {
	'motor.P_n': ['motor.P_n', 'calibrare.P_n', 'tema.ME_P_n'],
	'motor.P_max': ['motor.P_max', 'calibrare.P_max', 'tema.ME_P_max'],
	'motor.M_n': ['motor.M_n', 'calibrare.M_n', 'tema.ME_M_n'],
	'motor.M_max': ['motor.M_max', 'calibrare.M_max', 'tema.ME_M_max'],
	'motor.n_n': ['motor.n_n', 'calibrare.n_n', 'tema.ME_n_n'],
	'motor.n_max': ['motor.n_max', 'calibrare.n_max', 'tema.ME_n_max'],
	'motor.U_n': ['motor.U_n', 'calibrare.U_dc', 'tema.ME_U_dc', 'pmsm.U_dc'],
};
const e3 = (c) => primul(E3, 'etapa3', ...(ALIAS_E3[c] ?? [c]));

// Numărul de dinți ai treptei planetare: alegere de proiectare din modelul 3D al unității spate.
let GEAR = {Zs: 24, Zp: 24, Zr: 72, planets: 3, eta: 0.99};
try {
	const m = await import(pathToFileURL(path.join(RADACINA, 'design/unitate-propulsie-spate/model.mjs')).href);
	if (m.GEAR) GEAR = {...GEAR, ...m.GEAR};
} catch (e) {
	avertismente.push(`model.mjs (GEAR) indisponibil, folosesc 24/24/72: ${e.message}`);
}

const kmh = (v) => (v == null ? null : v * 3.6);
const mul = (...a) => (a.some((x) => x == null) ? null : a.reduce((p, x) => p * x, 1));

// Vehiculul proiectului = „vehiculul mediu” din documentare (bateria 190s31p iese din el).
const V = 'medie';
const rho = e2('constante.rho');
const g = e2('constante.g');
const M = e2(`${V}.date.M`);
const Cx = e2(`${V}.date.Cx`);
const S = e2(`${V}.date.S`);
const vmax = e2(`${V}.p2.vmax`);
const v50 = e2(`${V}.p3.V1`);
const v100 = e2(`${V}.p2.Va`);
const Fra50 = e2(`${V}.p3.Fra_V1`);
const Fra100 = e2(`${V}.p2.Fra_Va`);
const FraVmax = e2(`${V}.p2.Fra_vmax`);
const Ff = e2(`${V}.p2.Ff`);
const Fa = e2(`${V}.p2.Fa`);

const Ibat = e2(`${V}.baterie.I_bat_nom`);
const Rbat = e4('dcdc.R_bat') ?? TR.Rpack ?? null;
const Ns = e2(`${V}.baterie.Ns`);
const Np = e2(`${V}.baterie.Np`);
const Rcel = e2('celula.R_dc_mOhm') != null ? e2('celula.R_dc_mOhm') / 1000 : null; // DCIR celulă, Ω
const Ucel_nom = e2('celula.U_nom');
const Pel = e2(`${V}.baterie.P_el_max`);
// rezistența pachetului din DCIR-ul celulei: R = N_s·R_cel/N_p (verificată față de etapa 4)
const R800 = Rcel != null && Ns && Np ? (Ns * Rcel) / Np : Rbat;
if (R800 != null && Rbat != null && Math.abs(R800 / Rbat - 1) > 0.005) avertismente.push(`R_pachet din celule (${R800}) ≠ etapa4 dcdc.R_bat (${Rbat})`);
const Ns400 = Ns != null ? Ns / 2 : null;
const Np400 = Np != null ? Np * 2 : null;
const R400 = Rcel != null && Ns400 && Np400 ? (Ns400 * Rcel) / Np400 : null;
const I400 = Pel != null && Ns400 && Ucel_nom ? Pel / (Ns400 * Ucel_nom) : null;
if (Ibat != null && Pel != null && Ns && Ucel_nom && Math.abs(Ibat / (Pel / (Ns * Ucel_nom)) - 1) > 0.005) avertismente.push('I_bat_nom ≠ P_el_max/U_nom');

// 0–100 km/h cu o aderență µ dată și cu limitele motoarelor: forța la roți N·k_rd·M_max·η_rd/r și puterea N·P_max·η_rd.
// F = min(µ·M·g, F_motoare, P_motoare/v) − F_f − ½·ρ·S·C_x·v², integrată cu pas de 1 ms (fără inerția rotoarelor, ca P2).
const Nmot = e3('tema.N');
const F_motoare = mul(Nmot, e3('tema.k_rd'), e3('motor.M_max'), e3('tema.eta_rd')) != null ? mul(Nmot, e3('tema.k_rd'), e3('motor.M_max'), e3('tema.eta_rd')) / e2('constante.r') : null;
const P_motoare = mul(Nmot, e3('motor.P_max'), e3('tema.eta_rd'));
const t100cu = (mu) => {
	if ([mu, M, g, F_motoare, P_motoare, Ff, rho, S, Cx, v100].some((x) => x == null)) return null;
	const k = 0.5 * rho * S * Cx, dt = 1e-3;
	let v = 0, t = 0;
	while (v < v100) {
		const F = Math.min(mu * M * g, F_motoare, v > 0 ? P_motoare / v : Infinity) - Ff - k * v * v;
		if (F <= 0 || t > 60) return null;
		v += (F / M) * dt;
		t += dt;
	}
	return t;
};
// Frânarea recuperativă (etapa 3): forța pe fiecare punte și cuplul de generator pe motor.
// Numărul de motoare pe punți vine din fișa motorului ales („1 față + 2 spate”).
const MOT = citeste('etapa3-tema-motor/date/motor_ales.json');
const disp = /(\d+)\s*față\s*\+\s*(\d+)\s*spate/.exec(String(MOT.dispunere ?? ''));
if (!disp) avertismente.push('motor_ales.json: dispunere necunoscută (N față / N spate)');
const Nfata = disp ? +disp[1] : null, Nspate = disp ? +disp[2] : null;
const F_fata_fr = primul(E3, 'etapa3', 'tema.F_fata_fr'), F_spate_fr = primul(E3, 'etapa3', 'tema.F_spate_fr'), f_fata_fr = primul(E3, 'etapa3', 'tema.f_fata_fr');
const T_gen = (F, n) => (F == null || !n ? null : (F / n) * e2('constante.r') * e3('tema.eta_rd') / e3('tema.k_rd'));

const date = {
	_info: {
		generat: new Date().toISOString(),
		surse: [
			'etapa2-calcule/rezultate/rezultate_python.json',
			'etapa3-tema-motor/rezultate/rezultate_python.json',
			'etapa4-convertoare/rezultate/rezultate_python.json',
			'simulink/rezultate/vehicul_performanta.json',
			'simulink/rezultate/vehicul_autonomie.json',
			'simulink/rezultate/parametri_tractiune.json',
			'design/unitate-propulsie-spate/model.mjs (GEAR)',
		],
		avertismente,
	},
	constante: {
		g,
		rho,
		mu_f: e2('constante.mu_f'),
		mu_a: e2('constante.mu_a'),
		alpha: e2('constante.alpha'),
		r: e2('constante.r'),
	},
	vehicul: {
		nume: e2(`${V}.date.nume`),
		M,
		Cx,
		S,
		vmax,
		vmax_kmh: kmh(vmax),
		P_doc: e2(`${V}.date.P_doc`),
		cuplu_doc: e2(`${V}.date.cuplu_doc`),
	},
	aer: {
		v50_kmh: kmh(v50),
		v100_kmh: kmh(v100),
		vmax_kmh: kmh(vmax),
		Fra_50: Fra50,
		Fra_100: Fra100,
		Fra_vmax: FraVmax,
		raport_100_50: Fra100 && Fra50 ? Fra100 / Fra50 : null,
		raport_vmax_50: FraVmax && Fra50 ? FraVmax / Fra50 : null,
		P_aer_vmax: mul(FraVmax, vmax),
		k_aer: mul(0.5, rho, S, Cx),
		// pas intermediar 200 km/h (aceeași formulă ½·ρ·S·Cx·v², cu datele de mai sus)
		v200_kmh: 200,
		Fra_200: mul(0.5, rho, S, Cx, 200 / 3.6, 200 / 3.6),
		raport_200_50: Fra50 ? mul(0.5, rho, S, Cx, 200 / 3.6, 200 / 3.6) / Fra50 : null,
	},
	aderenta: {
		mu_a: e2('constante.mu_a'),
		Fa,
		a: e2(`${V}.p2.a`),
		ta: e2(`${V}.p2.ta`),
		ta_doc: e2(`${V}.p2.ta_doc`),
		a_doc: e2(`${V}.p2.a_doc`),
		Ft_doc: e2(`${V}.p2.Ft_doc`),
		mu_necesar: e2(`${V}.p2.mu_necesar`),
		mu_necesar_gt63: e2('gt63.p2.mu_necesar'),
		t_100_sim: PERF.t_0_100_s ? PERF.t_0_100_s[0] : null,
		t_100_motor: e3('sim.B.t_100'),
		P_disp_mec: mul(e3('tema.N'), e3('motor.P_max')),
		P_fara_aderenta: e2(`${V}.p2.Pax_fara_aderenta`),
		P_max: e2(`${V}.p2.P_max`),
		// limita motoarelor: peste µ_limita, nu aderența, ci cuplul motoarelor limitează accelerarea
		F_motoare_roti: F_motoare,
		P_motoare_roti: P_motoare,
		mu_limita_motoare: F_motoare != null && M && g ? F_motoare / (M * g) : null,
		t_100_gt63_motoare: t100cu(e2('gt63.p2.mu_necesar')),
		t_100_doc_motoare: t100cu(e2(`${V}.p2.mu_necesar`)),
	},
	tractiune: {
		Fra_100: Fra100,
		Ff,
		Ma_100: Fa != null && Fra100 != null && Ff != null ? Fa - Fra100 - Ff : null,
		Gt: e2(`${V}.p2.Gt`),
		Ft_100: e2(`${V}.p2.Ft`),
		Fra_vmax: FraVmax,
		Ft_vmax: e2(`${V}.p2.Ft_vmax`),
		eta_rd: e3('tema.eta_rd'),
		P_max: e2(`${V}.p2.P_max`),
		P_n: e2(`${V}.p2.P_nom`),
		panta_max_pct: PERF.panta_maxima_pct ?? null,
		vmax_sim_kmh: PERF.v_max_kmh ? PERF.v_max_kmh[0] : null,
	},
	baterie: {
		celula: e2('celula.nume'),
		U_cel_max: e2('celula.U_max'),
		U_cel_nom: e2('celula.U_nom'),
		U_cel_min: e2('celula.U_min'),
		Cap_cel_Ah: e2('celula.Cap_Ah'),
		W_cel_Wh: e2('celula.U_nom') != null ? e2('celula.U_nom') * e2('celula.Cap_Ah') : null,
		R_cel_mOhm: e2('celula.R_dc_mOhm'),
		U_admis: e2('constante.U_bat_max_admis'),
		Ns,
		Np,
		Np_energie: e2(`${V}.baterie.Np_energie`),
		Np_curent: e2(`${V}.baterie.Np_curent`),
		N_min: e2(`${V}.baterie.N_min`),
		N: e2(`${V}.baterie.N`),
		U_max: e2(`${V}.baterie.U_max`),
		U_nom: e2(`${V}.baterie.U_nom`),
		U_min: e2(`${V}.baterie.U_min`),
		W_kWh: e2(`${V}.baterie.W_real_kWh`),
		W_nec_kWh: e2(`${V}.p3.Wbat_kWh`),
		Cap_Ah: e2(`${V}.baterie.Cap_Ah`),
		m_celule: e2(`${V}.baterie.m_celule`),
		R_pachet: R800,
		R_pachet_etapa4: Rbat,
		I_bat: Ibat,
		P_J: mul(Ibat, Ibat, R800),
		P_el_max: Pel,
		I_cel: e2(`${V}.baterie.I_celula_nom`),
		autonomie_km: AUT.distanta_km ?? null,
		// Comparația cu un pachet de ~400 V din ACELEAȘI celule (N_s/2 în serie, 2·N_p în paralel):
		// rezistența internă scade de 4 ori, curentul se dublează ⇒ pierderile în celule rămân aceleași;
		// de 4 ori mai mari sunt doar pierderile în conductoarele de secțiune dată (cabluri, bare, conectoare).
		v400: {
			Ns: Ns400,
			Np: Np400,
			U_nom: mul(Ns400, Ucel_nom),
			U_max: mul(Ns400, e2('celula.U_max')),
			R_pachet: R400,
			I_bat: I400,
			P_J: mul(I400, I400, R400),
			I_cel: I400 != null && Np400 ? I400 / Np400 : null,
			raport_I: I400 != null && Ibat ? I400 / Ibat : null,
			raport_cupru: I400 != null && Ibat ? (I400 / Ibat) ** 2 : null,
			raport_R: R400 != null && R800 ? R800 / R400 : null,
		},
	},
	reductor: {
		Zs: GEAR.Zs,
		Zp: GEAR.Zp,
		Zr: GEAR.Zr,
		sateliti: GEAR.planets,
		i: e3('tema.k_rd'),
		i_din_dinti: 1 + GEAR.Zr / GEAR.Zs,
		eta: e3('tema.eta_rd'),
		r: e2('constante.r'),
		vmax,
		vmax_kmh: kmh(vmax),
		n_m_vmax: e3('tema.n_m_vmax'),
		n_r_vmax: e3('tema.n_rn'),
		n_m_100: e3('tema.n_m_Va'),
		n_max: e3('motor.n_max'),
		T_m_max: e3('motor.M_max'),
		T_roata: mul(e3('tema.k_rd'), e3('motor.M_max'), e3('tema.eta_rd')),
		N_motoare: e3('tema.N'),
		M_roti_disp: e3('tema.M_roti_disp'),
		M_roti_nec: e3('tema.M_rmax'),
	},
	motor: {
		nume: 'YASA YM720',
		P_n: e3('motor.P_n'),
		P_max: e3('motor.P_max'),
		M_n: e3('motor.M_n'),
		M_max: e3('motor.M_max'),
		n_n: e3('motor.n_n'),
		n_max: e3('motor.n_max'),
		U_n: e3('motor.U_n'),
		N: e3('tema.N'),
	},
	convertoare: {
		U_dc: e4('dcdc.U_dc'),
		N_faze: e4('dcdc.N_faze'),
		f_s: e4('dcdc.f_s'),
		eta_dcdc: e4('dcdc.eta_calc'),
		f_pwm: primul(E4, 'etapa4', 'invertor.f_pwm', 'chopper.f_pwm'),
	},
};

// ——— Scenele 6–10: mașina sincronă (PMSM), limita de tensiune, slăbirea câmpului, pierderi, autonomie ———
const pm = (c) => primul(E3, 'etapa3', `pmsm.${c}`, `invertor.${c}`, `calibrare.${c}`);
const cal = (c) => primul(E3, 'etapa3', `calibrare.${c}`);
const pp = primul(E3, 'etapa3', 'pmsm.pp', 'pmsm.p') ?? e4('invertor.pp');
const psi = pm('psi');
const Ld = primul(E3, 'etapa3', 'pmsm.Ld', 'pmsm.L');
const Lq = primul(E3, 'etapa3', 'pmsm.Lq', 'pmsm.L');
const Rs = pm('Rs');
const kV = pm('kV');
const Udc = primul(E3, 'etapa3', 'pmsm.U_dc', 'calibrare.U_dc') ?? e4('invertor.U_dc');
const Vm = primul(E3, 'etapa3', 'pmsm.V_m', 'tema.ME_V_m') ?? e4('invertor.V_m');
const Kt = pm('Kt');
const I_FOC = primul(E3, 'etapa3', 'pmsm.I_FOC', 'tema.ME_I_max');
const psi_sn = pm('psi_s_n');
const K_H = cal('K_H');
const K_F = cal('K_F');
const T_m0 = cal('T_m0');
const F_m = cal('F_m');
const T_max = e3('motor.M_max');
const n_vmax = e3('tema.n_m_vmax');
const Om = (n) => (n == null ? null : (n * 2 * Math.PI) / 60);

// punctele de funcționare calculate în etapa 3 (căutate după nume, ordinea poate varia)
const puncte = Array.isArray(E3.puncte) ? E3.puncte : [];
const punct = (...cuvinte) => {
	const p = puncte.find((q) => cuvinte.every((c) => String(q.nume ?? '').toLowerCase().includes(c)));
	if (!p) avertismente.push(`lipsește etapa3:puncte[„${cuvinte.join(' ')}”]`);
	return p ?? {};
};
const pNom = punct('nominal');
const pVmax = punct('v_max');
const p50 = punct('50 km/h');
const alegePunct = (p) => ({
	n: p.n ?? null,
	T: p.T ?? null,
	id: p.id ?? null,
	iq: p.iq ?? null,
	I: p.I ?? null,
	U: p.U ?? null,
	psi_s: p.psi_s ?? null,
	P1: p.P1 ?? null,
	P2: p.P2 ?? null,
	P_Cu: p.P_Cu ?? null,
	P_Fe: p.P_Fe ?? null,
	P_fv: p.P_fv ?? null,
	eta: p.eta ?? null,
});

// fierul fără slăbire de câmp, în punctul v_max: aceeași formulă P_Fe = (K_H·Ω + K_F·Ω²)·(ψ_s/ψ_s,n)²,
// cu ψ_s = √(ψ² + (L_q·i_q)²) (i_d = 0); ilustrează „schimbul” cupru ↔ fier.
const pFe = (n, psis) => (n == null || psis == null || K_H == null || K_F == null || psi_sn == null ? null : (K_H * Om(n) + K_F * Om(n) ** 2) * (psis / psi_sn) ** 2);
const psis_fara = psi != null && Lq != null && pVmax.iq != null ? Math.hypot(psi, Lq * pVmax.iq) : null;

const palier = Array.isArray(E3.palier) ? E3.palier : [];
const pal = (N) => palier.find((q) => q.N_activ === N) ?? {};
const Q_Ah = e2(`${V}.baterie.Cap_Ah`);
const un = AUT.un_motor ?? {};
const soc3 = AUT.soc_final ?? (AUT.rezerva_pct != null ? AUT.rezerva_pct / 100 : null);
const soc1 = un.soc_final ?? (un.rezerva_pct != null ? un.rezerva_pct / 100 : null);
// Rezerva cerută (30 %) este o rezervă de ENERGIE: partea din energia bateriei rămasă la SOC-ul final,
// ∫_0^soc OCV dq / ∫_0^1 OCV dq cu curba OCV a modelului (aceeași formulă ca simulink/stare_ci.py rezerva_energie).
// Se ia valoarea scrisă de verifica_vehicul (rezerva_energie_pct) dacă există.
const fractieEnergie = (sq) => {
	const sb = TR?.soc, uo = TR?.ocv;
	if (sq == null || !Array.isArray(sb) || !Array.isArray(uo)) return null;
	const E = [0];
	for (let k = 0; k < sb.length - 1; k++) E.push(E[k] + ((sb[k + 1] - sb[k]) * (uo[k] + uo[k + 1])) / 2);
	const x = Math.min(Math.max(sq, sb[0]), sb[sb.length - 1]);
	let k = 0;
	while (k < sb.length - 2 && sb[k + 1] <= x) k++;
	const u = uo[k] + ((uo[k + 1] - uo[k]) * (x - sb[k])) / (sb[k + 1] - sb[k]);
	return (E[k] + ((uo[k] + u) / 2) * (x - sb[k])) / E[E.length - 1];
};
// energia (kWh) dintre SOC = 0 și sq: Q·∫_0^sq OCV dq
const energieKWh = (sq) => {
	const fr = fractieEnergie(sq);
	const sb = TR?.soc, uo = TR?.ocv;
	if (fr == null || Q_Ah == null) return null;
	let tot = 0;
	for (let k = 0; k < sb.length - 1; k++) tot += ((sb[k + 1] - sb[k]) * (uo[k] + uo[k + 1])) / 2;
	return (fr * tot * Q_Ah) / 1000;
};
const E_tot_ocv = energieKWh(1);
const Er3 = energieKWh(soc3);
const Er1 = energieKWh(soc1);
// fracția afișată se calculează din aceleași integrale (nu din W_nominal = N·U_nom·Q, nici din 1 − ∫P_bat dt / W)
const en3 = fractieEnergie(soc3) ?? (AUT.rezerva_energie_pct != null ? AUT.rezerva_energie_pct / 100 : null);
const en1 = fractieEnergie(soc1) ?? (un.rezerva_energie_pct != null ? un.rezerva_energie_pct / 100 : null);
if (en3 == null || en1 == null) avertismente.push('nu se poate calcula rezerva de energie (lipsesc soc/ocv din parametri_tractiune.json)');
for (const [nume, fr, sim] of [['3 motoare', en3, AUT.rezerva_energie_pct], ['1 motor', en1, un.rezerva_energie_pct]]) {
	if (fr != null && sim != null && Math.abs(fr * 100 - sim) > 0.05) avertismente.push(`rezerva de energie (${nume}): ${fr * 100} % calculat ≠ ${sim} % din vehicul_autonomie.json`);
}
// verificare de afișare: kWh rotunjiți la 2 zecimale ⇒ același procent la o zecimală
for (const [nume, er, fr] of [['3 motoare', Er3, en3], ['1 motor', Er1, en1]]) {
	if (er == null || E_tot_ocv == null || fr == null) continue;
	const r2 = (x) => Math.round(x * 100) / 100;
	if ((Math.round((r2(er) / r2(E_tot_ocv)) * 1000) / 10).toFixed(1) !== (fr * 100).toFixed(1)) avertismente.push(`rezerva (${nume}): ${r2(er)}/${r2(E_tot_ocv)} kWh nu dă ${(fr * 100).toFixed(1)} % la rotunjire`);
}
if (soc3 == null) avertismente.push('lipsește simulink:vehicul_autonomie.soc_final');
if (soc1 == null) avertismente.push('lipsește simulink:vehicul_autonomie.un_motor.soc_final');

Object.assign(date, {
	pmsm: {
		p: pp,
		psi,
		Ld,
		Lq,
		Rs,
		Kt,
		Kt_calc: mul(1.5, pp, psi),
		T_max,
		iq_Tmax: T_max != null && Kt ? T_max / Kt : null,
		I_FOC,
		n_max: e3('motor.n_max'),
	},
	tensiune: {
		kV,
		U_dc: Udc,
		V_lin: Udc != null ? Udc / Math.sqrt(3) : null,
		V_m: Vm,
		p: pp,
		psi,
		// turația la care ω_e·ψ atinge V_m: fără cuplu și la cuplul maxim (harta din etapa 3)
		n_baza_T0: primul(E3, 'etapa3', 'harta.n_baza_T0'),
		n_baza_Tmax: primul(E3, 'etapa3', 'harta.n_baza_Tmax', 'caracteristici.n_baza_anv'),
		// |v_dq| = V_m la cuplul maxim (caracteristica la U_dc = 800 V, i_d = 0) și colțul anvelopei P_max
		n_baza_Mmax: primul(E3, 'etapa3', 'caracteristici.n_b.0'),
		U_dc_n_baza_Mmax: primul(E3, 'etapa3', 'caracteristici.U_dc.0'),
		n_baza_colt: primul(E3, 'etapa3', 'caracteristici.n_baza_anv'),
		T_colt: primul(E3, 'etapa3', 'caracteristici.T_baza_anv'),
		E_vmax: mul(pp, Om(n_vmax), psi),
		E_nmax: primul(E3, 'etapa3', 'caracteristici.E_nmax'),
		n_vmax,
		n_max: e3('motor.n_max'),
		r: e2('constante.r'),
		i: e3('tema.k_rd'),
		v_slabire_kmh: kmh(primul(E3, 'etapa3', 'sim.B.v_slabire')),
		vmax_kmh: kmh(vmax),
	},
	slabire: {
		...alegePunct(pVmax),
		I_FOC,
		id_min_harta: primul(E3, 'etapa3', 'harta.id_min'),
		psi,
		Ld,
		Rs,
		V_m: Vm,
		psi_ef: psi != null && Ld != null && pVmax.id != null ? psi + Ld * pVmax.id : null,
		// tensiunile complete în punctul v_max: v_d = R_s·i_d − ω_e·L_q·i_q, v_q = R_s·i_q + ω_e·(ψ + L_d·i_d)
		v_d: Rs != null && Lq != null && pVmax.id != null && pVmax.iq != null && pVmax.n != null ? Rs * pVmax.id - pp * Om(pVmax.n) * Lq * pVmax.iq : null,
		v_q: Rs != null && Ld != null && psi != null && pVmax.id != null && pVmax.iq != null && pVmax.n != null ? Rs * pVmax.iq + pp * Om(pVmax.n) * (psi + Ld * pVmax.id) : null,
		E_fara: mul(pp, Om(n_vmax), psi),
		P_Cu_fara: Rs != null && pVmax.iq != null ? 1.5 * Rs * pVmax.iq ** 2 : null,
		P_Fe_fara: pFe(pVmax.n, psis_fara),
		vmax_kmh: kmh(vmax),
	},
	pierderi: {
		Rs,
		K_H,
		K_F,
		T_m0,
		F_m,
		psi_s_n: psi_sn,
		T_max,
		eta_max: primul(E3, 'etapa3', 'harta.eta_max'),
		n_eta_max: primul(E3, 'etapa3', 'harta.n_eta_max'),
		T_eta_max: primul(E3, 'etapa3', 'harta.T_eta_max'),
		nominal: alegePunct(pNom),
		p50: alegePunct(p50),
	},
	autonomie: {
		distanta_km: AUT.distanta_km ?? null,
		v_kmh: kmh(v50),
		rezerva_ceruta: e2('constante.rezerva'),
		W_kWh: e2(`${V}.baterie.W_real_kWh`),
		Q_Ah,
		// energia totală după curba OCV a modelului: Q·∫_0^1 OCV dq (diferă puțin de N·U_nom·Q)
		E_tot_ocv_kWh: E_tot_ocv,
		// simulare Simulink, ciclul P3 complet
		trei: {
			E_kWh: AUT.energie_kWh ?? null,
			consum_Wh_km: AUT.consum_Wh_km ?? null,
			soc_final: soc3,
			Q_scos_Ah: soc3 != null && Q_Ah != null ? (1 - soc3) * Q_Ah : null,
			E_rest: en3,
			E_rest_kWh: Er3,
		},
		unul: {
			E_kWh: un.energie_kWh ?? null,
			consum_Wh_km: un.consum_Wh_km ?? null,
			soc_final: soc1,
			Q_scos_Ah: soc1 != null && Q_Ah != null ? (1 - soc1) * Q_Ah : null,
			E_rest: en1,
			E_rest_kWh: Er1,
		},
		// regimul staționar la 50 km/h (etapa 3): cuplul și pierderile pe motor
		T_motor_3: pal(3).T_motor ?? null,
		T_motor_1: pal(1).T_motor ?? null,
		P_pierderi_3: pal(3).P_pierderi ?? null,
		P_pierderi_1: pal(1).P_pierderi ?? null,
		P_gol_motor: p50.P_Fe != null && p50.P_fv != null ? p50.P_Fe + p50.P_fv : null,
		eta_motor_3: pal(3).eta_motor ?? null,
		eta_motor_1: pal(1).eta_motor ?? null,
		// frânarea recuperativă (etapa 3)
		a_fr: primul(E3, 'etapa3', 'tema.a_fr'),
		F_rec_max: primul(E3, 'etapa3', 'tema.F_rec_max'),
		F_fr_nec: primul(E3, 'etapa3', 'tema.F_fr_nec'),
		cota_rec: primul(E3, 'etapa3', 'tema.cota_rec'),
		T_rec_max: primul(E3, 'etapa3', 'tema.T_rec_max'),
		// pe punți: fața este limitată de cuplul motorului, spatele de aderență
		N_fata: Nfata,
		N_spate: Nspate,
		f_fata_fr,
		F_fata_fr,
		F_spate_fr,
		F_fata_aderenta: f_fata_fr != null && M && g ? e2('constante.mu_a') * f_fata_fr * M * g : null,
		F_spate_aderenta: f_fata_fr != null && M && g ? e2('constante.mu_a') * (1 - f_fata_fr) * M * g : null,
		F_motor_frana: mul(e3('motor.M_max'), e3('tema.k_rd')) != null ? (e3('motor.M_max') * e3('tema.k_rd')) / e2('constante.r') : null,
		T_gen_fata: T_gen(F_fata_fr, Nfata),
		T_gen_spate: T_gen(F_spate_fr, Nspate),
	},
});

// ——— Pilotul „Lanțul calculelor” (actele I, II, III; lant/STORYBOARD.md, Partea 2) ———
// Chei noi citite din aceleași fișiere; valorile derivate se calculează aici, din chei citite.
{
	const pp_tr = e2('constante.pp'); // pierderile în transmisie, fracție din puterea la ax (NU tema.eta_rd)
	const k_aer = date.aer.k_aer;
	const Ft_vmax = e2(`${V}.p2.Ft_vmax`);
	const Ft_doc = e2(`${V}.p2.Ft_doc`);
	const P_doc = e2(`${V}.date.P_doc`);
	const Pax_fa = e2(`${V}.p2.Pax_fara_aderenta`);
	const Mr = e2(`${V}.p2.Mr`);
	const Om_Va = e2(`${V}.p2.Omega_r_Va`);
	const Pr = e2(`${V}.p2.Pr`);
	const Pr_vmax = e2(`${V}.p2.Pr_vmax`);
	const P_max = e2(`${V}.p2.P_max`);
	const P_nom = e2(`${V}.p2.P_nom`);
	const mu_a = e2('constante.mu_a');
	date.pilot = {
		// viteza la care F_ra = F_f: √(F_f/k)
		v_egal_kmh: Ff != null && k_aer ? Math.sqrt(Ff / k_aer) * 3.6 : null,
		raport_vmax_100: FraVmax != null && Fra100 ? FraVmax / Fra100 : null,
		cota_aer_vmax: FraVmax != null && Ft_vmax ? FraVmax / Ft_vmax : null,
		Pr_vmax,
		pp: pp_tr,
		eta_tr: pp_tr != null ? 1 - pp_tr : null,
		cota_inertie: Ft_doc != null && Fra100 != null && Ff != null ? (Ft_doc - Fra100 - Ff) / Ft_doc : null,
		G: mul(M, g),
		Mr,
		Omega_r_Va: Om_Va,
		Pr,
		dif_P_doc: Pax_fa != null && P_doc ? Pax_fa / P_doc - 1 : null,
		f_fata: primul(E3, 'etapa3', 'tema.f_fata'),
		// repartiția statică pe puntea față (centrul de masă; la viteză constantă), din ipotezele etapei 3
		f_static: IPOTEZE3?.repartitie_statica_fata ?? null,
		Va: v100,
		// revizia 3 (fără personaj): mărimi care doar POZIȚIONEAZĂ obiecte (niciodată text pe ecran)
		d100_doc: v100 != null && e2(`${V}.p2.a_doc`) ? (v100 * v100) / (2 * e2(`${V}.p2.a_doc`)) : null, // stâlpul fantomei, m
		d100: v100 != null && e2(`${V}.p2.a`) ? (v100 * v100) / (2 * e2(`${V}.p2.a`)) : null, // stâlpul mașinii, m
		F_echiv_Pdoc: P_doc != null && pp_tr != null && v100 ? (P_doc * (1 - pp_tr)) / v100 : null, // N, înălțimea dreptunghiului P_decl
		unghi_mu_a: mu_a != null ? (Math.atan(mu_a) * 180) / Math.PI : null, // °, deschiderea conului de frecare
		unghi_mu_nec: e2(`${V}.p2.mu_necesar`) != null ? (Math.atan(e2(`${V}.p2.mu_necesar`)) * 180) / Math.PI : null, // °, rezultanta cerută
	};
	// verificări de paritate (abatere relativă < 0,1 %, altfel avertisment)
	const par = (nume, a, b) => {
		if (a == null || b == null) return avertismente.push(`paritate ${nume}: lipsesc date`);
		if (Math.abs(a / b - 1) > 1e-3) avertismente.push(`paritate ${nume}: ${a} ≠ ${b}`);
	};
	par('k·vmax² = F_ra(vmax)', mul(k_aer, vmax, vmax), FraVmax);
	par('k·Va² = F_ra(Va)', mul(k_aer, v100, v100), Fra100);
	par('µ_a·M·g = F_a', mul(mu_a, M, g), Fa);
	par('M_r·Ω_r = P_r', mul(Mr, Om_Va), Pr);
	par('P_r/(1 − pp) = P_max', Pr != null && pp_tr != null ? Pr / (1 - pp_tr) : null, P_max);
	par('F_t(vmax)·vmax/(1 − pp) = P_n', Ft_vmax != null && vmax != null && pp_tr != null ? (Ft_vmax * vmax) / (1 - pp_tr) : null, P_nom);
	par('F_t(vmax)·vmax = P_r(vmax)', mul(Ft_vmax, vmax), Pr_vmax);
	par('F_ra + F_f = F_t(vmax)', FraVmax != null && Ff != null ? FraVmax + Ff : null, Ft_vmax);
	par('(F_a − F_ra − F_f)/M = a', Fa != null && Fra100 != null && Ff != null && M ? (Fa - Fra100 - Ff) / M : null, e2(`${V}.p2.a`));
	par('M·a_doc + F_ra + F_f = F_t,doc', mul(M, e2(`${V}.p2.a_doc`)) != null ? M * e2(`${V}.p2.a_doc`) + Fra100 + Ff : null, Ft_doc);
	par('Va/a = t_a', v100 != null ? v100 / e2(`${V}.p2.a`) : null, e2(`${V}.p2.ta`));
	par('r·F_a = M_r', mul(e2('constante.r'), Fa), Mr);
	par('d100 = V_a·t_a/2', date.pilot.d100, v100 != null ? (v100 * e2(`${V}.p2.ta`)) / 2 : null);
	par('d100_doc = V_a·t_a,doc/2', date.pilot.d100_doc, v100 != null ? (v100 * e2(`${V}.p2.ta_doc`)) / 2 : null);
	par('F_echiv_Pdoc·V_a/η_tr = P_doc', date.pilot.F_echiv_Pdoc != null && pp_tr != null ? (date.pilot.F_echiv_Pdoc * v100) / (1 - pp_tr) : null, P_doc);
	par('f_static − a/g·h/L = f_fata', IPOTEZE3 && e2(`${V}.p2.a`) != null && g ? IPOTEZE3.repartitie_statica_fata - (e2(`${V}.p2.a`) / g) * IPOTEZE3.h_L : null, date.pilot.f_fata);
	par('tan(unghi_mu_nec) = F_t,doc/(M·g)', date.pilot.unghi_mu_nec != null ? Math.tan((date.pilot.unghi_mu_nec * Math.PI) / 180) : null, Ft_doc != null && M && g ? Ft_doc / (M * g) : null);
}

fs.mkdirSync(path.dirname(IESIRE), {recursive: true});
fs.writeFileSync(IESIRE, JSON.stringify(date, null, '\t') + '\n');
console.log(`scris ${path.relative(RADACINA, IESIRE)}`);
if (avertismente.length) console.warn('Avertismente:\n  ' + avertismente.join('\n  '));
