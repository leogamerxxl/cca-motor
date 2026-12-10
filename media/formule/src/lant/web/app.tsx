// Pagina web a pilotului „Lanțul calculelor” (prezentare/lant/). Filmele (cele trei acte) în @remotion/player și,
// sub fiecare, scena interactivă din STORYBOARD („Trage mașina pe drum”, „Cât costă viteza”, „Cât de tare
// accelerezi”). Fără personaj: mânerele sunt mașina (viteza) și vârful săgeții de tracțiune (accelerația).
// Toate numerele vin din src/date.json (scripts/extrage_date.mjs). Construcție: scripts/construieste_web_lant.mjs.
import {Player, type PlayerRef} from '@remotion/player';
import React, {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ADERENTA_DURATA, AER_DURATA, PilotAderenta, PilotAer, PilotPn, PN_DURATA} from '../LantPilot';
import {LiniiAer} from '../kit/Aer';
import {ConFrecare, DreptunghiFx, PunctRezultanta, Stalp} from '../kit/Aparate';
import {Tex, texNr} from '../kit/Formula';
import {Grafic} from '../kit/Grafic';
import {Masina, MASINA, xRezultanta} from '../kit/Masina';
import {Sageata} from '../kit/Masura';
import {L, SERIF} from '../kit/tema';
import {D, ro} from '../scene/comun';
import lant from '../../../lant/lant.json';
import {stareAderenta, randFt, aScena} from './aderenta';

// ——— date ———
const k = D.aer.k_aer;
const Ff = D.tractiune.Ff;
const vmax = D.vehicul.vmax;
const vmaxKmh = D.vehicul.vmax_kmh;
const A = D.aderenta;
const R = D.constante.r;
const eta = D.pilot.eta_tr;
const Va = D.pilot.Va;
const FFATA = D.pilot.f_fata;

const redus = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// ——— glisorul minim: o linie subțire și un punct mic (tastatură, atingere, ARIA) ———
type Fixare = {v: number; et: string};
const Glisor: React.FC<{
	min: number;
	max: number;
	val: number;
	set: (v: number) => void;
	pas: number;
	fixari: Fixare[];
	nume: string;
	text: (v: number) => string;
}> = ({min, max, val, set, pas, fixari, nume, text}) => {
	const ref = useRef<HTMLDivElement>(null);
	const laVal = (x: number) => {
		const r = ref.current!.getBoundingClientRect();
		const v = min + Math.min(1, Math.max(0, (x - r.left) / r.width)) * (max - min);
		const fx = fixari.find((s) => Math.abs(s.v - v) < (max - min) * 0.018);
		return fx ? fx.v : v;
	};
	const tasta = (e: React.KeyboardEvent) => {
		const mare = (max - min) / 10;
		const urm = fixari.map((s) => s.v).sort((a, b) => a - b);
		let v = val;
		if (e.key === 'ArrowRight' || e.key === 'ArrowUp') v = val + pas;
		else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') v = val - pas;
		else if (e.key === 'PageUp') v = val + mare;
		else if (e.key === 'PageDown') v = val - mare;
		else if (e.key === 'Home') v = min;
		else if (e.key === 'End') v = max;
		else if (e.key === 'Tab' || !/^[\]\[]$/.test(e.key)) return;
		else if (e.key === ']') v = urm.find((s) => s > val + 1e-9) ?? max;
		else if (e.key === '[') v = [...urm].reverse().find((s) => s < val - 1e-9) ?? min;
		e.preventDefault();
		set(Math.min(max, Math.max(min, v)));
	};
	const u = (val - min) / (max - min);
	return (
		<div className="glisor">
			<div
				ref={ref}
				className="pista"
				role="slider"
				tabIndex={0}
				aria-label={nume}
				aria-valuemin={min}
				aria-valuemax={max}
				aria-valuenow={Number(val.toFixed(3))}
				aria-valuetext={text(val)}
				onKeyDown={tasta}
				onPointerDown={(e) => {
					(e.target as HTMLElement).setPointerCapture(e.pointerId);
					set(laVal(e.clientX));
				}}
				onPointerMove={(e) => {
					if (e.buttons) set(laVal(e.clientX));
				}}
			>
				<div className="linie" />
				{fixari.map((s) => (
					<div key={s.et} className="fix" style={{left: `${((s.v - min) / (max - min)) * 100}%`}} title={s.et} />
				))}
				<div className="punct" style={{left: `${u * 100}%`}} />
			</div>
		</div>
	);
};

