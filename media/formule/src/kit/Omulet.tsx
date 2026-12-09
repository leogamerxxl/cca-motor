import React from 'react';
import {random} from 'remotion';
import {C, FONT_MAIN, FONT_MATH} from './tema';

/**
 * Rig de omuleț (stick figure) cu articulații posabile.
 *
 * Convenții (coordonate ecran, y în jos):
 *  - x, y: poziția bazinului;
 *  - torso: înclinarea trunchiului, grade (0 = vertical, + = spre dreapta);
 *  - head: înclinarea capului față de trunchi;
 *  - lua/rua (brațe) și lul/rul (picioare): unghi ABSOLUT față de verticala în jos
 *    (0 = în jos, +90 = spre dreapta, −90 = spre stânga, 180 = în sus);
 *  - lla/rla (antebrațe) și lll/rll (gambe): unghi RELATIV față de segmentul de sus.
 * Ținte IK (lHand, rHand, lFoot, rFoot) au prioritate față de unghiuri.
 */
export type Pose = {
	x: number;
	y: number;
	torso: number;
	head: number;
	lua: number;
	lla: number;
	rua: number;
	rla: number;
	lul: number;
	lll: number;
	rul: number;
	rll: number;
};

export const L = {torso: 64, neck: 7, head: 17, ua: 34, la: 32, ul: 42, ll: 42};
/** Distanța bazin → sol când omulețul stă drept. */
export const INALTIME_PICIOR = L.ul + L.ll;

export const POZE = {
	drept: {x: 0, y: 0, torso: 0, head: 0, lua: -12, lla: -8, rua: 12, rla: 8, lul: -6, lll: 0, rul: 6, rll: 0},
	gata: {x: 0, y: 6, torso: 10, head: 0, lua: -30, lla: -60, rua: 40, rla: -70, lul: -18, lll: 24, rul: 14, rll: 10},
	ghemuit: {x: 0, y: 34, torso: 28, head: -10, lua: -40, lla: -30, rua: -20, rla: -40, lul: 40, lll: -110, rul: 60, rll: -120},
	salt: {x: 0, y: -10, torso: -6, head: -8, lua: -150, lla: 10, rua: 150, rla: -10, lul: -20, lll: 30, rul: 25, rll: 10},
	brateSus: {x: 0, y: 0, torso: 0, head: -10, lua: -160, lla: 0, rua: 160, rla: 0, lul: -10, lll: 0, rul: 10, rll: 0},
} satisfies Record<string, Pose>;

/** Oglindește o poză (privește în sens opus). */
export const oglinda = (p: Pose): Pose => ({
	...p,
	torso: -p.torso,
	head: -p.head,
	lua: -p.lua,
	lla: -p.lla,
	rua: -p.rua,
	rla: -p.rla,
	lul: -p.lul,
	lll: -p.lll,
	rul: -p.rul,
	rll: -p.rll,
});

export const pose = (p: Partial<Pose>, baza: Pose = POZE.drept): Pose => ({...baza, ...p});

const dir = (a: number) => {
	const r = (a * Math.PI) / 180;
	return {x: Math.sin(r), y: Math.cos(r)};
};
const add = (p: {x: number; y: number}, a: number, l: number) => {
	const d = dir(a);
	return {x: p.x + d.x * l, y: p.y + d.y * l};
};

/** IK cu două segmente. Întoarce unghiul absolut al primului segment și unghiul relativ al celui de-al doilea. */
export const ik = (root: {x: number; y: number}, t: {x: number; y: number}, l1: number, l2: number, indoire: 1 | -1) => {
	const dx = t.x - root.x;
	const dy = t.y - root.y;
	const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
	const theta = (Math.atan2(dx, dy) * 180) / Math.PI;
	const alfa = (Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)) * 180) / Math.PI;
	const sus = theta + indoire * alfa;
	const cot = add(root, sus, l1);
	const jos = (Math.atan2(t.x - cot.x, t.y - cot.y) * 180) / Math.PI;
	return {a1: sus, a2: jos - sus};
};

