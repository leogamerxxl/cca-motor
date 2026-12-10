// Firul de jos și jetoanele (STIL §5–§6): dispozitivul de trasabilitate refolosit de toate actele filmului.
//
// Modelul e o funcție pură de cadru: `stareFir(f, defs, initial, ev)` spune, pentru orice cadru, ce jetoane stau
// în teancul fiecărui pas și ce jetoane sunt în mișcare (naștere → coborâre → andocare; ridicare-copie → zbor →
// deschidere în formulă / strângere în săgeată / rămânere pe loc). Componenta `<Fir>` desenează starea; scenele
// și scripts/verifica_miscare.mjs folosesc aceeași funcție (de ex. „cel mult un jeton în mișcare”).
import React from 'react';
import {Tex} from './Formula';
import {DefJeton, Jeton, JETON} from './Jeton';
import {G, H, L, T, versalete, W} from './tema';
import {E, clamp, mix, prog} from './timp';

export type Pt = [number, number];

/** Pașii pilotului, în ordinea filmului. Id-urile (lant.json) nu se scriu niciodată pe ecran. */
export const PASI: {id: string; s: string}[] = [
	{id: 'P01', s: 'M,\\ v_{max}'},
	{id: 'P02', s: '\\mu,\\ \\rho,\\ g'},
	{id: 'F01', s: 'F_f,\\ F_{ra}'},
	{id: 'F05', s: 'P_n'},
	{id: 'F02', s: 'F_a'},
	{id: 'F03', s: 'P_{max}'},
	{id: 'F04', s: 'P_{ax}'},
	{id: 'URM', s: '\\to'},
];

export const FIR_Y = H - 0.04 * H;
const X0 = 0.25 * W;
const X1 = 0.75 * W;
export const ticX = (id: string) => {
	const i = Math.max(0, PASI.findIndex((p) => p.id === id));
	return X0 + ((X1 - X0) * i) / (PASI.length - 1);
};

// ——— durate (cadre, 30 fps; STIL §5) ———
export const DUR = {nastere: 18, coborare: 22, andocare: 8, ridicare: 8, zbor: 22, deschidere: 6, iesire: 10};
const DY = 0.004 * H; // decalajul cărților în teanc
const MAX_MUCHII = 4;

/** Centrul cărții de pe poziția k (0 = jos) a teancului unui pas. */
export const locTeanc = (pas: string, k: number): Pt => [ticX(pas), FIR_Y - 0.008 * H - JETON.hCompact / 2 - Math.min(k, MAX_MUCHII - 1) * DY];

export type EvJeton =
	/** se naște deplin în `la` (ecran), stă, apoi (dacă `coboara`) alunecă pe arc spre ticul pasului și se andochează */
	| {tip: 'nastere'; j: string; f: number; la: Pt; coboara?: number; pana?: number; sub?: boolean}
	/** o copie urcă din teanc, zboară pe arc spre `spre` și: se deschide în valoare, se strânge (în săgeată) sau rămâne */
	| {tip: 'ridicare'; j: string; f: number; spre: Pt; zbor?: number; final: 'deschide' | 'strange' | 'ramane'; pana?: number; din?: string; arata?: string};

export type Zbor = {
	cheie: string;
	j: string;
	x: number;
	y: number;
	o: number;
	scala: number;
	/** 0 = deplin, 1 = compact */
	compact: number;
	/** 1 = carte; 0 = doar valoarea (deschisă în formulă) */
	contur: number;
	inMiscare: boolean;
	deplinVizibil: boolean;
	legatura?: {x1: number; y1: number; x2: number; y2: number; o: number};
	/** valoarea arătată la deschidere, când diferă de a jetonului (de ex. F_ra(v) evaluată la V_a) */
	arata?: string;
};

export type StareFir = {
	teancuri: Record<string, string[]>;
	zboruri: Zbor[];
	/** strălucirea ticului la andocare (0..1) */
	aprinde: Record<string, number>;
	inMiscare: number;
	deplineVizibile: number;
};

const arc = (A: Pt, B: Pt, t: number, inaltime = 0.06 * H): Pt => {
	const c: Pt = [(A[0] + B[0]) / 2, Math.min(A[1], B[1]) - inaltime];
	const u = 1 - t;
	return [u * u * A[0] + 2 * u * t * c[0] + t * t * B[0], u * u * A[1] + 2 * u * t * c[1] + t * t * B[1]];
};

