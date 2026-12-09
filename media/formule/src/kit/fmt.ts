import D from '../date.json';

export const date = D;

const NBSP = ' '; // spațiu îngust neseparabil pentru mii

/** Formatare românească: virgulă zecimală, spațiu îngust la mii („9 577”, „3,7”). */
export const ro = (x: number | null | undefined, zecimale = 0): string => {
	if (x == null || !Number.isFinite(x)) return '—';
	const fixat = Math.abs(x).toFixed(zecimale);
	const semn = x < 0 && Number(fixat) !== 0 ? '−' : ''; // fără „−0”
	const [int, frac] = fixat.split('.');
	const cuMii = int.length > 3 ? int.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP) : int;
	return semn + cuMii + (frac ? ',' + frac : '');
};

/** kilo: W → kW etc. */
export const k = (x: number | null | undefined, zecimale = 0) => ro(x == null ? x : x / 1000, zecimale);
