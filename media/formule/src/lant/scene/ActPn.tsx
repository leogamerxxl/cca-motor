// PILOT B — Actul II · „Viteza maximă: P_n” (F05). lant/STORYBOARD.md, Partea 2.
// Intră: F_f, F_ra(v) (Actul I), v_max (P01). Iese: P_n = 299,2 kW → M02.
// Dispozitivul „timp oprit”: lumea îngheață (drumul, roțile, liniile de aer) cât omulețul lucrează cu săgețile.
import React from 'react';
import {LiniiAer} from '../kit/Aer';
import {Fir} from '../kit/Fir';
import {Formula, texNr} from '../kit/Formula';
import {TitluAct} from '../kit/Grafic';
import {acoperis, Masina, MASINA} from '../kit/Masina';
import {Cota, Eticheta, Linie, Numar, Sageata} from '../kit/Masura';
import {mersCuJeton, mers} from '../kit/rig/miscare';
import {POZE} from '../kit/rig/poze';

import {Camera, InLume, laEcran, Scena} from '../kit/Scena';
import {G, H, L, SOL_Y} from '../kit/tema';
import {E, clamp, integreaza, mix, pista, prog, vizibil} from '../kit/timp';
import {actor, asezare, cuMaini, D, JetonLume, maini, OM_H, OmuletDin, peAcoperis, PPM, ro, Stare, zbor} from './comun';
import {amesteca, P2} from '../kit/rig/schelet';

export const PN_DURATA = 1740;

// ——— date ———
const Ff = D.tractiune.Ff;
const k = D.aer.k_aer;
const vmax = D.vehicul.vmax;
const Fra = D.aer.Fra_vmax;
const Ft = D.tractiune.Ft_vmax;
const R = D.constante.r;

// ——— lumea ———
const X0 = 860;
const xRS = X0 + MASINA.xSpate * PPM; // pata de contact, spate
const xRF = X0 + MASINA.xFata * PPM;
const BOT: P2 = [X0 + MASINA.lungime * PPM + 6, SOL_Y - 0.8 * PPM];
const ACOP: P2 = [X0 + 2.3 * PPM, SOL_Y - acoperis(2.3) * PPM];
const SC = (0.12 * H) / 1000; // px/N în acest act (săgețile la v_max încap în cadru)
const lAer = Fra * SC;
const lRul = Ff * SC;
const lTot = Ft * SC;
const yAer = BOT[1];
const yRul = SOL_Y + 16;
const yT = SOL_Y + 22; // săgeata TRACȚIUNE, pe sol (cerneală)
const XJOS = BOT[0] + 70; // unde stă omulețul în fața mașinii

// ——— timp: mașina pornește, apoi „timp oprit” cât se lucrează ———
const T_SWEEP = [1040, 1130] as const; // secunda de drum (încetinită de 3×)
const vMas = (f: number) =>
	pista(f, [
		[262, 0],
		[340, vmax, E.inOut],
	]);
// îngheț: 0 = timpul curge, 1 = oprit
const inghet = (f: number) => (f < 430 ? 0 : f < T_SWEEP[0] ? prog(f, 430, 452) : f < T_SWEEP[1] ? 0 : 1);
const sMas = integreaza((f) => (f >= T_SWEEP[0] && f < T_SWEEP[1] ? vmax / 3 : vMas(f) * (1 - inghet(f))), PN_DURATA);
const sSweep = (f: number) => sMas(f) - sMas(T_SWEEP[0]); // metri parcurși în „secunda” măturată
const D1 = vmax; // 87,75 m într-o secundă

// ——— jetoanele de intrare, puse pe sol ———
const J_POS: P2[] = [
	[250, SOL_Y - 34],
	[465, SOL_Y - 34],
	[680, SOL_Y - 34],
];

// ——— omulețul ———
const xIntra = (f: number) => pista(f, [[10, -90], [100, 330, E.lin], [118, 350, E.out]]);
const xSpreMas = (f: number) => pista(f, [[200, 445], [236, X0 - 40, E.inOut]]);
const xPas = (f: number) => pista(f, [[148, 350], [168, 445, E.inOut]]);