export const stareFir = (f: number, defs: Record<string, DefJeton>, initial: Record<string, string[]>, ev: EvJeton[]): StareFir => {
	const teancuri: Record<string, string[]> = {};
	for (const p of PASI) teancuri[p.id] = [...(initial[p.id] ?? [])];
	const aprinde: Record<string, number> = {};
	// andocările care s-au încheiat până la f (în ordinea timpului)
	const andocari = ev
		.filter((e): e is Extract<EvJeton, {tip: 'nastere'}> => e.tip === 'nastere' && e.coboara != null)
		.map((e) => ({e, t: (e.coboara as number) + DUR.coborare}))
		.sort((a, b) => a.t - b.t);
	for (const {e, t} of andocari) {
		const pas = defs[e.j].pas;
		if (f >= t) {
			if (e.sub) teancuri[pas].unshift(e.j);
			else teancuri[pas].push(e.j);
			aprinde[pas] = Math.max(aprinde[pas] ?? 0, 1 - prog(f, t, t + DUR.andocare * 3));
		}
	}
	const zboruri: Zbor[] = [];
	ev.forEach((e, i) => {
		const d = defs[e.j];
		if (e.tip === 'nastere') {
			const c = e.coboara;
			const fin = c != null ? c + DUR.coborare : (e.pana ?? Infinity) + DUR.iesire;
			if (f < e.f || f >= fin) return;
			const tN = prog(f, e.f, e.f + DUR.nastere, E.obiect);
			let x = e.la[0];
			let y = e.la[1];
			let compact = 0;
			let scala = mix(0.9, 1, tN);
			let o = tN;
			let inMiscare = false;
			if (c != null && f >= c) {
				const k = Math.min(teancuri[d.pas].length, MAX_MUCHII - 1);
				const t = prog(f, c, c + DUR.coborare, E.obiect);
				[x, y] = arc(e.la, locTeanc(d.pas, e.sub ? 0 : k), t);
				compact = prog(t, 0.6, 1, E.inOut);
				scala = 1;
				inMiscare = true;
			} else if (c == null && e.pana != null && f > e.pana) {
				o *= 1 - prog(f, e.pana, e.pana + DUR.iesire);
			}
			zboruri.push({cheie: `n${i}`, j: e.j, x, y, o, scala, compact, contur: 1, inMiscare, deplinVizibil: compact < 0.5 && o > 0.3});
		} else {
			const pas = e.din ?? d.pas;
			const zb = e.zbor ?? DUR.zbor;
			const sosire = e.f + DUR.ridicare + zb;
			const sfarsit = e.final === 'ramane' ? (e.pana ?? Infinity) + DUR.iesire : sosire + DUR.deschidere + (e.final === 'deschide' ? 6 : 0);
			if (f < e.f || f >= sfarsit) return;
			const st = teancuri[pas];
			const idx = st.indexOf(e.j);
			const A = locTeanc(pas, idx >= 0 ? idx : st.length - 1);
			const Asus: Pt = [A[0], A[1] - 0.02 * H];
			let x: number, y: number;
			let compact = 1;
			let contur = 1;
			let scala = 1;
			let o = 1;
			let inMiscare = true;
			if (f < e.f + DUR.ridicare) {
				const t = prog(f, e.f, e.f + DUR.ridicare, E.obiect);
				[x, y] = [A[0], mix(A[1], Asus[1], t)];
			} else if (f < sosire) {
				const t = prog(f, e.f + DUR.ridicare, sosire, E.obiect);
				[x, y] = arc(Asus, e.spre, t);
				if (e.final === 'ramane') compact = 1 - prog(t, 0.6, 1, E.inOut);
			} else {
				[x, y] = e.spre;
				inMiscare = false;
				const t = clamp((f - sosire) / DUR.deschidere);
				if (e.final === 'deschide') {
					contur = 1 - E.inOut(t);
					o = 1 - prog(f, sosire + DUR.deschidere, sosire + DUR.deschidere + 6);
				} else if (e.final === 'strange') {
					scala = 1 - E.in(t);
					o = 1 - t;
				} else {
					compact = 0;
					if (e.pana != null && f > e.pana) o = 1 - prog(f, e.pana, e.pana + DUR.iesire);
				}
			}
			const finLeg = e.final === 'ramane' ? Math.min(e.pana ?? Infinity, sosire + 45) : sosire + DUR.deschidere;
			const oLeg = f < finLeg ? 1 : 1 - prog(f, finLeg, finLeg + 8);
			zboruri.push({
				cheie: `r${i}`,
				j: e.j,
				x,
				y,
				o,
				scala,
				compact,
				contur,
				inMiscare,
				deplinVizibil: compact < 0.5 && contur > 0.5 && o > 0.3,
				legatura: oLeg > 0 ? {x1: A[0], y1: A[1] - JETON.hCompact / 2, x2: x, y2: y, o: oLeg} : undefined,
				arata: e.arata,
			});
		}
	});
	return {
		teancuri,
		zboruri,
		aprinde,
		inMiscare: zboruri.filter((z) => z.inMiscare).length,
		deplineVizibile: zboruri.filter((z) => z.deplinVizibil).length,
	};
};

