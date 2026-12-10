// Aparatele de măsură (STIL §7.4–7.5), în locul personajului: bara de scară a forțelor, stâlpul de timp,
// punctul rezultantei, conul de frecare, dreptunghiul F·x și banda de putere. Toate sunt desen SVG în lume.
import React from 'react';
import {Text} from './Masura';
import {NS, useCamera} from './Scena';
import {G, H, L, T, W} from './tema';

/** Scara forțelor activă: px de lume pe newton. */
export const SCARA = {
	/** Actul I, vitezele mici: 1 kN = 0,30H */
	mica: (0.3 * H) / 1000,
	/** Actul I după graficul v–F și Actul II: 1 kN = 0,10H */
	medie: (0.1 * H) / 1000,
	/** Actul III: 10 kN = 0,12H */
	mare: (0.12 * H) / 10000,
};

/**
 * Bara de scară: o bară orizontală `linie2` cu lungimea a `kN` kilonewtoni la scara `pxN`, cu eticheta deasupra.
 * Prezentă cât timp se văd săgeți; când scara se schimbă, bara își schimbă lungimea pe ecran (nu pe ascuns).
 */
export const ScaraForte: React.FC<{x: number; y: number; pxN: number; kN: number; o?: number; eticheta?: string}> = ({x, y, pxN, kN, o = 1, eticheta}) => {
	const {z} = useCamera();
	if (o <= 0.001) return null;
	const l = kN * 1000 * pxN;
	const t = (0.006 * H) / z;
	return (
		<g opacity={o}>
			<line x1={x} x2={x + l} y1={y} y2={y} stroke={L.linie2} strokeWidth={0.002 * H} {...NS} strokeLinecap="butt" />
			<line x1={x} x2={x} y1={y - t} y2={y + t} stroke={L.linie2} strokeWidth={G.cota} {...NS} />
			<line x1={x + l} x2={x + l} y1={y - t} y2={y + t} stroke={L.linie2} strokeWidth={G.cota} {...NS} />
			<Text x={x} y={y - (0.022 * H) / z} marime={T.scara / z} culoare={L.linie2}>
				{eticheta ?? `${kN} kN`}
			</Text>
		</g>
	);
};

/** Stâlpul de timp: un tic vertical de 0,05H pe sol, unde mașina atinge 100 km/h. */
export const Stalp: React.FC<{x: number; y: number; o?: number; p?: number; fantoma?: boolean}> = ({x, y, o = 1, p = 1, fantoma = false}) =>
	o <= 0.001 || p <= 0.001 ? null : (
		<line x1={x} x2={x} y1={y} y2={y - 0.05 * H * p} stroke={fantoma ? L.linie3 : L.linie2} strokeWidth={0.0016 * H} opacity={o} strokeDasharray={fantoma ? `${0.004 * H} ${0.003 * H}` : undefined} {...NS} />
	);

/** Punctul rezultantei: o cruce mică pe sol și două linii subțiri spre petele de contact. */
export const PunctRezultanta: React.FC<{x: number; y: number; xSpate: number; xFata: number; o?: number}> = ({x, y, xSpate, xFata, o = 1}) => {
	const {z} = useCamera();
	if (o <= 0.001) return null;
	const c = (0.006 * H) / z;
	const yy = y - (0.004 * H) / z;
	return (
		<g opacity={o} {...NS}>
			<line x1={xSpate} x2={xFata} y1={yy} y2={yy} stroke={L.linie3} strokeWidth={0.001 * H} {...NS} />
			<line x1={x - c} x2={x + c} y1={yy - c} y2={yy + c} stroke={L.linie} strokeWidth={G.cota} {...NS} />
			<line x1={x - c} x2={x + c} y1={yy + c} y2={yy - c} stroke={L.linie} strokeWidth={G.cota} {...NS} />
		</g>
	);
};

/**
 * Conul de frecare: două linii din punctul rezultantei, la ±unghi (grade) față de verticală, `linie2`, care se
 * sting pe ultimele 25 % din lungime. `p` = cât s-a trasat.
 */
