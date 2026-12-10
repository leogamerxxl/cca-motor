// PILOT A — Actul I · „Drumul și aerul” (F01, rezistențele). lant/STORYBOARD.md, Partea 2, revizia 3.
// Pe fir la început: P01, P02. Ies: F_f = 300,4 N și jetonul-funcție F_ra(v) = k·v² → F01.
// Fără personaj: mașina rulează liber și se oprește (a = −(F_f + k·v²)/M), apoi merge constant și accelerează;
// săgețile au lungimea forței la scara afișată; formula vine după măsurătoare și se verifică pe rândul de substituție.
import React from 'react';
import {LiniiAer} from '../kit/Aer';
import {PunctRezultanta, SCARA, ScaraForte} from '../kit/Aparate';
import {la, profil} from '../kit/Cinematica';
import {Fir, opacitateFir, stareFir} from '../kit/Fir';
import {Formula, scrie} from '../kit/Formula';
import {Grafic, TitluAct} from '../kit/Grafic';
import {Masina, MASINA, xRezultanta} from '../kit/Masina';
import {Cota, Linie, Sageata, Text} from '../kit/Masura';
import {CAM0, Camera, InLume, laEcran, Scena} from '../kit/Scena';
import {FORM_Y, H, L, RAND_PAS, SOL_Y, SUB_SOL, T, W} from '../kit/tema';
import {E, clamp, mix, prog, vizibil} from '../kit/timp';
import {D, FIR_INITIAL, JET, latimeTex as latime, negruAct, panaLa, PlanCadru, rand, registruText, ro, SageataPlan, tintaTermen} from './comun';

// ——— date (numai din date.json) ———
const M = D.vehicul.M;
const Ff = D.tractiune.Ff;
const k = D.aer.k_aer;
const vmax = D.vehicul.vmax;
const vmaxKmh = D.vehicul.vmax_kmh;
const v50 = D.aer.v50_kmh / 3.6;
const v100 = D.aer.v100_kmh / 3.6;
const R = D.constante.r;
const FFATA = D.pilot.f_static; // la viteză constantă și la rulare liberă: repartiția statică
const C = D.constante;
const V = D.vehicul;

// ——— constante de punere în scenă (niciodată text) ———
const V0 = 4 / 3.6; // viteza de plecare a rulării libere: oprire în ≈ 8,7 s
const A_TRECERE = 4.5; // m/s², accelerația de vârf 50 → 100 km/h (sub aderenta.a)
const PPM1 = 84; // cadrul larg: mașina ≈ 22 % W
const PPM2 = 150; // urmărire: mașina ≈ 40 % W
const Y_ROAD = SOL_Y - 0.006 * H; // forțele drumului: chiar deasupra liniei solului

// ——— cronologia (cadre) ———
const P1 = profil(1400, V0, [{tip: 'const', pana: 60}, {tip: 'rulare', M, Ff, k}]);
export const OPRIRE = P1.oprire; // cadrul în care mașina stă
const S = OPRIRE;
const A3 = S + 40;
const A = S + 120; // formula rulării
const C5 = A + 360; // condensarea în jeton
const K1 = C5 + 85; // tăietura spre urmărire
const T_ACC = K1 + 150;
const K2 = K1 + 500; // tăietura spre grafic
export const AER_DURATA = K2 + 785;
const P2 = profil(AER_DURATA, v50, [{tip: 'const', pana: T_ACC}, {tip: 'trecere', vFinal: v100, aVarf: A_TRECERE}]);
const F100 = Math.ceil(P2.cadruLa(v100 - 1e-6)) + 1; // cadrul în care s-a ajuns la 100 km/h

