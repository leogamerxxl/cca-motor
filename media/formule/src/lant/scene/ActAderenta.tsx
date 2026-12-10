// PILOT C — Actul III · „Aderența și P_max” (F01, F02, F03, F04). lant/STORYBOARD.md, Partea 2.
// Intră: t₀₋₁₀₀ = 2,24 s și P declarată (P01); µ_a, r, g (P02); F_f, F_ra (Actul I).
// Ies: F_a = 18 488,3 N (F02) → motoarele; P_max = 518,8 kW (F03) → bateria, convertoarele, motoarele.
// F04 (−3,8 % față de puterea declarată) este doar verificarea, o fantomă.
import React from 'react';
import {Fir} from '../kit/Fir';
import {Formula, texNr} from '../kit/Formula';
import {TitluAct} from '../kit/Grafic';
import {Masina, MASINA} from '../kit/Masina';
import {Cota, Eticheta, Linie, Numar, Sageata} from '../kit/Masura';
import {alearga, impingeMers, mersCuJeton, mers} from '../kit/rig/miscare';
import {POZE} from '../kit/rig/poze';
import {amesteca, P2} from '../kit/rig/schelet';
import {Camera, InLume, laEcran, Scena} from '../kit/Scena';
import {G, H, L, SOL_Y, T, W} from '../kit/tema';
import {E, clamp, integreaza, mix, pista, prog, vizibil} from '../kit/timp';
import {actor, apropie, cuMaini, D, efort, JetonLume, maini, OM_H, OmuletDin, PPM, ro, zbor} from './comun';

export const ADERENTA_DURATA = 2850;

// ——— date ———
const M = D.vehicul.M;
const A = D.aderenta;
const R = D.constante.r;
const Ff = D.tractiune.Ff;
const Fra100 = D.tractiune.Fra_100;
const Va = D.pilot.Va; // 100 km/h în m/s
const fF = D.pilot.f_fata; // partea din greutate pe puntea din față

// ——— lumea ———
const X0 = 760;
const xRS = X0 + MASINA.xSpate * PPM;
const xRF = X0 + MASINA.xFata * PPM;
const SC = (0.12 * H) / 10000; // 10 kN = 0,12 H
const lMa = M * A.a_doc * SC;
const lDoc = A.Ft_doc * SC;
const lFa = A.Fa * SC;
const yT = SOL_Y + 22; // săgeata de tracțiune pe sol (cerneală)
const xPerete = xRS + lFa;
const MANA_SPATE: P2 = [X0 + MASINA.contactSpate[0] * PPM - 5, SOL_Y - MASINA.contactSpate[1] * PPM];
const MANA_SPATE_B: P2 = [MANA_SPATE[0] - 2, MANA_SPATE[1] + 6];
const xImp = apropie(POZE.impinge, MANA_SPATE, SOL_Y, 1);
const HUB: P2 = [xRS, SOL_Y - R * PPM];
const XSTART = X0 + MASINA.lungime * PPM + 10; // linia de start (botul)
const xCM = xRS + fF * (xRF - xRS); // centrul de masă (din împărțirea greutății pe punți)
const yCM = SOL_Y - 0.55 * PPM;
const LG = D.pilot.G * SC * 0.5; // lungimea săgeții greutății (aceeași scară, la jumătate)
const POS_DOS: P2 = [318, SOL_Y - 20]; // cartea „P declarată”, lăsată deoparte, cu fața în jos

// ——— C1: împinge; mașina se urnește puțin (M·a are o cauză vizibilă), apoi împingerea ține ———
const vCreep = (f: number) => pista(f, [[300, 0], [350, 0.7, E.in], [470, 0.7], [520, 0, E.out]]);
const sCreep = integreaza(vCreep, ADERENTA_DURATA);

// ——— cât de tare împinge (0..1 din a_doc) ———
const apasare = (f: number) =>
	pista(f, [
		[300, 0],
		[340, 1, E.efort],
		[1290, 1],
		[1318, A.a / A.a_doc, E.out],
		[1350, 1.08, E.efort], // C7: mai tare, trece de perete
		[1500, 1.08],
		[1620, A.a / A.a_doc, E.out], // C8: se retrage exact la perete (ease-out lung)
	]);
const lTract = (f: number) => {
	const a = apasare(f) * A.a_doc;
	return (M * a + (f > 480 ? Fra100 + Ff : 0)) * SC;
};
const patina = (f: number) => clamp((lTract(f) - lFa) / (lDoc - lFa)) * vizibil(f, 1330, 1600, 1, 1);
const urma = integreaza((f) => (f > 1345 && f < 1600 ? patina(f) * 2.2 : 0), ADERENTA_DURATA);

// ——— C9: lansarea la limita de aderență (v = a·t), fantoma documentată (a_doc) ———
const T_LANS = 1712;
const tLans = (f: number) => Math.max(0, (f - T_LANS) / 30);
const sReal = (t: number) => (t < A.ta ? 0.5 * A.a * t * t : 0.5 * A.a * A.ta * A.ta + Va * (t - A.ta));
const sDoc = (t: number) => (t < A.ta_doc ? 0.5 * A.a_doc * t * t : 0.5 * A.a_doc * A.ta_doc * A.ta_doc + Va * (t - A.ta_doc));
const T_OPRIT = T_LANS + Math.round(A.ta * 30) + 24; // „timp oprit” după 100 km/h
const tEf = (f: number) => tLans(Math.min(f, T_OPRIT));
const vReal = (f: number) => (f >= T_OPRIT ? 0 : Math.min(A.a * tLans(f), Va));
const GAP_FINAL = (sDoc(tEf(T_OPRIT)) - sReal(tEf(T_OPRIT))) * PPM;

