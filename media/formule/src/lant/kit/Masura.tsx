import React from 'react';
import {useCamera} from './Scena';
import {G, L, SERIF, T, versalete} from './tema';

const NS = {vectorEffect: 'non-scaling-stroke' as const, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};

/** Săgeată de forță: linie subțire albă cu vârf triunghiular plin. `p` = cât s-a desenat (0..1). */
export const Sageata: React.FC<{
	x1: number;
	y1: number;
	x2: number;
	y2: number;
	p?: number;
	o?: number;
	culoare?: string;
	fantoma?: boolean;
	grosime?: number;
}> = ({x1, y1, x2, y2, p = 1, o = 1, culoare = L.linie, fantoma = false, grosime = G.sageata}) => {
	const {z} = useCamera();
	if (o <= 0.001 || p <= 0.001) return null;
	const xe = x1 + (x2 - x1) * p;
	const ye = y1 + (y2 - y1) * p;
	const len = Math.hypot(xe - x1, ye - y1);
	if (len < 0.5) return null;
	const ux = (xe - x1) / len;
	const uy = (ye - y1) / len;
	const v = Math.min(G.varf / z, len * 0.6);
	const bx = xe - ux * v;
	const by = ye - uy * v;
	const nx = -uy * v * 0.42;
	const ny = ux * v * 0.42;
	const c = fantoma ? L.linie3 : culoare;
	return (
		<g opacity={o}>
			<line x1={x1} y1={y1} x2={bx + ux * 0.5} y2={by + uy * 0.5} stroke={c} strokeWidth={grosime} {...NS} strokeDasharray={fantoma ? '5 4' : undefined} />
			<polygon points={`${xe},${ye} ${bx + nx},${by + ny} ${bx - nx},${by - ny}`} fill={c} />
		</g>
	);
};

/** Cotă: linie subțire între două puncte, cu ticuri perpendiculare la capete. */
export const Cota: React.FC<{x1: number; y1: number; x2: number; y2: number; p?: number; o?: number; culoare?: string; tic?: number}> = ({
	x1,
	y1,
	x2,
	y2,
	p = 1,
	o = 1,
	culoare = L.linie2,
	tic = G.tic,
}) => {
	const {z} = useCamera();
	if (o <= 0.001 || p <= 0.001) return null;
	const len = Math.hypot(x2 - x1, y2 - y1) || 1;
	const nx = (-(y2 - y1) / len) * (tic / z / 2);
	const ny = ((x2 - x1) / len) * (tic / z / 2);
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

/** Linie subțire simplă (ax, fir, perete). */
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
	o <= 0.001 || p <= 0.001 ? null : (
		<line x1={x1} y1={y1} x2={x1 + (x2 - x1) * p} y2={y1 + (y2 - y1) * p} stroke={culoare} strokeWidth={w} opacity={o} strokeDasharray={dash} {...NS} />
	);

/** Etichetă mică în versalete (FORȚĂ AER, RULARE). HTML; se pune într-un InLume. */
export const Eticheta: React.FC<{children: React.ReactNode; culoare?: string; marime?: number}> = ({children, culoare = L.linie2, marime = T.eticheta}) => (
	<span style={versalete(marime, culoare)}>{children}</span>
);

/**
 * Text numeric: spațiul îngust de la mii (U+202F, invizibil în EB Garamond) devine un gol explicit de 0,22em,
 * ca „23 110” să nu se citească „23110”.
 */
export const Nr: React.FC<{s: string}> = ({s}) => {
	const p = s.split('\u202f');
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

/**
 * Număr mic, precis, cu unitate (0,85 din mărime, după un spațiu normal). Unitatea are aceeași cerneală ca
 * numărul când stă pe sol; pe negru, gri deschis.
 */
export const Numar: React.FC<{v: string; u?: string; marime?: number; culoare?: string; prefix?: React.ReactNode}> = ({v, u, marime = T.numar, culoare = L.linie, prefix}) => (
	<span style={{fontFamily: SERIF, fontSize: marime, color: culoare, fontVariantNumeric: 'lining-nums tabular-nums', whiteSpace: 'nowrap', lineHeight: 1}}>
		{prefix}
		<Nr s={v} />
		{u ? <span style={{fontSize: '0.85em', marginLeft: '0.28em', color: culoare === L.linie ? L.linie2 : culoare}}>{u}</span> : null}
	</span>
);