export type Punct = {x: number; y: number};

export type OmuletProps = {
	p: Pose;
	color?: string;
	scale?: number;
	/** Volt: scânteia-fulger de deasupra capului. */
	spark?: boolean;
	/** 1 = privește spre dreapta, −1 = spre stânga (direcția genunchilor la IK). */
	facing?: 1 | -1;
	/** >0 turtit, <0 alungit; pivot la sol. */
	squash?: number;
	opacity?: number;
	lHand?: Punct;
	rHand?: Punct;
	lFoot?: Punct;
	rFoot?: Punct;
	/** Eticheta matematică de pe piept (ex. {b: 'F', s: 'ra'}). */
	label?: {b: string; s?: string; sup?: string; color?: string};
	glow?: number;
	frame?: number;
	strokeW?: number;
	/** cap colorat altfel (ex. roșu de căldură). */
	headFill?: string;
};

/** Calculează pozițiile articulațiilor (folosit și din afară, de ex. ca să agăți obiecte de mână). */
export const schelet = (props: OmuletProps) => {
	const {p, scale = 1, facing = 1} = props;
	const s = scale;
	const hip = {x: p.x, y: p.y};
	const umar = add(hip, 180 + p.torso, L.torso * s);
	const gat = add(umar, 180 + p.torso + p.head, (L.neck + L.head) * s);

	let {lua, lla, rua, rla, lul, lll, rul, rll} = p;
	if (props.lHand) ({a1: lua, a2: lla} = ik(umar, props.lHand, L.ua * s, L.la * s, facing === 1 ? -1 : 1));
	if (props.rHand) ({a1: rua, a2: rla} = ik(umar, props.rHand, L.ua * s, L.la * s, facing === 1 ? -1 : 1));
	if (props.lFoot) ({a1: lul, a2: lll} = ik(hip, props.lFoot, L.ul * s, L.ll * s, facing === 1 ? 1 : -1));
	if (props.rFoot) ({a1: rul, a2: rll} = ik(hip, props.rFoot, L.ul * s, L.ll * s, facing === 1 ? 1 : -1));

	const cotS = add(umar, lua, L.ua * s);
	const mS = add(cotS, lua + lla, L.la * s);
	const cotD = add(umar, rua, L.ua * s);
	const mD = add(cotD, rua + rla, L.la * s);
	const genS = add(hip, lul, L.ul * s);
	const pS = add(genS, lul + lll, L.ll * s);
	const genD = add(hip, rul, L.ul * s);
	const pD = add(genD, rul + rll, L.ll * s);
	return {hip, umar, cap: gat, cotS, mS, cotD, mD, genS, pS, genD, pD};
};