// ——— omulețul ———
const xIntra = (f: number) => pista(f, [[10, -100], [110, 340, E.lin], [128, 360, E.out]]);
const xSpre = (f: number) => pista(f, [[190, 360], [258, xImp, E.inOut]]);
const alunecare = (f: number) => -pista(f, [[1350, 0], [1500, 46, E.lin]]); // tălpile alunecă înapoi (C7)
const xJos = HUB[0] - 95; // lângă roată, în genunchi
const xOm = HUB[0] + R * PPM + 78; // în dreapta roții din spate, cu fața spre ea (C10–C14)
const xLans = (f: number) => xImp - 36 - sReal(tEf(f)) * PPM;
const inapoi = {...POZE.pasInapoi, mAx: 0.2, mAy: -0.12, mBx: 0.18, mBy: -0.13};
const pinImp = (p: typeof POZE.sta, gx: number) => cuMaini(p, {gx, gy: SOL_Y, h: OM_H, dir: 1}, MANA_SPATE, MANA_SPATE_B);

export const om = actor(
	[
		[0, (f) => ({poza: mersCuJeton((xIntra(f) + 100) / OM_H), gx: xIntra(f), gy: SOL_Y, dir: 1})],
		// pune jos două cărți: t₀₋₁₀₀ (aruncat pe linia de start) și „P declarată” (deoparte, cu fața în jos)
		[128, (f) => ({poza: amesteca(POZE.caraJeton, POZE.puneJeton, prog(f, 128, 140, E.inOut) - prog(f, 142, 154, E.inOut) + prog(f, 156, 166, E.inOut) - prog(f, 168, 182, E.inOut)), gx: 360, gy: SOL_Y, dir: 1})],
		[182, () => ({poza: {...POZE.priveste, cap: 6}, gx: 360, gy: SOL_Y, dir: 1})],
		[190, (f) => ({poza: mers((xSpre(f) - 360) / OM_H), gx: xSpre(f), gy: SOL_Y, dir: 1})],
		// anticipare: greutatea înapoi (258–270), se lasă în față cu palmele pe tablă (270–288), împinge (288–304)
		[
			258,
			(f) => {
				const dist = (sCreep(f) * PPM) / OM_H;
				const ant = pinImp({...POZE.impingeAnticipare, py: 0.32, tr: 40}, xImp);
				const imp = pinImp(efort(impingeMers(0.15 + dist), f, 520), xImp);
				const capSpate = pista(f, [[520, 0], [545, 26], [600, 26], [620, 0]]); // întoarce capul spre spate (C3)
				const umeri = pista(f, [[650, 0], [662, 0.03], [690, 0]]); // ridică din umeri, scurt (C4)
				const p = f < 270 ? amesteca(POZE.sta, inapoi, prog(f, 258, 270, E.inOut)) : f < 290 ? amesteca(inapoi, ant, prog(f, 270, 288, E.efort)) : amesteca(ant, imp, prog(f, 290, 306, E.efort));
				return {poza: {...p, cap: p.cap + capSpate, um: p.um + umeri}, gx: xImp, gy: SOL_Y, dir: 1};
			},
		],
		// lasă mașina: brațele se întind, un pas înapoi (urmare), apoi merge la roată și îngenunchează
		[780, (f) => ({poza: amesteca(POZE.arata, POZE.sta, prog(f, 780, 800)), gx: xImp - 14 * prog(f, 780, 796, E.out), gy: SOL_Y, dir: 1})],
		[800, (f) => ({poza: mers((xJosT(f) - xImp) / OM_H), gx: xJosT(f), gy: SOL_Y, dir: 1})],
		[852, () => ({poza: POZE.masoara, gx: xJos, gy: SOL_Y, dir: 1})],
		// C7: se ridică, se întoarce, merge înapoi, se întoarce spre mașină, anticipare, împinge mai tare
		[1236, () => ({poza: POZE.sta, gx: xJos, gy: SOL_Y, dir: 1})],
		[1252, (f) => ({poza: mers((xJos - xInapoi(f)) / OM_H), gx: xInapoi(f), gy: SOL_Y, dir: -1})],
		[1298, () => ({poza: POZE.sta, gx: xImp, gy: SOL_Y, dir: 1})],
		[
			1310,
			(f) => {
				const gx = xImp + alunecare(f) + pista(f, [[1560, 0], [1620, 30, E.out]]);
				const ant = pinImp(inapoi, gx);
				const imp = pinImp(efort(impingeMers(0.15 + (clamp(f, 1350, 1500) - 1350) * 0.012), f, 1340, 1.3), gx);
				const usor = pinImp({...POZE.impinge, tr: 22, py: 0.41}, gx);
				const p = f < 1322 ? amesteca(POZE.sta, ant, prog(f, 1310, 1322, E.inOut)) : f < 1500 ? amesteca(ant, imp, prog(f, 1322, 1338, E.efort)) : amesteca(imp, usor, prog(f, 1500, 1620, E.out));
				return {poza: p, gx, gy: SOL_Y, dir: 1};
			},
		],
		// C8: dă drumul, un pas înapoi; prinde jetonul F_a
		[1632, (f) => ({poza: amesteca(POZE.sta, POZE.caraJeton, prog(f, 1680, 1700)), gx: xImp + alunecare(1500) + 30 - 20 * prog(f, 1632, 1650, E.out), gy: SOL_Y, dir: 1})],
		// C9: rămâne la start cu jetonul, mașina pleacă (lumea se mișcă, el stă pe sol)
		[T_LANS, (f) => ({poza: POZE.caraJeton, gx: xLans(f), gy: SOL_Y, dir: 1})],
		// după „timp oprit”: aleargă la roată, încetinește, se întoarce, îngenunchează și pune F_a pe săgeată
		[T_OPRIT + 16, (f) => ({poza: alearga((xFug(f) - xFug(T_OPRIT + 16)) / OM_H), gx: xFug(f), gy: SOL_Y, dir: 1})],
		[1968, (f) => ({poza: mersCuJeton((xFug(f) - xFug(1968)) / OM_H), gx: xFug(f), gy: SOL_Y, dir: 1})],
		[1990, () => ({poza: POZE.caraJeton, gx: xOm, gy: SOL_Y, dir: -1})],
		[2002, (f) => ({poza: amesteca(POZE.caraJeton, POZE.puneJeton, prog(f, 2002, 2016, E.inOut) - prog(f, 2024, 2040, E.inOut)), gx: xOm, gy: SOL_Y, dir: -1})],
		[2040, (f) => ({poza: {...POZE.priveste, cap: pista(f, [[2040, 8], [2070, 16], [2160, 16], [2200, 4]])}, gx: xOm, gy: SOL_Y, dir: -1})],
		[2236, () => ({poza: {...POZE.arata, mAy: -0.04, cap: 4}, gx: xOm, gy: SOL_Y, dir: -1})],
		[2300, () => ({poza: {...POZE.arata, mAy: 0.12}, gx: xOm, gy: SOL_Y, dir: -1})],
		// C13–C14: ține P_max (și F_a), fantomele vin lângă el și cad
		[2430, () => ({poza: {...POZE.sta, mAx: 0.18, mAy: -0.05, mBx: 0.16, mBy: -0.04}, gx: xOm, gy: SOL_Y, dir: -1})],
		[2650, () => ({poza: POZE.caraJeton, gx: xOm, gy: SOL_Y, dir: -1})],
		// C15: se întoarce și pleacă spre dreapta cu cele două jetoane
		[2706, (f) => ({poza: mersCuJeton(((f - 2706) * 3.6) / OM_H), gx: xOm + (f - 2706) * 3.6, gy: SOL_Y, dir: 1})],
	],
	9,
);
function xJosT(f: number) {
	return pista(f, [[800, xImp - 14], [852, xJos, E.inOut]]);
}
function xInapoi(f: number) {
	return pista(f, [[1252, xJos], [1298, xImp, E.inOut]]);
}
function xFug(f: number) {
	return pista(f, [[T_OPRIT + 16, xLans(T_OPRIT)], [1968, xOm - 60, E.lin], [1990, xOm, E.out]]);
}

