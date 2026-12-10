import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {
	C,
	Cadran,
	Camera,
	Concluzie,
	E,
	Eticheta,
	Fantome,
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
	Sageata,
	Titlu,
	Vi,
	aparitie,
	cadere,
	date,
	mers,
	pop,
	pose,
	puls,
	ro,
	shake,
	squashAt,
	track,
	type Tok,
} from '../kit';

export const CUPLU_DURATA = 420;

const P = date.pmsm;
const CX = 560;
const CY = 610;
const R_ROTOR = 250;
const PSI_L = 205; // lungimea săgeții ψ (de la centru)
const ALBASTRU_ID = '#8fb8ff'; // figura i_d (curent, dar fără scânteia lui Volt)

// momente
const T_ROTOR = 8;
const T_PSI = 30;
const T_ID = 74; // i_d aterizează pe vârful lui ψ
const TROPAIT = [T_ID, 92, 110];
const T_ID_PLEACA = 126;
const T_VOLT = 136;
const T_PUSH = 160;
const T_KT = 194;
const T_IQ_MAX = 258;
const T_700 = 264;
const T_FINAL = 338;

const iqLa = (f: number) =>
	track(f, [
		[T_PUSH, 0],
		[T_PUSH + 6, 120, E.out],
		[T_IQ_MAX, P.iq_Tmax, E.inOut],
	]);

/** Unghiul rotorului (grade): accelerația ∝ cuplul (∝ i_q), cu frecare; integrată cadru cu cadru. */
const unghiRotor = (f: number) => {
	let w = 0;
	let th = 0;
	for (let k = T_PUSH; k <= f; k++) {
		w += iqLa(k) * 4.2e-5 - w * 0.004;
		th += w;
	}
	return th;
};

/** Sector inelar (magnet) între razele r1, r2 și unghiurile a0, a1 (grade, 0 = sus, sens orar). */
const sector = (r1: number, r2: number, a0: number, a1: number) => {
	const p = (r: number, a: number) => {
		const t = ((a - 90) * Math.PI) / 180;
		return `${(Math.cos(t) * r).toFixed(1)},${(Math.sin(t) * r).toFixed(1)}`;
	};
	return `M${p(r1, a0)} L${p(r2, a0)} A${r2},${r2} 0 0 1 ${p(r2, a1)} L${p(r1, a1)} A${r1},${r1} 0 0 0 ${p(r1, a0)} Z`;
};

const TOK: Tok[] = [
	{id: 'T', el: <Vi b="T" s="em" />, color: C.amber},
	{id: 'eq', el: <Mn>=</Mn>},
	{id: '15', el: <Mn>1,5</Mn>},
	{id: 'd1', el: <Mn>⋅</Mn>},
	{id: 'p', el: <Mv>p</Mv>},
	{id: 'd2', el: <Mn>⋅</Mn>},
	{id: 'psi', el: <Mv>ψ</Mv>, color: C.alb},
	{id: 'd3', el: <Mn>⋅</Mn>},
	{id: 'iq', el: <Vi b="i" s="q" />, color: C.cyan},
	{id: 'eq2', el: <Mn>=</Mn>},
	{id: 'Kt', el: <Vi b="K" s="t" />, color: C.verde},
	{id: 'd4', el: <Mn>⋅</Mn>},
	{id: 'iq2', el: <Vi b="i" s="q" />, color: C.cyan},
];