export const om = actor(
	[
		[0, (f) => ({poza: mersCuJeton((xIntra(f) + 90) / OM_H), gx: xIntra(f), gy: SOL_Y, dir: 1})],
		// pune jetoanele jos de două ori, cu ritm diferit: se apleacă, se ridică, un pas, se apleacă iar
		[118, (f) => ({poza: amesteca(POZE.caraJeton, POZE.puneJeton, prog(f, 118, 130, E.inOut) - prog(f, 134, 148, E.inOut)), gx: 350, gy: SOL_Y, dir: 1})],
		[148, (f) => ({poza: mersCuJeton((xPas(f) - 350) / OM_H), gx: xPas(f), gy: SOL_Y, dir: 1})],
		[168, (f) => ({poza: amesteca(POZE.caraJeton, POZE.puneJeton, prog(f, 168, 178, E.inOut) - prog(f, 182, 194, E.inOut)), gx: 445, gy: SOL_Y, dir: 1})],
		[194, () => ({poza: {...POZE.priveste, cap: 4}, gx: 445, gy: SOL_Y, dir: 1})],
		[200, (f) => ({poza: mers((xSpreMas(f) - 445) / OM_H), gx: xSpreMas(f), gy: SOL_Y, dir: 1})],
		[236, () => ({poza: POZE.ghemuireSalt, gx: X0 - 40, gy: SOL_Y, dir: 1})],
		[
			246,
			(f) => {
				const t = prog(f, 246, 266, E.lin);
				return {poza: POZE.inAer, gx: mix(X0 - 40, ACOP[0], E.inOut(t)), gy: mix(SOL_Y, ACOP[1], t) - Math.sin(Math.PI * t) * 80, dir: 1};
			},
		],
		[266, () => ({poza: POZE.aterizare, gx: ACOP[0], gy: ACOP[1], dir: 1})],
		// pe acoperiș: poza e funcția forței aerului; la v_max e la extrem (culcat, agățat). Când timpul se oprește,
		// vântul încetează și omulețul se ridică.
		[280, (f) => peAcoperis(k * vMas(f) * vMas(f) * (1 - inghet(f)), f, X0)],
		[465, () => ({poza: POZE.ghemuireSalt, gx: ACOP[0], gy: ACOP[1], dir: 1})],
		[
			475,
			(f) => {
				const t = prog(f, 475, 500, E.lin);
				return {poza: POZE.inAer, gx: mix(ACOP[0], XJOS, E.inOut(t)), gy: mix(ACOP[1], SOL_Y, t * t) - Math.sin(Math.PI * t) * 50, dir: 1};
			},
		],
		[500, () => ({poza: POZE.aterizare, gx: XJOS, gy: SOL_Y, dir: -1})],
		// ridică RULARE ca pe o bară (mâinile pe săgeată), apoi o urmărește
		[
			514,
			(f) => {
				const s: Stare = {poza: POZE.sta, gx: XJOS, gy: SOL_Y, dir: -1};
				const c = mijlocRul(f);
				const ant = prog(f, 514, 528);
				const p = cuMaini({...POZE.impingeAnticipare, py: mix(0.43, 0.36, ant)}, asezare(s), [c[0] + 8, c[1] - 4], [c[0] - 8, c[1] - 4]);
				return {...s, poza: amesteca(p, POZE.priveste, prog(f, 566, 584, E.inOut))};
			},
		],
		[590, (f) => ({poza: {...POZE.priveste, cap: pista(f, [[590, 0], [640, 12]])}, gx: XJOS, gy: SOL_Y, dir: -1})],
		[680, () => ({poza: POZE.arata, gx: XJOS, gy: SOL_Y, dir: -1})],
		[800, () => ({poza: {...POZE.priveste, cap: 8}, gx: XJOS, gy: SOL_Y, dir: -1})],
		// înapoi pe acoperiș pentru secunda măturată
		[930, () => ({poza: POZE.ghemuireSalt, gx: XJOS, gy: SOL_Y, dir: -1})],
		[
			940,
			(f) => {
				const t = prog(f, 940, 965, E.lin);
				return {poza: POZE.inAer, gx: mix(XJOS, ACOP[0], E.inOut(t)), gy: mix(SOL_Y, ACOP[1], t) - Math.sin(Math.PI * t) * 90, dir: -1};
			},
		],
		[965, () => ({poza: POZE.aterizare, gx: ACOP[0], gy: ACOP[1], dir: -1})],
		[985, () => ({poza: {...POZE.arata, mAy: -0.02}, gx: ACOP[0], gy: ACOP[1], dir: -1})],
		// secunda măturată: timpul curge iar, vântul de la v_max îl culcă pe acoperiș; apoi timpul se oprește
		[1024, (f) => peAcoperis(Fra * (prog(f, 1036, 1050, E.inOut) - prog(f, 1128, 1146, E.inOut)), f, X0)],
		// (în negru) coboară la roata din spate
		[1316, () => ({poza: POZE.sta, gx: xRS - 70, gy: SOL_Y, dir: 1})],
		[1340, (f) => ({poza: mers((xOmAx(f) - xRS) / OM_H), gx: xOmAx(f), gy: SOL_Y, dir: 1})],
		[1440, (f) => ({poza: {...POZE.arata, mAy: 0.1}, gx: xOmAx(f), gy: SOL_Y, dir: 1})],
		[1570, (f) => ({poza: {...POZE.priveste, cap: pista(f, [[1570, 0], [1600, -14], [1650, -14], [1670, 0]])}, gx: xOmAx(1440), gy: SOL_Y, dir: 1})],
		[1690, () => ({poza: POZE.caraJeton, gx: xOmAx(1440), gy: SOL_Y, dir: 1})],
		[1702, (f) => ({poza: mersCuJeton(((f - 1702) * 4) / OM_H), gx: xOmAx(1440) + (f - 1702) * 4, gy: SOL_Y, dir: 1})],
	],
	9,
);

