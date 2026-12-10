// PILOT C — Actul III · „Aderența și P_max” (F01, F02, F03, F04). lant/STORYBOARD.md, Partea 2, revizia 4.
// Pe fir la început: P01, P02, F01 {F_f, F_ra(v)}, F05 {η_tr, P_n}.
// Ies: F_t(a_doc) → F01; F_a = 18 488,3 N → F02; P_max = 518,8 kW → F03; P_ax(a_doc) = 837,8 kW → F04.
// Fără personaj: fantoma (clasa documentată) pornește cu a_doc, camera o urmărește; tracțiunea cerută; greutatea,
// aderența și µ necesar pe rânduri închise; pornirea curată la limită; roata (cuplu, turație), banda de putere;
// planul F·x la scara comună cu actul II.
import React from 'react';
import {AxeFx, BandaPutere, ConFrecare, DreptunghiFx, FX, PunctRezultanta, SCARA, ScaraForte, Stalp} from '../kit/Aparate';
import {claritateSpite, la, profil} from '../kit/Cinematica';
import {Fir, opacitateFir, stareFir} from '../kit/Fir';
import {Formula, scrie, texNr} from '../kit/Formula';
import {TitluAct} from '../kit/Grafic';
import {Masina, MASINA, xRezultanta} from '../kit/Masina';
import {Cota, Linie, Paranteza, Sageata, Text} from '../kit/Masura';
import {CAM0, Camera, InLume, laEcran, Scena} from '../kit/Scena';
import {FORM_Y, G as GR, H, L, RAND_PAS, SOL_Y, SUB_SOL, T, W} from '../kit/tema';
import {E, clamp, mix, prog, vizibil} from '../kit/timp';
import {LAT_KW} from './ActPn';
import {D, FIR_INITIAL, JET, negruAct, panaLa, PlanCadru, rand, registruText, ro, SageataPlan, tintaTermen} from './comun';

// ——— date (numai din date.json) ———
const A = D.aderenta;
const P = D.pilot;
const R = D.constante.r;
const M = D.vehicul.M;
const g0 = D.constante.g;
const MU = D.constante.mu_a;
const Va = P.Va;
const FFATA = P.f_fata; // repartiția la pornire (dinamică)
const FSTATIC = P.f_static; // repartiția statică: abscisa centrului de masă
const Fra100 = D.aer.Fra_100;
const Ff = D.tractiune.Ff;
const Fma = A.Ft_doc - Fra100 - Ff; // M·a_doc (segmentul de inerție)

// ——— punerea în scenă (niciodată text) ———
const SC = SCARA.mare; // 10 kN = 0,12H
const PPM_L = 60; // cursa: mașina ≈ 300 px, camera o urmărește
const PPM = 150; // cadrul mediu
const Y_ROAD = SOL_Y - 0.006 * H;
const X_MAS = 0.28 * W; // centrul mașinii pe ecran la pornire
const START = X_MAS - (MASINA.lungime / 2) * PPM_L; // spatele mașinilor la linia de start
const FATA0 = START + MASINA.lungime * PPM_L; // botul la start
const X_STALP = 0.75 * W; // unde stă stâlpul pe ecran când camera s-a oprit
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
const K9 = 1410; // tăietura spre pornirea curată: întâi formula accelerației
const L9 = K9 + 235; // pornirea
const F100G9 = L9 + Math.round(A.ta_doc * 30);
const F100C9 = L9 + Math.round(A.ta * 30);
const K10 = F100C9 + 150; // tăietura spre roată
const C11 = K10 + 240;
const C12 = C11 + 180;
const C13 = C12 + 180;
const K14 = C13 + 60; // tăietura spre planul F·x
const K16 = K14 + 420; // tăietura spre cele două punți
export const ADERENTA_DURATA = K16 + 150;

const PG1 = profil(K4, 0, [{tip: 'stai', pana: G0}, {tip: 'acc', a: A.a_doc, vFinal: Va}, {tip: 'const', pana: K4}]);
const PS = profil(K9 - K8 + 2, 0, [{tip: 'stai', pana: 12}, {tip: 'acc', a: A_PATINARE, vFinal: 40}]);
const N9 = K10 - K9 + 2;
const PG9 = profil(N9, 0, [{tip: 'stai', pana: L9 - K9}, {tip: 'acc', a: A.a_doc, vFinal: Va}, {tip: 'const', pana: N9}]);
const PC9 = profil(N9, 0, [{tip: 'stai', pana: L9 - K9}, {tip: 'acc', a: A.a, vFinal: Va}, {tip: 'const', pana: N9}]);
const F100G1 = G0 + Math.round(A.ta_doc * 30);
const POST_DOC = FATA0 + P.d100_doc * PPM_L;
const POST = FATA0 + P.d100 * PPM_L;

/**
 * Camera de urmărire: s (m) e drumul „văzut”; centrul mașinii stă pe ecran la X_MAS + (x − s)·ppm. s urmează
 * mașina printr-un arc critic amortizat (ω = 6 rad/s: întârzie cu ≈ 2v/ω la viteză), iar ținta se oprește în
 * dreptul stâlpului, așa că oprirea camerei e lină, fără depășire, cu stâlpul la X_STALP.
 */