// ——— C10–C11: raza roții (de la butuc la pata de contact), se rotește cu roata ———
const unghiRaza = (f: number) => pista(f, [[2160, 0], [2290, Math.PI * 1.35, E.inOut]]);
const capatRaza = (f: number): P2 => {
	const u = unghiRaza(f);
	return [HUB[0] - Math.sin(u) * R * PPM, HUB[1] + Math.cos(u) * R * PPM];
};
const L_FA_ROATA = lFa * 0.5; // săgeata F_a la pata de contact (jumătate de scară, ca să încapă în plan)

// ——— camera ———
const CAM_LANS = {x: X0 + (MASINA.lungime * PPM + GAP_FINAL) / 2, y: SOL_Y - (0.64 - 0.5) * (1080 / 0.7), z: 0.7};
export const camera = (f: number): Camera => {
	const z = pista(f, [
		[190, 1],
		[300, 1.05, E.camera],
		[790, 1.05],
		[890, 1.6, E.camera],
		[1240, 1.6],
		[1300, 1.2, E.camera],
		[1660, 1.2],
		[1724, CAM_LANS.z, E.camera],
		[T_OPRIT + 10, CAM_LANS.z],
		[1990, 1.7, E.camera],
		[2430, 1.7],
		[2490, 1.25, E.camera],
		[2700, 1.25],
		[2770, 0.95, E.camera],
	]);
	const x = pista(f, [
		[190, 960],
		[300, 940, E.camera],
		[790, 940],
		[890, xRS + 90, E.camera],
		[1240, xRS + 90],
		[1300, xRS + 80, E.camera],
		[1660, xRS + 80],
		[1724, CAM_LANS.x, E.camera],
		[T_OPRIT + 10, CAM_LANS.x],
		[1990, HUB[0] + 40, E.camera],
		[2430, HUB[0] + 40],
		[2490, HUB[0] + 150, E.camera],
		[2700, HUB[0] + 150],
		[2770, 1040, E.camera],
	]);
	const y = pista(f, [
		[190, 540],
		[300, 560, E.camera],
		[790, 560],
		[890, SOL_Y - 70, E.camera],
		[1240, SOL_Y - 70],
		[1300, SOL_Y - 100, E.camera],
		[1660, SOL_Y - 100],
		[1724, CAM_LANS.y, E.camera],
		[T_OPRIT + 10, CAM_LANS.y],
		[1990, HUB[1] - 60, E.camera],
		[2430, HUB[1] - 60],
		[2490, HUB[1] - 120, E.camera],
		[2700, HUB[1] - 120],
		[2770, 560, E.camera],
	]);
	return {x, y, z};
};
export const negruAderenta = (f: number) => (f < 60 ? 1 - prog(f, 34, 60, E.inOut) : prog(f, 2822, 2846, E.inOut));

