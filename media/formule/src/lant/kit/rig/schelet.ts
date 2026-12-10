// Scheletul omulețului (STIL §7). Unități: h = înălțimea totală. Coordonate locale: x înainte, y în sus,
// originea în punctul de sprijin de pe sol (între tălpi). Brațele și picioarele sunt rezolvate prin IK cu două
// segmente: genunchii se îndoaie înainte, coatele înapoi/în jos.

export const PROP = {
	cap: 0.19, // diametrul capului (STIL: ~1/6; puțin mai mare, ca să se citească la mărimi mici)
	gat: 0.03,
	piept: 0.15,
	bazin: 0.15,
	brat: 0.17,
	antebrat: 0.16,
	coapsa: 0.23,
	gamba: 0.23,
	linie: 0.066,
};

/**
 * O poză = numere (ca să se poată interpola):
 * px, py: bazinul față de punctul de sprijin; tr: înclinarea coloanei de jos (grade, + înainte);
 * pi: îndoirea pieptului față de coloana de jos; cap: înclinarea capului; um: ridicarea umerilor;
 * mA*, mB*: ținta mâinilor față de umăr; tA*, tB*: ținta tălpilor față de punctul de sprijin.
 * A = membrele din partea apropiată de cameră (desenate ultimele), B = cele din spate.
 */
export type Poza = {
	px: number;
	py: number;
	tr: number;
	pi: number;
	cap: number;
	um: number;
	mAx: number;
	mAy: number;
	mBx: number;
	mBy: number;
	tAx: number;
	tAy: number;
	tBx: number;
	tBy: number;
};

export const CHEI_POZA: (keyof Poza)[] = ['px', 'py', 'tr', 'pi', 'cap', 'um', 'mAx', 'mAy', 'mBx', 'mBy', 'tAx', 'tAy', 'tBx', 'tBy'];

export type P2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;
const add = (a: P2, b: P2): P2 => [a[0] + b[0], a[1] + b[1]];
const dirUp = (deg: number): P2 => [Math.sin(rad(deg)), Math.cos(rad(deg))];
const mul = (a: P2, k: number): P2 => [a[0] * k, a[1] * k];

/** IK cu două segmente: de la `o` spre `t`, lungimi a, b; semn = +1 (genunchi înainte) / −1 (cot înapoi). */
export const ik2 = (o: P2, t: P2, a: number, b: number, semn: 1 | -1): {mij: P2; cap: P2} => {
	let dx = t[0] - o[0];
	let dy = t[1] - o[1];
	let d = Math.hypot(dx, dy);
	const dmax = (a + b) * 0.9995;
	const dmin = Math.abs(a - b) + 1e-4;
	if (d < 1e-6) {
		dx = 0;
		dy = -1;
		d = dmin;
	}
	const ux = dx / d;
	const uy = dy / d;
	const dd = Math.min(dmax, Math.max(dmin, d));
	const cosA = (a * a + dd * dd - b * b) / (2 * a * dd);
	const al = Math.acos(Math.max(-1, Math.min(1, cosA))) * semn;
	const c = Math.cos(al);
	const s = Math.sin(al);
	const mx = ux * c - uy * s;
	const my = ux * s + uy * c;
	const mij: P2 = [o[0] + mx * a, o[1] + my * a];
	const cap: P2 = [o[0] + ux * dd, o[1] + uy * dd];
	return {mij, cap};
};

export type Articulatii = {
	bazin: P2;
	mijloc: P2;
	umar: P2;
	gat: P2;
	capC: P2;
	capR: number;
	cotA: P2;
	manaA: P2;
	cotB: P2;
	manaB: P2;
	genA: P2;
	talpaA: P2;
	genB: P2;
	talpaB: P2;
};

