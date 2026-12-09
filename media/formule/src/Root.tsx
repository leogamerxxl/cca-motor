import React from 'react';
import {Composition, Folder} from 'remotion';
import {Aer, AER_DURATA} from './scene/Aer';

const W = 1920;
const H = 1080;
const FPS = 30;

export const RemotionRoot: React.FC = () => {
	return (
		<>
			<Folder name="Formule-Scene">
				<Composition id="Aer" component={Aer} width={W} height={H} fps={FPS} durationInFrames={AER_DURATA} />
			</Folder>
		</>
	);
};
