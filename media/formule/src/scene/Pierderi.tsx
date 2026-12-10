import React from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
import {
	C,
	Caldura,
	Camera,
	Concluzie,
	E,
	Eticheta,
	Fantome,
	FlashEcran,
	Formula,
	Fr,
	Fundal,
	Impact,
	Legenda,
	Lume,
	Mn,
	Mv,
	Omulet,
	POZE,
	Sageata,
	Titlu,
	Vi,
	aparitie,
	cadere,
	date,
	pop,
	pose,
	puls,
	ro,
	shake,
	squashAt,
	track,
	type Tok,
} from '../kit';

export const PIERDERI_DURATA = 400;

const D = date.pierderi;
const A = D.nominal;
const B = D.p50;

const Y = 470; // axa benzii principale
const X0 = 170;
const X1 = 1700;
const SCURGERI = [
	{id: 'Cu', x: 560},
	{id: 'Fe', x: 960},
	{id: 'fv', x: 1360},
] as const;
const SOL = 880;

// momente
const T_BANDA = 18;
const T_CU = 60;
const T_FE = 78;
const T_FV = 96;
const T_SUBST_A = 124;
const T_ETA_MAX = 152;
const T_SW = 200; // trecem la 50 km/h
const T_SW1 = 228;
const T_SUBST_B = 236;
const T_CALLOUT = 270;
const T_FINAL = 336;

const kW = (w: number) => ro(w / 1000, 1);

const TOK: Tok[] = [
	{id: 'eta', el: <Mv>η</Mv>, color: C.verde},
	{id: 'eq', el: <Mn>=</Mn>},
	{
		id: 'fr',
		el: (
			<Fr
				n={<Vi b="P" s="2" color={C.amber} />}
				d={
					<span>
						<Vi b="P" s="2" color={C.amber} /> <Mn>+</Mn> <Vi b="P" s="Cu" color={C.magenta} /> <Mn>+</Mn> <Vi b="P" s="Fe" color={C.magenta} /> <Mn>+</Mn>{' '}
						<Vi b="P" s="fv" color={C.magenta} />
					</span>
				}
				size={0.8}
			/>
		),
	},
];

/** Bucla de histerezis B(H), normată în [−1, 1]. */
const buclaHist = (w: number, h: number) => {
	const k = 2.6;
	const Hc = 0.32;
	const pts: string[] = [];
	for (let i = 0; i <= 24; i++) {
		const H = 1 - (2 * i) / 24;
		pts.push(`${(H * w).toFixed(1)},${(-Math.tanh(k * (H + Hc)) * h).toFixed(1)}`);
	}
	for (let i = 0; i <= 24; i++) {
		const H = -1 + (2 * i) / 24;
		pts.push(`${(H * w).toFixed(1)},${(-Math.tanh(k * (H - Hc)) * h).toFixed(1)}`);
	}
	return `M${pts.join(' L')} Z`;
};

