// PILOT C — Actul III · „Aderența și P_max” (F01, F02, F03, F04). lant/STORYBOARD.md, Partea 2, revizia 3.
// Pe fir la început: P01, P02, F01 {F_f, F_ra(v)}, F05 {η_tr, P_n}.
// Ies: F_a = 18 488,3 N [NU] → F02; P_max = 518,8 kW → F03; P_ax(a_doc) = 837,8 kW [DA] → F04.
// Fără personaj: fantoma (clasa documentată) pornește cu a_doc; tracțiunea cerută iese din conul de frecare;
// pornirea curată la limită; roata (cuplu, turație), banda de putere; dreptunghiurile F·x pe o secundă.
import React from 'react';
import {BandaPutere, ConFrecare, DreptunghiFx, PunctRezultanta, SCARA, ScaraForte, Stalp} from '../kit/Aparate';
import {claritateSpite, la, profil} from '../kit/Cinematica';
import {Fir, stareFir} from '../kit/Fir';
import {Formula, scrie, texNr} from '../kit/Formula';
import {TitluAct} from '../kit/Grafic';
import {Masina, MASINA, xRezultanta} from '../kit/Masina';
import {Cota, Linie, Paranteza, Sageata, Text} from '../kit/Masura';
import {CAM0, Camera, InLume, laEcran, Scena} from '../kit/Scena';
import {G as GR, H, L, SOL_Y, SUB_SOL, T, W} from '../kit/tema';
import {E, clamp, mix, prog, vizibil} from '../kit/timp';
import {LAT_KW} from './ActPn';
import {D, FIR_INITIAL, JET, PlanCadru, registruText, ro, SageataPlan, tintaTermen} from './comun';

// ——— date (numai din date.json) ———
const A = D.aderenta;
const P = D.pilot;
const R = D.constante.r;
const Va = P.Va;
const FFATA = P.f_fata;
const Fra100 = D.aer.Fra_100;
const Ff = D.tractiune.Ff;
const Fma = A.Ft_doc - Fra100 - Ff; // M·a_doc (segmentul de inerție)

// ——— punerea în scenă (niciodată text) ———
const SC = SCARA.mare; // 10 kN = 0,12H
const PPM_L = 32; // cadrul larg: ≈ 60 m de drum
const PPM = 150; // cadrul mediu
const Y_ROAD = SOL_Y - 0.006 * H;
const START = 0.02 * W; // spatele mașinilor la linia de start (cadrul larg)
const FATA0 = START + MASINA.lungime * PPM_L; // botul la start
const A_PATINARE = 0.85 * A.a; // la patinare roata dă puțin mai puțin decât limita (doar mișcare)
const V_ALUNECARE = 7; // m/s, cât se învârt roțile peste drum la patinare (doar mișcare)

// ——— cronologia (cadre) ———
const G0 = 100; // fantoma pornește (C2)
const C3 = 270;
const K4 = 420; // tăietura spre cadrul mediu (C4)
const C5 = 720;
const C6 = 840;
const C7 = 1200;
const K8 = 1320; // patinarea
const K9 = 1410; // tăietura spre pornirea curată
const L9 = 1440;
const K10 = 1680; // tăietura spre roată
const C11 = 1920;
const C12 = 2100;
const C13 = 2280;
const K14 = 2340; // tăietura spre planul F·x
const C15 = 2520;
const K16 = 2580; // tăietura spre cele două punți
export const ADERENTA_DURATA = 2730;

const PG1 = profil(K4, 0, [{tip: 'stai', pana: G0}, {tip: 'acc', a: A.a_doc, vFinal: Va}, {tip: 'const', pana: K4}]);
const PS = profil(K9 - K8 + 2, 0, [{tip: 'stai', pana: 12}, {tip: 'acc', a: A_PATINARE, vFinal: 40}]);
const PG9 = profil(K10 - K9 + 2, 0, [{tip: 'stai', pana: L9 - K9}, {tip: 'acc', a: A.a_doc, vFinal: Va}, {tip: 'const', pana: K10 - K9 + 2}]);
const PC9 = profil(K10 - K9 + 2, 0, [{tip: 'stai', pana: L9 - K9}, {tip: 'acc', a: A.a, vFinal: Va}, {tip: 'const', pana: K10 - K9 + 2}]);
const F100G1 = G0 + Math.round(A.ta_doc * 30);
const F100G9 = L9 + Math.round(A.ta_doc * 30);
const F100C9 = L9 + Math.round(A.ta * 30);
const POST_DOC = FATA0 + P.d100_doc * PPM_L;
const POST = FATA0 + P.d100 * PPM_L;

// ——— cadrul mediu (C4–C8, C16) ———
const SPB = 0.4 * W - (MASINA.lungime / 2) * PPM;
const XR = SPB + xRezultanta(FFATA) * PPM;
const XS = SPB + MASINA.xSpate * PPM;
const XF = SPB + MASINA.xFata * PPM;
const Y_CM = SOL_Y - MASINA.hCentruMasa * PPM;
const LMA = Fma * SC;
const LAR = Fra100 * SC;
const LFF = Ff * SC;
const LT = A.Ft_doc * SC;
const LG = P.G * SC;
const LFA = A.Fa * SC;
const CON = 1.55 * LG;
const camC6 = (f: number): Camera => {
	const p = prog(f, C6, C6 + 75, E.camera) * (1 - prog(f, K8 - 2, K8));
	return {x: mix(W / 2, XR + 0.08 * W, p), y: mix(H / 2, SOL_Y - 0.13 * H, p), z: mix(1, 1.3, p)};
};
/** din coordonate de ecran în lume (pentru formulele fixe pe ecran în timpul unui push-in) */
const dinEcran = (c: Camera, sx: number, sy: number): [number, number] => [(sx - W / 2) / c.z + c.x, (sy - H / 2) / c.z + c.y];
const FORM_B: [number, number] = [0.6 * W, 0.12 * H];

