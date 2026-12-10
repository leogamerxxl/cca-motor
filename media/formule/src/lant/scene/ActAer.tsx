// PILOT A — Actul I · „Drumul și aerul” (F01, rezistențele). lant/STORYBOARD.md, Partea 2.
// Intră: jetoanele M, S, C_x (prolog). Ies: F_f = 300,4 N și jetonul-funcție F_ra(v) = k·v².
import React from 'react';
import {LiniiAer} from '../kit/Aer';
import {Fir} from '../kit/Fir';
import {Formula, texNr} from '../kit/Formula';
import {Grafic, TitluAct} from '../kit/Grafic';
import {acoperis, Masina, MASINA} from '../kit/Masina';
import {Cota, Eticheta, Numar, Sageata} from '../kit/Masura';
import {alearga, impingeMers, mersCuJeton, mers} from '../kit/rig/miscare';
import {POZE} from '../kit/rig/poze';
import {amesteca, P2, Poza} from '../kit/rig/schelet';
import {Camera, InLume, Scena} from '../kit/Scena';
import {H, L, SOL_Y, T} from '../kit/tema';
import {E, clamp, integreaza, mix, pista, prog, vizibil} from '../kit/timp';
import {actor, apropie, asezare, cuMaini, D, efort, JetonLume, maini, OM_H, OmuletDin, peAcoperis, PPM, ro, Stare, zbor} from './comun';

export const AER_DURATA = 2575;

// ——— date (numai din date.json) ———
const M = D.vehicul.M;
const Ff = D.tractiune.Ff;
const k = D.aer.k_aer;
const vmax = D.vehicul.vmax; // m/s
const v50 = D.aer.v50_kmh / 3.6;
const v100 = D.aer.v100_kmh / 3.6;
const R = D.constante.r;
const C = D.constante;
const V = D.vehicul;

// ——— așezarea lumii ———
const X0 = 980; // capătul din spate al mașinii
const xRF = X0 + MASINA.xFata * PPM; // pata de contact a roții din față
const BOT: P2 = [X0 + MASINA.lungime * PPM + 6, SOL_Y - 0.8 * PPM];
const ACOP: P2 = [X0 + 2.3 * PPM, SOL_Y - acoperis(2.3) * PPM]; // unde stă omulețul pe acoperiș
const S1 = (0.4 * H) / 1000; // px/N (rularea și aerul la viteze mici)
const S2 = (0.06 * H) / 1000; // px/N (spre v_max)

// ——— viteza mașinii (m/s) pe cadre și drumul parcurs ———
const vMas = (f: number) =>
	pista(f, [
		[640, 0],
		[720, 1.0, E.in],
		[1110, 1.0],
		[1200, 3.0, E.in],
		[1480, v50, E.inOut],
		[1650, v50],
		[1740, v100, E.inOut],
		[1990, v100],
		[2110, vmax, E.inOut],
		[2170, vmax],
		[2290, 0, E.inOut],
	]);
const sMas = integreaza(vMas, AER_DURATA);
const scala = (f: number) => mix(S1, S2, prog(f, 2000, 2032, E.inOut));

// ——— omulețul ———
const xIntra = (f: number) =>
	pista(f, [
		[20, -80],
		[155, 460, E.lin],
		[185, 515, E.out],
	]);
const xSpreMas = (f: number) =>
	pista(f, [
		[300, 515],
		[410, 1140, E.inOut],
	]);
const xSpate = (f: number) =>
	pista(f, [
		[500, 1140],
		[585, 880, E.inOut],
	]);
const MANA_SPATE: P2 = [X0 + MASINA.contactSpate[0] * PPM - 5, SOL_Y - MASINA.contactSpate[1] * PPM];
const MANA_SPATE_B: P2 = [MANA_SPATE[0] - 2, MANA_SPATE[1] + 6];
// punctul de sprijin la împingere: umărul la 0,86 din brațul întins față de palme (palmele ating tabla)
const xImp = apropie(POZE.impinge, MANA_SPATE, SOL_Y, 1);
const JETON_ACOP: P2 = [X0 + 2.45 * PPM, SOL_Y - 1.445 * PPM - 13];

const cuPriveste = (p: Poza, cap: number): Poza => ({...p, cap});
const segSpreMas = (f: number): Stare => ({poza: mersCuJeton((xSpreMas(f) - 515) / OM_H + 0.3), gx: xSpreMas(f), gy: SOL_Y, dir: 1});

