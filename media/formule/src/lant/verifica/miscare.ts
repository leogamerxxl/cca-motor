// Verificările de mișcare ale pilotului fără personaj (STIL §7.6), pe funcțiile `plan*` ale actelor, fără randare:
//  1. cel mult 4 texte pe ecran (etichete, numere, formule, jetoane deplin vizibile);
//  2. cel mult un jeton în mișcare;
//  3. fiecare săgeată are lungimea forței la scara afișată (< 1 px), cu excepția cadrelor în care crește;
//  4. nicio săritură de un cadru a obiectelor (mașina, jetoanele) în afara tăieturilor pe negru;
//  5. cinematica mașinii: |a| ≤ a_max, v = Δx/Δt, unghiul roților = x/r (fără patinare);
//  6. timpii până la 100 km/h ies din mișcare egali cu cei din date (±1 cadru).
import {ADERENTA_DURATA, planAderenta} from '../scene/ActAderenta';
import {AER_DURATA, planAer} from '../scene/ActAer';
import {PN_DURATA, planPn} from '../scene/ActPn';
import {D, PlanCadru, RANDURI} from '../scene/comun';

export type Problema = {act: string; cadru: number; tip: string; detaliu: string};

const ACTE: {nume: string; n: number; plan: (f: number) => PlanCadru}[] = [
	{nume: 'I', n: AER_DURATA, plan: planAer},
	{nume: 'II', n: PN_DURATA, plan: planPn},
	{nume: 'III', n: ADERENTA_DURATA, plan: planAderenta},
];

export const verifica = () => {
	const probleme: Problema[] = [];
	const rezumat: Record<string, unknown> = {};
	const timpi: Record<string, number> = {};
	for (const act of ACTE) {
		const planuri = Array.from({length: act.n}, (_, f) => act.plan(f));
		let maxText = 0;
		let maxMiscare = 0;
		let maxDifSageata = 0;
		let nSageti = 0;
		let nSalturi = 0;
		const p = (f: number, tip: string, detaliu: string) => probleme.push({act: act.nume, cadru: f, tip, detaliu});
		const pornire: Record<string, number> = {};
		planuri.forEach((pl, f) => {
			const nText = pl.texte.length + pl.jetoaneDepline;
			maxText = Math.max(maxText, nText);
			if (nText > 4) p(f, 'texte > 4', `${pl.texte.join(', ')} + ${pl.jetoaneDepline} jetoane deplin`);
			maxMiscare = Math.max(maxMiscare, pl.jetoaneInMiscare);
			if (pl.jetoaneInMiscare > 1) p(f, 'jetoane în mișcare > 1', String(pl.jetoaneInMiscare));
			for (const s of pl.sageti) {
				if (s.creste) continue;
				const d = Math.abs(s.L - s.F * s.scara);
				nSageti++;
				maxDifSageata = Math.max(maxDifSageata, d);
				if (d >= 1) p(f, 'săgeată ≠ forță × scară', `${s.id}: L = ${s.L.toFixed(1)} px, F·scară = ${(s.F * s.scara).toFixed(1)} px`);
			}
			for (const m of pl.masini ?? []) {
				if (Math.abs(m.a) > m.aMax * 1.001 + 1e-9) p(f, '|a| > a_max', `${m.id}: a = ${m.a.toFixed(3)} > ${m.aMax.toFixed(3)} m/s²`);
				if (!m.patinare && Math.abs(m.unghi - m.x / m.r) > 1e-6) p(f, 'unghi roți ≠ x/r', m.id);
				if (m.patinare && m.unghi < m.x / m.r - 1e-6) p(f, 'patinare: roata mai lentă decât drumul', m.id);
				if (m.v > 0 && pornire[m.id] == null) pornire[m.id] = f;
				const k = `${act.nume}:${m.id}`;
				if (timpi[k] == null && pornire[m.id] != null && m.v >= D.pilot.Va - 1e-9) timpi[k] = (f - pornire[m.id] + 1) / 30;
			}
		});
		// viteză = Δx/Δt și săriturile obiectelor (între cadre consecutive, în afara tăieturilor)
		for (let f = 1; f < act.n - 1; f++) {
			const [a, b, c] = [planuri[f - 1], planuri[f], planuri[f + 1]];
			if (a.taietura || b.taietura || c.taietura) continue;
			for (const m of b.masini ?? []) {
				const m0 = a.masini?.find((q) => q.id === m.id);
				if (!m0) continue;
				const vMed = (m.x - m0.x) * 30;
				if (Math.abs(vMed - (m.v + m0.v) / 2) > 0.02 * Math.max(1, m.v) + 0.05) p(f, 'v ≠ Δx/Δt', `${m.id}: ${vMed.toFixed(2)} vs ${((m.v + m0.v) / 2).toFixed(2)} m/s`);
			}
			for (const key of Object.keys(b.obiecte)) {
				if (a.obiecte[key] == null || c.obiecte[key] == null) continue;
				const d0 = Math.abs(b.obiecte[key] - a.obiecte[key]);
				nSalturi++;
				const d1 = Math.abs(c.obiecte[key] - b.obiecte[key]);
				const pr = f > 1 && planuri[f - 2].obiecte[key] != null ? Math.abs(a.obiecte[key] - planuri[f - 2].obiecte[key]) : d1;
				// o săritură: un pas mult mai mare decât vecinii lui (mișcarea uniformă rapidă nu e săritură)
				if (d0 > 12 && d0 > 3 * Math.max(pr, d1) + 6) p(f, 'săritură de un cadru', `${key}: ${d0.toFixed(1)} px (vecini ${pr.toFixed(1)}, ${d1.toFixed(1)})`);
			}
		}
		rezumat[act.nume] = {cadre: act.n, secunde: +(act.n / 30).toFixed(1), maxTexte: maxText, maxJetoaneInMiscare: maxMiscare, maxAbatereSageataPx: +maxDifSageata.toFixed(3), sagetiVerificate: nSageti, pasiObiecteVerificati: nSalturi};
	}
	// timpii 0–100 din mișcare față de date
	const asteptat: Record<string, number> = {'III:fantoma1': D.aderenta.ta_doc, 'III:fantoma9': D.aderenta.ta_doc, 'III:masina9': D.aderenta.ta};
	for (const [k, t] of Object.entries(asteptat)) {
		const m = timpi[k];
		if (m == null) probleme.push({act: 'III', cadru: -1, tip: '0–100 lipsă', detaliu: k});
		else if (Math.abs(m - t) > 1.5 / 30) probleme.push({act: 'III', cadru: -1, tip: '0–100 ≠ date', detaliu: `${k}: ${m.toFixed(3)} s vs ${t} s`});
	}
	rezumat.timpi0_100 = Object.fromEntries(Object.entries(timpi).filter(([k]) => k in asteptat).map(([k, v]) => [k, +v.toFixed(3)]));
	// rândurile de substituție: operanzii afișați (rotunjiți) refac rezultatul afișat
	for (const r of RANDURI) if (!r.ok) probleme.push({act: 'rânduri', cadru: 0, tip: 'rând neînchis', detaliu: `${r.id}: ${r.din} → ${r.calculat} ≠ ${r.afisat}`});
	rezumat.randuriInchise = `${RANDURI.filter((r) => r.ok).length}/${RANDURI.length}`;
	return {probleme, rezumat};
};