// ——— transmisia: roata → cutie → motor (line art peste caroserie) ———
const AX_Y = SOL_Y - R * PPM;
const CUTIE = {x: xRS + 0.75 * PPM, l: 0.5 * PPM, h: 0.36 * PPM};
const MOTOR: P2 = [xRS + 1.85 * PPM, AX_Y];
const xTokAx = (f: number) =>
	pista(f, [
		[1345, xRS],
		[1395, CUTIE.x + CUTIE.l / 2, E.inOut],
		[1420, CUTIE.x + CUTIE.l / 2],
		[1450, MOTOR[0], E.inOut],
	]);
const xOmAx = (f: number) => clamp(xTokAx(f) - 40, xRS - 70, 99999);

// ——— săgețile: AER (din bot) și RULARE (la roata din față), apoi TRACȚIUNE ———
// RULARE se ridică și se pune în prelungirea AER (520–565), apoi amândouă se întorc spre înainte (590–650)
const ridica = (f: number) => prog(f, 520, 565, E.obiect);
const mijlocRul = (f: number): P2 => {
	const t = ridica(f);
	const a: P2 = [xRF - lRul / 2, yRul];
	const b: P2 = [BOT[0] - lAer - lRul / 2, yAer];
	return [mix(a[0], b[0], t), mix(a[1], b[1], t) - Math.sin(Math.PI * t) * 60];
};
const intoarce = (f: number) => prog(f, 590, 650, E.obiect);
const combinata = (f: number): {p1: P2; p2: P2} => {
	const t = intoarce(f);
	const cA: P2 = [BOT[0] - lTot / 2, yAer];
	const cB: P2 = [xRS + lTot / 2, yT];
	const c: P2 = [mix(cA[0], cB[0], t), mix(cA[1], cB[1], t) - Math.sin(Math.PI * t) * 90];
	const th = mix(Math.PI, 0, t);
	const u: P2 = [Math.cos(th), -Math.sin(th)];
	return {p1: [c[0] - (u[0] * lTot) / 2, c[1] - (u[1] * lTot) / 2], p2: [c[0] + (u[0] * lTot) / 2, c[1] + (u[1] * lTot) / 2]};
};

