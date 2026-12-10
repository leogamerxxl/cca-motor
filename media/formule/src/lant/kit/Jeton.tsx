import React from 'react';
import {Tex} from './Formula';
import {Nr} from './Masura';
import {G, H, L, SERIF, T, versalete} from './tema';

export type VariantaJeton = 'plin' | 'provizoriu' | 'nu' | 'functie' | 'fantoma';

/**
 * Jetonul-rezultat (STIL §5): o carte mică, albă pe negru, cu simbolul (KaTeX), valoarea și unitatea. Este un
 * obiect (se cară, se pune, cade), nu un panou. Id-ul pasului (lant.json) NU se scrie pe jeton: îl folosesc doar
 * firul (poziția ticului) și pagina web (sursa datelor).
 * Variante: provizoriu (contur întrerupt), nu (colț crestat + „NU”), funcție (mică curbă), fantomă (gri, întrerupt).
 * `compact`: doar simbolul (jetonul cărat de omuleț; valoarea apare când e pus jos).
 * Fără `simbol`: dosul unei cărți (teancul de jetoane încă nefolosite).
 */
export const Jeton: React.FC<{
	simbol?: string;
	valoare?: string;
	unitate?: string;
	id?: string;
	varianta?: VariantaJeton;
	curba?: (x: number) => number; // pentru varianta „funcție”: y(x) pe [0, 1]
	marime?: number;
	nota?: string;
	compact?: boolean;
}> = ({simbol, valoare, unitate, varianta = 'plin', curba, marime = T.jeton, nota, compact = false}) => {
	const fant = varianta === 'fantoma';
	const c = fant ? L.linie3 : L.linie;
	const crestat = varianta === 'nu';
	const n = 0.012 * H;
	const contur = varianta === 'provizoriu' || fant ? 'dashed' : 'solid';
	let mini: React.ReactNode = null;
	if (varianta === 'functie' && curba && !compact) {
		const pts: string[] = [];
		for (let i = 0; i <= 16; i++) pts.push(`${(i / 16) * 26},${26 - curba(i / 16) * 24}`);
		mini = (
			<svg width={30} height={30} viewBox="-2 -2 30 30" style={{marginRight: 10, flex: 'none'}}>
				<polyline points="0,0 0,26 26,26" fill="none" stroke={L.linie3} strokeWidth={1} />
				<polyline points={pts.join(' ')} fill="none" stroke={c} strokeWidth={1.4} strokeLinecap="round" />
			</svg>
		);
	}
	return (
		<div
			style={{
				position: 'relative',
				display: 'inline-flex',
				alignItems: 'center',
				minWidth: compact || !simbol ? 0.07 * H : 0.14 * H,
				height: 0.062 * H,
				padding: `0 ${0.016 * H}px`,
				boxSizing: 'border-box',
				background: L.umplere,
				border: `${G.jeton}px ${contur} ${c}`,
				borderRadius: 0.004 * H,
				clipPath: crestat ? `polygon(0 0, calc(100% - ${n}px) 0, 100% ${n}px, 100% 100%, 0 100%)` : undefined,
				justifyContent: 'center',
				fontFamily: SERIF,
				color: c,
			}}
		>
			{crestat ? (
				<>
					<svg width={n} height={n} style={{position: 'absolute', right: -1, top: -1}}>
						<line x1={0} y1={0} x2={n} y2={n} stroke={c} strokeWidth={G.jeton * 1.3} />
					</svg>
					<span style={{...versalete(T.jetonNota, L.linie2), position: 'absolute', right: n + 2, top: 0.005 * H}}>NU</span>
				</>
			) : null}
			{mini}
			{/* dosul cărții: hașură fină + chenar interior, ca să se citească „carte întoarsă”, nu „cutie goală” */}
			{!simbol ? (
				<div
					style={{
						position: 'absolute',
						inset: 0.008 * H,
						border: `1px solid ${L.linie3}`,
						borderRadius: 0.002 * H,
						backgroundImage: `repeating-linear-gradient(45deg, ${L.linie3} 0 1px, transparent 1px 7px)`,
						opacity: 0.8,
					}}
				/>
			) : null}
			{simbol ? <Tex tex={simbol} marime={marime} culoare={c} /> : null}
			{valoare != null && !compact ? (
				<span style={{fontSize: marime, marginLeft: '0.3em', fontVariantNumeric: 'lining-nums tabular-nums', lineHeight: 1, whiteSpace: 'nowrap'}}>
					<span style={{color: fant ? L.linie3 : L.linie2}}>=</span> <Nr s={valoare} />
					{unitate ? <span style={{fontSize: '0.85em', marginLeft: '0.25em', color: fant ? L.linie3 : L.linie2}}>{unitate}</span> : null}
				</span>
			) : null}
			{nota && !compact ? <span style={{...versalete(T.jetonNota, L.linie2), position: 'absolute', left: '50%', top: '100%', transform: 'translate(-50%, 0.7em)'}}>{nota}</span> : null}
		</div>
	);
};

/** Un teanc de jetoane cărate: se vede doar cel de sus; restul sunt muchii (nu se socotesc ca text). */
export const Teanc: React.FC<{n: number; children: React.ReactNode}> = ({n, children}) => (
	<div style={{position: 'relative', display: 'inline-block'}}>
		{Array.from({length: Math.max(0, n - 1)}).map((_, i) => (
			<div
				key={i}
				style={{
					position: 'absolute',
					inset: 0,
					transform: `translate(${(n - 1 - i) * 4}px, ${(n - 1 - i) * 5}px)`,
					background: L.umplere,
					border: `${G.jeton}px solid ${L.linie2}`,
					borderRadius: 0.004 * H,
				}}
			/>
		))}
		<div style={{position: 'relative'}}>{children}</div>
	</div>
);
