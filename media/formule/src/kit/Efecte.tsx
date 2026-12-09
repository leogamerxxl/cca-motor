import React from 'react';
import {AbsoluteFill, random} from 'remotion';
import {C} from './tema';

/** Săgeată (vector de forță) de la (x1,y1) la (x2,y2). */
export const Sageata: React.FC<{
	x1: number;
	y1: number;
	x2: number;
	y2: number;
	color?: string;
	w?: number;
	opacity?: number;
	cap?: number;
	glow?: boolean;
}> = ({x1, y1, x2, y2, color = C.amber, w = 6, opacity = 1, cap, glow = true}) => {
	const len = Math.hypot(x2 - x1, y2 - y1);
	if (len < 1) return null;
	const ux = (x2 - x1) / len;
	const uy = (y2 - y1) / len;
	const c = Math.min(cap ?? w * 3.2, len * 0.6);
	const bx = x2 - ux * c;
	const by = y2 - uy * c;
	const px = -uy * c * 0.62;
	const py = ux * c * 0.62;
	return (
		<g opacity={opacity} style={{filter: glow ? `drop-shadow(0 0 ${w}px ${color}66)` : undefined}}>
			<line x1={x1} y1={y1} x2={bx + ux * 2} y2={by + uy * 2} stroke={color} strokeWidth={w} strokeLinecap="round" />
			<path d={`M${x2},${y2} L${bx + px},${by + py} L${bx - px},${by - py} Z`} fill={color} strokeLinejoin="round" stroke={color} strokeWidth={w * 0.4} />
		</g>
	);
};

/** Linii de viteză orizontale (motion lines), care curg în sensul −x cu viteza dată. */
export const LiniiViteza: React.FC<{
	frame: number;
	x: number;
	y: number;
	w: number;
	h: number;
	n?: number;
	viteza: number; // px / cadru
	color?: string;
	opacity?: number;
	seed?: string;
	lungime?: number;
}> = ({frame, x, y, w, h, n = 14, viteza, color = C.alb, opacity = 0.35, seed = 'lv', lungime = 120}) => {
	return (
		<g opacity={opacity}>
			{new Array(n).fill(0).map((_, i) => {
				const yy = y + random(`${seed}y${i}`) * h;
				const L = lungime * (0.4 + random(`${seed}l${i}`));
				const ofs = random(`${seed}o${i}`) * (w + L);
				const xx = x + w - ((ofs + frame * viteza) % (w + L));
				return <line key={i} x1={xx} y1={yy} x2={xx + L} y2={yy} stroke={color} strokeWidth={2 + random(`${seed}w${i}`) * 2} strokeLinecap="round" />;
			})}
		</g>
	);
};

/** Fantome (smear / onion skin): desenează același obiect la cadre anterioare, tot mai transparent. */
export const Fantome: React.FC<{
	frame: number;
	pasi?: number[];
	render: (f: number, i: number) => React.ReactNode;
	opacity?: number;
}> = ({frame, pasi = [1, 2, 3], render, opacity = 0.5}) => (
	<>
		{pasi
			.slice()
			.reverse()
			.map((d, i) => (
				<g key={d} opacity={opacity * (1 - (pasi.length - 1 - i) / (pasi.length + 0.5))}>
					{render(frame - d, i)}
				</g>
			))}
	</>
);

/** Explozie radială de linii la impact (cadru de impact). */
export const Impact: React.FC<{
	frame: number;
	la: number;
	x: number;
	y: number;
	color?: string;
	r?: number;
	n?: number;
	durata?: number;
}> = ({frame, la, x, y, color = C.alb, r = 90, n = 10, durata = 9}) => {
	const d = frame - la;
	if (d < 0 || d > durata) return null;
	const t = d / durata;
	return (
		<g opacity={1 - t * t}>
			{d < 2 ? <circle cx={x} cy={y} r={r * 0.55} fill={color} opacity={0.85} /> : null}
			{new Array(n).fill(0).map((_, i) => {
				const a = (i / n) * Math.PI * 2 + random(`imp${la}${i}`) * 0.4;
				const r0 = r * (0.3 + t * 0.7);
				const r1 = r * (0.7 + t * 0.9) * (0.7 + random(`impl${la}${i}`) * 0.6);
				return (
					<line
						key={i}
						x1={x + Math.cos(a) * r0}
						y1={y + Math.sin(a) * r0}
						x2={x + Math.cos(a) * r1}
						y2={y + Math.sin(a) * r1}
						stroke={color}
						strokeWidth={6 * (1 - t) + 1}
						strokeLinecap="round"
					/>
				);
			})}
		</g>
	);
};

/** Flash pe tot ecranul pentru 1–2 cadre (impact frame). */
export const FlashEcran: React.FC<{frame: number; la: number[]; color?: string; durata?: number}> = ({frame, la, color = '#ffffff', durata = 3}) => {
	let o = 0;
	for (const h of la) {
		const d = frame - h;
		if (d >= 0 && d < durata) o = Math.max(o, 0.55 * (1 - d / durata));
	}
	if (o <= 0) return null;
	return <AbsoluteFill style={{backgroundColor: color, opacity: o, mixBlendMode: 'screen', pointerEvents: 'none'}} />;
};

/** Fum de anvelopă: pufuri care se umflă și urcă. */
export const Fum: React.FC<{frame: number; x: number; y: number; start: number; stop?: number; seed?: string; color?: string; intensitate?: number}> = ({
	frame,
	x,
	y,
	start,
	stop = 99999,
	seed = 'fum',
	color = '#c9d1e0',
	intensitate = 1,
}) => {
	const puf: React.ReactNode[] = [];
	for (let k = start; k <= Math.min(frame, stop); k += 2) {
		const age = frame - k;
		if (age > 40) continue;
		const t = age / 40;
		const dx = -age * (2.2 + random(`${seed}dx${k}`) * 2.5);
		const dy = -age * (0.6 + random(`${seed}dy${k}`) * 1.1);
		const r = (10 + age * 1.6) * (0.7 + random(`${seed}r${k}`) * 0.6) * intensitate;
		puf.push(<circle key={k} cx={x + dx} cy={y + dy} r={r} fill={color} opacity={(1 - t) * 0.35} />);
	}
	return <g>{puf}</g>;
};

/** Unde de căldură (linii șerpuite care urcă). */
export const Caldura: React.FC<{frame: number; x: number; y: number; w: number; n?: number; color?: string; opacity?: number}> = ({
	frame,
	x,
	y,
	w,
	n = 4,
	color = C.magenta,
	opacity = 1,
}) => (
	<g opacity={opacity} fill="none" stroke={color} strokeWidth={4} strokeLinecap="round">
		{new Array(n).fill(0).map((_, i) => {
			const xx = x + (i + 0.5) * (w / n);
			const ph = (frame * 0.25 + i * 1.7) % (Math.PI * 2);
			const lift = ((frame * 2 + i * 23) % 50) / 50;
			const yy = y - lift * 40;
			const d = `M${xx},${yy} q${8 * Math.sin(ph)},-12 0,-24 q${-8 * Math.sin(ph)},-12 0,-24`;
			return <path key={i} d={d} opacity={1 - lift} />;
		})}
	</g>
);