export const Omulet: React.FC<OmuletProps> = (props) => {
	const {color = C.cyan, scale = 1, spark, squash = 0, opacity = 1, label, glow = 1, frame = 0, strokeW = 9, headFill} = props;
	const s = scale;
	const j = schelet(props);
	const sol = Math.max(j.pS.y, j.pD.y);
	const sx = 1 + squash * 0.6;
	const sy = 1 - squash;
	const w = strokeW * s;
	const linie = (pts: Punct[]) => pts.map((q, i) => `${i ? 'L' : 'M'}${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(' ');
	const ux = j.umar.x - j.hip.x;
	const uy = j.umar.y - j.hip.y;
	const unghiTorso = (Math.atan2(ux, -uy) * 180) / Math.PI;

	// scânteie: fulger mic deasupra capului, pâlpâie
	const flicker = 0.75 + 0.25 * random(`sp${Math.floor(frame / 2)}`);
	const r = L.head * s;

	return (
		<g
			opacity={opacity}
			transform={`translate(${j.hip.x} ${sol}) scale(${sx} ${sy}) translate(${-j.hip.x} ${-sol})`}
			style={{filter: glow ? `drop-shadow(0 0 ${6 * s * glow}px ${color}88)` : undefined}}
		>
			<g fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">
				<path d={linie([j.mS, j.cotS, j.umar])} />
				<path d={linie([j.pS, j.genS, j.hip])} />
				<path d={linie([j.hip, j.umar])} />
				<path d={linie([j.pD, j.genD, j.hip])} />
				<path d={linie([j.mD, j.cotD, j.umar])} />
			</g>
			<circle cx={j.cap.x} cy={j.cap.y} r={r} fill={headFill ?? color} />
			{spark ? (
				<g
					transform={`translate(${j.cap.x + r * 0.15} ${j.cap.y - r * 1.05}) rotate(${12 + unghiTorso * 0.5}) scale(${s * flicker})`}
					style={{filter: `drop-shadow(0 0 6px ${C.cyan})`}}
				>
					<path d="M2,-26 L-7,-6 L0,-6 L-4,8 L9,-12 L2,-12 L7,-26 Z" fill="#eaffff" stroke={C.cyan} strokeWidth={1.5} strokeLinejoin="round" />
				</g>
			) : null}
			{label ? (
				<g transform={`translate(${(j.hip.x + j.umar.x) / 2} ${(j.hip.y + j.umar.y) / 2}) rotate(${unghiTorso})`}>
					<rect
						x={(-Math.max(60, 26 + label.b.length * 15 + (label.s ? label.s.length * 9 : 0)) / 2) * s}
						y={-17 * s}
						width={Math.max(60, 26 + label.b.length * 15 + (label.s ? label.s.length * 9 : 0)) * s}
						height={34 * s}
						rx={8 * s}
						fill={C.fundal}
						stroke={label.color ?? color}
						strokeWidth={2.5 * s}
					/>
					<text textAnchor="middle" y={9 * s} fill={label.color ?? color} fontSize={26 * s} fontFamily={FONT_MATH}>
						{label.b}
						{label.s ? (
							<tspan fontFamily={FONT_MAIN} fontSize={15 * s} dy={5 * s}>
								{label.s}
							</tspan>
						) : null}
					</text>
				</g>
			) : null}
		</g>
	);
};

/** Ciclu de mers / alergare: întoarce o poză pentru faza dată (0..1). */
export const mers = (faza: number, amp = 1, baza: Pose = POZE.drept, alergare = false): Pose => {
	const a = faza * Math.PI * 2;
	const sw = (alergare ? 42 : 26) * amp;
	return {
		...baza,
		y: baza.y - Math.abs(Math.sin(a)) * (alergare ? 8 : 4) * amp,
		torso: baza.torso + (alergare ? 14 : 4) * amp,
		lul: Math.sin(a) * sw,
		lll: -Math.max(0, Math.sin(a + 1.2)) * (alergare ? 90 : 40) * amp,
		rul: -Math.sin(a) * sw,
		rll: -Math.max(0, -Math.sin(a + 1.2)) * (alergare ? 90 : 40) * amp,
		lua: -Math.sin(a) * sw * 0.9,
		lla: (alergare ? 80 : 20) * amp,
		rua: Math.sin(a) * sw * 0.9,
		rla: (alergare ? 80 : 20) * amp,
	};
};

/**
 * Picioare de „împingere” (ținte IK): fiecare talpă stă pe sol și alunecă înapoi (faza de sprijin),
 * apoi se ridică și revine în față. faza crește continuu; cele două picioare sunt în antifază.
 */
export const picioareImpingere = (faza: number, hipX: number, sol: number, pas = 140, ridicare = 34, inainte = 30) => {
	const una = (ph: number) => {
		const t = ((ph % 1) + 1) % 1;
		if (t < 0.62) {
			const u = t / 0.62;
			return {x: hipX + inainte - u * pas, y: sol};
		}
		const u = (t - 0.62) / 0.38;
		return {x: hipX + inainte - pas + u * pas, y: sol - Math.sin(u * Math.PI) * ridicare};
	};
	return {lFoot: una(faza), rFoot: una(faza + 0.5)};
};