export const Cuplu: React.FC = () => {
	const f = useCurrentFrame();
	const cam = shake(f, [
		...TROPAIT.map((t) => [t, 5] as [number, number]),
		[T_PUSH, 14],
		[T_700, 10],
	]);
	const th = unghiRotor(f);
	const iq = iqLa(f);
	const T = P.Kt * iq;
	const aparRotor = pop(f, T_ROTOR, 30, 12);
	const fin = track(f, [[T_FINAL - 6, 1], [T_FINAL + 4, 0]]);

	// ——— figura i_d: aterizează pe vârful lui ψ și tropăie de-a lungul lui (în coordonate de ecran; rotorul e încă fix) ———
	const figId = (() => {
		if (f < T_ID - 12) return null;
		const varf = {x: CX, y: CY - PSI_L - 10};
		let x = varf.x;
		let sol = varf.y;
		let p = pose({torso: 4}, POZE.drept);
		let sq = 0;
		if (f < T_ID) {
			// intră dintr-un salt în arc, din stânga (nu mai cade prin titlu)
			const t = E.in((f - (T_ID - 12)) / 12);
			x = varf.x - 430 * (1 - t);
			sol = varf.y - Math.sin(t * Math.PI) * 120;
			p = POZE.salt;
		} else if (f < T_ID_PLEACA) {
			// tropăituri: sare și aterizează apăsând în jos de-a lungul lui ψ
			let ridicare = 0;
			for (let k = 0; k < TROPAIT.length - 1; k++) {
				const a = TROPAIT[k];
				const b = TROPAIT[k + 1];
				if (f > a && f < b) ridicare = Math.sin(((f - a) / (b - a)) * Math.PI) * 32;
			}
			sol -= ridicare;
			p = ridicare > 4 ? pose({torso: -4, lua: -150, rua: 150, lul: -20, lll: 40, rul: 20, rll: -40}, POZE.drept) : POZE.ghemuit;
			sq = TROPAIT.reduce((s, t) => s + squashAt(f, t, 0.35, 6), 0);
			if (f > TROPAIT[2] + 6) p = pose({torso: 0, head: 14, lua: -60, lla: -70, rua: 60, rla: 70}, POZE.drept); // ridică din umeri
		} else {
			// sare jos, în stânga, și se așază
			const t = Math.min(1, (f - T_ID_PLEACA) / 18);
			x = varf.x + (190 - varf.x) * t;
			sol = varf.y + (880 - varf.y) * t - Math.sin(t * Math.PI) * 140;
			p = t < 1 ? POZE.salt : POZE.ghemuit;
			sq = squashAt(f, T_ID_PLEACA + 18, 0.4, 7);
		}
		const s = 0.72;
		return (
			<g opacity={fin}>
				<Omulet
					p={{...p, x, y: sol - 84 * s + (p.y ?? 0) * s}}
					scale={s}
					color={ALBASTRU_ID}
					label={{b: 'i', s: 'd', color: ALBASTRU_ID}}
					squash={sq}
					frame={f}
				/>
				{f >= T_ID && f < T_ID_PLEACA ? <Sageata x1={CX + 34} y1={CY - PSI_L - 40} x2={CX + 34} y2={CY - PSI_L + 50} color={ALBASTRU_ID} w={6} /> : null}
			</g>
		);
	})();

	// ——— Volt: aleargă spre vârful lui ψ și îl împinge lateral, la 90° (în cadrul rotorului) ———
	const volt = (ff: number) => {
		if (ff < T_VOLT) return null;
		const s = 0.9;
		const intra = track(ff, [
			[T_VOLT, -560],
			[T_VOLT + 14, -92, E.out],
		]);
		let p = mers(ff / 4.5, 1, POZE.drept, true);
		let hip = {x: intra, y: -150};
		let mani: {lHand?: {x: number; y: number}; rHand?: {x: number; y: number}} = {};
		if (ff >= T_VOLT + 14 && ff < T_PUSH) {
			// anticipare: se lasă pe spate
			const a = track(ff, [
				[T_VOLT + 14, 0],
				[T_PUSH - 2, 1, E.out],
			]);
			p = pose({torso: -18 * a, lua: -40, lla: -60, rua: -20, rla: -70, lul: -10, rul: 28, rll: 20}, POZE.drept);
			hip = {x: -92 - 14 * a, y: -150};
		} else if (ff >= T_PUSH) {
			p = mers((ff - T_PUSH) / 7, 0.8, pose({torso: 36}, POZE.drept));
			hip = {x: -86, y: -150 + p.y};
			mani = {lHand: {x: -10, y: -PSI_L - 4}, rHand: {x: -10, y: -PSI_L + 14}};
		}
		return (
			<Omulet
				p={{...p, x: hip.x, y: hip.y}}
				{...mani}
				scale={s}
				spark
				frame={ff}
				glow={ff > T_700 ? 1.8 : 1}
				label={ff >= T_PUSH ? {b: 'i', s: 'q', color: C.cyan} : undefined}
				squash={squashAt(ff, T_PUSH, 0.3, 6)}
			/>
		);
	};

	return (
		<AbsoluteFill>
			<Fundal />
			<Camera x={cam.x} y={cam.y} rot={cam.r}>
				<Lume>
					{/* la concluzie, motorul se strânge și urcă, ca să nu intre sub casetă */}
					<g transform={`translate(${CX} ${CY + track(f, [[T_FINAL - 8, 0], [T_FINAL + 10, -120, E.inOut]])}) scale(${track(f, [[T_FINAL - 8, 1], [T_FINAL + 10, 0.78, E.inOut]])}) translate(${-CX} ${-CY})`}>
					<g transform={`translate(${CX} ${CY}) scale(${aparRotor})`}>
						{/* statorul (fix): inel cu bobine */}
						<circle r={300} fill="#0f1420" stroke={C.gri} strokeWidth={4} />
						<circle r={262} fill={C.fundal} stroke={C.gri} strokeWidth={3} />
						{new Array(18).fill(0).map((_, k) => (
							<g key={k} transform={`rotate(${k * 20 + 10})`}>
								<rect x={-14} y={-296} width={28} height={30} rx={6} fill={C.amber} fillOpacity={0.28} stroke={C.amber} strokeOpacity={0.6} strokeWidth={2} />
							</g>
						))}
						{/* rotorul: 2p magneți, alternativ N / S */}
						<g transform={`rotate(${th})`}>
							<circle r={R_ROTOR} fill="#121a28" stroke="#3a4760" strokeWidth={3} />
							{new Array(2 * P.p).fill(0).map((_, k) => {
								const a0 = (k * 360) / (2 * P.p) - 180 / (2 * P.p);
								const a1 = a0 + 360 / (2 * P.p);
								const N = k % 2 === 0;
								const mid = (((a0 + a1) / 2 - 90) * Math.PI) / 180;
								return (
									<g key={k}>
										<path d={sector(150, 236, a0 + 1.2, a1 - 1.2)} fill={N ? '#173342' : '#1c2030'} stroke={N ? C.cyan : C.gri} strokeOpacity={N ? 0.55 : 0.8} strokeWidth={2} />
										<text x={Math.cos(mid) * 193} y={Math.sin(mid) * 193 + 8} textAnchor="middle" fill={N ? C.cyan : C.textSlab} fillOpacity={0.75} fontSize={22} fontFamily="Inter" fontWeight={800}>
											{N ? 'N' : 'S'}
										</text>
									</g>
								);
							})}
							<circle r={44} fill="#1a2232" stroke={C.gri} strokeWidth={3} />
							<circle r={14} fill={C.amber} />

							{/* ψ: brațul cheii, fix pe rotor (axa d) */}
							{f >= T_PSI ? (
								<g opacity={Math.min(1, (f - T_PSI) / 6)}>
									<Sageata x1={0} y1={-30} x2={0} y2={-PSI_L * Math.min(1, pop(f, T_PSI, 30, 9))} color={C.alb} w={12} />
									<text x={-30} y={-PSI_L + 34} textAnchor="end" fill={C.alb} fontSize={40} fontFamily="KaTeX_Math">
										ψ
									</text>
								</g>
							) : null}
							{/* figura-magnet ține ψ */}
							{f >= T_PSI + 4 ? (
								<Omulet
									p={{...pose({torso: -12, head: -6}, POZE.drept), x: 52, y: -26 + track(f, [[T_PSI + 4, -200], [T_PSI + 14, 0, E.in]])}}
									lHand={{x: 8, y: -96}}
									rHand={{x: 8, y: -126}}
									scale={0.8}
									color={C.alb}
									label={{b: 'ψ', color: C.alb}}
									squash={squashAt(f, T_PSI + 14, 0.35, 7)}
									frame={f}
								/>
							) : null}
							{/* i_q: forța lui Volt, la 90° de ψ */}
							{f >= T_PUSH ? <Sageata x1={4} y1={-PSI_L + 4} x2={4 + 30 + (iq / P.iq_Tmax) * 190} y2={-PSI_L + 4} color={C.cyan} w={10} /> : null}
							{f >= T_PUSH ? (
								<text x={60 + (iq / P.iq_Tmax) * 120} y={-PSI_L - 26} textAnchor="middle" fill={C.cyan} fontSize={34} fontFamily="KaTeX_Math">
									i<tspan fontFamily="KaTeX_Main" fontSize={22} dy={8}>q</tspan>
								</text>
							) : null}
							{f > T_PUSH + 4 ? <Fantome frame={f} pasi={[2, 4]} opacity={0.35} render={(ff) => volt(ff)} /> : null}
							{volt(f)}
						</g>
					</g>

					{/* sensul cuplului: arc chihlimbariu în jurul rotorului */}
					{f >= T_PUSH ? (
						<g opacity={Math.min(1, T / 200) * fin} style={{filter: `drop-shadow(0 0 8px ${C.amber})`}}>
							<path d={`M${CX + 330 * Math.sin(-0.5)},${CY - 330 * Math.cos(-0.5)} A330,330 0 0 1 ${CX + 330 * Math.sin(0.55)},${CY - 330 * Math.cos(0.55)}`} fill="none" stroke={C.amber} strokeWidth={8} strokeLinecap="round" />
							<Sageata x1={CX + 330 * Math.sin(0.5)} y1={CY - 330 * Math.cos(0.5)} x2={CX + 330 * Math.sin(0.7)} y2={CY - 330 * Math.cos(0.7)} color={C.amber} w={8} />
							<text x={CX + 360 * Math.sin(0.75)} y={CY - 360 * Math.cos(0.75)} fill={C.amber} fontSize={40} fontFamily="KaTeX_Math">
								T
							</text>
						</g>
					) : null}

					</g>

					{figId}
					{TROPAIT.map((t) => (
						<Impact key={t} frame={f} la={t} x={CX} y={CY - PSI_L - 8} r={70} color={ALBASTRU_ID} n={8} />
					))}
					<Impact frame={f} la={T_PUSH} x={CX} y={CY - PSI_L} r={110} color={C.cyan} />
					<Impact frame={f} la={T_700} x={1520} y={600} r={150} color={C.amber} />

					{/* instrumentul de cuplu */}
					<g opacity={track(f, [[T_PSI, 0], [T_PSI + 10, 1]]) * track(f, [[T_FINAL - 6, 1], [T_FINAL + 4, 0.35]])}>
						<Cadran
							x={1520}
							y={600}
							r={140}
							value={T}
							max={800}
							pas={50}
							etichetePas={200}
							unit="N⋅m pe motor"
							color={C.amber}
							marcaje={[[P.T_max, C.amber, 'T_max']]}
						/>
					</g>
				</Lume>
			</Camera>

			{/* formula principală */}
			<Formula
				x={1040}
				y={122}
				size={64}
				tokens={TOK}
				anim={(t, i) => {
					const c = cadere(f, t.id === 'eq2' || t.id === 'Kt' || t.id === 'd4' || t.id === 'iq2' ? T_KT - 6 + (i - 9) * 3 : 4 + i * 3, 10, 200);
					if (t.id === 'iq' || t.id === 'iq2') return {...c, s: puls(f, T_700, 0.45), glow: f > T_PUSH ? 0.7 : 0};
					if (t.id === 'psi') return {...c, glow: f > T_PSI ? 0.5 : 0};
					return c;
				}}
			/>
			<Eticheta x={1040} y={186} size={26} color={C.textSlab} opacity={track(f, [[40, 0], [50, 1]])}>
				<Vi b="L" s="d" /> = <Vi b="L" s="q" /> ⇒ fără cuplu de reluctanță; <Mv>p</Mv> = {P.p} perechi de poli
			</Eticheta>

			{/* substituțiile, în panoul din dreapta */}
			{(() => {
				const a = aparitie(f, T_KT);
				if (f < T_KT) return null;
				return (
					<div style={{position: 'absolute', left: 1060, right: 60, top: 262, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, fontSize: 38, color: C.text, scale: `${a.s}`, opacity: a.o, whiteSpace: 'nowrap'}}>
						<Vi b="K" s="t" color={C.verde} /> <Mn>=</Mn>
						<Mn>
							1,5 ⋅ {P.p} ⋅ {ro(P.psi, 3)} Wb =
						</Mn>
						<Mn color={C.verde} bold>
							{ro(P.Kt_calc, 2)} N⋅m/A
						</Mn>
					</div>
				);
			})()}
			{(() => {
				const a = aparitie(f, T_700);
				if (f < T_700) return null;
				return (
					<div style={{position: 'absolute', left: 1060, right: 60, top: 330, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, fontSize: 38, color: C.text, scale: `${a.s}`, opacity: a.o, whiteSpace: 'nowrap'}}>
						<Mn color={C.amber}>{ro(P.T_max, 0)} N⋅m</Mn> <Mn>⇒</Mn> <Vi b="i" s="q" /> <Mn>=</Mn>
						<Mn>
							{ro(P.T_max, 0)} / {ro(P.Kt, 2)} =
						</Mn>
						<Mn color={C.cyan} bold>
							{ro(P.iq_Tmax, 0)} A
						</Mn>
					</div>
				);
			})()}
			{f >= T_PUSH ? (
				<Eticheta x={1520} y={815} size={44} weight={800} color={C.cyan} opacity={fin} scale={puls(f, T_700, 0.25)}>
					<Vi b="i" s="q" /> = {ro(iq, 0)} A
				</Eticheta>
			) : null}
			{f >= TROPAIT[0] && f < T_PUSH ? (
				<Eticheta x={1520} y={815} size={40} weight={800} color={ALBASTRU_ID} scale={pop(f, TROPAIT[0], 30, 8)}>
					<Vi b="i" s="d" /> ∥ <Mv>ψ</Mv> ⇒ <Mv>T</Mv> = 0 ✗
				</Eticheta>
			) : null}
			{f >= T_ID_PLEACA + 18 ? (
				<Eticheta x={190} y={740} size={30} weight={800} color={ALBASTRU_ID} opacity={fin} scale={pop(f, T_ID_PLEACA + 18)}>
					0 N⋅m
				</Eticheta>
			) : null}

			{/* firul narativ */}
			<Legenda frame={f} de={T_PSI + 10} pana={T_ID - 2} x={CX} y={940}>
				ψ = {ro(P.psi, 3)} Wb: fluxul magneților, fix pe rotor (brațul cheii)
			</Legenda>
			<Legenda frame={f} de={T_ID + 2} pana={T_VOLT} x={CX} y={940} color={ALBASTRU_ID}>
				<Vi b="i" s="d" /> împinge de-a lungul lui ψ: rotorul nu se mișcă
			</Legenda>
			<Legenda frame={f} de={T_PUSH + 4} pana={T_FINAL - 4} x={CX} y={940} color={C.cyan}>
				<Vi b="i" s="q" />, la 90° de ψ: ca o cheie pe un șurub ⇒ rotorul se învârte
			</Legenda>

			<FlashEcran frame={f} la={[T_PUSH, T_700]} />
			<Titlu frame={f} tema="cuplu" text="Cuplul mașinii sincrone (PMSM)" />
			<Concluzie frame={f} la={T_FINAL} size={36}>
				Doar <Vi b="i" s="q" />, la 90° de ψ, face cuplu: <Mv>T</Mv> = <Vi b="K" s="t" />⋅<Vi b="i" s="q" />, cu{' '}
				<b style={{color: C.verde}}>
					<Vi b="K" s="t" /> = {ro(P.Kt, 2)} N⋅m/A
				</b>
				.
				<br />
				De aceea, pentru <b style={{color: C.amber}}>{ro(P.T_max, 0)} N⋅m</b>, fiecare invertor SiC trebuie să dea{' '}
				<b style={{color: C.cyan}}>{ro(P.iq_Tmax, 0)} A</b> (vârf).
			</Concluzie>
		</AbsoluteFill>
	);
};