export const om = actor(
	[
		[0, (f) => ({poza: mersCuJeton((xIntra(f) + 80) / OM_H), gx: xIntra(f), gy: SOL_Y, dir: 1})],
		[183, (f) => ({poza: cuPriveste(POZE.caraJeton, pista(f, [[205, 0], [222, 11]])), gx: 515, gy: SOL_Y, dir: 1})],
		[300, (f) => segSpreMas(f)],
		[
			412,
			(f) => {
				const s: Stare = {poza: POZE.sta, gx: 1140, gy: SOL_Y, dir: 1};
				const j = jetonM(f);
				const pus = prog(f, 450, 476, E.inOut);
				const p = cuMaini({...POZE.sta, cap: -10, tr: -2}, asezare(s), [j[0] - 6, j[1] + 10], [j[0] + 6, j[1] + 12]);
				return {...s, poza: amesteca(p, {...POZE.priveste, cap: -4}, pus)};
			},
		],
		[500, (f) => ({poza: mers((1140 - xSpate(f)) / OM_H), gx: xSpate(f), gy: SOL_Y, dir: -1})],
		// se întoarce spre mașină, își mută greutatea înapoi (anticipare), apoi pune palmele și împinge
		[586, (f) => ({poza: {...POZE.sta, cap: pista(f, [[586, 0], [600, 8]])}, gx: 880, gy: SOL_Y, dir: 1})],
		[
			602,
			(f) => {
				const gx = mix(880, xImp, prog(f, 602, 622, E.inOut));
				const s: Stare = {poza: POZE.sta, gx, gy: SOL_Y, dir: 1};
				// 602–612: greutatea înapoi, brațele se ridică; 612–626: se lasă în față, palmele pe tablă
				const inapoi = {...POZE.pasInapoi, mAx: 0.2, mAy: -0.12, mBx: 0.18, mBy: -0.13};
				const ant = cuMaini(POZE.impingeAnticipare, asezare(s), MANA_SPATE, MANA_SPATE_B);
				const imp = cuMaini(efort(impingeMers((sMas(f) * PPM) / OM_H), f, 660, 0.6), asezare(s), MANA_SPATE, MANA_SPATE_B);
				const p = f < 612 ? amesteca(POZE.sta, inapoi, prog(f, 602, 612, E.inOut)) : f < 640 ? amesteca(inapoi, ant, prog(f, 612, 628, E.efort)) : amesteca(ant, imp, prog(f, 640, 656, E.efort));
				return {...s, poza: p};
			},
		],
		[
			1110,
			(f) => {
				const extra = pista(f, [
					[1110, 0],
					[1170, 30, E.inOut],
				]);
				const gx = xImp + extra;
				return {poza: alearga((sMas(f) * PPM + extra) / OM_H), gx, gy: SOL_Y, dir: 1};
			},
		],
		[1166, () => ({poza: POZE.ghemuireSalt, gx: xImp + 30, gy: SOL_Y, dir: 1})],
		[
			1178,
			(f) => {
				const t = prog(f, 1178, 1198, E.lin);
				const gx = mix(xImp + 30, ACOP[0], E.inOut(t));
				const gy = mix(SOL_Y, ACOP[1], t) - Math.sin(Math.PI * t) * 70;
				return {poza: POZE.inAer, gx, gy, dir: 1};
			},
		],
		[1198, () => ({poza: POZE.aterizare, gx: ACOP[0], gy: ACOP[1], dir: 1})],
		// pe acoperiș: poza este o funcție de forța aerului F_ra = k·v² (nu de timp): v² se simte
		[
			1212,
			(f) =>
				peAcoperis(
					k * vMas(f) * vMas(f),
					f,
					X0,
					2.3,
					1,
					pista(f, [
						[1850, 0],
						[1872, 16],
						[1905, 16],
						[1925, 0],
					]),
				),
		],
		[2200, (f) => ({poza: {...POZE.gandeste, cap: pista(f, [[2200, 4], [2230, 14]])}, gx: ACOP[0], gy: ACOP[1], dir: -1})],
		// scoate S și C_x din buzunar (2228–2240), apoi arată spre rândul cu numere (2300–2350)
		[2226, () => ({poza: {...POZE.sta, mAx: 0.06, mAy: -0.26, cap: 6}, gx: ACOP[0], gy: ACOP[1], dir: -1})],
		[2246, () => ({poza: {...POZE.arata, mAy: 0.06, cap: 8}, gx: ACOP[0], gy: ACOP[1], dir: -1})],
		[2268, (f) => ({poza: {...POZE.gandeste, cap: pista(f, [[2268, 6], [2300, 14]])}, gx: ACOP[0], gy: ACOP[1], dir: -1})],
		[2300, () => ({poza: {...POZE.arata, mAy: -0.02, cap: 10}, gx: ACOP[0], gy: ACOP[1], dir: -1})],
		[2352, () => ({poza: {...POZE.priveste, cap: 12}, gx: ACOP[0], gy: ACOP[1], dir: -1})],
		[2402, () => ({poza: POZE.ghemuireSalt, gx: ACOP[0], gy: ACOP[1], dir: 1})],
		[
			2416,
			(f) => {
				const t = prog(f, 2416, 2442, E.lin);
				const gx = mix(ACOP[0], 1520, E.inOut(t));
				const gy = mix(ACOP[1], SOL_Y, t * t) - Math.sin(Math.PI * t) * 40;
				return {poza: POZE.inAer, gx, gy, dir: 1};
			},
		],
		[2442, () => ({poza: POZE.aterizare, gx: 1520, gy: SOL_Y, dir: 1})],
		[2458, () => ({poza: POZE.caraJeton, gx: 1520, gy: SOL_Y, dir: 1})],
		[2484, (f) => ({poza: mersCuJeton(((f - 2484) * 4.2) / OM_H), gx: 1520 + (f - 2484) * 4.2, gy: SOL_Y, dir: 1})],
	],
	9,
);

