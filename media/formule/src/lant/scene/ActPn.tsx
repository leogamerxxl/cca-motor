// PILOT B — Actul II · „Viteza maximă: P_n” (F05). lant/STORYBOARD.md, Partea 2, revizia 3.
// Pe fir la început: P01, P02, F01 {F_f, F_ra(v)}. Iese: P_n = 299,2 kW [continuă] → F05, cu η_tr sub el.
// Fără personaj: la v_max mașina merge constant, deci tracțiunea e exact suma rezistențelor (săgeți la scară,
// cap la coadă); puterea = forța × drumul dintr-o secundă (dreptunghiul măturat în 1 s de timp real); banda de
// putere duce P_r de la roată înapoi la motor prin transmisie (singura culoare: căldura pierderii de 1 %).
import React from 'react';
import {LiniiAer} from '../kit/Aer';
import {AxeFx, BandaPutere, DreptunghiFx, FX, PunctRezultanta, SCARA, ScaraForte} from '../kit/Aparate';
import {la, profil} from '../kit/Cinematica';
import {Fir, opacitateFir, stareFir} from '../kit/Fir';
import {Formula, scrie, texNr} from '../kit/Formula';
import {TitluAct} from '../kit/Grafic';
import {Masina, MASINA, xRezultanta} from '../kit/Masina';
import {FORM_Y, RAND_PAS} from '../kit/tema';
import {Cota, Linie, Paranteza, Sageata, Text} from '../kit/Masura';
import {CAM0, InLume, Scena} from '../kit/Scena';
import {H, L, SOL_Y, T, W} from '../kit/tema';
import {E, mix, prog, vizibil} from '../kit/timp';
import {D, FIR_INITIAL, JET, latimeTex as latime, negruAct, panaLa, PlanCadru, rand, registruText, ro, SageataPlan, tintaTermen} from './comun';

// ——— date (numai din date.json) ———
const vmax = D.vehicul.vmax; // m/s
const Ff = D.tractiune.Ff;
const Fra = D.aer.Fra_vmax;
const Ft = D.tractiune.Ft_vmax;
const R = D.constante.r;
const FFATA = D.pilot.f_static; // viteză constantă: repartiția statică

// ——— punerea în scenă (niciodată text) ———
const PPM = 150; // urmărire: mașina ≈ 40 % W
const SC = SCARA.medie; // 1 kN = 0,10H
const Y_ROAD = SOL_Y - 0.006 * H;
const Y_CONS = SOL_Y + 0.175 * H; // linia de construcție, sub sol, pe negru (STIL §7.3)
const Y_COTA = Y_CONS + 0.032 * H;
const SP = 0.5 * W - (MASINA.lungime / 2) * PPM; // spatele mașinii (camera o urmărește: fixă pe ecran)
const XR = SP + xRezultanta(FFATA) * PPM; // punctul rezultantei
const BX = SP + MASINA.presiune[0] * PPM; // centrul de presiune al aerului (botul)
const BY = SOL_Y - MASINA.presiune[1] * PPM;
const LA = Fra * SC;
const LF = Ff * SC;
const LT = Ft * SC;

// ——— cronologia (cadre, 30 fps) ———
const B2 = 90;
const B3 = 270;
const B4 = 450;
const B5 = 650;
const K6 = 840; // tăietura spre planul F·x
const F0 = 880; // începe secunda măsurată
const K7 = 1200; // tăietura spre banda de putere
const B8 = 1380;
const B9 = 1500;
export const PN_DURATA = 1610;

const P = profil(PN_DURATA, vmax, [{tip: 'const', pana: PN_DURATA}]);

// ——— cadrul F·x (scara comună cu Actul III, STIL §7.5) ———
const X0 = 0.12 * W;
const Y0 = 0.72 * H;
const PPMX = FX.pxM;
const WX = vmax * PPMX;
const LFX = Ft * FX.pxN; // înălțimea dreptunghiului: F_t la scara planului
const FORM6: [number, number] = [X0, FORM_Y];
const ROW6: [number, number] = [X0, FORM_Y + RAND_PAS];
const R6 = rand('B·P_r', [[Ft, 2], '\\cdot', [vmax, 2]], ([a, b]) => (a * b) / 1000, D.pilot.Pr_vmax / 1000, 3, 'kW');

