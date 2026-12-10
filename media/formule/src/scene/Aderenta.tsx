import React from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
import {
	Bara,
	C,
	Cadran,
	Camera,
	Concluzie,
	Cronometru,
	E,
	Eticheta,
	Fantome,
	FlashEcran,
	Formula,
	Fr,
	Fum,
	Fundal,
	Impact,
	LiniiViteza,
	Lume,
	Masina,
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
	oglinda,
	pop,
	pose,
	puls,
	ro,
	shake,
	squashAt,
	track,
	trackObj,
	unghiRoata,
	type Pose,
	type Tok,
} from '../kit';

export const ADERENTA_DURATA = 390;

const A = date.aderenta;
const V = date.vehicul;
const SOL = 840;
const CAR_X = 1010;
const CAR_S = 1.1;

// momente
const T_ALERGA = 58;
const T_ANTIC = 88;
const T_SALT = 98;
const T_APASA = 114;
const T_TC = 196; // controlul tracțiunii: forța se limitează la F_a
const T_LANSARE = 204;
const T_100 = 252;
const T_GRIPA = 268;
const T_ARUNCA = 298;
const T_LIPIT = 314;
const T_FINAL = 336;

const TOK: Tok[] = [
	{id: 'Fa', el: <Vi b="F" s="a" />, color: C.amber},
	{id: 'eq', el: <Mn>=</Mn>},
	{id: 'mu', el: <Vi b="μ" s="a" />, color: C.verde},
	{id: 'd1', el: <Mn>⋅</Mn>, gap: 0.04},
	{id: 'M', el: <Mv>M</Mv>},
	{id: 'd2', el: <Mn>⋅</Mn>, gap: 0.04},
	{id: 'g', el: <Mv>g</Mv>},
];

// pedala gigant: balama la (PX, SOL)
const PX = 200;
const PL = 250;
const unghiPedala = (f: number) =>
	track(f, [
		[0, 36],
		[T_APASA - 1, 36],
		[T_APASA + 3, 10, E.out],
		[T_APASA + 9, 14, E.back],
	]);
const pePedala = (f: number, u: number) => {
	const a = (unghiPedala(f) * Math.PI) / 180;
	return {x: PX + Math.cos(a) * PL * u, y: SOL - 30 - Math.sin(a) * PL * u};
};