/**
 * Opacitatea firului (STIL §6): firul stă la 15 % și se aprinde doar cât lucrează (o carte se ridică, zboară,
 * coboară sau se andochează) și la deschiderea/închiderea actului. Ferestrele vin din aceleași evenimente ca
 * `stareFir`, deci aprinderea precede mișcarea cu 15 cadre și se stinge la 24 de cadre după ea.
 */
export const opacitateFir = (f: number, ev: EvJeton[], durata: number, baza = 0.15) => {
	let env = Math.max(1 - prog(f, 120, 150), prog(f, durata - 110, durata - 85));
	for (const e of ev) {
		let a: number, b: number;
		if (e.tip === 'nastere') {
			if (e.coboara == null) continue;
			a = e.coboara - 15;
			b = e.coboara + DUR.coborare + DUR.andocare * 3;
		} else {
			a = e.f - 15;
			b = e.f + DUR.ridicare + (e.zbor ?? DUR.zbor) + 6;
		}
		if (f < a - 1 || f > b + 30) continue;
		env = Math.max(env, Math.min(prog(f, a, a + 15, E.iese), 1 - prog(f, b + 6, b + 30)));
	}
	return baza + (1 - baza) * env;
};

export type StareTic = 'viitor' | 'trecut' | 'curent' | 'jumatate';

/**
 * Firul de jos: linie `linie3` cu un tic pe pas, pe banda neagră; deasupra fiecărui tic teancul lui: muchii
 * simple (linii scurte, fără cutii), iar la rezultate simbolul cărții de sus, fără chenar. Premisele (P01, P02)
 * sunt doar muchii, cu eticheta „date” o singură dată. Peste fir: jetoanele în mișcare și firele lor de legătură.
 */