// ——— banda de putere ———
const BM = 0.2 * W; // arborele motorului
const BT = 0.5 * W; // transmisia
const BRo = 0.8 * W; // roata
const BY7 = 0.5 * H;
const RR = 0.11 * H;
/** lățimea benzii de putere: px pe watt (aceeași în Actul III) */
export const LAT_KW = (0.065 * H) / 296000;
const FORM8: [number, number] = [0.12 * W, FORM_Y];
const ROW8: [number, number] = [FORM8[0], FORM_Y + RAND_PAS];
const ETA_TEX = `(1 - ${texNr(D.pilot.pp, 2)})`;
const R8 = rand('B·P_n', [[D.pilot.Pr_vmax / 1000, 3], '/', ETA_TEX], ([a]) => a / (1 - D.pilot.pp), D.tractiune.P_n / 1000, 1, 'kW');

// ——— textele (≤ 4 deodată) ———
const TX = registruText({
	titlu: [12, 57, 12, 12],
	v: [B2 + 43, B5 - 90],
	scara: [B3, ...panaLa(K6)],
	aer: [B3 + 62, B4],
	formT: [B4 + 110, ...panaLa(K6)],
	nrT: [B5 + 10, ...panaLa(K6)],
	aerPct: [B5 + 60, ...panaLa(K6)],
	axe: [K6 + 20, F0 + 85],
	nrF: [K6 + 40, F0 + 150],
	drum: [F0 + 50, K7 - 64, 10, 12],
	formP: [F0 + 95, K7 - 64, 10, 12],
	randP: [F0 + 160, K7 - 64, 10, 12],
	motor: [K7 + 30, B8 - 22],
	transmisie: [K7 + 30, B8 - 22],
	pierderi: [K7 + 105, B8 + 40],
	formN: [B8 + 10, PN_DURATA - 16, 10, 10],
	randN: [B8 + 40, PN_DURATA - 16, 10, 10],
});

// ——— jetoanele ———
const tinta = (row: [number, number], termeni: string[], i: number) => tintaTermen(CAM0, row[0], row[1], termeni, i, T.substitutie);
const EV = [
	{tip: 'ridicare' as const, j: 'vmax', f: B2 + 10, spre: [0.5 * W, Y_COTA] as [number, number], final: 'deschide' as const},
	{tip: 'ridicare' as const, j: 'Fra', f: B3 + 10, spre: [BX + LA / 2, BY] as [number, number], final: 'strange' as const},
	{tip: 'ridicare' as const, j: 'Ff', f: B3 + 75, spre: [XR - LF / 2, Y_ROAD] as [number, number], final: 'strange' as const},
	{tip: 'ridicare' as const, j: 'vmax_ms', f: F0 + 170, spre: tinta(ROW6, R6, 2), final: 'deschide' as const},
	{tip: 'nastere' as const, j: 'Pr_vmax', f: K7 - 50, la: [X0 + WX / 2, Y0 - LFX / 2] as [number, number], pana: K7 - 24},
	{tip: 'nastere' as const, j: 'Pr_vmax', f: K7 + 22, la: [BRo, BY7 - RR - 0.07 * H] as [number, number], pana: B9 - 8},
	{tip: 'ridicare' as const, j: 'eta', f: B8 + 45, spre: tinta(ROW8, R8, 2), final: 'deschide' as const, arata: `(1 − ${ro(D.pilot.pp, 2)})`},
	{tip: 'nastere' as const, j: 'Pn', f: B9, la: [BM, BY7 - 0.15 * H] as [number, number], coboara: B9 + 40},
	{tip: 'nastere' as const, j: 'eta5', f: B9 + 20, la: [tinta(ROW8, R8, 2)[0], ROW8[1] + 0.075 * H] as [number, number], coboara: B9 + 66, sub: true},
];
const fir = (f: number) => stareFir(f, JET, FIR_INITIAL.II, EV);
const DOC_PN = B9 + 40 + 22;

const negru = (f: number) => negruAct(f, PN_DURATA, [K6, K7]);