export const ConFrecare: React.FC<{x: number; y: number; unghi: number; lungime: number; o?: number; p?: number; id: string}> = ({x, y, unghi, lungime, o = 1, p = 1, id}) => {
	if (o <= 0.001 || p <= 0.001) return null;
	const a = (unghi * Math.PI) / 180;
	const l = lungime * p;
	const lat = (s: number) => {
		const xe = x + s * Math.sin(a) * l;
		const ye = y - Math.cos(a) * l;
		const gid = `${id}${s > 0 ? 'd' : 's'}`;
		return (
			<g key={gid}>
				<defs>
					<linearGradient id={gid} gradientUnits="userSpaceOnUse" x1={x} y1={y} x2={xe} y2={ye}>
						<stop offset="0" stopColor={L.linie2} stopOpacity={1} />
						<stop offset="0.75" stopColor={L.linie2} stopOpacity={1} />
						<stop offset="1" stopColor={L.linie2} stopOpacity={0} />
					</linearGradient>
				</defs>
				<line x1={x} y1={y} x2={xe} y2={ye} stroke={`url(#${gid})`} strokeWidth={G.cota} {...NS} />
			</g>
		);
	};
	return (
		<g opacity={o}>
			{lat(-1)}
			{lat(1)}
		</g>
	);
};

/**
 * Dreptunghiul F·x (lucrul mecanic pe o secundă = puterea): colțul stânga-jos în (x, y), lățimea = drumul dintr-o
 * secundă, înălțimea = forța. `mod`: plin (arie + contur), punctat (doar contur punctat), intrerupt (contur
 * întrerupt, ipoteza din fișa tehnică). `p` = cât s-a măturat pe orizontală.
 */
export const DreptunghiFx: React.FC<{x: number; y: number; w: number; h: number; mod?: 'plin' | 'punctat' | 'intrerupt'; o?: number; p?: number}> = ({x, y, w, h, mod = 'plin', o = 1, p = 1}) => {
	if (o <= 0.001 || p <= 0.001) return null;
	const ww = w * p;
	const dash = mod === 'punctat' ? `${0.003 * H} ${0.004 * H}` : mod === 'intrerupt' ? `${0.008 * H} ${0.005 * H}` : undefined;
	return (
		<g opacity={o}>
			{mod === 'plin' ? <rect x={x} y={y - h} width={ww} height={h} fill={L.arie} /> : null}
			<path d={`M${x},${y - h} L${x + ww},${y - h} L${x + ww},${y}`} fill="none" stroke={mod === 'plin' ? L.linie : L.linie2} strokeWidth={G.cota} strokeDasharray={dash} {...NS} />
		</g>
	);
};

/**
 * Planul F · x, comun actelor II și III (STIL §7.5): aceeași scară în ambele, ca ariile să se poată compara.
 * Verticala: 10 kN = 0,13H; orizontala: 10 m = 0,07W. Scara se citește pe ticurile axelor (fără cifre, ca rigla
 * de drum): un tic la fiecare 10 kN și la fiecare 10 m.
 */
export const FX = {pxN: (0.13 * H) / 10000, pxM: (0.07 * W) / 10};

/** Axele planului F·x: originea în (x, y), lungimile lx, ly (px), ticuri la 10 kN și 10 m, literele F și x. */
export const AxeFx: React.FC<{x: number; y: number; lx: number; ly: number; o?: number; p?: number; oLitere?: number}> = ({x, y, lx, ly, o = 1, p = 1, oLitere = 1}) => {
	if (o <= 0.001 || p <= 0.001) return null;
	const t = 0.008 * H;
	const tic: React.ReactNode[] = [];
	for (let m = 10; m * FX.pxM <= lx * p - 4; m += 10) tic.push(<line key={`m${m}`} x1={x + m * FX.pxM} x2={x + m * FX.pxM} y1={y} y2={y + t} stroke={L.linie2} strokeWidth={G.cota} {...NS} />);
	for (let k = 10; k * 1000 * FX.pxN <= ly * p - 4; k += 10) tic.push(<line key={`k${k}`} x1={x - t} x2={x} y1={y - k * 1000 * FX.pxN} y2={y - k * 1000 * FX.pxN} stroke={L.linie2} strokeWidth={G.cota} {...NS} />);
	return (
		<g opacity={o}>
			<line x1={x} x2={x + lx * p} y1={y} y2={y} stroke={L.linie2} strokeWidth={G.cota} {...NS} />
			<line x1={x} x2={x} y1={y} y2={y - ly * p} stroke={L.linie2} strokeWidth={G.cota} {...NS} />
			{tic}
			<Text x={x} y={y - ly - 0.03 * H} ancora="middle" o={oLitere} marime={T.eticheta * 1.3} culoare={L.linie2}>
				F
			</Text>
			<Text x={x + lx + 0.02 * H} y={y} o={oLitere} marime={T.eticheta * 1.3} culoare={L.linie2}>
				x
			</Text>
		</g>
	);
};

/**
 * Banda de putere: de la arborele motorului (stânga) prin transmisie (o cutie) și semiax până la roată (dreapta).
 * Lățimea ∝ puterea; în transmisie o ramificație subțire (∝ pierderea) coboară într-o pată `caldura`.
 * `p` = cât s-a trasat, de la roată spre motor. Geometria cutiilor: dreptunghiuri cu colțuri mici și un ax.
 */