// ——— cadrul 1: rularea liberă (fix, larg) ———
const X_OPRIRE = 0.4 * W; // spatele mașinii când stă
const spate1 = (f: number) => X_OPRIRE - (la(P1.x, S) - la(P1.x, f)) * PPM1;
const xR1 = (f: number) => spate1(f) + xRezultanta(FFATA) * PPM1;
const cam1 = (f: number): Camera => {
	const p = prog(f, A3, A3 + 75, E.camera);
	return {x: mix(960, CAM1_FIN.x, p), y: mix(540, CAM1_FIN.y, p), z: mix(1, CAM1_FIN.z, p)};
};
// formula la ancora comună (FORM_Y pe ecran), deasupra săgeții măsurate: din coordonate de ecran în lumea cadrului
const CAM1_FIN: Camera = {x: 1000, y: 600, z: 1.15};
const dinEcran1 = (sx: number, sy: number): [number, number] => [(sx - W / 2) / CAM1_FIN.z + CAM1_FIN.x, (sy - H / 2) / CAM1_FIN.z + CAM1_FIN.y];
const FORM1: [number, number] = dinEcran1(0.4 * W, FORM_Y);
const ROW1: [number, number] = [FORM1[0] + 2.43 * T.formula, dinEcran1(0, FORM_Y + RAND_PAS)[1]];
const SCARA1: [number, number] = [0.15 * W, SOL_Y - 0.05 * H];
const R1 = rand('A·F_f', [[C.mu_f, 3], '\\cdot', [V.M, 1], '\\cdot', [C.g, 2]], ([a, b, c]) => a * b * c, Ff, 1, 'N');

// ——— cadrul 2: urmărire la 50, apoi 100 km/h ———
const spate2 = (f: number) => 0.42 * W - (MASINA.lungime / 2) * PPM2 + 7 * la(P2.a, f); // camera rămâne puțin în urmă la accelerare
const xR2 = (f: number) => spate2(f) + xRezultanta(FFATA) * PPM2;
const botAer = (f: number): [number, number] => [spate2(f) + MASINA.presiune[0] * PPM2, SOL_Y - MASINA.presiune[1] * PPM2];
const SCARA2: [number, number] = [0.03 * W, SOL_Y - 0.05 * H];

// ——— cadrul 3: graficul v–F (pe negru) ———
const GR = {x: 0.16 * W, y: 0.8 * H, l: 0.56 * W, h: 0.4 * H};
const scaraGr = (f: number) => mix(SCARA.mica, SCARA.medie, prog(f, K2 + 150, K2 + 180, E.inOut));
const panaGr = (f: number) => {
	const u100 = D.aer.v100_kmh / vmaxKmh;
	if (f < K2 + 135) return u100 * prog(f, K2 + 95, K2 + 135, E.inOut);
	return u100 + (1 - u100) * prog(f, K2 + 185, K2 + 305, E.lin);
};
const FORM3: [number, number] = [0.2 * W, FORM_Y];
const ROW3: [number, number] = [FORM3[0], FORM_Y + RAND_PAS];
const R3 = rand('A·k', ['k', '=', '\\tfrac{1}{2}', '\\cdot', [C.rho, 3], '\\cdot', [V.S, 2], '\\cdot', [V.Cx, 4]], ([a, b, c]) => 0.5 * a * b * c, k, 4, 'N{\\cdot}s^2/m^2');
const capatGr = (f: number): [number, number] => [GR.x + GR.l, GR.y - D.aer.Fra_vmax * scaraGr(f)];

export const camera = (f: number): Camera => (f < K1 ? cam1(f) : CAM0);

// ——— textele (≤ 4 deodată; registrul servește și verificării) ———
const TX = registruText({
	titlu: [12, 57, 12, 12],
	rulare: [105, A - 10],
	nr300: [S + 50, A + 300, 10, 1],
	scara1: [S + 85, C5 + 60],
	formF: [A, C5, 10, 12],
	randF: [A + 140, C5, 10, 12],
	scara2: [K1 + 20, ...panaLa(K2)],
	aer: [K1 + 50, ...panaLa(K2)],
	v50: [K1 + 85, K1 + 300],
	x4: [K1 + 340, K1 + 400],
	v100: [K1 + 430, K2 - 24, 10, 12],
	rulare2: [K1 + 445, K2 - 24, 10, 12],
	axe: [K2 + 20, K2 + 750, 10, 15],
	scara3: [K2 + 15, K2 + 365],
	capat: [K2 + 310, K2 + 365],
	formRa: [K2 + 375, K2 + 680],
	randRa: [K2 + 495, K2 + 680],
});