const urmarire = (x: Float64Array, n: number, dStalp: number) => {
	const sMax = dStalp - (X_STALP - X_MAS - (MASINA.lungime / 2) * PPM_L) / PPM_L;
	const s = new Float64Array(n + 1);
	const sv = new Float64Array(n + 1);
	const w = 6;
	const dt = 1 / 30 / 20;
	let p = 0;
	let v = 0;
	for (let i = 1; i <= n; i++) {
		const tg = Math.min(x[Math.min(i, x.length - 1)], sMax);
		for (let k = 0; k < 20; k++) {
			v += (w * w * (tg - p) - 2 * w * v) * dt;
			p += v * dt;
		}
		s[i] = p;
		sv[i] = v;
	}
	return {s, sv};
};
const U1 = urmarire(PG1.x, K4, P.d100_doc);
const U9 = urmarire(PC9.x, N9, P.d100);
const camCursa = (s: number): Camera => ({x: W / 2 + s * PPM_L, y: H / 2, z: 1});
/** primul cadru (relativ) în care x ≥ prag */
const cadruX = (x: Float64Array, prag: number) => {
	for (let i = 0; i < x.length; i++) if (x[i] >= prag) return i;
	return x.length;
};
// mașina noastră trece prin dreptul stâlpului fantomei: eticheta fantomei se estompează cât o acoperă caroseria
const TRECE0 = K9 + cadruX(PC9.x, P.d100_doc) - 4;
const TRECE1 = K9 + cadruX(PC9.x, P.d100_doc + MASINA.lungime) + 4;

// ——— cadrul mediu (C4–C8, C16) ———
const SPB = 0.4 * W - (MASINA.lungime / 2) * PPM;
const XR = SPB + xRezultanta(FFATA) * PPM; // punctul rezultantei din drum (repartiția la pornire)
const XG = SPB + xRezultanta(FSTATIC) * PPM; // abscisa centrului de masă (repartiția statică)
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
const XF6 = 0.62 * W; // formulele cadrului mediu: sus, în dreapta mașinii
const rd = (x: number, i: number): [number, number] => [x, FORM_Y + i * RAND_PAS];

// ——— rândurile închise (operanzii rotunjiți refac rezultatul) ———
const R3 = rand('C·t_doc', [[Va, 2], '/', [A.a_doc, 2]], (x) => x[0] / x[1], A.ta_doc, 2, 's');
const RG = rand('C·G', [[M, 1], '\\cdot', [g0, 2]], (x) => x[0] * x[1], P.G, 1, 'N');
const RFA = rand('C·F_a', [[MU, 1], '\\cdot', [P.G, 1]], (x) => x[0] * x[1], A.Fa, 1, 'N');
const RMU = rand('C·µ_nec', [[A.Ft_doc, 1], '/', [P.G, 1]], (x) => x[0] / x[1], A.mu_necesar, 3, '', ['>', texNr(MU, 1)]);
const RA9 = rand('C·a', ['(', [A.Fa, 1], '-', [Fra100, 1], '-', [Ff, 1], ')', '/', [M, 1]], (x) => (x[0] - x[1] - x[2]) / x[3], A.a, 2, 'm/s^2');
const RT9 = rand('C·t', [[Va, 2], '/', [A.a, 2]], (x) => x[0] / x[1], A.ta, 2, 's');
const R10 = rand('C·M_r', [[R, 2], '\\cdot', [A.Fa, 1]], (x) => x[0] * x[1], P.Mr, 1, 'N{\\cdot}m');
const R11 = rand('C·Ω_r', [[Va, 2], '/', [R, 2]], (x) => x[0] / x[1], P.Omega_r_Va, 2, 'rad/s');
const RPR = rand('C·P_r', [[P.Mr, 1], '\\cdot', [P.Omega_r_Va, 2]], (x) => (x[0] * x[1]) / 1000, P.Pr / 1000, 1, 'kW');
const RPM = rand('C·P_max', [[P.Pr / 1000, 1], '/', [P.eta_tr, 2]], (x) => x[0] / x[1], A.P_max / 1000, 1, 'kW');
const RPAX = rand('C·P_ax', [[A.Ft_doc, 1], '\\cdot', [Va, 2], '/', [P.eta_tr, 2]], (x) => (x[0] * x[1]) / x[2] / 1000, A.P_fara_aderenta / 1000, 1, 'kW');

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
const XRO = 0.2 * W; // rândurile roții: în stânga roții, sus
const LV = 0.09 * H; // viteza butucului (simbolică)

// ——— planul F·x (C14–C15), la scara comună cu actul II ———
const X14 = 0.12 * W;
const Y14 = 0.72 * H;
const W14 = Va * FX.pxM; // V_a: drumul dintr-o secundă la 100 km/h
const H_FA = A.Fa * FX.pxN;
const H_FT = A.Ft_doc * FX.pxN;
const H_PD = P.F_echiv_Pdoc * FX.pxN;
const W_II = D.vehicul.vmax * FX.pxM; // dreptunghiul actului II (F_t la v_max, pe o secundă)
const H_II = D.tractiune.Ft_vmax * FX.pxN;
const XP = 0.5 * W; // rândul lui P_ax

