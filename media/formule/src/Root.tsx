import React from 'react';
import {Composition, Folder} from 'remotion';
import {Aer, AER_DURATA} from './scene/Aer';
import {Aderenta, ADERENTA_DURATA} from './scene/Aderenta';
import {Tractiune, TRACTIUNE_DURATA} from './scene/Tractiune';
import {Baterie, BATERIE_DURATA} from './scene/Baterie';
import {Reductor, REDUCTOR_DURATA} from './scene/Reductor';
import {Cuplu, CUPLU_DURATA} from './scene/Cuplu';
import {Tensiune, TENSIUNE_DURATA} from './scene/Tensiune';
import {Slabire, SLABIRE_DURATA} from './scene/Slabire';
import {Pierderi, PIERDERI_DURATA} from './scene/Pierderi';
import {Autonomie, AUTONOMIE_DURATA} from './scene/Autonomie';
import {Toate, TOATE_DURATA} from './Toate';
import {Proba} from './lant/Proba';
import {ADERENTA_DURATA as L_ADER, AER_DURATA as L_AER, LantPilot, LANT_PILOT_DURATA, PilotAderenta, PilotAer, PilotPn, PN_DURATA as L_PN} from './lant/LantPilot';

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
				<Composition id="Cuplu" component={Cuplu} width={W} height={H} fps={FPS} durationInFrames={CUPLU_DURATA} />
				<Composition id="Tensiune" component={Tensiune} width={W} height={H} fps={FPS} durationInFrames={TENSIUNE_DURATA} />
				<Composition id="Slabire" component={Slabire} width={W} height={H} fps={FPS} durationInFrames={SLABIRE_DURATA} />
				<Composition id="Pierderi" component={Pierderi} width={W} height={H} fps={FPS} durationInFrames={PIERDERI_DURATA} />
				<Composition id="Autonomie" component={Autonomie} width={W} height={H} fps={FPS} durationInFrames={AUTONOMIE_DURATA} />
			</Folder>
			<Folder name="Lant">
				<Composition id="LantProba" component={Proba} width={W} height={H} fps={FPS} durationInFrames={120} />
				<Composition id="PilotAer" component={PilotAer} width={W} height={H} fps={FPS} durationInFrames={L_AER} />
				<Composition id="PilotPn" component={PilotPn} width={W} height={H} fps={FPS} durationInFrames={L_PN} />
				<Composition id="PilotAderenta" component={PilotAderenta} width={W} height={H} fps={FPS} durationInFrames={L_ADER} />
				<Composition id="LantPilot" component={LantPilot} width={W} height={H} fps={FPS} durationInFrames={LANT_PILOT_DURATA} />
			</Folder>
			<Composition id="Toate" component={Toate} width={W} height={H} fps={FPS} durationInFrames={TOATE_DURATA} />
		</>
	);
};
