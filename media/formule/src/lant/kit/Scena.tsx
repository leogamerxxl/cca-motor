import React, {createContext, useContext} from 'react';
import {BANDA_FIR, G, H, L, SOL_ADANC, SOL_Y, W} from './tema';
import {aleator} from './timp';

/** Camera 2D: punctul din lume aflat în centrul cadrului și zoom-ul. */
export type Camera = {x: number; y: number; z: number};
export const CAM0: Camera = {x: W / 2, y: H / 2, z: 1};

const Ctx = createContext<Camera>(CAM0);
export const useCamera = () => useContext(Ctx);

export const laEcran = (c: Camera, x: number, y: number) => ({x: (x - c.x) * c.z + W / 2, y: (y - c.y) * c.z + H / 2});

/**
 * Element HTML (text, formulă, jeton) ancorat într-un punct din lume. `ax`, `ay` ∈ [0, 1]: punctul de ancorare
 * din propria cutie (0,5/0,5 = centru; 0/0,5 = stânga-mijloc). Se scalează cu camera, ca restul lumii.
 */
export const InLume: React.FC<{
	x: number;
	y: number;
	ax?: number;
	ay?: number;
	o?: number;
	rot?: number;
	scala?: number;
	children: React.ReactNode;
}> = ({x, y, ax = 0.5, ay = 0.5, o = 1, rot = 0, scala = 1, children}) => {
	const c = useCamera();
	if (o <= 0.001) return null;
	const p = laEcran(c, x, y);
	return (
		<div
			style={{
				position: 'absolute',
				left: p.x,
				top: p.y,
				opacity: o,
				transform: `translate(${-ax * 100}%, ${-ay * 100}%) scale(${c.z * scala}) rotate(${rot}deg)`,
				transformOrigin: `${ax * 100}% ${ay * 100}%`,
				whiteSpace: 'nowrap',
				pointerEvents: 'none',
			}}
		>
			{children}
		</div>
	);
};

/** Stele rare, statice, cu paralaxă 0,05 la panoramare (STIL §2). */
const Stele: React.FC<{cam: Camera; n?: number; o?: number}> = ({cam, n = 46, o = 1}) => {
	const px = -(cam.x - W / 2) * cam.z * 0.05;
	const py = -(cam.y - H / 2) * cam.z * 0.05;
	const out: React.ReactNode[] = [];
	for (let i = 0; i < n; i++) {
		const x = (((aleator(i + 1) * W * 1.2 + px) % (W * 1.2)) + W * 1.2) % (W * 1.2) - W * 0.1;
		const y = aleator(i + 101) * H * 0.75 + py;
		const r = 0.5 + aleator(i + 201) * 0.7;
		const a = (0.08 + aleator(i + 301) * 0.22) * o;
		out.push(<circle key={i} cx={x} cy={y} r={r} fill={L.stea} opacity={a} />);
	}
	return <g>{out}</g>;
};

/**
 * Solul: „masa” gri plată (gradient vertical sus → jos, singurul gradient permis), cu muchia din față dreaptă.
 * `derulare` (px în lume) mișcă semnele de pe sol și stâlpii rari, când camera „merge” cu mașina.
 */
const Sol: React.FC<{cam: Camera; derulare: number; semne: boolean; stalpi: number}> = ({cam, derulare, semne, stalpi}) => {
	const x0 = cam.x - W / cam.z;
	const x1 = cam.x + W / cam.z;
	const sem: React.ReactNode[] = [];
	if (semne) {
		const pas = 260;
		const k0 = Math.floor((x0 + derulare) / pas) - 1;
		const k1 = Math.ceil((x1 + derulare) / pas) + 1;
		for (let k = k0; k <= k1; k++) {
			const x = k * pas - derulare;
			const lat = 10 + aleator(k * 7.3) * 16;
			const adanc = 0.025 + aleator(k * 3.1) * 0.08;
			sem.push(<line key={k} x1={x} x2={x + lat} y1={SOL_Y + SOL_ADANC * adanc} y2={SOL_Y + SOL_ADANC * adanc} stroke="#000" strokeOpacity={0.13} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />);
		}
	}
	const st: React.ReactNode[] = [];
	if (stalpi > 0) {
		const pas = 1400;
		const k0 = Math.floor((x0 + derulare * 0.7) / pas) - 1;
		const k1 = Math.ceil((x1 + derulare * 0.7) / pas) + 1;
		for (let k = k0; k <= k1; k++) {
			const x = k * pas - derulare * 0.7; // stâlpii sunt mai departe: paralaxă 0,7
			st.push(<line key={k} x1={x} x2={x} y1={SOL_Y + 1} y2={SOL_Y - 0.2 * H} stroke={L.linie3} strokeOpacity={stalpi} strokeWidth={G.cota} vectorEffect="non-scaling-stroke" />);
		}
	}
	return (
		<g>
			<defs>
				<linearGradient id="solGrad" x1="0" x2="0" y1="0" y2="1">
					<stop offset="0" stopColor={L.solSus} />
					<stop offset="0.36" stopColor={L.solMij} />
					<stop offset="0.86" stopColor={L.solJos} />
				</linearGradient>
			</defs>
			{st}
			<rect x={x0} y={SOL_Y} width={x1 - x0} height={SOL_ADANC} fill="url(#solGrad)" />
			<rect x={x0} y={SOL_Y + SOL_ADANC - 1} width={x1 - x0} height={H / cam.z + 4 * H} fill={L.solJos} />
			{sem}
		</g>
	);
};

/**
 * Scena: fundal aproape negru, stele rare, sol opțional, lumea în transformarea camerei.
 * `lume` = desen SVG în coordonatele lumii; `html` = text ancorat în lume (InLume); `ecran` = straturi fixe (fir, titluri).
 */
export const Scena: React.FC<{
	cam: Camera;
	sol?: boolean;
	derulare?: number;
	semne?: boolean;
	stalpi?: number;
	stele?: number;
	lume?: React.ReactNode;
	html?: React.ReactNode;
	ecran?: React.ReactNode;
	/** strat peste negru (doar titlul actului, pe negru) */
	deasupra?: React.ReactNode;
	negru?: number;
}> = ({cam, sol = true, derulare = 0, semne = true, stalpi = 0, stele = 1, lume, html, ecran, deasupra, negru = 0}) => {
	const t = `translate(${W / 2} ${H / 2}) scale(${cam.z}) translate(${-cam.x} ${-cam.y})`;
	return (
		<Ctx.Provider value={cam}>
			<div style={{position: 'absolute', inset: 0, background: L.fundal, overflow: 'hidden'}}>
				<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0}}>
					<Stele cam={cam} o={stele} />
					<g transform={t}>
						{sol ? <Sol cam={cam} derulare={derulare} semne={semne} stalpi={stalpi} /> : null}
						{lume}
					</g>
				</svg>
				<div style={{position: 'absolute', inset: 0}}>{html}</div>
				{/* banda neagră a firului: un strat de ecran, camera nu o acoperă */}
				<div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: BANDA_FIR, background: L.fundal}} />
				<div style={{position: 'absolute', inset: 0}}>{ecran}</div>
				{/* negrul acoperă toate straturile deodată (intrarea și ieșirea actului) */}
				{negru > 0 ? <div style={{position: 'absolute', inset: 0, background: L.fundal, opacity: negru}} /> : null}
				{deasupra ? <div style={{position: 'absolute', inset: 0}}>{deasupra}</div> : null}
			</div>
		</Ctx.Provider>
	);
};