export const Pierderi: React.FC = () => {
	const f = useCurrentFrame();
	const cam = shake(f, [
		[T_CU, 5],
		[T_FE, 5],
		[T_FV, 5],
		[T_SW, 16],
	]);
	// amestecul dintre punctul nominal (0) și 50 km/h (1): geometria se transformă continuu,
	// cifrele trec dintr-o dată la jumătatea tranziției
	const m = track(f, [
		[T_SW, 0],
		[T_SW1, 1, E.inOut],
	]);
	const P = m < 0.5 ? A : B;
	const fr = (q: number, qb: number) => q * (1 - m) + qb * m;
	const P1 = A.P1 as number;
	const cote = {
		Cu: fr(A.P_Cu / P1, B.P_Cu / B.P1),
		Fe: fr(A.P_Fe / P1, B.P_Fe / B.P1),
		fv: fr(A.P_fv / P1, B.P_fv / B.P1),
	};
	const TH = 150; // grosimea benzii la intrare (px) — lățimile sunt procente din P1
	const wK = (q: number) => Math.max(5, TH * q);
	const n = fr(A.n, B.n);
	const fin = track(f, [[T_FINAL - 6, 1], [T_FINAL + 4, 0]]);
	const blink = f >= T_SW + 10 && f < T_SW + 18 && Math.floor(f / 2) % 2 === 0;
	const reveal = track(f, [
		[T_BANDA, X0],
		[T_BANDA + 30, X1 + 120, E.out],
	]);

	// ——— banda Sankey ———
	let grosime = TH;
	const segmente: React.ReactNode[] = [];
	let xPrev = X0;
	const top = Y - TH / 2; // marginea de sus rămâne fixă; banda pierde din partea de jos
	const ramuri: React.ReactNode[] = [];
	const deschis = {Cu: f >= T_CU, Fe: f >= T_FE, fv: f >= T_FV};
	for (const s of SCURGERI) {
		segmente.push(<rect key={`b${s.id}`} x={xPrev} y={top} width={s.x - xPrev} height={grosime} />);
		if (deschis[s.id]) {
			const w = wK(cote[s.id]);
			const a = pop(f, s.id === 'Cu' ? T_CU : s.id === 'Fe' ? T_FE : T_FV, 30, 12);
			const yb = top + grosime; // marginea de jos a benzii
			const yJos = s.id === 'Cu' ? 730 : s.id === 'Fe' ? 760 : 640;
			const xs = s.x - w / 2; // ramura coboară centrată pe s.x
			ramuri.push(
				<g key={`r${s.id}`} opacity={Math.min(1, a * 1.5)}>
					<path
						d={`M${xs - 50},${yb - w} C${xs + w * 0.6},${yb - w} ${xs + w},${yb - w * 0.4} ${xs + w},${yb + 24} L${xs + w},${yJos} L${xs},${yJos} L${xs},${yb + 24} C${xs},${yb + 6} ${xs - 20},${yb} ${xs - 50},${yb} Z`}
						fill={C.magenta}
						fillOpacity={0.8}
						style={{filter: `drop-shadow(0 0 8px ${C.magenta})`}}
					/>
					<line x1={s.x} y1={yb} x2={s.x} y2={yJos} stroke="#ffe0ef" strokeWidth={Math.max(2.5, w * 0.3)} strokeDasharray="4 22" strokeDashoffset={-f * (3 + n / 1200)} strokeLinecap="round" />
				</g>,
			);
			grosime -= w;
		}
		xPrev = s.x;
	}
	segmente.push(<rect key="bfin" x={xPrev} y={top} width={X1 - xPrev} height={grosime} />);
	const gIesire = grosime;

	// ——— Volt: sare din invertor, „surfează” pe bandă cu P1 până la roată, o lovește, apoi sare jos și privește scurgerile ———
	const voltSurf = (ff: number) => {
		if (ff < T_BANDA) return null;
		const s = 0.74;
		const T_SURF = T_BANDA + 10;
		const T_FRANA = T_CU - 4;
		const T_JOS = T_FRANA + 8;
		const T_ATERIZ = T_JOS + 14;
		const XV = 1650; // capătul benzii, lângă roată
		const XJ = 1800; // jos, în dreapta, sub roată
		let x: number;
		let sol = top;
		let p = POZE.drept;
		let sq = 0;
		if (ff < T_SURF) {
			const t = (ff - T_BANDA) / (T_SURF - T_BANDA);
			x = X0 - 40 + 120 * t;
			sol = top + 60 * (1 - t) - Math.sin(t * Math.PI) * 60;
			p = POZE.salt;
		} else if (ff < T_FRANA) {
			x = track(ff, [[T_SURF, X0 + 80], [T_FRANA, XV, E.inOut]]);
			p = pose({y: 16, torso: 22, head: -12, lua: -95, lla: -15, rua: 80, rla: 25, lul: -40, lll: 50, rul: 38, rll: -40});
			sq = squashAt(ff, T_SURF, 0.3, 6);
		} else if (ff < T_JOS) {
			x = XV;
			p = POZE.ghemuit; // frânează: anticipare pentru săritură
			sq = squashAt(ff, T_FRANA, 0.45, 6);
		} else if (ff < T_ATERIZ) {
			const t = (ff - T_JOS) / (T_ATERIZ - T_JOS);
			x = XV + (XJ - XV) * t;
			sol = top + (SOL - top) * E.in(t) - Math.sin(t * Math.PI) * 90;
			p = POZE.salt;
		} else {
			x = XJ;
			sol = SOL;
			// stă și se uită la pierderi; la 50 km/h ridică din umeri
			p = ff < T_SW + 6 ? pose({head: 12, lua: -30, lla: -110, rua: 30, rla: 110}) : pose({head: 18, lua: -60, lla: -70, rua: 60, rla: 70});
			sq = squashAt(ff, T_ATERIZ, 0.45, 7) + squashAt(ff, T_SW, 0.5, 6);
		}
		return (
			<Omulet p={{...p, x, y: sol - 84 * s + (p.y ?? 0) * s}} scale={s} spark frame={ff} squash={sq} label={{b: 'P', s: '1', color: C.cyan}} />
		);
	};
	const voltSurfeaza = f >= T_BANDA + 12 && f < T_CU - 6;

	// ——— figurile scurgerilor ———
	const caldCu = (P.P_Cu as number) / A.P_Cu; // 1 la nominal, ~0 la 50 km/h
	const figCu = (() => {
		if (f < T_CU) return null;
		const x = 560 - 96;
		const s = 1;
		const scutura = m > 0.5 ? Math.sin(f * 0.5) * 8 : 0; // la 50 km/h: tigaia rece, o scutură degeaba
		const tig = {x: 560, y: 700 + scutura * 0.3};
		const p = pose({torso: 8, head: 10, lul: -8, rul: 10}, POZE.drept);
		return (
			<g>
				{/* bobinajul (aragazul): spirală de cupru */}
				<path d={`M${tig.x - 52},748 q13,-22 26,0 q13,22 26,0 q13,-22 26,0 q13,22 26,0`} fill="none" stroke={C.amber} strokeWidth={8} strokeLinecap="round" opacity={0.5 + 0.5 * caldCu} style={{filter: caldCu > 0.2 ? `drop-shadow(0 0 ${14 * caldCu}px ${C.magenta})` : undefined}} />
				<rect x={tig.x - 60} y={760} width={120} height={SOL - 760} rx={8} fill="#1a1f2c" stroke={C.gri} strokeWidth={3} />
				{caldCu > 0.2 ? <Caldura frame={f} x={tig.x - 50} y={700} w={100} n={3} color={C.magenta} opacity={caldCu} /> : null}
				{/* tigaia și oul */}
				<g transform={`translate(${tig.x} ${tig.y})`}>
					<ellipse cx={0} cy={0} rx={50} ry={11} fill="#262c3a" stroke={C.textSlab} strokeWidth={3} />
					<line x1={-50} y1={-2} x2={-100} y2={-14} stroke={C.textSlab} strokeWidth={6} strokeLinecap="round" />
					<ellipse cx={0} cy={-5} rx={26 * (0.8 + 0.2 * caldCu)} ry={8} fill={caldCu > 0.2 ? '#ffffff' : '#e8eef8'} opacity={caldCu > 0.2 ? 1 : 0.55} />
					<circle cx={3} cy={-8} r={7} fill="#ffc531" />
					{caldCu > 0.2
						? [0, 1, 2].map((k) => (
								<line key={k} x1={-20 + k * 20} y1={-18 - ((f * 2 + k * 7) % 14)} x2={-16 + k * 20} y2={-26 - ((f * 2 + k * 7) % 14)} stroke={C.alb} strokeWidth={2.5} opacity={0.7} />
							))
						: null}
				</g>
				<Omulet
					p={{...p, x, y: SOL - 84 * s}}
					rHand={{x: tig.x - 96, y: tig.y - 14}}
					lHand={{x: tig.x - 88, y: tig.y - 10}}
					scale={s}
					color={C.magenta}
					label={{b: 'P', s: 'Cu', color: C.magenta}}
					squash={squashAt(f, T_CU, 0.35, 6)}
					frame={f}
				/>
			</g>
		);
	})();

	const figFe = (() => {
		if (f < T_FE) return null;
		const x = 960;
		const s = 1;
		const faza = (f * n) / 9000; // rotația cercului ∝ Ω
		const sold = Math.sin(faza * 2) * 10;
		const p = pose({torso: sold * 0.5, lua: -110, lla: -40, rua: 110, rla: 40, lul: -12 + sold * 0.4, rul: 12 + sold * 0.4}, POZE.drept);
		const hip = {x: x + sold, y: SOL - 84 * s};
		const cx = Math.cos(faza);
		return (
			<g>
				{/* bucla de histerezis în spatele trupului */}
				{cx < 0 ? (
					<g transform={`translate(${hip.x} ${hip.y - 16}) scale(${Math.abs(cx) * 0.6 + 0.4} 1)`}>
						<path d={buclaHist(74, 28)} fill="none" stroke={C.magenta} strokeWidth={6} opacity={0.55} />
					</g>
				) : null}
				<Omulet p={{...p, ...hip}} scale={s} color={C.magenta} label={{b: 'P', s: 'Fe', color: C.magenta}} squash={squashAt(f, T_FE, 0.35, 6)} frame={f} />
				{cx >= 0 ? (
					<g transform={`translate(${hip.x} ${hip.y - 16}) scale(${Math.abs(cx) * 0.6 + 0.4} 1)`} style={{filter: `drop-shadow(0 0 8px ${C.magenta})`}}>
						<path d={buclaHist(74, 28)} fill="none" stroke={C.magenta} strokeWidth={7} />
					</g>
				) : null}
			</g>
		);
	})();

	const figFv = (() => {
		if (f < T_FV) return null;
		const x = 1360 - 52;
		const s = 1;
		const mana = {x: x + 52, y: SOL - 150};
		const unghi = (f * n) / 160; // grade/cadru ∝ Ω
		const p = pose({torso: -6, head: -10}, POZE.drept);
		return (
			<g>
				<line x1={mana.x} y1={mana.y + 6} x2={mana.x} y2={mana.y - 110} stroke={C.textSlab} strokeWidth={6} strokeLinecap="round" />
				<g transform={`translate(${mana.x} ${mana.y - 110}) rotate(${unghi})`}>
					{[0, 90, 180, 270].map((a) => (
						<path key={a} transform={`rotate(${a})`} d="M0,0 C14,-10 40,-12 52,-4 C40,6 14,8 0,0 Z" fill={C.magenta} fillOpacity={0.75} stroke={C.magenta} strokeWidth={2} />
					))}
					<circle r={7} fill={C.alb} />
				</g>
				{/* curenți de aer */}
				{[0, 1, 2].map((k) => {
					const L = 40 + random(`aer${k}`) * 30;
					const ofs = ((f * (2 + n / 1500) + k * 37) % 120) / 120;
					return <line key={k} x1={mana.x + 70 + ofs * 90} y1={mana.y - 130 + k * 22} x2={mana.x + 70 + ofs * 90 + L} y2={mana.y - 130 + k * 22} stroke={C.alb} strokeWidth={3} strokeLinecap="round" opacity={(1 - ofs) * 0.5} />;
				})}
				<Omulet
					p={{...p, x, y: SOL - 84 * s}}
					rHand={mana}
					lHand={{x: mana.x - 4, y: mana.y - 26}}
					scale={s}
					color={C.magenta}
					label={{b: 'P', s: 'fv', color: C.magenta}}
					squash={squashAt(f, T_FV, 0.35, 6)}
					frame={f}
				/>
			</g>
		);
	})();

	const valori = [
		{x: 560, v: P.P_Cu as number, la: T_CU},
		{x: 960, v: P.P_Fe as number, la: T_FE},
		{x: 1360, v: P.P_fv as number, la: T_FV},
	];
	const fmtP = (w: number) => (m < 0.5 ? `${kW(w)} kW` : `${ro(w, w < 10 ? 1 : 0)} W`);
	const roataUnghi = (f * n) / 180;

	return (
		<AbsoluteFill>
			<Fundal />
			<Camera x={cam.x} y={cam.y} rot={cam.r}>
				<Lume>
					<defs>
						<linearGradient id="flux" x1={X0} x2={X1} y1={0} y2={0} gradientUnits="userSpaceOnUse">
							<stop offset="0" stopColor={C.cyan} />
							<stop offset="0.45" stopColor={C.cyan} />
							<stop offset="1" stopColor={C.amber} />
						</linearGradient>
						<clipPath id="dezvaluire">
							<rect x={0} y={0} width={reveal} height={1080} />
						</clipPath>
					</defs>
					<line x1={-100} y1={SOL} x2={2100} y2={SOL} stroke={C.gri} strokeWidth={4} />
					<g clipPath="url(#dezvaluire)">
						{ramuri}
						<g fill="url(#flux)" fillOpacity={0.5} style={{filter: `drop-shadow(0 0 12px ${C.cyan}55)`}}>
							{segmente}
						</g>
						{/* particule: liniuțe care curg spre dreapta, mai repede la turație mare */}
						{[0.25, 0.5, 0.75].map((q) => (
							<line
								key={q}
								x1={X0}
								x2={X1}
								y1={top + gIesire * q}
								y2={top + gIesire * q}
								stroke={C.alb}
								strokeWidth={4}
								strokeDasharray="6 30"
								strokeDashoffset={-f * (4 + n / 900) - q * 13}
								strokeLinecap="round"
								opacity={0.6}
							/>
						))}
						{/* roata, la ieșire */}
						<g transform={`translate(${X1 + 70} ${Y}) rotate(${roataUnghi})`}>
							<circle r={64} fill="#07090d" stroke={C.amber} strokeWidth={6} />
							{[0, 72, 144, 216, 288].map((a) => (
								<path key={a} transform={`rotate(${a})`} d="M-4,-8 L-7,-52 L7,-52 L4,-8 Z" fill={C.amber} />
							))}
							<circle r={9} fill={C.amber} />
						</g>
					</g>
					{/* invertorul, la intrare */}
					<g opacity={track(f, [[T_BANDA - 8, 0], [T_BANDA, 1]])}>
						<rect x={X0 - 110} y={Y - 70} width={100} height={140} rx={10} fill="#121a28" stroke={C.cyan} strokeWidth={3} />
						{[0, 1, 2].map((k) => (
							<g key={k}>
								<rect x={X0 - 96 + k * 30} y={Y - 50} width={16} height={36} rx={3} fill={C.cyan} opacity={Math.floor(f / 3 + k) % 2 ? 0.9 : 0.25} />
								<rect x={X0 - 96 + k * 30} y={Y + 10} width={16} height={36} rx={3} fill={C.cyan} opacity={Math.floor(f / 3 + k) % 2 ? 0.25 : 0.9} />
							</g>
						))}
					</g>

					{figCu}
					{figFe}
					{figFv}
					<g opacity={fin}>
						{voltSurfeaza ? <Fantome frame={f} pasi={[2, 4, 6]} opacity={0.4} render={(ff) => voltSurf(ff)} /> : null}
						{voltSurf(f)}
					</g>
					<Impact frame={f} la={T_CU - 4} x={1700} y={top + 20} color={C.cyan} r={70} />
					<Impact frame={f} la={T_CU} x={560} y={640} r={70} color={C.magenta} />
					<Impact frame={f} la={T_FE} x={960} y={640} r={70} color={C.magenta} />
					<Impact frame={f} la={T_FV} x={1360} y={640} r={70} color={C.magenta} />
					{f >= T_CALLOUT ? (
						<g opacity={fin}>
							<Sageata x1={1060} y1={988} x2={1010} y2={952} color={C.alb} w={4} />
							<Sageata x1={1260} y1={988} x2={1310} y2={952} color={C.alb} w={4} />
						</g>
					) : null}
				</Lume>
			</Camera>

			{/* etichetele de pe bandă */}
			<Eticheta x={X0 + 20} y={Y - 184 + (150 - TH) / 2} size={36} weight={800} color={C.cyan} anchor="left" opacity={track(f, [[T_BANDA + 16, 0], [T_BANDA + 24, 1]]) * (blink ? 0.2 : 1)}>
				<Vi b="P" s="1" /> = {fmtP(P.P1 as number)}
			</Eticheta>
			<Eticheta x={X1 + 70} y={Y - 110} size={36} weight={800} color={C.amber} opacity={track(f, [[T_CU + 12, 0], [T_CU + 20, 1]]) * (blink ? 0.2 : 1)}>
				<Vi b="P" s="2" /> = {fmtP(P.P2 as number)}
			</Eticheta>
			<Eticheta x={X1 + 70} y={Y + 104} size={26} weight={700} color={C.textSlab} opacity={track(f, [[T_CU + 12, 0], [T_CU + 20, 1]])}>
				{ro(n, 0)} rpm · {ro(fr(A.T, B.T), 0)} N⋅m
			</Eticheta>

			{/* formulele scurgerilor, deasupra benzii */}
			{f >= T_CU ? (
				<Eticheta x={560} y={340} size={26} color={C.magenta} scale={pop(f, T_CU, 30, 9)} weight={700}>
					<Vi b="P" s="Cu" /> = 1,5⋅<Vi b="R" s="s" />⋅|<Mv>i</Mv>|²
				</Eticheta>
			) : null}
			{f >= T_FE ? (
				<Eticheta x={960} y={340} size={26} color={C.magenta} scale={pop(f, T_FE, 30, 9)} weight={700}>
					<Vi b="P" s="Fe" /> ∝ (<Vi b="K" s="H" />⋅<Mv>Ω</Mv> + <Vi b="K" s="F" />⋅<Mv>Ω</Mv>²)⋅(<Vi b="ψ" s="s" />/<Vi b="ψ" s="s,n" />)²
				</Eticheta>
			) : null}
			{f >= T_FV ? (
				<Eticheta x={1360} y={340} size={26} color={C.magenta} scale={pop(f, T_FV, 30, 9)} weight={700}>
					<Vi b="P" s="fv" /> = <Vi b="T" s="m0" />⋅<Mv>Ω</Mv> + <Vi b="F" s="m" />⋅<Mv>Ω</Mv>²
				</Eticheta>
			) : null}
			{/* valorile pierderilor, sub figuri */}
			{valori.map((q) =>
				f >= q.la ? (
					<Eticheta key={q.x} x={q.x} y={925} size={36} weight={800} color={C.magenta} scale={pop(f, q.la, 30, 8) * puls(f, T_SW + 14, 0.25)} opacity={fin * (blink ? 0.2 : 1)}>
						{fmtP(q.v)}
					</Eticheta>
				) : null,
			)}

			<Formula
				x={1000}
				y={124}
				size={60}
				tokens={TOK}
				anim={(t, i) => {
					const c = cadere(f, 4 + i * 5, 10, 200);
					if (t.id === 'eta') return {...c, s: puls(f, T_SW + 14, 0.4), glow: 0.6};
					return c;
				}}
			/>
			{/* substituția numerică */}
			{(() => {
				const deLa = m < 0.5 ? T_SUBST_A : T_SUBST_B;
				const a = aparitie(f, deLa);
				if (f < T_SUBST_A || (f >= T_SW && f < T_SUBST_B)) return null;
				const u = m < 0.5 ? 1000 : 1;
				const z = m < 0.5 ? 1 : 0;
				const unit = m < 0.5 ? 'kW' : 'W';
				return (
					<div style={{position: 'absolute', left: 440, right: 60, top: 222, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, fontSize: 40, color: C.text, scale: `${a.s}`, opacity: a.o, whiteSpace: 'nowrap'}}>
						<Mn>=</Mn>
						<Fr
							n={<Mn color={C.amber}>{ro(P.P2 / u, z)}</Mn>}
							d={
								<Mn>
									{ro(P.P2 / u, z)} + {ro(P.P_Cu / u, z)} + {ro(P.P_Fe / u, z)} + {ro(P.P_fv / u, z)}
								</Mn>
							}
							size={0.75}
						/>
						<Mn>{unit} =</Mn>
						<Mn color={m < 0.5 ? C.verde : C.magenta} bold>
							{ro(P.eta * 100, 1)} %
						</Mn>
						<span style={{fontFamily: 'Inter', fontSize: 26, color: C.textSlab, marginLeft: 10}}>
							{m < 0.5 ? `punctul nominal: ${ro(A.n, 0)} rpm, ${ro(A.T, 0)} N⋅m` : `50 km/h: ${ro(B.n, 0)} rpm, doar ${ro(B.T, 0)} N⋅m pe motor`}
						</span>
					</div>
				);
			})()}
			{f >= T_ETA_MAX ? (
				<Eticheta x={1560} y={46} size={28} weight={800} color={C.verde} scale={pop(f, T_ETA_MAX, 30, 8)} style={{border: `2px solid ${C.verde}`, borderRadius: 12, padding: '6px 14px', background: 'rgba(11,13,18,0.8)'}}>
					<Vi b="η" s="max" /> = {ro(D.eta_max * 100, 1)} % ({ro(D.n_eta_max, 0)} rpm, {ro(D.T_eta_max, 0)} N⋅m)
				</Eticheta>
			) : null}
			{f >= T_SW && f < T_SW + 40 ? (
				<Eticheta x={960} y={560} size={90} weight={800} color={C.alb} scale={pop(f, T_SW, 30, 7)} opacity={track(f, [[T_SW + 28, 1], [T_SW + 40, 0]])} style={{background: 'rgba(11,13,18,0.85)', border: `3px solid ${C.alb}`, borderRadius: 20, padding: '4px 30px'}}>
					50 km/h
				</Eticheta>
			) : null}

			<Legenda frame={f} de={T_FV + 10} pana={T_SW - 2} x={960} y={1010} size={28}>
				lățimea benzilor = fracțiunea din puterea absorbită <Vi b="P" s="1" />
			</Legenda>
			<Legenda frame={f} de={T_CALLOUT} pana={T_FINAL - 4} x={1160} y={1010} size={28} color={C.alb}>
				fierul și ventilația depind de turație, nu de cuplu
			</Legenda>

			<FlashEcran frame={f} la={[T_SW]} />
			<Titlu frame={f} tema="pierderi" text="Pierderi și randament" />
			<Concluzie frame={f} la={T_FINAL} size={34}>
				La sarcină mare, motorul YASA e excelent: <b style={{color: C.verde}}>η = {ro(A.eta * 100, 1)} %</b> nominal,{' '}
				<b style={{color: C.verde}}>{ro(D.eta_max * 100, 1)} %</b> maxim.
				<br />
				La 50 km/h un motor dă doar <b style={{color: C.amber}}>{ro(B.T, 0)} N⋅m</b> din {ro(D.T_max, 0)}: fierul și ventilația rămân ⇒{' '}
				<b style={{color: C.magenta}}>η ≈ {ro(B.eta * 100, 0)} %</b>.
			</Concluzie>
		</AbsoluteFill>
	);
};
