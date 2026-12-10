import React from 'react';
import {AbsoluteFill, random, useCurrentFrame} from 'remotion';
import {
	C,
	Caldura,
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

export const AUTONOMIE_DURATA = 420;

const A = date.autonomie;
const BX = 800; // centrul bărcii
const BORD = 690; // marginea de sus a bărcii
const APA = 740; // nivelul apei
const LADA = {x: BX + 40, w: 130, y0: 612, y1: 690}; // „lada cu mâncare” = bateria

// momente
const T_RUN1 = 40;
const T_SOS1 = 160;
const T_REW0 = 180;
const T_REW1 = 198;
const T_RUN2 = 204;
const T_SOS2 = 268;
const T_REGEN = 288;
const T_FINAL = 368;

const REZ = A.rezerva_ceruta;
const F_FRICT = A.F_fr_nec - A.F_rec_max;

const TOK: Tok[] = [
	{id: 'E', el: <Mv>E</Mv>, color: C.verde},
	{id: 'eq', el: <Mn>=</Mn>},
	{id: 'int', el: <span style={{fontFamily: 'KaTeX_Size2', fontSize: '1.1em'}}>∫</span>, gap: 0.04},
	{id: 'P', el: <Vi b="P" s="bat" />, color: C.verde},
	{id: 'dt', el: <span><Mn>d</Mn><Mv>t</Mv></span>},
];

/** ∫ cu limite (stil KaTeX). */
const Int: React.FC<{lo: string; hi: string}> = ({lo, hi}) => (
	<span style={{display: 'inline-flex', alignItems: 'center', marginRight: '0.12em'}}>
		<span style={{fontFamily: 'KaTeX_Size1', fontSize: '1.15em'}}>∫</span>
		<span style={{display: 'inline-flex', flexDirection: 'column', justifyContent: 'space-between', fontFamily: 'KaTeX_Main', fontSize: '0.55em', lineHeight: 1.1, marginLeft: '0.32em', marginRight: '0.1em', height: '2.2em'}}>
			<span>{hi}</span>
			<span>{lo}</span>
		</span>
	</span>
);

/** Verdictul la sosire: fracția de ENERGIE rămasă (cu kWh din integralele OCV), apoi SOC-ul, separat. */
const Verdict: React.FC<{f: number; la: number; culoare: string; r: {E_rest: number; E_rest_kWh: number; soc_final: number}; total: number; rez: number; aproape?: boolean}> = ({f, la, culoare, r, total, rez, aproape}) => (
	<>
		<Eticheta x={BX} y={256} size={40} weight={800} color={culoare} scale={pop(f, la, 30, 8)}>
			<Vi b="f" s="E" /> = {ro(r.E_rest_kWh, 2)} / {ro(total, 2)} kWh = {ro(r.E_rest * 100, 1)} % &lt; {ro(rez * 100, 0)} % ✗{aproape ? ' (aproape)' : ''}
		</Eticheta>
		<Eticheta x={BX} y={306} size={26} weight={600} color={C.textSlab} opacity={track(f, [[la + 6, 0], [la + 12, 1]])}>
			SOC (sarcina rămasă) = {ro(r.soc_final * 100, 1)} % — mai mult decât energia: ultima sarcină iese la OCV mic
		</Eticheta>
	</>
);

/** Energia rămasă în baterie (0..1) de-a lungul scenei; cerința de 30 % este o rezervă de energie. */
const soc = (f: number) => {
	if (f < T_REW0) return track(f, [[T_RUN1, 1], [T_SOS1, A.trei.E_rest, E.lin]]);
	if (f < T_RUN2) return track(f, [[T_REW0, A.trei.E_rest], [T_REW1, 1, E.inOut]]);
	return track(f, [[T_RUN2, 1], [T_SOS2, A.unul.E_rest, E.lin]]);
};
const dist = (f: number) => {
	if (f < T_REW0) return track(f, [[T_RUN1, 0], [T_SOS1, A.distanta_km, E.lin]]);
	if (f < T_RUN2) return track(f, [[T_REW0, A.distanta_km], [T_REW1, 0, E.inOut]]);
	return track(f, [[T_RUN2, 0], [T_SOS2, A.distanta_km, E.lin]]);
};
/** Viteza apei (px/cadru): constantă la 50 km/h, înapoi la derulare, scade la frânare. */
const vitezaApa = (f: number) => {
	if (f < T_RUN1) return track(f, [[0, 0], [T_RUN1, 9, E.in]]);
	if (f >= T_REW0 && f < T_REW1) return -40;
	if (f >= T_REGEN) return track(f, [[T_REGEN, 9], [T_FINAL - 10, 0.5, E.out]]);
	return 9;
};
// poziția apei: integrăm viteza (cadru cu cadru, determinist)
const pozApa = (f: number) => {
	let x = 0;
	for (let k = 0; k <= f; k++) x += vitezaApa(k);
	return x;
};

export const Autonomie: React.FC = () => {
	const f = useCurrentFrame();
	const cam = shake(f, [
		[T_SOS1, 14],
		[T_SOS2, 10],
		[T_REGEN + 6, 8],
	]);
	const s = soc(f);
	const d = dist(f);
	const apaX = pozApa(f);
	const run2 = f >= T_REW1;
	const regen = f >= T_REGEN;
	const fin = track(f, [[T_FINAL - 6, 1], [T_FINAL + 4, 0]]);
	const E_acum = f < T_REW0 ? (A.trei.E_kWh * d) / A.distanta_km : run2 ? (A.unul.E_kWh * d) / A.distanta_km : (A.trei.E_kWh * d) / A.distanta_km;
	const intrareBarca = track(f, [[0, -900], [24, 0, E.out]]);

	// ——— vâslașii ———
	const vaslas = (k: number, x: number, volt: boolean) => {
		const doarme = run2 && !regen && !volt && f >= T_REW1 - 4;
		const vitezaVasla = regen ? -0.07 : run2 && volt ? 0.13 : 0.075; // Volt vâslește mai tare când e singur
		const faza = f * vitezaVasla + k * 0.13;
		const alfa = doarme ? -70 : 24 * Math.sin(faza * Math.PI * 2);
		const inApa = Math.cos(faza * Math.PI * 2) > 0 ? 1 : 0;
		const P = {x: x + 36, y: BORD - 4};
		const rad = (alfa * Math.PI) / 180;
		const Lb = 120;
		const ridic = doarme ? 0 : inApa ? 0 : -22;
		const pala = {x: P.x - Math.sin(rad) * Lb, y: P.y + Math.cos(rad) * Lb + ridic};
		const maner = {x: P.x + Math.sin(rad) * 44, y: P.y - Math.cos(rad) * 44 - ridic * 0.3};
		if (doarme) {
			pala.x = P.x + 110;
			pala.y = P.y - 26;
			maner.x = P.x - 40;
			maner.y = P.y + 6;
		}
		const sc = 0.82;
		const hip = {x: x - 8, y: BORD - 18};
		const p = doarme ? pose({torso: -78, head: -20, lul: 70, lll: 10, rul: 80, rll: 0}, POZE.drept) : pose({torso: -6 + alfa * 0.5, head: -4}, POZE.drept);
		// „mănâncă”: o bucată verde zboară din ladă spre gură, periodic (pierderile de mers în gol)
		const perioada = 26;
		const t0 = Math.floor((f - k * 9) / perioada) * perioada + k * 9;
		const u = (f - t0) / 16;
		const mananca = !regen && f >= T_RUN1 && (f < T_SOS1 || (run2 && f < T_SOS2)) && u >= 0 && u <= 1;
		const capY = hip.y - (64 + 7 + 17) * sc;
		const bucata = mananca
			? {x: LADA.x + (hip.x - LADA.x) * u, y: LADA.y0 + (capY - LADA.y0) * u - Math.sin(u * Math.PI) * 80}
			: null;
		return (
			<g key={k}>
				<line x1={maner.x} y1={maner.y} x2={pala.x} y2={pala.y} stroke={C.amber} strokeWidth={6} strokeLinecap="round" />
				<ellipse cx={pala.x} cy={pala.y} rx={9} ry={22} transform={`rotate(${alfa} ${pala.x} ${pala.y})`} fill={C.amber} />
				{!doarme && inApa && vitezaApa(f) > 1 ? <circle cx={pala.x + 14} cy={APA} r={6 + random(`sp${k}${Math.floor(f / 3)}`) * 6} fill={C.cyan} opacity={0.6} /> : null}
				<Omulet
					p={{...p, ...hip}}
					lHand={doarme ? undefined : maner}
					rHand={doarme ? undefined : {x: maner.x + 4, y: maner.y + 6}}
					lFoot={doarme ? undefined : {x: hip.x + 52, y: BORD + 10}}
					rFoot={doarme ? undefined : {x: hip.x + 60, y: BORD + 8}}
					scale={sc}
					color={C.cyan}
					spark={volt}
					frame={f}
					glow={volt && run2 && !regen ? 1.6 : 1}
					squash={mananca && u > 0.9 ? 0.12 : 0}
				/>
				{bucata ? <circle cx={bucata.x} cy={bucata.y} r={9} fill={C.verde} style={{filter: `drop-shadow(0 0 6px ${C.verde})`}} /> : null}
				{doarme
					? [0, 1, 2].map((z) => {
							const t = ((f + z * 12) % 36) / 36;
							return (
								<text key={z} x={hip.x - 60 + t * 30} y={hip.y - 60 - t * 50} fill={C.textSlab} opacity={1 - t} fontSize={22 + t * 14} fontFamily="Inter" fontWeight={800}>
									z
								</text>
							);
						})
					: null}
			</g>
		);
	};

	// ——— frâna cu fricțiune (a patra figură) ———
	const frana = (() => {
		if (f < T_REGEN - 6) return null;
		const s = 1;
		const disc = {x: BX - 420, y: BORD - 10};
		const intra = track(f, [[T_REGEN - 6, -300], [T_REGEN + 6, 0, E.out]]);
		const strange = 0.5 + 0.5 * Math.sin(f * 0.6);
		return (
			<g transform={`translate(${intra} 0)`}>
				<line x1={disc.x + 40} y1={disc.y} x2={BX - 340} y2={disc.y + 10} stroke={C.gri} strokeWidth={8} />
				<circle cx={disc.x} cy={disc.y} r={44} fill="#2a1418" stroke={C.rosu} strokeWidth={6} style={{filter: `drop-shadow(0 0 ${16 + 8 * strange}px ${C.rosu})`}} />
				<circle cx={disc.x} cy={disc.y} r={14} fill={C.rosu} />
				<rect x={disc.x - 12} y={disc.y - 58} width={24} height={26} rx={4} fill={C.magenta} />
				<Caldura frame={f} x={disc.x - 40} y={disc.y - 64} w={80} n={3} color={C.rosu} />
				{[0, 1, 2, 3].map((k) => {
					const age = (f + k * 5) % 14;
					const a = random(`sc${k}${Math.floor((f + k * 5) / 14)}`) * Math.PI;
					return <circle key={k} cx={disc.x + Math.cos(a) * (40 + age * 4)} cy={disc.y + 30 + age * 3} r={3} fill="#ffd27a" opacity={1 - age / 14} />;
				})}
				<Omulet
					p={{...pose({torso: 18 + 6 * strange, head: -6}, POZE.drept), x: disc.x - 110, y: BORD + 40 - 84 * s}}
					lHand={{x: disc.x - 8, y: disc.y - 52}}
					rHand={{x: disc.x + 4, y: disc.y - 46}}
					scale={s}
					color={C.magenta}
					label={{b: 'F', s: 'fr', color: C.magenta}}
					squash={squashAt(f, T_REGEN + 6, 0.35, 7)}
					frame={f}
					headFill="#ff7a7a"
				/>
			</g>
		);
	})();

	// particule verzi la frânare: din vâsle spre ladă (energie recuperată)
	const recuperare = regen
		? new Array(10).fill(0).map((_, k) => {
				const t = ((f * 1.6 + k * 10) % 50) / 50;
				const src = [BX - 250, BX - 120, BX + 190][k % 3] + 36;
				const x = src + (LADA.x - src) * t;
				const y = APA - 10 + (LADA.y0 + 20 - APA + 10) * t - Math.sin(t * Math.PI) * 60;
				return <circle key={k} cx={x} cy={y} r={7} fill={C.verde} opacity={(1 - t) * 0.9} style={{filter: `drop-shadow(0 0 6px ${C.verde})`}} />;
			})
		: null;

	const lvl = s; // nivelul lăzii
	const barH = 420;
	const barY0 = 300;
	const culoareSoc = s < REZ ? C.magenta : C.verde;

	return (
		<AbsoluteFill>
			<Fundal dx={-apaX * 0.2} />
			<Camera x={cam.x} y={cam.y} rot={cam.r}>
				<Lume>
					{/* marea */}
					<rect x={-100} y={APA} width={2200} height={500} fill={C.cyan} fillOpacity={0.07} />
					{new Array(14).fill(0).map((_, k) => {
						const L = 60 + random(`v${k}`) * 90;
						const y = APA + 16 + random(`vy${k}`) * 300;
						const x = ((((random(`vx${k}`) * 2200 - apaX * (0.6 + (y - APA) / 600)) % 2200) + 2200) % 2200) - 100;
						return <line key={k} x1={x} y1={y} x2={x + L} y2={y} stroke={C.cyan} strokeOpacity={0.35} strokeWidth={3} strokeLinecap="round" />;
					})}
					<path
						d={`M-100,${APA} ${new Array(45)
							.fill(0)
							.map((_, i) => {
								const x = -100 + i * 50;
								return `L${x},${APA + Math.sin((x + apaX) * 0.03) * 5}`;
							})
							.join(' ')}`}
						fill="none"
						stroke={C.cyan}
						strokeWidth={4}
						style={{filter: `drop-shadow(0 0 8px ${C.cyan})`}}
					/>

					<g transform={`translate(${intrareBarca} ${Math.sin(f * 0.12) * 3}) translate(${BX} ${APA}) scale(1.3) translate(${-BX} ${-APA})`}>
						{/* barca */}
						<path
							d={`M${BX - 360},${BORD} L${BX + 380},${BORD} C${BX + 360},${BORD + 50} ${BX + 300},${BORD + 80} ${BX + 220},${BORD + 84} L${BX - 300},${BORD + 84} C${BX - 340},${BORD + 70} ${BX - 356},${BORD + 40} ${BX - 360},${BORD} Z`}
							fill={C.caroserie}
							stroke="#cfe9ff"
							strokeWidth={5}
							style={{filter: `drop-shadow(0 0 10px #cfe9ff44)`}}
						/>
						<text x={LADA.x + 30} y={BORD + 56} textAnchor="middle" fill="#cfe9ff" fillOpacity={0.6} fontSize={22} fontFamily="Inter" fontWeight={800}>
							50 km/h · ciclul P3
						</text>
						{/* lada = bateria */}
						<rect x={LADA.x - LADA.w / 2} y={LADA.y0} width={LADA.w} height={LADA.y1 - LADA.y0} rx={8} fill="#0d1a14" stroke={culoareSoc} strokeWidth={4} />
						<rect
							x={LADA.x - LADA.w / 2 + 6}
							y={LADA.y1 - 6 - (LADA.y1 - LADA.y0 - 12) * lvl}
							width={LADA.w - 12}
							height={(LADA.y1 - LADA.y0 - 12) * lvl}
							rx={4}
							fill={culoareSoc}
							opacity={0.8}
							style={{filter: `drop-shadow(0 0 8px ${culoareSoc})`}}
						/>
						<text x={LADA.x} y={LADA.y0 - 12} textAnchor="middle" fill={C.verde} fontSize={22} fontFamily="Inter" fontWeight={800}>
							bateria
						</text>
						{vaslas(0, BX - 250, false)}
						{vaslas(1, BX - 120, false)}
						{vaslas(2, BX + 190, true)}
						{recuperare}
						{frana}
					</g>

					<Impact frame={f} la={T_SOS1} x={1600} y={barY0 + barH * (1 - A.trei.E_rest)} r={120} color={C.magenta} />
					<Impact frame={f} la={T_SOS2} x={1600} y={barY0 + barH * (1 - A.unul.E_rest)} r={110} color={C.magenta} />

					{/* indicatorul SOC */}
					<g opacity={fin}>
						<rect x={1560} y={barY0 - 18} width={80} height={14} rx={4} fill={C.gri} />
						<rect x={1540} y={barY0} width={120} height={barH} rx={14} fill="#0d121c" stroke={C.gri} strokeWidth={4} />
						<rect x={1550} y={barY0 + 10 + (barH - 20) * (1 - s)} width={100} height={(barH - 20) * s} rx={8} fill={culoareSoc} opacity={0.85} style={{filter: `drop-shadow(0 0 10px ${culoareSoc})`}} />
						<line x1={1520} x2={1680} y1={barY0 + 10 + (barH - 20) * (1 - REZ)} y2={barY0 + 10 + (barH - 20) * (1 - REZ)} stroke={C.amber} strokeWidth={5} strokeDasharray="14 8" />
						<text x={1690} y={barY0 + 18 + (barH - 20) * (1 - REZ)} fill={C.amber} fontSize={26} fontFamily="Inter" fontWeight={800}>
							{ro(REZ * 100, 0)} % cerut
						</text>
					</g>
				</Lume>
			</Camera>

			<Eticheta x={1600} y={barY0 + barH + 50} size={52} weight={800} color={culoareSoc} opacity={fin} scale={puls(f, T_SOS1, 0.3) * puls(f, T_SOS2, 0.3)}>
				{ro(s * 100, 1)} %
			</Eticheta>
			<Eticheta x={1600} y={barY0 - 50} size={28} weight={700} color={C.textSlab} opacity={fin}>
				energie rămasă
			</Eticheta>
			{f >= T_RUN1 && !regen ? (
				<Eticheta x={BX} y={352} size={34} weight={800} color={C.text}>
					{ro(d, 0)} km · <Mv>E</Mv> = {ro(E_acum, 1)} kWh · {run2 ? `1 motor: ${ro(A.T_motor_1, 0)} N⋅m` : `3 motoare × ${ro(A.T_motor_3, 0)} N⋅m`}
				</Eticheta>
			) : null}
			{f >= T_RUN1 + 10 && f < T_SOS1 ? (
				<Eticheta x={BX - 185} y={410} size={28} weight={700} color={C.magenta} opacity={track(f, [[T_RUN1 + 10, 0], [T_RUN1 + 20, 1]])}>
					mers în gol: {ro(A.P_gol_motor, 0)} W / motor (fier + ventilație)
				</Eticheta>
			) : null}
			{run2 && f < T_REGEN ? (
				<Eticheta x={BX - 185} y={410} size={28} weight={700} color={C.cyan} opacity={track(f, [[T_REW1, 0], [T_REW1 + 8, 1]])}>
					motoarele spate: decuplate — nu mai mănâncă
				</Eticheta>
			) : null}

			<Formula
				x={760}
				y={124}
				size={62}
				tokens={TOK}
				anim={(t, i) => {
					const c = cadere(f, 4 + i * 3, 10, 200);
					if (t.id === 'E') return {...c, s: puls(f, T_SOS1, 0.4) * puls(f, T_SOS2, 0.4), glow: 0.6};
					return c;
				}}
			/>
			<Eticheta x={760} y={214} size={22} weight={600} color={C.textSlab} opacity={aparitie(f, 30).o}>
				energia scoasă la bornele bateriei
			</Eticheta>
			{(() => {
				const a = aparitie(f, 24);
				return (
					<div style={{position: 'absolute', left: 1030, top: 124, translate: '0 -50%', display: 'flex', alignItems: 'center', gap: 10, fontSize: 46, color: C.text, scale: `${a.s}`, opacity: a.o, whiteSpace: 'nowrap'}}>
						<Vi b="f" s="E" color={C.verde} /> <Mn>=</Mn>
						<Fr n={<span><Int lo="0" hi="SOC" /><Mn>OCV d</Mn><Mv>q</Mv></span>} d={<span><Int lo="0" hi="1" /><Mn>OCV d</Mn><Mv>q</Mv></span>} size={0.86} />
						<Mn>≥</Mn> <Mn color={C.amber}>{ro(REZ * 100, 0)} %</Mn>
					</div>
				);
			})()}
			<Eticheta x={1270} y={214} size={22} weight={600} color={C.textSlab} opacity={aparitie(f, 30).o}>
				rezerva cerută = fracția de energie rămasă
			</Eticheta>

			{/* verdictele */}
			{f >= T_SOS1 && f < T_REW0 + 6 ? (
				<Verdict f={f} la={T_SOS1} culoare={C.magenta} r={A.trei} total={A.E_tot_ocv_kWh} rez={REZ} />
			) : null}
			{f >= T_REW0 && f < T_RUN2 + 10 ? (
				<Eticheta x={BX} y={420} size={44} weight={800} color={C.alb} scale={pop(f, T_REW0, 30, 8)} style={{background: 'rgba(11,13,18,0.85)', padding: '4px 20px', borderRadius: 14}}>
					⏪ încă o dată, cu motoarele nefolosite decuplate
				</Eticheta>
			) : null}
			{f >= T_SOS2 && f < T_REGEN + 4 ? (
				<Verdict f={f} la={T_SOS2} culoare={C.amber} r={A.unul} total={A.E_tot_ocv_kWh} rez={REZ} aproape />
			) : null}

			{/* frânarea recuperativă */}
			{regen ? (
				<>
					<Eticheta x={BX} y={258} size={36} weight={800} color={C.text} scale={pop(f, T_REGEN + 4, 30, 9)} opacity={fin}>
						frânare la {ro(A.a_fr, 1)} m/s²: motoarele dau <span style={{color: C.verde}}>{ro(A.F_rec_max, 0)} N</span> din {ro(A.F_fr_nec, 0)} N
					</Eticheta>
					<div style={{position: 'absolute', left: BX - 380, width: 760, top: 900, height: 44, display: 'flex', borderRadius: 12, overflow: 'hidden', opacity: fin, scale: `${pop(f, T_REGEN + 14, 30, 10)}`}}>
						<div style={{width: `${A.cota_rec * 100}%`, background: C.verde, color: C.fundal, fontFamily: 'Inter', fontWeight: 800, fontSize: 28, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
							{ro(A.cota_rec * 100, 0)} % din forță → motoare (recuperare)
						</div>
						<div style={{flex: 1, background: C.rosu, color: C.fundal, fontFamily: 'Inter', fontWeight: 800, fontSize: 24, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
							{ro((1 - A.cota_rec) * 100, 0)} %
						</div>
					</div>
					<Eticheta x={270} y={470} size={28} weight={800} color={C.rosu} opacity={fin} scale={pop(f, T_REGEN + 8)}>
						frâne: {ro(F_FRICT, 0)} N → căldură
					</Eticheta>
				</>
			) : null}

			<Legenda frame={f} de={T_RUN1 + 4} pana={T_SOS1 - 2} x={BX} y={1010} size={28}>
				la 50 km/h fiecare motor dă doar {ro(A.T_motor_3, 0)} N⋅m, dar „mănâncă” la fel (η ≈ {ro(A.eta_motor_3 * 100, 0)} %)
			</Legenda>
			<Legenda frame={f} de={T_RUN2 + 10} pana={T_SOS2} x={BX} y={1010} size={28} color={C.cyan}>
				un singur motor, {ro(A.T_motor_1, 0)} N⋅m: lucrează mai eficient (η ≈ {ro(A.eta_motor_1 * 100, 0)} %)
			</Legenda>
			<Legenda frame={f} de={T_REGEN + 20} pana={T_FINAL - 4} x={BX} y={1010} size={28} color={C.verde}>
				la frânare, motoarele vâslesc înapoi și umplu bateria
			</Legenda>

			<FlashEcran frame={f} la={[T_SOS1, T_SOS2]} color={f < T_SOS2 ? '#ff3d9a' : '#ffffff'} />
			<Titlu frame={f} tema="autonomie" text="Autonomia și rezerva bateriei" />
			<Concluzie frame={f} la={T_FINAL} size={33}>
				Cu 3 motoare cuplate rămân doar <b style={{color: C.magenta}}>{ro(A.trei.E_rest * 100, 1)} %</b> din energie (SOC {ro(A.trei.soc_final * 100, 1)} %) după {ro(A.distanta_km, 0)} km;
				<br />
				decuplând motoarele nefolosite urcă la <b style={{color: C.amber}}>{ro(A.unul.E_rest * 100, 1)} %</b> (SOC {ro(A.unul.soc_final * 100, 1)} %) — tot sub {ro(REZ * 100, 0)} %.
				<br />
				La frânare, <b style={{color: C.verde}}>{ro(A.cota_rec * 100, 0)} %</b> din forța de frânare e recuperată electric.
			</Concluzie>
		</AbsoluteFill>
	);
};