// ——— jetoanele ———
const tinta = (cam: Camera, row: [number, number], termeni: string[], i: number) => tintaTermen(cam, row[0], row[1], termeni, i, T.substitutie);
const EV = [
	{tip: 'ridicare' as const, j: 'muf', f: A + 145, spre: tinta(cam1(A), ROW1, R1, 0), final: 'deschide' as const},
	{tip: 'ridicare' as const, j: 'M', f: A + 188, spre: tinta(cam1(A), ROW1, R1, 2), final: 'deschide' as const},
	{tip: 'ridicare' as const, j: 'g', f: A + 231, spre: tinta(cam1(A), ROW1, R1, 4), final: 'deschide' as const},
	{tip: 'nastere' as const, j: 'Ff', f: C5 + 8, la: laEcran(cam1(C5), xR1(S) - (Ff * SCARA.mica) / 2, SUB_SOL + 0.03 * H), coboara: C5 + 56},
	{tip: 'ridicare' as const, j: 'rho', f: K2 + 500, spre: tinta(CAM0, ROW3, R3, 4), final: 'deschide' as const},
	{tip: 'ridicare' as const, j: 'S', f: K2 + 543, spre: tinta(CAM0, ROW3, R3, 6), final: 'deschide' as const},
	{tip: 'ridicare' as const, j: 'Cx', f: K2 + 586, spre: tinta(CAM0, ROW3, R3, 8), final: 'deschide' as const},
	{tip: 'nastere' as const, j: 'Fra', f: K2 + 688, la: [GR.x + GR.l + 0.02 * H, GR.y - D.aer.Fra_vmax * SCARA.medie - 0.06 * H] as [number, number], coboara: K2 + 736},
];
const fir = (f: number) => stareFir(f, JET, FIR_INITIAL.I, EV);

const negru = (f: number) => negruAct(f, AER_DURATA, [K1, K2], [66, 84]);

// ——— starea forțelor ———
const sageti = (f: number): (SageataPlan & {x1: number; y1: number; x2: number; y2: number; p: number; o: number; fel?: 'punctat' | 'fantoma'})[] => {
	const out: (SageataPlan & {x1: number; y1: number; x2: number; y2: number; p: number; o: number; fel?: 'punctat' | 'fantoma'})[] = [];
	if (f < K1) {
		const rul = la(P1.v, f) > 0;
		const oR = f < S ? vizibil(f, 84, Infinity, 10, 1) : 1 - prog(f, S, S + 6);
		const p = prog(f, 84, 102, E.out);
		const x = xR1(f);
		const Lr = Ff * SCARA.mica;
		if (oR > 0.001) out.push({id: 'rulare', F: Ff, scara: SCARA.mica, L: Lr * p, creste: p < 1, x1: x, y1: Y_ROAD, x2: x - Lr, y2: Y_ROAD, p, o: rul ? oR : 1 - prog(f, S, S + 6)});
		const oG = vizibil(f, A3, C5 + 60, 12, 12);
		if (oG > 0.001) out.push({id: 'rulareFixata', F: Ff, scara: SCARA.mica, L: Lr, x1: x, y1: Y_ROAD, x2: x - Lr, y2: Y_ROAD, p: 1, o: oG, fel: 'punctat'});
	} else if (f < K2) {
		const v = la(P2.v, f);
		const Fa = k * v * v;
		const [bx, by] = botAer(f);
		const pA = prog(f, K1 + 30, K1 + 48, E.out);
		const iese = 1 - prog(f, K2 - 24, K2 - 12);
		out.push({id: 'aer', F: Fa, scara: SCARA.mica, L: Fa * SCARA.mica * pA, creste: pA < 1, x1: bx + Fa * SCARA.mica, y1: by, x2: bx, y2: by, p: pA, o: iese});
		const x = xR2(f);
		out.push({id: 'rulare', F: Ff, scara: SCARA.mica, L: Ff * SCARA.mica, x1: x, y1: Y_ROAD, x2: x - Ff * SCARA.mica, y2: Y_ROAD, p: 1, o: iese});
		// tracțiunea, fără număr (fantomă): la palier egală cu rezistențele; la accelerare M·a o duce mult în afara
		// cadrului spre înainte. Actul II o umple și o măsoară.
		const Ft = M * la(P2.a, f) + Fa + Ff;
		const pT = prog(f, K1 + 60, K1 + 78, E.out);
		if (f >= K1 + 60) out.push({id: 'tractiune', F: Ft, scara: SCARA.mica, L: Ft * SCARA.mica * pT, creste: pT < 1, x1: x, y1: Y_ROAD + 0.008 * H, x2: x + Ft * SCARA.mica, y2: Y_ROAD + 0.008 * H, p: pT, o: iese, fel: 'fantoma'});
	}
	return out;
};

