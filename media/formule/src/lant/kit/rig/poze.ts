// Biblioteca de poze (STIL §7). Mâinile: ținte față de umăr; tălpile: ținte față de punctul de sprijin.
import type {Poza} from './schelet';

const P = (o: Partial<Poza>): Poza => ({
	px: 0,
	py: 0.452,
	tr: 2,
	pi: 0,
	cap: 0,
	um: 0,
	mAx: 0.035,
	mAy: -0.318,
	mBx: -0.02,
	mBy: -0.318,
	tAx: 0.055,
	tAy: 0,
	tBx: -0.05,
	tBy: 0,
	...o,
});

export const POZE = {
	/** în picioare, contrapost ușor (greutatea pe A) */
	sta: P({px: 0.012, tr: 1.5, tAx: 0.035, tBx: -0.075}),
	/** capul înclinat spre obiect */
	priveste: P({px: 0.01, tr: 3, pi: 2, cap: 10, tAx: 0.035, tBx: -0.075}),
	/** jetonul ținut cu ambele mâini la piept */
	caraJeton: P({tr: 0, pi: -2, mAx: 0.11, mAy: -0.13, mBx: 0.1, mBy: -0.12, tAx: 0.04, tBx: -0.06}),
	/** aplecat, așază ceva jos în față */
	puneJeton: P({py: 0.33, px: -0.04, tr: 48, pi: 14, cap: 12, mAx: 0.2, mAy: -0.2, mBx: 0.19, mBy: -0.19, tAx: 0.1, tBx: -0.16}),
	/** ghemuit în spatele obiectului, mâinile pe el */
	impingeAnticipare: P({py: 0.355, px: -0.02, tr: 32, pi: 6, cap: -6, mAx: 0.27, mAy: -0.03, mBx: 0.26, mBy: -0.04, tAx: 0.12, tBx: -0.18}),
	/** înclinat ~35°, piciorul din spate întins, umerii în obiect */
	impinge: P({py: 0.385, px: 0, tr: 38, pi: 4, cap: -10, mAx: 0.3, mAy: 0.0, mBx: 0.29, mBy: -0.01, tAx: 0.16, tBx: -0.25}),
	/** înclinat în vânt, un antebraț în fața capului */
	staInVant: P({py: 0.43, tr: 17, pi: 6, cap: -4, mAx: 0.21, mAy: -0.1, mBx: -0.09, mBy: -0.27, tAx: 0.15, tBx: -0.13}),
	/** pe acoperiș, centrul de greutate jos */
	ghemuit: P({py: 0.27, tr: 28, pi: 8, cap: -8, mAx: 0.17, mAy: -0.25, mBx: 0.13, mBy: -0.26, tAx: 0.12, tBx: -0.12}),
	/** brațul întins spre un obiect */
	arata: P({tr: 2, cap: 4, mAx: 0.31, mAy: 0.04, mBx: -0.01, mBy: -0.32, tAx: 0.05, tBx: -0.07}),
	/** în genunchi */
	masoara: P({py: 0.25, px: 0, tr: 12, pi: 10, cap: 14, mAx: 0.22, mAy: -0.16, mBx: 0.12, mBy: -0.22, tAx: 0.2, tBx: -0.3, tBy: 0}),
	/** o mână la bărbie, greutatea pe un picior */
	gandeste: P({px: 0.035, tr: 1, pi: -2, cap: 8, mAx: 0.075, mAy: 0.115, mBx: 0.07, mBy: -0.16, tAx: 0.05, tBx: -0.09}),
	/** umerii sus, capul ușor înclinat */
	ridicaDinUmeri: P({um: 0.03, cap: -7, mAx: 0.12, mAy: -0.2, mBx: 0.09, mBy: -0.21}),
	/** surprindere: un pas înapoi, trunchiul se trage */
	pasInapoi: P({px: -0.05, tr: -7, cap: -4, tAx: 0.06, tBx: -0.2}),
	/** trage de capătul unei chei (în jos, cu greutatea corpului) */
	cheie: P({py: 0.4, px: -0.04, tr: -10, pi: -4, cap: 6, mAx: 0.2, mAy: 0.02, mBx: 0.19, mBy: 0.0, tAx: 0.13, tBx: -0.14}),
	/** ghemuire înainte de săritură */
	ghemuireSalt: P({py: 0.31, tr: 30, pi: 6, cap: -10, mAx: -0.12, mAy: -0.27, mBx: -0.14, mBy: -0.26, tAx: 0.06, tBx: -0.06}),
	/** în aer, picioarele strânse */
	inAer: P({py: 0.42, tr: 10, pi: 2, mAx: 0.2, mAy: 0.08, mBx: 0.18, mBy: 0.05, tAx: 0.1, tAy: 0.14, tBx: -0.02, tBy: 0.1}),
	/** aterizare: genunchii îndoiți */
	aterizare: P({py: 0.3, tr: 22, pi: 6, cap: 6, mAx: 0.15, mAy: -0.2, mBx: 0.05, mBy: -0.24, tAx: 0.1, tBx: -0.1}),
	/** se ține de acoperiș cu o mână, întins de vânt (picioarele duse în spate, trunchiul aproape orizontal) */
	tineTe: P({py: 0.24, px: -0.05, tr: 56, pi: 6, cap: -12, mAx: 0.29, mAy: -0.08, mBx: 0.12, mBy: -0.25, tAx: -0.38, tAy: 0.1, tBx: -0.44, tBy: 0.18}),
} satisfies Record<string, Poza>;

export type NumePoza = keyof typeof POZE;
