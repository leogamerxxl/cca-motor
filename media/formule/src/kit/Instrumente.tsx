import React from 'react';
import {ro} from './fmt';
import {C, FONT_TEXT} from './tema';

const SWEEP = 240;

/** Punct pe cadranul instrumentului: t = 0..1 → unghi de la −135° la +135° (0 = sus). */
const pe = (cx: number, cy: number, r: number, t: number) => {
	const a = ((-SWEEP / 2 + SWEEP * t) * Math.PI) / 180;
	return {x: cx + Math.sin(a) * r, y: cy - Math.cos(a) * r};
};

const arc = (cx: number, cy: number, r: number, t0: number, t1: number) => {
	const p0 = pe(cx, cy, r, t0);
	const p1 = pe(cx, cy, r, t1);
	const mare = (t1 - t0) * SWEEP > 180 ? 1 : 0;
	return `M${p0.x},${p0.y} A${r},${r} 0 ${mare} 1 ${p1.x},${p1.y}`;
};

/** Instrument circular (vitezometru, wattmetru, turometru). Desenat în SVG. */
export const Cadran: React.FC<{
	x: number;
	y: number;
	r?: number;
	value: number;
	min?: number;
	max: number;
	pas: number;
	etichetePas?: number;
	unit: string;
	titlu?: string;
	color?: string;
	zecimale?: number;
	/** zonă roșie de la această valoare */
	rosu?: number;
	/** marcaje speciale: [valoare, culoare, text] */
	marcaje?: [number, string, string?][];
	afisaj?: string;
	scale?: number;
}> = ({x, y, r = 150, value, min = 0, max, pas, etichetePas, unit, titlu, color = C.cyan, zecimale = 0, rosu, marcaje = [], afisaj, scale = 1}) => {
	const t = Math.max(0, Math.min(1.04, (value - min) / (max - min)));
	const ticks: React.ReactNode[] = [];
	const ep = etichetePas ?? pas * 2;
	for (let v = min; v <= max + 1e-9; v += pas) {
		const tt = (v - min) / (max - min);
		const major = Math.abs((v - min) / ep - Math.round((v - min) / ep)) < 1e-6;
		const p0 = pe(0, 0, r - (major ? 22 : 12), tt);
		const p1 = pe(0, 0, r - 2, tt);
		ticks.push(<line key={`t${v}`} x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke={C.text} strokeOpacity={major ? 0.85 : 0.4} strokeWidth={major ? 4 : 2} />);
		if (major) {
			const pl = pe(0, 0, r - 46, tt);
			ticks.push(
				<text key={`l${v}`} x={pl.x} y={pl.y + 9} textAnchor="middle" fill={C.textSlab} fontSize={24} fontFamily={FONT_TEXT} fontWeight={600}>
					{ro(v)}
				</text>,
			);
		}
	}
	const ac = pe(0, 0, r - 30, t);
	return (
		<g transform={`translate(${x} ${y}) scale(${scale})`}>
			<circle r={r + 14} fill="#0e121b" stroke="#253045" strokeWidth={3} />
			<path d={arc(0, 0, r - 6, 0, 1)} fill="none" stroke="#1f283a" strokeWidth={10} strokeLinecap="round" />
			{rosu != null ? <path d={arc(0, 0, r - 6, (rosu - min) / (max - min), 1)} fill="none" stroke={C.rosu} strokeWidth={10} strokeOpacity={0.8} /> : null}
			<path
				d={arc(0, 0, r - 6, 0, Math.max(0.001, Math.min(1, t)))}
				fill="none"
				stroke={color}
				strokeWidth={10}
				strokeLinecap="round"
				style={{filter: `drop-shadow(0 0 8px ${color})`}}
			/>
			{ticks}
			{marcaje.map(([v, col, txt]) => {
				const tt = (v - min) / (max - min);
				const p0 = pe(0, 0, r - 14, tt);
				const p1 = pe(0, 0, r + 14, tt);
				const pt = pe(0, 0, r + 40, tt);
				return (
					<g key={`m${v}`}>
						<line x1={p0.x} y1={p0.y} x2={p1.x} y2={p1.y} stroke={col} strokeWidth={5} strokeLinecap="round" />
						{txt ? (
							<text x={pt.x} y={pt.y + 8} textAnchor="middle" fill={col} fontSize={22} fontFamily={FONT_TEXT} fontWeight={800}>
								{txt.includes('_') ? (
									<>
										{txt.split('_')[0]}
										<tspan fontSize={15} dy={6}>
											{txt.split('_')[1]}
										</tspan>
									</>
								) : (
									txt
								)}
							</text>
						) : null}
					</g>
				);
			})}
			<line x1={0} y1={0} x2={ac.x} y2={ac.y} stroke={C.alb} strokeWidth={6} strokeLinecap="round" style={{filter: `drop-shadow(0 0 6px ${color})`}} />
			<circle r={12} fill={color} />
			<text y={r * 0.74} textAnchor="middle" fill={C.text} fontSize={r * 0.34} fontFamily={FONT_TEXT} fontWeight={800} style={{fontVariantNumeric: 'tabular-nums'}}>
				{afisaj ?? ro(value, zecimale)}
			</text>
			<text y={r * 0.74 + 30} textAnchor="middle" fill={C.textSlab} fontSize={24} fontFamily={FONT_TEXT} fontWeight={600}>
				{unit}
			</text>
			{titlu ? (
				<text y={-r - 30} textAnchor="middle" fill={C.textSlab} fontSize={28} fontFamily={FONT_TEXT} fontWeight={600}>
					{titlu}
				</text>
			) : null}
		</g>
	);
};

