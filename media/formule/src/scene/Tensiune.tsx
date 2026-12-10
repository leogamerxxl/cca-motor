import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {
	Apa,
	C,
	Cadran,
	Camera,
	Concluzie,
	E,
	Eticheta,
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
	RiglaV,
	Stropi,
	Titlu,
	Vi,
	Zid,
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
	yV,
	type ScaraV,
	type Tok,
} from '../kit';

export const TENSIUNE_DURATA = 390;

const D = date.tensiune;
const S: ScaraV = {sol: 880, pxPeV: 0.66};
const ZID_X = 560;
const ZID_W = 60;
const APA_X0 = ZID_X + ZID_W;
const APA_X1 = 1190;

// momente
const T_ZID = 26;
const T_ZID_SUS = 50;
const T_VM = 56;
const T_START = 96;
const T_EMF = 104;
const T_BAZA = 236;
const T_DEPASIRE = 250;
const T_VMAX = 318;
const T_FINAL = 330;

/** Turația motorului (rpm): crește până la turația de bază, apoi încearcă să urce spre v_max. */
const turatie = (f: number) =>
	track(f, [
		[T_START, 0],
		[T_BAZA, D.n_baza_T0, E.inOut],
		[T_VMAX, D.n_vmax, E.inOut],
	]);
const omegaE = (n: number) => D.p * ((n * 2 * Math.PI) / 60);
const kmh = (n: number) => ((n / D.i) * 2 * Math.PI * D.r * 3.6) / 60;

const Rad: React.FC<{children: React.ReactNode}> = ({children}) => (
	<span style={{whiteSpace: 'nowrap'}}>
		<span style={{fontFamily: 'KaTeX_Size1', fontSize: '1.05em'}}>√</span>
		<span style={{borderTop: '0.06em solid currentColor', paddingTop: '0.06em', paddingLeft: '0.1em'}}>{children}</span>
	</span>
);

const TOK: Tok[] = [
	{id: 'v', el: <span>|<Vi b="v" s="dq" />|</span>, color: C.cyan},
	{id: 'eq', el: <Mn>=</Mn>},
	{
		id: 'rad',
		el: (
			<Rad>
				<Vi b="v" s="d" sup="2" /> <Mn>+</Mn> <Vi b="v" s="q" sup="2" />
			</Rad>
		),
	},
	{id: 'le', el: <Mn>≤</Mn>},
	{id: 'Vm', el: <Vi b="V" s="m" />, color: C.alb},
	{id: 'eq2', el: <Mn>=</Mn>},
	{
		id: 'fr',
		el: (
			<Fr
				n={
					<span>
						<Vi b="k" s="V" />
						<Mn>⋅</Mn>
						<Vi b="U" s="dc" />
					</span>
				}
				d={<Mn>√3</Mn>}
				size={0.7}
			/>
		),
	},
];

