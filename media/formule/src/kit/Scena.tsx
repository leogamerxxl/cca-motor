import React from 'react';
import {AbsoluteFill, interpolate} from 'remotion';
import {E, pop} from './anim';
import {C, FONT_TEXT, incarcaFonturi} from './tema';

incarcaFonturi();

/** Fundal: „tablă de lumină” cu grilă fină și vignetă. Grila se mișcă cu camera (paralaxă). */
export const Fundal: React.FC<{dx?: number; dy?: number; zoom?: number}> = ({dx = 0, dy = 0, zoom = 1}) => {
	const pas = 60 * zoom;
	const ox = (((dx * 0.6) % pas) + pas) % pas;
	const oy = (((dy * 0.6) % pas) + pas) % pas;
	return (
		<AbsoluteFill style={{backgroundColor: C.fundal}}>
			<AbsoluteFill
				style={{
					backgroundImage: `linear-gradient(${C.grila} 1px, transparent 1px), linear-gradient(90deg, ${C.grila} 1px, transparent 1px), linear-gradient(${C.grilaMare} 1px, transparent 1px), linear-gradient(90deg, ${C.grilaMare} 1px, transparent 1px)`,
					backgroundSize: `${pas}px ${pas}px, ${pas}px ${pas}px, ${pas * 4}px ${pas * 4}px, ${pas * 4}px ${pas * 4}px`,
					backgroundPosition: `${ox}px ${oy}px, ${ox}px ${oy}px, ${ox}px ${oy}px, ${ox}px ${oy}px`,
				}}
			/>
			<AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(56,232,255,0.06) 0%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)'}} />
		</AbsoluteFill>
	);
};

/** Cameră: deplasare, zoom (în jurul punctului cx,cy) și tremur. */
export const Camera: React.FC<{
	x?: number;
	y?: number;
	zoom?: number;
	rot?: number;
	cx?: number;
	cy?: number;
	children: React.ReactNode;
}> = ({x = 0, y = 0, zoom = 1, rot = 0, cx = 960, cy = 540, children}) => (
	<AbsoluteFill
		style={{
			transformOrigin: `${cx}px ${cy}px`,
			transform: `translate(${x}px, ${y}px) rotate(${rot}deg) scale(${zoom})`,
		}}
	>
		{children}
	</AbsoluteFill>
);

/** Strat SVG 1920×1080 pentru lumea scenei. */
export const Lume: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
	<svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', ...style}}>
		{children}
	</svg>
);

/** Eticheta scenei, sus-stânga. */
/** Fără număr de ordine: ordinea clipurilor o stabilește prezentarea, nu clipul. `tema` = eticheta scurtă a subiectului. */
export const Titlu: React.FC<{frame: number; tema: string; text: string}> = ({frame, tema, text}) => {
	const o = interpolate(frame, [0, 12], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: E.out});
	return (
		<div
			style={{
				position: 'absolute',
				left: 80,
				top: 30,
				display: 'flex',
				flexDirection: 'column',
				gap: 2,
				fontFamily: FONT_TEXT,
				fontWeight: 600,
				fontSize: 30,
				color: C.textSlab,
				opacity: o,
				translate: `${(1 - o) * -30}px 0px`,
				letterSpacing: 0.5,
			}}
		>
			<span style={{color: C.cyan, fontWeight: 800, fontSize: 19, letterSpacing: 3, textTransform: 'uppercase', borderLeft: `4px solid ${C.cyan}`, paddingLeft: 10, lineHeight: 1.2}}>{tema}</span>
			<span style={{lineHeight: 1.25}}>{text}</span>
		</div>
	);
};

/** Concluzia de proiectare, jos. Copiii pot conține <b style={{color}}> pentru cifrele-cheie. */
export const Concluzie: React.FC<{frame: number; la: number; children: React.ReactNode; y?: number; size?: number}> = ({
	frame,
	la,
	children,
	y = 960,
	size = 46,
}) => {
	const s = pop(frame, la, 30, 12);
	if (frame < la) return null;
	return (
		<div
			style={{
				position: 'absolute',
				left: 80,
				right: 80,
				top: y,
				translate: '0px -50%',
				display: 'flex',
				justifyContent: 'center',
			}}
		>
			<div
				style={{
					fontFamily: FONT_TEXT,
					fontWeight: 600,
					fontSize: size,
					color: C.text,
					background: 'rgba(11,13,18,0.86)',
					border: `2px solid rgba(56,232,255,0.35)`,
					borderRadius: 18,
					padding: '14px 30px',
					scale: `${0.85 + 0.15 * s}`,
					opacity: Math.min(1, s * 1.4),
					textAlign: 'center',
					lineHeight: 1.25,
					boxShadow: '0 0 40px rgba(56,232,255,0.12)',
				}}
			>
				{children}
			</div>
		</div>
	);
};

/** Legendă narativă (o frază scurtă) afișată între cadrele `de` și `pana`, cu apariție și stingere. */
export const Legenda: React.FC<{frame: number; de: number; pana: number; x?: number; y?: number; size?: number; color?: string; children: React.ReactNode}> = ({
	frame,
	de,
	pana,
	x = 960,
	y = 930,
	size = 32,
	color = C.text,
	children,
}) => {
	if (frame < de || frame > pana) return null;
	const s = pop(frame, de, 30, 12);
	const o = Math.min(1, s * 1.4) * interpolate(frame, [pana - 8, pana], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	return (
		<div
			style={{
				position: 'absolute',
				left: x,
				top: y,
				translate: '-50% -50%',
				scale: `${0.9 + 0.1 * s}`,
				opacity: o,
				fontFamily: FONT_TEXT,
				fontWeight: 600,
				fontSize: size,
				color,
				whiteSpace: 'nowrap',
				background: 'rgba(11,13,18,0.7)',
				padding: '6px 18px',
				borderRadius: 12,
			}}
		>
			{children}
		</div>
	);
};

/** Text mic de etichetă (HTML), poziționat absolut. */
export const Eticheta: React.FC<{
	x: number;
	y: number;
	children: React.ReactNode;
	color?: string;
	size?: number;
	anchor?: 'left' | 'center' | 'right';
	opacity?: number;
	scale?: number;
	weight?: number;
	style?: React.CSSProperties;
}> = ({x, y, children, color = C.text, size = 40, anchor = 'center', opacity = 1, scale = 1, weight = 600, style}) => (
	<div
		style={{
			position: 'absolute',
			left: x,
			top: y,
			translate: `${anchor === 'center' ? '-50%' : anchor === 'right' ? '-100%' : '0'} -50%`,
			scale: `${scale}`,
			fontFamily: FONT_TEXT,
			fontWeight: weight,
			fontSize: size,
			color,
			opacity,
			whiteSpace: 'nowrap',
			fontVariantNumeric: 'tabular-nums',
			...style,
		}}
	>
		{children}
	</div>
);