// ——— roata și banda (C10–C13) ———
const BM = 0.18 * W;
const BT = 0.45 * W;
const BRo = 0.74 * W;
const BY = 0.52 * H;
const RR = 0.1 * H;
const SC_R = (0.135 * H) / A.Fa; // scara forțelor în prim-planul roții (10 kN, cu bară)
const CAM_ROATA: Camera = {x: BRo - 0.09 * H, y: BY + 0.03 * H, z: 2.25};
const camRoata = (f: number): Camera => {
	const p = prog(f, C12, C12 + 50, E.camera);
	return {x: mix(CAM_ROATA.x, W / 2, p), y: mix(CAM_ROATA.y, H / 2, p), z: mix(CAM_ROATA.z, 1, p)};
};
const RAND = (i: number): [number, number] => [0.08 * W, (0.11 + 0.068 * i) * H]; // rânduri fixe pe ecran
const R10 = [texNr(R, 2), '\\cdot', texNr(A.Fa, 1), '=', `${texNr(P.Mr, 1)}\\,\\mathrm{N{\\cdot}m}`];
const R11 = [texNr(Va, 2), '/', texNr(R, 2), '=', `${texNr(P.Omega_r_Va, 2)}\\,\\mathrm{rad/s}`];
const R12 = [texNr(P.Pr / 1000, 1), '/', texNr(P.eta_tr, 2), '=', `${texNr(A.P_max / 1000, 1)}\\,\\mathrm{kW}`];
const R3 = [texNr(Va, 2), '/', texNr(A.ta_doc, 2), '=', `${texNr(A.a_doc, 2)}\\,\\mathrm{m/s^2}`];
const LV = 0.09 * H; // lungimea vitezelor în triunghi (simbolic, egale)

// ——— planul F·x (C14–C15) ———
const X14 = 0.22 * W;
const Y14 = 0.8 * H;
const W14 = 0.5 * W; // V_a, drumul dintr-o secundă la 100 km/h
const H_FA = A.Fa * SC;
const H_FT = A.Ft_doc * SC;
const H_PD = P.F_echiv_Pdoc * SC;

// ——— textele ———
const TX = registruText({
	titlu: [12, 57, 12, 12],
	formA: [C3 + 20, K4 - 6, 10, 4],
	randA: [C3 + 45, K4 - 6, 10, 4],
	scara: [K4 + 20, K8 - 6, 10, 4],
	formT: [K4 + 150, C5, 10, 12],
	nrT: [K4 + 230, C6 + 10, 10, 10],
	inertie: [C5 + 20, C6 + 10, 10, 10],
	gEt: [C6 + 100, C6 + 190, 10, 10],
	formFa: [C6 + 190, C7, 10, 10],
	nrFa: [C6 + 240, C7, 10, 10],
	muNec: [C6 + 300, C7, 10, 10],
	sec9: [F100G9 + 4, K10 - 6, 8, 4],
	sec9c: [F100C9 + 4, K10 - 6, 8, 4],
	form9: [F100C9 + 40, K10 - 6, 10, 4],
	scaraR: [K10 + 70, C12 + 30, 10, 10],
	formMr: [K10 + 90, C11, 10, 10],
	randMr: [K10 + 130, C11, 10, 10],
	formOm: [C11 + 10, C12 + 30, 10, 10],
	randOm: [C11 + 40, C12 + 30, 10, 10],
	formPr: [C12 + 50, K14 - 6, 10, 4],
	formPm: [C12 + 80, K14 - 6, 10, 4],
	randPm: [C12 + 100, K14 - 6, 10, 4],
	p838: [K14 + 95, K16 - 6, 10, 4],
	p871: [K14 + 145, K16 - 6, 10, 4],
	dif: [K14 + 165, K16 - 6, 10, 4],
	punti: [K16 + 70, ADERENTA_DURATA - 16, 10, 10],
	scaraS: [K16 + 20, ADERENTA_DURATA - 16, 10, 10],
});

// ——— jetoanele (cel mult unul în mișcare) ———
/** ținta unui termen dintr-un rând fixat pe ecran (rândurile au mărimea de ecran oricare ar fi zoom-ul) */
const tinta = (row: [number, number], termeni: string[], i: number) => tintaTermen(CAM0, row[0], row[1], termeni, i, T.substitutie);
const pt = (x: number, y: number): [number, number] => [x, y];
const sB = (x: number, y: number) => laEcran(CAM0, x, y);
const sC6 = (f: number, x: number, y: number) => laEcran(camC6(f), x, y);
const sR = (f: number, x: number, y: number) => laEcran(camRoata(f), x, y);
const EV = [
	{tip: 'ridicare' as const, j: 't100', f: F100G1 + 6, spre: pt(POST_DOC, SOL_Y - 0.1 * H), final: 'ramane' as const, pana: K4 - 14},
	{tip: 'ridicare' as const, j: 'Va', f: C3 + 50, spre: tinta(RAND(1), R3, 0), final: 'deschide' as const},
	// C4: săgețile mici, apoi M și a_doc se unesc în M·a
	{tip: 'ridicare' as const, j: 'Fra', f: K4 + 30, spre: sB(SPB + MASINA.presiune[0] * PPM + 0.03 * H, SOL_Y - MASINA.presiune[1] * PPM), final: 'strange' as const},
	{tip: 'ridicare' as const, j: 'Ff', f: K4 + 62, spre: sB(XR - 0.02 * H, Y_ROAD), final: 'strange' as const},
	{tip: 'ridicare' as const, j: 'M', f: K4 + 94, spre: sB(XR + LMA / 2, Y_ROAD - 0.03 * H), final: 'strange' as const},
	{tip: 'ridicare' as const, j: 'adoc', f: K4 + 126, spre: sB(XR + LMA / 2, Y_ROAD - 0.03 * H), final: 'strange' as const},
	// C6: greutatea (M, g), µ_a pe muchia conului
	{tip: 'ridicare' as const, j: 'M', f: C6 + 15, spre: sC6(C6 + 45, XR, Y_CM - LG / 2), final: 'strange' as const},
	{tip: 'ridicare' as const, j: 'g', f: C6 + 50, spre: sC6(C6 + 80, XR, Y_CM - LG / 2), final: 'strange' as const},
	{tip: 'ridicare' as const, j: 'mua', f: C6 + 150, spre: sC6(C6 + 180, XR - Math.sin((P.unghi_mu_a * Math.PI) / 180) * CON * 0.55, SOL_Y - Math.cos((P.unghi_mu_a * Math.PI) / 180) * CON * 0.55), final: 'strange' as const},
	// C7: F_a [NU] → F02
	{tip: 'nastere' as const, j: 'Fa', f: C7 + 10, la: sC6(C7, XR + LFA, SOL_Y - 0.4 * H), coboara: C7 + 60},
	// C10–C11: r, F_a, V_a
	{tip: 'ridicare' as const, j: 'r', f: K10 + 25, spre: sR(K10, BRo - 0.035 * H, BY + RR / 2), final: 'strange' as const},
	{tip: 'ridicare' as const, j: 'Fa', f: K10 + 60, spre: sR(K10, BRo + (A.Fa * SC_R) / 2, BY + RR), final: 'strange' as const},
	{tip: 'ridicare' as const, j: 'Va', f: C11 + 45, spre: tinta(RAND(1), R11, 0), final: 'deschide' as const},
	// C12: η_tr din F05
	{tip: 'ridicare' as const, j: 'eta5', f: C12 + 105, spre: tinta(RAND(2), R12, 2), final: 'deschide' as const},
	// C13: P_max → F03
	{tip: 'nastere' as const, j: 'Pmax', f: C13, la: pt(BM, BY - 0.16 * H), coboara: C13 + 30},
	// C14: P_decl se desface în conturul întrerupt
	{tip: 'ridicare' as const, j: 'Pdecl', f: K14 + 105, spre: pt(X14 + W14 / 2, Y14 - H_PD), final: 'strange' as const},
	// C15: P_ax(a_doc) [DA] → F04
	{tip: 'nastere' as const, j: 'Pax', f: C15, la: pt(X14 + W14 / 2, Y14 - H_FT / 2), coboara: C15 + 30},
];
const fir = (f: number) => stareFir(f, JET, FIR_INITIAL.III, EV);
const DOC = {F02: C7 + 60 + 22, F03: C13 + 30 + 22, F04: C15 + 30 + 22};