export const BandaPutere: React.FC<{
	xMotor: number;
	xTrans: number;
	xRoata: number;
	y: number;
	latimeRoata: number; // px, pentru puterea la roată
	pierdere: number; // fracțiune (P_p/P_ax)
	p?: number;
	oCaldura?: number;
	o?: number;
	rRoata: number;
	/** opacitatea etichetelor MOTOR / TRANSMISIE (se spun o singură dată) */
	oEtichete?: number;
	/** secunde, pentru unduirea căldurii */
	t?: number;
}> = ({xMotor, xTrans, xRoata, y, latimeRoata, pierdere, p = 1, oCaldura = 0, o = 1, rRoata, oEtichete = 0, t = 0}) => {
	const {z} = useCamera();
	if (o <= 0.001) return null;
	const wR = latimeRoata;
	const wM = latimeRoata / (1 - pierdere);
	const xs = xRoata - (xRoata - xMotor) * p; // capătul trasat
	const latLa = (x: number) => (x < xTrans ? wM : wR);
	const box = (cx: number, w: number, h: number) => <rect x={cx - w / 2} y={y - h / 2} width={w} height={h} rx={0.004 * H} fill={L.umplere} stroke={L.linie} strokeWidth={G.contur} {...NS} />;
	const wCald = Math.max(1.4 / z, wM - wR);
	const ramura = p > (xRoata - xTrans) / (xRoata - xMotor);
	return (
		<g opacity={o}>
			{/* axul: arbore motor → transmisie → semiax → butuc */}
			<line x1={xMotor} x2={xRoata} y1={y} y2={y} stroke={L.linie2} strokeWidth={G.cota} {...NS} />
			{/* banda (arie albă transparentă, conturată subțire) */}
			{p > 0 ? (
				<g>
					<rect x={Math.max(xs, xTrans)} y={y - wR / 2} width={xRoata - Math.max(xs, xTrans)} height={wR} fill={L.arie} />
					{xs < xTrans ? <rect x={xs} y={y - wM / 2} width={xTrans - xs} height={wM} fill={L.arie} /> : null}
					<line x1={xs} x2={xRoata} y1={y - latLa(xs) / 2} y2={y - latLa(xs) / 2} stroke={L.linie2} strokeWidth={0.001 * H} opacity={0.8} {...NS} />
				</g>
			) : null}
			{/* ramificația pierderii și căldura (singura culoare din pilot) */}
			{ramura ? (
				<g opacity={oCaldura}>
					<rect x={xTrans - wCald / 2} y={y + wR / 2} width={wCald} height={0.08 * H} fill={L.caldura} opacity={0.7} />
					{/* căldura: trei unde subțiri care urcă încet sub capătul ramificației (nu o pată) */}
					{[-1, 0, 1].map((k) => {
						const y0 = y + wR / 2 + 0.09 * H;
						const pts: string[] = [];
						for (let i = 0; i <= 16; i++) {
							const u = i / 16;
							pts.push(`${xTrans + k * 0.014 * H + 0.004 * H * Math.sin(2 * Math.PI * (1.5 * u + 0.6 * t) + k)},${y0 + u * 0.05 * H}`);
						}
						return <polyline key={k} points={pts.join(' ')} fill="none" stroke={L.caldura} strokeWidth={0.0016 * H} opacity={0.75} />;
					})}
				</g>
			) : null}
			{box(xMotor, 0.16 * H, 0.14 * H)}
			{box(xTrans, 0.09 * H, 0.1 * H)}
			<Text x={xMotor} y={y - 0.07 * H - 0.022 * H} ancora="middle" vers o={oEtichete}>
				motor
			</Text>
			<Text x={xTrans} y={y - 0.05 * H - 0.022 * H} ancora="middle" vers o={oEtichete}>
				transmisie
			</Text>
			<circle cx={xRoata} cy={y} r={rRoata} fill={L.umplere} stroke={L.linie} strokeWidth={G.contur} {...NS} />
			<circle cx={xRoata} cy={y} r={rRoata * 0.67} fill="none" stroke={L.linie2} strokeWidth={G.cota} {...NS} />
			<circle cx={xRoata} cy={y} r={rRoata * 0.13} fill="none" stroke={L.linie2} strokeWidth={G.cota} {...NS} />
			<line x1={xRoata - rRoata * 1.3} x2={xRoata + rRoata * 1.3} y1={y + rRoata} y2={y + rRoata} stroke={L.linie2} strokeWidth={G.cota} {...NS} />
		</g>
	);
};
