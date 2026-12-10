// Verificare de continuitate a mișcării omulețului (rulează în Node, fără randare):
// pentru fiecare cadru calculează articulațiile pe ecran și semnalează „pocniturile” — un cadru în care o
// articulație sare mult mai mult decât în cadrele vecine (lipsă de intercalări). Cadrele acoperite de negru
// (tăieturi, intrări, ieșiri) sunt ignorate. Folosit de scripts/verifica_miscare.mjs.
import {laEcran} from '../kit/Scena';
import {articulatii} from '../scene/comun';
import * as Aer from '../scene/ActAer';
import * as Pn from '../scene/ActPn';
import * as Ad from '../scene/ActAderenta';

type Act = {nume: string; durata: number; om: (f: number) => any; camera: (f: number) => any; negru: (f: number) => number};
const ACTE: Act[] = [
	{nume: 'PilotAer', durata: Aer.AER_DURATA, om: Aer.om, camera: Aer.camera, negru: Aer.negruAer},
	{nume: 'PilotPn', durata: Pn.PN_DURATA, om: Pn.om, camera: Pn.camera, negru: Pn.negruPn},
	{nume: 'PilotAderenta', durata: Ad.ADERENTA_DURATA, om: Ad.om, camera: Ad.camera, negru: Ad.negruAderenta},
];
const CHEI = ['bazin', 'umar', 'capC', 'manaA', 'manaB', 'talpaA', 'talpaB', 'cotA', 'cotB', 'genA', 'genB'] as const;

const ecran = (a: Act, f: number) => {
	const j: any = articulatii(a.om(f));
	const c = a.camera(f);
	return CHEI.map((k) => {
		const p = laEcran(c, j[k][0], j[k][1]);
		return [p.x, p.y];
	});
};
const mediana = (v: number[]) => {
	const s = [...v].sort((x, y) => x - y);
	return s[Math.floor(s.length / 2)] ?? 0;
};

export const verifica = (prag = 14, factor = 4) => {
	const rez: {act: string; cadru: number; sec: string; salt: number; articulatie: string; vecini: number}[] = [];
	for (const a of ACTE) {
		const P = Array.from({length: a.durata}, (_, f) => ecran(a, f));
		// salt pe articulație, relativ la bazin (poza), plus saltul bazinului (poziția)
		const d: number[] = [0];
		const arg: string[] = [''];
		for (let f = 1; f < a.durata; f++) {
			let m = 0;
			let k = '';
			for (let i = 0; i < CHEI.length; i++) {
				const dx = P[f][i][0] - P[f - 1][i][0];
				const dy = P[f][i][1] - P[f - 1][i][1];
				const v = Math.hypot(dx, dy);
				if (v > m) {
					m = v;
					k = CHEI[i];
				}
			}
			d.push(m);
			arg.push(k);
		}
		for (let f = 2; f < a.durata - 2; f++) {
			if (a.negru(f) > 0.9 || a.negru(f - 1) > 0.9) continue;
			const vec = [];
			for (let g = f - 6; g <= f + 6; g++) if (g !== f && g > 0 && g < a.durata) vec.push(d[g]);
			const med = mediana(vec);
			if (d[f] > prag && d[f] > factor * Math.max(med, 1.5)) {
				rez.push({act: a.nume, cadru: f, sec: (f / 30).toFixed(2), salt: +d[f].toFixed(1), articulatie: arg[f], vecini: +med.toFixed(1)});
			}
		}
	}
	return rez;
};

/** Urma articulațiilor pe ecran între două cadre (pentru depanare). */
export const urma = (nume: string, f0: number, f1: number) => {
	const a = ACTE.find((x) => x.nume === nume)!;
	const out: string[] = [];
	for (let f = f0; f <= f1; f++) {
		const p = ecran(a, f);
		const s = a.om(f);
		out.push(`${f} dir=${s.dir.toFixed(2)} gx=${s.gx.toFixed(0)} ` + CHEI.map((k, i) => `${k}:${p[i][0].toFixed(0)},${p[i][1].toFixed(0)}`).join(' '));
	}
	return out.join('\n');
};
