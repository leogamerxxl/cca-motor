// Mișcarea omulețului: piste de poze cu acțiune suprapusă (capul conduce, corpul urmează, brațele întârzie),
// cicluri procedurale de mers / alergare cu tălpile fixate pe sol (fără alunecare) și împingerea în mers.
import {E, Ease, clamp, mix, prog} from '../timp';
import {amesteca, CHEI_POZA, Poza} from './schelet';
import {POZE} from './poze';

const frac = (x: number) => x - Math.floor(x);
const neted = (t: number) => t * t * (3 - 2 * t);

type Ciclu = {C: number; st: number; lift: number; bob: number; baza: number; tr: number; brat: number; cot: number};
const MERS: Ciclu = {C: 0.78, st: 0.6, lift: 0.07, bob: 0.012, baza: 0.435, tr: 4, brat: 0.1, cot: 0.0};
const ALERGA: Ciclu = {C: 1.45, st: 0.36, lift: 0.17, bob: 0.03, baza: 0.405, tr: 13, brat: 0.15, cot: 0.13};

/** Poziția unei tălpi (față de corp) și ridicarea ei, pentru faza φ (cicluri). */
const talpa = (phi: number, c: Ciclu) => {
	const k = Math.floor(phi);
	const u = frac(phi);
	const plant = (j: number) => j * c.C + (c.st / 2) * c.C;
	let x: number;
	let y = 0;
	if (u < c.st) x = plant(k);
	else {
		const w = (u - c.st) / (1 - c.st);
		x = mix(plant(k), plant(k + 1), neted(w));
		y = Math.sin(Math.PI * w) * c.lift * (1 - 0.35 * w);
	}
	return {x: x - phi * c.C, y};
};

const ciclu = (d: number, c: Ciclu, baza: Poza = POZE.sta): Poza => {
	const phi = d / c.C;
	const A = talpa(phi, c);
	const B = talpa(phi + 0.5, c);
	const jum = (c.st / 2) * c.C; // amplitudinea pasului față de corp
	const py = c === ALERGA ? c.baza - c.bob * Math.cos(4 * Math.PI * (phi - c.st / 4)) : c.baza + c.bob * Math.cos(4 * Math.PI * (phi - c.st / 2));
	const swA = -A.x / jum;
	const swB = -B.x / jum;
	return {
		...baza,
		px: 0,
		py,
		tr: c.tr,
		pi: c === ALERGA ? 4 : 1,
		cap: c === ALERGA ? -4 : 0,
		um: 0,
		mAx: 0.02 + c.cot * 0.8 + swA * c.brat,
		mAy: -0.315 + c.cot + Math.abs(swA) * 0.02,
		mBx: 0.0 + c.cot * 0.8 + swB * c.brat,
		mBy: -0.315 + c.cot + Math.abs(swB) * 0.02,
		tAx: A.x,
		tAy: A.y,
		tBx: B.x,
		tBy: B.y,
	};
};

/** Mers: d = distanța parcursă de corp, în unități h. */
export const mers = (d: number) => ciclu(d, MERS);
/** Alergare. */
export const alearga = (d: number) => ciclu(d, ALERGA);

/** Mers cu jetonul la piept: picioarele din ciclul de mers, brațele din `caraJeton`. */
export const mersCuJeton = (d: number): Poza => {
	const m = ciclu(d, {...MERS, C: 0.7});
	const c = POZE.caraJeton;
	return {...m, tr: 2, mAx: c.mAx, mAy: c.mAy + m.py - 0.435, mBx: c.mBx, mBy: c.mBy + m.py - 0.435};
};

/** Împinge în mers: picioarele pășesc scurt și apăsat, trunchiul rămâne în poza `impinge`. */
export const impingeMers = (d: number): Poza => {
	const m = ciclu(d, {...MERS, C: 0.62, st: 0.7, lift: 0.05, bob: 0.008, baza: 0.375});
	const p = POZE.impinge;
	return {...p, py: m.py, tAx: m.tAx + 0.0, tAy: m.tAy, tBx: m.tBx - 0.06, tBy: m.tBy};
};

/** O cheie de pistă: [cadru, poză (sau funcție de cadru), easing spre această cheie]. */
export type Cheie = [number, Poza | ((f: number) => Poza), Ease?];

const evalua = (p: Cheie[1], f: number) => (typeof p === 'function' ? p(f) : p);

/** Poza la cadrul f pe o pistă (interpolare între chei, easing pe cheia de sosire). */
export const pozaLa = (k: Cheie[], f: number, forteaza?: Ease): Poza => {
	if (f <= k[0][0]) return evalua(k[0][1], f);
	for (let i = 1; i < k.length; i++) {
		const [f1, p1, e] = k[i];
		const [f0, p0] = k[i - 1];
		if (f <= f1) {
			const t = prog(f, f0, f1, forteaza ?? e ?? E.inOut);
			return amesteca(evalua(p0, f), evalua(p1, f), t);
		}
	}
	return evalua(k[k.length - 1][1], f);
};

/**
 * Acțiune suprapusă (STIL §7): capul conduce cu ~4 cadre, corpul la timp, brațele întârzie 3 cadre și au o
 * mică urmare (easing cu depășire ≤ ~4°). Tălpile și bazinul rămân sincrone (fără alunecări).
 */
export const pozaVie = (k: Cheie[], f: number): Poza => {
	const corp = pozaLa(k, f);
	const cap = pozaLa(k, f + 4);
	const brate = pozaLa(k, f - 3, E.membru);
	return {...corp, cap: cap.cap, um: brate.um, mAx: brate.mAx, mAy: brate.mAy, mBx: brate.mBx, mBy: brate.mBy};
};

/** Respirația în pauze: umerii urcă și coboară ±0,005h (2 s). */
export const cuRespiratie = (p: Poza, f: number, amp = 1): Poza => ({...p, um: p.um + 0.005 * amp * Math.sin((2 * Math.PI * f) / 60)});

export {CHEI_POZA, clamp};
