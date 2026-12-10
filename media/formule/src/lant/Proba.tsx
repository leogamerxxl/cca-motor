import React from 'react';
import {useCurrentFrame} from 'remotion';
import {incarcaFonturiLant} from './kit/fonturi';
import {Masina} from './kit/Masina';
import {Sageata} from './kit/Masura';
import {Scena} from './kit/Scena';
import {SOL_Y} from './kit/tema';

incarcaFonturiLant();

// Planșă de verificare a kitului (nu face parte din film): mașina plină și fantoma, o săgeată.
export const Proba: React.FC = () => {
	const f = useCurrentFrame();
	return (
		<Scena
			cam={{x: 960, y: 540, z: 1}}
			drum={{ppm: 84, origine: 0, deriva: f * 0.2, v: 6}}
			lume={
				<>
					<Masina x0={300} y0={SOL_Y} ppm={84} unghi={f / 10} v={2} />
					<Masina x0={900} y0={SOL_Y} ppm={84} unghi={f / 10} v={30} fantoma />
					<Sageata x1={1500} y1={SOL_Y - 5} x2={1300} y2={SOL_Y - 5} />
				</>
			}
		/>
	);
};