export const Fir: React.FC<{
	stare: StareFir;
	defs: Record<string, DefJeton>;
	stari?: Record<string, StareTic>;
	curent?: string;
	inainte?: {din: string; p: number}[];
	o?: number;
}> = ({stare, defs, stari = {}, curent, inainte = [], o = 1}) => {
	if (o <= 0.001) return null;
	const h = 0.01 * H;
	const NS = {vectorEffect: 'non-scaling-stroke' as const, strokeLinecap: 'round' as const};
	const simbol = PASI.find((p) => p.id === curent)?.s;
	const wc = JETON.wCompact;
	const hc = JETON.hCompact;
	return (
		<div style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
			<div style={{position: 'absolute', inset: 0, opacity: o}}>
				<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
					<line x1={X0} x2={ticX('F04')} y1={FIR_Y} y2={FIR_Y} stroke={L.linie3} strokeWidth={G.fir} {...NS} />
					<line x1={ticX('F04')} x2={X1} y1={FIR_Y} y2={FIR_Y} stroke={L.linie3} strokeWidth={G.fir} strokeDasharray="2 5" {...NS} />
					{PASI.map(({id}) => {
						const plin = stare.teancuri[id].length > 0;
						const s: StareTic = id === curent ? 'curent' : stari[id] ?? (plin ? 'trecut' : 'viitor');
						const a = stare.aprinde[id] ?? 0;
						const x = ticX(id);
						const hh = s === 'curent' ? h * 1.6 : h;
						const c = s === 'curent' || a > 0.5 ? L.linie : s === 'viitor' ? L.linie3 : L.linie2;
						return (
							<g key={id}>
								<line x1={x} x2={x} y1={FIR_Y - hh / 2} y2={FIR_Y + hh / 2} stroke={c} strokeWidth={s === 'curent' ? 1.8 : 1.2} {...NS} strokeDasharray={id === 'URM' ? '2 3' : undefined} />
								{s === 'jumatate' ? <line x1={x} x2={x} y1={FIR_Y + h * 0.5} y2={FIR_Y + h * 1.4} stroke={L.linie} strokeWidth={1.2} {...NS} /> : null}
							</g>
						);
					})}
					{/* muchiile teancurilor: o linie scurtă pe carte (cel mult 4) */}
					{PASI.map(({id}) => {
						const n = stare.teancuri[id].length;
						const m = Math.min(n, MAX_MUCHII);
						const out: React.ReactNode[] = [];
						for (let k = 0; k < m; k++) {
							const [x, y] = locTeanc(id, k);
							out.push(<line key={k} x1={x - wc * 0.38} x2={x + wc * 0.38} y1={y + hc / 2} y2={y + hc / 2} stroke={k === m - 1 ? L.linie2 : L.linie3} strokeWidth={G.jeton} {...NS} />);
						}
						return <g key={id}>{out}</g>;
					})}
				</svg>
				{/* simbolul cărții de sus (doar la rezultate; premisele stau pe dos) */}
				{PASI.map(({id}) => {
					const st = stare.teancuri[id];
					if (!st.length) return null;
					const sus = defs[st[st.length - 1]];
					if (sus.premisa) return null;
					const [x, y] = locTeanc(id, st.length - 1);
					return (
						<div key={id} style={{position: 'absolute', left: x, top: y + 0.002 * H, transform: 'translate(-50%, -50%)'}}>
							<Tex tex={sus.simbol} marime={T.jetonCompact} culoare={(stare.aprinde[id] ?? 0) > 0.5 ? L.linie : L.linie2} />
						</div>
					);
				})}
				<div style={{position: 'absolute', left: (ticX('P01') + ticX('P02')) / 2, top: FIR_Y + h * 0.9, transform: 'translateX(-50%)', ...versalete(T.scara, L.linie3)}}>date</div>
				{simbol && curent ? (
					<div style={{position: 'absolute', left: ticX(curent), top: FIR_Y + h * 1.1, transform: 'translateX(-50%)'}}>
						<Tex tex={simbol} marime={T.jetonCompact} culoare={L.linie2} />
					</div>
				) : null}
			</div>
			<svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
				{inainte.map((q, i) => {
					if (q.p <= 0) return null;
					const [xa, ya] = locTeanc(q.din, Math.min(stare.teancuri[q.din].length - 1, MAX_MUCHII - 1));
					const xt = ticX('URM');
					const yt = FIR_Y - h;
					const cx = (xa + xt) / 2;
					const cy = Math.min(ya, yt) - 0.035 * H;
					return <path key={i} d={`M${xa},${ya - hc / 2} Q${cx},${cy} ${xt},${yt}`} fill="none" stroke={L.linie3} strokeWidth={1.1} pathLength={1} strokeDasharray={`${0.012 * q.p} 0.012`} {...NS} opacity={Math.min(1, q.p * 4) * o} />;
				})}
				{stare.zboruri.map((z) =>
					z.legatura ? <line key={z.cheie} x1={z.legatura.x1} y1={z.legatura.y1} x2={z.legatura.x2} y2={z.legatura.y2} stroke={L.linie3} strokeWidth={G.fir} opacity={z.legatura.o} {...NS} /> : null,
				)}
			</svg>
			{stare.zboruri.map((z) => (z.o > 0.001 ? <CarteInZbor key={z.cheie} z={z} d={z.arata ? {...defs[z.j], valoare: z.arata, unitate: undefined} : defs[z.j]} /> : null))}
		</div>
	);
};
const CarteInZbor: React.FC<{z: Zbor; d: DefJeton}> = ({z, d}) => {
	const pozitie: React.CSSProperties = {position: 'absolute', left: z.x, top: z.y, transform: `translate(-50%, -50%) scale(${z.scala})`};
	if (z.contur < 1) {
		// deschiderea în formulă: conturul dispare, rămâne valoarea
		return (
			<>
				<div style={{...pozitie, opacity: z.o * z.contur}}>
					<Jeton d={d} mod="compact" contur={z.contur} />
				</div>
				<div style={{...pozitie, opacity: z.o * (1 - z.contur)}}>
					<Jeton d={d} mod="valoare" />
				</div>
			</>
		);
	}
	return (
		<>
			{z.compact < 1 ? (
				<div style={{...pozitie, opacity: z.o * (1 - z.compact)}}>
					<Jeton d={d} mod="deplin" />
				</div>
			) : null}
			{z.compact > 0 ? (
				<div style={{...pozitie, opacity: z.o * z.compact}}>
					<Jeton d={d} mod="compact" />
				</div>
			) : null}
		</>
	);
};
