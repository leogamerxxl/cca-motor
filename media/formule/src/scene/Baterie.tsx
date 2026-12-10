import React from 'react';
import {AbsoluteFill, interpolate, random, useCurrentFrame} from 'remotion';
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
	Lume,
	Masina,
	Mn,
	Mv,
	Omulet,
	Sup,
	Titlu,
	Vi,
	aparitie,
	cadere,
	date,
	pop,
	POZE,
	mers,
	puls,
	ro,
	shake,
	squashAt,
	track,
	type Tok,
} from '../kit';

export const BATERIE_DURATA = 480;

const B = date.baterie;
const B4 = B.v400; // aceleași celule legate pentru ~400 V (N_s/2 serie, 2·N_p paralel)
const SOL = 900;
const BAZA_X = 420;
const LINIE_Y = 300; // nivelul de 800 V
const H = (SOL - LINIE_Y) / (B.U_admis / B.U_cel_max); // înălțimea unei celule în lume
const W = 1.25; // lățimea unei celule în lume (raport ~ 21700)
const COL_W = 14; // lățimea unui turn văzut de departe
const COL_PAS = 26;

// momente
const T_PRIMA = 18;
const T_ZOOM0 = 62;
const T_ZOOM1 = 118;
const T_PLIN = 124;
const T_BONK = 140;
const T_PARALEL = 160;
const T_PAR1 = 204;
const T_PACHET0 = 236;
const T_W = T_PACHET0 + 10; // W apare când turnurile pleacă spre podea (nu peste linia de 800 V)
const T_PACHET1 = 268;
const T_USA = 290;
const T_400 = 350; // comparația 800 V ↔ ~400 V
const T_FINAL = 420;

const sosire = (i: number) => T_PRIMA + 8 * i; // primele celule, una câte una
const nCelule = (f: number) => {
	if (f < T_PRIMA) return 0;
	if (f < sosire(6)) return Math.floor((f - T_PRIMA) / 8) + 1;
	return Math.min(B.Ns, 6 + Math.floor(interpolate(f, [sosire(6), T_PLIN], [0, B.Ns - 6], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: E.in})));
};

/** O celulă-omuleț (21700) desenată în coordonate locale 20×50, scalată la cutia W×H. */
const CelulaOm: React.FC<{x: number; y: number; w: number; h: number; color?: string; frame: number; i: number; brate?: number}> = ({x, y, w, h, color = C.verde, frame, i, brate = 1}) => {
	const sx = w / 20;
	const sy = h / 50;
	const clip = Math.sin(frame * 0.3 + i) > 0.92 ? 0.2 : 1; // clipește
	return (
		<g transform={`translate(${x} ${y}) scale(${sx} ${sy})`}>
			<line x1={7} y1={42} x2={6} y2={50} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
			<line x1={13} y1={42} x2={14} y2={50} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
			<path d={`M3,18 L${-3},${18 - 12 * brate}`} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
			<path d={`M17,18 L23,${18 - 12 * brate}`} stroke={color} strokeWidth={2.2} strokeLinecap="round" />
			<rect x={3} y={6} width={14} height={36} rx={3} fill="#0d1a14" stroke={color} strokeWidth={2} />
			<rect x={7.5} y={3} width={5} height={3.5} rx={1} fill={color} />
			<ellipse cx={8} cy={15} rx={1.1} ry={1.4 * clip} fill={C.alb} />
			<ellipse cx={12} cy={15} rx={1.1} ry={1.4 * clip} fill={C.alb} />
			<text x={10} y={33} textAnchor="middle" fill={color} fontSize={9} fontFamily="Inter" fontWeight={800}>
				+
			</text>
		</g>
	);
};

