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
const PERF = citeste('simulink/rezultate/vehicul_performanta.json');
const AUT = citeste('simulink/rezultate/vehicul_autonomie.json');
const TR = citeste('simulink/rezultate/parametri_tractiune.json');

const e2 = (c) => get(E2, c, 'etapa2');
const e3 = (c) => get(E3, c, 'etapa3');
const e4 = (c) => get(E4, c, 'etapa4');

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
		R_pachet: Rbat,
		I_bat: Ibat,
		P_J: mul(Ibat, Ibat, Rbat),
		P_J_400V: mul(Ibat, Ibat, Rbat, 4),
		P_el_max: e2(`${V}.baterie.P_el_max`),
		I_cel: e2(`${V}.baterie.I_celula_nom`),
		autonomie_km: AUT.distanta_km ?? null,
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
		f_pwm: e4('chopper.f_pwm'),
	},
};

fs.mkdirSync(path.dirname(IESIRE), {recursive: true});
fs.writeFileSync(IESIRE, JSON.stringify(date, null, '\t') + '\n');
console.log(`scris ${path.relative(RADACINA, IESIRE)}`);
if (avertismente.length) console.warn('Avertismente:\n  ' + avertismente.join('\n  '));
