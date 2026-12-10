// Utilitare comune scenelor pilotului: datele (numai din src/date.json), actorul (omulețul pe segmente de timp,
// cu acțiune suprapusă), jetoane purtate și zboruri de jetoane.
import React from 'react';
import DATE from '../../date.json';
import {ro} from '../../kit/fmt';
import {Jeton, Teanc, VariantaJeton} from '../kit/Jeton';
import {amesteca, articulatiiLocale, articulatiiLume, Asezare, dinLume, P2, Poza} from '../kit/rig/schelet';
import {Omulet} from '../kit/rig/Omulet';
import {pozaVant} from '../kit/rig/vant';
import {acoperis} from '../kit/Masina';
import {SOL_Y as SOL_Y_FILM} from '../kit/tema';
import {InLume, useCamera} from '../kit/Scena';
import {E, clamp, mix, prog} from '../kit/timp';

export const D = DATE as typeof DATE & {pilot: Record<string, number>};
export {ro};

/** Scara lumii: px pe metru (cadrele largi) și înălțimea omulețului (1,70 m). */
export const PPM = 95;
export const OM_H = 1.7 * PPM;

export type Stare = {poza: Poza; gx: number; gy: number; dir: number; h?: number};
export type Segment = [number, (f: number) => Stare];

/**
 * Omulețul ca succesiune de segmente. La trecerea dintre segmente poza, poziția și direcția se amestecă pe
 * `blend` cadre (o întoarcere ia cel puțin 10 cadre și trece continuu prin profil: nicio poză nu sare într-un
 * cadru). Peste tot: acțiune suprapusă (capul conduce +4 cadre, brațele întârzie −3) și „viața” din pauze
 * (respirație și o legănare mică), ca o oprire să fie o pauză, nu o statuie.
 */
export const actor = (seg: Segment[], blend = 8) => {
	const st = (f: number): Stare => {
		let i = seg.length - 1;
		while (i > 0 && f < seg[i][0]) i--;
		const cur = seg[i][1](f);
		if (i > 0) {
			const prev = seg[i - 1][1](f);
			const n = Math.sign(prev.dir) !== Math.sign(cur.dir) ? Math.max(blend, 14) : blend;
			if (f < seg[i][0] + n) {
				const t = E.inOut(clamp((f - seg[i][0]) / n));
				return {poza: amesteca(prev.poza, cur.poza, t), gx: mix(prev.gx, cur.gx, t), gy: mix(prev.gy, cur.gy, t), dir: mix(prev.dir, cur.dir, t), h: cur.h};
			}
		}
		return cur;
	};
	return (f: number): Stare => {
		const c = st(f);
		const cap = st(f + 4).poza;
		const brS = st(f - 3);
		const br = brS.poza;
		const sameDir = Math.sign(brS.dir) === Math.sign(c.dir) && Math.abs(brS.dir - c.dir) < 0.05;
		return {
			...c,
			poza: viata(
				{
					...c.poza,
					cap: cap.cap,
					um: sameDir ? br.um : c.poza.um,
					mAx: sameDir ? br.mAx : c.poza.mAx,
					mAy: sameDir ? br.mAy : c.poza.mAy,
					mBx: sameDir ? br.mBx : c.poza.mBx,
					mBy: sameDir ? br.mBy : c.poza.mBy,
				},
				f,
			),
		};
	};
};

/** Respirație (umerii ±0,006 h, 2,1 s) și o mișcare mică a capului (5 s). Tălpile nu se mișcă. */
export const viata = (p: Poza, f: number): Poza => ({
	...p,
	um: p.um + 0.006 * Math.sin((2 * Math.PI * f) / 64),
	cap: p.cap + 1.4 * Math.sin((2 * Math.PI * f) / 150 + 1.3),
	tr: p.tr + 0.6 * Math.sin((2 * Math.PI * f) / 97 + 0.4),
});

/**
 * Efortul unei împingeri susținute (STIL §7): la fiecare 1,2 s greutatea coboară puțin și trunchiul se apleacă
 * (capul se lasă pe efort); la 2,4 s călcâiul din spate se ridică și se repune. Se aplică pe poză ÎNAINTE de a
 * prinde mâinile de mașină, ca palmele să rămână pe tablă.
 */
export const efort = (p: Poza, f: number, f0: number, amp = 1): Poza => {
	const u = Math.max(0, f - f0);
	const w = Math.sin((2 * Math.PI * u) / 36);
	const ap = Math.max(0, w);
	const ph = (u % 72) / 72;
	const lift = ph < 0.3 ? Math.sin((Math.PI * ph) / 0.3) : 0;
	return {...p, py: p.py - 0.01 * ap * amp, tr: p.tr + 2.2 * w * amp, cap: p.cap - 4 * ap * amp, tBy: p.tBy + 0.035 * lift * amp, tBx: p.tBx + 0.02 * lift * amp};
};

/**
 * Punctul de sprijin (gx) astfel încât umărul să stea la `k` din lungimea brațului întins față de țintă: mâinile
 * ajung la contact fără ca IK-ul să fie la limită (palmele nu rămân în aer, brațul nu e țeapăn).
 */
export const apropie = (p: Poza, tinta: P2, gy: number, dir: number, h = OM_H, k = 0.86): number => {
	const j = articulatiiLocale(p);
	const L = (0.17 + 0.16) * h * k;
	const yU = gy - j.umar[1] * h;
	const dy = tinta[1] - yU;
	const dx = Math.sqrt(Math.max(0, L * L - dy * dy));
	return tinta[0] - dir * dx - dir * j.umar[0] * h;
};