export const Aderenta: React.FC = () => {
	const f = useCurrentFrame();
	const cam = shake(f, [
		[T_APASA, 20],
		[T_TC, 6],
		[T_LIPIT, 10],
	]);

	// —— viteza mașinii: patinare (abia se mișcă), apoi accelerare limitată de aderență ——
	const vKmh = (ff: number) =>
		track(ff, [
			[T_APASA, 0],
			[T_TC, 6],
			[T_100, 100, E.lin],
			[T_100 + 30, 100],
			[T_GRIPA + 20, 60],
			[T_FINAL, 0, E.out],
		]);
	let dist = 0;
	let rotRoti = 0;
	for (let i = 0; i <= f; i++) {
		const v = vKmh(i);
		dist += v * 0.3;
		const patinare = i > T_APASA && i < T_TC ? 34 : i >= T_TC && i < T_LANSARE ? 18 : 0;
		rotRoti += v * 0.3 + patinare * 1.15;
	}
	const v = vKmh(f);

	// timpul afișat pe cronometru (s): 0 → t_a în intervalul lansării
	const tCron = track(f, [
		[T_LANSARE - 8, 0],
		[T_100, A.ta, E.lin],
	]);
	const tCron2 = track(f, [
		[T_LIPIT + 4, A.ta],
		[T_LIPIT + 22, A.ta_doc, E.out],
	]);

	// —— Volt: aleargă, se ghemuiește, sare și calcă pedala ——
	const renderVolt = (ff: number) => {
		if (ff < T_ANTIC) {
			const x = track(ff, [
				[T_ALERGA, -120],
				[T_ANTIC, 150, E.lin],
			]);
			const p = mers((ff - T_ALERGA) / 9, 1, POZE.drept, true);
			return <Omulet p={{...p, x, y: SOL - 84 * 1.2 + p.y}} scale={1.2} spark frame={ff} />;
		}
		if (ff < T_SALT) {
			const p = trackObj(ff, [
				[T_ANTIC, pose({x: 150, y: SOL - 101, torso: 14}, POZE.drept)],
				[T_SALT, pose({x: 150, y: SOL - 70}, POZE.ghemuit), E.out],
			]);
			return <Omulet p={p} scale={1.2} spark frame={ff} squash={0.12} />;
		}
		const tinta = pePedala(ff, 0.62);
		if (ff < T_APASA) {
			const t = (ff - T_SALT) / (T_APASA - T_SALT);
			const x = 150 + (tinta.x - 150) * t;
			const y = SOL - 70 + (tinta.y - 101 - (SOL - 70)) * t - Math.sin(t * Math.PI) * 230;
			return <Omulet p={pose({x, y, torso: 8 - t * 18}, POZE.salt)} scale={1.2} spark frame={ff} squash={t > 0.7 ? -0.18 : -0.1} />;
		}
		// apasă din toate puterile: ghemuit pe pedală, tremură
		const tr = ff < T_TC ? (random(`v${ff}`) - 0.5) * 5 : 0;
		const prive = ff > T_APASA + 20 && ff < T_TC + 40 ? 30 : 0;
		return (
			<Omulet
				p={pose({x: tinta.x - 8 + tr, y: tinta.y - 78, torso: 14, head: prive * 0.5, lua: -70, lla: -110, rua: 70, rla: 110}, POZE.drept)}
				lFoot={{x: tinta.x - 26, y: tinta.y + 4}}
				rFoot={{x: tinta.x + 22, y: tinta.y - 6}}
				scale={1.2}
				spark
				frame={ff}
				squash={squashAt(ff, T_APASA, 0.42, 8)}
			/>
		);
	};

	// —— Gripa (figura cu anvelope lipicioase) ——
	const gripaX = track(f, [
		[T_GRIPA, 2050],
		[T_ARUNCA, 1560, E.out],
	]);
	const gripaP: Pose =
		f < T_ARUNCA
			? oglinda({...mers((f - T_GRIPA) / 10, 1, POZE.drept, true), x: 0, y: 0})
			: trackObj(f, [
					[T_ARUNCA, oglinda(pose({torso: 10, lua: 150, rua: 120}, POZE.drept))],
					[T_ARUNCA + 6, oglinda(pose({torso: -20, lua: -60, rua: -70, lla: 0, rla: 0}, POZE.drept)), E.out],
					[T_FINAL, oglinda(pose({torso: 0, lua: -160, rua: 160}, POZE.drept))],
				]);
	const roataSpate = {x: CAR_X - 152 * CAR_S, y: SOL - 38 * CAR_S};
	const anvelopa = (() => {
		if (f < T_ARUNCA) return {x: gripaX - 70, y: SOL - 52, rot: -f * 9, s: 1};
		const t = Math.min(1, (f - T_ARUNCA) / (T_LIPIT - T_ARUNCA));
		return {
			x: 1490 + (roataSpate.x - 1490) * t,
			y: SOL - 120 + (roataSpate.y - (SOL - 120)) * t - Math.sin(t * Math.PI) * 300,
			rot: -f * 14,
			s: 1 - t * 0.15,
		};
	})();

	const lipicios = f >= T_LIPIT;
	const mu = lipicios ? track(f, [[T_LIPIT, A.mu_a], [T_LIPIT + 16, A.mu_necesar, E.out]]) : A.mu_a;
	const Fcap = mu * V.M * date.constante.g;
	const cerere = f < T_APASA ? 0 : f < T_TC ? track(f, [[T_APASA, 0], [T_APASA + 10, A.Ft_doc, E.out]]) : A.Ft_doc;
	const patina = f > T_APASA + 2 && f < T_LANSARE + 10;
	const P = track(f, [
		[T_APASA, 0],
		[T_APASA + 10, A.P_disp_mec / 1000, E.out],
		[T_TC, A.P_disp_mec / 1000],
		[T_TC + 10, A.P_max / 1000, E.out],
		[T_100 + 20, A.P_max / 1000],
		[T_GRIPA + 20, 0],
	]);

	return (
		<AbsoluteFill>
			<Fundal dx={-dist * 0.2} />
			<Camera x={cam.x} y={cam.y} rot={cam.r}>
				<Lume>
					<line x1={-200} y1={SOL} x2={2200} y2={SOL} stroke={C.gri} strokeWidth={4} />
					{new Array(16).fill(0).map((_, i) => {
						const x = ((i * 180 - dist) % 2880 + 2880) % 2880 - 300;
						return x > 520 ? <line key={i} x1={x} y1={SOL + 34} x2={x + 70 + v * 0.6} y2={SOL + 34} stroke={C.gri} strokeWidth={6} strokeLinecap="round" opacity={0.6} /> : null;
					})}
					<LiniiViteza frame={f} x={540} y={600} w={1400} h={220} viteza={v * 0.5} opacity={Math.min(0.3, v / 300)} seed="ad" lungime={60 + v * 1.2} />

					{/* pedala de accelerație gigant */}
					<g>
						<rect x={PX - 50} y={SOL - 34} width={120} height={34} rx={8} fill="#1a2232" stroke={C.gri} strokeWidth={4} />
						{(() => {
							const a = pePedala(f, 1);
							const b = pePedala(f, 0);
							return (
								<g>
									<line x1={b.x} y1={b.y} x2={a.x} y2={a.y} stroke={C.alb} strokeWidth={26} strokeLinecap="round" />
									<line x1={b.x} y1={b.y} x2={a.x} y2={a.y} stroke="#0b0d12" strokeWidth={14} strokeLinecap="round" strokeDasharray="4 14" />
									<circle cx={b.x} cy={b.y} r={14} fill={C.gri} />
								</g>
							);
						})()}
					</g>
					<Impact frame={f} la={T_APASA} x={pePedala(f, 0.62).x} y={pePedala(f, 0.62).y} r={130} color={C.cyan} n={12} />

					{/* fumul anvelopelor */}
					<Fum frame={f} x={CAR_X - 152 * CAR_S - 20} y={SOL - 20} start={T_APASA + 2} stop={T_LANSARE + 6} seed="fs" />
					<Fum frame={f} x={CAR_X + 152 * CAR_S - 20} y={SOL - 20} start={T_APASA + 4} stop={T_LANSARE + 6} seed="ff" intensitate={0.8} />

					<Masina
						x={CAR_X + (patina ? (random(`cx${f}`) - 0.5) * 4 : 0)}
						y={SOL}
						scale={CAR_S}
						wheelRot={unghiRoata(rotRoti, CAR_S)}
						blur={patina ? 3 : v / 120}
						pitch={f > T_LANSARE && f < T_100 ? 2.2 : 0}
						motoare={f > T_APASA ? 1 : 0}
						color={lipicios ? '#d6ffe9' : '#cfe9ff'}
					/>
					{lipicios ? (
						<g opacity={track(f, [[T_LIPIT, 0], [T_LIPIT + 6, 1]])} style={{filter: `drop-shadow(0 0 10px ${C.verde})`}}>
							{[-1, 1].map((k) => (
								<circle key={k} cx={CAR_X + k * 152 * CAR_S} cy={SOL - 38 * CAR_S} r={38 * CAR_S} fill="none" stroke={C.verde} strokeWidth={8} />
							))}
						</g>
					) : null}

					{/* forța de tracțiune la sol (limitată) */}
					{f > T_APASA + 4 ? (
						<Sageata
							x1={roataSpate.x}
							y1={SOL + 6}
							x2={roataSpate.x + Math.min(cerere, Fcap) / 60}
							y2={SOL + 6}
							color={C.amber}
							w={10}
						/>
					) : null}

					{f >= T_ARUNCA - 1 && f < T_LIPIT ? (
						<Fantome frame={f} pasi={[2, 4]} opacity={0.4} render={(ff) => {
							const t = Math.min(1, Math.max(0, (ff - T_ARUNCA) / (T_LIPIT - T_ARUNCA)));
							const x = 1490 + (roataSpate.x - 1490) * t;
							const y = SOL - 120 + (roataSpate.y - (SOL - 120)) * t - Math.sin(t * Math.PI) * 300;
							return <circle cx={x} cy={y} r={44} fill="none" stroke={C.verde} strokeWidth={14} />;
						}} />
					) : null}
					{f >= T_GRIPA && f < T_LIPIT ? (
						<g transform={`translate(${anvelopa.x} ${anvelopa.y}) rotate(${anvelopa.rot}) scale(${anvelopa.s})`} style={{filter: `drop-shadow(0 0 10px ${C.verde})`}}>
							<circle r={46} fill="#0f1a14" stroke={C.verde} strokeWidth={14} />
							{new Array(8).fill(0).map((_, i) => (
								<line key={i} x1={0} y1={-40} x2={0} y2={-52} stroke="#0f1a14" strokeWidth={5} transform={`rotate(${i * 45})`} />
							))}
						</g>
					) : null}
					<Impact frame={f} la={T_LIPIT} x={roataSpate.x} y={roataSpate.y} r={110} color={C.verde} />

					{f >= T_GRIPA ? (
						<Omulet
							p={{...gripaP, x: gripaX, y: SOL - 84 * 1.2 + (f < T_ARUNCA ? gripaP.y : 0)}}
							scale={1.2}
							color={C.amber}
							facing={-1}
							label={{b: 'μ', s: '', color: C.verde}}
							frame={f}
						/>
					) : null}

					{f >= T_ALERGA && f < T_APASA ? <Fantome frame={f} pasi={[1, 2]} opacity={f >= T_SALT ? 0.5 : 0.25} render={(ff) => renderVolt(ff)} /> : null}
					{f >= T_ALERGA ? renderVolt(f) : null}

					{/* bara de aderență (se retrage când apare concluzia, ca să nu se vadă prin caseta ei) */}
					<g opacity={1 - track(f, [[T_FINAL - 4, 0], [T_FINAL + 6, 1]])}>
						<text x={560} y={938} fill={C.textSlab} fontSize={30} fontFamily="Inter" fontWeight={600} textAnchor="end">
							aderență
						</text>
						<Bara x={580} y={914} w={760} value={cerere} max={32000} plafon={Fcap} color={C.amber} />
						{f > T_APASA ? (
							<text x={580 + (760 * Fcap) / 32000} y={892} fill={C.alb} fontSize={30} fontFamily="Inter" fontWeight={800} textAnchor="middle">
								<tspan fontFamily="KaTeX_Math">μ</tspan>{` = ${ro(mu, 2)}  ⇒  ${ro(Fcap, 0)} N`}
							</text>
						) : null}
						{f > T_APASA + 8 && cerere > Fcap + 50 ? (
							<text x={1350} y={940} fill={C.magenta} fontSize={28} fontFamily="Inter" fontWeight={800}>
								{`cerut ${ro(A.Ft_doc, 0)} N`}
							</text>
						) : null}
					</g>

					{/* wattmetrul: putere disponibilă (motoare) vs putere utilizabilă */}
					<g opacity={track(f, [[T_APASA - 10, 0], [T_APASA, 1], [T_GRIPA + 10, 1], [T_GRIPA + 24, 0]])}>
						<Cadran
							x={1690}
							y={500}
							r={118}
							value={P}
							max={1100}
							pas={100}
							etichetePas={200}
							unit="kW la arbori"
							color={f > T_TC ? C.amber : C.cyan}
							marcaje={[[A.P_max / 1000, C.amber, 'P_max']]}
						/>
					</g>
					<g opacity={track(f, [[T_LANSARE - 10, 0], [T_LANSARE, 1]])}>
						<Cronometru x={1000} y={452} r={74} t={lipicios ? tCron2 : tCron} tura={5} text={`${ro(lipicios ? tCron2 : tCron, 2)} s`} color={lipicios ? C.verde : C.amber} />
					</g>
				</Lume>
			</Camera>

			<Formula x={960} y={140} size={96} tokens={TOK} anim={(t, i) => {
				const c = cadere(f, 4 + i * 4, 10, 240);
				if (t.id === 'mu') return {...c, s: puls(f, T_LIPIT + 4, 0.4), glow: lipicios ? 1.2 : 0.4};
				return {...c, s: t.id === 'Fa' ? puls(f, T_TC, 0.25) : 1};
			}} />
			{/* substituția, cu sensul fiecărui factor */}
			<div style={{position: 'absolute', left: 0, right: 0, top: 232, display: 'flex', justifyContent: 'center', alignItems: 'flex-start', gap: 22, fontSize: 50, color: C.text}}>
				{[
					{k: 'eq', el: <Mn>=</Mn>, sub: '', t: 40},
					{k: 'mu', el: <Mn color={C.verde}>{ro(A.mu_a, 1)}</Mn>, sub: 'asfalt uscat', t: 44},
					{k: 'x1', el: <Mn>⋅</Mn>, sub: '', t: 48},
					{k: 'M', el: <Mn>{ro(V.M, 0)} kg</Mn>, sub: 'masa mașinii', t: 52},
					{k: 'x2', el: <Mn>⋅</Mn>, sub: '', t: 56},
					{k: 'g', el: <Mn>{ro(date.constante.g, 2)} m/s²</Mn>, sub: 'gravitația', t: 60},
					{k: 'eq2', el: <Mn>=</Mn>, sub: '', t: 66},
					{k: 'Fa', el: <Mn color={C.amber} bold>{ro(A.Fa, 0)} N</Mn>, sub: 'forța maximă la sol', t: 70},
				].map((o) => {
					const a = aparitie(f, o.t);
					return (
						<div key={o.k} style={{display: 'flex', flexDirection: 'column', alignItems: 'center', scale: `${a.s}`, opacity: a.o}}>
							<span>{o.el}</span>
							<span style={{fontFamily: 'Inter', fontSize: 24, fontWeight: 600, color: C.textSlab, marginTop: 2}}>{o.sub}</span>
						</div>
					);
				})}
			</div>

			{/* accelerația și timpul 0–100 */}
			{(() => {
				const a = aparitie(f, T_TC + 4);
				const b = aparitie(f, T_100 + 2);
				return (
					<div style={{position: 'absolute', left: 90, top: 340, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 50, color: C.text}}>
						<div style={{scale: `${a.s}`, opacity: a.o, transformOrigin: 'left center', display: 'flex', alignItems: 'center', gap: 14}}>
							<Mv>a</Mv> <Mn>=</Mn>
							<Fr n={<span><Vi b="F" s="a" /> <Mn>−</Mn> <Vi b="F" s="f" /> <Mn>−</Mn> <Vi b="F" s="ra" /></span>} d={<Mv>M</Mv>} size={0.78} />
							<Mn>=</Mn> <Mn color={C.amber} bold>{ro(A.a, 2)} m/s²</Mn>
						</div>
						<div style={{scale: `${b.s}`, opacity: b.o, transformOrigin: 'left center', display: 'flex', alignItems: 'center', gap: 14}}>
							<Vi b="t" s="0–100" /> <Mn>=</Mn> <Fr n={<Mv>v</Mv>} d={<Mv>a</Mv>} size={0.78} /> <Mn>=</Mn>
							<Mn color={C.amber} bold>{ro(A.ta, 2)} s</Mn>
							<span style={{fontFamily: 'Inter', fontWeight: 800, fontSize: 40, color: C.magenta, marginLeft: 18, position: 'relative'}}>
								nu{' '}
								<span style={{position: 'relative'}}>
									{ro(A.ta_doc, 1)} s
									<span style={{position: 'absolute', left: -4, right: -4, top: '52%', height: 5, background: C.magenta, rotate: '-8deg', scale: `${track(f, [[T_100 + 12, 0], [T_100 + 18, 1, E.out]])} 1`, transformOrigin: 'left center'}} />
								</span>
							</span>
						</div>
					</div>
				);
			})()}

			{f > T_APASA + 6 && f < T_TC + 6 ? (
				<Eticheta x={CAR_X - 170} y={SOL - 230} color={C.magenta} size={54} weight={800} scale={pop(f, T_APASA + 6, 30, 7)} style={{rotate: '-8deg'}}>
					patinează!
				</Eticheta>
			) : null}
			{f > T_APASA + 14 && f < T_TC ? (
				<Eticheta x={1690} y={310} color={C.cyan} size={32} scale={pop(f, T_APASA + 14)}>
					disponibil {date.motor.N} × {ro(date.motor.P_max / 1000, 0)} kW
				</Eticheta>
			) : null}
			{f > T_TC + 6 && f < T_GRIPA + 14 ? (
				<Eticheta x={1690} y={310} color={C.amber} size={32} scale={pop(f, T_TC + 6)}>
					utilizabil: {ro(A.P_max / 1000, 0)} kW
				</Eticheta>
			) : null}
			{lipicios ? (
				<Eticheta x={CAR_X} y={652} color={C.verde} size={40} weight={800} scale={pop(f, T_LIPIT + 6)} anchor="center">
					μ ≈ {ro(A.mu_necesar, 2)} (GT 63: {ro(A.mu_necesar_gt63, 2)})
				</Eticheta>
			) : null}

			<FlashEcran frame={f} la={[T_APASA]} />
			<Titlu frame={f} tema="aderență" text="Limita de aderență" />
			<Concluzie frame={f} la={T_FINAL} size={38}>
				Pentru <b style={{color: C.magenta}}>{ro(A.ta_doc, 1)} s</b> ar trebui anvelope cu <b style={{color: C.verde}}>μ ≈ {ro(A.mu_necesar, 2)}</b> (de curse).
				<br />
				Proiectăm cu <b style={{color: C.verde}}>μ = {ro(A.mu_a, 1)}</b> ⇒ 0–100 în <b style={{color: C.amber}}>{ro(A.ta, 1)} s</b> și{' '}
				<b style={{color: C.amber}}>P<sub>max</sub> = {ro(A.P_max / 1000, 0)} kW</b>, nu {ro(A.P_fara_aderenta / 1000, 0)} kW.
			</Concluzie>
		</AbsoluteFill>
	);
};
