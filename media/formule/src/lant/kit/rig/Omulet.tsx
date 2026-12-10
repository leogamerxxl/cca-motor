import React from 'react';
import {L} from '../tema';
import {articulatiiLume, Asezare, P2, Poza, PROP} from './schelet';

/**
 * Omulețul: cerc gol ca cap, linii plate groase cu capete rotunde, o singură culoare (#35c8ff), fără umbră
 * în afară de umbra de contact. `maini`/`talpi`: ținte în lume (IK) care înlocuiesc poza (ex. pe mașină).
 */
export const Omulet: React.FC<{
	poza: Poza;
	asezare: Asezare;
	maini?: {A?: P2; B?: P2};
	talpi?: {A?: P2; B?: P2};
	o?: number;
	culoare?: string;
	umbra?: number;
	fantoma?: boolean;
}> = ({poza, asezare, maini, talpi, o = 1, culoare = L.personaj, umbra = 1, fantoma = false}) => {
	if (o <= 0.001) return null;
	const j = articulatiiLume(poza, asezare, maini, talpi);
	const w = PROP.linie * asezare.h;
	const pl = (...p: P2[]) => p.map((q) => `${q[0].toFixed(2)},${q[1].toFixed(2)}`).join(' ');
	const st = {fill: 'none', stroke: fantoma ? L.linie3 : culoare, strokeWidth: w, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
	// umbra de contact: elipsă plată sub tălpile aflate pe sol (se stinge când talpa se ridică)
	const sol = asezare.gy;
	const umbre = [j.talpaA, j.talpaB].map((t, i) => {
		const sus = Math.max(0, sol - t[1]) / asezare.h;
		const a = Math.max(0, 1 - sus * 6) * 0.25 * umbra;
		return a > 0.01 ? <ellipse key={i} cx={t[0]} cy={sol + 1} rx={asezare.h * 0.07} ry={asezare.h * 0.012} fill="#000" opacity={a} /> : null;
	});
	return (
		<g opacity={o}>
			{fantoma ? null : umbre}
			<polyline points={pl(j.umar, j.cotB, j.manaB)} {...st} />
			<polyline points={pl(j.bazin, j.genB, j.talpaB)} {...st} />
			<polyline points={pl(j.bazin, j.mijloc, j.umar, j.gat)} {...st} />
			<circle cx={j.capC[0]} cy={j.capC[1]} r={j.capR - w * 0.05} {...st} />
			<polyline points={pl(j.bazin, j.genA, j.talpaA)} {...st} />
			<polyline points={pl(j.umar, j.cotA, j.manaA)} {...st} />
		</g>
	);
};