export const asezare = (s: Stare): Asezare => ({gx: s.gx, gy: s.gy, h: s.h ?? OM_H, dir: s.dir});

/** Pune mâinile (și/sau tălpile) pe ținte din lume, scriindu-le în poză (ca să se poată amesteca). */
export const cuMaini = (p: Poza, a: Asezare, A?: P2, B?: P2): Poza => {
	const j = articulatiiLocale(p);
	const o = {...p};
	if (A) {
		const l = dinLume(a, A);
		o.mAx = l[0] - j.umar[0];
		o.mAy = l[1] - j.umar[1];
	}
	if (B) {
		const l = dinLume(a, B);
		o.mBx = l[0] - j.umar[0];
		o.mBy = l[1] - j.umar[1];
	}
	return o;
};
export const cuTalpi = (p: Poza, a: Asezare, A?: P2, B?: P2): Poza => {
	const o = {...p};
	if (A) [o.tAx, o.tAy] = dinLume(a, A);
	if (B) [o.tBx, o.tBy] = dinLume(a, B);
	return o;
};

/** Mijlocul mâinilor, în lume (unde stă jetonul cărat). */
export const maini = (s: Stare): P2 => {
	const j = articulatiiLume(s.poza, asezare(s));
	return [(j.manaA[0] + j.manaB[0]) / 2, (j.manaA[1] + j.manaB[1]) / 2];
};
export const articulatii = (s: Stare) => articulatiiLume(s.poza, asezare(s));

/**
 * Omulețul pe acoperiș, în vântul forței F (N): poza din `pozaVant`, tălpile lipite de conturul acoperișului
 * (nu plutesc), mâna A prinsă de acoperiș când forța crește, brațul B fâlfâie (urmare) proporțional cu forța.
 * `x0` = spatele mașinii (lume), `xm` = unde stă (m de la spate).
 */
export const peAcoperis = (F: number, f: number, x0: number, xm = 2.3, dir = 1, capExtra = 0, SOL_Y = SOL_Y_FILM): Stare => {
	const gx = x0 + xm * PPM;
	const gy = SOL_Y - acoperis(xm) * PPM;
	const {poza, prindere} = pozaVant(F);
	const a: Asezare = {gx, gy, h: OM_H, dir};
	// tălpile pe tablă
	const talpaPe = (tx: number, ty: number): [number, number] => {
		const xw = gx + dir * tx * OM_H;
		const yAc = (gy - (SOL_Y - acoperis((xw - x0) / PPM) * PPM)) / OM_H; // < 0 unde acoperișul coboară
		return [tx, yAc + Math.max(0, ty)];
	};
	const [tAx, tAy] = talpaPe(poza.tAx, poza.tAy);
	const [tBx, tBy] = talpaPe(poza.tBx, poza.tBy);
	let p: Poza = {...poza, tAx, tAy, tBx, tBy, cap: poza.cap + capExtra};
	// fâlfâitul brațului din spate și al gambei (urmare), cu forța
	const fl = prindere * Math.sin(f * 0.85);
	p = {...p, mBy: p.mBy + 0.025 * fl, mBx: p.mBx - 0.015 * fl, tBy: p.tBy + 0.012 * prindere * (1 + Math.sin(f * 0.7 + 1))};
	if (prindere > 0.001) {
		const xg = xm + 0.7 * dir;
		const tinta: P2 = [x0 + xg * PPM, SOL_Y - acoperis(xg) * PPM + 3];
		const j = articulatiiLume(p, a);
		const h: P2 = [mix(j.manaA[0], tinta[0], prindere), mix(j.manaA[1], tinta[1], prindere)];
		p = cuMaini(p, a, h);
	}
	return {poza: p, gx, gy, dir};
};

export const OmuletDin: React.FC<{s: Stare; o?: number}> = ({s, o = 1}) => <Omulet poza={s.poza} asezare={asezare(s)} o={o} />;

/** Arc de zbor (parabolă) între două puncte, pentru jetoane. */
export const zbor = (f: number, a: number, b: number, A: P2, B: P2, inaltime = 60): P2 => {
	const t = prog(f, a, b, E.obiect);
	return [mix(A[0], B[0], t), mix(A[1], B[1], t) - Math.sin(Math.PI * t) * inaltime];
};

/**
 * Jeton în lume. `scala` < 1 când e cărat; `rot` = înclinarea (grade). Pe ecran nu scade sub `minEcran` din
 * mărimea de bază (textul rămâne ≥ 22 px la 1080p, oricât de departe e camera).
 */
export const JetonLume: React.FC<{
	p: P2;
	simbol?: string;
	valoare?: string;
	unitate?: string;
	id?: string;
	varianta?: VariantaJeton;
	curba?: (x: number) => number;
	o?: number;
	scala?: number;
	rot?: number;
	teanc?: number;
	ax?: number;
	ay?: number;
	nota?: string;
	compact?: boolean;
	minEcran?: number;
}> = ({p, o = 1, scala = 1, rot = 0, teanc = 1, ax = 0.5, ay = 0.5, minEcran = 0.9, ...j}) => {
	const cam = useCamera();
	const sc = Math.max(scala, minEcran / cam.z);
	return (
		<InLume x={p[0]} y={p[1]} o={o} scala={sc} rot={rot} ax={ax} ay={ay}>
			{teanc > 1 ? (
				<Teanc n={teanc}>
					<Jeton {...j} />
				</Teanc>
			) : (
				<Jeton {...j} />
			)}
		</InLume>
	);
};

/** Formatări folosite des. */
export const kmh = (x: number) => ro(x, 1);
export const N1 = (x: number) => ro(x, 1);