const negru = (f: number) => {
	if (f < 20) return 1 - prog(f, 4, 20);
	const cut = (kk: number) => (f < kk ? prog(f, kk - 6, kk) : 1 - prog(f, kk + 8, kk + 14));
	for (const kk of [K4, K8, K9, K10, K14, K16]) if (f > kk - 10 && f < kk + 20) return cut(kk);
	return prog(f, ADERENTA_DURATA - 16, ADERENTA_DURATA - 4);
};

// ——— săgețile ———
type Sg = SageataPlan & {x1: number; y1: number; x2: number; y2: number; p: number; o: number; c?: string; fel?: 'punctat' | 'fantoma'};
const crestere = (f: number, sosire: number) => prog(f, sosire, sosire + 16, E.out);
const sageti = (f: number): Sg[] => {
	const out: Sg[] = [];
	if (f >= K4 && f < K8) {
		const bx = SPB + MASINA.presiune[0] * PPM;
		const by = SOL_Y - MASINA.presiune[1] * PPM;
		const pA = crestere(f, K4 + 60);
		const pF = crestere(f, K4 + 92);
		const pM = crestere(f, K4 + 156);
		// cap la coadă: AER și RULARE se mută în fața lui M·a (întoarse înainte)
		const t = prog(f, K4 + 185, K4 + 210, E.obiect);
		const contopit = prog(f, K4 + 214, K4 + 222);
		const oL = 1 - contopit;
		const oT = f < C7 ? 1 : 1 - prog(f, C7, C7 + 10);
		if (f >= K4 + 60 && oL > 0.001) {
			const [ax, ay] = [mix(bx + LAR, XR + LMA, t), mix(by, Y_ROAD, t)];
			const dir = t < 0.5 ? -1 : 1;
			out.push({id: 'aer', F: Fra100, scara: SC, L: LAR * pA, creste: pA < 1, x1: ax, y1: ay, x2: ax + dir * LAR, y2: ay, p: pA, o: oL});
		}
		if (f >= K4 + 92 && oL > 0.001) {
			const [rx, ry] = [mix(XR, XR + LMA + LAR, t), Y_ROAD];
			const dir = t < 0.5 ? -1 : 1;
			out.push({id: 'rulare', F: Ff, scara: SC, L: LFF * pF, creste: pF < 1, x1: rx, y1: ry, x2: rx + dir * LFF, y2: ry, p: pF, o: oL});
		}
		if (f >= K4 + 156 && oL > 0.001) out.push({id: 'inertie', F: Fma, scara: SC, L: LMA * pM, creste: pM < 1, x1: XR, y1: Y_ROAD, x2: XR + LMA, y2: Y_ROAD, p: pM, o: oL});
		if (contopit > 0) {
			// C6: tracțiunea stă la pată; C7 se stinge (rămân peretele și conul)
			out.push({id: 'tractiune', F: A.Ft_doc, scara: SC, L: LT, x1: XR, y1: Y_ROAD, x2: XR + LT, y2: Y_ROAD, p: 1, o: contopit * oT});
		}
		// C6: greutatea din centrul de masă, apoi reacțiunea normală la punctul rezultantei
		const pG = crestere(f, C6 + 80);
		const oG = f < C6 + 80 ? 0 : 1 - 0.75 * prog(f, C6 + 120, C6 + 135);
		if (f >= C6 + 80 && f < C7 + 10) out.push({id: 'greutate', F: P.G, scara: SC, L: LG * pG, creste: pG < 1, x1: XR, y1: Y_CM - LG, x2: XR, y2: Y_CM, p: pG, o: oG * oT, c: L.linie2});
		const pN = crestere(f, C6 + 120);
		if (f >= C6 + 120 && f < C7 + 10) out.push({id: 'normala', F: P.G, scara: SC, L: LG * pN, creste: pN < 1, x1: XR, y1: SOL_Y, x2: XR, y2: SOL_Y - LG, p: pN, o: oT});
		const pD = prog(f, C6 + 205, C6 + 225);
		if (f >= C6 + 205 && f < C7 + 10) out.push({id: 'ceruta', F: Math.hypot(A.Ft_doc, P.G), scara: SC, L: Math.hypot(LT, LG) * pD, creste: pD < 1, x1: XR, y1: SOL_Y, x2: XR + LT, y2: SOL_Y - LG, p: pD, o: oT, fel: 'punctat', c: L.linie2});
	}
	if (f >= K10 && f < C12 + 40) {
		const pFa = crestere(f, K10 + 90);
		if (f >= K10 + 90) out.push({id: 'aderenta', F: A.Fa, scara: SC_R, L: A.Fa * SC_R * pFa, creste: pFa < 1, x1: BRo, y1: BY + RR, x2: BRo + A.Fa * SC_R, y2: BY + RR, p: pFa, o: 1 - prog(f, C12, C12 + 30)});
	}
	if (f >= K16) {
		const o = vizibil(f, K16 + 40, ADERENTA_DURATA - 16, 12, 10);
		const fs = 1 - FFATA;
		if (o > 0) {
			out.push({id: 'spate', F: A.Fa * fs, scara: SC, L: A.Fa * fs * SC, x1: XS, y1: Y_ROAD, x2: XS + A.Fa * fs * SC, y2: Y_ROAD, p: prog(f, K16 + 40, K16 + 56, E.out), o, creste: f < K16 + 56});
			out.push({id: 'fata', F: A.Fa * FFATA, scara: SC, L: A.Fa * FFATA * SC, x1: XF, y1: Y_ROAD, x2: XF + A.Fa * FFATA * SC, y2: Y_ROAD, p: prog(f, K16 + 50, K16 + 66, E.out), o, creste: f < K16 + 66});
		}
	}
	return out;
};

