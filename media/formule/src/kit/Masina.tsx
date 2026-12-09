import React from 'react';
import {C} from './tema';

/** Raza roții în unitățile locale ale desenului (pentru calculul rotației din distanță). */
export const R_ROATA = 38;
export const AMPATAMENT = 304;

/** Unghiul roții (grade) după distanța parcursă în pixeli de ecran, la scara dată. */
export const unghiRoata = (distPx: number, scale = 1) => ((distPx / (R_ROATA * scale)) * 180) / Math.PI;

const Roata: React.FC<{x: number; rot: number; color: string; blur?: number}> = ({x, rot, color, blur = 0}) => (
	<g transform={`translate(${x} ${-R_ROATA})`}>
		<circle r={R_ROATA} fill="#07090d" stroke={color} strokeWidth={5} />
		<circle r={R_ROATA - 11} fill="none" stroke={color} strokeOpacity={0.5} strokeWidth={2} />
		<g transform={`rotate(${rot})`}>
			{[0, 72, 144, 216, 288].map((a) => (
				<g key={a} transform={`rotate(${a})`}>
					<path d={`M-3,-6 L-6,-${R_ROATA - 12} L6,-${R_ROATA - 12} L3,-6 Z`} fill={color} opacity={0.9} />
				</g>
			))}
			{blur > 0
				? [1, 2, 3].map((k) => (
						<g key={k} transform={`rotate(${-blur * k * 6})`} opacity={0.25 / k}>
							{[0, 72, 144, 216, 288].map((a) => (
								<path key={a} transform={`rotate(${a})`} d={`M-3,-6 L-6,-${R_ROATA - 12} L6,-${R_ROATA - 12} L3,-6 Z`} fill={color} />
							))}
						</g>
					))
				: null}
		</g>
		<circle r={7} fill={color} />
	</g>
);

/**
 * Silueta laterală a unui GT cu 4 uși (privește spre dreapta), sol la y = 0, centrul la x = 0.
 * Lungime ~500 unități locale.
 */
export const Masina: React.FC<{
	x: number;
	y: number;
	scale?: number;
	wheelRot?: number;
	/** tangaj caroserie (grade, + = botul în sus, la accelerare) */
	pitch?: number;
	color?: string;
	motoare?: number; // 0..1 intensitatea strălucirii celor 3 motoare
	baterie?: number; // 0..1 vizibilitatea pachetului de baterii
	blur?: number;
	opacity?: number;
	flip?: boolean;
}> = ({x, y, scale = 1, wheelRot = 0, pitch = 0, color = '#cfe9ff', motoare = 0, baterie = 0, blur = 0, opacity = 1, flip}) => {
	const corp =
		'M-246,-34 L-252,-62 C-254,-84 -246,-98 -226,-102 L-176,-110 C-132,-134 -82,-146 -22,-147 C30,-147 62,-138 100,-114 L160,-100 C206,-93 238,-84 250,-64 L254,-40 C254,-32 248,-28 240,-28 L198,-28 A48,48 0 0 0 102,-28 L-102,-28 A48,48 0 0 0 -198,-28 L-238,-28 C-244,-28 -246,-30 -246,-34 Z';
	const geam = 'M-158,-114 C-118,-134 -66,-140 -20,-140 C18,-140 46,-132 78,-114 Z';
	return (
		<g transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`} opacity={opacity}>
			<ellipse cx={0} cy={2} rx={260} ry={10} fill="#000" opacity={0.45} />
			<g transform={`rotate(${-pitch} 0 -40)`}>
				<path d={corp} fill={C.caroserie} stroke={color} strokeWidth={5} strokeLinejoin="round" style={{filter: `drop-shadow(0 0 10px ${color}44)`}} />
				<path d={geam} fill="#1c2638" stroke={color} strokeOpacity={0.7} strokeWidth={3} strokeLinejoin="round" />
				<line x1={-30} y1={-140} x2={-36} y2={-113} stroke={color} strokeOpacity={0.7} strokeWidth={3} />
				{/* linia de umăr și mânerele */}
				<path d="M-236,-74 C-120,-82 60,-84 236,-70" fill="none" stroke={color} strokeOpacity={0.3} strokeWidth={2.5} />
				<line x1={-80} y1={-86} x2={-58} y2={-86} stroke={color} strokeOpacity={0.6} strokeWidth={3} strokeLinecap="round" />
				<line x1={30} y1={-88} x2={52} y2={-88} stroke={color} strokeOpacity={0.6} strokeWidth={3} strokeLinecap="round" />
				{/* far și stop */}
				<path d="M226,-80 L250,-70" stroke={C.cyan} strokeWidth={5} strokeLinecap="round" />
				<path d="M-250,-80 L-236,-84" stroke={C.magenta} strokeWidth={5} strokeLinecap="round" />
				{baterie > 0 ? (
					<g opacity={baterie}>
						<rect x={-120} y={-48} width={226} height={16} rx={4} fill={C.verde} fillOpacity={0.25} stroke={C.verde} strokeWidth={2.5} />
						{new Array(10).fill(0).map((_, i) => (
							<line key={i} x1={-120 + (i + 1) * 20.5} y1={-48} x2={-120 + (i + 1) * 20.5} y2={-32} stroke={C.verde} strokeOpacity={0.6} strokeWidth={1.5} />
						))}
					</g>
				) : null}
			</g>
			<Roata x={-AMPATAMENT / 2} rot={wheelRot} color={color} blur={blur} />
			<Roata x={AMPATAMENT / 2} rot={wheelRot} color={color} blur={blur} />
			{motoare > 0 ? (
				<g opacity={motoare} style={{filter: `drop-shadow(0 0 12px ${C.cyan})`}}>
					{/* 1 motor față, 2 motoare spate (axial-flux, discuri subțiri) */}
					<rect x={AMPATAMENT / 2 - 64} y={-54} width={16} height={32} rx={5} fill={C.cyan} />
					<rect x={-AMPATAMENT / 2 + 46} y={-54} width={14} height={32} rx={5} fill={C.cyan} />
					<rect x={-AMPATAMENT / 2 + 64} y={-54} width={14} height={32} rx={5} fill={C.cyan} />
				</g>
			) : null}
		</g>
	);
};
