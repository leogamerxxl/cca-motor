import React from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
import {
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
	oglinda,
	pop,
	pose,
	puls,
	ro,
	shake,
	squashAt,
	track,
	type OmuletProps,
	type Tok,
} from '../kit';

export const TRACTIUNE_DURATA = 390;

const T = date.tractiune;
const SOL = 900;
const FUNIE = 735;

// momente
const T_TRAGE = 122;
const T_P = 146;
const T_LASA = 222;
// la v_max: a = 0 — eticheta de regim și momentul în care inerția dă drumul coincid
const T_VMAX = T_LASA;
const T_JOS = 236;
const T_AER = 246;
const T_FINAL = 318;

const TOK: Tok[] = [
	{id: 'Ft', el: <Vi b="F" s="t" />, color: C.cyan},
	{id: 'eq', el: <Mn>=</Mn>},
	{id: 'Fra', el: <Vi b="F" s="ra" />},
	{id: 'p1', el: <Mn>+</Mn>},
	{id: 'Ff', el: <Vi b="F" s="f" />},
	{id: 'p2', el: <Mn>+</Mn>},
	{id: 'Ma', el: <span><Mv>M</Mv><Mn>⋅</Mn><Mv>a</Mv></span>},
	{id: 'p3', el: <Mn>+</Mn>},
	{id: 'G', el: <span><Mv>M</Mv><Mn>⋅</Mn><Mv>g</Mv><Mn>⋅</Mn><Mn>sin</Mn><Mn>&#8201;</Mn><Mv>α</Mv></span>},
];

/** Poza de „trage de funie”: dir = 1 privește spre dreapta (trage spre stânga). Mâinile pe funie. */
const trage = (x0: number, s: number, dir: 1 | -1, lean: number, f: number, seed: string): Partial<OmuletProps> & {p: OmuletProps['p']} => {
	const tr = (random(`${seed}${Math.floor(f / 2)}`) - 0.5) * 3;
	const r = (lean * Math.PI) / 180;
	const hipY = Math.min(SOL - 60 * s, FUNIE + 64 * s * Math.cos(r) - 6 * s);
	const umarX = x0 - dir * 64 * s * Math.sin(r);
	return {
		p: pose({x: x0 + tr, y: hipY, torso: -lean * dir, head: lean * dir * 0.5}, POZE.drept),
		lHand: {x: umarX + dir * 50 * s, y: FUNIE},
		rHand: {x: umarX + dir * 64 * s, y: FUNIE + 2},
		lFoot: {x: x0 + dir * 52 * s, y: SOL},
		rFoot: {x: x0 - dir * 30 * s, y: SOL},
		facing: dir,
		scale: s,
	};
};

const scalaForta = (F: number) => 1.2 + 0.3 * Math.log10(Math.max(100, F) / 100);

export const Tractiune: React.FC = () => {
	const f = useCurrentFrame();
	const cam = shake(f, [
		[T_TRAGE, 10],
		[T_JOS, 14],
	]);

	const laVmax = f >= T_VMAX;
	const Fra = track(f, [[T_AER, T.Fra_100], [T_AER + 18, T.Fra_vmax, E.out]]);
	const Ma = track(f, [[T_LASA, T.Ma_100], [T_LASA + 6, 0, E.out]]);
	const Ft = Fra + T.Ff + Ma + T.Gt;
	const vms = laVmax ? date.vehicul.vmax : track(f, [[0, 0], [T_TRAGE, 0], [T_TRAGE + 1, date.aer.v100_kmh / 3.6]]);
	// P = F_t·v/η, calculat din aceleași valori afișate în fracție (instantaneu coerent).
	// Cât timp M·a dă drumul (6 cadre), fracția clipește și acul nu sare peste P_max.
	const P = f < T_VMAX
		? track(f, [
				[T_P, 0],
				[T_P + 14, T.P_max / 1000, E.out], // fără depășire: cifra nu trece niciodată de P_max
			])
		: Math.min(T.P_max / 1000, (Ft * vms) / T.eta_rd / 1000);
	const tranzitie = f >= T_VMAX && f < T_VMAX + 8;

	// smucitura când inerția dă drumul
	const smuc = track(f, [
		[T_LASA, 0],
		[T_LASA + 6, 60, E.out],
		[T_LASA + 34, 12, E.inOut],
	]);
	const tragere = track(f, [
		[T_TRAGE - 10, 0],
		[T_TRAGE - 4, -8, E.out],
		[T_TRAGE, 10, E.out],
		[T_TRAGE + 20, 0],
	]);

	// intrări: fiecare termen aleargă la funie
	const intra = (start: number, x0: number) => track(f, [[start, -200], [start + 26, x0, E.out]]);
	const xs = {G: 150, Ma: 460, Ff: 760, Fra: 980};
	const sMa = scalaForta(T.Ma_100);
	const sFra = track(f, [[T_AER, scalaForta(T.Fra_100)], [T_AER + 18, scalaForta(T.Fra_vmax), E.back]]);
	const sFf = scalaForta(T.Ff);

	const opus = (key: 'Ff' | 'Fra' | 'Ma', start: number, s: number, color: string, label: {b: string; s?: string}) => {
		const xNat = intra(start, xs[key]);
		const ajuns = f >= start + 26;
		const x0 = xNat + (ajuns ? smuc * (key === 'Ma' ? 0 : 0.5) + tragere * 0.6 : 0);
		if (!ajuns) {
			const p = mers((f - start) / 7, 1, POZE.drept, true);
			return <Omulet p={{...p, x: x0, y: SOL - 84 * s + p.y}} scale={s} color={color} label={{...label, color}} frame={f} />;
		}
		return <Omulet {...trage(x0, s, 1, 32 + (key === 'Fra' && laVmax ? 10 : 0), f, key)} color={color} label={{...label, color}} frame={f} squash={squashAt(f, start + 26, 0.15, 7)} />;
	};

	// Inerția (M·a) dă drumul și cade în fund (a = 0 la viteză maximă)
	const inertie = () => {
		if (f < T_LASA) return opus('Ma', 40, sMa, C.amber, {b: 'M·a'});
		const x0 = xs.Ma;
		const t = Math.min(1, (f - T_LASA) / (T_JOS - T_LASA));
		const hipX = x0 - 40 * sMa * E.out(t);
		const hipY = track(f, [[T_LASA, FUNIE + 64 * sMa * Math.cos(0.56) - 6 * sMa], [T_JOS, SOL - 14 * sMa, E.in]]);
		return (
			<Omulet
				p={pose({x: hipX, y: hipY, torso: -30 * (1 - t) - 10, head: 20, lua: 150, lla: 20, rua: 110, rla: -30, lul: 86, lll: -10, rul: 96, rll: -22}, POZE.drept)}
				scale={sMa}
				color={C.amber}
				label={{b: 'M·a', color: C.amber}}
				frame={f}
				squash={squashAt(f, T_JOS, 0.3, 8)}
			/>
		);
	};

	// Panta (α = 0): doarme, nu trage
	const panta = () => {
		const x0 = track(f, [[70, -200], [104, xs.G, E.out]]);
		if (f < 104) {
			const p = mers((f - 70) / 14, 0.6, POZE.drept);
			return <Omulet p={{...p, x: x0, y: SOL - 84 * 1.25 + p.y}} scale={1.25} color={C.gri} label={{b: 'Mg sin α', color: C.gri}} frame={f} />;
		}
		const resp = Math.sin(f * 0.12) * 2;
		return (
			<Omulet
				p={pose({x: x0, y: SOL - 16, torso: -20 + resp, head: 34, lua: 40, lla: 30, rua: 60, rla: 10, lul: 84, lll: -4, rul: 88, rll: -20}, POZE.drept)}
				scale={1.25}
				color={C.gri}
				label={{b: 'Mg sin α', color: C.gri}}
				frame={f}
				squash={squashAt(f, 104, 0.3, 8)}
			/>
		);
	};

	const xVolt = 1400 + smuc * 0.9 + tragere;
	const voltLean = 34 + (f > T_TRAGE ? 6 : 0) + (f > T_LASA && f < T_LASA + 20 ? 14 : 0);
	const voltIntra = track(f, [[10, 2150], [40, xVolt, E.out]]);
	const volt =
		f < 40 ? (
			<Omulet p={{...oglinda(mers(f / 7, 1, POZE.drept, true)), x: voltIntra, y: SOL - 84 * 1.9}} scale={1.9} spark frame={f} facing={-1} />
		) : (
			<Omulet {...trage(xVolt, 1.9, -1, voltLean, f, 'volt')} spark frame={f} label={{b: 'F', s: 't', color: C.cyan}} squash={squashAt(f, T_TRAGE, 0.18, 7)} />
		);

	// funia
	const xStanga = xs.G + 40;
	const xDreapta = xVolt - 40;
	const steag = 1180 + smuc * 0.9 + tragere;
	const vibr = (random(`fu${f}`) - 0.5) * (f > T_TRAGE ? 3 : 0);

	const valoare = (x: number, y: number, txt: string, color: string, start: number, la?: number) =>
		f >= start ? (
			<Eticheta x={x} y={y} color={color} size={38} weight={800} scale={pop(f, start, 30, 9) * (la ? puls(f, la, 0.3) : 1)}>
				{txt}
			</Eticheta>
		) : null;

	return (
		<AbsoluteFill>
			<Fundal />
			<Camera x={cam.x} y={cam.y} rot={cam.r}>
				<Lume>
					<line x1={-200} y1={SOL} x2={2200} y2={SOL} stroke={C.gri} strokeWidth={4} />
					{f > 100 ? (
						<g>
							<path d={`M${xStanga},${FUNIE + 6} Q${(xStanga + xDreapta) / 2},${FUNIE + 14 + vibr} ${xDreapta},${FUNIE}`} fill="none" stroke="#c8a26a" strokeWidth={9} strokeLinecap="round" />
							<path d={`M${steag},${FUNIE + 8} l0,52 l30,-14 z`} fill={C.magenta} />
						</g>
					) : null}
					{panta()}
					{opus('Ff', 55, sFf, '#d9b77a', {b: 'F', s: 'f'})}
					{opus('Fra', 70, sFra, '#9ad7ff', {b: 'F', s: 'ra'})}
					{inertie()}
					{volt}
					<Impact frame={f} la={T_JOS} x={xs.Ma - 70 * sMa} y={SOL - 10} r={110} color={C.amber} />
					<Impact frame={f} la={T_TRAGE} x={xDreapta} y={FUNIE} r={80} color={C.cyan} />
					{f > 110 && f < 210 ? (
						<text x={xs.G + 30} y={SOL - 150} textAnchor="middle" fill={C.textSlab} fontSize={30} fontFamily="Inter" fontWeight={800} opacity={0.5 + 0.5 * Math.sin(f * 0.15)}>
							z z z
						</text>
					) : null}
					<g opacity={track(f, [[T_P - 8, 0], [T_P, 1]])}>
						<Cadran
							x={1730}
							y={450}
							r={112}
							value={P}
							max={600}
							pas={50}
							etichetePas={100}
							unit="kW"
							color={laVmax ? C.amber : C.cyan}
							marcaje={[
								[T.P_n / 1000, C.amber, 'P_n'],
								[T.P_max / 1000, C.cyan, 'P_max'],
							]}
						/>
					</g>
				</Lume>
			</Camera>

			{/* valorile forțelor, deasupra capetelor */}
			{valoare(xs.G + 10, SOL - 250, `α = ${ro(date.constante.alpha, 0)} ⇒ ${ro(T.Gt, 0)} N`, C.textSlab, 112)}
			{valoare(xs.Ff - 20, SOL - 190 * sFf - 40, `${ro(T.Ff, 0)} N`, '#d9b77a', T_TRAGE + 6)}
			{valoare(xs.Fra - 20, SOL - 190 * sFra - 40, `${ro(Fra, 0)} N`, '#9ad7ff', T_TRAGE + 10, T_AER + 18)}
			{f < T_LASA + 4
				? valoare(xs.Ma - 30, SOL - 190 * sMa - 30, `${ro(Ma, 0)} N`, C.amber, T_TRAGE + 14)
				: valoare(xs.Ma - 30, SOL - 190 * sMa - 30, `a = 0 ⇒ ${ro(0, 0)} N`, C.amber, T_LASA + 10)}
			{valoare(xVolt + 40, SOL - 190 * 1.9 - 30, `${ro(Ft, 0)} N`, C.cyan, T_TRAGE + 2, T_AER + 18)}

			<Formula
				x={960}
				y={140}
				size={80}
				tokens={TOK}
				anim={(t, i) => {
					const c = cadere(f, 4 + i * 3, 10, 220);
					const hi: Record<string, number> = {Ma: 66, Fra: 96, Ff: 81, G: 112, Ft: 40};
					const sosire = hi[t.id];
					const glow = sosire != null && f > sosire ? 0.6 : 0;
					if (t.id === 'Ma' && f >= T_LASA) return {...c, o: 0.35, rot: track(f, [[T_LASA, 0], [T_LASA + 10, -8]]), y: track(f, [[T_LASA, 0], [T_LASA + 12, 14, E.back]]), color: C.amber};
					if (t.id === 'Fra') return {...c, s: puls(f, T_AER + 6, 0.4) * (laVmax ? track(f, [[T_AER, 1], [T_AER + 18, 1.25, E.back]]) : 1), glow, color: laVmax ? C.magenta : '#9ad7ff'};
					if (t.id === 'G') return {...c, glow, color: C.textSlab};
					if (t.id === 'Ma') return {...c, glow, color: C.amber};
					if (t.id === 'Ff') return {...c, glow, color: '#d9b77a'};
					if (t.id === 'Ft') return {...c, glow: 0.6, s: puls(f, T_TRAGE, 0.25)};
					return c;
				}}
			/>

			{/* puterea: P = F_t · v / η */}
			{(() => {
				const a = aparitie(f, T_P);
				if (f < T_P) return null;
				return (
					<div
						style={{
							position: 'absolute',
							left: 0,
							right: 0,
							top: 250,
							display: 'flex',
							justifyContent: 'center',
							alignItems: 'center',
							gap: 16,
							fontSize: 54,
							color: C.text,
							scale: `${a.s}`,
							opacity: (a.o ?? 1) * (tranzitie ? 0.15 : 1),
						}}
					>
						<Mv>P</Mv> <Mn>=</Mn>
						<Fr n={<span><Vi b="F" s="t" /><Mn>⋅</Mn><Mv>v</Mv></span>} d={<Vi b="η" s="rd" />} size={0.8} />
						<Mn>=</Mn>
						<Fr
							n={
								<span>
									<Mn>{ro(Ft, 0)} N</Mn> <Mn>⋅</Mn> <Mn>{ro(vms, 1)} m/s</Mn>
								</span>
							}
							d={<Mn>{ro(T.eta_rd, 2)}</Mn>}
							size={0.7}
						/>
						<Mn>=</Mn>
						<span style={{scale: `${puls(f, T_AER + 20, 0.3)}`, display: 'inline-block'}}>
							<Mn color={laVmax ? C.amber : C.cyan} bold>
								{ro(P, 0)} kW
							</Mn>
						</span>
					</div>
				);
			})()}

			{/* regimul curent */}
			{f >= T_TRAGE ? (
				<Eticheta x={960} y={386} color={laVmax ? C.magenta : C.cyan} size={40} weight={800} scale={laVmax ? pop(f, T_VMAX, 30, 8) : pop(f, T_TRAGE, 30, 8)}>
					{laVmax ? (
						<>
							<Vi b="v" s="max" /> = {ro(date.vehicul.vmax_kmh, 0)} km/h, <Mv>a</Mv> = 0
						</>
					) : (
						<>{ro(date.aer.v100_kmh, 0)} km/h, accelerare maximă</>
					)}
				</Eticheta>
			) : null}

			<FlashEcran frame={f} la={[T_TRAGE, T_JOS]} />
			<Titlu frame={f} tema="tracțiune" text="Bilanțul de tracțiune" />
			<Concluzie frame={f} la={T_FINAL} size={40}>
				Accelerarea (<Mv>M</Mv>⋅<Mv>a</Mv>) cere <b style={{color: C.cyan}}>P<sub>max</sub> = {ro(T.P_max / 1000, 0)} kW</b>; la <Vi b="v" s="max" /> domină aerul:{' '}
				<b style={{color: C.amber}}>P<sub>n</sub> = {ro(T.P_n / 1000, 0)} kW</b>.
				<br />3 × YASA: {ro(date.motor.P_max / 1000, 0)} kW vârf / {ro(date.motor.P_n / 1000, 0)} kW nominal fiecare ⇒ ambele acoperite.
			</Concluzie>
		</AbsoluteFill>
	);
};