export const ActAderenta: React.FC<{f: number}> = ({f}) => {
	const cam = camera(f);
	const st = om(f);

	const tE = tEf(f);
	const derulare = f < T_LANS ? sCreep(f) * PPM : (sCreep(T_LANS) + sReal(tE)) * PPM;
	const vR = f < T_LANS ? vCreep(f) : vReal(f);
	const gapDoc = (sDoc(tE) - sReal(tE)) * PPM;
	const unghiRoti = f >= 2160 && f < 2440 ? unghiRaza(f) : (sCreep(Math.min(f, T_LANS)) + sReal(tE)) / R;

	// tracțiunea pe sol
	const lt = lTract(f);
	const lVizibil = f >= 1620 ? Math.min(lt, lFa) : lt;
	const oTr = vizibil(f, 300, 1690, 1, 20);
	const unghiPat = urma(f) * 3; // roata din spate se învârte în gol

	// C2: a documentat, din t₀₋₁₀₀ (adus din P01)
	const oA = vizibil(f, 340, 492, 12, 14);
	const termA = [
		{tex: 'a', o: prog(f, 340, 350, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 340, 350, E.iese)},
		{tex: '\\dfrac{V_a}{t_{0\\text{–}100}}', o: prog(f, 352, 364, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 380, 390, E.iese)},
		{tex: `\\dfrac{${texNr(Va, 2)}}{${texNr(A.ta_doc, 2)}}`, o: prog(f, 380, 390, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 404, 414, E.iese)},
		{tex: `${texNr(A.a_doc, 2)}\\,\\mathrm{m/s^2}`, o: prog(f, 404, 414, E.iese)},
	];
	// C3: aer și rulare la aceeași scară — aproape puncte, la vârful săgeții
	const oMici = vizibil(f, 480, 640, 12, 14);
	const oFt = vizibil(f, 500, 650, 12, 16);
	const termFt = [
		{tex: 'F_t', o: prog(f, 500, 512, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 500, 512, E.iese)},
		{tex: 'M', o: prog(f, 512, 522, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 512, 522, E.iese)},
		{tex: 'a', o: prog(f, 512, 522, E.iese)},
		{tex: '+', tip: 'bin' as const, o: prog(f, 540, 550, E.iese)},
		{tex: 'F_{ra}', o: prog(f, 540, 550, E.iese)},
		{tex: '+', tip: 'bin' as const, o: prog(f, 560, 570, E.iese)},
		{tex: 'F_f', o: prog(f, 560, 570, E.iese)},
	];
	// C5: greutatea, din centrul de masă, apoi împărțită pe cele două punți
	const pG = prog(f, 890, 920, E.out);
	const oG = vizibil(f, 890, 990, 1, 16);
	const imparte = prog(f, 980, 1010, E.inOut);
	const oPunti5 = vizibil(f, 980, 1240, 1, 16);
	// C6: F_a = µ_a·M·g (µ_a ultimul)
	const oFa = vizibil(f, 1050, 1230, 12, 16);
	const termFa = [
		{tex: 'F_a', o: prog(f, 1050, 1062, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 1050, 1062, E.iese)},
		{tex: '\\mu_a', o: prog(f, 1110, 1122, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 1110, 1122, E.iese)},
		{tex: 'M', o: prog(f, 1070, 1082, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 1080, 1092, E.iese)},
		{tex: 'g', o: prog(f, 1080, 1092, E.iese)},
	];
	const termFa2 = [
		{tex: texNr(D.constante.mu_a, 1), o: prog(f, 1124, 1134, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 1130, 1140, E.iese)},
		{tex: texNr(M, 1), o: prog(f, 1130, 1140, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 1136, 1146, E.iese)},
		{tex: texNr(D.constante.g, 2), o: prog(f, 1136, 1146, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 1156, 1166, E.iese)},
		{tex: `${texNr(A.Fa, 1)}\\,\\mathrm{N}`, o: prog(f, 1156, 1166, E.iese)},
	];
	const oPerete = vizibil(f, 1040, 2000, 14, 20);
	// C8 → jetonul F_a (F02): se formează la perete, zboară în mâinile omulețului
	const formFa = prog(f, 1650, 1666, E.inOut);
	const P_PERETE: P2 = [xPerete + 70, yT - 62];
	const jetFa: P2 =
		f < 1682 ? P_PERETE : f < 2010 ? (f < 1700 ? zbor(f, 1682, 1700, P_PERETE, maini(om(1700)), 50) : maini(st)) : f < 2440 ? zbor(f, 2010, 2024, maini(om(2010)), [xRS + L_FA_ROATA / 2, SOL_Y + 40], 30) : zbor(f, 2440, 2458, [xRS + L_FA_ROATA / 2, SOL_Y + 40], maini(om(2458)), 40);
	const faCarat = (f >= 1700 && f < 2012) || f >= 2456;

	// C10–C12
	const oRaza = vizibil(f, 2026, 2300, 14, 20);
	const oFaRoata = vizibil(f, 2010, 2160, 1, 14);
	const termMr = [
		{tex: 'M_r', o: prog(f, 2050, 2062, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 2050, 2062, E.iese)},
		{tex: 'r', o: prog(f, 2062, 2072, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 2062, 2072, E.iese)},
		{tex: 'F_a', o: prog(f, 2072, 2082, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 2096, 2106, E.iese)},
		{tex: texNr(R, 2), o: prog(f, 2096, 2106, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 2104, 2114, E.iese)},
		{tex: texNr(A.Fa, 1), o: prog(f, 2104, 2114, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 2122, 2132, E.iese)},
		{tex: `${texNr(D.pilot.Mr, 1)}\\,\\mathrm{N{\\cdot}m}`, o: prog(f, 2122, 2132, E.iese)},
	];
	const termOm = [
		{tex: '\\Omega_r', o: prog(f, 2236, 2246, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 2236, 2246, E.iese)},
		{tex: '\\dfrac{V_a}{r}', o: prog(f, 2246, 2256, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 2262, 2272, E.iese)},
		{tex: `\\dfrac{${texNr(Va, 2)}}{${texNr(R, 2)}}`, o: prog(f, 2262, 2272, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 2280, 2290, E.iese)},
		{tex: `${texNr(D.pilot.Omega_r_Va, 2)}\\,\\mathrm{rad/s}`, o: prog(f, 2280, 2290, E.iese)},
	];
	const termPr = [
		{tex: 'P_r', o: prog(f, 2316, 2326, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 2316, 2326, E.iese)},
		{tex: 'M_r', o: prog(f, 2326, 2336, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 2326, 2336, E.iese)},
		{tex: '\\Omega_r', o: prog(f, 2336, 2346, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 2356, 2366, E.iese)},
		{tex: `${texNr(D.pilot.Pr / 1000, 1)}\\,\\mathrm{kW}`, o: prog(f, 2356, 2366, E.iese)},
	];
	const devineMax = prog(f, 2406, 2424, E.inOut);
	const POS_PMAX: P2 = [HUB[0] + 30, HUB[1] - 150];
	const jetMax: P2 = f < 2430 ? POS_PMAX : maini(st);

	// C13–C14: fantomele vin lângă el, apoi cad cu greutate
	const cad = (f0: number) => (f < f0 ? 0 : 0.5 * 1800 * Math.pow((f - f0) / 30, 2));
	const xG = xOm + 150;
	const jA: P2 = [xG, SOL_Y - 140 + cad(2628)];
	const jBlocal: P2 = [xG, SOL_Y - 222];
	const jB: P2 = f < 2500 ? POS_DOS : f < 2528 ? zbor(f, 2500, 2528, POS_DOS, jBlocal, 120) : [jBlocal[0], jBlocal[1] + cad(2640)];

	// C15: pereții de aderență sub ambele punți (înălțimea ∝ sarcina pe punte), mașina se lasă pe spate 1°
	const oPunti = vizibil(f, 2740, 2850, 20, 1);
	const hSpate = 46 * (1 - fF) * 2;
	const hFata = 46 * fF * 2;

	const negru = negruAderenta(f);
	const curent = f < 880 ? 'F01' : f < 1700 ? 'F02' : f < 1990 ? undefined : f < 2440 ? 'F03' : f < 2700 ? 'F04' : undefined;
	const stariFir = {P01: 'trecut', P02: 'trecut', F01: 'trecut', F05: 'trecut', F02: f >= 1700 ? 'trecut' : 'viitor', F03: f >= 2440 ? 'trecut' : 'viitor', F04: f >= 2700 ? 'jumatate' : 'viitor'} as const;
	// trimiterile înainte: din teancul (F_a, P_max) spre restul lanțului
	const pm = laEcran(cam, jetMax[0], jetMax[1]);
	const fire = f > 2700 ? [{x: pm.x, y: pm.y + 30, id: 'URM', p: prog(f, 2760, 2800, E.inOut) * (1 - prog(f, 2812, 2822))}] : [];

	return (
		<Scena
			cam={cam}
			derulare={derulare}
			negru={negru}
			stalpi={vizibil(f, T_LANS, T_OPRIT + 40, 20, 30) * 0.7}
			lume={
				<>
					{/* linia de start (pe sol: se mișcă odată cu drumul; botul ajunge la ea când mașina se oprește din urnit) */}
					<Linie x1={XSTART + sCreep(T_LANS) * PPM - derulare} y1={SOL_Y + 2} x2={XSTART + sCreep(T_LANS) * PPM - derulare} y2={SOL_Y + 60} culoare={L.cerneala2} o={vizibil(f, 40, T_LANS + 10, 20, 20)} />
					{/* fantoma cursei documentate (C9) */}
					{f >= T_LANS && f < T_OPRIT + 30 ? <Masina x0={X0 + gapDoc} y0={SOL_Y} ppm={PPM} unghiRoti={sDoc(tE) / R} viteza={Va} r={R} fantoma o={0.7 * vizibil(f, T_LANS, T_OPRIT + 30, 10, 30)} /> : null}
					{/* urma de patinare */}
					<Linie x1={xRS - 4} y1={SOL_Y + 3} x2={xRS - 4 - Math.min(urma(f), 160)} y2={SOL_Y + 3} culoare={L.cerneala2} w={3} o={vizibil(f, 1350, 1700, 1, 30) * 0.8} />
					<Masina
						x0={X0}
						y0={SOL_Y}
						ppm={PPM}
						unghiRoti={unghiRoti}
						rotiProprii={f > 1345 && f < 1700 ? unghiPat : undefined}
						viteza={vR}
						r={R}
						inclinare={-1 * prog(f, 2760, 2790, E.membru)}
						trasare={prog(f, 40, 90, E.inOut)}
					/>
					{/* tracțiunea (C2–C8): pe sol, din pata de contact spate, spre înainte */}
					<Sageata x1={xRS} y1={yT} x2={xRS + lVizibil} y2={yT} o={oTr} culoare={L.cerneala} />
					<Linie x1={xRS + M * apasare(f) * A.a_doc * SC} y1={yT} x2={xRS + lVizibil} y2={yT} culoare={L.cerneala2} w={G.sageata * 2.2} o={oMici} />
					<Cota x1={xRS} y1={yT + 22} x2={xRS + lt} y2={yT + 22} p={prog(f, 640, 660)} o={vizibil(f, 640, 790, 10, 16)} culoare={L.cerneala2} />
					{/* C5: greutatea din centrul de masă, apoi cele două sarcini pe punți */}
					<circle cx={xCM} cy={yCM} r={4} fill={L.linie} opacity={oG} />
					<Sageata x1={xCM} y1={yCM} x2={xCM} y2={yCM + LG} p={pG} o={oG * (1 - imparte)} />
					<Sageata x1={xRS} y1={SOL_Y + 2} x2={xRS} y2={SOL_Y + 2 + LG * (1 - fF)} p={imparte} o={oPunti5} culoare={L.cerneala} />
					<Sageata x1={xRF} y1={SOL_Y + 2} x2={xRF} y2={SOL_Y + 2 + LG * fF} p={imparte} o={oPunti5} culoare={L.cerneala} />
					{/* C6: peretele aderenței (un tic înalt), al ambelor punți */}
					<Linie x1={xPerete} y1={SOL_Y + 2} x2={xPerete} y2={SOL_Y + 52} culoare={L.cerneala} w={2} o={oPerete} p={prog(f, 1040, 1060, E.out)} />
					<Cota x1={xRS} y1={yT + 30} x2={xPerete} y2={yT + 30} p={prog(f, 1030, 1050)} o={vizibil(f, 1030, 1240, 10, 16)} culoare={L.cerneala2} />
					{/* C8: blocarea la perete (tic mic) */}
					<Linie x1={xPerete - 6} y1={yT - 9} x2={xPerete + 6} y2={yT + 9} culoare={L.cerneala} o={vizibil(f, 1620, 1690, 4, 14)} />
					{/* C10–C11: raza (butuc → pata de contact), F_a orizontală la pata de contact, arcul rotirii */}
					{oRaza > 0.001 ? (
						<g opacity={oRaza}>
							<Linie x1={HUB[0]} y1={HUB[1]} x2={capatRaza(f)[0]} y2={capatRaza(f)[1]} culoare={L.linie} w={3} p={prog(f, 2026, 2040, E.out)} />
							{f >= 2160 ? <path d={arc(HUB, R * PPM * 1.3, unghiRaza(f))} fill="none" stroke={L.linie2} strokeWidth={G.cota} vectorEffect="non-scaling-stroke" /> : null}
						</g>
					) : null}
					<Sageata x1={xRS} y1={SOL_Y + 3} x2={xRS + L_FA_ROATA} y2={SOL_Y + 3} p={prog(f, 2012, 2028, E.out)} o={oFaRoata} culoare={L.cerneala} />
					{/* C15: pereții de aderență sub ambele punți */}
					<Linie x1={xRS + 22} y1={SOL_Y + 2} x2={xRS + 22} y2={SOL_Y + 2 + hSpate} culoare={L.cerneala} w={2} o={oPunti} />
					<Linie x1={xRF + 22} y1={SOL_Y + 2} x2={xRF + 22} y2={SOL_Y + 2 + hFata} culoare={L.cerneala} w={2} o={oPunti} />
					<OmuletDin s={st} o={f < 10 ? 0 : 1} />
				</>
			}
			html={
				<>
					{/* intrarea: teancul (t₀₋₁₀₀ deasupra), t₀₋₁₀₀ aruncat pe linia de start, „P declarată” lăsată cu fața în jos */}
					{f < 140 ? <JetonLume p={maini(st)} simbol="t_{0\text{–}100}" compact teanc={3} scala={0.6} o={f < 10 ? 0 : 1} /> : null}
					{f >= 140 && f < 168 ? <JetonLume p={maini(st)} compact teanc={2} scala={0.6} /> : null}
					{f >= 140 ? <JetonLume p={zbor(f, 140, 160, maini(om(140)), [XSTART + 160, SOL_Y + 40], 30)} simbol="t_{0\text{–}100}" valoare={ro(A.ta_doc, 2)} unitate="s" id="P01" scala={0.62} o={vizibil(f, 140, 492, 1, 20)} /> : null}
					{f >= 166 && f < 2510 ? <JetonLume p={f < 180 ? zbor(f, 166, 180, maini(om(166)), POS_DOS, 10) : POS_DOS} scala={0.55} minEcran={0.6} o={1 - prog(f, 2500, 2508)} /> : null}
					{/* C2: a documentat */}
					<InLume x={xRS + lMa / 2} y={yT + 70} o={oA} scala={0.8}>
						<Formula termeni={termA} culoare={L.cerneala} />
					</InLume>
					<InLume x={xRS + lMa / 2} y={yT + 96} o={oFt}>
						<Formula termeni={termFt} culoare={L.cerneala} marime={T.formula * 0.9} />
					</InLume>
					<InLume x={xRS + lMa + 30} y={yT - 26} ax={0} o={oMici}>
						<Eticheta culoare={L.cerneala2}>aer · rulare</Eticheta>
					</InLume>
					{/* C4 */}
					<InLume x={xRS + lt / 2} y={yT + 70} o={vizibil(f, 660, 790, 12, 16)}>
						<Numar v={ro(A.Ft_doc, 1)} u="N" culoare={L.cerneala} />
					</InLume>
					<InLume x={xRS + lt / 2} y={yT + 104} o={vizibil(f, 680, 790, 12, 16)}>
						<Eticheta culoare={L.cerneala2}>{`inerție ${ro(D.pilot.cota_inertie * 100, 0)} %`}</Eticheta>
					</InLume>
					{/* C5 */}
					<InLume x={xCM + 14} y={yCM + LG * 0.45} ax={0} o={vizibil(f, 905, 990, 12, 16)} scala={0.8}>
						<Eticheta culoare={L.cerneala2}>greutate</Eticheta>
					</InLume>
					<InLume x={xCM + 14} y={yCM + LG * 0.45 + 24} ax={0} o={vizibil(f, 920, 990, 12, 16)} scala={0.8}>
						<Numar v={ro(D.pilot.G, 0)} u="N" culoare={L.cerneala} />
					</InLume>
					{/* C6 */}
					<InLume x={xPerete + 10} y={SOL_Y + 62} ax={0} o={vizibil(f, 1060, 1240, 14, 16)} scala={0.75}>
						<Eticheta culoare={L.cerneala2}>ambele punți</Eticheta>
					</InLume>
					<InLume x={(xRS + xPerete) / 2} y={yT + 86} o={oFa} scala={0.85}>
						<Formula termeni={termFa} culoare={L.cerneala} />
					</InLume>
					<InLume x={(xRS + xPerete) / 2} y={yT + 122} o={vizibil(f, 1124, 1236, 1, 14)} scala={0.72}>
						<Formula termeni={termFa2} culoare={L.cerneala} />
					</InLume>
					{/* C7 */}
					<InLume x={xPerete + 14} y={yT + 64} ax={0} o={vizibil(f, 1372, 1500, 12, 16)} scala={0.85}>
						<Formula termeni={[{tex: '\\mu_{nec}'}, {tex: '=', tip: 'rel'}, {tex: texNr(A.mu_necesar, 3)}]} culoare={L.cerneala} marime={T.numar * 1.15} />
					</InLume>
					<InLume x={xPerete + 14} y={yT + 96} ax={0} o={vizibil(f, 1384, 1500, 12, 16)} scala={0.85}>
						<Formula termeni={[{tex: '\\mu_a'}, {tex: '=', tip: 'rel'}, {tex: texNr(D.constante.mu_a, 1)}]} culoare={L.cerneala} marime={T.numar * 1.05} />
					</InLume>
					{/* C8 */}
					<InLume x={xPerete + 14} y={yT + 64} ax={0} o={vizibil(f, 1625, 1650, 10, 14)} scala={0.85}>
						<Formula termeni={[{tex: 'F_t'}, {tex: '=', tip: 'rel'}, {tex: 'F_a'}]} culoare={L.cerneala} marime={T.formula * 0.8} />
					</InLume>
					{f >= 1650 && f < 2470 ? <JetonLume p={jetFa} simbol="F_a" valoare={ro(A.Fa, 1)} unitate="N" id="F02" scala={0.62} o={formFa * (f >= 2440 ? 1 - prog(f, 2456, 2466) : 1)} compact={faCarat} /> : null}
					{/* C10–C12 */}
					<InLume x={X0 - 14} y={HUB[1] - 0.3 * R * PPM} ax={1} o={vizibil(f, 2034, 2150, 10, 12)} scala={0.62}>
						<Formula termeni={[{tex: 'r'}, {tex: '=', tip: 'rel'}, {tex: `${texNr(R, 2)}\\,\\mathrm{m}`}]} culoare={L.linie2} marime={T.numar * 1.2} />
					</InLume>
					<InLume x={HUB[0] + 30} y={HUB[1] - 150} o={vizibil(f, 2050, 2150, 12, 12)} scala={0.62}>
						<Formula termeni={termMr} />
					</InLume>
					<InLume x={HUB[0] - R * PPM * 1.5} y={HUB[1] - 96} ax={1} o={vizibil(f, 2200, 2300, 12, 12)} scala={0.55}>
						<Formula termeni={[{tex: 'V_a'}, {tex: '=', tip: 'rel'}, {tex: `${texNr(D.aer.v100_kmh, 0)}\\,\\mathrm{km/h}`}]} culoare={L.linie2} marime={T.numar * 1.2} />
					</InLume>
					<InLume x={HUB[0] - R * PPM * 1.5} y={HUB[1] - 50} ax={1} o={vizibil(f, 2236, 2310, 12, 12)} scala={0.62}>
						<Formula termeni={termOm} />
					</InLume>
					<InLume x={POS_PMAX[0]} y={POS_PMAX[1] - 34} o={vizibil(f, 2316, 2420, 12, 12)} scala={0.62}>
						<Formula termeni={termPr} />
					</InLume>
					<InLume x={POS_PMAX[0]} y={POS_PMAX[1] + 6} o={vizibil(f, 2376, 2420, 8, 8)} scala={0.62}>
						<Formula termeni={[{tex: 'P_{max}'}, {tex: '=', tip: 'rel'}, {tex: '\\dfrac{P_r}{\\eta_{tr}}'}, {tex: '=', tip: 'rel'}, {tex: `\\dfrac{${texNr(D.pilot.Pr / 1000, 1)}}{${texNr(D.pilot.eta_tr, 2)}}`}]} />
					</InLume>
					{f >= 2404 ? (
						<JetonLume p={jetMax} simbol="P_{max}" valoare={ro(A.P_max / 1000, 1)} unitate="kW" id="F03" scala={f < 2430 ? 0.62 : 0.55} o={devineMax} teanc={f > 2458 ? 2 : 1} compact={f > 2690} />
					) : null}
					{/* C13–C14: fantomele (verificarea F04), cu diferența dintre ele */}
					<JetonLume p={jA} simbol="P_{ax}(a_{doc})" valoare={ro(A.P_fara_aderenta / 1000, 1)} unitate="kW" id="F04" varianta="fantoma" scala={0.5} o={vizibil(f, 2470, 2660, 14, 30)} ax={0} />
					{f >= 2500 ? <JetonLume p={jB} simbol={f < 2516 ? undefined : 'P_{decl}'} valoare={ro(D.vehicul.P_doc / 1000, 1)} unitate="kW" id="P01" varianta="fantoma" scala={0.5} o={vizibil(f, 2500, 2670, 1, 30)} ax={0} /> : null}
					<Paranteza x={xG + 330} y1={jBlocal[1]} y2={SOL_Y - 140} o={vizibil(f, 2540, 2620, 12, 12)} />
					<InLume x={xG + 350} y={(jBlocal[1] + SOL_Y - 140) / 2} ax={0} o={vizibil(f, 2548, 2620, 12, 12)} scala={0.62}>
						<Numar v={ro(D.pilot.dif_P_doc * 100, 1)} u="%" />
					</InLume>
				</>
			}
			ecran={
				<>
					{/* C9: linia de timp subțire deasupra drumului: fantoma la 2,24 s, cursa reală la 3,66 s */}
					<LinieTimp f={f} />
					<Fir stari={stariFir} curent={curent} jetoane={f > 2800 ? ['P01', 'P02', 'F01', 'F05', 'F02', 'F03'] : f >= 2440 ? ['P01', 'P02', 'F01', 'F05', 'F02'] : ['P01', 'P02', 'F01', 'F05']} fire={fire} />
				</>
			}
			deasupra={<TitluAct titlu="Actul III · Aderența" oTitlu={vizibil(f, 4, 44, 12, 14)} />}
		/>
	);
};