const TOK1: Tok[] = [
	{id: 'Ns', el: <Vi b="N" s="s" />, color: C.verde},
	{id: 'eq', el: <Mn>=</Mn>},
	{id: 'fl', el: <span style={{fontFamily: 'KaTeX_Size2'}}>⌊</span>, gap: 0.02},
	{id: 'fr', el: <Fr n={<Vi b="U" s="max" />} d={<Vi b="U" s="cel,max" />} size={0.7} />, gap: 0.02},
	{id: 'fr2', el: <span style={{fontFamily: 'KaTeX_Size2'}}>⌋</span>, gap: 0.02},
	{id: 'eq2', el: <Mn>=</Mn>},
	{id: 'fl3', el: <span style={{fontFamily: 'KaTeX_Size2'}}>⌊</span>, gap: 0.02},
	{id: 'num', el: <Fr n={<Mn>{ro(B.U_admis, 0)} V</Mn>} d={<Mn>{ro(B.U_cel_max, 1)} V</Mn>} size={0.7} />, gap: 0.02},
	{id: 'fl4', el: <span style={{fontFamily: 'KaTeX_Size2'}}>⌋</span>, gap: 0.02},
	{id: 'eq3', el: <Mn>=</Mn>},
	{id: 'val', el: <Mn bold>{ro(B.Ns, 0)}</Mn>, color: C.verde},
];

