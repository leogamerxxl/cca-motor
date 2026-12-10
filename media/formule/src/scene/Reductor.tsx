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
	Fr,
	Fundal,
	Impact,
	Lume,
	Mn,
	Mv,
	Omulet,
	POZE,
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

export const REDUCTOR_DURATA = 420;

const R = date.reductor;
const CX = 600;
const CY = 640;
const MOD = 5; // modulul desenului (px)
const RS = (MOD * R.Zs) / 2;
const RP = (MOD * R.Zp) / 2;
const RR = (MOD * R.Zr) / 2;
const BRAT = 236; // raza pârghiei de ieșire (port-satelit)

// momente
const T_ZS = 34;
const T_ZR = 50;
const T_I = 84;
const T_PORNIRE = 90;
const T_N = 128;
const T_TURATIE = 176;
const T_CUPLU = 232;
const T_TOTAL = 268;
const T_FINAL = 338;

/** Contur de roată dințată (trapezoidal). interior = coroană cu dinți spre centru. */
const dinti = (Z: number, Rp: number, faza: number, interior = false) => {
	const p = (2 * Math.PI) / Z;
	const ra = interior ? Rp - MOD : Rp + MOD;
	const rr = interior ? Rp + 1.25 * MOD : Rp - 1.25 * MOD;
	const pt = (r: number, a: number) => `${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`;
	let d = '';
	for (let k = 0; k < Z; k++) {
		const a = faza + k * p;
		d += `${k ? 'L' : 'M'}${pt(rr, a - 0.5 * p)} L${pt(rr, a - 0.28 * p)} L${pt(ra, a - 0.14 * p)} L${pt(ra, a + 0.14 * p)} L${pt(rr, a + 0.28 * p)} `;
	}
	return d + 'Z';
};

const TOK: Tok[] = [
	{id: 'i', el: <Mv>i</Mv>, color: C.amber},
	{id: 'eq', el: <Mn>=</Mn>},
	{id: '1', el: <Mn>1</Mn>},
	{id: 'p', el: <Mn>+</Mn>},
	{id: 'fr', el: <Fr n={<Vi b="Z" s="inel" color={C.gri} />} d={<Vi b="Z" s="soare" color={C.cyan} />} size={0.68} />},
	{id: 'eq2', el: <Mn>=</Mn>},
	{id: '1b', el: <Mn>1</Mn>},
	{id: 'p2', el: <Mn>+</Mn>},
	{id: 'fr2', el: <Fr n={<Mn>{R.Zr}</Mn>} d={<Mn>{R.Zs}</Mn>} size={0.68} />},
	{id: 'eq3', el: <Mn>=</Mn>},
	{id: 'val', el: <Mn bold>{ro(R.i, 0)}</Mn>, color: C.amber},
];

