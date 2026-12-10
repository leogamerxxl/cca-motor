// Logica scenei „Cât de tare apeși” (pagina web), separată ca să poată fi verificată pe tot domeniul glisorului
// (scripts/test_aderenta_web.mjs). Accelerația din glisor e cea CERUTĂ; roata o poate transmite doar până la
// limita de aderență F_a = µ_a·M·g, iar timpul 0–100 se calculează mereu din accelerația REALIZABILĂ.
import date from '../../date.json';

const A = date.aderenta;
const M = date.vehicul.M;
const Ff = date.tractiune.Ff;
const Fra = date.tractiune.Fra_100; // aerul la 100 km/h (ca în calcul_p2.m)
const Va = date.pilot.Va;

export type StareAderenta = {
	aCeruta: number;
	FtCeruta: number; // N
	Fa: number; // N
	patineaza: boolean; // F_t cerută > F_a
	aRealizabil: number; // m/s²
	t100: number; // s, din a realizabil (∞ la a = 0)
	muNecesar: number;
};

export const stareAderenta = (aCeruta: number): StareAderenta => {
	const FtCeruta = M * aCeruta + Fra + Ff;
	const patineaza = FtCeruta > A.Fa;
	const aRealizabil = patineaza ? A.a : aCeruta;
	return {
		aCeruta,
		FtCeruta,
		Fa: A.Fa,
		patineaza,
		aRealizabil,
		t100: aRealizabil > 0 ? Va / aRealizabil : Infinity,
		muNecesar: FtCeruta / (M * date.constante.g),
	};
};

const rot = (x: number, z: number) => Number(x.toFixed(z));
/**
 * Rândul de substituție afișat sub scenă: operanzii rotunjiți exact cum se scriu, rezultatul refăcut din ei,
 * deci rândul se închide. `a` cu 4 zecimale la o fixare (limita, catalogul), altfel cu 2 (grila glisorului).
 */
export const randFt = (a: number, zecA: number) => {
	const op = {M: rot(M, 1), a: rot(a, zecA), Fra: rot(Fra, 1), Ff: rot(Ff, 1)};
	return {...op, zecA, rez: rot(op.M * op.a + op.Fra + op.Ff, 1), Fa: rot(A.Fa, 1)};
};
/** Accelerația cu care lucrează scena: o fixare exactă, altfel valoarea glisorului pe grila de 0,01 m/s². */
export const aScena = (a: number, fixari: number[]) => fixari.find((v) => Math.abs(v - a) < 1e-9) ?? Math.round(a * 100) / 100;