/** Articulațiile în coordonate locale (h = 1). `maini`/`talpi`: ținte locale care înlocuiesc poza. */
export const articulatiiLocale = (p: Poza, maini?: {A?: P2; B?: P2}, talpi?: {A?: P2; B?: P2}): Articulatii => {
	const bazin: P2 = [p.px, p.py];
	const d1 = dirUp(p.tr);
	const mijloc = add(bazin, mul(d1, PROP.bazin));
	const d2 = dirUp(p.tr + p.pi);
	const umar = add(add(mijloc, mul(d2, PROP.piept)), [0, p.um]);
	const gat = add(umar, mul(d2, PROP.gat));
	const dc = dirUp(p.tr + p.pi + p.cap);
	const capR = PROP.cap / 2;
	const capC = add(gat, mul(dc, capR));
	const tMA = maini?.A ?? add(umar, [p.mAx, p.mAy]);
	const tMB = maini?.B ?? add(umar, [p.mBx, p.mBy]);
	const a = ik2(umar, tMA, PROP.brat, PROP.antebrat, -1);
	const b = ik2(umar, tMB, PROP.brat, PROP.antebrat, -1);
	const tTA = talpi?.A ?? [p.tAx, p.tAy];
	const tTB = talpi?.B ?? [p.tBx, p.tBy];
	const la = ik2(bazin, tTA, PROP.coapsa, PROP.gamba, 1);
	const lb = ik2(bazin, tTB, PROP.coapsa, PROP.gamba, 1);
	return {bazin, mijloc, umar, gat, capC, capR, cotA: a.mij, manaA: a.cap, cotB: b.mij, manaB: b.cap, genA: la.mij, talpaA: la.cap, genB: lb.mij, talpaB: lb.cap};
};

/**
 * Așezarea omulețului în lume: punctul de sprijin (gx, gy) în px, înălțimea h în px, direcția ∈ [−1, 1].
 * Direcția nu sare: o întoarcere trece continuu prin 0 (corpul se vede din profil îngust, ca o rotire).
 */
export type Asezare = {gx: number; gy: number; h: number; dir: number};

export const laLume = (a: Asezare, p: P2): P2 => [a.gx + a.dir * p[0] * a.h, a.gy - p[1] * a.h];
export const dinLume = (a: Asezare, p: P2): P2 => {
	const d = Math.abs(a.dir) < 0.05 ? (a.dir < 0 ? -0.05 : 0.05) : a.dir;
	return [(p[0] - a.gx) / a.h / d, (a.gy - p[1]) / a.h];
};

export const articulatiiLume = (p: Poza, a: Asezare, maini?: {A?: P2; B?: P2}, talpi?: {A?: P2; B?: P2}): Articulatii => {
	const loc = articulatiiLocale(
		p,
		maini ? {A: maini.A ? dinLume(a, maini.A) : undefined, B: maini.B ? dinLume(a, maini.B) : undefined} : undefined,
		talpi ? {A: talpi.A ? dinLume(a, talpi.A) : undefined, B: talpi.B ? dinLume(a, talpi.B) : undefined} : undefined,
	);
	const o = {} as Articulatii;
	for (const [k, v] of Object.entries(loc)) {
		(o as Record<string, unknown>)[k] = k === 'capR' ? (v as number) * a.h : laLume(a, v as P2);
	}
	return o;
};

/**
 * Mâna se mută în jurul umărului pe un arc (unghi + rază), nu pe dreaptă: pe dreaptă ținta poate trece pe lângă
 * umăr, iar cotul se rotește brusc într-un singur cadru („pocnitură”). Unghiul ia drumul cel mai scurt.
 */
const arcMana = (ax: number, ay: number, bx: number, by: number, t: number): P2 => {
	const ra = Math.hypot(ax, ay);
	const rb = Math.hypot(bx, by);
	if (ra < 0.02 || rb < 0.02) return [ax + (bx - ax) * t, ay + (by - ay) * t];
	const ua = Math.atan2(ay, ax);
	let du = Math.atan2(by, bx) - ua;
	while (du > Math.PI) du -= 2 * Math.PI;
	while (du < -Math.PI) du += 2 * Math.PI;
	const u = ua + du * t;
	const r = ra + (rb - ra) * t;
	return [Math.cos(u) * r, Math.sin(u) * r];
};

/** Amestec între două poze: liniar pe chei, pe arc pentru mâini. */
export const amesteca = (a: Poza, b: Poza, t: number): Poza => {
	const o = {} as Poza;
	for (const k of CHEI_POZA) o[k] = a[k] + (b[k] - a[k]) * t;
	[o.mAx, o.mAy] = arcMana(a.mAx, a.mAy, b.mAx, b.mAy, t);
	[o.mBx, o.mBy] = arcMana(a.mBx, a.mBy, b.mBx, b.mBy, t);
	return o;
};
