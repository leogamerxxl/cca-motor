import React from 'react';
import {random} from 'remotion';
import {ro} from './fmt';
import {C, FONT_TEXT} from './tema';

/**
 * „Bazinul de tensiune” din scenele 7–8: nivelul apei = tensiunea indusă (ω_e·ψ), zidul = V_m al invertorului.
 * Toate mărimile se dau în volți; `y(V)` le transformă în coordonate de ecran.
 */
export type ScaraV = {sol: number; pxPeV: number};
export const yV = (s: ScaraV, V: number) => s.sol - V * s.pxPeV;

/** Apa: poligon cu suprafață ondulată care curge spre stânga (valul vine din dreapta). */
export const Apa: React.FC<{
	frame: number;
	x0: number;
	x1: number;
	sol: number;
	y: number;
	color?: string;
	amp?: number;
	opacity?: number;
}> = ({frame, x0, x1, sol, y, color = C.cyan, amp = 7, opacity = 1}) => {
	if (y >= sol - 1) return null;
	const pts: string[] = [];
	const n = 48;
	for (let i = 0; i <= n; i++) {
		const x = x0 + ((x1 - x0) * i) / n;
		const yy = y + Math.sin(x * 0.028 + frame * 0.22) * amp + Math.sin(x * 0.061 - frame * 0.13) * amp * 0.45;
		pts.push(`${x.toFixed(1)},${Math.min(sol, yy).toFixed(1)}`);
	}
	const suprafata = `M${pts.join(' L')}`;
	return (
		<g opacity={opacity}>
			<path d={`${suprafata} L${x1},${sol} L${x0},${sol} Z`} fill={color} fillOpacity={0.16} />
			{/* dungi de adâncime */}
			{[0.35, 0.65].map((q) => (
				<line key={q} x1={x0 + 10} x2={x1 - 10} y1={y + (sol - y) * q} y2={y + (sol - y) * q} stroke={color} strokeOpacity={0.08} strokeWidth={10} />
			))}
			<path d={suprafata} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" style={{filter: `drop-shadow(0 0 10px ${color})`}} />
		</g>
	);
};

/** Zidul (V_m): cărămizi, înălțime animată h ∈ [0, 1]. */
export const Zid: React.FC<{x: number; w: number; sol: number; yTop: number; h?: number; color?: string; tremur?: number}> = ({
	x,
	w,
	sol,
	yTop,
	h = 1,
	color = C.alb,
	tremur = 0,
}) => {
	const H = (sol - yTop) * h;
	if (H <= 0) return null;
	const rand = 34;
	const randuri = Math.ceil(H / rand);
	return (
		<g transform={`translate(${tremur} 0)`}>
			<rect x={x} y={sol - H} width={w} height={H} fill="#151b29" stroke={color} strokeWidth={4} />
			{new Array(randuri).fill(0).map((_, i) => {
				const yy = sol - (i + 1) * rand;
				if (yy < sol - H) return null;
				const ofs = i % 2 ? w / 2 : 0;
				return (
					<g key={i} stroke={color} strokeOpacity={0.25} strokeWidth={2}>
						<line x1={x} x2={x + w} y1={yy} y2={yy} />
						<line x1={x + ofs + w / 4} x2={x + ofs + w / 4} y1={yy} y2={yy + rand} />
					</g>
				);
			})}
			<rect x={x - 8} y={sol - H - 10} width={w + 16} height={14} rx={4} fill={C.cyan} style={{filter: `drop-shadow(0 0 10px ${C.cyan})`}} />
		</g>
	);
};

/** Riglă verticală în volți. */
export const RiglaV: React.FC<{s: ScaraV; x: number; max: number; pas?: number; opacity?: number}> = ({s, x, max, pas = 100, opacity = 1}) => (
	<g opacity={opacity}>
		<line x1={x} y1={s.sol} x2={x} y2={yV(s, max) - 10} stroke={C.textSlab} strokeWidth={3} />
		{new Array(Math.floor(max / pas) + 1).fill(0).map((_, i) => {
			const u = i * pas;
			const y = yV(s, u);
			return (
				<g key={u}>
					<line x1={x - 10} y1={y} x2={x + 10} y2={y} stroke={C.textSlab} strokeWidth={3} />
					<text x={x - 18} y={y + 9} textAnchor="end" fill={C.textSlab} fontSize={24} fontFamily={FONT_TEXT} fontWeight={600}>
						{ro(u)} V
					</text>
				</g>
			);
		})}
	</g>
);

/** Stropi care sar peste zid (deversare). */
export const Stropi: React.FC<{frame: number; x: number; y: number; start: number; stop?: number; color?: string; dir?: 1 | -1}> = ({
	frame,
	x,
	y,
	start,
	stop = 99999,
	color = C.cyan,
	dir = -1,
}) => {
	const out: React.ReactNode[] = [];
	for (let k = start; k <= Math.min(frame, stop); k += 2) {
		const age = frame - k;
		if (age > 26) continue;
		const vx = dir * (3 + random(`st${k}`) * 6);
		const vy = -(6 + random(`sv${k}`) * 7);
		const xx = x + vx * age;
		const yy = y + vy * age + 0.7 * age * age;
		out.push(<circle key={k} cx={xx} cy={yy} r={5 + random(`sr${k}`) * 5} fill={color} opacity={(1 - age / 26) * 0.8} />);
	}
	return <g>{out}</g>;
};
