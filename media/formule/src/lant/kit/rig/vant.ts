// Poza în vânt ca funcție monotonă de forța aerului (STIL §7, „omulețul simte v²”).
// tan θ = F / F_REF: aplecarea crește cu forța, nu cu viteza. F_REF este o constantă de punere în scenă (nu un
// rezultat): aleasă ca la v_max (F_ra ≈ 3,1 kN) omulețul să fie la extrem (θ ≈ 70°: culcat, agățat de acoperiș).
// La 50 km/h θ ≈ 4°, la 100 km/h ≈ 16°, la 200 km/h ≈ 48°.
import {amesteca, Poza} from './schelet';
import {POZE} from './poze';

export const F_REF = 700; // N

const neted = (t: number) => {
	const x = Math.min(1, Math.max(0, t));
	return x * x * (3 - 2 * x);
};

/** Unghiul de aplecare (grade) pentru forța F (N). */
export const unghiVant = (F: number) => (Math.atan(Math.max(0, F) / F_REF) * 180) / Math.PI;

const APLECAT: Poza = {...POZE.staInVant, tr: 34, pi: 8, py: 0.41, tAx: 0.2, tBx: -0.17, mAx: 0.2, mAy: -0.06};
const GHEMUIT: Poza = {...POZE.ghemuit, tr: 44, py: 0.27, cap: -12, mAx: 0.3, mAy: -0.12, mBx: 0.05, mBy: -0.28, tAx: 0.1, tBx: -0.24};

/**
 * Poza pentru forța F: 0° în picioare → 42° aplecat în vânt (antebrațul în fața capului) → 56° ghemuit →
 * 70° culcat, ținându-se. `prindere` (0..1): cât trebuie prinsă mâna A de acoperiș (o face scena).
 */
export const pozaVant = (F: number): {poza: Poza; theta: number; prindere: number} => {
	const th = unghiVant(F);
	let p: Poza;
	if (th <= 42) p = {...amesteca(POZE.sta, APLECAT, neted(th / 42)), tr: 1.5 + (th / 42) * 32.5};
	else if (th <= 56) p = amesteca(APLECAT, GHEMUIT, neted((th - 42) / 14));
	else p = amesteca(GHEMUIT, POZE.tineTe, neted((th - 56) / 14));
	return {poza: p, theta: th, prindere: neted((th - 48) / 14)};
};