// ——— camera ———
const XST = xRS - D1 * PPM; // începutul dreptunghiului măturat
// Plan A (secunda măturată): mașina în treimea din dreapta, ≥ 250 px; dreptunghiul crește în spatele ei.
// Tăietură pe negru → plan B, fix: tot dreptunghiul (forță × drum într-o secundă) cu cotele lui.
// Tăietură pe negru → plan C: roata din spate, de aproape.
const ZA = 0.55;
const CAM_A = {x: X0 + 2.4 * PPM - (0.68 - 0.5) * (1920 / ZA), y: SOL_Y - (0.62 - 0.5) * (1080 / ZA), z: ZA};
const ZB = 0.175;
const CAM_B = {x: (XST + X0 + MASINA.lungime * PPM) / 2, y: SOL_Y - (0.6 - 0.5) * (1080 / ZB), z: ZB};
const TAIE_B = 1139;
const TAIE_C = 1321;
export const camera = (f: number): Camera => {
	if (f >= TAIE_B && f < TAIE_C) return CAM_B;
	const z = pista(f, [
		[180, 1],
		[300, 1.05, E.camera],
		[800, 1.05],
		[860, 1.14, E.camera],
		[930, 1.05, E.camera],
		[1010, ZA, E.camera],
		[TAIE_B, ZA],
		[TAIE_C, 1.6],
		[1560, 1.6],
		[1660, 0.95, E.camera],
	]);
	const x = pista(f, [
		[180, 960],
		[300, 1040, E.camera],
		[800, 1040],
		[860, xRS + lTot * 0.6, E.camera],
		[930, 1040, E.camera],
		[1010, CAM_A.x, E.camera],
		[TAIE_B, CAM_A.x],
		[TAIE_C, xRS + 0.9 * PPM],
		[1560, xRS + 0.9 * PPM],
		[1660, 1080, E.camera],
	]);
	const y = pista(f, [
		[180, 540],
		[300, 560, E.camera],
		[800, 560],
		[860, SOL_Y - 60, E.camera],
		[930, 560, E.camera],
		[1010, CAM_A.y, E.camera],
		[TAIE_B, CAM_A.y],
		[TAIE_C, AX_Y - 70],
		[1560, AX_Y - 70],
		[1660, 560, E.camera],
	]);
	if (f >= TAIE_C) return {x: f < 1560 ? xRS + 0.9 * PPM : x, y: f < 1560 ? AX_Y - 70 : y, z: f < 1560 ? 1.6 : z};
	return {x, y, z};
};
const scufunda = (f: number, a: number, b: number) => Math.min(prog(f, a, a + 8, E.inOut), 1 - prog(f, b - 8, b, E.inOut));
/** Negrul: intrarea, cele două tăieturi și ieșirea (toate straturile odată). */
export const negruPn = (f: number) =>
	Math.max(f < 60 ? 1 - prog(f, 34, 60, E.inOut) : 0, scufunda(f, TAIE_B - 10, TAIE_B + 10), scufunda(f, TAIE_C - 11, TAIE_C + 9), prog(f, 1712, 1734, E.inOut));