// ——— săgețile cadrului 1 ———
type Sg = SageataPlan & {x1: number; y1: number; x2: number; y2: number; p: number; o: number; c?: string};
const sageti = (f: number): Sg[] => {
	const out: Sg[] = [];
	if (f >= K6) {
		if (f < K7) {
			// verticala F_t la scara planului merge cu drumul real și mătură dreptunghiul în 1 s
			const o = vizibil(f, K6 + 25, K7 - 50, 10, 15);
			const xs = X0 + vmax * Math.max(0, Math.min(1, (f - F0) / 30)) * PPMX;
			const pG = prog(f, K6 + 25, K6 + 42, E.out);
			out.push({id: 'tractiune', F: Ft, scara: FX.pxN, L: LFX * pG, creste: pG < 1, x1: xs, y1: Y0, x2: xs, y2: Y0 - LFX, p: pG, o});
		}
		return out;
	}
	// AER și RULARE cresc din jetoane (sosire = f + 30), apoi coboară pe linia de construcție, cap la coadă
	const sA = B3 + 10 + 30;
	const sF = B3 + 75 + 30;
	const pA = prog(f, sA, sA + 18, E.out);
	const pF = prog(f, sF, sF + 18, E.out);
	const mA = prog(f, B4, B4 + 24, E.obiect);
	const mF = prog(f, B4 + 12, B4 + 36, E.obiect);
	const contopit = prog(f, B4 + 40, B4 + 48); // lanțul devine o singură săgeată
	const oLant = 1 - contopit;
	// AER: de la bot (coada în față) la [XR+LT → XR+LF]; RULARE: de la pată la [XR+LF → XR]
	if (f >= sA && oLant > 0.001)
		out.push({id: 'aer', F: Fra, scara: SC, L: LA * pA, creste: pA < 1, x1: mix(BX + LA, XR + LT, mA), y1: mix(BY, Y_CONS, mA), x2: mix(BX, XR + LF, mA), y2: mix(BY, Y_CONS, mA), p: pA, o: oLant});
	if (f >= sF && oLant > 0.001)
		out.push({id: 'rulare', F: Ff, scara: SC, L: LF * pF, creste: pF < 1, x1: mix(XR, XR + LF, mF), y1: mix(Y_ROAD, Y_CONS, mF), x2: mix(XR - LF, XR, mF), y2: mix(Y_ROAD, Y_CONS, mF), p: pF, o: oLant, c: L.linie2});
	if (contopit > 0) {
		// compusul se întoarce (oglindire în jurul mijlocului) și urcă la pata de contact: TRACȚIUNE
		const s = mix(1, -1, prog(f, B4 + 52, B4 + 66, E.inOut));
		const sus = prog(f, B4 + 70, B4 + 88, E.obiect);
		const m = XR + LT / 2;
		const y = mix(Y_CONS, Y_ROAD, sus);
		const flip = s < 1 && s > -1;
		out.push({id: 'tractiune', F: Ft, scara: SC, L: LT * Math.abs(s), creste: flip, x1: m + (LT / 2) * s, y1: y, x2: m - (LT / 2) * s, y2: y, p: 1, o: contopit * (1 - prog(f, K6 - 24, K6 - 12))});
	}
	return out;
};

export const planPn = (f: number): PlanCadru => {
	const st = fir(f);
	const obiecte: Record<string, number> = {};
	const masini: NonNullable<PlanCadru['masini']> = [];
	if (f < K6) masini.push({id: 'vmax', x: la(P.x, f), v: la(P.v, f), a: la(P.a, f), unghi: la(P.x, f) / R, r: R, aMax: D.aderenta.a});
	if (f >= F0 - 5 && f < K7 - 10) obiecte.muchie = X0 + vmax * Math.max(0, Math.min(1, (f - F0) / 30)) * PPMX;
	for (const z of st.zboruri) {
		obiecte[`${z.cheie}x`] = z.x;
		obiecte[`${z.cheie}y`] = z.y;
	}
	return {
		texte: TX.vizibile(f),
		jetoaneDepline: st.deplineVizibile,
		jetoaneInMiscare: st.inMiscare,
		sageti: sageti(f).filter((s) => s.o > 0.5).map(({id, F, scara, L: l, creste}) => ({id, F, scara, L: l, creste})),
		obiecte,
		masini,
		taietura: negru(f) > 0.5,
	};
};

