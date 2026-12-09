import React from 'react';
import {Composition, Folder} from 'remotion';
import {Aer, AER_DURATA} from './scene/Aer';
import {Aderenta, ADERENTA_DURATA} from './scene/Aderenta';
import {Tractiune, TRACTIUNE_DURATA} from './scene/Tractiune';
import {Baterie, BATERIE_DURATA} from './scene/Baterie';
import {Reductor, REDUCTOR_DURATA} from './scene/Reductor';
import {Toate, TOATE_DURATA} from './Toate';

const W = 1920;
const H = 1080;
const FPS = 30;

export const RemotionRoot: React.FC = () => {
	return (
		<>
			<Folder name="Formule-Scene">
				<Composition id="Aer" component={Aer} width={W} height={H} fps={FPS} durationInFrames={AER_DURATA} />
				<Composition id="Aderenta" component={Aderenta} width={W} height={H} fps={FPS} durationInFrames={ADERENTA_DURATA} />
				<Composition id="Tractiune" component={Tractiune} width={W} height={H} fps={FPS} durationInFrames={TRACTIUNE_DURATA} />
				<Composition id="Baterie" component={Baterie} width={W} height={H} fps={FPS} durationInFrames={BATERIE_DURATA} />
				<Composition id="Reductor" component={Reductor} width={W} height={H} fps={FPS} durationInFrames={REDUCTOR_DURATA} />
			</Folder>
			<Composition id="Toate" component={Toate} width={W} height={H} fps={FPS} durationInFrames={TOATE_DURATA} />
		</>
	);
};