/** Ce spune scena despre un cadru (pentru scripts/verifica_miscare.mjs). */
export const planAer = (f: number): PlanCadru => {
	const st = fir(f);
	const cam = camera(f);
	const obiecte: Record<string, number> = {};
	const masini: NonNullable<PlanCadru['masini']> = [];
	if (f >= 60 && f < K1 - 8) {
		obiecte.masina = laEcran(cam, spate1(f), SOL_Y)[0];
		masini.push({id: 'rulare', x: la(P1.x, f), v: la(P1.v, f), a: la(P1.a, f), unghi: la(P1.x, f) / R, r: R, aMax: D.aderenta.a});
	} else if (f >= K1 + 9 && f < K2 - 8) {
		obiecte.masina = spate2(f);
		masini.push({id: 'urmarire', x: la(P2.x, f), v: la(P2.v, f), a: la(P2.a, f), unghi: la(P2.x, f) / R, r: R, aMax: D.aderenta.a});
	}
	for (const z of st.zboruri) {
		obiecte[`${z.cheie}x`] = z.x;
		obiecte[`${z.cheie}y`] = z.y;
	}
	return {
		texte: TX.vizibile(f),
		jetoaneDepline: st.deplineVizibile,
		jetoaneInMiscare: st.inMiscare,
		sageti: sageti(f).filter((s) => s.o > 0.5).map(({id, F, scara, L, creste}) => ({id, F, scara, L, creste})),
		obiecte,
		masini,
		taietura: negru(f) > 0.5,
	};
};

const Sag: React.FC<{s: ReturnType<typeof sageti>[number]}> = ({s}) => <Sageata x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} p={s.p} o={s.o} culoare={s.fel ? L.linie2 : L.linie} punctat={s.fel === 'punctat'} fantoma={s.fel === 'fantoma'} />;

