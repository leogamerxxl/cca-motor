// Gramatica vizuală a filmului „Lanțul calculelor” (lant/STIL.md). Unitatea: H = înălțimea cadrului.
// Kitul acesta NU folosește nimic vizual din kitul vechi (src/kit): paletă, fonturi și personaj noi.

import type {CSSProperties} from 'react';

export const W = 1920;
export const H = 1080;
export const FPS = 30;

/** Paleta (STIL §2). Singura culoare „de personaj” este `personaj`; restul sunt griuri sau fizică. */
export const L = {
	fundal: '#050506',
	stea: '#ffffff',
	// solul: gri deschis sus, se stinge spre negru (muchia de jos nu se vede niciodată)
	solSus: '#9e9ea1',
	solMij: '#69696c',
	solJos: '#050506',
	umbra: 'rgba(0,0,0,0.25)',
	linie: '#f2f2f2',
	linie2: '#a6a6a6',
	linie3: '#5c5c5c',
	umplere: '#141416',
	arie: 'rgba(255,255,255,0.08)',
	personaj: '#35c8ff',
	polN: '#c8483e',
	polS: '#3f6fd1',
	caldura: '#7a2a22',
	cerneala: '#1b1b1d', // „cerneală” pe solul gri: cote, etichete, formule care stau pe sol
	cerneala2: '#26262a',
	cupru: '#b87a4b',
} as const;

/** Grosimi (STIL §3), în px la H = 1080. */
export const G = {
	contur: 0.0028 * H,
	sageata: 0.0022 * H,
	varf: 0.012 * H,
	cota: 0.0012 * H,
	tic: 0.01 * H,
	curba: 0.002 * H,
	aer: 0.001 * H,
	jeton: 0.0012 * H,
	fir: 0.001 * H,
} as const;

/** Mărimi de text (STIL §4), px. */
export const T = {
	eticheta: 0.017 * H,
	numar: 0.022 * H,
	formula: 0.03 * H,
	jeton: 0.024 * H, // ≥ 22 px pe ecran la 1080p (JetonLume nu scade sub 0,85 din mărime)
	jetonNota: 0.014 * H,
	titlu: 0.019 * H,
	grafic: 0.013 * H,
} as const;

export const SERIF = '"EB Garamond", "Garamond", "Times New Roman", serif';

/** Versalete simulate (subsetul fontsource nu păstrează „smcp”): majuscule mici, spațiere 0,16em. */
export const versalete = (marime: number = T.eticheta, culoare: string = L.linie2): CSSProperties => ({
	fontFamily: SERIF,
	fontWeight: 500,
	fontSize: marime,
	letterSpacing: '0.16em',
	textTransform: 'uppercase',
	color: culoare,
	whiteSpace: 'nowrap',
	lineHeight: 1,
});

/** Linia solului în lume (y, px) și înălțimea pe ecran a muchiei din față a „mesei”. */
export const SOL_Y = 0.7 * H;
export const SOL_ADANC = 0.34 * H;
/** Banda neagră de sub fir (strat de ecran): camera nu o poate acoperi. */
export const BANDA_FIR = 0.075 * H;
