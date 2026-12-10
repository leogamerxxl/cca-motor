import React from 'react';
import {G, L} from './tema';
import {aleator} from './timp';

// Liniile de curgere a aerului peste caroserie: liniuțe subțiri gri care curg spre spate cu viteza mașinii,
// pe curbe care urmăresc profilul (se ridică peste bot, coboară după luneta din spate).

const PROFIL: [number, number][] = [
	[-2.2, 0.72],
	[-1.2, 0.84],
	[-0.3, 0.96],
	[0.4, 1.02],
	[1.1, 1.18],
	[1.8, 1.37],
	[2.4, 1.45],
	[2.95, 1.41],
	[3.4, 1.24],
	[3.8, 1.05],
	[4.4, 0.95],
	[4.85, 0.84],
	[5.2, 0.62],
	[5.7, 0.5],
	[6.6, 0.46],
	[7.6, 0.46],
];
const sus = (x: number) => {
	if (x <= PROFIL[0][0]) return PROFIL[0][1];
	for (let i = 1; i < PROFIL.length; i++) {
		if (x <= PROFIL[i][0]) {
			const [x0, y0] = PROFIL[i - 1];
			const [x1, y1] = PROFIL[i];
			const t = (x - x0) / (x1 - x0);
			const s = t * t * (3 - 2 * t);
			return y0 + (y1 - y0) * s;
		}
	}
	return PROFIL[PROFIL.length - 1][1];
};

/**
 * Liniile de curgere (STIL §7.5): un model FIX în sistemul mașinii (forma curgerii nu depinde de viteză la aceste
 * numere Reynolds). Cu v se schimbă doar viteza cu care curg liniuțele și opacitatea, ∝ ½ρv² (`q`, 0..1 față de
 * presiunea dinamică la v_max), între 0,12 și 0,6. Nu se îndesesc. La viteză mare liniuțele se întind cu
 * drumul unui cadru (obturator) până devin linii continue.
 */
export const LiniiAer: React.FC<{
	x0: number;
	y0: number;
	ppm: number;
	derulare: number; // m parcurși (curgerea relativă)
	v: number; // m/s
	q: number; // ½ρv² / (½ρ·v_max²)
	o?: number;
}> = ({x0, y0, ppm, derulare, v, q, o = 1}) => {
	if (o <= 0.001) return null;
	const nLinii = 6;
	const XA = 7.2;
	const XB = -2.0;
	const lung = XA - XB;
	const out: React.ReactNode[] = [];
	const opac = (0.12 + 0.48 * Math.min(1, Math.max(0, q))) * o;
	for (let k = 0; k < nLinii; k++) {
		const d = 0.1 + k * 0.17; // distanța față de caroserie, m
		const atenuare = Math.exp(-k * 0.16);
		const y = (x: number) => (sus(x) - 0.45) * atenuare + 0.45 + d;
		const pas = 1.6 + aleator(k * 13.1) * 0.9;
		const streak = Math.min(pas * 0.97, 0.35 + v / 30);
		const decal = aleator(k * 7.7) * pas;
		const n = Math.ceil(lung / pas) + 1;
		for (let i = 0; i < n; i++) {
			const pos = (((i * pas + decal + derulare) % lung) + lung) % lung;
			const xa = XA - pos;
			const xb = xa - streak;
			const capete = Math.min(1, (XA - xa) / (lung * 0.15), (xb - XB) / (lung * 0.15));
			if (capete <= 0) continue;
			const pts: string[] = [];
			for (let j = 0; j <= 4; j++) {
				const x = xa + (xb - xa) * (j / 4);
				pts.push(`${(x0 + x * ppm).toFixed(1)},${(y0 - y(x) * ppm).toFixed(1)}`);
			}
			out.push(<polyline key={`${k}-${i}`} points={pts.join(' ')} fill="none" stroke={L.linie2} strokeWidth={G.aer} opacity={capete} vectorEffect="non-scaling-stroke" strokeLinecap="round" />);
		}
	}
	return <g opacity={opac}>{out}</g>;
};
