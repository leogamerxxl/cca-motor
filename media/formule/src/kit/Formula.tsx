import React from 'react';
import {squashAt, pop} from './anim';
import {C, FONT_MAIN, FONT_MATH} from './tema';

// ——— Elemente tipografice (stil KaTeX) ———

export const Mv: React.FC<{children: React.ReactNode; color?: string}> = ({children, color}) => (
	<span style={{fontFamily: FONT_MATH, color}}>{children}</span>
);
export const Mn: React.FC<{children: React.ReactNode; color?: string; bold?: boolean}> = ({children, color, bold}) => (
	<span style={{fontFamily: FONT_MAIN, color, fontWeight: bold ? 700 : 400}}>{children}</span>
);
export const Sub: React.FC<{children: React.ReactNode}> = ({children}) => (
	<span style={{fontFamily: FONT_MAIN, fontSize: '0.6em', position: 'relative', top: '0.32em', marginLeft: '0.04em'}}>{children}</span>
);
export const Sup: React.FC<{children: React.ReactNode}> = ({children}) => (
	<span style={{fontFamily: FONT_MAIN, fontSize: '0.62em', position: 'relative', top: '-0.72em', marginLeft: '0.05em'}}>{children}</span>
);
/** Variabilă cu indice: <Vi b="F" s="ra" /> */
export const Vi: React.FC<{b: React.ReactNode; s?: React.ReactNode; sup?: React.ReactNode; color?: string}> = ({b, s, sup, color}) => (
	<span style={{color, whiteSpace: 'nowrap'}}>
		<Mv>{b}</Mv>
		{s != null ? <Sub>{s}</Sub> : null}
		{sup != null ? <Sup>{sup}</Sup> : null}
	</span>
);
/** Fracție verticală. */
export const Fr: React.FC<{n: React.ReactNode; d: React.ReactNode; size?: number}> = ({n, d, size = 0.8}) => (
	<span
		style={{
			display: 'inline-flex',
			flexDirection: 'column',
			alignItems: 'center',
			verticalAlign: 'middle',
			fontSize: `${size}em`,
			lineHeight: 1.05,
			position: 'relative',
			top: '-0.28em',
		}}
	>
		<span style={{padding: '0 0.15em'}}>{n}</span>
		<span style={{alignSelf: 'stretch', height: '0.07em', minHeight: 3, background: 'currentColor', margin: '0.06em 0'}} />
		<span style={{padding: '0 0.15em'}}>{d}</span>
	</span>
);

// ——— Formula cinetică: fiecare simbol e un obiect animat separat ———

export type TokAnim = {
	x?: number;
	y?: number;
	rot?: number;
	s?: number;
	sx?: number;
	sy?: number;
	o?: number;
	color?: string;
	glow?: number;
	origin?: string;
};
export type Tok = {id: string; el: React.ReactNode; color?: string; gap?: number};

export const Formula: React.FC<{
	x: number;
	y: number;
	size?: number;
	tokens: Tok[];
	anim?: (t: Tok, i: number) => TokAnim;
	color?: string;
	anchor?: 'left' | 'center';
	gap?: number;
}> = ({x, y, size = 84, tokens, anim, color = C.text, anchor = 'center', gap = 0.16}) => (
	<div
		style={{
			position: 'absolute',
			left: x,
			top: y,
			translate: anchor === 'center' ? '-50% -50%' : '0 -50%',
			display: 'flex',
			alignItems: 'baseline',
			fontSize: size,
			color,
			whiteSpace: 'nowrap',
			lineHeight: 1.2,
		}}
	>
		{tokens.map((t, i) => {
			const a = anim ? anim(t, i) : {};
			const s = a.s ?? 1;
			const glow = a.glow ?? 0;
			const col = a.color ?? t.color ?? color;
			return (
				<span
					key={t.id}
					style={{
						display: 'inline-block',
						margin: `0 ${t.gap ?? gap}em`,
						translate: `${a.x ?? 0}px ${a.y ?? 0}px`,
						rotate: `${a.rot ?? 0}deg`,
						scale: `${s * (a.sx ?? 1)} ${s * (a.sy ?? 1)}`,
						transformOrigin: a.origin ?? '50% 85%',
						opacity: a.o ?? 1,
						color: col,
						textShadow: glow > 0 ? `0 0 ${18 * glow}px ${col}, 0 0 ${6 * glow}px ${col}` : undefined,
					}}
				>
					{t.el}
				</span>
			);
		})}
	</div>
);

/** Intrare: simbolul cade de sus, se alungește în cădere și se turtește la aterizare. */
export const cadere = (f: number, start: number, dur = 10, h = 240): TokAnim => {
	const t = (f - start) / dur;
	if (t < 0) return {o: 0, y: -h};
	if (t < 1) return {y: -h * (1 - t * t), sx: 0.85, sy: 1.25, o: 1};
	const sq = squashAt(f, start + dur, 0.32, 8);
	return {y: 0, sx: 1 + sq * 0.6, sy: 1 - sq, o: 1};
};

/** Intrare: simbolul „sare” pe loc (pop cu depășire). */
export const aparitie = (f: number, start: number): TokAnim => {
	if (f < start) return {o: 0, s: 0};
	const p = pop(f, start, 30, 8);
	return {s: p, o: Math.min(1, p * 2)};
};

/** Pulsare la impact (când simbolul primește o valoare nouă). */
export const puls = (f: number, la: number, amp = 0.35): number => {
	const d = f - la;
	if (d < 0 || d > 20) return 1;
	return 1 + amp * Math.exp(-d / 4) * Math.cos(d * 0.7);
};
