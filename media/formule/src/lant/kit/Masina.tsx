import React from 'react';
import {G, L} from './tema';

// Profilul lateral al mașinii (fastback cu 4 uși, clasa AMG GT 63 4-door), în metri, după silueta din
// media/blender/previews/car_side_xray.png: lungime 5,05 m, înălțime 1,45 m, ampatament 2,95 m.
// Originea: capătul din spate, la sol; x spre față, y în sus.

export const MASINA = {
	lungime: 5.05,
	inaltime: 1.45,
	xSpate: 1.12, // centrul roții din spate
	xFata: 4.07, // centrul roții din față
	acoperis: [2.0, 1.44] as [number, number], // un punct pe acoperiș (pentru jetoane, omuleț)
	spateSus: [0.1, 0.98] as [number, number], // buza portbagajului
	contactSpate: [0.045, 0.925] as [number, number], // fața din spate, sub buză: aici se sprijină palmele
	centruMasa: 1.12, // (m, de la spate) se recalculează în scene din f_fata: x = xSpate + f_fata · ampatament
	bot: [5.03, 0.6] as [number, number],
};

type Pt = [number, number];

/** Spline Catmull–Rom prin puncte → drum SVG (cubic Bézier). */
export const spline = (p: Pt[], inchis = false, tensiune = 0.5): string => {
	const n = p.length;
	const g = (i: number) => (inchis ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
	let d = `M${p[0][0].toFixed(2)},${p[0][1].toFixed(2)}`;
	const lim = inchis ? n : n - 1;
	for (let i = 0; i < lim; i++) {
		const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
		const k = tensiune / 3;
		const c1: Pt = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
		const c2: Pt = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
		d += ` C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
	}
	return inchis ? d + ' Z' : d;
};

const arc = (cx: number, cy: number, R: number, a0: number, a1: number, n = 14): Pt[] => {
	const o: Pt[] = [];
	for (let i = 0; i <= n; i++) {
		const a = a0 + ((a1 - a0) * i) / n;
		o.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]);
	}
	return o;
};

// Conturul superior (spline neted) și partea de jos (cu pasajele roților).
const SUS: Pt[] = [
	[0.12, 0.27],
	[0.03, 0.42],
	[0.0, 0.66],
	[0.04, 0.88],
	[0.11, 0.985],
	[0.45, 1.01],
	[1.05, 1.17],
	[1.75, 1.36],
	[2.4, 1.445],
	[2.95, 1.405],
	[3.38, 1.24],
	[3.75, 1.045],
	[4.3, 0.955],
	[4.78, 0.85],
	[4.99, 0.72],
	[5.05, 0.55],
	[5.02, 0.38],
	[4.9, 0.25],
];
const RARC = 0.405;

/** Înălțimea acoperișului (m) la abscisa x (m, de la spate), pe conturul superior (interpolare liniară). */
export const acoperis = (x: number): number => {
	const P = SUS.slice(3, 14);
	if (x <= P[0][0]) return P[0][1];
	for (let i = 1; i < P.length; i++) if (x <= P[i][0]) return P[i - 1][1] + ((P[i][1] - P[i - 1][1]) * (x - P[i - 1][0])) / (P[i][0] - P[i - 1][0]);
	return P[P.length - 1][1];
};

/** Desenul mașinii, în lume: (x0, y0) = colțul spate-jos (y0 = solul), ppm = px pe metru. */
export const Masina: React.FC<{
	x0: number;
	y0: number;
	ppm: number;
	unghiRoti?: number; // radiani (s/r)
	viteza?: number; // m/s, pentru estomparea spițelor
	r?: number; // raza roții, m (constante.r)
	inclinare?: number; // grade, + = se lasă pe spate (rotire în jurul roții din spate)
	trasare?: number; // 0..1, desenare progresivă (intrarea desenului)
	o?: number;
	fantoma?: boolean;
	interior?: React.ReactNode; // desen „x-ray” în coordonate de mașină (m), sub contur
	rotiProprii?: number; // unghi separat pentru roata din spate (patinare)
}> = ({x0, y0, ppm, unghiRoti = 0, viteza = 0, r = 0.35, inclinare = 0, trasare = 1, o = 1, fantoma = false, interior, rotiProprii}) => {
	if (o <= 0.001) return null;
	const jos: Pt[] = [
		...arc(MASINA.xFata, r, RARC, -0.25, Math.PI + 0.25),
		[3.2, 0.235],
		[2.1, 0.235],
		...arc(MASINA.xSpate, r, RARC, -0.25, Math.PI + 0.25),
	];
	const corp = spline(SUS) + ' L' + jos.map((q) => `${q[0].toFixed(3)},${q[1].toFixed(3)}`).join(' L') + ' Z';
	const geam = spline([
		[0.95, 1.075],
		[1.6, 1.265],
		[2.4, 1.36],
		[2.95, 1.325],
		[3.4, 1.12],
		[3.52, 1.065],
	]) + ' L0.95,1.075 Z';
	const lc = fantoma ? L.linie3 : L.linie;
	const st = {vectorEffect: 'non-scaling-stroke' as const, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
	const lungTr = 1;
	const dash = trasare < 1 ? {pathLength: lungTr, strokeDasharray: `${trasare} ${lungTr}`} : {};
	const umplere = fantoma ? 'none' : L.umplere;
	const opUmplere = trasare < 1 ? Math.max(0, (trasare - 0.6) / 0.4) : 1;
	const roata = (cx: number, ung: number, k: string) => {
		const spite = Math.max(0, 1 - Math.max(0, viteza - 12) / 18);
		const sp: React.ReactNode[] = [];
		for (let i = 0; i < 5; i++) {
			const a = -ung + (i * 2 * Math.PI) / 5; // înainte = sens orar pe ecran
			sp.push(
				<line key={i} x1={cx + 0.05 * Math.cos(a)} y1={r + 0.05 * Math.sin(a)} x2={cx + 0.225 * Math.cos(a)} y2={r + 0.225 * Math.sin(a)} stroke={fantoma ? L.linie3 : L.linie2} strokeWidth={G.cota} {...st} opacity={spite} />,
			);
		}
		return (
			<g key={k}>
				<circle cx={cx} cy={r} r={r} fill={umplere} fillOpacity={opUmplere} stroke={lc} strokeWidth={G.contur} {...st} {...dash} />
				<circle cx={cx} cy={r} r={0.235} fill="none" stroke={fantoma ? L.linie3 : L.linie2} strokeWidth={G.cota} {...st} opacity={trasare} />
				<circle cx={cx} cy={r} r={0.045} fill="none" stroke={fantoma ? L.linie3 : L.linie2} strokeWidth={G.cota} {...st} opacity={trasare} />
				{trasare >= 1 ? sp : null}
				{trasare >= 1 && spite < 1 ? <circle cx={cx} cy={r} r={0.15} fill="none" stroke={L.linie3} strokeWidth={G.cota} {...st} opacity={(1 - spite) * 0.8} /> : null}
			</g>
		);
	};
	// coordonate de mașină (m, y în sus) → lume: translate + scale(ppm, −ppm); înclinarea în jurul roții din spate
	const tf = `translate(${x0} ${y0}) scale(${ppm} ${-ppm}) rotate(${inclinare} ${MASINA.xSpate} 0)`;
	return (
		<g opacity={o}>
			{fantoma ? null : (
				<>
					<ellipse cx={x0 + MASINA.xSpate * ppm} cy={y0 + 1} rx={0.42 * ppm} ry={0.035 * ppm} fill="#000" opacity={0.25 * trasare} />
					<ellipse cx={x0 + MASINA.xFata * ppm} cy={y0 + 1} rx={0.42 * ppm} ry={0.035 * ppm} fill="#000" opacity={0.25 * trasare} />
				</>
			)}
			<g transform={tf}>
				<path d={corp} fill={umplere} fillOpacity={opUmplere} stroke={lc} strokeWidth={G.contur} {...st} {...dash} strokeDasharray={fantoma ? '6 5' : dash.strokeDasharray} />
				{interior}
				<path d={geam} fill="none" stroke={fantoma ? L.linie3 : L.linie2} strokeWidth={G.cota} {...st} opacity={trasare >= 1 ? 1 : Math.max(0, trasare - 0.5) * 2} />
				{roata(MASINA.xSpate, rotiProprii ?? unghiRoti, 's')}
				{roata(MASINA.xFata, unghiRoti, 'f')}
			</g>
		</g>
	);
};

/** Punctul (m, în coordonatele mașinii) → lume. */
export const dinMasina = (x0: number, y0: number, ppm: number, p: Pt): Pt => [x0 + p[0] * ppm, y0 - p[1] * ppm];
