import katex from 'katex';
import React, {useMemo} from 'react';
import {ro} from '../../kit/fmt';
import {L, T} from './tema';

/**
 * Un termen al formulei. `o` = opacitatea (0 = încă nescris, dar își păstrează locul, ca formula să nu se
 * miște când apare un termen nou). `tip`: 'rel' (=, ≤) și 'bin' (·, +) își păstrează spațierea matematică.
 */
export type Termen = {tex: string; o?: number; tip?: 'ord' | 'bin' | 'rel'; sub?: boolean};

const OPT = {trust: true, strict: 'ignore' as const, throwOnError: false, output: 'html' as const};

export const texFormula = (t: Termen[]) =>
	t
		.map(({tex, o = 1, tip = 'ord', sub}) => {
			const oo = Math.max(0, Math.min(1, o));
			const inner = sub ? `\\underline{${tex}}` : tex;
			const s = `\\htmlStyle{opacity:${oo.toFixed(3)};position:relative;top:${((1 - oo) * 0.06).toFixed(3)}em}{${inner}}`;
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
