import React from 'react';
import {NS, useCamera} from './Scena';
import {G, H, L, SERIF, T} from './tema';

/**
 * Săgeată de forță (STIL §3, §7.3): linie de 0,0022H cu vârf triunghi plin de latură min(0,012H; 0,4·lungimea).
 * Lungimea este a forței la scara activă; `p` = cât a crescut (0..1, doar în cele 15–20 de cadre ale creșterii).
 */
export const Sageata: React.FC<{
	x1: number;
	y1: number;
	x2: number;
	y2: number;
	p?: number;
	o?: number;
	culoare?: string;
	fantoma?: boolean;
	punctat?: boolean;
	grosime?: number;
}> = ({x1, y1, x2, y2, p = 1, o = 1, culoare = L.linie, fantoma = false, punctat = false, grosime}) => {
	const {z} = useCamera();
	if (o <= 0.001 || p <= 0.001) return null;
	const xe = x1 + (x2 - x1) * p;
	const ye = y1 + (y2 - y1) * p;
	const len = Math.hypot(xe - x1, ye - y1);
	if (len < 0.3) return null;
	const ux = (xe - x1) / len;
	const uy = (ye - y1) / len;
	const v = Math.min(G.varf / z, len * 0.4);
	const bx = xe - ux * v;
	const by = ye - uy * v;
	const nx = -uy * v * 0.45;
	const ny = ux * v * 0.45;
	const c = fantoma ? L.linie3 : culoare;
	const w = grosime ?? (fantoma ? 0.0018 * H : G.sageata);
	const dash = fantoma ? `${0.008 * H} ${0.005 * H}` : punctat ? `${0.003 * H} ${0.004 * H}` : undefined;
	return (
		<g opacity={o}>
			<line x1={x1} y1={y1} x2={bx + ux * 0.3} y2={by + uy * 0.3} stroke={c} strokeWidth={w} {...NS} strokeDasharray={dash} />
			<polygon points={`${xe},${ye} ${bx + nx},${by + ny} ${bx - nx},${by - ny}`} fill={c} />
		</g>
	);
};

/** Cotă: linie subțire între două puncte, cu ticuri perpendiculare de 0,010H la capete. */
export const Cota: React.FC<{x1: number; y1: number; x2: number; y2: number; p?: number; o?: number; culoare?: string}> = ({x1, y1, x2, y2, p = 1, o = 1, culoare = L.linie2}) => {
	const {z} = useCamera();
	if (o <= 0.001 || p <= 0.001) return null;
	const len = Math.hypot(x2 - x1, y2 - y1) || 1;
	const nx = (-(y2 - y1) / len) * (G.tic / z / 2);
	const ny = ((x2 - x1) / len) * (G.tic / z / 2);
	const xm = (x1 + x2) / 2;
	const ym = (y1 + y2) / 2;
	const a1 = [xm + (x1 - xm) * p, ym + (y1 - ym) * p];
	const a2 = [xm + (x2 - xm) * p, ym + (y2 - ym) * p];
	return (
		<g opacity={o} stroke={culoare} strokeWidth={G.cota} {...NS}>
			<line x1={a1[0]} y1={a1[1]} x2={a2[0]} y2={a2[1]} />
			<line x1={a1[0] - nx} y1={a1[1] - ny} x2={a1[0] + nx} y2={a1[1] + ny} />
			<line x1={a2[0] - nx} y1={a2[1] - ny} x2={a2[0] + nx} y2={a2[1] + ny} />
		</g>
	);
};

/** Linie subțire simplă (ax, linie de proiecție, perete). `p` = cât s-a trasat. */
export const Linie: React.FC<{x1: number; y1: number; x2: number; y2: number; o?: number; culoare?: string; w?: number; dash?: string; p?: number}> = ({
	x1,
	y1,
	x2,
	y2,
	o = 1,
	culoare = L.linie2,
	w = G.cota,
	dash,
	p = 1,
}) =>
	o <= 0.001 || p <= 0.001 ? null : <line x1={x1} y1={y1} x2={x1 + (x2 - x1) * p} y2={y1 + (y2 - y1) * p} stroke={culoare} strokeWidth={w} opacity={o} strokeDasharray={dash} {...NS} />;

/** Paranteză (acoladă dreaptă) peste un segment, cu ticuri la capete și un mic vârf la mijloc. */
export const Paranteza: React.FC<{x1: number; x2: number; y: number; sus?: boolean; o?: number; p?: number}> = ({x1, x2, y, sus = true, o = 1, p = 1}) => {
	const {z} = useCamera();
	if (o <= 0.001 || p <= 0.001) return null;
	const h = (0.008 * H) / z;
	const s = sus ? -1 : 1;
	const xm = (x1 + x2) / 2;
	const a = xm + (x1 - xm) * p;
	const b = xm + (x2 - xm) * p;
	return <path d={`M${a},${y} l0,${s * h} L${xm - h},${y + s * h} l${h},${s * h} l${h},${-s * h} L${b},${y + s * h} l0,${-s * h}`} fill="none" stroke={L.linie2} strokeWidth={G.cota} opacity={o} {...NS} />;
};

/** Spațiul îngust de la mii (U+202F) devine un gol explicit de 0,22em (în EB Garamond e prea strâmt). */
const bucati = (s: string) => s.split(' ');

/**
 * Text SVG în lume (etichete în versalete, numere cu unitate). `marime` în px de ecran la zoom 1.
 * Etichetele (`vers`) se scriu cu majuscule mici spațiate 0,16em; numerele au cifre aliniate.
 */
export const Text: React.FC<{
	x: number;
	y: number;
	children: string;
	unitate?: string;
	marime?: number;
	culoare?: string;
	ancora?: 'start' | 'middle' | 'end';
	vers?: boolean;
	o?: number;
	bazaMijloc?: boolean;
}> = ({x, y, children, unitate, marime, culoare, ancora = 'start', vers = false, o = 1, bazaMijloc = true}) => {
	if (o <= 0.001) return null;
	const m = marime ?? (vers ? T.eticheta : T.numar);
	const c = culoare ?? (vers ? L.linie2 : L.linie);
	const txt = vers ? children.toLocaleUpperCase('ro') : children;
	const parti = bucati(txt);
	return (
		<text
			x={x}
			y={y}
			fill={c}
			fontFamily={SERIF}
			fontSize={m}
			fontWeight={vers ? 500 : 400}
			letterSpacing={vers ? '0.16em' : undefined}
			textAnchor={ancora}
			dominantBaseline={bazaMijloc ? 'central' : undefined}
			opacity={o}
			style={{fontVariantNumeric: 'lining-nums tabular-nums'}}
		>
			{parti.map((p, i) => (
				<tspan key={i} dx={i > 0 ? '0.22em' : undefined}>
					{p}
				</tspan>
			))}
			{unitate ? (
				<tspan dx="0.28em" fill={L.linie2} fontSize={m * 0.85}>
					{unitate}
				</tspan>
			) : null}
		</text>
	);
};

/** Text HTML pentru numere în jetoane (același gol la mii ca `Text`). */
export const Nr: React.FC<{s: string}> = ({s}) => {
	const p = bucati(s);
	if (p.length === 1) return <>{s}</>;
	return (
		<>
			{p.map((x, i) => (
				<React.Fragment key={i}>
					{i > 0 ? <span style={{display: 'inline-block', width: '0.22em'}} /> : null}
					{x}
				</React.Fragment>
			))}
		</>
	);
};
