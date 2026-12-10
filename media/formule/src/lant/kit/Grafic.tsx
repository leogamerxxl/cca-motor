import React from 'react';
import {useCamera} from './Scena';
import {G, H, L, T, versalete} from './tema';

const NS = {vectorEffect: 'non-scaling-stroke' as const, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};

/**
 * Grafic minim (STIL §9): două axe subțiri, o singură curbă desenată de acțiune până la `pana` (0..1 pe axa x),
 * punctul curent. (x, y) = originea în lume; l, h = mărimile axelor (px). `f(u)` ∈ [0, 1].
 */
export const Grafic: React.FC<{
	x: number;
	y: number;
	l: number;
	h: number;
	f: (u: number) => number;
	pana?: number;
	axe?: number;
	o?: number;
	punct?: boolean;
	orizontala?: {v: number; o: number}; // o dreaptă orizontală (ex. rularea)
	tic?: {u: number; o: number}; // un tic mic pe axa x
	fantomaDupa?: boolean; // restul curbei, întrerupt, gri
}> = ({x, y, l, h, f, pana = 1, axe = 1, o = 1, punct = true, orizontala, tic, fantomaDupa = false}) => {
	const {z} = useCamera();
	if (o <= 0.001) return null;
	const n = 90;
	const pts: string[] = [];
	const rest: string[] = [];
	for (let i = 0; i <= n; i++) {
		const u = i / n;
		const q = `${(x + u * l).toFixed(1)},${(y - f(u) * h).toFixed(1)}`;
		if (u <= pana) pts.push(q);
		else rest.push(q);
	}
	if (pana < 1) pts.push(`${(x + pana * l).toFixed(1)},${(y - f(pana) * h).toFixed(1)}`);
	const t = G.tic / z;
	return (
		<g opacity={o}>
			<g opacity={axe}>
				<line x1={x} y1={y} x2={x + l * 1.04} y2={y} stroke={L.linie2} strokeWidth={G.cota} {...NS} />
				<line x1={x} y1={y} x2={x} y2={y - h * 1.08} stroke={L.linie2} strokeWidth={G.cota} {...NS} />
			</g>
			{orizontala && orizontala.o > 0 ? (
				<line x1={x} y1={y - orizontala.v * h} x2={x + l} y2={y - orizontala.v * h} stroke={L.linie2} strokeWidth={G.cota} opacity={orizontala.o} strokeDasharray="4 4" {...NS} />
			) : null}
			{fantomaDupa && rest.length > 1 ? <polyline points={[pts[pts.length - 1], ...rest].join(' ')} fill="none" stroke={L.linie3} strokeWidth={G.cota} strokeDasharray="3 4" {...NS} /> : null}
			{pts.length > 1 ? <polyline points={pts.join(' ')} fill="none" stroke={L.linie} strokeWidth={G.curba} {...NS} /> : null}
			{punct && pana > 0 ? <circle cx={x + pana * l} cy={y - f(pana) * h} r={3.2 / z} fill={L.linie} /> : null}
			{tic && tic.o > 0 ? <line x1={x + tic.u * l} y1={y - t / 2} x2={x + tic.u * l} y2={y + t / 2} stroke={L.linie} strokeWidth={1.4} opacity={tic.o} {...NS} /> : null}
		</g>
	);
};

/** Titlul actului: versalete mici, centrat, pe negru (strat `deasupra`). Fără întrebare-propoziție în film. */
export const TitluAct: React.FC<{titlu: string; oTitlu: number}> = ({titlu, oTitlu}) =>
	oTitlu > 0 ? (
		<div style={{position: 'absolute', left: 0, right: 0, top: H * 0.47, textAlign: 'center', opacity: oTitlu}}>
			<span style={versalete(T.titlu, L.linie2)}>{titlu}</span>
		</div>
	) : null;
