import React from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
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
	LiniiViteza,
	Lume,
	Masina,
	Mn,
	Mv,
	Omulet,
	POZE,
	Sageata,
	Sup,
	Titlu,
	Vi,
	aparitie,
	cadere,
	date,
	picioareImpingere,
	pose,
	puls,
	ro,
	shake,
	squashAt,
	track,
	trackObj,
	unghiRoata,
	type Tok,
} from '../kit';

export const AER_DURATA = 360;

const A = date.aer;
const SOL = 840;
const CAR_X = 860;
const CAR_S = 1.25;
const VMAX = A.vmax_kmh;

// Momentele-cheie (cadre)
const T_START = 104;
const T50 = 146;
const T100 = 182;
const T200 = 220;
const TMAX = 262;
const T_ZBOR = 268;
const T_ATERIZARE = 300;

const vitezaLa = (f: number) =>
	track(f, [
		[T_START, 0],
		[T50 - 4, 50, E.out],
		[T50 + 6, 50],
		[T100, 100, E.out],
		[T100 + 8, 100],
		[T200, 200, E.out],
		[T200 + 8, 200],
		[TMAX, VMAX, E.out],
	]);

// distanța parcursă (px de ecran) și faza pașilor: integrale simple pe cadre
const integrala = (f: number) => {
	let d = 0;
	let faza = 0;
	for (let i = 0; i <= f; i++) {
		const v = vitezaLa(i);
		d += v * 0.28;
		faza += Math.min(0.085, 0.022 + v * 0.0011);
	}
	return {d, faza};
};

const raport = (v: number) => (v / 50) ** 2;

const TOK: Tok[] = [
	{id: 'F', el: <Vi b="F" s="ra" />, color: C.amber},
	{id: 'eq', el: <Mn>=</Mn>},
	{id: 'half', el: <Fr n={<Mn>1</Mn>} d={<Mn>2</Mn>} size={0.72} />},
	{id: 'd1', el: <Mn>⋅</Mn>, gap: 0.04},
	{id: 'rho', el: <Mv>ρ</Mv>},
	{id: 'd2', el: <Mn>⋅</Mn>, gap: 0.04},
	{id: 'S', el: <Mv>S</Mv>},
	{id: 'd3', el: <Mn>⋅</Mn>, gap: 0.04},
	{id: 'Cx', el: <Vi b="C" s="x" />},
	{id: 'd4', el: <Mn>⋅</Mn>, gap: 0.04},
	{id: 'v2', el: (
		<span>
			<Mv>v</Mv>
			<Sup>2</Sup>
		</span>
	), color: C.cyan},
];

const PASI: {v: number; F: number; t: number; x: string}[] = [
	{v: A.v50_kmh, F: A.Fra_50, t: T50, x: '×1'},
	{v: A.v100_kmh, F: A.Fra_100, t: T100, x: `×${ro(A.raport_100_50, 0)}`},
	{v: A.v200_kmh, F: A.Fra_200, t: T200, x: `×${ro(A.raport_200_50, 0)}`},
	{v: A.vmax_kmh, F: A.Fra_vmax, t: TMAX, x: `×${ro(A.raport_vmax_50, 0)}`},
];