export const Reductor: React.FC = () => {
	const f = useCurrentFrame();
	const cam = shake(f, [
		[T_I, 10],
		[T_TURATIE, 6],
		[T_TOTAL, 8],
	]);

	// unghiul soarelui (grade): pornește cu anticipare, apoi se rotește constant
	const unghiSoare = (ff: number) => {
		if (ff < T_PORNIRE) return track(ff, [[T_PORNIRE - 8, 0], [T_PORNIRE, -10, E.out]]);
		const t = ff - T_PORNIRE;
		const ramp = Math.min(t, 24);
		return -10 + ((ramp * ramp) / 48) * 3.2 + Math.max(0, t - 24) * 3.2; // 3,2°/cadru la soare, de 4 ori mai încet la port-satelit
	};
	const ts = unghiSoare(f);
	const tc = ts / R.i; // port-satelitul (inelul e fix)
	const tp = -ts / 2; // rotația proprie a sateliților (Zs = Zp)
	const rad = Math.PI / 180;
	const fazaSoare = ts * rad;
	const fazaSat = (7.5 + tp) * rad;
	const apar = pop(f, 0, 30, 12);

	const nMot = track(f, [[T_N + 10, 0], [T_TURATIE, R.n_m_vmax, E.out]] /* fără depășire: nu afișăm turații peste cea calculată */);

	const voltPeSoare = (ff: number) => {
		const a = unghiSoare(ff);
		const p = mers(ff / 2.5, 1, POZE.drept, true);
		return (
			<g transform={`rotate(${a} ${CX} ${CY})`}>
				<Omulet p={{...p, x: CX, y: CY - 40 + p.y * 0.3}} scale={0.46} spark frame={ff} squash={squashAt(ff, 26, 0.4, 6)} strokeW={11} />
			</g>
		);
	};

	const unghiBrat = 190 + tc;

	return (
		<AbsoluteFill>
			<Fundal />
			<Camera x={cam.x} y={cam.y} rot={cam.r}>
				<Lume>
					{/* la concluzie, ansamblul se strânge și urcă, ca brațul port-satelitului să nu intre sub casetă */}
					<g transform={`translate(${CX} ${CY + track(f, [[T_FINAL - 8, 0], [T_FINAL + 10, -170, E.inOut]])}) scale(${track(f, [[T_FINAL - 8, 1], [T_FINAL + 10, 0.7, E.inOut]])}) translate(${-CX} ${-CY})`}>
					<g transform={`translate(${CX} ${CY}) scale(${apar}) translate(${-CX} ${-CY})`}>
						{/* coroana (inelul) — fixă, legată de carcasă */}
						<g transform={`translate(${CX} ${CY})`}>
							<circle r={RR + 34} fill="#121826" stroke={C.gri} strokeWidth={4} />
							<path d={dinti(R.Zr, RR, 0, true)} fill={C.fundal} stroke={C.gri} strokeWidth={3} />
							{[0, 60, 120, 180, 240, 300].map((a) => (
								<circle key={a} cx={Math.cos(a * rad) * (RR + 20)} cy={Math.sin(a * rad) * (RR + 20)} r={5} fill={C.gri} />
							))}
						</g>
						{/* port-satelitul și pârghia de ieșire spre roată */}
						<g transform={`translate(${CX} ${CY}) rotate(${tc})`}>
							{[0, 120, 240].map((a) => (
								<line key={a} x1={0} y1={0} x2={Math.cos(a * rad) * (RS + RP)} y2={Math.sin(a * rad) * (RS + RP)} stroke={C.amber} strokeWidth={22} strokeLinecap="round" opacity={0.85} />
							))}
						</g>
						<g transform={`translate(${CX} ${CY}) rotate(${unghiBrat})`}>
							<line x1={0} y1={0} x2={BRAT} y2={0} stroke={C.amber} strokeWidth={18} strokeLinecap="round" />
							<rect x={BRAT - 6} y={-70} width={12} height={130} rx={6} fill={C.amber} />
							<line x1={BRAT} y1={44} x2={BRAT + 120} y2={44} stroke={C.amber} strokeWidth={10} strokeLinecap="round" />
						</g>
						{/* sateliții */}
						{[0, 120, 240].map((a) => {
							const ang = (a + tc) * rad;
							const x = CX + Math.cos(ang) * (RS + RP);
							const y = CY + Math.sin(ang) * (RS + RP);
							return (
								<g key={a} transform={`translate(${x} ${y})`}>
									<path d={dinti(R.Zp, RP, fazaSat)} fill="#1c2433" stroke="#c6d3ea" strokeWidth={3} />
									<circle r={14} fill={C.amber} />
								</g>
							);
						})}
						{/* soarele — pe arborele motorului */}
						<g transform={`translate(${CX} ${CY})`}>
							<path d={dinti(R.Zs, RS, fazaSoare)} fill="#0f2730" stroke={C.cyan} strokeWidth={3.5} style={{filter: `drop-shadow(0 0 8px ${C.cyan}88)`}} />
							<circle r={10} fill={C.cyan} />
						</g>
					</g>

					{/* figura puternică împinge pârghia port-satelitului (încet, cuplu mare) */}
					{f >= 24 ? (
						<g transform={`translate(${CX} ${CY}) rotate(${unghiBrat + 90})`}>
							{(() => {
								const intra = track(f, [[24, -220], [38, 0, E.in]]);
								const p = f > T_PORNIRE ? mers((f - T_PORNIRE) / 22, 0.7, pose({torso: 28}, POZE.drept)) : pose({torso: 6}, POZE.drept);
								const sol = -BRAT - 8 + intra;
								return (
									<Omulet
										p={{...p, x: -30, y: sol - 92 + (f > T_PORNIRE ? p.y : 0)}}
										lHand={f > T_PORNIRE ? {x: 38, y: sol - 82} : undefined}
										rHand={f > T_PORNIRE ? {x: 38, y: sol - 58} : undefined}
										scale={1.15}
										color={C.amber}
										label={{b: 'T', s: 'roată', color: C.amber}}
										frame={f}
										squash={squashAt(f, 38, 0.35, 8)}
									/>
								);
							})()}
						</g>
					) : null}

					{/* Volt aleargă pe soare (repede, cuplu mic) */}
					{f >= 16 ? (
						<>
							{f > T_PORNIRE + 10 ? <Fantome frame={f} pasi={[1, 2, 3]} opacity={0.5} render={(ff) => voltPeSoare(ff)} /> : null}
							{voltPeSoare(f)}
						</>
					) : null}

					</g>

					<Impact frame={f} la={T_I} x={1372} y={112} r={90} color={C.amber} />

					<g opacity={track(f, [[T_N, 0], [T_N + 10, 1]])}>
						<Cadran
							x={1500}
							y={500}
							r={124}
							value={nMot}
							max={12000}
							pas={1000}
							etichetePas={4000}
							unit="rpm motor"
							rosu={R.n_max}
							color={C.cyan}
							marcaje={[[R.n_max, C.rosu, 'n_max']]}
						/>
					</g>
				</Lume>
			</Camera>

			{/* etichete Z */}
			{f >= T_ZS ? (
				<Eticheta x={CX} y={CY + RR + 86} color={C.cyan} size={34} weight={800} scale={pop(f, T_ZS, 30, 8)} opacity={track(f, [[T_FINAL - 6, 1], [T_FINAL, 0]])}>
					soarele = arborele motorului · <Vi b="Z" s="soare" /> = {R.Zs}
				</Eticheta>
			) : null}
			{f >= T_ZR ? (
				<Eticheta x={CX} y={CY + RR + 132} color={C.textSlab} size={34} weight={800} scale={pop(f, T_ZR, 30, 8)} opacity={track(f, [[T_FINAL - 6, 1], [T_FINAL, 0]])}>
					inelul fix · <Vi b="Z" s="inel" /> = {R.Zr} · port-satelitul → roata
				</Eticheta>
			) : null}

			<Formula
				x={960}
				y={112}
				size={66}
				tokens={TOK}
				anim={(t, i) => {
					const start = i >= 5 ? T_ZR + 8 + (i - 5) * 4 : 4 + i * 3;
					const c = cadere(f, t.id === 'val' ? T_I - 10 : start, 10, 200);
					if (t.id === 'val') return {...c, s: puls(f, T_I, 0.5), glow: 1};
					return c;
				}}
			/>

			{/* turația motorului la v_max */}
			{(() => {
				const a = aparitie(f, T_N);
				if (f < T_N) return null;
				return (
					<div style={{position: 'absolute', left: 620, right: 40, top: 236, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, fontSize: 46, color: C.text, scale: `${a.s}`, opacity: a.o}}>
						<Vi b="n" s="m" color={C.cyan} /> <Mn>=</Mn>
						<Fr n={<span><Mv>i</Mv><Mn>⋅</Mn><Vi b="v" s="max" /></span>} d={<span><Mn>2π</Mn><Mv>r</Mv></span>} size={0.72} />
						<Mn>⋅ 60 =</Mn>
						<Fr n={<Mn>{ro(R.i, 0)} ⋅ {ro(R.vmax, 2)}</Mn>} d={<Mn>2π ⋅ {ro(R.r, 2)}</Mn>} size={0.72} />
						<Mn>⋅ 60 =</Mn>
						<Mn color={C.cyan} bold>
							{ro(R.n_m_vmax, 0)} rpm
						</Mn>
					</div>
				);
			})()}
			{f >= T_TURATIE ? (
				<Eticheta x={1500} y={690} color={C.verde} size={38} weight={800} scale={pop(f, T_TURATIE, 30, 7)}>
					≤ {ro(R.n_max, 0)} rpm ✓ (la {ro(R.vmax_kmh, 0)} km/h)
				</Eticheta>
			) : null}
			{f >= T_TURATIE + 10 ? (
				<Eticheta x={1500} y={740} color={C.amber} size={30} scale={pop(f, T_TURATIE + 10)}>
					roata: {ro(R.n_m_vmax / R.i, 0)} rpm (de {ro(R.i, 0)} ori mai încet)
				</Eticheta>
			) : null}

			{/* cuplul la roată */}
			{(() => {
				const a = aparitie(f, T_CUPLU);
				const b = aparitie(f, T_TOTAL);
				if (f < T_CUPLU) return null;
				return (
					<div style={{position: 'absolute', left: 1040, right: 30, top: 810, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, color: C.text, opacity: track(f, [[T_FINAL - 6, 1], [T_FINAL + 4, 0]])}}>
						<div style={{display: 'flex', alignItems: 'center', gap: 10, fontSize: 40, whiteSpace: 'nowrap', scale: `${a.s}`, opacity: a.o}}>
							<Vi b="T" s="roată" color={C.amber} /> <Mn>=</Mn> <Mv>i</Mv>
							<Mn>⋅</Mn> <Vi b="T" s="m" /> <Mn>⋅</Mn> <Mv>η</Mv> <Mn>=</Mn>
							<Mn>
								{ro(R.i, 0)} ⋅ {ro(R.T_m_max, 0)} ⋅ {ro(R.eta, 2)} =
							</Mn>
							<Mn color={C.amber} bold>
								{ro(R.T_roata, 0)} N⋅m
							</Mn>
						</div>
						<div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 32, color: C.textSlab, whiteSpace: 'nowrap', scale: `${b.s}`, opacity: b.o}}>
							{R.N_motoare} motoare: <b style={{color: C.amber}}>{ro(R.M_roti_disp, 0)} N⋅m</b> ≥ {ro(R.M_roti_nec, 0)} N⋅m necesar ✓
						</div>
					</div>
				);
			})()}

			<FlashEcran frame={f} la={[T_I]} />
			<Titlu frame={f} tema="reductor" text="Reductorul planetar" />
			<Concluzie frame={f} la={T_FINAL} size={38}>
				<Mv>i</Mv> = {ro(R.i, 0)}: Volt (motorul) aleargă de {ro(R.i, 0)} ori mai repede, roata primește de {ro(R.i, 0)} ori cuplul.
				<br />
				<Vi b="v" s="max" /> = {ro(R.vmax_kmh, 0)} km/h ⇒ <b style={{color: C.cyan}}>{ro(R.n_m_vmax, 0)} rpm</b> ≤ {ro(R.n_max, 0)} rpm; {R.N_motoare} × {ro(R.T_roata, 0)} ={' '}
				<b style={{color: C.amber}}>{ro(R.M_roti_disp, 0)} N⋅m</b> la roți.
			</Concluzie>
		</AbsoluteFill>
	);
};
