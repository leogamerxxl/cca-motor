import React from 'react';
import {Tex} from './Formula';
import {Nr} from './Masura';
import {G, H, L, SERIF, T, versalete} from './tema';

/**
 * Variantele jetonului (STIL §5): plin; provizoriu (contur întrerupt); nu (colț crestat + „NU”); da („DA”);
 * functie (un mic desen al curbei în stânga simbolului).
 */
export type VariantaJeton = 'plin' | 'provizoriu' | 'nu' | 'da' | 'functie';

/** Definiția unui jeton: ce scrie pe el și pasul (ticul de pe fir) căruia îi aparține. */
export type DefJeton = {
	simbol: string; // KaTeX
	valoare?: string; // text românesc, deja formatat
	unitate?: string;
	varianta?: VariantaJeton;
	/** versalete în colțul din dreapta-sus (CONTINUĂ); „NU”/„DA” se pun singure după variantă */
	colt?: string;
	/** notă mică sub valoare (de ex. „v în m/s”) */
	nota?: string;
	curba?: (u: number) => number;
	pas: string;
	/** premisele (P01, P02) se văd în teanc pe dos: simbolul apare abia când cartea e cerută */
	premisa?: boolean;
};

export const JETON = {
	hDeplin: 0.05 * H,
	wDeplin: 0.14 * H,
	hCompact: 0.03 * H,
	wCompact: 0.085 * H,
	raza: 0.004 * H,
};

const NOTCH = 0.011 * H;

/**
 * Cartea: `mod` = deplin (simbol = valoare unitate), compact (doar simbolul), valoare (doar valoarea, fără contur:
 * cartea „deschisă” în rândul de substituție) sau dos (cartea întoarsă, în teancurile premiselor).
 * Se desenează centrată în punctul în care e pusă (translate −50 %).
 */
export const Jeton: React.FC<{d: DefJeton; mod?: 'deplin' | 'compact' | 'valoare' | 'dos'; contur?: number}> = ({d, mod = 'deplin', contur = 1}) => {
	const compact = mod === 'compact' || mod === 'dos';
	const crestat = d.varianta === 'nu';
	const colt = d.colt; // verdictul DA/NU se scrie ca relație în rândul de substituție; colțul crestat rămâne semnul lui NU
	const linie = d.varianta === 'provizoriu' ? 'dashed' : 'solid';
	if (mod === 'valoare') {
		return (
			<span style={{fontFamily: SERIF, fontSize: T.substitutie, color: L.linie, fontVariantNumeric: 'lining-nums tabular-nums', whiteSpace: 'nowrap', lineHeight: 1}}>
				<Nr s={d.valoare ?? ''} />
			</span>
		);
	}
	let mini: React.ReactNode = null;
	if (d.varianta === 'functie' && d.curba && !compact) {
		const pts: string[] = [];
		for (let i = 0; i <= 16; i++) pts.push(`${(i / 16) * 26},${26 - d.curba(i / 16) * 24}`);
		mini = (
			<svg width={0.03 * H} height={0.03 * H} viewBox="-2 -2 30 30" style={{marginRight: 0.01 * H, flex: 'none'}}>
				<polyline points="0,0 0,26 26,26" fill="none" stroke={L.linie3} strokeWidth={1} />
				<polyline points={pts.join(' ')} fill="none" stroke={L.linie} strokeWidth={1.5} strokeLinecap="round" />
			</svg>
		);
	}
	const bordura = `${G.jeton}px ${linie} rgba(242,242,242,${contur})`;
	return (
		<div
			style={{
				position: 'relative',
				display: 'inline-flex',
				alignItems: 'center',
				justifyContent: 'center',
				boxSizing: 'border-box',
				height: compact ? JETON.hCompact : JETON.hDeplin,
				width: compact ? JETON.wCompact : undefined,
				minWidth: compact ? undefined : JETON.wDeplin,
				padding: compact ? 0 : `0 ${colt ? 0.016 * H + (crestat ? NOTCH : 0) + colt.length * 0.011 * H : 0.016 * H}px 0 ${0.016 * H}px`,
				background: `rgba(20,20,22,${contur})`,
				border: bordura,
				borderRadius: JETON.raza,
				clipPath: crestat ? `polygon(0 0, calc(100% - ${NOTCH}px) 0, 100% ${NOTCH}px, 100% 100%, 0 100%)` : undefined,
				fontFamily: SERIF,
				color: L.linie,
				whiteSpace: 'nowrap',
			}}
		>
			{crestat ? (
				<svg width={NOTCH} height={NOTCH} style={{position: 'absolute', right: -1, top: -1, opacity: contur}}>
					<line x1={0} y1={0} x2={NOTCH} y2={NOTCH} stroke={L.linie} strokeWidth={G.jeton * 1.3} />
				</svg>
			) : null}
			{mod === 'dos' ? (
				<div
					style={{
						position: 'absolute',
						inset: 0.005 * H,
						border: `1px solid ${L.linie3}`,
						borderRadius: 0.002 * H,
						backgroundImage: `repeating-linear-gradient(45deg, ${L.linie3} 0 1px, transparent 1px 6px)`,
						opacity: 0.7,
					}}
				/>
			) : (
				<>
					{mini}
					<span style={{display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center'}}>
						<span style={{display: 'inline-flex', alignItems: 'baseline'}}>
							<Tex tex={d.simbol} marime={compact ? T.jetonCompact : T.jeton} culoare={L.linie} />
							{!compact && d.valoare != null ? (
								<span style={{fontSize: T.jeton, marginLeft: '0.3em', fontVariantNumeric: 'lining-nums tabular-nums', lineHeight: 1}}>
									<span style={{color: L.linie2}}>=</span> <Nr s={d.valoare} />
									{d.unitate ? <span style={{fontSize: '0.85em', marginLeft: '0.25em', color: L.linie2}}>{d.unitate}</span> : null}
								</span>
							) : null}
						</span>
						{!compact && d.nota ? <span style={{fontStyle: 'italic', fontSize: 0.012 * H, color: L.linie2, marginTop: 0.003 * H, lineHeight: 1}}>{d.nota}</span> : null}
					</span>
					{!compact && colt ? <span style={{...versalete(T.jetonNota, L.linie2), position: 'absolute', right: (crestat ? NOTCH : 0) + 0.007 * H, top: 0.007 * H}}>{colt}</span> : null}
				</>
			)}
		</div>
	);
};