export const Aer: React.FC = () => {
	const f = useCurrentFrame();
	const v = vitezaLa(f);
	const {d, faza} = integrala(f);
	const r = raport(Math.max(v, 1));
	const cam = shake(f, [
		[T100, 4],
		[T200, 9],
		[TMAX, 24],
		[T_ATERIZARE, 12],
	]);
	const zoom = track(f, [
		[0, 1],
		[TMAX, 1.03],
		[T_ZBOR + 4, 1.05, E.out],
		[359, 1.0, E.inOut],
	]);

	// —— Volt: împinge mașina, apoi e suflat înapoi ——
	const mana = {x: CAR_X - 252 * CAR_S + 6, y: SOL - 64 * CAR_S};
	const lean = f < T_START
		? track(f, [[0, 34], [T_START - 16, 34], [T_START - 6, 20, E.out], [T_START, 46, E.out]])
		: Math.min(64, 46 + 4.5 * Math.log2(Math.max(1, r)));
	const tremur = f > T200 && f < T_ZBOR ? (random(`tr${f}`) - 0.5) * 6 : 0;
	const tr = (lean * Math.PI) / 180;
	const umar = {x: mana.x - 70, y: mana.y - 40};
	const hipImp = {x: umar.x - 83 * Math.sin(tr) + tremur, y: umar.y + 83 * Math.cos(tr)};
	const picioare =
		f >= T_START
			? picioareImpingere(faza, hipImp.x, SOL, 150, 30, 20)
			: {lFoot: {x: hipImp.x - 70, y: SOL}, rFoot: {x: hipImp.x + 14, y: SOL}};

	const voltZbor = (ff: number) => {
		// traiectorie balistică de la poziția de împingere până la aterizare
		const t = Math.min(1, Math.max(0, (ff - T_ZBOR) / (T_ATERIZARE - T_ZBOR)));
		const x0 = hipImp.x;
		const x = x0 + (190 - x0) * E.out(t);
		const y = (umar.y + 60) * (1 - t) + (SOL - 38) * t - Math.sin(t * Math.PI) * 120;
		const rot = -560 * E.out(t);
		return {x, y, rot};
	};

	const renderVolt = (ff: number) => {
		if (ff < T_ZBOR) {
			return (
				<Omulet
					p={pose({x: hipImp.x, y: hipImp.y, torso: lean, head: -lean * 0.6}, POZE.drept)}
					scale={1.3}
					spark
					frame={ff}
					lHand={mana}
					rHand={{x: mana.x - 4, y: mana.y + 22}}
					lFoot={picioare.lFoot}
					rFoot={picioare.rFoot}
					squash={f < T_START ? squashAt(ff, T_START - 10, 0.2, 10) : 0}
				/>
			);
		}
		if (ff < T_ATERIZARE) {
			const z = voltZbor(ff);
			return (
				<g transform={`rotate(${z.rot} ${z.x} ${z.y})`}>
					<Omulet p={pose({x: z.x, y: z.y, torso: -10}, POZE.salt)} scale={1.3} spark frame={ff} />
				</g>
			);
		}
		// aterizare pe spate, apoi se ridică în șezut și scutură capul
		const ridicare = track(ff, [
			[T_ATERIZARE + 10, 0],
			[T_ATERIZARE + 26, 1, E.back],
		]);
		const scutura = ff > T_ATERIZARE + 30 && ff < T_ATERIZARE + 48 ? Math.sin((ff - T_ATERIZARE) * 1.6) * 16 : 0;
		const p = trackObj(ridicare, [
			[0, {x: 190, y: SOL - 14, torso: -84, head: 10, lua: -150, lla: 30, rua: -120, rla: -40, lul: 150, lll: -30, rul: 125, rll: -20}],
			[1, {x: 190, y: SOL - 12, torso: -16, head: scutura, lua: -30, lla: 0, rua: 30, rla: 40, lul: 82, lll: -6, rul: 86, rll: -28}],
		]);
		return <Omulet p={p} scale={1.3} spark frame={ff} squash={squashAt(ff, T_ATERIZARE, 0.4, 8)} />;
	};

	// —— Vântul din față: săgeți care cresc cu v² ——
	const nSageti = 16;
	const lung = 26 * r;
	const gros = 3 + 2.4 * Math.sqrt(r);
	const vitezaVant = 6 + v * 0.14;
	const nas = CAR_X + 250 * CAR_S;
	const vant = v > 1
		? new Array(nSageti).fill(0).map((_, i) => {
				const y = 600 + random(`vy${i}`) * 220;
				const pesteAcoperis = y < SOL - 140 * CAR_S;
				const span = 2400;
				const x = 1980 - ((random(`vx${i}`) * span + f * vitezaVant) % span);
				const stop = pesteAcoperis ? -400 : nas + 10;
				const x1 = Math.max(x, stop);
				const x2 = x1 + lung * (0.75 + random(`vl${i}`) * 0.5);
				if (x2 - x1 < 10 || x1 > 1960) return null;
				return <Sageata key={i} x1={x2} y1={y} x2={x1} y2={y} w={gros} color={C.alb} opacity={0.55 + 0.3 * random(`vo${i}`)} cap={gros * 3.4} />;
			})
		: null;

	return (
		<AbsoluteFill>
			<Fundal dx={-d * 0.15} />
			<Camera x={cam.x} y={cam.y} rot={cam.r} zoom={zoom} cx={900} cy={720}>
				<Lume>
					{/* drumul */}
					<line x1={-200} y1={SOL} x2={2200} y2={SOL} stroke={C.gri} strokeWidth={4} />
					{new Array(16).fill(0).map((_, i) => {
						const x = ((i * 180 - d) % 2880 + 2880) % 2880 - 300;
						return <line key={i} x1={x} y1={SOL + 34} x2={x + 70 + v * 0.9} y2={SOL + 34} stroke={C.gri} strokeWidth={6} strokeLinecap="round" opacity={0.6} />;
					})}
					<LiniiViteza frame={f} x={-100} y={560} w={2100} h={260} viteza={v * 0.5} opacity={Math.min(0.35, v / 600)} seed="aer" lungime={60 + v * 1.4} />
					{vant}
					<Masina x={CAR_X} y={SOL} scale={CAR_S} wheelRot={unghiRoata(d, CAR_S)} blur={v / 120} pitch={f > T_START && f < TMAX ? 0.6 : 0} motoare={track(f, [[TMAX, 0], [TMAX + 10, 1, E.out]])} />
					{/* fantome la zbor */}
					{f >= T_ZBOR && f < T_ATERIZARE ? <Fantome frame={f} pasi={[2, 4, 6]} opacity={0.45} render={(ff) => renderVolt(ff)} /> : null}
					{renderVolt(f)}
					<Impact frame={f} la={TMAX} x={nas} y={SOL - 90} r={150} color={C.alb} n={14} />
					<Impact frame={f} la={T_ATERIZARE} x={190} y={SOL - 10} r={90} color={C.cyan} />
					<Cadran x={1712} y={486} r={124} value={v} max={340} pas={20} etichetePas={80} unit="km/h" color={C.cyan} />
				</Lume>
			</Camera>

			{/* Formula, cu simboluri care cad pe tablă; v² se umflă */}
			<Formula
				x={960}
				y={170}
				size={92}
				tokens={TOK}
				anim={(t, i) => {
					const c = cadere(f, 6 + i * 4, 10, 260);
					if (t.id === 'v2') {
						const s = Math.min(1.8, (1 + 0.17 * Math.log2(Math.max(1, r))) * puls(f, T100) * puls(f, T200) * puls(f, TMAX, 0.3)); // crește cu v², dar exponentul rămâne în cadru
						const caldura = Math.min(1, Math.log2(Math.max(1, r)) / 5.3);
						return {...c, s, origin: '20% 95%', glow: 0.4 + caldura * 1.4, color: caldura > 0.75 ? C.magenta : C.cyan};
					}
					if (t.id === 'F') return {...c, s: puls(f, T100, 0.2) * puls(f, T200, 0.2) * puls(f, TMAX, 0.3), glow: 0.5};
					return c;
				}}
			/>
			{/* Ce înseamnă fiecare simbol */}
			<div style={{position: 'absolute', left: 0, right: 0, top: 268, display: 'flex', justifyContent: 'center', gap: 40, fontSize: 33, fontFamily: 'Inter', fontWeight: 600, color: C.textSlab}}>
				{[
					{k: 'rho', el: <><Mv color={C.text}>ρ</Mv> densitatea aerului {ro(date.constante.rho, 3)} kg/m³</>, t: 50},
					{k: 'S', el: <><Mv color={C.text}>S</Mv> aria frontală {ro(date.vehicul.S, 2)} m²</>, t: 60},
					{k: 'Cx', el: <><Vi b="C" s="x" color={C.text} /> formă {ro(date.vehicul.Cx, 2)}</>, t: 70},
					{k: 'v', el: <><Mv color={C.cyan}>v</Mv> viteza, la pătrat!</>, t: 80},
				].map((o) => {
					const a = aparitie(f, o.t);
					return (
						<span key={o.k} style={{display: 'inline-block', scale: `${a.s}`, opacity: a.o}}>
							{o.el}
						</span>
					);
				})}
			</div>

			{/* Tabel: forța la fiecare treaptă de viteză */}
			{PASI.map((p, i) => {
				const a = aparitie(f, p.t);
				const stamp = aparitie(f, p.t + 4);
				return (
					<div key={i} style={{position: 'absolute', left: 90, top: 338 + i * 58, display: 'flex', alignItems: 'center', gap: 18, opacity: a.o, scale: `${a.s}`, transformOrigin: 'left center'}}>
						<span style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 38, color: C.textSlab, width: 190, textAlign: 'right', fontVariantNumeric: 'tabular-nums'}}>
							{ro(p.v, 0)} km/h
						</span>
						<span style={{fontFamily: 'Inter', fontWeight: 800, fontSize: 44, color: C.amber, width: 170, textAlign: 'right', fontVariantNumeric: 'tabular-nums'}}>{ro(p.F, 0)} N</span>
						<span
							style={{
								fontFamily: 'Inter',
								fontWeight: 800,
								fontSize: 34,
								color: i === 3 ? C.magenta : C.cyan,
								border: `3px solid ${i === 3 ? C.magenta : C.cyan}`,
								borderRadius: 10,
								padding: '0 10px',
								scale: `${stamp.s}`,
								rotate: '-6deg',
								opacity: stamp.o,
							}}
						>
							{p.x}
						</span>
					</div>
				);
			})}

			{f > TMAX + 8 && f < T_ATERIZARE + 40 ? (
				<Eticheta x={nas - 250} y={SOL - 262} color={C.cyan} size={36} weight={800} style={{background: 'rgba(11,13,18,0.88)', padding: '4px 16px', borderRadius: 12, border: `2px solid ${C.cyan}55`}} opacity={track(f, [[TMAX + 8, 0], [TMAX + 16, 1], [T_ATERIZARE + 30, 1], [T_ATERIZARE + 40, 0]])}>
					aici împing motoarele (3 × YASA) ↓
				</Eticheta>
			) : null}

			<FlashEcran frame={f} la={[TMAX]} />
			<Titlu frame={f} tema="aer" text="Rezistența aerului" />
			<Concluzie frame={f} la={T_ATERIZARE + 12} size={40}>
				La <b style={{color: C.cyan}}>{ro(A.vmax_kmh, 0)} km/h</b> aerul cere <b style={{color: C.amber}}>{ro(A.Fra_vmax, 0)} N</b> ⇒ <Vi b="F" s="ra" />{'\u2009'}<Mn>⋅</Mn>{'\u2009'}<Mv>v</Mv> ≈{' '}
				<b style={{color: C.magenta}}>{ro((A.P_aer_vmax ?? 0) / 1000, 0)} kW</b> doar pentru aer.
				<br />
				De aceea <Vi b="v" s="max" /> dimensionează puterea nominală <b style={{color: C.amber}}>P<sub>n</sub> = {ro(date.tractiune.P_n / 1000, 0)} kW</b>.
			</Concluzie>
		</AbsoluteFill>
	);
};