const camera = (f: number): Camera => (f >= K10 && f < K14 ? camRoata(f) : f >= C6 && f < K8 ? camC6(f) : CAM0);

// ——— patinarea (C8): unghiul roților integrat din viteza periferică ———
const alunecare = (g: number) => V_ALUNECARE * prog(g, 12, 22);
const UNGHI_S = (() => {
	const n = K9 - K8 + 2;
	const u = new Float64Array(n + 1);
	for (let i = 1; i <= n; i++) u[i] = u[i - 1] + (la(PS.v, i) + alunecare(i)) / R / 30;
	return u;
})();

export const planAderenta = (f: number): PlanCadru => {
	const st = fir(f);
	const obiecte: Record<string, number> = {};
	const masini: NonNullable<PlanCadru['masini']> = [];
	if (f < K4 - 8) masini.push({id: 'fantoma1', x: la(PG1.x, f), v: la(PG1.v, f), a: la(PG1.a, f), unghi: la(PG1.x, f) / R, r: R, aMax: A.a_doc});
	if (f >= K8 + 9 && f < K9 - 8) {
		const g = f - K8;
		masini.push({id: 'patinare', x: la(PS.x, g), v: la(PS.v, g), a: la(PS.a, g), unghi: la(UNGHI_S, g), r: R, aMax: A.a, patinare: true});
	}
	if (f >= K9 + 9 && f < K10 - 8) {
		const g = f - K9;
		masini.push({id: 'fantoma9', x: la(PG9.x, g), v: la(PG9.v, g), a: la(PG9.a, g), unghi: la(PG9.x, g) / R, r: R, aMax: A.a_doc});
		masini.push({id: 'masina9', x: la(PC9.x, g), v: la(PC9.v, g), a: la(PC9.a, g), unghi: la(PC9.x, g) / R, r: R, aMax: A.a});
		obiecte.masina9 = START + la(PC9.x, g) * PPM_L;
	}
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

/** Paranteză verticală mică (între două contururi), deschisă spre dreapta. */
const ParantezaV: React.FC<{x: number; y1: number; y2: number; o: number}> = ({x, y1, y2, o}) => {
	if (o <= 0.001) return null;
	const h = 0.008 * H;
	const ym = (y1 + y2) / 2;
	return <path d={`M${x + h},${y1} l${-h},0 L${x},${ym - h / 2} l${-h},${h / 2} l${h},${h / 2} L${x},${y2} l${h},0`} fill="none" stroke={L.linie2} strokeWidth={GR.cota} opacity={o} vectorEffect="non-scaling-stroke" />;
};

export const ActAderenta: React.FC<{f: number}> = ({f}) => {
	const cam = camera(f);
	const st = fir(f);
	const o = (id: Parameters<typeof TX.o>[0]) => TX.o(id, f);
	const sg = sageti(f);
	const curent = f < DOC.F02 ? 'F02' : f < DOC.F03 ? 'F03' : f < DOC.F04 ? 'F04' : undefined;
	const stari: Record<string, 'trecut' | 'jumatate'> = {F05: 'trecut', F01: f >= DOC.F04 ? 'trecut' : 'jumatate'};
	if (f >= DOC.F02) stari.F02 = 'trecut';
	if (f >= DOC.F03) stari.F03 = 'trecut';
	if (f >= DOC.F04) stari.F04 = 'trecut';
	const pIes = prog(f, ADERENTA_DURATA - 60, ADERENTA_DURATA - 44);
	const firEl = <Fir stare={st} defs={JET} curent={curent} stari={stari} inainte={[{din: 'F02', p: pIes}, {din: 'F03', p: pIes}]} />;
	const sag = sg.map((s) => <Sageata key={s.id} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} p={s.p} o={s.o} culoare={s.c} punctat={s.fel === 'punctat'} />);
	const formulaEcran = (c: Camera, row: [number, number], termeni: Parameters<typeof Formula>[0]['termeni'], ox: number, marime?: number) => {
		const [wx, wy] = dinEcran(c, row[0], row[1]);
		return (
			<InLume x={wx} y={wy} ax={0} o={ox} scala={1 / c.z}>
				<Formula termeni={termeni} marime={marime} />
			</InLume>
		);
	};

	// ——— C1–C3: cadrul larg, fantoma ———
	if (f < K4) {
		const xG = la(PG1.x, f);
		const oG = f < C3 ? 1 - prog(f, F100G1 + 40, F100G1 + 52) : vizibil(f, C3, Infinity, 12, 0);
		const xGh = f < C3 ? START + xG * PPM_L : START;
		return (
			<Scena
				cam={CAM0}
				drum={{ppm: PPM_L, origine: FATA0, deriva: 0, v: 0, ticuri: 10}}
				negru={negru(f)}
				lume={
					<>
						<Masina x0={START} y0={SOL_Y} ppm={PPM_L} r={R} sarcinaFata={FFATA} />
						<Masina x0={xGh} y0={SOL_Y} ppm={PPM_L} r={R} unghi={f < C3 ? xG / R : 0} v={f < C3 ? la(PG1.v, f) : 0} fantoma o={oG} />
						<Stalp x={POST_DOC} y={SOL_Y} fantoma p={prog(f, F100G1, F100G1 + 8, E.out)} o={1 - prog(f, K4 - 8, K4)} />
					</>
				}
				html={
					<>
						{formulaEcran(
							CAM0,
							RAND(0),
							scrie(f, [
								['a', C3 + 50, 'ord'],
								['=', C3 + 50, 'rel'],
								['V_a', C3 + 20, 'ord'],
								['/', C3 + 20, 'ord'],
								['t_{0\\text{–}100}', C3 + 20, 'ord'],
							]),
							o('formA'),
						)}
						{formulaEcran(
							CAM0,
							RAND(1),
							scrie(f, [
								[R3[0], C3 + 83, 'ord', C3 + 45],
								[R3[1], C3 + 45, 'ord'],
								[R3[2], C3 + 45, 'ord'],
								[R3[3], C3 + 100, 'rel'],
								[R3[4], C3 + 100, 'ord'],
							]),
							o('randA'),
							T.substitutie,
						)}
					</>
				}
				ecran={firEl}
				deasupra={<TitluAct titlu="Actul III · Aderența" oTitlu={o('titlu')} y={0.2} />}
			/>
		);
	}

	// ——— C4–C7: cadrul mediu, forțele la pornire ———
	if (f < K8) {
		const sc = mix(SCARA.medie, SC, prog(f, K4 + 25, K4 + 45, E.inOut));
		const kN = f < K4 + 46 ? 1 : 10;
		const oCota = vizibil(f, K4 + 222, C6 + 10, 12, 10);
		const oCon = vizibil(f, C6 + 165, K8 - 6, 14, 4);
		const oPerete = vizibil(f, C6 + 240, K8 - 6, 10, 4);
		const radiografie = prog(f, C6 + 70, C6 + 85);
		const formT = scrie(f, [
			['F_t', K4 + 210, 'ord'],
			['=', K4 + 210, 'rel'],
			['M{\\cdot}a', K4 + 150, 'ord'],
			['+', K4 + 175, 'bin'],
			['F_{ra}', K4 + 175, 'ord'],
			['+', K4 + 190, 'bin'],
			['F_f', K4 + 190, 'ord'],
		]);
		const formFa = scrie(f, [
			['F_a', C6 + 225, 'ord'],
			['=', C6 + 225, 'rel'],
			['\\mu_a', C6 + 190, 'ord'],
			['\\cdot', C6 + 205, 'bin'],
			['M', C6 + 205, 'ord'],
			['\\cdot', C6 + 205, 'bin'],
			['g', C6 + 205, 'ord'],
		]);
		return (
			<Scena
				cam={cam}
				drum={{ppm: PPM, origine: XF, deriva: 0, v: 0}}
				negru={negru(f)}
				lume={
					<>
						<ScaraForte x={dinEcran(cam, 0.04 * W, 0)[0]} y={dinEcran(cam, 0, SOL_Y - 0.05 * H)[1]} pxN={sc} kN={kN} o={o('scara')} />
						<ConFrecare id="conC6" x={XR} y={SOL_Y} unghi={P.unghi_mu_a} lungime={CON} o={oCon} p={prog(f, C6 + 165, C6 + 190, E.inOut)} />
						<Masina x0={SPB} y0={SOL_Y} ppm={PPM} r={R} sarcinaFata={FFATA} umplere={1 - 0.85 * radiografie} />
						<PunctRezultanta x={XR} y={SOL_Y} xSpate={XS} xFata={XF} o={0.9 * vizibil(f, K4 + 20, K8 - 6, 10, 4)} />
						{sag}
						{/* peretele: limita F_a pe linia solului */}
						<Linie x1={XR + LFA} y1={SOL_Y + 0.004 * H} x2={XR + LFA} y2={SOL_Y - 0.06 * H} culoare={L.linie} w={GR.contur} o={oPerete} p={prog(f, C6 + 240, C6 + 252)} />
						<Linie x1={XR + LFA} y1={Y_ROAD + 6} x2={XR + LFA} y2={SUB_SOL - 0.045 * H} culoare={L.linie3} dash="3 4" o={o('nrFa')} />
						<Text x={XR + LFA} y={SUB_SOL - 0.025 * H} ancora="middle" o={o('nrFa')} unitate="N">
							{ro(A.Fa, 1)}
						</Text>
						{/* cota tracțiunii cerute și paranteza inerției */}
						<Linie x1={XR} y1={Y_ROAD + 6} x2={XR} y2={SUB_SOL + 8} culoare={L.linie3} dash="3 4" o={oCota} />
						<Linie x1={XR + LT} y1={Y_ROAD + 6} x2={XR + LT} y2={SUB_SOL + 8} culoare={L.linie3} dash="3 4" o={oCota} />
						<Cota x1={XR} y1={SUB_SOL} x2={XR + LT} y2={SUB_SOL} o={oCota} p={prog(f, K4 + 222, K4 + 236)} />
						<Text x={XR + LT / 2} y={SUB_SOL + 0.03 * H} ancora="middle" o={o('nrT')} unitate="N">
							{ro(A.Ft_doc, 1)}
						</Text>
						<Paranteza x1={XR} x2={XR + LMA} y={SUB_SOL + 0.058 * H} sus={false} o={o('inertie')} p={prog(f, C5 + 10, C5 + 24)} />
						<Text x={XR + LT + 0.014 * H} y={SUB_SOL + 0.064 * H} vers o={o('inertie')} unitate="%">
							{`inerție ${ro(P.cota_inertie * 100, 0)}`}
						</Text>
						<Text x={XR + 0.012 * H} y={Y_CM - LG} o={o('gEt')} unitate="N">
							{`G = ${ro(P.G, 0)}`}
						</Text>
						<Text x={XR + LT + 0.014 * H} y={SOL_Y - LG - 0.012 * H} o={o('muNec')} culoare={L.linie2} marime={T.numar * 0.9}>
							{`µ necesar ${ro(A.mu_necesar, 3)}`}
						</Text>
					</>
				}
				html={
					<>
						{formulaEcran(cam, FORM_B, formT, o('formT'))}
						{formulaEcran(cam, FORM_B, formFa, o('formFa'))}
					</>
				}
				ecran={firEl}
			/>
		);
	}

	// ——— C8: patinarea (urmărire: drumul curge cu v, roțile mai repede) ———
	if (f < K9) {
		const g = f - K8;
		const xC = la(PS.x, g);
		const v = la(PS.v, g);
		const u = la(UNGHI_S, g);
		const vp = v + alunecare(g);
		const x0 = 0.4 * W - (MASINA.lungime / 2) * PPM;
		const urma = (xRoata: number) => {
			const xStart = x0 + (xRoata + la(PS.x, 12) - xC) * PPM; // urma începe unde a început alunecarea
			const xNow = x0 + xRoata * PPM;
			return g > 12 ? <line x1={Math.max(-10, xStart)} x2={xNow} y1={SOL_Y + 0.003 * H} y2={SOL_Y + 0.003 * H} stroke="#1d1d1f" strokeWidth={0.008 * H} opacity={0.85} /> : null;
		};
		return (
			<Scena
				cam={CAM0}
				drum={{ppm: PPM, origine: 0, deriva: xC, v}}
				negru={negru(f)}
				lume={
					<>
						{urma(MASINA.xSpate)}
						{urma(MASINA.xFata)}
						<Masina x0={x0} y0={SOL_Y} ppm={PPM} r={R} v={v} sarcinaFata={FFATA} unghiRoti={{spate: u, fata: u, vSpate: vp, vFata: vp}} tangaj={(0.8 * la(PS.a, g)) / A.a} />
					</>
				}
				ecran={firEl}
			/>
		);
	}

	// ——— C9: pornirea curată la limită, fantoma alături ———
	if (f < K10) {
		const g = f - K9;
		const xc = la(PC9.x, g);
		const xg = la(PG9.x, g);
		const form9 = scrie(f, [
			['a', F100C9 + 70, 'ord'],
			['=', F100C9 + 70, 'rel'],
			['(F_a - F_{ra} - F_f)', F100C9 + 40, 'ord'],
			['/', F100C9 + 55, 'ord'],
			['M', F100C9 + 55, 'ord'],
			['=', F100C9 + 90, 'rel'],
			[`${texNr(A.a, 2)}\\,\\mathrm{m/s^2}`, F100C9 + 90, 'ord'],
		]);
		return (
			<Scena
				cam={CAM0}
				drum={{ppm: PPM_L, origine: FATA0, deriva: 0, v: 0, ticuri: 10}}
				negru={negru(f)}
				lume={
					<>
						<Masina x0={START + xg * PPM_L} y0={SOL_Y} ppm={PPM_L} r={R} unghi={xg / R} v={la(PG9.v, g)} fantoma />
						<Masina x0={START + xc * PPM_L} y0={SOL_Y} ppm={PPM_L} r={R} unghi={xc / R} v={la(PC9.v, g)} sarcinaFata={FFATA} tangaj={(0.8 * la(PC9.a, g)) / A.a} />
						<Stalp x={POST_DOC} y={SOL_Y} fantoma p={prog(f, F100G9, F100G9 + 8, E.out)} o={1 - prog(f, K10 - 8, K10)} />
						<Stalp x={POST} y={SOL_Y} p={prog(f, F100C9, F100C9 + 8, E.out)} o={1 - prog(f, K10 - 8, K10)} />
						<Text x={POST_DOC} y={SOL_Y - 0.075 * H} ancora="middle" o={o('sec9') * 0.7} unitate="s" culoare={L.linie2}>
							{ro(A.ta_doc, 2)}
						</Text>
						<Text x={POST} y={SOL_Y - 0.075 * H} ancora="end" o={o('sec9c')} unitate="s">
							{ro(A.ta, 2)}
						</Text>
					</>
				}
				html={formulaEcran(CAM0, [0.3 * W, 0.25 * H], form9, o('form9'))}
				ecran={firEl}
			/>
		);
	}

	// ——— C10–C13: roata, cuplul, turația, banda de putere ———
	if (f < K14) {
		const rul = f >= C11 + 20;
		const tR = Math.max(0, f - (C11 + 20)) / 30;
		const vR = rul ? Va * prog(f, C11 + 20, C11 + 35) : 0;
		const unghi = rul ? (Va * tR) / R : 0;
		const pB = prog(f, C12 + 55, C12 + 105, E.inOut);
		const oTri = vizibil(f, C11 + 25, C12 + 20, 12, 12);
		const oCuplu = vizibil(f, K10 + 110, C12 + 20, 12, 12);
		const arc = (() => {
			const rr = RR * 0.42;
			const a0 = -Math.PI * 0.95;
			const a1 = -Math.PI * 0.35;
			const p0 = [BRo + rr * Math.cos(a0), BY + rr * Math.sin(a0)];
			const p1 = [BRo + rr * Math.cos(a1), BY + rr * Math.sin(a1)];
			const hd = 0.01 * H;
			return (
				<g opacity={oCuplu} fill="none" stroke={L.linie2} strokeWidth={GR.cota} vectorEffect="non-scaling-stroke">
					<path d={`M${p0[0]},${p0[1]} A${rr},${rr} 0 0 1 ${p1[0]},${p1[1]}`} vectorEffect="non-scaling-stroke" />
					<path d={`M${p1[0] - hd},${p1[1] - hd * 0.2} L${p1[0]},${p1[1]} L${p1[0] - hd * 0.3},${p1[1] - hd}`} vectorEffect="non-scaling-stroke" />
				</g>
			);
		})();
		return (
			<Scena
				cam={cam}
				sol={false}
				negru={negru(f)}
				lume={
					<>
						<BandaPutere xMotor={BM} xTrans={BT} xRoata={BRo} y={BY} latimeRoata={LAT_KW * P.Pr} pierdere={P.pp} p={pB} oCaldura={prog(f, C12 + 95, C12 + 110)} o={vizibil(f, C12 + 30, K14 - 6, 12, 4)} rRoata={RR} />
						{/* prim-planul roții (aceeași roată, înainte ca banda să apară) */}
						<g opacity={1 - prog(f, C12 + 30, C12 + 42)}>
							<Linie x1={BRo - 1.6 * RR} y1={BY + RR} x2={BRo + 2.2 * RR} y2={BY + RR} culoare={L.linie2} />
							<RoataMare x={BRo} y={BY} r={RR} unghi={unghi} v={vR} />
						</g>
						<ScaraForte x={BRo - 1.5 * RR} y={BY + RR + 0.05 * H} pxN={SC_R} kN={10} o={o('scaraR')} />
						<Cota x1={BRo - 0.035 * H} y1={BY} x2={BRo - 0.035 * H} y2={BY + RR} o={vizibil(f, K10 + 55, C12 + 20, 10, 12)} p={prog(f, K10 + 55, K10 + 68)} />
						{arc}
						{sag}
						<g opacity={oTri}>
							<Sageata x1={BRo} y1={BY} x2={BRo + LV} y2={BY} culoare={L.linie2} />
							<Sageata x1={BRo} y1={BY + RR} x2={BRo - LV} y2={BY + RR} culoare={L.linie2} />
							<Linie x1={BRo - LV} y1={BY + RR} x2={BRo + LV} y2={BY} culoare={L.linie3} dash="3 4" />
						</g>
					</>
				}
				html={
					<>
						{formulaEcran(cam, RAND(0), scrie(f, [['M_r', K10 + 115, 'ord'], ['=', K10 + 115, 'rel'], ['r', K10 + 90, 'ord'], ['\\cdot', K10 + 90, 'bin'], ['F_a', K10 + 90, 'ord']]), o('formMr'))}
						{formulaEcran(cam, RAND(1), scrie(f, [[R10[0], K10 + 130, 'ord'], [R10[1], K10 + 130, 'bin'], [R10[2], K10 + 145, 'ord'], [R10[3], K10 + 165, 'rel'], [R10[4], K10 + 165, 'ord']]), o('randMr'), T.substitutie)}
						{formulaEcran(cam, RAND(0), scrie(f, [['\\Omega_r', C11 + 25, 'ord'], ['=', C11 + 25, 'rel'], ['V_a', C11 + 10, 'ord'], ['/', C11 + 10, 'ord'], ['r', C11 + 10, 'ord']]), o('formOm'))}
						{formulaEcran(cam, RAND(1), scrie(f, [[R11[0], C11 + 78, 'ord', C11 + 40], [R11[1], C11 + 40, 'ord'], [R11[2], C11 + 40, 'ord'], [R11[3], C11 + 95, 'rel'], [R11[4], C11 + 95, 'ord']]), o('randOm'), T.substitutie)}
						{formulaEcran(
							cam,
							RAND(0),
							scrie(f, [
								['P_r', C12 + 50, 'ord'],
								['=', C12 + 50, 'rel'],
								['M_r', C12 + 50, 'ord'],
								['\\cdot', C12 + 50, 'bin'],
								['\\Omega_r', C12 + 50, 'ord'],
								['=', C12 + 62, 'rel'],
								[`${texNr(P.Pr / 1000, 1)}\\,\\mathrm{kW}`, C12 + 62, 'ord'],
							]),
							o('formPr'),
						)}
						{formulaEcran(cam, RAND(1), scrie(f, [['P_{max}', C12 + 95, 'ord'], ['=', C12 + 95, 'rel'], ['P_r', C12 + 80, 'ord'], ['/', C12 + 80, 'ord'], ['\\eta_{tr}', C12 + 80, 'ord']]), o('formPm'))}
						{formulaEcran(cam, RAND(2), scrie(f, [[R12[0], C12 + 100, 'ord'], [R12[1], C12 + 100, 'ord'], [R12[2], C12 + 138, 'ord', C12 + 100], [R12[3], C12 + 155, 'rel'], [R12[4], C12 + 155, 'ord']]), o('randPm'), T.substitutie)}
					</>
				}
				ecran={firEl}
			/>
		);
	}

	// ——— C14–C15: planul F·x pe o secundă la 100 km/h ———
	if (f < K16) {
		const pPl = clamp((f - (K14 + 30)) / 30); // 1 s de timp real
		const oAx = vizibil(f, K14 + 15, K16 - 6, 10, 4);
		return (
			<Scena
				cam={CAM0}
				sol={false}
				negru={negru(f)}
				lume={
					<>
						<Linie x1={X14 - 0.02 * W} y1={Y14} x2={X14 + W14 + 0.1 * W} y2={Y14} culoare={L.linie3} o={oAx} p={prog(f, K14 + 15, K14 + 30)} />
						<DreptunghiFx x={X14} y={Y14} w={W14} h={H_FA} p={pPl} o={oAx} />
						<DreptunghiFx x={X14} y={Y14} w={W14} h={H_FT} mod="punctat" p={prog(f, K14 + 70, K14 + 90, E.inOut)} o={oAx} />
						<DreptunghiFx x={X14} y={Y14} w={W14} h={H_PD} mod="intrerupt" p={prog(f, K14 + 135, K14 + 150, E.inOut)} o={oAx} />
						<Linie x1={X14} y1={Y14} x2={X14} y2={Y14 - mix(mix(H_FA, H_FT, prog(f, K14 + 70, K14 + 80)), H_PD, prog(f, K14 + 135, K14 + 145))} culoare={L.linie} o={oAx * prog(f, K14 + 30, K14 + 34)} />
						<Cota x1={X14} y1={Y14 + 0.035 * H} x2={X14 + W14} y2={Y14 + 0.035 * H} o={oAx} p={prog(f, K14 + 62, K14 + 75)} />
						<Text x={X14 + W14 + 0.014 * H} y={Y14 - H_FT + 0.016 * H} o={o('p838')} unitate="kW">
							{ro(A.P_fara_aderenta / 1000, 1)}
						</Text>
						<Text x={X14 + W14 / 2} y={Y14 - H_PD - 0.03 * H} ancora="middle" o={o('p871')} unitate="kW">
							{ro(D.vehicul.P_doc / 1000, 1)}
						</Text>
						<ParantezaV x={X14 - 0.012 * H} y1={Y14 - H_PD} y2={Y14 - H_FT} o={o('dif')} />
						<Text x={X14 - 0.03 * H} y={Y14 - (H_PD + H_FT) / 2} ancora="end" o={o('dif')} unitate="%">
							{ro(P.dif_P_doc * 100, 1)}
						</Text>
					</>
				}
				ecran={firEl}
			/>
		);
	}

	// ——— C16: ambele punți trag ———
	const pS = prog(f, K16 + 20, K16 + 40, E.obiect);
	const fs = 1 - FFATA;
	const oC = vizibil(f, K16 + 35, ADERENTA_DURATA - 16, 12, 10);
	return (
		<Scena
			cam={CAM0}
			drum={{ppm: PPM, origine: XF, deriva: 0, v: 0}}
			negru={negru(f)}
			lume={
				<>
					<ScaraForte x={0.04 * W} y={SOL_Y - 0.05 * H} pxN={SC} kN={10} o={o('scaraS')} />
					<ConFrecare id="conS" x={XS} y={SOL_Y} unghi={P.unghi_mu_a} lungime={CON * fs} o={oC} p={prog(f, K16 + 35, K16 + 55, E.inOut)} />
					<ConFrecare id="conF" x={XF} y={SOL_Y} unghi={P.unghi_mu_a} lungime={CON * FFATA} o={oC} p={prog(f, K16 + 40, K16 + 60, E.inOut)} />
					<Masina x0={SPB} y0={SOL_Y} ppm={PPM} r={R} sarcinaFata={FFATA} umplere={0.15} />
					<PunctRezultanta x={XR} y={SOL_Y} xSpate={XS} xFata={XF} o={0.9 * vizibil(f, K16 + 12, K16 + 30, 8, 8)} />
					<PunctRezultanta x={mix(XR, XS, pS)} y={SOL_Y} xSpate={XS} xFata={XS} o={0.9 * prog(f, K16 + 20, K16 + 30) * (1 - prog(f, ADERENTA_DURATA - 16, ADERENTA_DURATA - 6))} />
					<PunctRezultanta x={mix(XR, XF, pS)} y={SOL_Y} xSpate={XF} xFata={XF} o={0.9 * prog(f, K16 + 20, K16 + 30) * (1 - prog(f, ADERENTA_DURATA - 16, ADERENTA_DURATA - 6))} />
					{sag}
					<Linie x1={XS + A.Fa * fs * SC} y1={SOL_Y + 0.004 * H} x2={XS + A.Fa * fs * SC} y2={SOL_Y - 0.045 * H} culoare={L.linie} w={GR.contur} o={oC} />
					<Linie x1={XF + A.Fa * FFATA * SC} y1={SOL_Y + 0.004 * H} x2={XF + A.Fa * FFATA * SC} y2={SOL_Y - 0.035 * H} culoare={L.linie} w={GR.contur} o={oC} />
					<Text x={0.4 * W} y={SOL_Y - 0.33 * H} ancora="middle" vers o={o('punti')}>
						ambele punți trag
					</Text>
				</>
			}
			ecran={firEl}
		/>
	);
};

