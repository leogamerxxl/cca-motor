// Gramatica vizuală a filmului „Lanțul calculelor” (lant/STIL.md, revizia 3: fără personaj).
// Unitatea: H = înălțimea cadrului. Kitul NU folosește nimic vizual din kitul vechi (src/kit).

import type {CSSProperties} from 'react';

export const W = 1920;
export const H = 1080;
export const FPS = 30;

/**
 * Paleta (STIL §2). Pilotul e monocrom: ierarhia se face cu luminanța (linie > linie2 > linie3). Singura
 * culoare din actele I–III este `caldura` (pierderea reală din transmisie); polN/polS/cupru sunt pentru
 * actele despre motor. Fără culoare de accent.
 */
export const L = {
	fundal: '#050506',
	stea: '#ffffff',
	// solul: gri sus, se stinge spre negru în 0,20H (muchia de jos nu se vede niciodată)
	solSus: '#8c8c8f',
	solMij: '#3e3e41',
	solJos: '#050506',
	umbra: 'rgba(0,0,0,0.30)',
	linie: '#f2f2f2',
	linie2: '#a6a6a6',
	linie3: '#5c5c5c',
	umplere: '#141416',
	arie: 'rgba(255,255,255,0.08)',
	polN: '#c8483e',
	polS: '#3f6fd1',
	caldura: '#7a2a22',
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
	substitutie: 0.024 * H,
	jeton: 0.021 * H,
	jetonCompact: 0.017 * H, // ≥ 17 px pe ecran
	jetonNota: 0.011 * H,
	scara: 0.013 * H,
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

/** Linia solului în lume (orizontul la 0,66H) și adâncimea pe care solul se stinge în negru. */
export const SOL_Y = 0.66 * H;
export const SOL_ADANC = 0.2 * H;
/** Sub sol, de la această adâncime în jos fondul e negru: aici pot sta cote și numere (niciodată pe gri). */
export const SUB_SOL = SOL_Y + 0.165 * H;
/** Banda neagră de sub fir (strat de ecran): camera nu o poate acoperi. */
export const BANDA_FIR = 0.085 * H;
