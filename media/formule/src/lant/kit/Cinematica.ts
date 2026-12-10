// Cinematica mașinii din date (STIL §7.1–7.2): v(t) pe segmente, integrată cadru cu cadru; unghiul roților,
// pragurile de aliasing ale spițelor și tangajul se calculează, nu se aleg. Funcții pure: aceleași în film,
// pe pagina web și în scripts/verifica_miscare.mjs.
import {FPS} from './tema';

export type Segment =
	| {tip: 'stai'; pana: number} // v = 0 până la cadrul `pana`
	| {tip: 'const'; pana: number} // v constant (palier) până la cadrul `pana`
	| {tip: 'salt'; v: number} // viteză nouă (doar la o tăietură pe negru)
	| {tip: 'rulare'; M: number; Ff: number; k: number} // rulare liberă: a = −(F_f + k·v²)/M, până la oprire
	| {tip: 'acc'; a: number; vFinal: number} // a constant (pornire), până la vFinal
	| {tip: 'trecere'; vFinal: number; aVarf: number}; // smoothstep în v, cu accelerația de vârf aVarf

export type Profil = {
	n: number;
	v: Float64Array; // m/s
	x: Float64Array; // m (drumul parcurs)
	a: Float64Array; // m/s²
	/** primul cadru în care v ≥ prag (interpolat, fracție de cadru) */
	cadruLa: (vPrag: number) => number;
	/** cadrul în care rularea liberă s-a oprit (sau −1) */
	oprire: number;
};

/**
 * Construiește profilul pe `n` cadre pornind din v0 la cadrul 0. Segmentele se aplică în ordine; un segment
 * fără cadru final („rulare”, „acc”, „trecere”) se termină singur, la condiția lui fizică.
 */
export const profil = (n: number, v0: number, seg: Segment[], fps = FPS): Profil => {
	const v = new Float64Array(n + 1);
	const a = new Float64Array(n + 1);
	const dt = 1 / fps;
	let f = 0;
	let vc = v0;
	let oprire = -1;
	v[0] = v0;
	for (const s of seg) {
		if (s.tip === 'salt') {
			vc = s.v;
			v[f] = vc;
			continue;
		}
		if (s.tip === 'stai' || s.tip === 'const') {
			const vv = s.tip === 'stai' ? 0 : vc;
			while (f < Math.min(n, s.pana)) {
				v[++f] = vv;
				a[f] = 0;
			}
			vc = vv;
		} else if (s.tip === 'rulare') {
			// integrare semi-implicită pe 20 de sub-pași pe cadru; oprirea e exactă (v nu trece sub 0)
			while (f < n && vc > 0) {
				for (let i = 0; i < 20; i++) {
					const acc = -(s.Ff + s.k * vc * vc) / s.M;
					vc = Math.max(0, vc + (acc * dt) / 20);
				}
				v[++f] = vc;
				a[f] = vc > 0 ? -(s.Ff + s.k * vc * vc) / s.M : 0;
			}
			oprire = f;
		} else if (s.tip === 'acc') {
			while (f < n && vc < s.vFinal) {
				vc = Math.min(s.vFinal, vc + s.a * dt);
				v[++f] = vc;
				a[f] = s.a;
			}
		} else if (s.tip === 'trecere') {
			const v1 = vc;
			const dv = s.vFinal - v1;
			const T = (1.5 * Math.abs(dv)) / s.aVarf; // smoothstep: a_max = 1,5·Δv/T
			const nf = Math.max(1, Math.round(T * fps));
			for (let i = 1; i <= nf && f < n; i++) {
				const u = i / nf;
				vc = v1 + dv * u * u * (3 - 2 * u);
				v[++f] = vc;
				a[f] = (6 * dv * u * (1 - u)) / T;
			}
			vc = s.vFinal;
		}
	}
	while (f < n) {
		v[++f] = vc;
		a[f] = 0;
	}
	const x = new Float64Array(n + 1);
	for (let i = 1; i <= n; i++) x[i] = x[i - 1] + ((v[i - 1] + v[i]) / 2) * dt;
	const cadruLa = (p: number) => {
		for (let i = 1; i <= n; i++) if (v[i] >= p && v[i - 1] < p) return i - 1 + (p - v[i - 1]) / (v[i] - v[i - 1]);
		return -1;
	};
	return {n, v, x, a, cadruLa, oprire};
};

/** Citire cu interpolare (cadre fracționare, capete fixate). */
export const la = (arr: Float64Array, f: number) => {
	if (f <= 0) return arr[0];
	const n = arr.length - 1;
	if (f >= n) return arr[n];
	const i = Math.floor(f);
	return arr[i] + (arr[i + 1] - arr[i]) * (f - i);
};

/** Numărul de spițe ale roții desenate. */
export const SPITE = 5;

/**
 * Pragurile de aliasing temporal (STIL §7.2): spițele par să meargă înapoi când roata se rotește cu mai mult
 * de o jumătate de pas unghiular pe cadru (π/n rad), adică peste v = π·r·fps/n. Sub 0,63 din prag spițele se
 * văd ascuțite; între 0,63 și 1 trec într-un disc „mișcat”.
 */
export const pragSpite = (r: number, fps = FPS, n = SPITE) => {
	const v2 = (Math.PI * r * fps) / n;
	return {ascutit: 0.63 * v2, disc: v2};
};

/** 1 = spițe ascuțite, 0 = disc (după viteza unghiulară reală ω·r, pentru patinare). */
export const claritateSpite = (vPeriferica: number, r: number) => {
	const {ascutit, disc} = pragSpite(r);
	const u = Math.min(1, Math.max(0, (Math.abs(vPeriferica) - ascutit) / (disc - ascutit)));
	return 1 - u * u * (3 - 2 * u);
};

/** Tangajul caroseriei (grade, + = se lasă pe spate), ∝ a, cel mult 0,8° la accelerația limită. */
export const tangaj = (a: number, aLimita: number) => (0.8 * Math.max(-1, Math.min(1.2, a / aLimita)));