/** Roata în prim-plan: anvelopa, janta, butucul și cinci spițe (se topesc în disc după prag, ca la mașină). */
const RoataMare: React.FC<{x: number; y: number; r: number; unghi: number; v: number}> = ({x, y, r, unghi, v}) => {
	const cl = claritateSpite(v, R); // pragul de aliasing al spițelor (STIL §7.2), ca la mașină
	const sp: React.ReactNode[] = [];
	for (let i = 0; i < 5; i++) {
		const a = unghi + (i * 2 * Math.PI) / 5;
		sp.push(<line key={i} x1={x + 0.14 * r * Math.cos(a)} y1={y + 0.14 * r * Math.sin(a)} x2={x + 0.64 * r * Math.cos(a)} y2={y + 0.64 * r * Math.sin(a)} stroke={L.linie2} strokeWidth={GR.cota} vectorEffect="non-scaling-stroke" opacity={cl} />);
	}
	return (
		<g>
			<circle cx={x} cy={y} r={r} fill={L.umplere} stroke={L.linie} strokeWidth={GR.contur} vectorEffect="non-scaling-stroke" />
			<circle cx={x} cy={y} r={0.67 * r} fill="none" stroke={L.linie2} strokeWidth={GR.cota} vectorEffect="non-scaling-stroke" />
			<circle cx={x} cy={y} r={0.13 * r} fill="none" stroke={L.linie2} strokeWidth={GR.cota} vectorEffect="non-scaling-stroke" />
			{sp}
			{cl < 1
				? [0.52, 0.4, 0.28].map((k) => <circle key={k} cx={x} cy={y} r={k * r} fill="none" stroke={L.linie2} strokeWidth={GR.cota} vectorEffect="non-scaling-stroke" opacity={(1 - cl) * 0.4} />)
				: null}
		</g>
	);
};
