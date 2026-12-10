import katex from 'katex';
import React, {useMemo} from 'react';
import {ro} from '../../kit/fmt';
import {L, T} from './tema';
import {E, prog} from './timp';

/**
 * Un termen al formulei. `o` = opacitatea (0 = încă nescris, dar își păstrează locul, ca formula să nu se
 * miște când apare un termen nou). `tip`: 'rel' (=, ≤) și 'bin' (·, +) își păstrează spațierea matematică.
 */
export type Termen = {tex: string; o?: number; tip?: 'ord' | 'bin' | 'rel'; sub?: boolean; slot?: number};

const OPT = {trust: true, strict: 'ignore' as const, throwOnError: true, output: 'html' as const};

export const texFormula = (t: Termen[]) =>
	t
		.map(({tex, o = 1, tip = 'ord', sub, slot = 0}) => {
			const oo = Math.max(0, Math.min(1, o));
			const inner = sub ? `\\underline{${tex}}` : tex;
			let s = `\\htmlStyle{opacity:${oo.toFixed(3)};position:relative;top:${((1 - oo) * 0.06).toFixed(3)}em}{${inner}}`;
			// locul care așteaptă o valoare: o subliniere subțire de lățimea valorii (nu o culoare)
			if (slot > 0.001) s = `\\mathrlap{\\htmlStyle{opacity:${(slot * 0.6).toFixed(3)}}{\\underline{\\phantom{${tex}}}}}${s}`;
			return tip === 'rel' ? `\\mathrel{${s}}` : tip === 'bin' ? `\\mathbin{${s}}` : `{${s}}`;
		})
		.join(' ');

/** Formulă KaTeX albă, mică, construită termen cu termen. HTML: se pune într-un InLume. */
export const Formula: React.FC<{termeni: Termen[]; marime?: number; culoare?: string}> = ({termeni, marime = T.formula, culoare = L.linie}) => {
	const tex = texFormula(termeni);
	const html = useMemo(() => katex.renderToString(tex, OPT), [tex]);
	return <span style={{fontSize: marime / 1.21, color: culoare, lineHeight: 1, display: 'inline-block'}} dangerouslySetInnerHTML={{__html: html}} />;
};

/** Un fragment KaTeX simplu (pentru jetoane). */
export const Tex: React.FC<{tex: string; marime?: number; culoare?: string}> = ({tex, marime = T.jeton, culoare = L.linie}) => {
	const html = useMemo(() => katex.renderToString(tex, OPT), [tex]);
	return <span style={{fontSize: marime / 1.21, color: culoare, lineHeight: 1, display: 'inline-block'}} dangerouslySetInnerHTML={{__html: html}} />;
};

/** Număr în TeX, formatat românește: virgulă zecimală ({,}), spațiu îngust la mii (\,). */
export const texNr = (x: number | null | undefined, zec = 0) => ro(x, zec).replace(/,/g, '{,}').replace(/\u202f/g, '\\,').replace(/−/g, '-');

/**
 * Un termen de scris: [tex, cadrul în care apare, tip, cadrul în care apare sublinierea locului (opțional)].
 * Termenul nou are 100 %, cei scriși înainte 70 % cât se construiește formula; la 40 de cadre după ultimul
 * termen, toți revin la 100 %.
 */
export type DeScris = [string, number, ('ord' | 'bin' | 'rel')?, number?];
export const scrie = (f: number, t: DeScris[], dim = true): Termen[] => {
	const cadre = [...new Set(t.map((x) => x[1]))].sort((a, b) => a - b);
	const ultim = cadre[cadre.length - 1];
	return t.map(([tex, fi, tip, fs]) => {
		const intra = prog(f, fi, fi + 10, E.iese);
		const urm = cadre.find((c) => c > fi);
		let o = intra;
		if (dim && urm != null) o *= 1 - 0.3 * prog(f, urm, urm + 10) + 0.3 * prog(f, ultim + 40, ultim + 50);
		const slot = fs != null ? prog(f, fs, fs + 8) * (1 - prog(f, fi, fi + 6)) : 0;
		return {tex, o, tip: tip ?? 'ord', slot};
	});
};
