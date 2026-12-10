// Comune scenelor pilotului (revizia 3, fără personaj): datele (numai din src/date.json), jetoanele lanțului,
// teancurile de pe fir la începutul fiecărui act, măsurarea formulelor (pentru țintele jetoanelor) și
// registrele de text și săgeți pe care le citesc atât scenele, cât și scripts/verifica_miscare.mjs.
import DATE from '../../date.json';
import {ro} from '../../kit/fmt';
import {texNr} from '../kit/Formula';
import type {DefJeton} from '../kit/Jeton';
import {Camera, laEcran} from '../kit/Scena';
import {vizibil} from '../kit/timp';

export const D = DATE as typeof DATE & {pilot: Record<string, number>};
export {ro, texNr};

/** Jetoanele lanțului (STORYBOARD, „Teancurile de pe fir în pilot”). Valorile: formatate din date.json. */
export const JET: Record<string, DefJeton> = {
	// P01 — mașina medie (premise)
	M: {simbol: 'M', valoare: ro(D.vehicul.M, 1), unitate: 'kg', pas: 'P01', premisa: true},
	S: {simbol: 'S', valoare: ro(D.vehicul.S, 2), unitate: 'm²', pas: 'P01', premisa: true},
	Cx: {simbol: 'C_x', valoare: ro(D.vehicul.Cx, 4), pas: 'P01', premisa: true},
	vmax: {simbol: 'v_{max}', valoare: ro(D.vehicul.vmax_kmh, 1), unitate: 'km/h', pas: 'P01', premisa: true},
	vmax_ms: {simbol: 'v_{max}', valoare: ro(D.vehicul.vmax, 2), unitate: 'm/s', pas: 'P01', premisa: true},
	adoc: {simbol: 'a_{doc}', valoare: ro(D.aderenta.a_doc, 2), unitate: 'm/s²', pas: 'P01', premisa: true},
	t100: {simbol: 't_{0\\text{–}100}', valoare: ro(D.aderenta.ta_doc, 2), unitate: 's', pas: 'P01', premisa: true},
	Pdecl: {simbol: 'P_{decl}', valoare: ro(D.vehicul.P_doc / 1000, 1), unitate: 'kW', pas: 'P01', premisa: true},
	// P02 — regulile (premise)
	g: {simbol: 'g', valoare: ro(D.constante.g, 2), unitate: 'm/s²', pas: 'P02', premisa: true},
	rho: {simbol: '\\rho', valoare: ro(D.constante.rho, 3), unitate: 'kg/m³', pas: 'P02', premisa: true},
	muf: {simbol: '\\mu_f', valoare: ro(D.constante.mu_f, 3), pas: 'P02', premisa: true},
	mua: {simbol: '\\mu_a', valoare: ro(D.constante.mu_a, 1), pas: 'P02', premisa: true},
	r: {simbol: 'r', valoare: ro(D.constante.r, 2), unitate: 'm', pas: 'P02', premisa: true},
	eta: {simbol: '\\eta_{tr}', valoare: ro(D.pilot.eta_tr, 2), pas: 'P02', premisa: true},
	Va: {simbol: 'V_a', valoare: ro(D.pilot.Va, 2), unitate: 'm/s', pas: 'P02', premisa: true},
	// rezultate
	Ff: {simbol: 'F_f', valoare: ro(D.tractiune.Ff, 1), unitate: 'N', pas: 'F01'},
	Fra: {simbol: 'F_{ra}(v)', valoare: `${ro(D.aer.k_aer, 3)}·v²`, unitate: 'N', nota: 'v în m/s', varianta: 'functie', curba: (u) => u * u, pas: 'F01'},
	Pr_vmax: {simbol: 'P_r', valoare: ro(D.pilot.Pr_vmax / 1000, 1), unitate: 'kW', pas: 'F05'},
	Pn: {simbol: 'P_n', valoare: ro(D.tractiune.P_n / 1000, 1), unitate: 'kW', colt: 'continuă', pas: 'F05'},
	eta5: {simbol: '\\eta_{tr}', valoare: ro(D.pilot.eta_tr, 2), pas: 'F05'},
	Fa: {simbol: 'F_a', valoare: ro(D.aderenta.Fa, 1), unitate: 'N', varianta: 'nu', pas: 'F02'},
	Pmax: {simbol: 'P_{max}', valoare: ro(D.aderenta.P_max / 1000, 1), unitate: 'kW', pas: 'F03'},
	Pax: {simbol: 'P_{ax}(a_{doc})', valoare: ro(D.aderenta.P_fara_aderenta / 1000, 1), unitate: 'kW', varianta: 'da', pas: 'F04'},
};

