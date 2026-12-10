// Timp și curbe (STIL §10). Totul este funcție pură de cadru: aceeași scenă merge în Remotion și pe web.

export type Ease = (t: number) => number;

const bezier = (x1: number, y1: number, x2: number, y2: number): Ease => {
	// rezolvare Newton + bisecție pentru x(t) = u
	const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
	const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
	const X = (t: number) => ((ax * t + bx) * t + cx) * t;
	const Y = (t: number) => ((ay * t + by) * t + cy) * t;
	const dX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
	return (u: number) => {
		if (u <= 0) return 0;
		if (u >= 1) return 1;
		let t = u;
		for (let i = 0; i < 6; i++) {
			const e = X(t) - u;
			const d = dX(t);
			if (Math.abs(e) < 1e-6) break;
			if (Math.abs(d) < 1e-6) break;
			t -= e / d;
		}
		if (t < 0 || t > 1 || Math.abs(X(t) - u) > 1e-4) {
			let a = 0, b = 1;
			t = u;
			for (let i = 0; i < 30; i++) {
				if (X(t) < u) a = t;
				else b = t;
				t = (a + b) / 2;
			}
		}
		return Y(t);
	};
};

export const E = {
	lin: (t: number) => t,
	/** obiecte: cubic-bezier(0.33, 0, 0.2, 1) */
	obiect: bezier(0.33, 0, 0.2, 1),
	/** camera: cubic-bezier(0.45, 0, 0.55, 1) */
	camera: bezier(0.45, 0, 0.55, 1),
	/** apariții de text: ease-out simplu */
	iese: bezier(0.25, 0.1, 0.25, 1),
	inOut: bezier(0.42, 0, 0.58, 1),
	in: bezier(0.42, 0, 1, 1),
	out: bezier(0, 0, 0.58, 1),
	/** membre: urmare mică (≤ ~4°) după o oprire */
	membru: bezier(0.3, 0, 0.25, 1.06),
	/** anticipare + efort: pleacă încet, se termină ferm */
	efort: bezier(0.6, 0, 0.3, 1),
};

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** 0 → 1 între cadrele a și b, cu easing. */
export const prog = (f: number, a: number, b: number, e: Ease = E.inOut) => (b <= a ? (f >= b ? 1 : 0) : e(clamp((f - a) / (b - a))));

/** Valoare pe o pistă de keyframe-uri: [[cadru, valoare, easing spre acest cadru?], ...]. */
export type Key = [number, number, Ease?];
export const pista = (f: number, k: Key[]): number => {
	if (f <= k[0][0]) return k[0][1];
	for (let i = 1; i < k.length; i++) {
		const [f1, v1, e] = k[i];
		const [f0, v0] = k[i - 1];
		if (f <= f1) return mix(v0, v1, prog(f, f0, f1, e ?? E.inOut));
	}
	return k[k.length - 1][1];
};

/**
 * Opacitatea unui element care intră la `a` (în `inn` cadre, ease-out) și iese la `b` (în `out` cadre).
 * `b` = Infinity: rămâne.
 */
export const vizibil = (f: number, a: number, b = Infinity, inn = 10, out = 10) => {
	if (f < a || f > b + out) return 0;
	const i = prog(f, a, a + inn, E.iese);
	const o = b === Infinity ? 1 : 1 - prog(f, b, b + out, E.inOut);
	return Math.min(i, o);
};

/** Secunde → cadre (30 fps). */
export const s = (sec: number) => Math.round(sec * 30);

/** Respirația în pauze: pieptul ±0,005h în 2 s. */
export const respira = (f: number) => 0.005 * Math.sin((2 * Math.PI * f) / 60);

/** Zgomot determinist (pentru stele etc.). */
export const aleator = (seed: number) => {
	const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
	return x - Math.floor(x);
};

/** Distanța parcursă (integrala vitezei) pentru un profil v(f) dat pe cadre; cache pe profil. */
export const integreaza = (v: (f: number) => number, n: number, fps = 30) => {
	const sArr = new Float64Array(n + 2);
	for (let i = 1; i < n + 2; i++) sArr[i] = sArr[i - 1] + (v(i - 1) + v(i)) / 2 / fps;
	return (f: number) => {
		if (f <= 0) return 0;
		if (f >= n + 1) return sArr[n + 1] + (f - n - 1) * v(n + 1) / fps;
		const i = Math.floor(f);
		return sArr[i] + (sArr[i + 1] - sArr[i]) * (f - i);
	};
};