// ——— jetonul M: cărat, pus pe acoperiș, apoi alunecă în formulă ———
const FORM_F: P2 = [xRF - 65, SOL_Y + 104]; // formula rulării, pe sol (cerneală)
const SLOT_M: P2 = [FORM_F[0] + 52, FORM_F[1]];
function jetonM(f: number): P2 {
	if (f < 420) return maini(segSpreMas(Math.min(f, 411)));
	if (f < 800) return zbor(f, 420, 452, maini(segSpreMas(411)), JETON_ACOP, 26);
	return zbor(f, 800, 832, JETON_ACOP, SLOT_M, 40);
}

// ——— camera ———
export const camera = (f: number): Camera => {
	const z = pista(f, [
		[300, 1],
		[420, 1.15, E.camera],
		[1995, 1.15],
		[2110, 0.85, E.camera],
		[2160, 0.85],
		[2230, 1.0, E.camera],
	]);
	const x = pista(f, [
		[300, 960],
		[420, 1080, E.camera],
		[1995, 1080],
		[2110, 1000, E.camera],
		[2160, 1000],
		[2230, 860, E.camera],
	]);
	const y = pista(f, [
		[300, 540],
		[420, 600, E.camera],
		[1995, 600],
		[2110, 560, E.camera],
		[2160, 560],
		[2230, 520, E.camera],
	]);
	return {x, y, z};
};

// ——— graficul F(v) ———
const GR = {x: 430, y: 600, l: 340, h: 250};
const uEgal = D.pilot.v_egal_kmh / D.vehicul.vmax_kmh;
const FORM_RA: P2 = [GR.x + GR.l * 0.62, GR.y - GR.h - 124];

export const negruAer = (f: number) => (f < 70 ? 1 - prog(f, 40, 70, E.inOut) : prog(f, 2545, 2570, E.inOut));

