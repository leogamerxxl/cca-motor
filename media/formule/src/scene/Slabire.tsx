import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {
	Apa,
	Bara,
	C,
	Caldura,
	Camera,
	Concluzie,
	E,
	Eticheta,
	FlashEcran,
	Formula,
	Fundal,
	Impact,
	Legenda,
	Lume,
	Mn,
	Mv,
	Omulet,
	POZE,
	RiglaV,
	Sageata,
	Stropi,
	Titlu,
	Vi,
	Zid,
	aparitie,
	cadere,
	date,
	mers,
	oglinda,
	pop,
	pose,
	puls,
	ro,
	shake,
	squashAt,
	track,
	yV,
	type ScaraV,
	type Tok,
} from '../kit';

export const SLABIRE_DURATA = 420;

const D = date.slabire;
const T7 = date.tensiune;
const S: ScaraV = {sol: 880, pxPeV: 0.66};
const ZID_X = 300;
const ZID_W = 56;
const APA_X0 = ZID_X + ZID_W;
const APA_X1 = 860;
const POMPA_X = 900;
const ALBASTRU_ID = '#8fb8ff';

// cercul de curent (planul d–q)
const CC = {x: 1600, y: 520, R: 230};
const kA = CC.R / D.I_FOC; // px / A

// momente
const T_POMPA_IN = 26;
const T_PRIMA = 62;
const PERIOADA = 14;
const T_CERC = 100;
const T_VMAX = 262;
const T_SCHIMB = 292;
const T_FINAL = 352;

const n0 = T7.n_baza_T0;
const turatie = (f: number) =>
	track(f, [
		[T_PRIMA, n0],
		[T_VMAX, D.n, E.inOut],
	]);
const omegaE = (n: number) => T7.p * ((n * 2 * Math.PI) / 60);
const kmh = (n: number) => ((n / T7.i) * 2 * Math.PI * T7.r * 3.6) / 60;
// i_d cerut ca ω_e·(ψ + L_d·i_d) să rămână sub V_m; scalat ca să atingă exact valoarea proiectului la v_max
const K_ID = D.id / ((D.V_m / omegaE(D.n) - D.psi) / D.Ld);
const idLa = (n: number) => Math.min(0, (K_ID * (D.V_m / omegaE(n) - D.psi)) / D.Ld);

const TOK: Tok[] = [
	{id: 'vq', el: <Vi b="v" s="q" />, color: C.cyan},
	{id: 'eq', el: <Mn>≈</Mn>},
	{id: 'we', el: <Vi b="ω" s="e" />},
	{id: 'd', el: <Mn>⋅</Mn>},
	{id: 'p1', el: <Mn>(</Mn>, gap: 0.04},
	{id: 'psi', el: <Mv>ψ</Mv>, color: C.alb},
	{id: 'pl', el: <Mn>+</Mn>},
	{id: 'Ld', el: <Vi b="L" s="d" />},
	{id: 'd2', el: <Mn>⋅</Mn>},
	{id: 'id', el: <Vi b="i" s="d" />, color: ALBASTRU_ID},
	{id: 'p2', el: <Mn>)</Mn>, gap: 0.04},
];

