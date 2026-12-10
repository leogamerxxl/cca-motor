import React from 'react';
import {claritateSpite, SPITE} from './Cinematica';
import {G, H, L} from './tema';

// Profilul lateral al mașinii (fastback cu 4 uși, clasa AMG GT 63 4-door), în metri, după silueta din
// media/blender/previews/car_side_xray.png: lungime 5,05 m, înălțime 1,45 m, ampatament 2,95 m.
// Originea: capătul din spate, la sol; x spre față, y în sus.

export const MASINA = {
	lungime: 5.05,
	inaltime: 1.45,
	xSpate: 1.12, // centrul roții din spate
	xFata: 4.07, // centrul roții din față
	hCentruMasa: 0.5, // înălțimea centrului de masă (poziționare, niciodată text)
	/** centrul de presiune pe bot: la înălțimea centrului ariei frontale */
	presiune: [5.04, 0.62] as [number, number],
};
export const AMPATAMENT = MASINA.xFata - MASINA.xSpate;
/** Abscisa (m, de la spate) a punctului rezultantei forțelor din drum: împărțirea sarcinii pe punți. */
export const xRezultanta = (fFata: number) => MASINA.xSpate + fFata * AMPATAMENT;

type Pt = [number, number];

/** Spline Catmull–Rom prin puncte → drum SVG (cubic Bézier). */
export const spline = (p: Pt[], inchis = false, tensiune = 0.5): string => {
	const n = p.length;
	const g = (i: number) => (inchis ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
	let d = `M${p[0][0].toFixed(3)},${p[0][1].toFixed(3)}`;
	const lim = inchis ? n : n - 1;
	for (let i = 0; i < lim; i++) {
		const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2);
		const k = tensiune / 3;
		const c1: Pt = [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
		const c2: Pt = [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
		d += ` C${c1[0].toFixed(3)},${c1[1].toFixed(3)} ${c2[0].toFixed(3)},${c2[1].toFixed(3)} ${p2[0].toFixed(3)},${p2[1].toFixed(3)}`;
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
const GEAM = spline([
	[0.95, 1.075],
	[1.6, 1.265],
	[2.4, 1.36],
	[2.95, 1.325],
	[3.4, 1.12],
	[3.52, 1.065],
]) + ' L0.95,1.075 Z';

/** Lungimea petei de contact (m) pentru o fracțiune de sarcină pe punte (0,5 = egal): ∝ sarcina normală. */
export const lungimePata = (r: number, sarcina: number) => 0.24 * r * (sarcina / 0.5);

/**
 * Mașina, în lume: (x0, y0) = colțul spate-jos (y0 = solul), ppm = px pe metru.
 * Roțile: unghiul real (∫ v/r dt); spițele trec în disc după pragul de aliasing calculat din r (STIL §7.2).
 * La patinare, `unghiSpate`/`vSpate` dau rotația și viteza periferică reale ale roții din spate (sau ale ambelor).
 * `tangaj` (grade) rotește doar caroseria, în jurul punții din spate. `sarcinaFata` dă lungimea petelor de contact.
 */
export const Masina: React.FC<{
	x0: number;
	y0: number;
	ppm: number;
	unghi?: number;
	v?: number;
	r?: number;
	tangaj?: number;
	trasare?: number;
	o?: number;
	fantoma?: boolean;
	umplere?: number; // 1 = plin (acoperă ce e în spate), 0 = doar contur (radiografie, pentru diagrama de forțe)
	sarcinaFata?: number;
	pete?: number;
	unghiRoti?: {spate: number; fata: number; vSpate: number; vFata: number};
}> = ({x0, y0, ppm, unghi = 0, v = 0, r = 0.35, tangaj = 0, trasare = 1, o = 1, fantoma = false, umplere = 1, sarcinaFata = 0.37, pete = 1, unghiRoti}) => {
	if (o <= 0.001) return null;
	const jos: Pt[] = [
		...arc(MASINA.xFata, r, RARC, -0.25, Math.PI + 0.25),
		[3.2, 0.235],
		[2.1, 0.235],
		...arc(MASINA.xSpate, r, RARC, -0.25, Math.PI + 0.25),
	];
	const corp = spline(SUS) + ' L' + jos.map((q) => `${q[0].toFixed(3)},${q[1].toFixed(3)}`).join(' L') + ' Z';
	const lc = fantoma ? L.linie3 : L.linie;
	const l2 = fantoma ? L.linie3 : L.linie2;
	const st = {vectorEffect: 'non-scaling-stroke' as const, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
	const dash = trasare < 1 ? {pathLength: 1, strokeDasharray: `${trasare} 1`} : fantoma ? {strokeDasharray: `${(0.008 * H) / ppm} ${(0.005 * H) / ppm}`} : {};
	const fill = fantoma ? 'none' : L.umplere;
	const opUmplere = (trasare < 1 ? Math.max(0, (trasare - 0.6) / 0.4) : 1) * umplere;
	const roata = (cx: number, ung: number, vPer: number, k: string) => {
		const cl = claritateSpite(vPer, r);
		const sp: React.ReactNode[] = [];
		for (let i = 0; i < SPITE; i++) {
			const a = -ung + (i * 2 * Math.PI) / SPITE; // înainte = sens orar pe ecran
			sp.push(<line key={i} x1={cx + 0.05 * Math.cos(a)} y1={r + 0.05 * Math.sin(a)} x2={cx + 0.225 * Math.cos(a)} y2={r + 0.225 * Math.sin(a)} stroke={l2} strokeWidth={G.cota} {...st} opacity={cl} />);
		}
		return (
			<g key={k}>
				<circle cx={cx} cy={r} r={r} fill={fill} fillOpacity={opUmplere} stroke={lc} strokeWidth={G.contur} {...st} {...dash} />
				<circle cx={cx} cy={r} r={0.235} fill="none" stroke={l2} strokeWidth={G.cota} {...st} opacity={trasare} />
				<circle cx={cx} cy={r} r={0.045} fill="none" stroke={l2} strokeWidth={G.cota} {...st} opacity={trasare} />
				{trasare >= 1 && cl > 0.001 ? sp : null}
				{trasare >= 1 && cl < 1 ? (
					<g opacity={(1 - cl) * 0.4}>
						<circle cx={cx} cy={r} r={0.19} fill="none" stroke={L.linie2} strokeWidth={G.cota} {...st} />
						<circle cx={cx} cy={r} r={0.14} fill="none" stroke={L.linie2} strokeWidth={G.cota} {...st} />
						<circle cx={cx} cy={r} r={0.09} fill="none" stroke={L.linie2} strokeWidth={G.cota} {...st} />
					</g>
				) : null}
			</g>
		);
	};
	const tfCorp = `translate(${x0} ${y0}) scale(${ppm} ${-ppm}) rotate(${tangaj} ${MASINA.xSpate} ${r})`;
	const tfRoti = `translate(${x0} ${y0}) scale(${ppm} ${-ppm})`;
	const pata = (xc: number, s: number) => {
		const l = lungimePata(r, s) * ppm;
		return <line x1={x0 + xc * ppm - l / 2} x2={x0 + xc * ppm + l / 2} y1={y0} y2={y0} stroke={lc} strokeWidth={0.004 * H} strokeLinecap="butt" opacity={pete * trasare} />;
	};
	const uS = unghiRoti?.spate ?? unghi;
	const uF = unghiRoti?.fata ?? unghi;
	return (
		<g opacity={o}>
			{fantoma ? null : (
				<>
					<ellipse cx={x0 + MASINA.xSpate * ppm} cy={y0 + 1} rx={0.42 * ppm} ry={Math.max(1.5, 0.03 * ppm)} fill="#000" opacity={0.3 * trasare} />
					<ellipse cx={x0 + MASINA.xFata * ppm} cy={y0 + 1} rx={0.42 * ppm} ry={Math.max(1.5, 0.03 * ppm)} fill="#000" opacity={0.3 * trasare} />
				</>
			)}
			<g transform={tfCorp}>
				<path d={corp} fill={fill} fillOpacity={opUmplere} stroke={lc} strokeWidth={G.contur} {...st} {...dash} />
				<path d={GEAM} fill="none" stroke={l2} strokeWidth={G.cota} {...st} opacity={trasare >= 1 ? 1 : Math.max(0, trasare - 0.5) * 2} strokeDasharray={fantoma ? `${(0.006 * H) / ppm} ${(0.004 * H) / ppm}` : undefined} />
			</g>
			<g transform={tfRoti}>
				{roata(MASINA.xSpate, uS, unghiRoti?.vSpate ?? v, 's')}
				{roata(MASINA.xFata, uF, unghiRoti?.vFata ?? v, 'f')}
			</g>
			{fantoma ? null : (
				<>
					{pata(MASINA.xSpate, 1 - sarcinaFata)}
					{pata(MASINA.xFata, sarcinaFata)}
				</>
			)}
		</g>
	);
};

/** Punctul (m, în coordonatele mașinii) → lume. */
export const dinMasina = (x0: number, y0: number, ppm: number, p: Pt): Pt => [x0 + p[0] * ppm, y0 - p[1] * ppm];