export const ActPn: React.FC<{f: number}> = ({f}) => {
	const cam = camera(f);
	const v = f >= T_SWEEP[0] && f < T_SWEEP[1] ? vmax : vMas(f) * (1 - inghet(f));
	const s = sMas(f);
	const st = om(f);
	const ing = inghet(f);
	const unZ = 1 / cam.z; // text de mărime constantă pe ecran

	// săgețile separate (până la întoarcere)
	const oSep = vizibil(f, 360, 600, 14, 1);
	const pAer = prog(f, 372, 395, E.out);
	const pRul = prog(f, 402, 420, E.out);
	const rc = mijlocRul(f);
	const t = ridica(f);
	const cul = (c1: string, c2: string, x: number) => (x < 0.5 ? c1 : c2);
	// săgeata combinată (după 590) și TRACȚIUNE (pe sol, cerneală)
	const cb = combinata(f);
	const oComb = f >= 590 ? 1 : 0;
	const peSol = intoarce(f) > 0.92;
	const oTr = vizibil(f, 590, 1290, 1, 20);

	// formule și numere
	const oFt = vizibil(f, 655, 880, 12, 18);
	const termFt = [
		{tex: 'F_t', o: prog(f, 655, 667, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 655, 667, E.iese)},
		{tex: 'F_{ra}', o: prog(f, 668, 680, E.iese)},
		{tex: '+', tip: 'bin' as const, o: prog(f, 680, 692, E.iese)},
		{tex: 'F_f', o: prog(f, 680, 692, E.iese)},
	];
	const oNrFt = vizibil(f, 712, 1000, 12, 18);
	const oCotaAer = vizibil(f, 815, 930, 14, 14);

	// dreptunghiul măturat: înălțimea = forța, lungimea = drumul în 1 s
	const dSw = clamp(sSweep(f), 0, D1) * PPM;
	const oRect = vizibil(f, T_SWEEP[0], 1310, 1, 14);
	const cond = prog(f, 1290, 1312, E.inOut);
	const xRectSt = xRS - dSw; // capătul din stânga se mișcă odată cu drumul
	// plan B: cotele dreptunghiului (înălțimea = F_t, lățimea = drumul într-o secundă), apoi P_r = F_t · v
	const oCotaH = vizibil(f, 1160, 1300, 14, 12);
	const oCotaL = vizibil(f, 1172, 1300, 14, 12);
	const termPr = [
		{tex: 'P_r', o: prog(f, 1196, 1206, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 1196, 1206, E.iese)},
		{tex: 'F_t', o: prog(f, 1206, 1216, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 1206, 1216, E.iese)},
		{tex: 'v', o: prog(f, 1206, 1216, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 1226, 1236, E.iese)},
		{tex: texNr(Ft, 1), o: prog(f, 1226, 1236, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 1236, 1246, E.iese)},
		{tex: texNr(D1, 2), o: prog(f, 1236, 1246, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 1256, 1266, E.iese)},
		{tex: `${texNr(D.pilot.Pr_vmax / 1000, 1)}\\,\\mathrm{kW}`, o: prog(f, 1256, 1266, E.iese)},
	];

	// jetonul P_r: din dreptunghi, la roată, prin cutie spre motor
	// (condensat în plan B, apare la roată după tăietură)
	const jet: P2 = f < TAIE_C ? [mix(XST, xRS, 0.5), SOL_Y - lTot / 2] : [xTokAx(f), SOL_Y + 46]; // pe sol, sub transmisie (nu peste omuleț)
	const crescut = prog(f, 1418, 1432, E.membru);
	const devinePn = prog(f, 1530, 1550, E.inOut);
	const oCaldura = vizibil(f, 1395, 1520, 8, 25);
	const oTrans = vizibil(f, 1320, 1600, 20, 30);
	const oFPn = vizibil(f, 1455, 1545, 12, 14);
	const termPn = [
		{tex: 'P_n', o: prog(f, 1455, 1465, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 1455, 1465, E.iese)},
		{tex: '\\dfrac{P_r}{\\eta_{tr}}', o: prog(f, 1466, 1478, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 1490, 1500, E.iese)},
		{tex: `\\dfrac{${texNr(D.pilot.Pr_vmax / 1000, 1)}}{${texNr(D.pilot.eta_tr, 2)}}`, o: prog(f, 1490, 1500, E.iese)},
	];
	// sfârșitul: cele trei motoare, la locul lor (unul pe puntea din față, două pe cea din spate);
	// regula pe care P_n o impune alegerii motoarelor
	const oMotoare = vizibil(f, 1600, 1740, 30, 1);
	const POS_PN: P2 = [X0 + 3.55 * PPM, SOL_Y - 2.25 * PPM];
	const oRegula = vizibil(f, 1640, 1740, 14, 1);
	const termReg = [
		{tex: '\\textstyle\\sum P_{cont}', o: prog(f, 1640, 1652, E.iese)},
		{tex: '\\ge', tip: 'rel' as const, o: prog(f, 1652, 1662, E.iese)},
		{tex: 'P_n', o: prog(f, 1652, 1662, E.iese)},
	];

	const negru = negruPn(f);
	const stariFir = {P01: 'trecut', P02: 'trecut', F01: 'trecut'} as const;

	return (
		<Scena
			cam={cam}
			derulare={s * PPM}
			stalpi={vizibil(f, 262, 1290, 40, 40) * 0.8 * (1 - 0.6 * ing)}
			negru={negru}
			lume={
				<>
					<LiniiAer x0={X0} y0={SOL_Y} ppm={PPM} derulare={s} v={Math.max(v, vmax * 0.999 * prog(f, 262, 340))} densitate={0.9} o={vizibil(f, 280, 1290, 30, 30) * (1 - 0.65 * ing)} />
					{/* dreptunghiul: forță × distanța pe o secundă */}
					{oRect > 0.001 ? (
						<g opacity={oRect * (1 - cond)}>
							<rect x={xRectSt} y={SOL_Y - lTot} width={dSw} height={lTot} fill={L.arie} />
							<line x1={xRectSt} x2={xRectSt} y1={SOL_Y - lTot} y2={SOL_Y} stroke={L.linie2} strokeWidth={G.cota} vectorEffect="non-scaling-stroke" />
							<line x1={xRectSt} x2={xRS} y1={SOL_Y - lTot} y2={SOL_Y - lTot} stroke={L.linie} strokeWidth={G.sageata} vectorEffect="non-scaling-stroke" />
						</g>
					) : null}
					{/* plan B: cota înălțimii (stânga) și a lățimii (deasupra) */}
					<Cota x1={XST - 40 * unZ} y1={SOL_Y} x2={XST - 40 * unZ} y2={SOL_Y - lTot} p={prog(f, 1160, 1176)} o={oCotaH * (1 - cond)} culoare={L.linie2} />
					<Cota x1={XST} y1={SOL_Y - lTot - 30 * unZ} x2={xRS} y2={SOL_Y - lTot - 30 * unZ} p={prog(f, 1172, 1192)} o={oCotaL * (1 - cond)} culoare={L.linie2} />
					{/* motoarele, la locul lor în mașină (contur întrerupt: încă nealese) */}
					{oMotoare > 0.001 ? (
						<g opacity={oMotoare} fill="none" stroke={L.linie2} strokeDasharray="4 5" strokeWidth={1.2}>
							<circle cx={xRS - 7} cy={AX_Y} r={0.2 * PPM} vectorEffect="non-scaling-stroke" opacity={prog(f, 1600, 1630)} />
							<circle cx={xRS + 7} cy={AX_Y - 4} r={0.2 * PPM} vectorEffect="non-scaling-stroke" opacity={prog(f, 1610, 1640)} />
							<circle cx={xRF} cy={AX_Y} r={0.2 * PPM} vectorEffect="non-scaling-stroke" opacity={prog(f, 1620, 1650)} />
						</g>
					) : null}
					<Masina x0={X0} y0={SOL_Y} ppm={PPM} unghiRoti={s / R} viteza={v} r={R} trasare={prog(f, 40, 90, E.inOut)} />
					{/* transmisia (line art peste caroserie) */}
					{oTrans > 0.001 ? (
						<g opacity={oTrans}>
							<Linie x1={xRS} y1={AX_Y} x2={MOTOR[0] - 0.25 * PPM} y2={AX_Y} culoare={L.linie2} />
							<rect x={CUTIE.x} y={AX_Y - CUTIE.h / 2} width={CUTIE.l} height={CUTIE.h} rx={3} fill={L.umplere} stroke={L.linie} strokeWidth={G.contur} vectorEffect="non-scaling-stroke" />
							<ellipse cx={CUTIE.x + CUTIE.l * 0.62} cy={AX_Y + CUTIE.h * 0.18} rx={CUTIE.l * 0.16} ry={CUTIE.h * 0.14} fill={L.caldura} opacity={oCaldura} />
							<circle cx={MOTOR[0]} cy={MOTOR[1]} r={0.25 * PPM} fill={L.umplere} stroke={L.linie2} strokeDasharray="3 4" strokeWidth={G.contur} vectorEffect="non-scaling-stroke" />
						</g>
					) : null}
					{/* AER și RULARE, separate */}
					<Sageata x1={BOT[0]} y1={yAer} x2={BOT[0] - lAer} y2={yAer} p={pAer} o={oSep} />
					{f < 590 ? (
						<Sageata
							x1={rc[0] + lRul / 2}
							y1={rc[1]}
							x2={rc[0] - lRul / 2}
							y2={rc[1]}
							p={pRul}
							o={vizibil(f, 400, 600, 10, 1)}
							culoare={cul(L.cerneala, L.linie2, t)}
						/>
					) : null}
					{/* combinată, apoi TRACȚIUNE pe sol */}
					{oComb && !peSol ? (
						<>
							<Sageata x1={cb.p1[0]} y1={cb.p1[1]} x2={cb.p2[0]} y2={cb.p2[1]} />
							<Linie x1={cb.p1[0]} y1={cb.p1[1]} x2={mix(cb.p1[0], cb.p2[0], lRul / lTot)} y2={mix(cb.p1[1], cb.p2[1], lRul / lTot)} culoare={L.linie2} w={G.sageata * 1.6} />
						</>
					) : null}
					{oComb && peSol ? (
						<>
							<Sageata x1={xRS} y1={yT} x2={xRS + lTot} y2={yT} o={oTr} culoare={L.cerneala} />
							<Linie x1={xRS} y1={yT} x2={xRS + lRul} y2={yT} culoare={L.cerneala2} w={G.sageata * 1.6} o={oTr} />
						</>
					) : null}
					<Cota x1={xRS} y1={yT + 22} x2={xRS + lTot} y2={yT + 22} p={prog(f, 690, 712)} o={vizibil(f, 690, 1000, 10, 18)} culoare={L.cerneala2} />
					<Cota x1={xRS + lRul} y1={yT - 16} x2={xRS + lTot} y2={yT - 16} p={prog(f, 815, 835)} o={oCotaAer} culoare={L.cerneala2} />
					<OmuletDin s={st} o={f < 10 ? 0 : 1} />
				</>
			}
			html={
				<>
					{/* jetoanele de intrare: cărate (doar simbolul de sus), apoi puse pe sol unul câte unul */}
					{f < 126 ? <JetonLume p={maini(st)} simbol="F_{ra}(v)" compact teanc={3} scala={0.6} o={f < 10 ? 0 : 1} /> : null}
					{f >= 126 && f < 172 ? <JetonLume p={maini(st)} simbol="F_f" compact teanc={2} scala={0.6} /> : null}
					{f >= 126 ? <JetonLume p={f < 360 ? zbor(f, 126, 138, maini(om(126)), J_POS[0], 10) : zbor(f, 360, 385, J_POS[0], [BOT[0] - lAer / 2, yAer - 30], 80)} simbol="F_{ra}(v)" valoare={`${ro(k, 3)}·v²`} varianta="functie" curba={(u) => u * u} id="F01" scala={0.62} compact={f < 136} o={1 - prog(f, 378, 388)} /> : null}
					{f >= 172 ? <JetonLume p={f < 395 ? zbor(f, 172, 184, maini(om(172)), J_POS[1], 10) : zbor(f, 395, 418, J_POS[1], [xRF - lRul / 2, yRul + 30], 70)} simbol="F_f" valoare={ro(Ff, 1)} unitate="N" id="F01" scala={0.62} compact={f < 182} o={1 - prog(f, 412, 420)} /> : null}
					{f >= 176 ? <JetonLume p={f < 300 ? zbor(f, 176, 196, maini(om(176)), J_POS[2], 45) : zbor(f, 300, 330, J_POS[2], [BOT[0] + 70, yAer + 20], 90)} simbol="v_{max}" valoare={ro(D.vehicul.vmax_kmh, 1)} unitate="km/h" id="P01" scala={0.62} compact={f < 190} o={1 - prog(f, 324, 334)} /> : null}
					<InLume x={BOT[0] + 18} y={yAer + 20} ax={0} o={vizibil(f, 330, 470, 10, 14)}>
						<Numar v={ro(D.vehicul.vmax_kmh, 1)} u="km/h" />
					</InLume>

					<InLume x={BOT[0] + 18} y={yAer - 14} ax={0} o={oSep * (1 - prog(f, 450, 470))}>
						<Eticheta>aer</Eticheta>
					</InLume>
					<InLume x={xRF - lRul - 12} y={yRul} ax={1} o={vizibil(f, 405, 470, 10, 14)}>
						<Eticheta culoare={L.cerneala2}>rulare</Eticheta>
					</InLume>
					<InLume x={xRS + lTot + 16} y={yT} ax={0} o={vizibil(f, 650, 1000, 14, 18)}>
						<Eticheta culoare={L.cerneala2}>tracțiune</Eticheta>
					</InLume>
					<InLume x={xRS + lTot / 2} y={yT + 104} o={oFt}>
						<Formula termeni={termFt} culoare={L.cerneala} />
					</InLume>
					<InLume x={xRS + lTot / 2} y={yT + 52} o={oNrFt}>
						<Numar v={ro(Ft, 1)} u="N" culoare={L.cerneala} />
					</InLume>
					<InLume x={xRS + (lRul + lTot) / 2} y={yT - 40} o={oCotaAer}>
						<Eticheta culoare={L.cerneala2}>{`aer ${ro(D.pilot.cota_aer_vmax * 100, 1)} %`}</Eticheta>
					</InLume>

					{/* plan B: cotele și formula (mărime constantă pe ecran) */}
					<InLume x={XST - 52 * unZ} y={SOL_Y - lTot / 2} ax={1} o={oCotaH * (1 - cond)} scala={unZ}>
						<Numar v={ro(Ft, 1)} u="N" />
					</InLume>
					<InLume x={(XST + xRS) / 2} y={SOL_Y - lTot - 48 * unZ} ay={1} o={oCotaL * (1 - cond)} scala={unZ}>
						<Numar v={ro(D1, 2)} u="m" />
					</InLume>
					<InLume x={(XST + xRS) / 2} y={SOL_Y - lTot - 150 * unZ} ay={1} o={vizibil(f, 1196, 1300, 12, 12) * (1 - cond)} scala={unZ}>
						<Formula termeni={termPr} />
					</InLume>

					{/* jetonul P_r → P_n */}
					{f >= 1290 ? (
						<JetonLume
							p={f < 1600 ? jet : f < 1655 ? [mix(jet[0], MOTOR[0] + 0.2 * PPM, prog(f, 1600, 1640)), mix(jet[1], AX_Y - 70, prog(f, 1600, 1640))] : zbor(f, 1655, 1672, [MOTOR[0] + 0.2 * PPM, AX_Y - 70], maini(st), 20)}
							simbol={devinePn < 0.5 ? 'P_r' : 'P_n'}
							valoare={devinePn < 0.5 ? ro(D.pilot.Pr_vmax / 1000, 1) : ro(D.tractiune.P_n / 1000, 1)}
							unitate="kW"
							id="F05"
							o={cond}
							scala={0.62 * (1 + 0.08 * crescut) * Math.max(1, 1 / cam.z)}
						/>
					) : null}
					<InLume x={CUTIE.x + CUTIE.l / 2} y={AX_Y + CUTIE.h / 2 + 22} o={vizibil(f, 1405, 1500, 10, 14)}>
						<Eticheta>pierderi 1 %</Eticheta>
					</InLume>
					<InLume x={xRS - 0.2 * PPM} y={AX_Y - 2.05 * PPM} o={oFPn} scala={0.7}>
						<Formula termeni={termPn} />
					</InLume>
					<InLume x={POS_PN[0]} y={POS_PN[1]} o={oRegula}>
						<Formula termeni={termReg} />
					</InLume>
				</>
			}
			ecran={
				<>
					<Fir
						stari={stariFir}
						curent="F05"
						jetoane={f > 1700 ? ['P01', 'P02', 'F01', 'F05'] : ['P01', 'P02', 'F01']}
						fire={[{...laEcran(cam, maini(st)[0], maini(st)[1]), id: 'URM', p: prog(f, 1664, 1690, E.inOut) * (1 - prog(f, 1700, 1712))}]}
					/>
				</>
			}
			deasupra={<TitluAct titlu="Actul II · Viteza maximă" oTitlu={vizibil(f, 4, 44, 12, 14)} />}
		/>
	);
};
