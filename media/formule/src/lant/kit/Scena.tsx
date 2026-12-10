import React, {createContext, useContext} from 'react';
import {BANDA_FIR, G, H, L, SOL_ADANC, SOL_Y, W} from './tema';
import {aleator} from './timp';

/** Camera 2D: punctul din lume aflat în centrul cadrului și zoom-ul. */
export type Camera = {x: number; y: number; z: number};
export const CAM0: Camera = {x: W / 2, y: H / 2, z: 1};

const Ctx = createContext<Camera>(CAM0);
export const useCamera = () => useContext(Ctx);

export const laEcran = (c: Camera, x: number, y: number): [number, number] => [(x - c.x) * c.z + W / 2, (y - c.y) * c.z + H / 2];

/**
 * Element HTML (formulă KaTeX) ancorat într-un punct din lume. `ax`, `ay` ∈ [0, 1]: punctul de ancorare din
 * propria cutie (0,5/0,5 = centru; 0/0,5 = stânga-mijloc). Se scalează cu camera, ca restul lumii.
 */
export const InLume: React.FC<{
	x: number;
	y: number;
	ax?: number;
	ay?: number;
	o?: number;
	scala?: number;
	children: React.ReactNode;
}> = ({x, y, ax = 0.5, ay = 0.5, o = 1, scala = 1, children}) => {
	const c = useCamera();
	if (o <= 0.001) return null;
	const [px, py] = laEcran(c, x, y);
	return (
		<div
			style={{
				position: 'absolute',
				left: px,
				top: py,
				opacity: o,
				transform: `translate(${-ax * 100}%, ${-ay * 100}%) scale(${c.z * scala})`,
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
const Stele: React.FC<{cam: Camera; n?: number; o?: number}> = ({cam, n = 38, o = 1}) => {
	const px = -(cam.x - W / 2) * cam.z * 0.05;
	const py = -(cam.y - H / 2) * cam.z * 0.05;
	const out: React.ReactNode[] = [];
	for (let i = 0; i < n; i++) {
		const x = ((((aleator(i + 1) * W * 1.2 + px) % (W * 1.2)) + W * 1.2) % (W * 1.2)) - W * 0.1;
		const y = aleator(i + 101) * H * 0.6 + py;
		const r = 0.5 + aleator(i + 201) * 0.6;
		const a = (0.06 + aleator(i + 301) * 0.16) * o;
		out.push(<circle key={i} cx={x} cy={y} r={r} fill={L.stea} opacity={a} />);
	}
	return <g>{out}</g>;
};

/**
 * Drumul ca aparat de măsură (STIL §7.5): ticuri pe muchia solului (mici la 1 m, mari la 10 m, fără cifre) și
 * marcajele benzii (perioada 12 m). Metrul m stă în lume la x = origine + (m − deriva)·ppm: în cadrele fixe
 * deriva = 0 și mașina se mișcă pe riglă; când camera urmărește mașina, deriva = drumul parcurs și rigla curge.
 * Obturator 180°: ce curge se întinde pe drumul unei jumătăți de cadru (v·ppm/60).
 */
export type Drum = {ppm: number; origine: number; deriva: number; v: number; ticuri?: number; marcaje?: number; mici?: boolean};

const Sol: React.FC<{cam: Camera; drum?: Drum}> = ({cam, drum}) => {
	const x0 = cam.x - W / 2 / cam.z - 20;
	const x1 = cam.x + W / 2 / cam.z + 20;
	const el: React.ReactNode[] = [];
	if (drum) {
		const {ppm, origine, deriva, v} = drum;
		const blur = Math.max(0, (v * ppm) / 60);
		const mLa = (x: number) => (x - origine) / ppm + deriva;
		const m0 = Math.floor(mLa(x0 - blur)) - 1;
		const m1 = Math.ceil(mLa(x1)) + 1;
		const oT = drum.ticuri ?? 1;
		const mici = drum.mici ?? ppm >= 6;
		if (oT > 0) {
			for (let m = m0; m <= m1; m++) {
				const mare = m % 10 === 0;
				if (!mare && !mici) continue;
				const x = origine + (m - deriva) * ppm;
				const h = (mare ? 0.01 : 0.004) * H / cam.z;
				const w0 = 1.3 / cam.z;
				const op = (mare ? 0.95 : 0.7) * oT * (w0 / (w0 + blur));
				el.push(<rect key={`t${m}`} x={x - w0 / 2} y={SOL_Y - h} width={w0 + blur} height={h} fill={mare ? L.linie2 : L.linie3} opacity={op} />);
			}
		}
		const oM = drum.marcaje ?? 1;
		if (oM > 0) {
			const P = 12;
			const k0 = Math.floor(m0 / P) - 1;
			const k1 = Math.ceil(m1 / P) + 1;
			const y = SOL_Y + 0.045 * H;
			for (let k = k0; k <= k1; k++) {
				const x = origine + (k * P - deriva) * ppm;
				el.push(<rect key={`m${k}`} x={x} y={y - 1} width={3 * ppm + blur} height={2.2} fill="#d6d6d8" opacity={0.42 * oM} />);
			}
		}
	}
	return (
		<g>
			<defs>
				<linearGradient id="solGrad" x1="0" x2="0" y1="0" y2="1">
					<stop offset="0" stopColor={L.solSus} />
					<stop offset="0.35" stopColor={L.solMij} />
					<stop offset="0.75" stopColor={L.solJos} />
				</linearGradient>
			</defs>
			<rect x={x0} y={SOL_Y} width={x1 - x0} height={SOL_ADANC} fill="url(#solGrad)" />
			<line x1={x0} x2={x1} y1={SOL_Y} y2={SOL_Y} stroke={L.linie2} strokeWidth={0.0012 * H} vectorEffect="non-scaling-stroke" />
			{el}
		</g>
	);
};

/**
 * Scena: fundal aproape negru, stele rare, sol opțional, lumea în transformarea camerei.
 * `lume` = desen SVG în coordonatele lumii; `html` = formule ancorate în lume (InLume); `ecran` = straturi fixe
 * (firul și jetoanele); `deasupra` = titlul actului, peste negru.
 */
export const Scena: React.FC<{
	cam: Camera;
	sol?: boolean;
	drum?: Drum;
	stele?: number;
	lume?: React.ReactNode;
	html?: React.ReactNode;
	ecran?: React.ReactNode;
	deasupra?: React.ReactNode;
	negru?: number;
}> = ({cam, sol = true, drum, stele = 1, lume, html, ecran, deasupra, negru = 0}) => {
	const t = `translate(${W / 2} ${H / 2}) scale(${cam.z}) translate(${-cam.x} ${-cam.y})`;
	return (
		<Ctx.Provider value={cam}>
			<div style={{position: 'absolute', inset: 0, background: L.fundal, overflow: 'hidden'}}>
				<svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0}}>
					<Stele cam={cam} o={stele} />
					<g transform={t}>
						{sol ? <Sol cam={cam} drum={drum} /> : null}
						{lume}
					</g>
				</svg>
				<div style={{position: 'absolute', inset: 0}}>{html}</div>
				{/* banda neagră a firului: un strat de ecran, camera nu o acoperă */}
				<div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: BANDA_FIR, background: L.fundal}} />
				<div style={{position: 'absolute', inset: 0}}>{ecran}</div>
				{negru > 0 ? <div style={{position: 'absolute', inset: 0, background: L.fundal, opacity: negru}} /> : null}
				{deasupra ? <div style={{position: 'absolute', inset: 0}}>{deasupra}</div> : null}
			</div>
		</Ctx.Provider>
	);
};

/** Grosime de linie constantă pe ecran, oricare ar fi zoom-ul camerei. */
export const NS = {vectorEffect: 'non-scaling-stroke' as const, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
export {G};
