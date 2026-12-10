import React from 'react';
import {NS, useCamera} from './Scena';
import {G, H, L, T, versalete} from './tema';

/**
 * Grafic minim (STIL §9): două axe subțiri, o singură curbă desenată de acțiune până la `pana` (0..1 pe axa x),
 * punctele măsurate puse înaintea curbei. (x, y) = originea în lume; l, h = mărimile axelor (px).
 * `f(u)` dă înălțimea în px (nu normalizată), ca scara verticală să poată fi chiar scara forțelor.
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
	oCurba?: number;
	punct?: boolean;
	orizontala?: {y: number; o: number; p?: number};
	tic?: {u: number; o: number};
	puncte?: {u: number; y: number; o: number}[];
	fantomaDupa?: boolean;
}> = ({x, y, l, h, f, pana = 1, axe = 1, o = 1, oCurba = 1, punct = true, orizontala, tic, puncte = [], fantomaDupa = false}) => {
	const {z} = useCamera();
	if (o <= 0.001) return null;
	const n = 120;
	const pts: string[] = [];
	const rest: string[] = [];
	for (let i = 0; i <= n; i++) {
		const u = i / n;
		const q = `${(x + u * l).toFixed(1)},${(y - f(u)).toFixed(1)}`;
		if (u <= pana) pts.push(q);
		else rest.push(q);
	}
	if (pana < 1 && pana > 0) pts.push(`${(x + pana * l).toFixed(1)},${(y - f(pana)).toFixed(1)}`);
	const t = G.tic / z;
	return (
		<g opacity={o}>
			{axe > 0 ? (
				<g>
					<line x1={x} y1={y} x2={x + l * 1.04 * axe} y2={y} stroke={L.linie2} strokeWidth={G.cota} {...NS} />
					<line x1={x} y1={y} x2={x} y2={y - h * axe} stroke={L.linie2} strokeWidth={G.cota} {...NS} />
				</g>
			) : null}
			{orizontala && orizontala.o > 0 ? (
				<line x1={x} y1={y - orizontala.y} x2={x + l * (orizontala.p ?? 1)} y2={y - orizontala.y} stroke={L.linie2} strokeWidth={G.cota} opacity={orizontala.o} strokeDasharray={`${0.004 * H} ${0.004 * H}`} {...NS} />
			) : null}
			{fantomaDupa && rest.length > 1 && pts.length ? <polyline points={[pts[pts.length - 1], ...rest].join(' ')} fill="none" stroke={L.linie3} strokeWidth={G.cota} strokeDasharray="3 4" {...NS} /> : null}
			{pts.length > 1 && oCurba > 0 ? <polyline points={pts.join(' ')} fill="none" stroke={L.linie} strokeWidth={G.curba} opacity={oCurba} {...NS} /> : null}
			{puncte.map((q, i) => (q.o > 0 ? <circle key={i} cx={x + q.u * l} cy={y - q.y} r={(0.0045 * H) / z} fill={L.linie} opacity={q.o} /> : null))}
			{punct && pana > 0 && oCurba > 0 ? <circle cx={x + pana * l} cy={y - f(pana)} r={(0.003 * H) / z} fill={L.linie} opacity={oCurba} /> : null}
			{tic && tic.o > 0 ? <line x1={x + tic.u * l} y1={y - t / 2} x2={x + tic.u * l} y2={y + t / 2} stroke={L.linie} strokeWidth={1.4} opacity={tic.o} {...NS} /> : null}
		</g>
	);
};

/** Titlul actului: versalete mici, centrat, pe negru (strat `deasupra`). */
export const TitluAct: React.FC<{titlu: string; oTitlu: number; y?: number}> = ({titlu, oTitlu, y = 0.47}) =>
	oTitlu > 0 ? (
		<div style={{position: 'absolute', left: 0, right: 0, top: H * y, textAlign: 'center', opacity: oTitlu}}>
			<span style={versalete(T.titlu, L.linie2)}>{titlu}</span>
		</div>
	) : null;