export const ActAer: React.FC<{f: number}> = ({f}) => {
	const cam = camera(f);
	const st = fir(f);
	const o = (id: Parameters<typeof TX.o>[0]) => TX.o(id, f);
	const sg = sageti(f);
	const firEl = (
		<Fir
			stare={st}
			defs={JET}
			curent={f < K2 + 760 ? 'F01' : undefined}
			stari={f >= K2 + 760 ? {F01: 'jumatate'} : {}}
			o={opacitateFir(f, EV, AER_DURATA)}
		/>
	);
	const titlu = <TitluAct titlu="Actul I · Drumul și aerul" oTitlu={o('titlu')} />;

	// ——— cadrul 1 ———
	if (f < K1) {
		const sp = spate1(f);
		const xr = xR1(f);
		const Lr = Ff * SCARA.mica;
		const v = la(P1.v, f);
		const xS = la(P1.x, f);
		const oCota = vizibil(f, S + 50, C5 + 60, 12, 12);
		// numărul măsurat alunecă în locul rezultatului din rândul de substituție (măsurat = calculat)
		const yNr = SUB_SOL + 0.03 * H;
		const tAl = prog(f, A + 275, A + 303, E.obiect);
		const pre = R1.slice(0, 6).reduce((a, t) => a + latime(t), 0) * T.substitutie;
		const xNr = mix(xr - Lr / 2, ROW1[0] + pre, tAl);
		const yN = mix(yNr, ROW1[1], tAl) - Math.sin(Math.PI * tAl) * 0.05 * H;
		const randTermeni = scrie(f, [
			[R1[0], A + 177, 'ord', A + 140],
			[R1[1], A + 140, 'bin'],
			[R1[2], A + 220, 'ord', A + 140],
			[R1[3], A + 140, 'bin'],
			[R1[4], A + 263, 'ord', A + 140],
			[R1[5], A + 275, 'rel'],
			[R1[6], A + 301, 'ord', A + 275],
		]);
		return (
			<Scena
				cam={cam}
				drum={{ppm: PPM1, origine: 0, deriva: 0, v: 0}}
				negru={negru(f)}
				lume={
					<>
						<ScaraForte x={SCARA1[0]} y={SCARA1[1]} pxN={SCARA.mica} kN={1} o={o('scara1')} />
						<PunctRezultanta x={xr} y={SOL_Y} xSpate={sp + MASINA.xSpate * PPM1} xFata={sp + MASINA.xFata * PPM1} o={Math.max(...sg.map((s) => s.o), 0) * 0.9} />
						<Masina x0={sp} y0={SOL_Y} ppm={PPM1} unghi={xS / R} v={v} r={R} sarcinaFata={FFATA} />
						{sg.map((s) => (
							<Sag key={s.id} s={s} />
						))}
						{/* cota săgeții, sub sol, pe negru: linii de proiecție + cotă + număr */}
						<Linie x1={xr} y1={Y_ROAD + 6} x2={xr} y2={SUB_SOL + 8} culoare={L.linie3} dash="3 4" o={oCota} p={prog(f, S + 45, S + 60)} />
						<Linie x1={xr - Lr} y1={Y_ROAD + 6} x2={xr - Lr} y2={SUB_SOL + 8} culoare={L.linie3} dash="3 4" o={oCota} p={prog(f, S + 45, S + 60)} />
						<Cota x1={xr - Lr} y1={SUB_SOL} x2={xr} y2={SUB_SOL} o={oCota} p={prog(f, S + 52, S + 66)} />
						<Text x={xNr} y={yN} ancora={tAl > 0 ? 'start' : 'middle'} o={o('nr300')} unitate="N">
							{ro(Ff, 1)}
						</Text>
						<Text x={f < S ? xr - Lr / 2 : xr - Lr - 14} y={f < S ? SUB_SOL : SUB_SOL} ancora={f < S ? 'middle' : 'end'} vers o={o('rulare')}>
							rulare
						</Text>
					</>
				}
				html={
					<>
						<InLume x={FORM1[0]} y={FORM1[1]} ax={0} o={o('formF')}>
							<Formula
								termeni={scrie(f, [
									['F_f', A, 'ord'],
									['=', A, 'rel'],
									['\\mu_f', A + 35, 'ord'],
									['\\cdot', A + 70, 'bin'],
									['M', A + 70, 'ord'],
									['\\cdot', A + 105, 'bin'],
									['g', A + 105, 'ord'],
								])}
							/>
						</InLume>
						<InLume x={ROW1[0]} y={ROW1[1]} ax={0} o={o('randF')}>
							<Formula termeni={randTermeni} marime={T.substitutie} />
						</InLume>
					</>
				}
				ecran={firEl}
				deasupra={titlu}
			/>
		);
	}

	// ——— cadrul 2 ———
	if (f < K2) {
		const sp = spate2(f);
		const v = la(P2.v, f);
		const xS = la(P2.x, f);
		const xr = xR2(f);
		const [bx, by] = botAer(f);
		const Fa = k * v * v;
		const L50 = k * v50 * v50 * SCARA.mica;
		const L100 = k * v100 * v100 * SCARA.mica;
		const oGh = vizibil(f, T_ACC, K1 + 400, 12, 12);
		const nCop = f < F100 + 16 ? 0 : 1 + Math.floor(clamp((f - (F100 + 16)) / 8, 0, 3));
		const yGh = by + 0.014 * H;
		const tCmp = prog(f, K1 + 400, K1 + 424, E.obiect);
		const oCmp = vizibil(f, K1 + 400, K2 - 24, 6, 12);
		const xTxt = bx + Fa * SCARA.mica + 0.014 * H;
		const fOut = 1 - prog(f, K2 - 24, K2 - 12);
		return (
			<Scena
				cam={cam}
				drum={{ppm: PPM2, origine: 0, deriva: xS, v}}
				negru={negru(f)}
				lume={
					<>
						<ScaraForte x={SCARA2[0]} y={SCARA2[1]} pxN={SCARA.mica} kN={1} o={o('scara2')} />
						<LiniiAer x0={sp} y0={SOL_Y} ppm={PPM2} derulare={xS} v={v} q={(v * v) / (vmax * vmax)} o={fOut} />
						<PunctRezultanta x={xr} y={SOL_Y} xSpate={sp + MASINA.xSpate * PPM2} xFata={sp + MASINA.xFata * PPM2} o={0.9 * fOut} />
						<Masina x0={sp} y0={SOL_Y} ppm={PPM2} unghi={xS / R} v={v} r={R} sarcinaFata={FFATA} tangaj={(0.8 * la(P2.a, f)) / D.aderenta.a} />
						{sg.map((s) => (
							<Sag key={s.id} s={s} />
						))}
						{/* fantoma săgeții de la 50 km/h; la 100 km/h se copiază de 4 ori cap la coadă */}
						<Sageata x1={bx + L50} y1={yGh} x2={bx} y2={yGh} fantoma o={oGh * (nCop > 0 ? 0 : 1)} />
						{Array.from({length: nCop}).map((_, i) => (
							<Sageata key={i} x1={bx + (i + 1) * L50} y1={yGh} x2={bx + i * L50} y2={yGh} fantoma o={oGh} />
						))}
						{/* comparația: o copie a săgeții AER coboară lângă RULARE, cu coada în același punct */}
						<Sageata
							x1={mix(bx + L100, xr, tCmp)}
							y1={mix(by, Y_ROAD - 0.014 * H, tCmp)}
							x2={mix(bx, xr - L100, tCmp)}
							y2={mix(by, Y_ROAD - 0.014 * H, tCmp)}
							fantoma
							o={oCmp}
						/>
						<Linie x1={xr - L100} y1={Y_ROAD - 0.03 * H} x2={xr - L100} y2={Y_ROAD + 4} culoare={L.linie3} dash="2 3" o={oCmp * prog(f, K1 + 426, K1 + 440)} />
						<Linie x1={xr - Ff * SCARA.mica} y1={Y_ROAD - 0.03 * H} x2={xr - Ff * SCARA.mica} y2={Y_ROAD + 4} culoare={L.linie3} dash="2 3" o={oCmp * prog(f, K1 + 426, K1 + 440)} />
						<Text x={xTxt} y={by} vers o={o('aer')}>
							aer
						</Text>
						<Text x={xTxt} y={by + 0.034 * H} o={o('v50')} unitate="N">
							{`${ro(D.aer.v50_kmh, 0)} km/h · ${ro(D.aer.Fra_50, 1)}`}
						</Text>
						<Text x={xTxt} y={by + 0.034 * H} o={o('x4')}>
							{`× ${ro(D.aer.raport_100_50, 0)}`}
						</Text>
						<Text x={xTxt} y={by + 0.034 * H} o={o('v100')} unitate="N">
							{`${ro(D.aer.v100_kmh, 0)} km/h · ${ro(D.aer.Fra_100, 1)}`}
						</Text>
						<Text x={xr - (Ff * SCARA.mica) / 2} y={SUB_SOL} ancora="middle" vers o={o('rulare2')}>
							{`rulare · ${ro(Ff, 1)} N`}
						</Text>
					</>
				}
				ecran={firEl}
			/>
		);
	}

	// ——— cadrul 3: graficul v–F ———
	const sc = scaraGr(f);
	const pana = panaGr(f);
	const oAxe = o('axe');
	const oCurba = 1 - prog(f, K2 + 690, K2 + 708);
	const [cx, cy] = capatGr(f);
	return (
		<Scena
			cam={CAM0}
			sol={false}
			negru={negru(f)}
			lume={
				<>
					<ScaraVerticala x={GR.x - 0.06 * W} y={GR.y} pxN={sc} o={o('scara3')} />
					<Grafic
						x={GR.x}
						y={GR.y}
						l={GR.l}
						h={GR.h}
						f={(u) => k * (u * vmax) ** 2 * sc}
						pana={pana}
						axe={prog(f, K2 + 10, K2 + 30, E.inOut)}
						o={oAxe}
						oCurba={oCurba * (f >= K2 + 95 ? 1 : 0)}
						orizontala={{y: Ff * sc, o: prog(f, K2 + 35, K2 + 45), p: prog(f, K2 + 35, K2 + 55, E.inOut)}}
						tic={{u: D.pilot.v_egal_kmh / vmaxKmh, o: prog(f, K2 + 128, K2 + 138)}}
						puncte={[
							{u: D.aer.v50_kmh / vmaxKmh, y: D.aer.Fra_50 * sc, o: vizibil(f, K2 + 60, K2 + 700, 8, 10)},
							{u: D.aer.v100_kmh / vmaxKmh, y: D.aer.Fra_100 * sc, o: vizibil(f, K2 + 75, K2 + 700, 8, 10)},
						]}
					/>
					<Text x={GR.x + GR.l * 1.04 + 14} y={GR.y} o={oAxe} marime={T.eticheta * 1.3} culoare={L.linie2}>
						v
					</Text>
					<Text x={GR.x} y={GR.y - GR.h - 0.025 * H} ancora="middle" o={oAxe} marime={T.eticheta * 1.3} culoare={L.linie2}>
						F
					</Text>
					<Text x={cx + 0.014 * H} y={cy} o={o('capat')} unitate="N">
						{`${ro(vmaxKmh, 1)} km/h · ${ro(D.aer.Fra_vmax, 1)}`}
					</Text>
				</>
			}
			html={
				<>
					<InLume x={FORM3[0]} y={FORM3[1]} ax={0} o={o('formRa')}>
						<Formula
							termeni={scrie(f, [
								['F_{ra}', K2 + 465, 'ord'],
								['=', K2 + 465, 'rel'],
								['\\tfrac{1}{2}', K2 + 405, 'ord'],
								['\\cdot', K2 + 405, 'bin'],
								['\\rho', K2 + 405, 'ord'],
								['\\cdot', K2 + 435, 'bin'],
								['S', K2 + 435, 'ord'],
								['\\cdot', K2 + 435, 'bin'],
								['C_x', K2 + 435, 'ord'],
								['\\cdot', K2 + 375, 'bin'],
								['v^2', K2 + 375, 'ord'],
								['=', K2 + 482, 'rel'],
								['k\\cdot v^2', K2 + 482, 'ord'],
							])}
						/>
					</InLume>
					<InLume x={ROW3[0]} y={ROW3[1]} ax={0} o={o('randRa')}>
						<Formula
							marime={T.substitutie}
							termeni={scrie(f, [
								[R3[0], K2 + 495, 'ord'],
								[R3[1], K2 + 495, 'rel'],
								[R3[2], K2 + 495, 'ord'],
								[R3[3], K2 + 495, 'bin'],
								[R3[4], K2 + 532, 'ord', K2 + 495],
								[R3[5], K2 + 495, 'bin'],
								[R3[6], K2 + 575, 'ord', K2 + 495],
								[R3[7], K2 + 495, 'bin'],
								[R3[8], K2 + 618, 'ord', K2 + 495],
								[R3[9], K2 + 630, 'rel'],
								[R3[10], K2 + 630, 'ord'],
							])}
						/>
					</InLume>
				</>
			}
			ecran={firEl}
		/>
	);
};

/** Bara de scară verticală, lângă axa forțelor a graficului. */
const ScaraVerticala: React.FC<{x: number; y: number; pxN: number; o: number}> = ({x, y, pxN, o}) => {
	if (o <= 0.001) return null;
	const l = 1000 * pxN;
	const t = 0.006 * H;
	return (
		<g opacity={o}>
			<line x1={x} x2={x} y1={y} y2={y - l} stroke={L.linie2} strokeWidth={0.002 * H} />
			<line x1={x - t} x2={x + t} y1={y} y2={y} stroke={L.linie2} strokeWidth={1.3} />
			<line x1={x - t} x2={x + t} y1={y - l} y2={y - l} stroke={L.linie2} strokeWidth={1.3} />
			<Text x={x} y={y - l - 0.022 * H} ancora="middle" marime={T.scara} culoare={L.linie2}>
				1 kN
			</Text>
		</g>
	);
};