/** Bară de nivel orizontală, cu limită (plafon) și depășire. */
export const Bara: React.FC<{
	x: number;
	y: number;
	w: number;
	h?: number;
	value: number;
	max: number;
	plafon?: number;
	color?: string;
	colorPeste?: string;
	opacity?: number;
}> = ({x, y, w, h = 34, value, max, plafon, color = C.amber, colorPeste = C.magenta, opacity = 1}) => {
	const lim = plafon ?? max;
	const v1 = Math.min(value, lim);
	const vp = Math.max(0, value - lim);
	return (
		<g opacity={opacity}>
			<rect x={x} y={y} width={w} height={h} rx={h / 2} fill="#141a26" stroke="#2a354b" strokeWidth={3} />
			<rect x={x} y={y} width={(w * v1) / max} height={h} rx={h / 2} fill={color} style={{filter: `drop-shadow(0 0 8px ${color})`}} />
			{vp > 0 ? (
				<rect x={x + (w * lim) / max} y={y + 4} width={(w * vp) / max} height={h - 8} rx={(h - 8) / 2} fill="none" stroke={colorPeste} strokeWidth={3} strokeDasharray="10 8" />
			) : null}
			{plafon != null ? <line x1={x + (w * lim) / max} y1={y - 16} x2={x + (w * lim) / max} y2={y + h + 16} stroke={C.alb} strokeWidth={5} strokeLinecap="round" /> : null}
		</g>
	);
};

/** Cronometru simplu: cadran cu un ac care face o tură în `tura` secunde. */
export const Cronometru: React.FC<{x: number; y: number; r?: number; t: number; tura?: number; color?: string; text?: string}> = ({
	x,
	y,
	r = 70,
	t,
	tura = 5,
	color = C.amber,
	text,
}) => {
	const a = (t / tura) * Math.PI * 2;
	return (
		<g transform={`translate(${x} ${y})`}>
			<rect x={-12} y={-r - 26} width={24} height={18} rx={4} fill={color} />
			<circle r={r} fill="#0e121b" stroke={color} strokeWidth={6} />
			{new Array(10).fill(0).map((_, i) => {
				const b = (i / 10) * Math.PI * 2;
				return <line key={i} x1={Math.sin(b) * (r - 14)} y1={-Math.cos(b) * (r - 14)} x2={Math.sin(b) * (r - 5)} y2={-Math.cos(b) * (r - 5)} stroke={C.text} strokeWidth={3} strokeOpacity={0.6} />;
			})}
			<path d={`M0,0 L0,${-r + 8} A${r - 8},${r - 8} 0 ${a > Math.PI ? 1 : 0} 1 ${Math.sin(a) * (r - 8)},${-Math.cos(a) * (r - 8)} Z`} fill={color} opacity={0.22} />
			<line x1={0} y1={0} x2={Math.sin(a) * (r - 12)} y2={-Math.cos(a) * (r - 12)} stroke={C.alb} strokeWidth={5} strokeLinecap="round" />
			<circle r={7} fill={color} />
			{text ? (
				<text y={r + 52} textAnchor="middle" fill={C.text} fontSize={44} fontFamily={FONT_TEXT} fontWeight={800}>
					{text}
				</text>
			) : null}
		</g>
	);
};