export const ActPn: React.FC<{f: number}> = ({f}) => {
	const st = fir(f);
	const o = (id: Parameters<typeof TX.o>[0]) => TX.o(id, f);
	const sg = sageti(f);
	const firEl = (
		<Fir
			stare={st}
			defs={JET}
			curent={f < DOC_PN ? 'F05' : undefined}
			stari={f >= DOC_PN ? {F01: 'jumatate', F05: 'trecut'} : {F01: 'jumatate'}}
			inainte={[{din: 'F05', p: prog(f, B9 + 92, B9 + 104)}]}
			o={opacitateFir(f, EV, PN_DURATA)}
		/>
	);
	const sag = sg.map((s) => <Sageata key={s.id} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} p={s.p} o={s.o} culoare={s.c} />);

	// ——— cadrul 1: urmărire la v_max ———
	if (f < K6) {
		const xS = la(P.x, f);
		const oCota = vizibil(f, B5, K6 - 24, 12, 12);
		const oForm = o('formT') * (f > B5 ? mix(1, 0.4, prog(f, B5, B5 + 20)) : 1);
		const iese = 1 - prog(f, K6 - 24, K6 - 12);
		return (
			<Scena
				cam={CAM0}
				drum={{ppm: PPM, origine: 0, deriva: xS, v: vmax}}
				negru={negru(f)}
				lume={
					<>
						<ScaraForte x={0.05 * W} y={SOL_Y - 0.05 * H} pxN={SC} kN={1} o={o('scara')} />
						<LiniiAer x0={SP} y0={SOL_Y} ppm={PPM} derulare={xS} v={vmax} q={1} o={iese} />
						<PunctRezultanta x={XR} y={SOL_Y} xSpate={SP + MASINA.xSpate * PPM} xFata={SP + MASINA.xFata * PPM} o={0.9 * vizibil(f, B3 + 90, K6 - 24, 10, 12)} />
						<Masina x0={SP} y0={SOL_Y} ppm={PPM} unghi={xS / R} v={vmax} r={R} sarcinaFata={FFATA} />
						{sag}
						<Text x={0.5 * W} y={Y_COTA} ancora="middle" o={o('v')} unitate="km/h">
							{`v = ${ro(D.vehicul.vmax_kmh, 1)}`}
						</Text>
						<Text x={BX + LA + 0.014 * H} y={BY} vers o={o('aer')}>
							aer
						</Text>
						{/* construcția stă sub sol, pe negru: proiecții, cota pe toată tracțiunea, paranteza peste aer */}
						<Linie x1={XR} y1={Y_ROAD + 6} x2={XR} y2={Y_COTA + 8} culoare={L.linie3} dash="3 4" o={oCota} p={prog(f, B5, B5 + 14)} />
						<Linie x1={XR + LT} y1={Y_ROAD + 6} x2={XR + LT} y2={Y_COTA + 8} culoare={L.linie3} dash="3 4" o={oCota} p={prog(f, B5, B5 + 14)} />
						<Cota x1={XR} y1={Y_COTA} x2={XR + LT} y2={Y_COTA} o={oCota} p={prog(f, B5, B5 + 14)} />
						<Text x={XR + LT + 0.016 * H} y={Y_COTA} o={o('nrT')} unitate="N">
							{ro(Ft, 1)}
						</Text>
						<Paranteza x1={XR} x2={XR + LA} y={Y_CONS - 0.012 * H} sus o={o('aerPct')} p={prog(f, B5 + 50, B5 + 64)} />
						<Text x={XR + LT + 0.016 * H} y={Y_CONS - 0.028 * H} vers o={o('aerPct')} unitate="%">
							{`aer ${ro(D.pilot.cota_aer_vmax * 100, 1)}`}
						</Text>
					</>
				}
				html={
					<InLume x={0.5 * W} y={FORM_Y} o={oForm}>
						<Formula
							termeni={scrie(f, [
								['F_t', B4 + 140, 'ord'],
								['=', B4 + 140, 'rel'],
								['F_{ra}', B4 + 110, 'ord'],
								['+', B4 + 125, 'bin'],
								['F_f', B4 + 125, 'ord'],
							])}
						/>
					</InLume>
				}
				ecran={firEl}
				deasupra={<TitluAct titlu="Actul II · Viteza maximă" oTitlu={o('titlu')} y={0.2} />}
			/>
		);
	}

	// ——— cadrul 2: planul F·x, o secundă de drum (verticala F_t mătură aria) ———
	if (f < K7) {
		const d = vmax * Math.max(0, Math.min(1, (f - F0) / 30)); // drumul real parcurs
		const pR = d / vmax;
		const cond = prog(f, K7 - 50, K7 - 30, E.in); // dreptunghiul se strânge în jetonul P_r
		const s = 1 - cond;
		const cx = X0 + WX / 2;
		const cy = Y0 - LFX / 2;
		const oAx = vizibil(f, K6 + 15, K7 - 24, 10, 12);
		const randTermeni = scrie(f, [
			[R6[0], F0 + 160, 'ord'],
			[R6[1], F0 + 160, 'bin'],
			[R6[2], F0 + 203, 'ord', F0 + 160],
			[R6[3], F0 + 225, 'rel'],
			[R6[4], F0 + 225, 'ord'],
		]);
		return (
			<Scena
				cam={CAM0}
				sol={false}
				negru={negru(f)}
				lume={
					<>
						<AxeFx x={X0} y={Y0} lx={0.8 * W - X0 + 0.05 * W} ly={0.3 * H} o={oAx} p={prog(f, K6 + 15, K6 + 35)} oLitere={o('axe')} />
						<DreptunghiFx x={cx - (WX * s) / 2} y={cy + (LFX * s) / 2} w={WX * s} h={LFX * s} p={pR} o={oAx * (1 - prog(f, K7 - 34, K7 - 28))} />
						{sag}
						<Text x={X0 - 0.014 * H} y={Y0 - LFX / 2} ancora="end" o={o('nrF')} unitate="N">
							{ro(Ft, 1)}
						</Text>
						<Cota x1={X0} y1={Y0 + 0.035 * H} x2={X0 + WX} y2={Y0 + 0.035 * H} o={vizibil(f, F0 + 35, K7 - 50, 10, 15)} p={prog(f, F0 + 35, F0 + 50)} />
						<Text x={X0 + WX / 2} y={Y0 + 0.068 * H} ancora="middle" o={o('drum')} unitate="m în 1 s">
							{ro(vmax, 2)}
						</Text>
					</>
				}
				html={
					<>
						<InLume x={FORM6[0]} y={FORM6[1]} ax={0} o={o('formP')}>
							<Formula
								termeni={scrie(f, [
									['P_r', F0 + 95, 'ord'],
									['=', F0 + 95, 'rel'],
									['F_t', F0 + 110, 'ord'],
									['\\cdot', F0 + 125, 'bin'],
									['v', F0 + 125, 'ord'],
								])}
							/>
						</InLume>
						<InLume x={ROW6[0]} y={ROW6[1]} ax={0} o={o('randP')}>
							<Formula termeni={randTermeni} marime={T.substitutie} />
						</InLume>
					</>
				}
				ecran={firEl}
			/>
		);
	}

	// ——— cadrul 3: banda de putere ———
	const pB = prog(f, K7 + 50, K7 + 100, E.inOut);
	const oBanda = vizibil(f, K7 + 15, Infinity, 12, 0) * (1 - prog(f, PN_DURATA - 16, PN_DURATA - 4));
	const randN = scrie(f, [
		[R8[0], B8 + 40, 'ord'],
		[R8[1], B8 + 40, 'ord'],
		[R8[2], B8 + 78, 'ord', B8 + 40],
		[R8[3], B8 + 95, 'rel'],
		[R8[4], B8 + 95, 'ord'],
	]);
	return (
		<Scena
			cam={CAM0}
			sol={false}
			negru={negru(f)}
			lume={
				<>
					<BandaPutere xMotor={BM} xTrans={BT} xRoata={BRo} y={BY7} latimeRoata={LAT_KW * D.pilot.Pr_vmax} pierdere={D.pilot.pp} p={pB} oCaldura={prog(f, K7 + 88, K7 + 104)} o={oBanda} rRoata={RR} oEtichete={o('motor')} t={f / 30} />
					<Text x={BT + 0.04 * H} y={BY7 + 0.045 * H + 0.13 * H} vers o={o('pierderi')} unitate="%">
						{`pierderi ${ro(D.pilot.pp * 100, 0)}`}
					</Text>
				</>
			}
			html={
				<>
					<InLume x={FORM8[0]} y={FORM8[1]} ax={0} o={o('formN')}>
						<Formula
							termeni={scrie(f, [
								['P_n', B8 + 25, 'ord'],
								['=', B8 + 25, 'rel'],
								['P_r', B8 + 10, 'ord'],
								['/', B8 + 10, 'ord'],
								['\\eta_{tr}', B8 + 10, 'ord'],
							])}
						/>
					</InLume>
					<InLume x={ROW8[0]} y={ROW8[1]} ax={0} o={o('randN')}>
						<Formula termeni={randN} marime={T.substitutie} />
					</InLume>
				</>
			}
			ecran={firEl}
		/>
	);
};

// lățimea unui rând (folosită doar ca să nu se suprapună rândurile cu desenul)
export const latimeRand = (t: string[]) => t.reduce((a, x) => a + latime(x), 0);