export const Baterie: React.FC = () => {
	const f = useCurrentFrame();
	const cam = shake(f, [
		[T_BONK, 16],
		[T_PACHET1, 8],
	]);
	const n = nCelule(f);
	const z = Math.exp(track(f, [[T_ZOOM0, Math.log(34)], [T_ZOOM1, 0, E.inOut]]));
	const detaliu = interpolate(z, [2, 5], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
	const np = Math.round(track(f, [[T_PARALEL, 1], [T_PAR1, B.Np, E.inOut]]));
	const pachet = track(f, [[T_PACHET0, 0], [T_PACHET1, 1, E.inOut]]);
	const usa = track(f, [[T_USA - 10, 0], [T_USA, 1]]);

	// ținta pachetului: bateria din podeaua mașinii
	const CAR = {x: 560, y: SOL, s: 1.5};
	const pk = {x0: CAR.x - 120 * CAR.s, x1: CAR.x + 106 * CAR.s, y0: SOL - 48 * CAR.s, y1: SOL - 32 * CAR.s};
	const turnuriW = (B.Np - 1) * COL_PAS + COL_W;
	const sxP = 1 + ((pk.x1 - pk.x0) / turnuriW - 1) * pachet;
	const syP = 1 + ((pk.y1 - pk.y0) / (SOL - LINIE_Y) - 1) * pachet;
	const txP = (pk.x0 - BAZA_X) * pachet;
	const tyP = (pk.y1 - SOL) * pachet;

	// celula 191 care încearcă să urce peste 800 V
	const c191 = (() => {
		if (f < T_PLIN || f > T_BONK + 26) return null;
		const sus = track(f, [[T_PLIN, SOL - 60], [T_BONK, LINIE_Y + 4, E.in]]);
		const t = Math.max(0, (f - T_BONK) / 26);
		const x = BAZA_X + 60 + t * 200;
		const y = f < T_BONK ? sus : LINIE_Y + 4 + (SOL - 60 - LINIE_Y) * t * t - Math.sin(t * Math.PI) * 60;
		const rot = f < T_BONK ? 0 : t * 400;
		return (
			<g transform={`rotate(${rot} ${x + 15} ${y + 37})`}>
				<CelulaOm x={x} y={y} w={30} h={75} color={C.magenta} frame={f} i={191} brate={f < T_BONK ? 1 : -0.6} />
			</g>
		);
	})();

	// figurile-curent: prin „ușa” rezistenței interne (celulele), apoi prin cupru (cabluri, bare, conectoare)
	const usaX = 1430;
	const cupruX = 1700;
	const n400 = f >= T_400;
	const m400 = track(f, [[T_400, 0], [T_400 + 14, 1, E.inOut]]);
	const usaW = 44 - 22 * m400; // pachetul de ~400 V: R de 4 ori mai mică (desen: ușă mai scurtă)
	const alergatori = usa > 0
		? new Array(n400 ? 14 : 7).fill(0).map((_, k) => {
				const viteza = n400 ? 7 : 9;
				const span = 820;
				const x = 1060 + ((f * viteza + (k * span) / (n400 ? 14 : 7) + random(`al${k}`) * 30) % span);
				const prinUsa = x > usaX;
				const prinCupru = x > cupruX;
				const inUsa = Math.max(0, 1 - Math.abs(x - usaX) / 50, 1 - Math.abs(x - cupruX) / 40);
				const col = prinCupru && n400 ? C.rosu : prinUsa ? C.magenta : C.cyan;
				const p = mers((f + k * 3) / 6, 1, POZE.drept, true);
				const s = 0.62;
				return (
					<g key={k} opacity={interpolate(x, [1060, 1110, 1820, 1880], [0, 1, 1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}>
						<Omulet
							p={{...p, x, y: SOL - 84 * s + p.y}}
							scale={s}
							color={col}
							squash={inUsa * 0.4}
							glow={prinUsa ? 1.6 : 0.6}
							frame={f}
							strokeW={10}
						/>
					</g>
				);
			})
		: null;
	const iesePanou = track(f, [[T_400 - 10, 1], [T_400, 0]]);
	const randuri = n400
		? [
				{l: <>legare</>, a: `${ro(B.Ns, 0)}s${ro(B.Np, 0)}p`, b: `${ro(B4.Ns, 0)}s${ro(B4.Np, 0)}p`},
				{l: <>tensiune nominală</>, a: `${ro(B.U_nom, 0)} V`, b: `${ro(B4.U_nom, 0)} V`},
				{
					l: (
						<>
							<Vi b="R" s="pachet" /> = <Vi b="N" s="s" />⋅<Vi b="R" s="cel" />/<Vi b="N" s="p" />
						</>
					),
					a: `${ro(B.R_pachet * 1000, 1)} mΩ`,
					b: `${ro(B4.R_pachet * 1000, 1)} mΩ`,
				},
				{
					l: (
						<>
							<Mv>I</Mv> = <Mv>P</Mv>/<Mv>U</Mv> ({ro(B.P_el_max / 1000, 0)} kW)
						</>
					),
					a: `${ro(B.I_bat, 0)} A`,
					b: `${ro(B4.I_bat, 0)} A`,
				},
				{
					l: (
						<>
							în celule: <Mv>I</Mv>²⋅<Vi b="R" s="pachet" />
						</>
					),
					a: `${ro(B.P_J / 1000, 1)} kW`,
					b: `${ro(B4.P_J / 1000, 1)} kW`,
					ca: C.magenta,
					cb: C.magenta,
				},
				{
					l: (
						<>
							în cupru: <Mv>I</Mv>²⋅<Vi b="R" s="cupru" />
						</>
					),
					a: '1×',
					b: `${ro(B4.raport_cupru, 0)}×`,
					ca: C.verde,
					cb: C.rosu,
				},
			]
		: [];

	return (
		<AbsoluteFill>
			<Fundal />
			<Camera x={cam.x} y={cam.y} rot={cam.r}>
				<Lume>
					<defs>
						<pattern id="celule" x={0} y={SOL} width={COL_W} height={H} patternUnits="userSpaceOnUse">
							<rect x={1} y={0.35} width={COL_W - 2} height={H - 0.7} rx={1} fill={C.verde} opacity={0.85} />
						</pattern>
					</defs>
					<line x1={-200} y1={SOL} x2={2200} y2={SOL} stroke={C.gri} strokeWidth={4} />

					{/* rigla de tensiune și limita de 800 V */}
					<g opacity={(1 - detaliu) * (1 - pachet)}>
						<line x1={330} y1={SOL} x2={330} y2={LINIE_Y - 20} stroke={C.textSlab} strokeWidth={3} />
						{[0, 100, 200, 300, 400, 500, 600, 700].map((u) => {
							const y = SOL - (u / B.U_cel_max) * H;
							return (
								<g key={u}>
									<line x1={318} y1={y} x2={342} y2={y} stroke={C.textSlab} strokeWidth={3} />
									<text x={306} y={y + 9} textAnchor="end" fill={C.textSlab} fontSize={26} fontFamily="Inter" fontWeight={600}>
										{u} V
									</text>
								</g>
							);
						})}
					</g>
					<g opacity={1 - track(f, [[T_PACHET0 - 8, 0], [T_PACHET0 + 4, 1]])}>
						<line x1={300} y1={LINIE_Y} x2={1820} y2={LINIE_Y} stroke={C.magenta} strokeWidth={5} strokeDasharray="22 14" style={{filter: `drop-shadow(0 0 8px ${C.magenta})`}} />
						<text x={1820} y={LINIE_Y - 16} textAnchor="end" fill={C.magenta} fontSize={32} fontFamily="Inter" fontWeight={800}>
							{ro(B.U_admis, 0)} V — limita magistralei SiC
						</text>
					</g>

					{/* turnurile (vedere de departe): N_s celule în serie × N_p turnuri în paralel */}
					<g transform={`translate(${txP} ${tyP}) translate(${BAZA_X} ${SOL}) scale(${sxP} ${syP}) translate(${-BAZA_X} ${-SOL})`} opacity={1 - detaliu}>
						{new Array(f >= T_PARALEL ? np : 1).fill(0).map((_, j) => {
							const intrare = j === 0 ? 1 : pop(f, T_PARALEL + ((T_PAR1 - T_PARALEL) * j) / B.Np, 30, 12);
							const x = BAZA_X + j * COL_PAS * Math.min(1, intrare);
							const hT = n * H;
							return (
								<g key={j}>
									<rect x={x} y={SOL - hT} width={COL_W} height={hT} fill="url(#celule)" />
									{j > 0 && pachet < 0.5
										? [0.15, 0.4, 0.65, 0.9].map((q) => (
												<line key={q} x1={x - COL_PAS + COL_W} y1={SOL - hT * q} x2={x} y2={SOL - hT * q - 3} stroke={C.cyan} strokeWidth={3} strokeLinecap="round" />
											))
										: null}
								</g>
							);
						})}
					</g>

					{/* vederea de aproape: celulele-omuleți care se urcă una pe alta */}
					<g transform={`translate(${BAZA_X} ${SOL}) scale(${z}) translate(${-BAZA_X} ${-SOL})`} opacity={detaliu}>
						<rect x={BAZA_X} y={SOL - Math.max(0, n - 10) * H - 10 * H} width={W} height={Math.max(0, n - 10) * H} fill={C.verde} opacity={0.7} />
						{new Array(Math.min(n, 10)).fill(0).map((_, i) => {
							const t0 = sosire(i);
							const cad = i < 6 ? Math.max(0, 1 - (f - t0) / 6) : 0;
							const sq = i < 6 ? squashAt(f, t0 + 6, 0.25, 6) : 0;
							const y = SOL - (i + 1) * H - cad * cad * 4 * H;
							return (
								<g key={i} transform={`translate(${BAZA_X + W / 2} ${y + H}) scale(${1 + sq * 0.6} ${1 - sq}) translate(${-BAZA_X - W / 2} ${-y - H})`}>
									<CelulaOm x={BAZA_X} y={y} w={W} h={H} frame={f} i={i} />
								</g>
							);
						})}
					</g>

					{c191}
					<Impact frame={f} la={T_BONK} x={BAZA_X + 75} y={LINIE_Y} r={110} color={C.magenta} />

					{/* mașina în jurul pachetului */}
					<g opacity={pachet}>
						<Masina x={CAR.x} y={CAR.y} scale={CAR.s} baterie={0} />
					</g>
					{pachet > 0.95 ? (
						<rect x={pk.x0} y={pk.y0} width={pk.x1 - pk.x0} height={pk.y1 - pk.y0} rx={4} fill={C.verde} opacity={0.25 + 0.2 * Math.sin(f * 0.2)} style={{filter: `drop-shadow(0 0 12px ${C.verde})`}} />
					) : null}

					{/* ușa rezistenței interne (celulele) și cuprul (cabluri, bare, conectoare, contactoare) */}
					<g opacity={usa}>
						<rect x={usaX - usaW / 2} y={600} width={usaW} height={SOL - 600 - 96} fill="#1a2232" stroke={C.gri} strokeWidth={4} />
						<text x={usaX - usaW / 2 - 12} y={640} textAnchor="end" fill={C.textSlab} fontSize={26} fontFamily="Inter" fontWeight={700}>
							celule
						</text>
						<rect x={usaX - usaW / 2} y={SOL - 96} width={usaW} height={6} fill={C.magenta} opacity={0.8} />
						<Caldura frame={f} x={usaX + 30} y={SOL - 100} w={90} n={3} color={C.magenta} />
						<rect x={cupruX - 12} y={600} width={24} height={SOL - 600 - 96} rx={6} fill="#3a2414" stroke={C.cupru} strokeWidth={4} style={{filter: n400 ? `drop-shadow(0 0 ${10 + 6 * Math.sin(f * 0.4)}px ${C.rosu})` : undefined}} />
						<text x={cupruX + 24} y={640} textAnchor="start" fill={C.cupru} fontSize={26} fontFamily="Inter" fontWeight={700}>
							cupru
						</text>
						<Caldura frame={f} x={cupruX + 20} y={SOL - 100} w={n400 ? 150 : 50} n={n400 ? 6 : 1} color={n400 ? C.rosu : C.amber} />
						{alergatori}
					</g>
				</Lume>
			</Camera>

			{/* contorul de aproape */}
			{f >= T_PRIMA && f < T_ZOOM1 ? (
				<Eticheta x={900} y={620} size={56} weight={800} color={C.verde} anchor="left" scale={puls(f, sosire(Math.min(5, Math.floor((f - T_PRIMA) / 8))), 0.12)}>
					{n} × {ro(B.U_cel_max, 1)} V = {ro(n * B.U_cel_max, 1)} V
				</Eticheta>
			) : null}
			{f >= T_ZOOM1 - 10 && f < T_PACHET0 ? (
				<Eticheta x={1300} y={560} size={52} weight={800} color={C.verde} anchor="left" opacity={track(f, [[T_ZOOM1 - 10, 0], [T_ZOOM1, 1], [T_PACHET0 - 10, 1], [T_PACHET0, 0]])}>
					{n} în serie → {ro(n * B.U_cel_max, 0)} V
				</Eticheta>
			) : null}
			{f >= T_BONK && f < T_PARALEL + 10 ? (
				<Eticheta x={BAZA_X + 300} y={LINIE_Y + 70} size={40} weight={800} color={C.magenta} anchor="left" scale={pop(f, T_BONK, 30, 7)}>
					{ro(B.Ns + 1, 0)} × {ro(B.U_cel_max, 1)} V = {ro((B.Ns + 1) * B.U_cel_max, 1)} V &gt; {ro(B.U_admis, 0)} V ✗
				</Eticheta>
			) : null}
			{f >= T_PARALEL && f < T_PACHET0 ? (
				<Eticheta x={1300} y={640} size={52} weight={800} color={C.cyan} anchor="left" opacity={track(f, [[T_PACHET0 - 10, 1], [T_PACHET0, 0]])}>
					× {np} turnuri în paralel
				</Eticheta>
			) : null}
			{f >= T_PACHET1 ? (
				<Eticheta x={CAR.x} y={SOL - 300} size={64} weight={800} color={C.verde} scale={pop(f, T_PACHET1, 30, 7)}>
					{ro(B.W_kWh, 0)} kWh
				</Eticheta>
			) : null}
			{f >= T_PACHET1 + 6 ? (
				<Eticheta x={CAR.x} y={SOL - 245} size={30} color={C.textSlab} scale={pop(f, T_PACHET1 + 6)}>
					{ro(B.N, 0)} celule {B.celula.replace('INR-21700-', '')} · {ro(B.U_nom, 0)} V nominal · {ro(B.Cap_Ah, 0)} Ah
				</Eticheta>
			) : null}

			{/* formulele */}
			<Formula
				x={960}
				y={108}
				size={62}
				tokens={TOK1}
				anim={(t, i) => {
					const start = ['eq2', 'fl3', 'num', 'fl4', 'eq3', 'val'].includes(t.id) ? T_ZOOM1 - 10 + (i - 5) * 3 : 4 + i * 3;
					const c = cadere(f, t.id === 'val' ? T_BONK + 4 : start, 10, 200);
					if (['fl', 'fr2', 'fl3', 'fl4'].includes(t.id)) return {...c, s: puls(f, T_BONK, 0.5), color: f > T_BONK ? C.magenta : undefined, glow: f > T_BONK ? 0.6 : 0};
					if (t.id === 'val') return {...c, glow: 0.8};
					return c;
				}}
			/>
			{(() => {
				const a = aparitie(f, T_PARALEL + 4);
				return (
					<div style={{position: 'absolute', left: 0, right: 0, top: 190, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14, fontSize: 46, color: C.text, opacity: (a.o ?? 1) * track(f, [[T_400 - 10, 1], [T_400, 0]]), scale: `${a.s}`}}>
						<Vi b="N" s="p" color={C.cyan} /> <Mn>=</Mn>
						<span style={{fontFamily: 'KaTeX_Size1'}}>⌈</span>
						<Fr n={<Vi b="N" s="min" />} d={<Vi b="N" s="s" />} size={0.72} />
						<span style={{fontFamily: 'KaTeX_Size1'}}>⌉</span> <Mn>=</Mn>
						<span style={{fontFamily: 'KaTeX_Size1'}}>⌈</span>
						<Fr n={<Mn>{ro(B.N_min, 0)}</Mn>} d={<Mn>{ro(B.Ns, 0)}</Mn>} size={0.72} />
						<span style={{fontFamily: 'KaTeX_Size1'}}>⌉</span> <Mn>=</Mn>
						<Mn color={C.cyan} bold>
							{ro(B.Np, 0)}
						</Mn>
						<span style={{fontFamily: 'Inter', fontSize: 26, color: C.textSlab, marginLeft: 16}}>(celule necesare energiei)</span>
					</div>
				);
			})()}
			{(() => {
				const a = aparitie(f, T_W);
				return (
					<div style={{position: 'absolute', left: 0, right: 0, top: 262, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 14, fontSize: 46, color: C.text, opacity: (a.o ?? 1) * track(f, [[T_400 - 10, 1], [T_400, 0]]), scale: `${(a.s ?? 1) * puls(f, T_PACHET1, 0.15)}`}}>
						<Mv>W</Mv> <Mn>=</Mn> <Vi b="N" s="s" /> <Mn>⋅</Mn> <Vi b="N" s="p" /> <Mn>⋅</Mn> <Vi b="W" s="cel" /> <Mn>=</Mn>
						<Mn>
							{ro(B.Ns, 0)} ⋅ {ro(B.Np, 0)} ⋅ {ro(B.W_cel_Wh, 0)} Wh
						</Mn>
						<Mn>=</Mn>
						<Mn color={C.verde} bold>
							{ro(B.W_kWh, 0)} kWh
						</Mn>
					</div>
				);
			})()}
			{usa > 0 && iesePanou > 0 ? (
				<div style={{position: 'absolute', left: 1000, top: 340, fontSize: 44, color: C.text, opacity: usa * iesePanou, display: 'flex', flexDirection: 'column', gap: 6}}>
					<div style={{display: 'flex', gap: 12, alignItems: 'center'}}>
						<Vi b="R" s="pachet" /> <Mn>=</Mn>
						<Fr n={<span><Vi b="N" s="s" /><Mn>⋅</Mn><Vi b="R" s="cel" /></span>} d={<Vi b="N" s="p" />} size={0.72} /> <Mn>=</Mn>
						<Fr n={<Mn>{ro(B.Ns, 0)}⋅{ro(B.R_cel_mOhm, 1)} mΩ</Mn>} d={<Mn>{ro(B.Np, 0)}</Mn>} size={0.72} /> <Mn>=</Mn>
						<Mn>{ro(B.R_pachet * 1000, 1)} mΩ</Mn>
					</div>
					<div style={{display: 'flex', gap: 12, alignItems: 'center'}}>
						<Vi b="P" s="J" color={C.magenta} /> <Mn>=</Mn>
						<span>
							<Mv>I</Mv>
							<Sup>2</Sup>
						</span>
						<Mn>⋅</Mn> <Vi b="R" s="pachet" /> <Mn>=</Mn>
						<Mn>
							({ro(B.I_bat, 0)} A)²⋅{ro(B.R_pachet * 1000, 1)} mΩ
						</Mn>
					</div>
					<div style={{fontFamily: 'Inter', fontWeight: 800, fontSize: 48, color: C.magenta}}>= {ro(B.P_J / 1000, 1)} kW căldură în celule</div>
					<div style={{fontFamily: 'Inter', fontWeight: 600, fontSize: 30, color: C.textSlab}}>
						{ro(B.P_el_max / 1000, 0)} kW cerut la {ro(B.U_nom, 0)} V (nominal) ⇒ <Mv>I</Mv> = {ro(B.I_bat, 0)} A
					</div>
				</div>
			) : null}
			{n400 ? (
				<div style={{position: 'absolute', left: 980, top: 178, width: 900, fontFamily: 'Inter', fontWeight: 700, fontSize: 30, color: C.text}}>
					<div style={{display: 'grid', gridTemplateColumns: '400px 250px 250px', rowGap: 6, alignItems: 'center', scale: `${pop(f, T_400, 30, 9)}`, transformOrigin: 'left top'}}>
						<div style={{fontSize: 24, color: C.textSlab, fontWeight: 600}}>aceleași {ro(B.N, 0)} celule</div>
						<div style={{textAlign: 'right', color: C.verde, fontWeight: 800}}>800 V (ales)</div>
						<div style={{textAlign: 'right', color: C.amber, fontWeight: 800}}>~400 V</div>
						{randuri.map((r, k) => {
							const o = track(f, [[T_400 + 6 + 7 * k, 0], [T_400 + 12 + 7 * k, 1]]);
							const st: React.CSSProperties = {textAlign: 'right', fontWeight: 800, fontVariantNumeric: 'tabular-nums', opacity: o};
							return (
								<React.Fragment key={k}>
									<div style={{opacity: o, fontWeight: 600, color: C.textSlab, whiteSpace: 'nowrap'}}>{r.l}</div>
									<div style={{...st, color: r.ca ?? C.text}}>{r.a}</div>
									<div style={{...st, color: r.cb ?? C.text, scale: k === randuri.length - 1 ? `${puls(f, T_400 + 6 + 7 * k + 6, 0.35)}` : undefined}}>{r.b}</div>
								</React.Fragment>
							);
						})}
					</div>
					<div style={{marginTop: 10, fontSize: 24, fontWeight: 600, color: C.textSlab, opacity: track(f, [[T_400 + 50, 0], [T_400 + 58, 1]])}}>
						<Vi b="R" s="cel" /> = {ro(B.R_cel_mOhm, 1)} mΩ (DCIR P50B) · același curent pe celulă: {ro(B.I_cel, 1)} A
					</div>
				</div>
			) : null}

			<FlashEcran frame={f} la={[T_BONK]} />
			<Titlu frame={f} tema="baterie" text="Dimensionarea bateriei" />
			<Concluzie frame={f} la={T_FINAL} size={32}>
				<b style={{color: C.verde}}>
					{ro(B.Ns, 0)}s{ro(B.Np, 0)}p
				</b>{' '}
				= {ro(B.U_max, 0)} V max · <b style={{color: C.verde}}>{ro(B.W_kWh, 0)} kWh</b> (necesar {ro(B.W_nec_kWh, 1)} kWh).
				<br />
				Pierderile în celule ({ro(B.P_J / 1000, 1)} kW) nu depind de tensiune; la 800 V curentul e pe jumătate
				<br />⇒ în cabluri, bare și conectoare pierderi de <b style={{color: C.verde}}>{ro(B4.raport_cupru, 0)} ori</b> mai mici (sau secțiune de cupru de {ro(B4.raport_cupru, 0)} ori mai mică).
			</Concluzie>
		</AbsoluteFill>
	);
};