/** Teancurile de pe fir la începutul fiecărui act (de jos în sus). */
const P01 = ['Pdecl', 't100', 'adoc', 'vmax', 'Cx', 'S', 'M'];
const P02 = ['Va', 'eta', 'r', 'mua', 'g', 'rho', 'muf'];
export const FIR_INITIAL = {
	I: {P01, P02},
	II: {P01, P02, F01: ['Ff', 'Fra']},
	III: {P01, P02, F01: ['Ff', 'Fra'], F05: ['eta5', 'Pn']},
};

// ——— lățimea formulelor KaTeX (pentru ținta exactă a unui jeton în rândul de substituție) ———
// Metrici KaTeX_Main (em): cifrele 0,5; virgula 0,278; \, = 0,167; operatorii binari 0,778 + 2·0,222; relațiile
// 0,778 + 2·0,278. Literele și unitățile sunt aproximate (nu contează: jetoanele țintesc numere).
const LAT: Record<string, number> = {',': 0.278, '.': 0.278, '/': 0.5, '(': 0.389, ')': 0.389, '²': 0.4};
export const latimeTex = (tex: string): number => {
	let w = 0;
	let s = tex.replace(/\{,\}/g, ',');
	s = s.replace(/\\cdot/g, () => ((w += 0.278 + 0.444), ''));
	s = s.replace(/\\,/g, () => ((w += 0.167), ''));
	s = s.replace(/\\tfrac\{1\}\{2\}/g, () => ((w += 0.5), ''));
	s = s.replace(/\\mathrm\{([^}]*)\}/g, (_, u: string) => ((w += u.replace(/\\[a-z]+|[{}^]/g, '').length * 0.6), ''));
	s = s.replace(/\\[a-zA-Z]+/g, () => ((w += 0.6), ''));
	for (const ch of s.replace(/[{}^_]/g, '')) {
		if (/[0-9]/.test(ch)) w += 0.5;
		else if (ch === '=') w += 0.778 + 0.556;
		else if (ch === '−' || ch === '-' || ch === '+') w += 0.778 + 0.444;
		else if (ch === ' ') w += 0;
		else w += LAT[ch] ?? 0.55;
	}
	return w;
};
/** Centrul pe ecran al termenului `i` dintr-un rând (lista de tex-uri) ancorat la stânga în (x, y) din lume. */
export const tintaTermen = (cam: Camera, x: number, y: number, termeni: string[], i: number, marime: number): [number, number] => {
	const pre = termeni.slice(0, i).reduce((a, t) => a + latimeTex(t), 0);
	const w = latimeTex(termeni[i]);
	const [sx, sy] = laEcran(cam, x, y);
	return [sx + (pre + w / 2) * marime * cam.z, sy];
};

// ——— registrul textelor: aceeași fereastră de vizibilitate pentru desen și pentru verificare ———
/** [intră, iese (Infinity = rămâne), cadre de intrare, cadre de ieșire] */
export type Fereastra = [number, number, number?, number?];
export const registruText = <K extends string>(t: Record<K, Fereastra>) => {
	const o = (id: K, f: number) => {
		const [a, b, i, e] = t[id];
		return vizibil(f, a, b, i ?? 10, e ?? 10);
	};
	const vizibile = (f: number) => (Object.keys(t) as K[]).filter((k) => o(k, f) > 0.3);
	return {o, vizibile};
};

/** Săgeată declarată pentru verificare: forța (N), scara activă (px/N) și lungimea desenată (px de lume). */
export type SageataPlan = {id: string; F: number; scara: number; L: number; creste?: boolean};

/** Ce spune o scenă despre un cadru, pentru scripts/verifica_miscare.mjs. */
export type PlanCadru = {
	texte: string[];
	jetoaneDepline: number;
	jetoaneInMiscare: number;
	sageti: SageataPlan[];
	/** poziții (px de ecran) ale obiectelor care nu au voie să sară: mașina, jetoanele */
	obiecte: Record<string, number>;
	/** mașina în unități fizice (m, m/s, m/s², rad) pentru verificarea cinematicii */
	masini?: {id: string; x: number; v: number; a: number; unghi: number; r: number; aMax: number; patinare?: boolean}[];
	/** cadrul e o tăietură (negru): săriturile sunt permise */
	taietura: boolean;
};
