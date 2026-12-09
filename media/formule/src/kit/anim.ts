import {Easing, interpolate, random, spring} from 'remotion';

export type Ease = (t: number) => number;

// Curbe de timp „snappy”: ieșire rapidă, intrare cu anticipare, revenire elastică.
export const E = {
	lin: Easing.linear,
	out: Easing.bezier(0.16, 1, 0.3, 1),
	in: Easing.bezier(0.55, 0, 1, 0.45),
	inOut: Easing.bezier(0.65, 0, 0.35, 1),
	back: Easing.bezier(0.34, 1.56, 0.64, 1), // depășește ținta și revine
	antic: Easing.bezier(0.6, -0.45, 0.735, 0.045), // se trage înapoi, apoi pleacă
	snap: Easing.bezier(0.9, 0, 0.1, 1),
};

const CL = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** Interpolare cu limitare la capete. */
export const lerpF = (f: number, a: number, b: number, from: number, to: number, ease: Ease = E.inOut) =>
	interpolate(f, [a, b], [from, to], {...CL, easing: ease});

export type Key = [number, number, Ease?];
/** Pistă de keyframe-uri numerice: [[cadru, valoare, easing-spre-acest-cadru?], ...] */
export const track = (f: number, keys: Key[]): number => {
	if (f <= keys[0][0]) return keys[0][1];
	for (let i = 1; i < keys.length; i++) {
		const [f1, v1, e] = keys[i];
		const [f0, v0] = keys[i - 1];
		if (f <= f1) return interpolate(f, [f0, f1], [v0, v1], {...CL, easing: e ?? E.inOut});
	}
	return keys[keys.length - 1][1];
};

/** Pistă pentru obiecte cu câmpuri numerice (poze, poziții). */
export const trackObj = <T extends Record<string, number>>(f: number, keys: [number, T, Ease?][]): T => {
	if (f <= keys[0][0]) return keys[0][1];
	for (let i = 1; i < keys.length; i++) {
		const [f1, p1, e] = keys[i];
		const [f0, p0] = keys[i - 1];
		if (f <= f1) {
			const t = interpolate(f, [f0, f1], [0, 1], {...CL, easing: e ?? E.inOut});
			const out = {} as Record<string, number>;
			for (const k of Object.keys(p1)) out[k] = (p0[k] ?? p1[k]) + ((p1[k] ?? 0) - (p0[k] ?? p1[k])) * t;
			return out as T;
		}
	}
	return keys[keys.length - 1][1];
};

/** Apariție cu arc (0 → 1 cu depășire). */
export const pop = (f: number, start: number, fps = 30, damping = 9) =>
	spring({frame: f - start, fps, config: {damping, stiffness: 180, mass: 0.6}});

/** Tremurul camerei: suma unor impulsuri care se sting exponențial. */
export const shake = (f: number, lovituri: [number, number][], seed = 'cam') => {
	let x = 0;
	let y = 0;
	let r = 0;
	for (const [h, amp] of lovituri) {
		const d = f - h;
		if (d < 0 || d > 24) continue;
		const a = amp * Math.exp(-d / 5);
		x += (random(`${seed}x${h}-${f}`) - 0.5) * 2 * a;
		y += (random(`${seed}y${h}-${f}`) - 0.5) * 2 * a;
		r += (random(`${seed}r${h}-${f}`) - 0.5) * 0.12 * a;
	}
	return {x, y, r};
};

/** Squash & stretch după impact: oscilație amortizată (pozitiv = turtit). */
export const squashAt = (f: number, impact: number, amp = 0.35, perioada = 7) => {
	const d = f - impact;
	if (d < 0 || d > 30) return 0;
	return amp * Math.exp(-d / 6) * Math.cos((d / perioada) * Math.PI * 2);
};

export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const deg = (r: number) => (r * 180) / Math.PI;
export const rad = (d: number) => (d * Math.PI) / 180;
