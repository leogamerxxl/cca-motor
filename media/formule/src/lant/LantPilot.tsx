// Compozițiile pilotului „Lanțul calculelor”: cele trei acte separat și legate (LantPilot).
// Jetonul trece dintr-un act în altul: jetonul-rezultat iese pe marginea cadrului și reapare în actul următor
// cu teancul de jetoane-date (ultimul cadru al unui act și primul al următorului sunt negre: tăietură între acte).
import React from 'react';
import {Series, useCurrentFrame} from 'remotion';
import {incarcaFonturiLant} from './kit/fonturi';
import {ActAer, AER_DURATA} from './scene/ActAer';
import {ActAderenta, ADERENTA_DURATA} from './scene/ActAderenta';
import {ActPn, PN_DURATA} from './scene/ActPn';

incarcaFonturiLant();

export const PilotAer: React.FC = () => <ActAer f={useCurrentFrame()} />;
export const PilotPn: React.FC = () => <ActPn f={useCurrentFrame()} />;
export const PilotAderenta: React.FC = () => <ActAderenta f={useCurrentFrame()} />;

const Cu: React.FC<{C: React.FC<{f: number}>}> = ({C}) => <C f={useCurrentFrame()} />;

export const LANT_PILOT_DURATA = AER_DURATA + PN_DURATA + ADERENTA_DURATA;
export const LantPilot: React.FC = () => (
	<Series>
		<Series.Sequence durationInFrames={AER_DURATA}>
			<Cu C={ActAer} />
		</Series.Sequence>
		<Series.Sequence durationInFrames={PN_DURATA}>
			<Cu C={ActPn} />
		</Series.Sequence>
		<Series.Sequence durationInFrames={ADERENTA_DURATA}>
			<Cu C={ActAderenta} />
		</Series.Sequence>
	</Series>
);
export {AER_DURATA, PN_DURATA, ADERENTA_DURATA};