export const Tensiune: React.FC = () => {
	const f = useCurrentFrame();
	const cam = shake(f, [
		[T_ZID_SUS, 14],
		[T_BAZA, 12],
		[T_BAZA + 44, 8], // Volt lovit de mingea care ricoșează
		[T_DEPASIRE + 10, 6],
		[T_DEPASIRE + 30, 6],
	]);
	const n = turatie(f);
	const E_ind = omegaE(n) * D.psi; // tensiunea indusă, V
	const nivel = Math.min(E_ind, D.V_m); // apa nu poate urca peste zid: dă pe dinafară
	const hZid = track(f, [
		[T_ZID, 0],
		[T_ZID_SUS, 1, E.back],
	]);
	const peste = E_ind > D.V_m + 0.5;
	const fin = track(f, [[T_FINAL - 6, 1], [T_FINAL + 4, 0]]);

	// figura-invertor: aleargă la zid, îl ridică, apoi îl ține împotriva apei
	const figInv = (() => {
		if (f < 10) return null;
		const s = 1.05;
		const intra = track(f, [
			[10, -200],
			[T_ZID, ZID_X - 88, E.out],
		]);
		const impins = peste ? track(f, [[T_DEPASIRE, 0], [T_VMAX, -26, E.out]]) : 0;
		const x = intra + impins;
		const yZid = yV(S, D.V_m * hZid);
		let p = mers(f / 4, 1, POZE.drept, true);
		let mani: {lHand?: {x: number; y: number}; rHand?: {x: number; y: number}} = {};
		if (f >= T_ZID) {
			p = f < T_ZID_SUS ? pose({torso: -8, y: -6}, POZE.brateSus) : mers(f / 14, peste ? 0.6 : 0.15, pose({torso: 34}, POZE.drept));
			mani =
				f < T_ZID_SUS
					? {lHand: {x: ZID_X + 4, y: Math.max(yZid - 4, S.sol - 250)}, rHand: {x: ZID_X + 24, y: Math.max(yZid - 4, S.sol - 250)}}
					: {lHand: {x: ZID_X - 2, y: S.sol - 150}, rHand: {x: ZID_X - 2, y: S.sol - 122}};
		}
		return (
			<Omulet
				p={{...p, x, y: S.sol - 84 * s + p.y}}
				{...mani}
				scale={s}
				color={C.alb}
				label={{b: 'V', s: 'm', color: C.alb}}
				squash={squashAt(f, T_ZID_SUS, 0.35, 7)}
				frame={f}
				glow={peste ? 1.4 : 1}
			/>
		);
	})();

	// ——— Volt (i_q): aruncă „curent” peste zid, în motor. Sub turația de bază mingea intră în bazin;
	// peste ea, apa e deja la marginea zidului: mingea ricoșează și îl lovește înapoi. ———
	const VX = 330;
	const vs = 0.9;
	const ARUNCARI = [T_START + 30, T_START + 66, T_START + 102];
	const T_RICOSEU = T_BAZA + 22;
	const T_LOVIT = T_RICOSEU + 22;
	const mana = {x: VX + 34, y: S.sol - 150};
	const capVolt = {x: VX + 4, y: S.sol - 176};
	const volt = (() => {
		if (f < T_START) return null;
		const x = track(f, [[T_START, -120], [T_START + 16, VX, E.out]]);
		let p = f < T_START + 16 ? mers(f / 4, 1, POZE.drept, true) : POZE.drept;
		let sq = squashAt(f, T_START + 16, 0.3, 6);
		let dx = 0;
		const toate = [...ARUNCARI, T_RICOSEU];
		for (const t of toate) {
			if (f >= t - 8 && f < t) p = pose({torso: -14, head: -6, rua: 165, rla: 50, lua: -40, lla: -30, rul: 14, lul: -20}); // anticipare: brațul pe spate
			else if (f >= t && f < t + 8) p = pose({torso: 22, head: 8, rua: 70, rla: 0, lua: -60, lla: -40, rul: 26, lul: -10}); // aruncă
		}
		if (f >= T_LOVIT) {
			// lovit de propria minge: se prăbușește în fund, amețit
			const t = Math.min(1, (f - T_LOVIT) / 10);
			dx = -50 * E.out(t);
			p = pose({y: 66 * t, torso: -22 * t, head: -16 * t + Math.sin(f * 0.4) * 8 * t, lua: -40 - 60 * t, lla: -30, rua: 40 + 50 * t, rla: 30, lul: 86 * t, lll: -8 * t, rul: 74 * t, rll: -4 * t});
			sq = squashAt(f, T_LOVIT, 0.45, 6);
		}
		return (
			<Omulet p={{...p, x: x + dx, y: S.sol - 84 * vs + p.y * vs}} scale={vs} spark frame={f} squash={sq} label={{b: 'i', s: 'q', color: C.cyan}} opacity={fin} />
		);
	})();
	const minge = (() => {
		const parabola = (a: {x: number; y: number}, b: {x: number; y: number}, h: number, t: number) => ({
			x: a.x + (b.x - a.x) * t,
			y: a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * h,
		});
		for (const [k, t0] of ARUNCARI.entries()) {
			const dur = 18;
			if (f >= t0 && f < t0 + dur) {
				const tinta = {x: APA_X0 + 120 + k * 110, y: yV(S, Math.min(omegaE(turatie(t0 + dur)) * D.psi, D.V_m)) + 10};
				const q = parabola(mana, tinta, 240, (f - t0) / dur);
				return <circle cx={q.x} cy={q.y} r={13} fill={C.cyan} style={{filter: `drop-shadow(0 0 10px ${C.cyan})`}} />;
			}
		}
		if (f >= T_RICOSEU && f < T_LOVIT) {
			const varf = {x: ZID_X + 20, y: yV(S, D.V_m) - 16};
			const q = f < T_RICOSEU + 10 ? parabola(mana, varf, 150, (f - T_RICOSEU) / 10) : parabola(varf, capVolt, 70, (f - T_RICOSEU - 10) / 12);
			return <circle cx={q.x} cy={q.y} r={13} fill={f < T_RICOSEU + 10 ? C.cyan : C.magenta} style={{filter: `drop-shadow(0 0 10px ${C.magenta})`}} />;
		}
		return null;
	})();

	return (
		<AbsoluteFill>
			<Fundal />
			<Camera x={cam.x} y={cam.y} rot={cam.r}>
				<Lume>
					<line x1={-100} y1={S.sol} x2={2100} y2={S.sol} stroke={C.gri} strokeWidth={4} />
					<RiglaV s={S} x={170} max={800} opacity={track(f, [[T_ZID, 0], [T_ZID + 10, 1]]) * fin} />
					{/* peretele din dreapta al bazinului */}
					<rect x={APA_X1} y={yV(S, 780)} width={14} height={S.sol - yV(S, 780)} rx={4} fill="#1a2232" stroke={C.gri} strokeWidth={3} />

					{/* fantoma: unde ar ajunge ω_e·ψ fără zid (peste V_m) */}
					{peste ? (
						<g opacity={0.9}>
							<line x1={APA_X0} x2={APA_X1} y1={yV(S, E_ind)} y2={yV(S, E_ind)} stroke={C.magenta} strokeWidth={4} strokeDasharray="16 12" />
							<text x={APA_X1 - 10} y={yV(S, E_ind) - 14} textAnchor="end" fill={C.magenta} fontSize={30} fontFamily="Inter" fontWeight={800} stroke={C.fundal} strokeWidth={8} paintOrder="stroke" strokeLinejoin="round">
								ω<tspan fontSize={20} dy={6}>e</tspan>
								<tspan dy={-6}>⋅ψ = {ro(E_ind, 0)} V (ar trebui)</tspan>
							</text>
						</g>
					) : null}

					<Apa frame={f} x0={APA_X0} x1={APA_X1} sol={S.sol} y={yV(S, nivel)} amp={peste ? 11 : 6} />
					<Zid x={ZID_X} w={ZID_W} sol={S.sol} yTop={yV(S, D.V_m)} h={hZid} tremur={peste ? Math.sin(f * 1.7) * 3 : 0} />
					{peste ? <Stropi frame={f} x={ZID_X + 30} y={yV(S, D.V_m) - 6} start={T_DEPASIRE - 10} color={C.cyan} /> : null}
					{figInv}
					{volt}
					{minge}
					{ARUNCARI.map((t, k) => (
						<Impact key={t} frame={f} la={t + 18} x={APA_X0 + 120 + k * 110} y={yV(S, Math.min(omegaE(turatie(t + 18)) * D.psi, D.V_m))} r={40} n={8} color={C.cyan} />
					))}
					<Impact frame={f} la={T_RICOSEU + 10} x={ZID_X + 20} y={yV(S, D.V_m) - 16} r={60} color={C.magenta} />
					<Impact frame={f} la={T_LOVIT} x={capVolt.x} y={capVolt.y} r={70} color={C.magenta} />

					<Impact frame={f} la={T_ZID_SUS} x={ZID_X + 30} y={yV(S, D.V_m)} r={90} color={C.cyan} />
					<Impact frame={f} la={T_BAZA} x={ZID_X + 30} y={yV(S, D.V_m)} r={130} color={C.magenta} />

					{/* turometrul motorului */}
					<g opacity={track(f, [[T_START - 10, 0], [T_START, 1]]) * track(f, [[T_FINAL - 6, 1], [T_FINAL + 4, 0.35]])}>
						<Cadran
							x={1580}
							y={490}
							r={134}
							value={n}
							max={10000}
							pas={1000}
							etichetePas={2000}
							unit="rpm motor"
							color={peste ? C.magenta : C.cyan}
							rosu={D.n_baza_T0}
							marcaje={[[D.n_baza_Mmax, C.amber, '']]}
							afisaj={ro(n, 0)}
						/>
					</g>
				</Lume>
			</Camera>

			{/* eticheta zidului */}
			{f >= T_VM ? (
				<Eticheta x={ZID_X + 30} y={yV(S, D.V_m) - 46} size={34} weight={800} color={C.cyan} scale={pop(f, T_VM, 30, 8)} opacity={fin}>
					<Vi b="V" s="m" /> = {ro(D.V_m, 1)} V
				</Eticheta>
			) : null}
			{/* nivelul apei */}
			{f >= T_EMF && !peste ? (
				<Eticheta x={(APA_X0 + APA_X1) / 2 + 40} y={yV(S, nivel) - 40} size={30} weight={800} color={C.cyan}>
					<Vi b="ω" s="e" />⋅<Mv>ψ</Mv> = {ro(E_ind, 0)} V
				</Eticheta>
			) : null}
			{f >= T_START ? (
				<Eticheta x={1580} y={700} size={34} weight={800} color={C.text} opacity={fin}>
					≈ {ro(kmh(n), 0)} km/h
				</Eticheta>
			) : null}

			<Formula
				x={1000}
				y={122}
				size={60}
				tokens={TOK}
				anim={(t, i) => {
					const c = cadere(f, ['eq2', 'fr'].includes(t.id) ? T_VM - 8 + (i - 5) * 3 : 4 + i * 3, 10, 200);
					if (t.id === 'Vm') return {...c, s: puls(f, T_BAZA, 0.4), glow: f >= T_BAZA ? 0.8 : 0};
					if (t.id === 'v') return {...c, glow: f >= T_START ? 0.6 : 0};
					return c;
				}}
			/>
			{(() => {
				const a = aparitie(f, T_VM);
				if (f < T_VM) return null;
				return (
					<div style={{position: 'absolute', left: 540, right: 60, top: 214, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, fontSize: 40, color: C.text, scale: `${a.s}`, opacity: a.o, whiteSpace: 'nowrap'}}>
						<Vi b="V" s="m" /> <Mn>=</Mn>
						<Fr n={<Mn>{ro(D.kV, 2)} ⋅ {ro(D.U_dc, 0)} V</Mn>} d={<Mn>√3</Mn>} size={0.72} />
						<Mn>=</Mn>
						<Mn color={C.cyan} bold>
							{ro(D.V_m, 1)} V
						</Mn>
						<span style={{fontFamily: 'Inter', fontSize: 24, color: C.textSlab, marginLeft: 12}}>(amplitudinea maximă a tensiunii de fază)</span>
					</div>
				);
			})()}
			{(() => {
				const a = aparitie(f, T_EMF);
				if (f < T_EMF) return null;
				return (
					<div style={{position: 'absolute', left: 540, right: 60, top: 296, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, fontSize: 40, color: C.text, scale: `${a.s}`, opacity: a.o, whiteSpace: 'nowrap'}}>
						<Vi b="v" s="q" /> <Mn>≈</Mn> <Vi b="ω" s="e" />
						<Mn>⋅</Mn> <Mv>ψ</Mv> <Mn>=</Mn> <Mv>p</Mv>
						<Mn>⋅</Mn> <Mv>Ω</Mv> <Mn>⋅</Mn> <Mv>ψ</Mv> <Mn>=</Mn>
						<Mn>
							{D.p} ⋅ {ro((n * 2 * Math.PI) / 60, 0)} rad/s ⋅ {ro(D.psi, 3)} Wb =
						</Mn>
						<Mn color={peste ? C.magenta : C.cyan} bold>
							{ro(E_ind, 0)} V
						</Mn>
					</div>
				);
			})()}

			{f >= T_BAZA ? (
				<div style={{position: 'absolute', left: 1580, top: 796, translate: '-50% -50%', fontFamily: 'Inter', fontWeight: 700, fontSize: 28, color: C.text, opacity: fin, scale: `${pop(f, T_BAZA, 30, 9)}`, lineHeight: 1.35, textAlign: 'center', whiteSpace: 'nowrap'}}>
					turația de bază: <b style={{color: C.magenta}}>{ro(D.n_baza_T0, 0)} rpm</b> fără cuplu
					<br />
					<b style={{color: C.amber}}>{ro(D.n_baza_Mmax, 0)} rpm</b> la {ro(date.pmsm.T_max, 0)} N⋅m
					<br />
					<span style={{fontSize: 24, color: C.textSlab, fontWeight: 600}}>
						(la cuplu mare se adaugă <Vi b="v" s="d" /> = −<Vi b="ω" s="e" />⋅<Vi b="L" s="q" />⋅<Vi b="i" s="q" />)
					</span>
				</div>
			) : null}

			<Legenda frame={f} de={T_ZID_SUS + 4} pana={T_START + 20} x={700} y={960}>
				zidul = cea mai mare tensiune pe care o poate pune invertorul pe fază
			</Legenda>
			<Legenda frame={f} de={T_START + 24} pana={T_BAZA - 4} x={700} y={960} color={C.cyan}>
				apa = tensiunea indusă de magneți: crește cu turația
			</Legenda>
			<Legenda frame={f} de={T_BAZA + 4} pana={T_FINAL - 4} x={700} y={960} color={C.magenta}>
				peste turația de bază, invertorul nu mai poate împinge curent în motor
			</Legenda>

			<FlashEcran frame={f} la={[T_BAZA]} />
			<Titlu frame={f} tema="tensiune" text="Limita de tensiune a invertorului" />
			<Concluzie frame={f} la={T_FINAL} size={34}>
				Invertorul dă cel mult <b style={{color: C.cyan}}>{ro(D.V_m, 1)} V</b> (amplitudine) pe fază; |<Vi b="v" s="dq" />| îl atinge la{' '}
				<b>
					{ro(D.n_baza_Mmax, 0)}–{ro(D.n_baza_T0, 0)} rpm
				</b>{' '}
				({ro(kmh(D.n_baza_Mmax), 0)}–{ro(kmh(D.n_baza_T0), 0)} km/h).
				<br />
				La {ro(D.vmax_kmh, 0)} km/h ar fi <b style={{color: C.magenta}}>{ro(D.E_vmax, 0)} V</b> ⇒ fără slăbirea câmpului, viteza maximă e imposibilă.
			</Concluzie>
		</AbsoluteFill>
	);
};