// ——— textele ———
const TX = registruText({
	titlu: [12, 57, 12, 12],
	formA: [C3 + 20, ...panaLa(K4)],
	randA: [C3 + 45, ...panaLa(K4)],
	scara: [K4 + 20, C6 + 12, 10, 12],
	formT: [K4 + 150, C5, 10, 12],
	nrT: [K4 + 228, K4 + 244, 10, 4],
	inertie: [C5 + 20, C6 + 10, 10, 10],
	formG: [C6 + 20, C6 + 150, 10, 12],
	randG: [C6 + 35, C6 + 150, 10, 12],
	gEt: [C6 + 125, C6 + 250, 10, 12],
	formFa: [C6 + 165, C6 + 255, 10, 12],
	randFa: [C6 + 175, C6 + 255, 10, 12],
	nrFa: [C6 + 245, C7 + 12, 10, 4],
	formMu: [C6 + 272, ...panaLa(K8)],
	randMu: [C6 + 280, ...panaLa(K8)],
	formA9: [K9 + 20, K9 + 215, 10, 12],
	randA9: [K9 + 40, K9 + 215, 10, 12],
	sec9: [F100G9 + 4, ...panaLa(K10)],
	sec9c: [F100C9 + 4, ...panaLa(K10)],
	formT9: [F100C9 + 30, ...panaLa(K10)],
	randT9: [F100C9 + 40, ...panaLa(K10)],
	scaraR: [K10 + 70, C11, 10, 12],
	formMr: [K10 + 90, C11, 10, 10],
	randMr: [K10 + 130, C11, 10, 10],
	nrMr: [K10 + 170, C12 + 28, 10, 12],
	formOm: [C11 + 12, C12 + 28, 10, 12],
	randOm: [C11 + 40, C12 + 28, 10, 12],
	nrOm: [C11 + 110, C12 + 28, 10, 12],
	formPr: [C12 + 50, C13 - 14, 10, 12],
	randPr: [C12 + 60, C13 - 14, 10, 12],
	formPm: [C12 + 90, ...panaLa(K14)],
	randPm: [C12 + 100, ...panaLa(K14)],
	pRoata: [K14 + 70, K14 + 150, 10, 12],
	formPax: [K14 + 158, K14 + 290, 10, 12],
	randPax: [K14 + 168, K14 + 290, 10, 12],
	p838: [K14 + 300, ...panaLa(K16)],
	p871: [K14 + 345, ...panaLa(K16)],
	dif: [K14 + 370, ...panaLa(K16)],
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
const ROW_A = rd(0.5 * W, 1);
const ROW_G = rd(XF6, 1);
const ROW_FA = rd(XF6, 1);
const ROW_MU = rd(XF6, 1);
const ROW_A9 = rd(0.2 * W, 1);
const ROW_T9 = rd(0.4 * W, 1);
const PAX_AT = K14 + 215; // P_ax se naște din rezultatul rândului
const EV = [
	{tip: 'ridicare' as const, j: 't100', f: F100G1 + 30, spre: pt(X_STALP, SOL_Y - 0.12 * H), final: 'ramane' as const, pana: K4 - 30},
	// C3: t = V_a / a_doc
	{tip: 'ridicare' as const, j: 'Va', f: C3 + 50, spre: tinta(ROW_A, R3, 0), final: 'deschide' as const},
	{tip: 'ridicare' as const, j: 'adoc', f: C3 + 85, spre: tinta(ROW_A, R3, 2), final: 'deschide' as const},
	// C4: săgețile mici, apoi M și a_doc se unesc în M·a
	{tip: 'ridicare' as const, j: 'Fra', f: K4 + 30, spre: sB(SPB + MASINA.presiune[0] * PPM + 0.03 * H, SOL_Y - MASINA.presiune[1] * PPM), final: 'strange' as const},
	{tip: 'ridicare' as const, j: 'Ff', f: K4 + 62, spre: sB(XR - 0.02 * H, Y_ROAD), final: 'strange' as const},
	{tip: 'ridicare' as const, j: 'M', f: K4 + 94, spre: sB(XR + LMA / 2, Y_ROAD - 0.03 * H), final: 'strange' as const},
	{tip: 'ridicare' as const, j: 'adoc', f: K4 + 126, spre: sB(XR + LMA / 2, Y_ROAD - 0.03 * H), final: 'strange' as const},
	// C4: tracțiunea cerută se naște din cotă și coboară pe F01
	{tip: 'nastere' as const, j: 'Ftdoc', f: K4 + 242, la: sB(XR + LT / 2, SUB_SOL + 0.03 * H), coboara: K4 + 282},
	// C6: G = M·g, apoi F_a = µ_a·G, apoi µ necesar = F_t / G
	{tip: 'ridicare' as const, j: 'M', f: C6 + 35, spre: tinta(ROW_G, RG, 0), final: 'deschide' as const},
	{tip: 'ridicare' as const, j: 'g', f: C6 + 68, spre: tinta(ROW_G, RG, 2), final: 'deschide' as const},
	{tip: 'ridicare' as const, j: 'mua', f: C6 + 178, spre: tinta(ROW_FA, RFA, 0), final: 'deschide' as const},
	{tip: 'ridicare' as const, j: 'Ftdoc', f: C6 + 282, spre: tinta(ROW_MU, RMU, 0), final: 'deschide' as const},
	// C7: F_a → F02 (din eticheta peretelui)
	{tip: 'nastere' as const, j: 'Fa', f: C7 + 10, la: sC6(C7, XR + LFA, SUB_SOL - 0.025 * H), coboara: C7 + 60},
	// C9: a = (F_a − F_ra(V_a) − F_f) / M, apoi t = V_a / a
	{tip: 'ridicare' as const, j: 'Fa', f: K9 + 45, spre: tinta(ROW_A9, RA9, 1), final: 'deschide' as const},
	{tip: 'ridicare' as const, j: 'Fra', f: K9 + 78, spre: tinta(ROW_A9, RA9, 3), final: 'deschide' as const, arata: ro(Fra100, 1)},
	{tip: 'ridicare' as const, j: 'Ff', f: K9 + 111, spre: tinta(ROW_A9, RA9, 5), final: 'deschide' as const},
	{tip: 'ridicare' as const, j: 'M', f: K9 + 144, spre: tinta(ROW_A9, RA9, 8), final: 'deschide' as const},
	{tip: 'ridicare' as const, j: 'Va', f: F100C9 + 42, spre: tinta(ROW_T9, RT9, 0), final: 'deschide' as const},
	// C10–C11: r, F_a, V_a
	{tip: 'ridicare' as const, j: 'r', f: K10 + 25, spre: sR(K10, BRo - 0.035 * H, BY + RR / 2), final: 'strange' as const},
	{tip: 'ridicare' as const, j: 'Fa', f: K10 + 60, spre: sR(K10, BRo + (A.Fa * SC_R) / 2, BY + RR), final: 'strange' as const},
	{tip: 'ridicare' as const, j: 'Va', f: C11 + 45, spre: tinta(rd(XRO, 1), R11, 0), final: 'deschide' as const},
	// C12: η_tr din F05
	{tip: 'ridicare' as const, j: 'eta5', f: C12 + 105, spre: tinta(rd(XRO, 3), RPM, 2), final: 'deschide' as const},
	// C13: P_max → F03 (din rezultatul rândului)
	{tip: 'nastere' as const, j: 'Pmax', f: C13, la: tinta(rd(XRO, 3), RPM, 4), coboara: C13 + 30},
	// C14: F_t(a_doc) urcă la latura dreptunghiului punctat; P_ax din rând → F04; P_decl în conturul întrerupt
	{tip: 'ridicare' as const, j: 'Ftdoc', f: K14 + 100, spre: pt(X14 + W14 / 2, Y14 - H_FT), final: 'strange' as const},
	{tip: 'nastere' as const, j: 'Pax', f: PAX_AT, la: tinta(rd(XP, 1), RPAX, 6), coboara: PAX_AT + 30},
	{tip: 'ridicare' as const, j: 'Pdecl', f: K14 + 300, spre: pt(X14 + W14 / 2, Y14 - H_PD), final: 'strange' as const},
];
const fir = (f: number) => stareFir(f, JET, FIR_INITIAL.III, EV);
const DOC = {F02: C7 + 60 + 22, F03: C13 + 30 + 22, F04: PAX_AT + 30 + 22};

const negru = (f: number) => negruAct(f, ADERENTA_DURATA, [K4, K8, K9, K10, K14, K16]);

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
		// C6: greutatea din centrul de masă (abscisa statică), reacțiunea normală la punctul rezultantei
		const pG = crestere(f, C6 + 110);
		const oG = f < C6 + 110 ? 0 : 1 - 0.6 * prog(f, C6 + 250, C6 + 262);
		if (f >= C6 + 110 && f < C7 + 10) out.push({id: 'greutate', F: P.G, scara: SC, L: LG * pG, creste: pG < 1, x1: XG, y1: Y_CM - LG, x2: XG, y2: Y_CM, p: pG, o: oG * oT, c: L.linie2});
		const pN = crestere(f, C6 + 135);
		if (f >= C6 + 135 && f < C7 + 10) out.push({id: 'normala', F: P.G, scara: SC, L: LG * pN, creste: pN < 1, x1: XR, y1: SOL_Y, x2: XR, y2: SOL_Y - LG, p: pN, o: oT});
		const pD = prog(f, C6 + 235, C6 + 255);
		if (f >= C6 + 235 && f < C7 + 10) out.push({id: 'ceruta', F: Math.hypot(A.Ft_doc, P.G), scara: SC, L: Math.hypot(LT, LG) * pD, creste: pD < 1, x1: XR, y1: SOL_Y, x2: XR + LT, y2: SOL_Y - LG, p: pD, o: oT, fel: 'punctat', c: L.linie2});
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

const camera = (f: number): Camera =>
	f < K4 ? camCursa(la(U1.s, f)) : f >= K9 && f < K10 ? camCursa(la(U9.s, f - K9)) : f >= K10 && f < K14 ? camRoata(f) : f >= C6 && f < K8 ? camC6(f) : CAM0;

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
	if (f < K4 - 8) {
		masini.push({id: 'fantoma1', x: la(PG1.x, f), v: la(PG1.v, f), a: la(PG1.a, f), unghi: la(PG1.x, f) / R, r: R, aMax: A.a_doc});
		obiecte.camera1 = camCursa(la(U1.s, f)).x;
	}
	if (f >= K8 + 9 && f < K9 - 8) {
		const g = f - K8;
		masini.push({id: 'patinare', x: la(PS.x, g), v: la(PS.v, g), a: la(PS.a, g), unghi: la(UNGHI_S, g), r: R, aMax: A.a, patinare: true});
	}
	if (f >= K9 + 9 && f < K10 - 8) {
		const g = f - K9;
		masini.push({id: 'fantoma9', x: la(PG9.x, g), v: la(PG9.v, g), a: la(PG9.a, g), unghi: la(PG9.x, g) / R, r: R, aMax: A.a_doc});
		masini.push({id: 'masina9', x: la(PC9.x, g), v: la(PC9.v, g), a: la(PC9.a, g), unghi: la(PC9.x, g) / R, r: R, aMax: A.a});
		obiecte.masina9 = START + la(PC9.x, g) * PPM_L;
		obiecte.camera9 = camCursa(la(U9.s, g)).x;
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
	const firEl = <Fir stare={st} defs={JET} curent={curent} stari={stari} inainte={[{din: 'F02', p: pIes}, {din: 'F03', p: pIes}]} o={opacitateFir(f, EV, ADERENTA_DURATA)} />;
	const sag = sg.map((s) => <Sageata key={s.id} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} p={s.p} o={s.o} culoare={s.c} punctat={s.fel === 'punctat'} />);
	const formulaEcran = (c: Camera, row: [number, number], termeni: Parameters<typeof Formula>[0]['termeni'], ox: number, marime?: number) => {
		const [wx, wy] = dinEcran(c, row[0], row[1]);
		return (
			<InLume x={wx} y={wy} ax={0} o={ox} scala={1 / c.z}>
				<Formula termeni={termeni} marime={marime} />
			</InLume>
		);
	};
	/** un rând închis scris pe ecran: operanzii la `t0` (cei aduși de jetoane la sosirea lor), rezultatul la `tRez` */
	const randEcran = (row: [number, number], termeni: string[], t0: number, tRez: number, sosiri: Record<number, number>, ox: number, tDupa?: number) => {
		const iEgal = termeni.indexOf('=');
		const de = termeni.map((tx, i): Parameters<typeof scrie>[1][number] => {
			if (i in sosiri) return [tx, sosiri[i], 'ord', t0];
			if (i < iEgal) return [tx, t0, tx === '\\cdot' || tx === '-' ? 'bin' : 'ord'];
			if (i === iEgal) return [tx, tRez, 'rel'];
			if (i === iEgal + 1) return [tx, tRez, 'ord'];
			return [tx, tDupa ?? tRez, tx === '>' ? 'rel' : 'ord'];
		});
		return formulaEcran(cam, row, scrie(f, de), ox, T.substitutie);
	};

	// ——— C1–C3: cursa fantomei, camera o urmărește și se oprește la stâlp ———
	if (f < K4) {
		const xG = la(PG1.x, f);
		return (
			<Scena
				cam={cam}
				drum={{ppm: PPM_L, origine: FATA0, deriva: 0, v: la(U1.sv, f)}}
				negru={negru(f)}
				lume={
					<>
						<Masina x0={START} y0={SOL_Y} ppm={PPM_L} r={R} sarcinaFata={FFATA} />
						<Masina x0={START + xG * PPM_L} y0={SOL_Y} ppm={PPM_L} r={R} unghi={xG / R} v={la(PG1.v, f)} fantoma />
						<Stalp x={POST_DOC} y={SOL_Y} fantoma p={prog(f, F100G1, F100G1 + 8, E.out)} o={1 - prog(f, K4 - 24, K4 - 12)} />
					</>
				}
				html={
					<>
						{formulaEcran(
							cam,
							rd(0.5 * W, 0),
							scrie(f, [
								['t_{0\\text{–}100}', C3 + 45, 'ord'],
								['=', C3 + 45, 'rel'],
								['V_a', C3 + 20, 'ord'],
								['/', C3 + 20, 'ord'],
								['a_{doc}', C3 + 20, 'ord'],
							]),
							o('formA'),
						)}
						{randEcran(ROW_A, R3, C3 + 45, C3 + 125, {0: C3 + 83, 2: C3 + 118}, o('randA'))}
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
		const oCon = vizibil(f, C6 + 222, K8 - 24, 14, 12);
		const oPerete = vizibil(f, C6 + 245, K8 - 24, 10, 12);
		const radiografie = prog(f, C6 + 60, C6 + 80);
		const formT = scrie(f, [
			['F_t', K4 + 210, 'ord'],
			['=', K4 + 210, 'rel'],
			['M{\\cdot}a', K4 + 150, 'ord'],
			['+', K4 + 175, 'bin'],
			['F_{ra}', K4 + 175, 'ord'],
			['+', K4 + 190, 'bin'],
			['F_f', K4 + 190, 'ord'],
		]);
		const formG = scrie(f, [
			['G', C6 + 100, 'ord'],
			['=', C6 + 100, 'rel'],
			['M', C6 + 20, 'ord'],
			['\\cdot', C6 + 20, 'bin'],
			['g', C6 + 20, 'ord'],
		]);
		const formFa = scrie(f, [
			['F_a', C6 + 215, 'ord'],
			['=', C6 + 215, 'rel'],
			['\\mu_a', C6 + 165, 'ord'],
			['\\cdot', C6 + 165, 'bin'],
			['G', C6 + 165, 'ord'],
		]);
		const formMu = scrie(f, [
			['\\mu_{nec}', C6 + 320, 'ord'],
			['=', C6 + 320, 'rel'],
			['F_t', C6 + 272, 'ord'],
			['/', C6 + 272, 'ord'],
			['G', C6 + 272, 'ord'],
		]);
		return (
			<Scena
				cam={cam}
				drum={{ppm: PPM, origine: XF, deriva: 0, v: 0}}
				negru={negru(f)}
				lume={
					<>
						<ScaraForte x={dinEcran(cam, 0.04 * W, 0)[0]} y={dinEcran(cam, 0, SOL_Y - 0.05 * H)[1]} pxN={sc} kN={kN} o={o('scara')} />
						<ConFrecare id="conC6" x={XR} y={SOL_Y} unghi={P.unghi_mu_a} lungime={CON} o={oCon} p={prog(f, C6 + 222, C6 + 247, E.inOut)} />
						<Masina x0={SPB} y0={SOL_Y} ppm={PPM} r={R} sarcinaFata={FFATA} umplere={1 - 0.9 * radiografie} o={1 - 0.55 * radiografie} />
						<PunctRezultanta x={XR} y={SOL_Y} xSpate={XS} xFata={XF} o={0.9 * vizibil(f, K4 + 20, K8 - 24, 10, 12)} />
						{sag}
						{/* peretele: limita F_a pe linia solului */}
						<Linie x1={XR + LFA} y1={SOL_Y + 0.004 * H} x2={XR + LFA} y2={SOL_Y - 0.06 * H} culoare={L.linie} w={GR.contur} o={oPerete} p={prog(f, C6 + 245, C6 + 257)} />
						<Linie x1={XR + LFA} y1={Y_ROAD + 6} x2={XR + LFA} y2={SUB_SOL - 0.045 * H} culoare={L.linie3} dash="3 4" o={o('nrFa')} />
						<Text x={XR + LFA} y={SUB_SOL - 0.025 * H} ancora="middle" o={o('nrFa')} unitate="N">
							{ro(A.Fa, 1)}
						</Text>
						{/* cota tracțiunii cerute (numărul devine jetonul F_t(a_doc)) și paranteza inerției */}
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
						<Text x={XG + 0.012 * H} y={Y_CM - LG + 0.01 * H} o={o('gEt')} unitate="N">
							{`G = ${ro(P.G, 1)}`}
						</Text>
					</>
				}
				html={
					<>
						{formulaEcran(cam, rd(XF6, 0), formT, o('formT'))}
						{formulaEcran(cam, rd(XF6, 0), formG, o('formG'))}
						{randEcran(ROW_G, RG, C6 + 35, C6 + 108, {0: C6 + 68, 2: C6 + 101}, o('randG'))}
						{formulaEcran(cam, rd(XF6, 0), formFa, o('formFa'))}
						{randEcran(ROW_FA, RFA, C6 + 175, C6 + 218, {0: C6 + 211}, o('randFa'))}
						{formulaEcran(cam, rd(XF6, 0), formMu, o('formMu'))}
						{randEcran(ROW_MU, RMU, C6 + 280, C6 + 322, {0: C6 + 315}, o('randMu'), C6 + 345)}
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
			return g > 12 ? <line x1={Math.max(-10, xStart)} x2={xNow} y1={SOL_Y + 0.004 * H} y2={SOL_Y + 0.004 * H} stroke="#000" strokeWidth={0.004 * H} opacity={0.45} /> : null;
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

	// ——— C9: accelerația la limită, apoi pornirea curată cu fantoma alături ———
	if (f < K10) {
		const g = f - K9;
		const xc = la(PC9.x, g);
		const xg = la(PG9.x, g);
		const formA9 = scrie(f, [
			['a', K9 + 60, 'ord'],
			['=', K9 + 60, 'rel'],
			['(F_a', K9 + 20, 'ord'],
			['-', K9 + 30, 'bin'],
			['F_{ra}(V_a)', K9 + 30, 'ord'],
			['-', K9 + 40, 'bin'],
			['F_f)', K9 + 40, 'ord'],
			['/', K9 + 50, 'ord'],
			['M', K9 + 50, 'ord'],
		]);
		const formT9 = scrie(f, [
			['t_{0\\text{–}100}', F100C9 + 50, 'ord'],
			['=', F100C9 + 50, 'rel'],
			['V_a', F100C9 + 30, 'ord'],
			['/', F100C9 + 30, 'ord'],
			['a', F100C9 + 30, 'ord'],
		]);
		const oTrece = 1 - 0.7 * vizibil(f, TRECE0, TRECE1, 6, 6);
		return (
			<Scena
				cam={cam}
				drum={{ppm: PPM_L, origine: FATA0, deriva: 0, v: la(U9.sv, g)}}
				negru={negru(f)}
				lume={
					<>
						<Masina x0={START + xg * PPM_L} y0={SOL_Y} ppm={PPM_L} r={R} unghi={xg / R} v={la(PG9.v, g)} fantoma />
						<Masina x0={START + xc * PPM_L} y0={SOL_Y} ppm={PPM_L} r={R} unghi={xc / R} v={la(PC9.v, g)} sarcinaFata={FFATA} tangaj={(0.8 * la(PC9.a, g)) / A.a} />
						<Stalp x={POST_DOC} y={SOL_Y} fantoma p={prog(f, F100G9, F100G9 + 8, E.out)} o={1 - prog(f, K10 - 24, K10 - 12)} />
						<Stalp x={POST} y={SOL_Y} p={prog(f, F100C9, F100C9 + 8, E.out)} o={1 - prog(f, K10 - 24, K10 - 12)} />
						<Text x={POST_DOC} y={SOL_Y - 0.13 * H} ancora="middle" o={o('sec9') * 0.7 * oTrece} unitate="s" culoare={L.linie2}>
							{ro(A.ta_doc, 2)}
						</Text>
						<Text x={POST} y={SOL_Y - 0.13 * H} ancora="middle" o={o('sec9c')} unitate="s">
							{ro(A.ta, 2)}
						</Text>
					</>
				}
				html={
					<>
						{formulaEcran(cam, rd(0.2 * W, 0), formA9, o('formA9'))}
						{randEcran(ROW_A9, RA9, K9 + 40, K9 + 182, {1: K9 + 78, 3: K9 + 111, 5: K9 + 144, 8: K9 + 177}, o('randA9'))}
						{formulaEcran(cam, rd(0.4 * W, 0), formT9, o('formT9'))}
						{randEcran(ROW_T9, RT9, F100C9 + 40, F100C9 + 85, {0: F100C9 + 75}, o('randT9'))}
					</>
				}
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
		const oViteza = vizibil(f, C11 + 25, C12 + 20, 12, 12);
		const oCuplu = vizibil(f, K10 + 110, C12 + 20, 12, 12);
		const rr = RR * 0.42;
		const a0 = -Math.PI * 0.95;
		const a1 = -Math.PI * 0.35;
		const p0 = [BRo + rr * Math.cos(a0), BY + rr * Math.sin(a0)];
		const p1 = [BRo + rr * Math.cos(a1), BY + rr * Math.sin(a1)];
		const hd = 0.01 * H;
		const arc = (
			<g opacity={oCuplu} fill="none" stroke={L.linie2} strokeWidth={GR.cota}>
				<path d={`M${p0[0]},${p0[1]} A${rr},${rr} 0 0 1 ${p1[0]},${p1[1]}`} vectorEffect="non-scaling-stroke" />
				<path d={`M${p1[0] - hd},${p1[1] - hd * 0.2} L${p1[0]},${p1[1]} L${p1[0] - hd * 0.3},${p1[1] - hd}`} vectorEffect="non-scaling-stroke" />
			</g>
		);
		const nrMarime = T.numar / CAM_ROATA.z;
		return (
			<Scena
				cam={cam}
				sol={false}
				negru={negru(f)}
				lume={
					<>
						<BandaPutere xMotor={BM} xTrans={BT} xRoata={BRo} y={BY} latimeRoata={LAT_KW * P.Pr} pierdere={P.pp} p={pB} oCaldura={prog(f, C12 + 95, C12 + 110)} o={vizibil(f, C12 + 30, K14 - 12, 12, 12)} rRoata={RR} t={f / 30} />
						{/* prim-planul roții (aceeași roată, înainte ca banda să apară) */}
						<g opacity={1 - prog(f, C12 + 30, C12 + 42)}>
							<Linie x1={BRo - 1.6 * RR} y1={BY + RR} x2={BRo + 2.2 * RR} y2={BY + RR} culoare={L.linie2} />
							<RoataMare x={BRo} y={BY} r={RR} unghi={unghi} v={vR} />
						</g>
						<ScaraForte x={BRo - 1.5 * RR} y={BY + RR + 0.05 * H} pxN={SC_R} kN={10} o={o('scaraR')} />
						<Cota x1={BRo - 0.035 * H} y1={BY} x2={BRo - 0.035 * H} y2={BY + RR} o={vizibil(f, K10 + 55, C12 + 20, 10, 12)} p={prog(f, K10 + 55, K10 + 68)} />
						{arc}
						{sag}
						<g opacity={oViteza}>
							<Sageata x1={BRo} y1={BY} x2={BRo + LV} y2={BY} culoare={L.linie2} />
						</g>
						<Text x={BRo - RR - 0.008 * H} y={BY - 0.55 * RR} ancora="end" o={o('nrMr')} unitate="N·m" marime={nrMarime}>
							{ro(P.Mr, 1)}
						</Text>
						<Text x={BRo + RR + 0.008 * H} y={BY} o={o('nrOm')} unitate="rad/s" marime={nrMarime}>
							{ro(P.Omega_r_Va, 2)}
						</Text>
					</>
				}
				html={
					<>
						{formulaEcran(cam, rd(XRO, 0), scrie(f, [['M_r', K10 + 115, 'ord'], ['=', K10 + 115, 'rel'], ['r', K10 + 90, 'ord'], ['\\cdot', K10 + 90, 'bin'], ['F_a', K10 + 90, 'ord']]), o('formMr'))}
						{randEcran(rd(XRO, 1), R10, K10 + 130, K10 + 165, {}, o('randMr'))}
						{formulaEcran(cam, rd(XRO, 0), scrie(f, [['\\Omega_r', C11 + 25, 'ord'], ['=', C11 + 25, 'rel'], ['V_a', C11 + 12, 'ord'], ['/', C11 + 12, 'ord'], ['r', C11 + 12, 'ord']]), o('formOm'))}
						{randEcran(rd(XRO, 1), R11, C11 + 40, C11 + 95, {0: C11 + 78}, o('randOm'))}
						{formulaEcran(
							cam,
							rd(XRO, 0),
							scrie(f, [
								['P_r', C12 + 75, 'ord'],
								['=', C12 + 75, 'rel'],
								['M_r', C12 + 50, 'ord'],
								['\\cdot', C12 + 50, 'bin'],
								['\\Omega_r', C12 + 50, 'ord'],
							]),
							o('formPr'),
						)}
						{randEcran(rd(XRO, 1), RPR, C12 + 60, C12 + 80, {}, o('randPr'))}
						{formulaEcran(cam, rd(XRO, 2), scrie(f, [['P_{max}', C12 + 95, 'ord'], ['=', C12 + 95, 'rel'], ['P_r', C12 + 90, 'ord'], ['/', C12 + 90, 'ord'], ['\\eta_{tr}', C12 + 90, 'ord']]), o('formPm'))}
						{randEcran(rd(XRO, 3), RPM, C12 + 100, C12 + 155, {2: C12 + 138}, o('randPm'))}
					</>
				}
				ecran={firEl}
			/>
		);
	}

	// ——— C14–C15: planul F·x pe o secundă la 100 km/h, la scara actului II ———
	if (f < K16) {
		const pPl = clamp((f - (K14 + 30)) / 30); // 1 s de timp real
		const oAx = vizibil(f, K14 + 10, K16 - 24, 10, 12);
		const formPax = scrie(f, [
			['P_{ax}(a_{doc})', K14 + 195, 'ord'],
			['=', K14 + 195, 'rel'],
			['F_t(a_{doc})', K14 + 158, 'ord'],
			['\\cdot', K14 + 158, 'bin'],
			['V_a', K14 + 158, 'ord'],
			['/', K14 + 170, 'ord'],
			['\\eta_{tr}', K14 + 170, 'ord'],
		]);
		const xD = X14 + W14 + 0.012 * W;
		return (
			<Scena
				cam={CAM0}
				sol={false}
				negru={negru(f)}
				lume={
					<>
						<AxeFx x={X14} y={Y14} lx={W_II + 0.04 * W} ly={H_PD + 0.06 * H} o={oAx} p={prog(f, K14 + 10, K14 + 28)} />
						{/* actul II, la aceeași scară: tracțiunea la v_max pe o secundă (doar contur, stins) */}
						<DreptunghiFx x={X14} y={Y14} w={W_II} h={H_II} mod="punctat" p={prog(f, K14 + 20, K14 + 40, E.inOut)} o={0.45 * oAx} />
						<DreptunghiFx x={X14} y={Y14} w={W14} h={H_FA} p={pPl} o={oAx} />
						<DreptunghiFx x={X14} y={Y14} w={W14} h={H_FT} mod="punctat" p={prog(f, K14 + 133, K14 + 150, E.inOut)} o={oAx} />
						<DreptunghiFx x={X14} y={Y14} w={W14} h={H_PD} mod="intrerupt" p={prog(f, K14 + 333, K14 + 348, E.inOut)} o={oAx} />
						<Linie x1={X14} y1={Y14} x2={X14} y2={Y14 - mix(mix(H_FA, H_FT, prog(f, K14 + 133, K14 + 143)), H_PD, prog(f, K14 + 333, K14 + 343))} culoare={L.linie} o={oAx * prog(f, K14 + 30, K14 + 34)} />
						<Text x={X14 + W14 / 2} y={Y14 - H_FA / 2} ancora="middle" o={o('pRoata')}>
							{`${ro(P.Pr / 1000, 1)} kW la roată`}
						</Text>
						<Text x={X14 + W14 / 2} y={Y14 - (H_FA + H_FT) / 2} ancora="middle" o={o('p838')} culoare={L.linie2}>
							{`${ro(A.P_fara_aderenta / 1000, 1)} kW la ax`}
						</Text>
						<Text x={X14 + W14 / 2} y={Y14 - H_PD - 0.028 * H} ancora="middle" o={o('p871')}>
							{`${ro(D.vehicul.P_doc / 1000, 1)} kW la ax`}
						</Text>
						<Cota x1={xD} y1={Y14 - H_FT} x2={xD} y2={Y14 - H_PD} o={o('dif')} p={prog(f, K14 + 370, K14 + 382)} />
						<Text x={xD + 0.012 * H} y={Y14 - (H_PD + H_FT) / 2} o={o('dif')} unitate="%">
							{ro(P.dif_P_doc * 100, 1)}
						</Text>
					</>
				}
				html={
					<>
						{formulaEcran(CAM0, rd(XP, 0), formPax, o('formPax'))}
						{randEcran(rd(XP, 1), RPAX, K14 + 168, K14 + 200, {}, o('randPax'))}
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
					<Masina x0={SPB} y0={SOL_Y} ppm={PPM} r={R} sarcinaFata={FFATA} umplere={0.15} o={0.6} />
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

/** Roata în prim-plan: anvelopa, janta, butucul și cinci spițe (se sting după pragul de aliasing, ca la mașină; fără inele). */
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
		</g>
	);
};