export const Slabire: React.FC = () => {
	const f = useCurrentFrame();
	const cam = shake(f, [
		[T_PRIMA, 10],
		[T_VMAX, 9],
		[T_SCHIMB, 6],
	]);
	const n = turatie(f);
	const we = omegaE(n);
	const E_fara = we * D.psi; // „ar trebui”, fără slăbire
	const pomp = track(f, [[T_PRIMA - 2, 0], [T_PRIMA + 16, 1, E.out]]);
	const id = idLa(n) * pomp;
	const nivel = f < T_PRIMA ? D.V_m : Math.min(D.V_m, we * (D.psi + D.Ld * id));
	const deversare = f < T_PRIMA + 6;
	const fin = track(f, [[T_FINAL - 6, 1], [T_FINAL + 4, 0]]);
	const I = Math.hypot(id, D.iq);
	const bila = {x: CC.x + id * kA, y: CC.y - D.iq * kA};

	// pârghia pompei: oscilează cu perioada fixă după prima apăsare
	const fazaP = f >= T_PRIMA ? ((f - T_PRIMA) % PERIOADA) / PERIOADA : 0;
	const unghiP = f >= T_PRIMA ? -22 + 44 * (0.5 - 0.5 * Math.cos(fazaP * Math.PI * 2)) : -22;
	const PIV = {x: POMPA_X + 15, y: 650};
	const capat = {x: PIV.x + Math.cos((unghiP * Math.PI) / 180) * 120, y: PIV.y + Math.sin((unghiP * Math.PI) / 180) * 120};

	const figPompa = (() => {
		if (f < T_POMPA_IN) return null;
		const s = 1;
		const x = track(f, [
			[T_POMPA_IN, 2000],
			[T_POMPA_IN + 22, PIV.x + 168, E.out],
		]);
		const lucreaza = f >= T_POMPA_IN + 22;
		const p = lucreaza ? oglinda(pose({torso: 22 + (unghiP + 22) * 0.5, head: -8, lul: 10, rul: -14, rll: 20, y: (unghiP + 22) * 0.5}, POZE.drept)) : oglinda(mers(f / 4, 1, POZE.drept, true));
		return (
			<Omulet
				p={{...p, x, y: S.sol - 84 * s + p.y}}
				lHand={lucreaza ? {x: capat.x + 2, y: capat.y - 2} : undefined}
				rHand={lucreaza ? {x: capat.x + 14, y: capat.y + 4} : undefined}
				facing={-1}
				scale={s}
				color={ALBASTRU_ID}
				label={{b: 'i', s: 'd', color: ALBASTRU_ID}}
				squash={squashAt(f, T_PRIMA, 0.3, 6)}
				frame={f}
				headFill={f > T_SCHIMB ? '#ff9ac6' : undefined}
			/>
		);
	})();

	// jetul de apă scos de pompă
	const jet = (() => {
		if (f < T_PRIMA) return null;
		const out: React.ReactNode[] = [];
		for (let k = T_PRIMA; k <= f; k++) {
			const age = f - k;
			if (age > 22) continue;
			const xx = POMPA_X + 34 + age * 3.2;
			const yy = 760 + 0.45 * age * age;
			if (yy > S.sol) continue;
			out.push(<circle key={k} cx={xx} cy={yy} r={7} fill={C.cyan} opacity={0.7 * (1 - age / 24)} />);
		}
		return <g>{out}</g>;
	})();

	// figurile din cercul de curent
	const PODEA = CC.y + 70; // „podeaua” arenei, sub axa d
	const SM = 0.68;
	const miniVolt = (
		<Omulet
			p={{...oglinda(pose({torso: 8, lul: -14, rul: 10}, POZE.drept)), x: bila.x + 46, y: PODEA - 84 * SM}}
			lHand={{x: bila.x + 12, y: bila.y + 4}}
			rHand={{x: bila.x + 12, y: bila.y + 14}}
			facing={-1}
			scale={SM}
			spark
			frame={f}
			strokeW={11}
		/>
	);
	const miniId = (() => {
		const tragere = Math.min(1, -id / 60);
		const hx = bila.x - 92;
		const mana = {x: hx + 40, y: PODEA - 84 * SM - 40 * SM};
		return (
			<>
				<line x1={mana.x} y1={mana.y} x2={bila.x - 12} y2={bila.y} stroke={ALBASTRU_ID} strokeWidth={4} />
				<Omulet
					p={{...pose({torso: -26 * tragere, head: 8, lul: -26 * tragere, rul: 20 * tragere}, POZE.drept), x: hx, y: PODEA - 84 * SM}}
					lHand={mana}
					rHand={{x: mana.x + 6, y: mana.y + 4}}
					scale={SM}
					color={ALBASTRU_ID}
					frame={f}
					strokeW={11}
				/>
			</>
		);
	})();

	const aparCerc = pop(f, T_CERC, 30, 12);
	// la „schimb”, cercul se strânge și urcă, ca să facă loc balanței cupru ↔ fier
	const sc = track(f, [[T_SCHIMB - 10, 1], [T_SCHIMB + 6, 0.72, E.inOut]]);
	const mut = track(f, [[T_SCHIMB - 10, 0], [T_SCHIMB + 6, -90, E.inOut]]);
	const limitaAproape = I / D.I_FOC;

	return (
		<AbsoluteFill>
			<Fundal />
			<Camera x={cam.x} y={cam.y} rot={cam.r}>
				<Lume>
					<line x1={-100} y1={S.sol} x2={1260} y2={S.sol} stroke={C.gri} strokeWidth={4} />
					<RiglaV s={S} x={130} max={800} opacity={0.8 * fin} />
					<rect x={APA_X1} y={yV(S, 780)} width={14} height={S.sol - yV(S, 780)} rx={4} fill="#1a2232" stroke={C.gri} strokeWidth={3} />

					{/* „ar trebui”: ω_e·ψ fără slăbire */}
					<g opacity={0.9 * fin}>
						<line x1={APA_X0} x2={APA_X1} y1={yV(S, E_fara)} y2={yV(S, E_fara)} stroke={C.magenta} strokeWidth={4} strokeDasharray="16 12" />
						<text x={APA_X0 + 24} y={yV(S, E_fara) - 14} textAnchor="start" fill={C.magenta} fontSize={28} fontFamily="Inter" fontWeight={800} stroke={C.fundal} strokeWidth={8} paintOrder="stroke" strokeLinejoin="round">
							fără slăbire: {ro(E_fara, 0)} V
						</text>
					</g>

					<Apa frame={f} x0={APA_X0} x1={APA_X1} sol={S.sol} y={yV(S, nivel)} amp={deversare ? 11 : 6} />
					<Zid x={ZID_X} w={ZID_W} sol={S.sol} yTop={yV(S, D.V_m)} tremur={deversare ? Math.sin(f * 1.7) * 3 : 0} />
					<Stropi frame={f} x={ZID_X + 28} y={yV(S, D.V_m) - 6} start={0} stop={T_PRIMA + 2} />
					{/* figura-invertor ține zidul (ca în scena 7) */}
					<Omulet
						p={{...mers(f / 14, deversare ? 0.5 : 0.12, pose({torso: 34}, POZE.drept)), x: ZID_X - 90, y: S.sol - 84 * 1.05}}
						lHand={{x: ZID_X - 2, y: S.sol - 150}}
						rHand={{x: ZID_X - 2, y: S.sol - 122}}
						scale={1.05}
						color={C.alb}
						label={{b: 'V', s: 'm', color: C.alb}}
						frame={f}
					/>

					{/* pompa: țeava intră peste peretele bazinului */}
					<path d={`M${POMPA_X + 15},${PIV.y + 10} L${POMPA_X + 15},600 L${APA_X1 - 40},600 L${APA_X1 - 40},840`} fill="none" stroke={C.gri} strokeWidth={14} strokeLinejoin="round" />
					<rect x={POMPA_X} y={PIV.y} width={30} height={S.sol - PIV.y} rx={6} fill="#1a2232" stroke={ALBASTRU_ID} strokeWidth={3} />
					<line x1={POMPA_X + 30} y1={760} x2={POMPA_X + 44} y2={760} stroke={ALBASTRU_ID} strokeWidth={10} strokeLinecap="round" />
					<line x1={PIV.x} y1={PIV.y} x2={capat.x} y2={capat.y} stroke={ALBASTRU_ID} strokeWidth={9} strokeLinecap="round" />
					<circle cx={PIV.x} cy={PIV.y} r={8} fill={ALBASTRU_ID} />
					{jet}
					{figPompa}
					{f >= T_PRIMA && f < T_PRIMA + 60 ? <Sageata x1={APA_X1 - 40} y1={520} x2={APA_X1 - 40} y2={460} color={ALBASTRU_ID} w={6} opacity={track(f, [[T_PRIMA, 0], [T_PRIMA + 6, 1], [T_PRIMA + 50, 1], [T_PRIMA + 60, 0]])} /> : null}
					{f >= T_SCHIMB ? <Caldura frame={f} x={PIV.x + 150} y={S.sol - 190} w={110} n={4} color={C.magenta} /> : null}

					<Impact frame={f} la={T_PRIMA} x={capat.x} y={capat.y} r={80} color={ALBASTRU_ID} />

					{/* cercul de curent: |i| ≤ I_max */}
					{f >= T_CERC ? (
						<g transform={`translate(${CC.x} ${CC.y + mut}) scale(${aparCerc * sc}) translate(${-CC.x} ${-CC.y})`} opacity={track(f, [[T_FINAL - 6, 1], [T_FINAL + 6, 0.45]])}>
							<circle cx={CC.x} cy={CC.y} r={CC.R} fill="#0e1422" stroke={limitaAproape > 0.95 ? C.magenta : C.cyan} strokeWidth={6} style={{filter: `drop-shadow(0 0 14px ${C.cyan}88)`}} />
							<line x1={CC.x - CC.R - 20} x2={CC.x + CC.R + 20} y1={CC.y} y2={CC.y} stroke={C.textSlab} strokeWidth={2} />
							<line x1={CC.x} x2={CC.x} y1={CC.y + CC.R + 20} y2={CC.y - CC.R - 20} stroke={C.textSlab} strokeWidth={2} />
							<text x={CC.x + CC.R + 14} y={CC.y - 12} fill={ALBASTRU_ID} fontSize={30} fontFamily="KaTeX_Math">
								i<tspan fontFamily="KaTeX_Main" fontSize={20} dy={8}>d</tspan>
							</text>
							<text x={CC.x + 12} y={CC.y - CC.R + 34} fill={C.cyan} fontSize={30} fontFamily="KaTeX_Math">
								i<tspan fontFamily="KaTeX_Main" fontSize={20} dy={8}>q</tspan>
							</text>
							<text x={CC.x + CC.R * 0.72} y={CC.y + CC.R * 0.72 + 30} fill={C.cyan} fontSize={26} fontFamily="Inter" fontWeight={700}>
								{ro(D.I_FOC, 0)} A
							</text>
							{/* componentele și rezultanta */}
							<line x1={CC.x} y1={CC.y} x2={bila.x} y2={CC.y} stroke={ALBASTRU_ID} strokeWidth={5} strokeDasharray="10 6" />
							<line x1={bila.x} y1={CC.y} x2={bila.x} y2={bila.y} stroke={C.cyan} strokeWidth={5} strokeDasharray="10 6" />
							<Sageata x1={CC.x} y1={CC.y} x2={bila.x} y2={bila.y} color={C.alb} w={6} />
							{miniId}
							{miniVolt}
							<circle cx={bila.x} cy={bila.y} r={13} fill={C.alb} style={{filter: `drop-shadow(0 0 10px ${C.alb})`}} />
						</g>
					) : null}
					<Impact frame={f} la={T_VMAX} x={bila.x} y={bila.y + mut} r={80} color={C.alb} />

					{/* schimbul: cupru ↑, fier ↓ */}
					{f >= T_SCHIMB ? (
						<g opacity={fin}>
							<Bara x={1330} y={752} w={540} h={24} value={track(f, [[T_SCHIMB, D.P_Cu_fara], [T_SCHIMB + 22, D.P_Cu, E.out]])} max={7500} color={C.magenta} />
							<Bara x={1330} y={846} w={540} h={24} value={track(f, [[T_SCHIMB + 10, D.P_Fe_fara], [T_SCHIMB + 32, D.P_Fe, E.out]])} max={7500} color={C.verde} />
						</g>
					) : null}
				</Lume>
			</Camera>

			<Formula
				x={1060}
				y={122}
				size={62}
				tokens={TOK}
				anim={(t, i) => {
					const c = cadere(f, 4 + i * 3, 10, 200);
					if (t.id === 'id') return {...c, s: puls(f, T_PRIMA, 0.5) * puls(f, T_VMAX, 0.4), glow: f >= T_PRIMA ? 0.9 : 0};
					return c;
				}}
			/>
			{f >= 40 ? (
				<Eticheta x={1430} y={124} size={34} weight={800} color={ALBASTRU_ID} scale={pop(f, 40, 30, 8)}>
					<Vi b="i" s="d" /> &lt; 0
				</Eticheta>
			) : null}
			<Eticheta x={600} y={300} size={34} weight={800} color={C.text} opacity={fin}>
				{ro(n, 0)} rpm · {ro(kmh(n), 0)} km/h
			</Eticheta>
			{f >= T_PRIMA ? (
				<Eticheta x={600} y={346} size={32} weight={800} color={ALBASTRU_ID} opacity={fin}>
					<Vi b="i" s="d" /> = {ro(id, 0)} A
				</Eticheta>
			) : null}

			{/* la v_max: verificarea tensiunii (complet: v_q cu R_s, plus v_d = R_s·i_d − ω_e·L_q·i_q) */}
			{(() => {
				const a = aparitie(f, T_VMAX);
				if (f < T_VMAX) return null;
				const a2 = aparitie(f, T_VMAX + 12);
				return (
					<>
						<div style={{position: 'absolute', left: 60, right: 60, top: 196, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, fontSize: 32, color: C.text, scale: `${a.s}`, opacity: (a.o ?? 1) * fin, whiteSpace: 'nowrap'}}>
							<Mv>ψ</Mv> <Mn>+</Mn> <Vi b="L" s="d" />
							<Mn>⋅</Mn> <Vi b="i" s="d" /> <Mn>=</Mn>
							<Mn>
								{ro(D.psi, 3)} − {ro(D.Ld * 1e5, 1)}⋅10⁻⁵ ⋅ {ro(-D.id, 0)} = {ro(D.psi_ef, 4)} Wb ⇒
							</Mn>
							<Vi b="v" s="q" /> <Mn>=</Mn> <Vi b="R" s="s" /><Mn>⋅</Mn><Vi b="i" s="q" /> <Mn>+</Mn> <Vi b="ω" s="e" /><Mn>⋅{ro(D.psi_ef, 4)} =</Mn>
							<Mn color={C.cyan} bold>
								{ro(D.v_q, 0)} V
							</Mn>
						</div>
						<div style={{position: 'absolute', left: 60, right: 600, top: 236, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, fontSize: 28, color: C.text, scale: `${a2.s}`, opacity: (a2.o ?? 1) * fin, whiteSpace: 'nowrap'}}>
							<Vi b="v" s="d" /> <Mn>=</Mn> <Vi b="R" s="s" /><Mn>⋅</Mn><Vi b="i" s="d" /> <Mn>−</Mn> <Vi b="ω" s="e" /><Mn>⋅</Mn><Vi b="L" s="q" /><Mn>⋅</Mn><Vi b="i" s="q" /> <Mn>=</Mn>
							<Mn>{ro(D.v_d, 0)} V ⇒</Mn> |<Mv>v</Mv>| <Mn>=</Mn>
							<Mn color={C.cyan} bold>
								{ro(D.U, 1)} V ≤ {ro(D.V_m, 1)} V ✓
							</Mn>
							<span style={{fontFamily: 'Inter', fontSize: 22, color: C.textSlab}}>(la limită)</span>
						</div>
					</>
				);
			})()}

			{/* cercul de curent: formula și valorile */}
			{f >= T_CERC ? (
				<Eticheta x={CC.x} y={262} size={32} weight={700} color={C.text} opacity={Math.min(1, aparCerc * 1.4) * track(f, [[T_SCHIMB - 10, 1], [T_SCHIMB, 0]])}>
					|<Mv>i</Mv>| = √(<Vi b="i" s="d" />² + <Vi b="i" s="q" />²) ≤ {ro(D.I_FOC, 0)} A
				</Eticheta>
			) : null}
			{f >= T_CERC ? (
				<Eticheta x={CC.x} y={CC.y + mut + (CC.R + 40) * sc} size={30} weight={800} color={limitaAproape > 0.95 ? C.magenta : C.alb} opacity={fin}>
					<Vi b="i" s="q" /> = {ro(D.iq, 0)} A · <Vi b="i" s="d" /> = {ro(id, 0)} A ⇒ |<Mv>i</Mv>| = {ro(I, 0)} A {I <= D.I_FOC ? '✓' : '✗'}
				</Eticheta>
			) : null}
			{f >= T_SCHIMB ? (
				<>
					<Eticheta x={1330} y={722} size={27} weight={800} color={C.magenta} anchor="left" opacity={fin} scale={pop(f, T_SCHIMB, 30, 10)}>
						cupru <Vi b="P" s="Cu" /> = 1,5⋅<Vi b="R" s="s" />⋅|<Mv>i</Mv>|²: {ro(D.P_Cu_fara / 1000, 1)} → {ro(D.P_Cu / 1000, 1)} kW ↑
					</Eticheta>
					<Eticheta x={1330} y={816} size={27} weight={800} color={C.verde} anchor="left" opacity={fin} scale={pop(f, T_SCHIMB + 10, 30, 10)}>
						fier (<Vi b="ψ" s="s" />: {ro(D.psi, 3)} → {ro(D.psi_s, 3)} Wb): {ro(D.P_Fe_fara / 1000, 1)} → {ro(D.P_Fe / 1000, 1)} kW ↓
					</Eticheta>
				</>
			) : null}

			<Legenda frame={f} de={8} pana={T_PRIMA - 2} x={600} y={960} color={C.magenta}>
				peste turația de bază, apa trece peste zid…
			</Legenda>
			<Legenda frame={f} de={T_PRIMA + 4} pana={T_VMAX - 4} x={600} y={960} color={ALBASTRU_ID}>
				<Vi b="i" s="d" /> &lt; 0 slăbește fluxul: ψ + <Vi b="L" s="d" />⋅<Vi b="i" s="d" /> scade, nivelul rămâne sub zid
			</Legenda>
			<Legenda frame={f} de={T_VMAX + 4} pana={T_FINAL - 4} x={600} y={960}>
				ambii curenți trebuie să încapă în cercul de {ro(D.I_FOC, 0)} A
			</Legenda>

			<FlashEcran frame={f} la={[T_PRIMA, T_VMAX]} />
			<Titlu frame={f} tema="slăbire" text="Slăbirea câmpului" />
			<Concluzie frame={f} la={T_FINAL} size={34}>
				Cu <b style={{color: ALBASTRU_ID}}>
					<Vi b="i" s="d" /> = {ro(D.id, 0)} A
				</b>{' '}
				tensiunea rămâne sub {ro(D.V_m, 1)} V până la {ro(D.n, 0)} rpm ({ro(D.vmax_kmh, 0)} km/h), iar |<Mv>i</Mv>| = {ro(D.I, 0)} A ≤ {ro(D.I_FOC, 0)} A.
				<br />
				Prețul: <b style={{color: C.magenta}}>{ro(D.P_Cu / 1000, 1)} kW</b> în cupru; câștigul: fierul scade de la {ro(D.P_Fe_fara / 1000, 1)} la{' '}
				<b style={{color: C.verde}}>{ro(D.P_Fe / 1000, 1)} kW</b>.
			</Concluzie>
		</AbsoluteFill>
	);
};
