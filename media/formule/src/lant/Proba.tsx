import React from 'react';
import {useCurrentFrame} from 'remotion';
import {Fir} from './kit/Fir';
import {Formula} from './kit/Formula';
import {Jeton} from './kit/Jeton';
import {Masina} from './kit/Masina';
import {Cota, Eticheta, Numar, Sageata} from './kit/Masura';
import {Omulet} from './kit/rig/Omulet';
import {POZE} from './kit/rig/poze';
import {mers} from './kit/rig/miscare';
import {InLume, Scena} from './kit/Scena';
import {SOL_Y} from './kit/tema';
import {incarcaFonturiLant} from './kit/fonturi';

incarcaFonturiLant();

// Planșă de verificare a kitului (nu face parte din film).
export const Proba: React.FC = () => {
	const f = useCurrentFrame();
	const ppm = 95;
	const h = 1.7 * ppm;
	const nume = Object.keys(POZE) as (keyof typeof POZE)[];
	return (
		<Scena
			cam={{x: 960, y: 540, z: 1}}
			lume={
				<>
					<Masina x0={1250} y0={SOL_Y} ppm={ppm} unghiRoti={f / 10} />
					{nume.slice(0, 9).map((n, i) => (
						<Omulet key={n} poza={POZE[n]} asezare={{gx: 90 + i * 125, gy: SOL_Y - 330, h: h * 0.7, dir: 1}} />
					))}
					{nume.slice(9).map((n, i) => (
						<Omulet key={n} poza={POZE[n]} asezare={{gx: 90 + i * 125, gy: SOL_Y, h: h * 0.7, dir: 1}} />
					))}
					<Omulet poza={mers(f / 30)} asezare={{gx: 1180, gy: SOL_Y, h, dir: 1}} />
					<Sageata x1={1250 + 1.12 * ppm} y1={SOL_Y - 8} x2={1250 + 1.12 * ppm - 130} y2={SOL_Y - 8} />
					<Cota x1={1250 + 1.12 * ppm} y1={SOL_Y + 20} x2={1250 + 1.12 * ppm - 130} y2={SOL_Y + 20} />
				</>
			}
			html={
				<>
					<InLume x={1180} y={SOL_Y - 40} ax={1}>
						<Eticheta>rulare</Eticheta>
					</InLume>
					<InLume x={1180} y={SOL_Y + 50} ax={1}>
						<Numar v="300,4" u="N" />
					</InLume>
					<InLume x={1500} y={300}>
						<Formula termeni={[{tex: 'F_f'}, {tex: '=', tip: 'rel'}, {tex: '\\mu_f'}, {tex: '\\cdot', tip: 'bin', o: 0.5}, {tex: 'M', o: 0.5}]} />
					</InLume>
					<InLume x={1500} y={380}>
						<Jeton simbol="F_f" valoare="300,4" unitate="N" id="F01" />
					</InLume>
					<InLume x={1500} y={460}>
						<Jeton simbol="F_{ra}(v)" valoare="0,399·v²" id="F01" varianta="functie" curba={(u) => u * u} />
					</InLume>
					<InLume x={1750} y={460}>
						<Jeton simbol="\mu" valoare="1,292" id="F02" varianta="nu" />
					</InLume>
					<InLume x={1750} y={380}>
						<Jeton simbol="1/i_{rd}" valoare="6,27" id="F06" varianta="provizoriu" />
					</InLume>
					<InLume x={300} y={100} ax={0}>
						<span style={{fontFamily: 'EB Garamond', color: '#f2f2f2', fontSize: 28, fontStyle: 'italic'}}>Ce ține mașina pe loc? ă â î ș ț Ă Î Ș Ț 0123456789</span>
					</InLume>
				</>
			}
			ecran={<Fir stari={{P01: "trecut", P02: "trecut"}} curent="F01" jetoane={["P01"]} />}
		/>
	);
};