export const ActAer: React.FC<{f: number}> = ({f}) => {
	const cam = camera(f);
	const v = vMas(f);
	const s = sMas(f);
	const sc = scala(f);
	const st = om(f);

	// săgeata AER (din bot, spre spate) — crește cu v²
	const Fra = k * v * v;
	const oAer = vizibil(f, 1300, 2290, 15, 20);
	const lAer = Fra * sc;
	// săgeata RULARE (pe sol, în cerneală, la roata din față): identică la orice viteză
	const oRul = vizibil(f, 636, 2300, 18, 20);
	const pRul = prog(f, 636, 654, E.out);
	const lRul = Ff * sc;
	const yRul = SOL_Y + 16;

	// formula rulării, termen cu termen; condensată la 1160
	const cond = prog(f, 1160, 1180, E.inOut);
	const oFormF = vizibil(f, 730, 1160, 10, 18) * (f > 990 ? mix(1, 0.4, prog(f, 990, 1005)) : 1);
	const termF = [
		{tex: 'F_f', o: prog(f, 730, 740, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 730, 740, E.iese)},
		{tex: '\\mu_f', o: prog(f, 770, 780, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 770, 780, E.iese)},
		{tex: 'M', o: prog(f, 826, 836, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 826, 836, E.iese)},
		{tex: 'g', o: prog(f, 875, 885, E.iese)},
	];
	const oNrF = vizibil(f, 990, 1160, 10, 18);
	// rândul substituit (aceeași convenție ca în actul III): valorile intră sub simboluri, apoi rezultatul
	const termF2 = [
		{tex: texNr(C.mu_f, 3), o: prog(f, 990, 1000, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 1000, 1010, E.iese)},
		{tex: texNr(V.M, 1), o: prog(f, 1000, 1010, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 1010, 1020, E.iese)},
		{tex: texNr(C.g, 2), o: prog(f, 1010, 1020, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 1034, 1044, E.iese)},
		{tex: `${texNr(Ff, 1)}\\,\\mathrm{N}`, o: prog(f, 1034, 1044, E.iese)},
	];
	const jetF: P2 = f < 1185 ? [FORM_F[0], FORM_F[1] - 24] : zbor(f, 1185, 1215, [FORM_F[0], FORM_F[1] - 24], articulatiiPelvis(om(1215)), 50);

	// fantome și comparații
	const oGh50 = vizibil(f, 1650, 1845, 12, 15);
	const nGh = 1 + Math.floor(clamp((f - 1760) / 12, 0, 3));
	const cop = prog(f, 1862, 1900, E.obiect);
	const oCop = vizibil(f, 1860, 1965, 8, 18);
	const yAer = BOT[1];

	// graficul
	const oGr = vizibil(f, 1995, 2440, 20, 25);
	const pana = f < 2170 ? clamp(v / vmax) : 1;
	const oRef = vizibil(f, 1992, 2048, 10, 14);

	// formula aerului lângă grafic, construită pornind de la ce s-a văzut: v², ½·ρ, S·C_x, F_ra =
	// întâi se strâng formula și rândul cu numere, apoi apare jetonul (fără suprapunere)
	const condRa = prog(f, 2386, 2402, E.inOut);
	const aparRa = prog(f, 2400, 2416, E.iese);
	const termRa = [
		{tex: 'F_{ra}', o: prog(f, 2275, 2285, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 2275, 2285, E.iese)},
		{tex: '\\tfrac{1}{2}', o: prog(f, 2205, 2215, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 2205, 2215, E.iese)},
		{tex: '\\rho', o: prog(f, 2205, 2215, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 2250, 2260, E.iese)},
		{tex: 'S', o: prog(f, 2252, 2262, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 2250, 2260, E.iese)},
		{tex: 'C_x', o: prog(f, 2256, 2266, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 2175, 2185, E.iese)},
		{tex: 'v^2', o: prog(f, 2175, 2185, E.iese)},
	];
	const termRa2 = [
		{tex: 'k', o: prog(f, 2300, 2310, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 2300, 2310, E.iese)},
		{tex: '\\tfrac{1}{2}', o: prog(f, 2310, 2320, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 2310, 2320, E.iese)},
		{tex: texNr(C.rho, 3), o: prog(f, 2310, 2320, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 2318, 2328, E.iese)},
		{tex: texNr(V.S, 2), o: prog(f, 2318, 2328, E.iese)},
		{tex: '\\cdot', tip: 'bin' as const, o: prog(f, 2326, 2336, E.iese)},
		{tex: texNr(V.Cx, 4), o: prog(f, 2326, 2336, E.iese)},
		{tex: '=', tip: 'rel' as const, o: prog(f, 2346, 2356, E.iese)},
		{tex: `${texNr(k, 3)}\\,\\mathrm{N{\\cdot}s^2/m^2}`, o: prog(f, 2346, 2356, E.iese)},
	];
	const jetRa: P2 = f < 2462 ? [FORM_RA[0], FORM_RA[1] + 20] : zbor(f, 2462, 2482, [FORM_RA[0], FORM_RA[1] + 20], maini(om(2482)), 40);

	// negru la început (după titlu) și la sfârșit
	const negru = negruAer(f);
	const stariFir = {P01: 'trecut', P02: 'trecut', F01: f < 2500 ? 'curent' : 'jumatate'} as const;

	return (
		<Scena
			cam={cam}
			derulare={s * PPM}
			stalpi={vizibil(f, 1290, 2400, 40, 40) * 0.9}
			negru={negru}
			lume={
				<>
					<Grafic
						x={GR.x}
						y={GR.y}
						l={GR.l}
						h={GR.h}
						f={(u) => u * u}
						pana={pana}
						o={oGr}
						axe={prog(f, 1995, 2020)}
						orizontala={{v: Ff / D.aer.Fra_vmax, o: prog(f, 2015, 2035)}}
						tic={{u: uEgal, o: prog(f, 2035, 2050)}}
					/>
					<LiniiAer x0={X0} y0={SOL_Y} ppm={PPM} derulare={s} v={v} densitate={clamp(v / 30)} o={vizibil(f, 1290, 2300, 30, 30)} />
					<Masina x0={X0} y0={SOL_Y} ppm={PPM} unghiRoti={s / R} viteza={v} r={R} trasare={prog(f, 185, 215, E.inOut)} />
					{/* rularea, pe sol */}
					<Sageata x1={xRF} y1={yRul} x2={xRF - lRul} y2={yRul} p={pRul} o={oRul} culoare={L.cerneala} />
					<Cota x1={xRF} y1={yRul + 20} x2={xRF - Ff * S1} y2={yRul + 20} p={prog(f, 720, 740)} o={vizibil(f, 720, 1160, 10, 18)} culoare={L.cerneala2} />
					{/* aerul, din bot */}
					<Sageata x1={BOT[0]} y1={yAer} x2={BOT[0] - lAer} y2={yAer} o={oAer} />
					{Array.from({length: nGh}).map((_, i) => (
						<Sageata key={i} x1={BOT[0] - i * k * v50 * v50 * S1} y1={yAer + 13} x2={BOT[0] - (i + 1) * k * v50 * v50 * S1} y2={yAer + 13} fantoma o={oGh50 * (i === 0 ? 1 : prog(f, 1760 + (i - 1) * 12, 1770 + (i - 1) * 12))} />
					))}
					<Sageata
						x1={mix(BOT[0], xRF, cop)}
						y1={mix(yAer, SOL_Y - 7, cop)}
						x2={mix(BOT[0], xRF, cop) - k * v100 * v100 * S1}
						y2={mix(yAer, SOL_Y - 7, cop)}
						o={oCop * 0.9}
						fantoma
					/>
					<Cota x1={BOT[0]} y1={yAer - 34} x2={BOT[0] - 1000 * sc} y2={yAer - 34} o={oRef} culoare={L.linie2} />
					<OmuletDin s={st} o={f < 20 ? 0 : 1} />
				</>
			}
			html={
				<>
					{/* jetoanele cărate la intrare: M deasupra (doar simbolul cât e cărat), dedesubt două cărți încă neîntoarse */}
					{f < 420 ? <JetonLume p={maini(st)} simbol="M" compact teanc={3} scala={0.6} o={f < 20 ? 0 : 1} /> : null}
					{f >= 420 && f < 834 ? (
						<JetonLume p={jetonM(f)} simbol="M" valoare={ro(M, 1)} unitate="kg" compact={f < 452} scala={0.6} o={1 - prog(f, 826, 836)} />
					) : null}
					{f >= 420 && f < 495 ? <JetonLume p={zbor(f, 470, 494, maini(om(470)), articulatiiPelvis(om(494)), 10)} teanc={2} scala={mix(0.6, 0.2, prog(f, 470, 494))} minEcran={0} o={1 - prog(f, 484, 495)} /> : null}

					<InLume x={xRF - lRul - 12} y={yRul} ax={1} o={oRul * (1 - prog(f, 1990, 2005))}>
						<Eticheta culoare={L.cerneala2}>rulare</Eticheta>
					</InLume>
					<InLume x={FORM_F[0]} y={FORM_F[1]} o={oFormF * (1 - cond)} scala={1 - 0.3 * cond}>
						<Formula termeni={termF} culoare={L.cerneala} />
					</InLume>
					<InLume x={FORM_F[0]} y={FORM_F[1] + 42} o={oNrF * (1 - cond)} scala={0.82}>
						<Formula termeni={termF2} culoare={L.cerneala} />
					</InLume>
					{f >= 1160 && f < 1222 ? <JetonLume p={jetF} simbol="F_f" valoare={ro(Ff, 1)} unitate="N" id="F01" o={cond * (1 - prog(f, 1206, 1220))} scala={mix(1, 0.2, prog(f, 1185, 1218))} minEcran={mix(0.9, 0, prog(f, 1190, 1218))} /> : null}

					<InLume x={BOT[0] + 14} y={yAer - 14} ax={0} o={oAer * (1 - prog(f, 2140, 2155))}>
						<Eticheta>aer</Eticheta>
					</InLume>
					<InLume x={BOT[0] + 14} y={yAer + 16} ax={0} o={vizibil(f, 1505, 1650, 10, 12)}>
						<Numar v={`${ro(D.aer.v50_kmh, 0)} km/h · ${ro(D.aer.Fra_50, 1)}`} u="N" />
					</InLume>
					<InLume x={BOT[0] + 14} y={yAer + 16} ax={0} o={vizibil(f, 1792, 1840, 10, 12)}>
						<Numar v={`× ${ro(D.aer.raport_100_50, 0)}`} />
					</InLume>
					<InLume x={BOT[0] + 14} y={yAer + 16} ax={0} o={vizibil(f, 1858, 1990, 10, 12)}>
						<Numar v={`${ro(D.aer.v100_kmh, 0)} km/h · ${ro(D.aer.Fra_100, 1)}`} u="N" />
					</InLume>
					<InLume x={BOT[0] + 14} y={yAer - 34} ax={0} o={oRef}>
						<Numar v="1" u="kN" marime={T.eticheta} culoare={L.linie2} />
					</InLume>
					<InLume x={BOT[0] + 14} y={yAer + 16} ax={0} o={vizibil(f, 2112, 2200, 10, 14)}>
						<Numar v={`${ro(D.vehicul.vmax_kmh, 1)} km/h · ${ro(D.aer.Fra_vmax, 1)}`} u="N" />
					</InLume>

					{/* axele graficului: doar v și F */}
					<InLume x={GR.x + GR.l * 1.04 + 10} y={GR.y} ax={0} o={oGr * prog(f, 2010, 2025)}>
						<Formula termeni={[{tex: 'v'}]} marime={T.eticheta * 1.2} culoare={L.linie2} />
					</InLume>
					<InLume x={GR.x} y={GR.y - GR.h * 1.08 - 14} o={oGr * prog(f, 2010, 2025)}>
						<Formula termeni={[{tex: 'F'}]} marime={T.eticheta * 1.2} culoare={L.linie2} />
					</InLume>

					<InLume x={FORM_RA[0]} y={FORM_RA[1]} o={vizibil(f, 2175, 2402, 1, 1) * (1 - condRa)} scala={1 - 0.3 * condRa}>
						<Formula termeni={termRa} />
					</InLume>
					<InLume x={FORM_RA[0]} y={FORM_RA[1] + 46} o={vizibil(f, 2300, 2402, 1, 1) * (1 - condRa)} scala={0.72 - 0.2 * condRa}>
						<Formula termeni={termRa2} culoare={L.linie2} />
					</InLume>
					{/* S și C_x ies din buzunar cu valorile lor și se așază în formulă */}
					{f >= 2232 && f < 2262 ? (
						<JetonLume p={zbor(f, 2232, 2256, articulatiiPelvis(om(2232)), [FORM_RA[0] + 40, FORM_RA[1]], 60)} simbol="S" valoare={ro(V.S, 2)} unitate="m²" scala={0.6} compact={f > 2246} o={1 - prog(f, 2252, 2260)} />
					) : null}
					{f >= 2238 && f < 2268 ? (
						<JetonLume p={zbor(f, 2238, 2262, articulatiiPelvis(om(2238)), [FORM_RA[0] + 90, FORM_RA[1]], 70)} simbol="C_x" valoare={ro(V.Cx, 4)} scala={0.6} compact={f > 2252} o={1 - prog(f, 2258, 2266)} />
					) : null}
					{f >= 2400 ? (
						<JetonLume
							p={jetRa}
							simbol="F_{ra}(v)"
							valoare={`${ro(k, 3)}·v²`}
							nota="v în m/s"
							id="F01"
							varianta="functie"
							curba={(u) => u * u}
							o={aparRa}
							scala={mix(1, 0.6, prog(f, 2462, 2482))}
							compact={f > 2470}
							teanc={f > 2470 ? 2 : 1}
						/>
					) : null}
				</>
			}
			ecran={
				<>
					<Fir stari={stariFir} curent={f < 2500 ? 'F01' : undefined} jetoane={f > 2500 ? ['P01', 'P02', 'F01'] : ['P01', 'P02']} />
				</>
			}
			deasupra={<TitluAct titlu="Actul I · Drumul și aerul" oTitlu={vizibil(f, 6, 46, 12, 14)} />}
		/>
	);
};

function articulatiiPelvis(s: Stare): P2 {
	return [s.gx, s.gy - s.poza.py * OM_H];
}

export const texNrAer = texNr; // (pentru pagina web: aceeași formatare)