// Trasul direct în scenă (mâner = mașina sau vârful săgeții): dx pe lățimea scenei → parametrul.
const useTrage = (val: number, set: (v: number) => void, min: number, max: number, semn = 1) => {
	const st = useRef<{x: number; v: number; w: number} | null>(null);
	return {
		onPointerDown: (e: React.PointerEvent) => {
			(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
			st.current = {x: e.clientX, v: val, w: (e.currentTarget as HTMLElement).getBoundingClientRect().width};
		},
		onPointerMove: (e: React.PointerEvent) => {
			if (!st.current) return;
			const d = ((e.clientX - st.current.x) / st.current.w) * (max - min) * 1.4 * semn;
			set(Math.min(max, Math.max(min, st.current.v + d)));
		},
		onPointerUp: () => (st.current = null),
		onPointerCancel: () => (st.current = null),
	};
};

// Drumul parcurs (pentru roți, marcaje și liniile de aer), integrat în timp real; oprit la prefers-reduced-motion.
const useDrum = (v: number) => {
	const [s, setS] = useState(0);
	const vRef = useRef(v);
	vRef.current = v;
	useEffect(() => {
		if (redus) return;
		let t0 = performance.now();
		let id = 0;
		const pas = (t: number) => {
			const dt = Math.min(0.05, (t - t0) / 1000);
			t0 = t;
			// încetinit de 8× (altfel la 316 km/h drumul ar fi doar o pată); scris peste tot pe pagină
			setS((x) => x + (vRef.current * dt) / 8);
			id = requestAnimationFrame(pas);
		};
		id = requestAnimationFrame(pas);
		return () => cancelAnimationFrame(id);
	}, []);
	return s;
};

const VB_W = 1600;
const VB_H = 560;
const SOL = 380;
const PPM = 95;

/** Solul: gri sus care se stinge spre negru; marcajele curg cu drumul (s în m). */
const Sol: React.FC<{s: number; id: string}> = ({s, id}) => (
	<g>
		<defs>
			<linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
				<stop offset="0" stopColor={L.solSus} />
				<stop offset="0.45" stopColor={L.solMij} />
				<stop offset="1" stopColor={L.solJos} />
			</linearGradient>
		</defs>
		<rect x={0} y={SOL} width={VB_W} height={110} fill={`url(#${id})`} />
		{Array.from({length: 8}).map((_, i) => {
			const per = 12 * PPM;
			const x = ((((i * per) / 4 - s * PPM) % (2 * per)) + 2 * per) % (2 * per) - 100;
			return <line key={i} x1={x} x2={x + 3 * PPM} y1={SOL + 28} y2={SOL + 28} stroke="#d6d6d8" strokeWidth={2} opacity={0.42} />;
		})}
	</g>
);

const Txt: React.FC<{x: number; y: number; c?: string; m?: number; a?: 'start' | 'middle' | 'end'; vers?: boolean; et?: boolean; children: React.ReactNode}> = ({x, y, c = L.linie, m = 26, a = 'start', vers, et, children}) => (
	<text className={et ? 'et' : undefined} x={x} y={y} fill={c} fontFamily={SERIF} fontSize={m} textAnchor={a} letterSpacing={vers ? '0.16em' : undefined} fontWeight={vers ? 500 : 400} style={vers ? {textTransform: 'uppercase'} : undefined}>
		{children}
	</text>
);

/** Bara de scară a forțelor (pe web): o bară `linie2` cu eticheta deasupra. */
const Scara: React.FC<{x: number; y: number; px: number; et: string}> = ({x, y, px, et}) => (
	<g>
		<line x1={x} x2={x + px} y1={y} y2={y} stroke={L.linie2} strokeWidth={2} />
		<line x1={x} x2={x} y1={y - 6} y2={y + 6} stroke={L.linie2} strokeWidth={1.3} />
		<line x1={x + px} x2={x + px} y1={y - 6} y2={y + 6} stroke={L.linie2} strokeWidth={1.3} />
		<Txt x={x} y={y - 14} c={L.linie2} m={18} et>
			{et}
		</Txt>
	</g>
);

// ——— Scena A: „Trage mașina pe drum” (mânerul: mașina, pe rigla de viteză) ———
const FIX_V: Fixare[] = [
	{v: D.aer.v50_kmh, et: '50 km/h'},
	{v: D.pilot.v_egal_kmh, et: 'aer = rulare'},
	{v: D.aer.v100_kmh, et: '100 km/h'},
	{v: vmaxKmh, et: 'viteza maximă'},
];
const S_A = 380 / D.aer.Fra_vmax; // px/N: aerul la v_max = 380 px
const ScenaAer: React.FC<{vKmh: number; setV: (v: number) => void}> = ({vKmh, setV}) => {
	const v = vKmh / 3.6;
	const s = useDrum(v);
	const X0 = 600;
	const bx = X0 + MASINA.presiune[0] * PPM;
	const by = SOL - MASINA.presiune[1] * PPM;
	const xR = X0 + xRezultanta(FFATA) * PPM;
	const Fra = k * v * v;
	const fix = FIX_V.find((x) => Math.abs(x.v - vKmh) < 1e-6);
	const trage = useTrage(vKmh, setV, 0, vmaxKmh);
	return (
		<figure className="scena">
			<svg viewBox={`0 0 ${VB_W} ${VB_H}`} role="img" aria-label={`Mașina la ${ro(vKmh, 1)} km/h: aerul ${ro(Fra, 1)} N, rularea ${ro(Ff, 1)} N`} {...trage} style={{touchAction: 'pan-y', cursor: 'ew-resize'}}>
				<Sol s={s} id="solA" />
				<Grafic x={80} y={250} l={330} h={200} f={(u) => k * (u * vmax) ** 2 * (190 / D.aer.Fra_vmax)} pana={v / vmax} orizontala={{y: Ff * (190 / D.aer.Fra_vmax), o: 1}} tic={{u: D.pilot.v_egal_kmh / vmaxKmh, o: 1}} />
				<Txt x={428} y={256} c={L.linie2} m={20}>v</Txt>
				<Txt x={80} y={36} c={L.linie2} m={20} a="middle">F</Txt>
				<Scara x={80} y={318} px={1000 * S_A} et="1 kN" />
				<LiniiAer x0={X0} y0={SOL} ppm={PPM} derulare={s} v={v} q={(v * v) / (vmax * vmax)} />
				<PunctRezultanta x={xR} y={SOL} xSpate={X0 + MASINA.xSpate * PPM} xFata={X0 + MASINA.xFata * PPM} />
				<Masina x0={X0} y0={SOL} ppm={PPM} unghi={s / R} v={v / 8} r={R} sarcinaFata={FFATA} />
				<Sageata x1={bx + Fra * S_A} y1={by} x2={bx} y2={by} o={Fra * S_A > 2 ? 1 : 0} />
				<Sageata x1={xR} y1={SOL - 4} x2={xR - Ff * S_A} y2={SOL - 4} culoare={L.linie2} />
				<Txt x={bx + Fra * S_A + 16} y={by - 10} c={L.linie2} m={18} vers et>aer</Txt>
				<Txt x={bx + Fra * S_A + 16} y={by + 22} et>{ro(Fra, 1)} <tspan fill={L.linie2}>N</tspan></Txt>
				<Txt x={xR - Ff * S_A / 2} y={SOL + 140} c={L.linie2} m={18} a="middle" vers et>rulare {ro(Ff, 1)} N</Txt>
				{fix ? <Txt x={bx + Fra * S_A + 16} y={by + 52} c={L.linie2} m={18} vers et>{fix.et}</Txt> : null}
			</svg>
			<div className="sub">
				<div className="numar">
					{ro(vKmh, 1)} <span>km/h</span>
					<small>= {ro(v, 2)} m/s</small>
				</div>
				<div className="formula2">
					<Tex tex={`F_{ra} = ${texNr(k, 4)}\\cdot v^2 = ${texNr(k, 4)}\\cdot ${texNr(v, 2)}^2 = ${texNr(Fra, 1)}\\,\\mathrm{N}`} marime={24} />
					<Tex tex={`F_f = ${texNr(Ff, 1)}\\,\\mathrm{N}`} marime={20} />
				</div>
			</div>
			<Glisor min={0} max={vmaxKmh} val={vKmh} set={setV} pas={1} fixari={FIX_V} nume="Viteza mașinii" text={(x) => `${ro(x, 1)} km/h`} />
		</figure>
	);
};

// ——— Scena B: „Cât costă viteza” ———
const FIX_B: Fixare[] = [
	{v: D.aer.v100_kmh, et: '100 km/h'},
	{v: D.aer.v200_kmh, et: '200 km/h'},
	{v: vmaxKmh, et: 'viteza maximă'},
];
const putere = (v: number) => ((Ff + k * v * v) * v) / eta;
const S_B = 330 / D.tractiune.Ft_vmax; // px/N
const ScenaPn: React.FC<{vKmh: number; setV: (v: number) => void}> = ({vKmh, setV}) => {
	const v = vKmh / 3.6;
	const s = useDrum(v);
	const X0 = 560;
	const xR = X0 + xRezultanta(FFATA) * PPM;
	const Fra = k * v * v;
	const Ft = Fra + Ff;
	const P = putere(v);
	const XF = 70;
	const WF = (v / vmax) * 280; // lățimea dreptunghiului: drumul într-o secundă (la scară)
	const trage = useTrage(vKmh, setV, 0, vmaxKmh);
	const laPn = Math.abs(vKmh - vmaxKmh) < 1e-6;
	return (
		<figure className="scena">
			<svg viewBox={`0 0 ${VB_W} ${VB_H}`} role="img" aria-label={`La ${ro(vKmh, 1)} km/h: puterea ${ro(P / 1000, 1)} kW`} {...trage} style={{touchAction: 'pan-y', cursor: 'ew-resize'}}>
				<Sol s={s} id="solB" />
				{/* forța × drumul într-o secundă (pe negru, în stânga) */}
				<line x1={XF} x2={XF + 420} y1={300} y2={300} stroke={L.linie3} strokeWidth={1} />
				<DreptunghiFx x={XF} y={300} w={WF} h={Ft * S_B * 0.6} />
				<line x1={XF} x2={XF} y1={300} y2={300 - Ft * S_B * 0.6} stroke={L.linie} strokeWidth={2} />
				<Txt x={XF} y={326} c={L.linie2} m={18} vers et>{WF > 120 ? 'forță × drum în 1 s' : ''}</Txt>
				<Scara x={720} y={60} px={1000 * S_B} et="1 kN" />
				<LiniiAer x0={X0} y0={SOL} ppm={PPM} derulare={s} v={v} q={(v * v) / (vmax * vmax)} />
				<PunctRezultanta x={xR} y={SOL} xSpate={X0 + MASINA.xSpate * PPM} xFata={X0 + MASINA.xFata * PPM} />
				<Masina x0={X0} y0={SOL} ppm={PPM} unghi={s / R} v={v / 8} r={R} sarcinaFata={FFATA} />
				{/* TRACȚIUNE = AER + RULARE, cap la coadă */}
				<Sageata x1={xR} y1={SOL - 4} x2={xR + Ft * S_B} y2={SOL - 4} />
				<line x1={xR} x2={xR + Ff * S_B} y1={SOL - 12} y2={SOL - 12} stroke={L.linie2} strokeWidth={3} />
				<line x1={xR + Ff * S_B} x2={xR + Ft * S_B} y1={SOL - 12} y2={SOL - 12} stroke={L.linie} strokeWidth={3} opacity={0.6} />
				<Txt x={xR + Ft * S_B / 2} y={SOL + 140} c={L.linie2} m={18} a="middle" vers et>tracțiune {ro(Ft, 1)} N</Txt>
				<Grafic x={1200} y={300} l={330} h={200} f={(u) => (putere(u * vmax) / D.tractiune.P_n) * 190} pana={v / vmax} orizontala={{y: 190, o: 0.8}} />
				<Txt x={1192} y={86} c={L.linie2} m={20} a="middle">P</Txt>
				<Txt x={1550} y={306} c={L.linie2} m={20}>v</Txt>
				{laPn ? <Txt x={1210} y={100} c={L.linie2} m={18} vers et>putere continuă</Txt> : null}
			</svg>
			<div className="sub">
				<div className="numar">
					{ro(P / 1000, 1)} <span>kW</span>
					<small>aer {ro((Fra / Ft) * 100, 1)} % din forță</small>
				</div>
				<Tex tex={`P = \\dfrac{F_t\\cdot v}{\\eta_{tr}} = \\dfrac{${texNr(Ft, 1)}\\cdot ${texNr(v, 2)}}{${texNr(eta, 2)}} = ${texNr(P / 1000, 1)}\\,\\mathrm{kW}`} marime={22} />
			</div>
			<Glisor min={0} max={vmaxKmh} val={vKmh} set={setV} pas={1} fixari={FIX_B} nume="Viteza mașinii" text={(x) => `${ro(x, 1)} km/h, ${ro(putere(x / 3.6) / 1000, 1)} kW`} />
		</figure>
	);
};

// ——— Scena C: „Cât de tare accelerezi” (mânerul: vârful săgeții de tracțiune) ———
const FIX_C: Fixare[] = [
	{v: A.a, et: 'limita'},
	{v: A.a_doc, et: 'a din catalog'},
];
const S_C = 400 / A.Ft_doc; // px/N
const ScenaAderenta: React.FC = () => {
	const [a, setA] = useState(A.a * 0.6);
	const [putereVizibila, setPV] = useState(false);
	const fixat = FIX_C.some((x) => Math.abs(x.v - a) < 1e-9);
	const aE = aScena(a, FIX_C.map((x) => x.v)); // grila de 0,01 m/s² sau o fixare exactă
	const st = stareAderenta(aE);
	const rd = randFt(aE, fixat ? 4 : 2); // rândul afișat: operanzi rotunjiți cum se scriu, rezultat refăcut din ei
	const X0 = 420;
	const xR = X0 + xRezultanta(FFATA) * PPM;
	const G = D.pilot.G;
	const lung = Math.min(st.FtCeruta, st.Fa) * S_C;
	const exces = Math.max(0, st.FtCeruta - st.Fa) * S_C;
	// roțile: la patinare se învârt mai repede decât drumul (mașina stă pe loc în desen; doar roata se mișcă)
	const rot = useDrum(st.patineaza ? 6 + (exces / S_C / A.Fa) * 60 : 0);
	const trage = useTrage(a, setA, 0, A.a_doc, 1);
	const fix = FIX_C.find((x) => Math.abs(x.v - a) < 1e-9);
	const hN = G * S_C;
	return (
		<figure className="scena">
			<svg viewBox={`0 0 ${VB_W} ${VB_H}`} role="img" aria-label={`Accelerația cerută ${ro(aE, 2)} m/s²${st.patineaza ? ', roata patinează' : ''}; timpul 0–100 km/h ${isFinite(st.t100) ? ro(st.t100, 2) + ' s' : 'nedefinit'}`} {...trage} style={{touchAction: 'pan-y', cursor: 'ew-resize'}}>
				<Sol s={0} id="solC" />
				<Scara x={60} y={60} px={10000 * S_C} et="10 kN" />
				<ConFrecare id="conWeb" x={xR} y={SOL} unghi={D.pilot.unghi_mu_a} lungime={hN * 1.12} />
				<Masina x0={X0} y0={SOL} ppm={PPM} r={R} sarcinaFata={FFATA} umplere={0.2} unghiRoti={{spate: rot / R, fata: rot / R, vSpate: st.patineaza ? 30 : 0, vFata: st.patineaza ? 30 : 0}} />
				<PunctRezultanta x={xR} y={SOL} xSpate={X0 + MASINA.xSpate * PPM} xFata={X0 + MASINA.xFata * PPM} />
				{/* urma de cauciuc, cu cât tragi mai mult peste perete */}
				{st.patineaza ? <line x1={X0 + MASINA.xSpate * PPM} x2={X0 + MASINA.xSpate * PPM - Math.min(exces * 1.5, 380)} y1={SOL + 4} y2={SOL + 4} stroke="#000" strokeWidth={6} opacity={0.6} /> : null}
				<Sageata x1={xR} y1={SOL} x2={xR} y2={SOL - hN} culoare={L.linie2} />
				<Sageata x1={xR} y1={SOL - 4} x2={xR + lung} y2={SOL - 4} />
				{exces > 0 ? <line x1={xR + lung} x2={xR + lung + exces} y1={SOL - 4} y2={SOL - 4} stroke={L.linie3} strokeWidth={2} strokeDasharray="4 5" /> : null}
				{/* rezultanta cerută (F_t, N), punctată */}
				<line x1={xR} y1={SOL} x2={xR + st.FtCeruta * S_C} y2={SOL - hN} stroke={L.linie2} strokeWidth={1.4} strokeDasharray="4 5" />
				{/* peretele F_a */}
				<line x1={xR + A.Fa * S_C} x2={xR + A.Fa * S_C} y1={SOL + 4} y2={SOL - 50} stroke={L.linie} strokeWidth={3} />
				<Txt x={xR + A.Fa * S_C} y={SOL - 62} c={L.linie2} m={18} a="middle" et>
					µ<tspan baselineShift="sub" fontSize="70%">a</tspan>·M·g
				</Txt>
				<Txt x={xR + A.Fa * S_C} y={SOL + 140} c={L.linie2} m={18} a="middle" vers et>{st.patineaza ? 'patinează' : fix ? fix.et : 'aderență'}</Txt>
				{fix && fix.v === A.a_doc ? <Txt x={xR + st.FtCeruta * S_C + 12} y={SOL - hN} c={L.linie2} m={20} et>µ necesar {ro(st.muNecesar, 3)}</Txt> : null}
				{/* mânerul: vârful săgeții */}
				<circle cx={xR + lung} cy={SOL - 4} r={16} fill="none" stroke={L.linie3} strokeWidth={1} />
				{/* stâlpii de timp: catalogul (punctat, inaccesibil) și limita */}
				<Stalp x={1380} y={180} fantoma />
				<Txt x={1380} y={110} c={L.linie2} m={18} a="middle" et>catalog {ro(A.ta_doc, 2)} s</Txt>
				<Stalp x={1500} y={180} />
				<Txt x={1500} y={110} m={18} a="middle" et>limita {ro(A.ta, 2)} s</Txt>
			</svg>
			<div className="sub">
				<div className="numar">
					<Tex tex="t_{0\text{–}100}" marime={26} /> {isFinite(st.t100) ? ro(st.t100, 2) : '—'} <span>s</span>
					<small>a cerută {ro(aE, 2)} m/s²{st.patineaza ? ` · a realizabil ${ro(st.aRealizabil, 2)} m/s²` : ''}</small>
				</div>
				<div className="formula2">
					<Tex tex={`F_t = M\\cdot a + F_{ra}(100) + F_f = ${texNr(rd.M, 1)}\\cdot ${texNr(rd.a, rd.zecA)} + ${texNr(rd.Fra, 1)} + ${texNr(rd.Ff, 1)} = ${texNr(rd.rez, 1)}\\,\\mathrm{N}`} marime={20} />
					<Tex tex={`${st.patineaza ? '>' : '\\le'} F_a = \\mu_a\\cdot M\\cdot g = ${texNr(rd.Fa, 1)}\\,\\mathrm{N}`} marime={20} />
				</div>
			</div>
			<Glisor min={0} max={A.a_doc} val={a} set={setA} pas={0.1} fixari={FIX_C} nume="Accelerația cerută (vârful săgeții de tracțiune)" text={(x) => `a cerută ${ro(x, 2)} m/s²`} />
			{st.patineaza ? (
				<div className="strat2">
					<button type="button" className="buton-text" aria-expanded={putereVizibila} onClick={() => setPV((x) => !x)}>
						și puterea?
					</button>
					{putereVizibila ? (
						<ol className="pasi">
							<li><Tex tex={`M_r = r\\cdot F_a = ${texNr(R, 2)}\\cdot ${texNr(A.Fa, 1)} = ${texNr(D.pilot.Mr, 1)}\\,\\mathrm{N{\\cdot}m}`} marime={20} /></li>
							<li><Tex tex={`\\Omega_r = V_a / r = ${texNr(Va, 2)} / ${texNr(R, 2)} = ${texNr(D.pilot.Omega_r_Va, 2)}\\,\\mathrm{rad/s}`} marime={20} /></li>
							<li><Tex tex={`P_{max} = \\dfrac{M_r\\cdot \\Omega_r}{\\eta_{tr}} = \\dfrac{${texNr(D.pilot.Pr / 1000, 1)}}{${texNr(eta, 2)}} = ${texNr(A.P_max / 1000, 1)}\\,\\mathrm{kW}`} marime={20} /></li>
							<li><Tex tex={`P_{ax}(a_{doc}) = ${texNr(A.P_fara_aderenta / 1000, 1)}\\,\\mathrm{kW}\\ \\text{față de}\\ P_{decl} = ${texNr(D.vehicul.P_doc / 1000, 1)}\\,\\mathrm{kW}\\ (${texNr(D.pilot.dif_P_doc * 100, 1)}\\,\\%)`} marime={20} /></li>
						</ol>
					) : null}
				</div>
			) : null}
		</figure>
	);
};

// ——— filmul: player fără comenzile de serie; un buton text și o linie subțire de timp ———
const ceas = (f: number) => {
	const s = Math.floor(f / 30);
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const Film: React.FC<{c: React.FC; n: number; titlu: string; cadru: number}> = ({c, n, titlu, cadru}) => {
	const ref = useRef<PlayerRef>(null);
	const pista = useRef<HTMLDivElement>(null);
	const [f, setF] = useState(cadru);
	const [merge, setMerge] = useState(false);
	useEffect(() => {
		const p = ref.current;
		if (!p) return;
		const u = (e: {detail: {frame: number}}) => setF(e.detail.frame);
		const pl = () => setMerge(true);
		const pa = () => setMerge(false);
		p.addEventListener('frameupdate', u);
		p.addEventListener('seeked', u);
		p.addEventListener('play', pl);
		p.addEventListener('pause', pa);
		p.addEventListener('ended', pa);
		return () => {
			p.removeEventListener('frameupdate', u);
			p.removeEventListener('seeked', u);
			p.removeEventListener('play', pl);
			p.removeEventListener('pause', pa);
			p.removeEventListener('ended', pa);
		};
	}, []);
	const sari = (x: number) => {
		const r = pista.current!.getBoundingClientRect();
		const g = Math.round(Math.min(1, Math.max(0, (x - r.left) / r.width)) * (n - 1));
		ref.current?.seekTo(g);
		setF(g);
	};
	const tasta = (e: React.KeyboardEvent) => {
		const d = e.key === 'ArrowRight' ? 150 : e.key === 'ArrowLeft' ? -150 : e.key === 'Home' ? -n : e.key === 'End' ? n : 0;
		if (!d) return;
		e.preventDefault();
		const g = Math.min(n - 1, Math.max(0, f + d));
		ref.current?.seekTo(g);
		setF(g);
	};
	return (
		<div className="film">
			<Player ref={ref} component={c} durationInFrames={n} compositionWidth={1920} compositionHeight={1080} fps={30} initialFrame={cadru} controls={false} clickToPlay doubleClickToFullscreen acknowledgeRemotionLicense style={{width: '100%', aspectRatio: '16 / 9'}} />
			<div className="comenzi">
				<button type="button" className="buton-text" onClick={() => ref.current?.toggle()} aria-label={`${merge ? 'Oprește' : 'Pornește'} ${titlu.toLowerCase()}`}>
					{merge ? 'pauză' : 'pornește'}
				</button>
				<div
					ref={pista}
					className="pista timp"
					role="slider"
					tabIndex={0}
					aria-label={`Timpul în ${titlu.toLowerCase()}`}
					aria-valuemin={0}
					aria-valuemax={Math.round(n / 30)}
					aria-valuenow={Math.round(f / 30)}
					aria-valuetext={`${ceas(f)} din ${ceas(n)}`}
					onKeyDown={tasta}
					onPointerDown={(e) => {
						(e.target as HTMLElement).setPointerCapture(e.pointerId);
						sari(e.clientX);
					}}
					onPointerMove={(e) => {
						if (e.buttons) sari(e.clientX);
					}}
				>
					<div className="linie" />
					<div className="umplut" style={{width: `${(f / (n - 1)) * 100}%`}} />
				</div>
				<span className="ora">
					{ceas(f)} / {ceas(n)}
				</span>
			</div>
		</div>
	);
};

// ——— predarea jetoanelor între acte: ce iese dintr-un act intră în următorul ———
type Jet = {tex: string; val: string; u: string};
const useVazut = () => {
	const ref = useRef<HTMLDivElement>(null);
	const [v, setV] = useState(false);
	useEffect(() => {
		const el = ref.current;
		if (!el || typeof IntersectionObserver === 'undefined') return setV(true);
		const o = new IntersectionObserver((x) => x.some((y) => y.isIntersecting) && setV(true), {threshold: 0.4});
		o.observe(el);
		return () => o.disconnect();
	}, []);
	return {ref, v};
};
const Predare: React.FC<{tip: 'intra' | 'iese'; j: Jet[]}> = ({tip, j}) => {
	const {ref, v} = useVazut();
	return (
		<div ref={ref} className={`predare ${tip} ${v ? 'vazut' : ''}`}>
			<p className="vers">{tip === 'iese' ? 'iese din act' : 'intră în act'}</p>
			<ul>
				{j.map((x, i) => (
					<li key={x.tex} className="jeton" style={{transitionDelay: `${i * 120}ms`}}>
						<Tex tex={x.tex} marime={20} />
						<span className="val">{x.val}</span>
						{x.u ? <span className="u">{x.u}</span> : null}
					</li>
				))}
			</ul>
		</div>
	);
};
const J = {
	Ff: {tex: 'F_f', val: ro(Ff, 1), u: 'N'},
	Fra: {tex: 'F_{ra}(v)', val: `${ro(k, 3)} · v²`, u: 'N, v în m/s'},
	vmax: {tex: 'v_{max}', val: ro(vmax, 2), u: 'm/s'},
	Pn: {tex: 'P_n', val: ro(D.tractiune.P_n / 1000, 1), u: 'kW'},
	t100: {tex: 't_{0\\text{–}100}', val: ro(A.ta_doc, 2), u: 's (catalog)'},
	Pdecl: {tex: 'P_{decl}', val: ro(D.vehicul.P_doc / 1000, 1), u: 'kW'},
	mu: {tex: '\\mu_a', val: ro(D.constante.mu_a, 1), u: ''},
	r: {tex: 'r', val: ro(R, 2), u: 'm'},
	Fra100: {tex: 'F_{ra}(100)', val: ro(D.tractiune.Fra_100, 1), u: 'N'},
	Fa: {tex: 'F_a', val: ro(A.Fa, 1), u: 'N'},
	Pmax: {tex: 'P_{max}', val: ro(A.P_max / 1000, 1), u: 'kW'},
};

// ——— sursa datelor: pașii din lant/lant.json, în cuvinte simple ———
type Pas = {id: string; titlu: string; formula: string; cod?: string; iesiri: {sym: string; text: string; unitate: string; sursa?: string}[]};
const PASI = (lant as unknown as {pasi: Pas[]}).pasi;
const Sursa: React.FC<{ids: string[]}> = ({ids}) => (
	<details className="sursa">
		<summary>de unde vin numerele</summary>
		{ids.map((id) => {
			const p = PASI.find((x) => x.id === id);
			if (!p) return null;
			return (
				<div key={id} className="pas">
					<p className="titlu">{p.titlu}</p>
					<p className="formula">{p.formula}</p>
					<ul>
						{p.iesiri.map((o) => (
							<li key={o.sym}>
								<span className="sym">{o.sym}</span> = {o.text} {o.unitate}
								{o.sursa ? <span className="din">din {o.sursa}</span> : null}
							</li>
						))}
					</ul>
					{p.cod ? <p className="cod">calculul în cod: {p.cod}</p> : null}
				</div>
			);
		})}
	</details>
);

const App: React.FC = () => {
	// aceeași viteză în scenele I și II (pagina păstrează valoarea: e același drum)
	const [v, setV] = useState(D.aer.v100_kmh);
	return (
		<>
			<section id="act-1" aria-labelledby="t1">
				<p className="vers">Actul I</p>
				<h2 id="t1">Drumul și aerul</h2>
				<p className="intrebare">Ce frânează mașina când merge?</p>
				<Film c={PilotAer} n={AER_DURATA} titlu="Filmul actului I" cadru={1560} />
				<p className="indemn">Trage mașina sau linia de dedesubt: viteza.</p>
				<ScenaAer vKmh={v} setV={setV} />
				<Predare tip="iese" j={[J.Ff, J.Fra]} />
				<Sursa ids={['P01', 'P02', 'F01']} />
			</section>
			<section id="act-2" aria-labelledby="t2">
				<p className="vers">Actul II</p>
				<h2 id="t2">Viteza maximă</h2>
				<p className="intrebare">Câtă putere ca să mergi la nesfârșit cu viteza maximă?</p>
				<Predare tip="intra" j={[J.Ff, J.Fra, J.vmax]} />
				<Film c={PilotPn} n={PN_DURATA} titlu="Filmul actului II" cadru={760} />
				<p className="indemn">Aceeași viteză ca mai sus. Aria crește mai repede decât oricare latură.</p>
				<ScenaPn vKmh={v} setV={setV} />
				<Predare tip="iese" j={[J.Pn]} />
				<Sursa ids={['F05']} />
			</section>
			<section id="act-3" aria-labelledby="t3">
				<p className="vers">Actul III</p>
				<h2 id="t3">Aderența</h2>
				<p className="intrebare">Cât de tare poate accelera mașina?</p>
				<Predare tip="intra" j={[J.t100, J.Pdecl, J.mu, J.r, J.Ff, J.Fra100]} />
				<Film c={PilotAderenta} n={ADERENTA_DURATA} titlu="Filmul actului III" cadru={1160} />
				<p className="indemn">Trage vârful săgeții de tracțiune înainte sau folosește linia: accelerația cerută.</p>
				<ScenaAderenta />
				<Predare tip="iese" j={[J.Fa, J.Pmax]} />
				<Sursa ids={['F02', 'F03', 'F04']} />
			</section>
		</>
	);
};

createRoot(document.getElementById('lant')!).render(<App />);
