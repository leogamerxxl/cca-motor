import React from 'react';
import {Tex} from './Formula';
import {G, H, L, W} from './tema';

/**
 * Pașii pilotului, în ordinea filmului (id-urile din lant/lant.json rămân interne: ele leagă jetonul de tic și
 * de sursa datelor pe pagina web; pe ecran nu se scriu niciodată). `s` = simbolul rezultatului, scris mic sub
 * ticul curent. Ultimul tic („mai departe”) este restul lanțului: motorul, bateria, convertoarele.
 */
export const PASI: {id: string; s: string}[] = [
	{id: 'P01', s: 'M,\\ v_{max}'},
	{id: 'P02', s: '\\mu,\\ \\rho,\\ g'},
	{id: 'F01', s: 'F_f,\\ F_{ra}'},
	{id: 'F05', s: 'P_n'},
	{id: 'F02', s: 'F_a'},
	{id: 'F03', s: 'P_{max}'},
	{id: 'F04', s: '\\Delta P'},
	{id: 'URM', s: '\\to'},
];

export const FIR_Y = H - 0.04 * H;
const X0 = 0.3 * W;
const X1 = 0.7 * W;

/** Poziția pe ecran a ticului unui pas. */
export const ticX = (id: string) => {
	const i = Math.max(0, PASI.findIndex((p) => p.id === id));
	return X0 + ((X1 - X0) * i) / (PASI.length - 1);
};
export const FIR_CAPAT = X1;

export type StareTic = 'viitor' | 'trecut' | 'curent' | 'jumatate';

/**
 * Firul de jos (STIL §6): o linie subțire cu un tic pentru fiecare pas al pilotului, pe o bandă neagră pe care
 * camera n-o acoperă. Trecute: gri deschis, cu jetonul lor (un mic dreptunghi) deasupra; curent: alb, mai înalt,
 * cu simbolul rezultatului dedesubt (singurul text al firului); viitoare: gri închis. Ultimul tic („mai departe”)
 * e întrerupt. `fire`: fire subțiri dintr-un punct al ecranului spre un tic (trimiteri înainte).
 */
export const Fir: React.FC<{
	stari?: Record<string, StareTic>;
	curent?: string;
	jetoane?: string[];
	fire?: {x: number; y: number; id: string; p: number}[];
	o?: number;
}> = ({stari = {}, curent, jetoane = [], fire = [], o = 1}) => {
	const h = 0.01 * H;
	const NS = {vectorEffect: 'non-scaling-stroke' as const, strokeLinecap: 'round' as const};
	const simbol = PASI.find((p) => p.id === curent)?.s;
	return (
		<div style={{position: 'absolute', inset: 0, opacity: o, pointerEvents: 'none'}}>
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				<line x1={X0} x2={ticX('F04')} y1={FIR_Y} y2={FIR_Y} stroke={L.linie3} strokeWidth={G.fir} {...NS} />
				<line x1={ticX('F04')} x2={X1} y1={FIR_Y} y2={FIR_Y} stroke={L.linie3} strokeWidth={G.fir} strokeDasharray="2 4" {...NS} />
				{PASI.map(({id}) => {
					const s = id === curent ? 'curent' : stari[id] ?? 'viitor';
					const x = ticX(id);
					const hh = s === 'curent' ? h * 1.6 : h;
					const c = s === 'curent' ? L.linie : s === 'viitor' ? L.linie3 : L.linie2;
					return (
						<g key={id}>
							<line x1={x} x2={x} y1={FIR_Y - hh / 2} y2={FIR_Y + hh / 2} stroke={c} strokeWidth={s === 'curent' ? 1.8 : 1.2} opacity={s === 'viitor' ? 0.7 : 1} {...NS} />
							{s === 'jumatate' ? <line x1={x} x2={x} y1={FIR_Y - h} y2={FIR_Y - h * 1.8} stroke={L.linie2} strokeWidth={1.1} {...NS} strokeDasharray="2 2" /> : null}
						</g>
					);
				})}
				{jetoane.map((id) => (
					<rect key={id} x={ticX(id) - 7} y={FIR_Y - h - 12} width={14} height={8} rx={1} fill={L.umplere} stroke={L.linie2} strokeWidth={1} />
				))}
				{fire.map((f, i) => {
					if (f.p <= 0) return null;
					const xt = ticX(f.id);
					const yt = FIR_Y - h - 14;
					const cx = (f.x + xt) / 2;
					const cy = Math.min(f.y, yt) - 0.05 * H;
					return <path key={i} d={`M${f.x},${f.y} Q${cx},${cy} ${xt},${yt}`} fill="none" stroke={L.linie3} strokeWidth={1} pathLength={1} strokeDasharray={`${f.p} 1`} {...NS} />;
				})}
			</svg>
			{simbol && curent ? (
				<div style={{position: 'absolute', left: ticX(curent), top: FIR_Y + h + 2, transform: 'translateX(-50%)'}}>
					<Tex tex={simbol} marime={0.02 * H} culoare={L.linie2} />
				</div>
			) : null}
		</div>
	);
};