/** Arc de la raza în jos (φ = 0) până la φ, în sensul rotirii roții (orar pe ecran). */
function arc(c: P2, r: number, phi: number) {
	const p = (a: number) => `${(c[0] - Math.sin(a) * r).toFixed(1)},${(c[1] + Math.cos(a) * r).toFixed(1)}`;
	const mare = Math.abs(phi) > Math.PI ? 1 : 0;
	return `M${p(0)} A${r},${r} 0 ${mare} 1 ${p(phi)}`;
}

/** Paranteză subțire (cotă verticală cu cârlige), în lume. */
const Paranteza: React.FC<{x: number; y1: number; y2: number; o: number}> = ({x, y1, y2, o}) =>
	o <= 0.001 ? null : (
		<InLume x={x} y={(y1 + y2) / 2} o={o}>
			<svg width={14} height={Math.abs(y2 - y1)} style={{display: 'block'}}>
				<polyline points={`2,1 10,1 10,${Math.abs(y2 - y1) - 1} 2,${Math.abs(y2 - y1) - 1}`} fill="none" stroke={L.linie3} strokeWidth={1} />
			</svg>
		</InLume>
	);

const LinieTimp: React.FC<{f: number}> = ({f}) => {
	const o = vizibil(f, T_LANS - 10, T_OPRIT + 60, 15, 20);
	if (o <= 0.001) return null;
	const x0 = 0.3 * W;
	const x1 = 0.7 * W;
	const y = 0.16 * H;
	const tMax = 4;
	const X = (t: number) => mix(x0, x1, t / tMax);
	const t = tLans(Math.min(f, T_OPRIT));
	const aDoc = t >= A.ta_doc;
	const aReal = t >= A.ta;
	const NS = {vectorEffect: 'non-scaling-stroke' as const, strokeLinecap: 'round' as const};
	return (
		<div style={{position: 'absolute', inset: 0, opacity: o}}>
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				<line x1={x0} x2={x1} y1={y} y2={y} stroke={L.linie3} strokeWidth={1} {...NS} />
				<line x1={x0} x2={Math.min(X(t), x1)} y1={y} y2={y} stroke={L.linie2} strokeWidth={1} {...NS} />
				{aDoc ? <line x1={X(A.ta_doc)} x2={X(A.ta_doc)} y1={y - 9} y2={y + 9} stroke={L.linie2} strokeDasharray="2 3" strokeWidth={1.2} {...NS} /> : null}
				{aReal ? <line x1={X(A.ta)} x2={X(A.ta)} y1={y - 12} y2={y + 12} stroke={L.linie} strokeWidth={1.6} {...NS} /> : null}
			</svg>
			<div style={{position: 'absolute', left: X(A.ta_doc), top: y - 40, transform: 'translateX(-50%)', opacity: aDoc ? 0.75 : 0}}>
				<Numar v={ro(A.ta_doc, 2)} u="s" marime={T.eticheta * 1.1} culoare={L.linie2} />
			</div>
			<div style={{position: 'absolute', left: X(A.ta), top: y + 18, transform: 'translateX(-50%)', opacity: aReal ? 1 : 0}}>
				<Formula
					termeni={[{tex: 'a'}, {tex: '=', tip: 'rel'}, {tex: `${texNr(A.a, 2)}\\,\\mathrm{m/s^2}`}, {tex: '\\quad'}, {tex: 't_{0\\text{–}100}'}, {tex: '=', tip: 'rel'}, {tex: `${texNr(A.ta, 2)}\\,\\mathrm{s}`}]}
					marime={T.numar * 1.1}
				/>
			</div>
		</div>
	);
};
