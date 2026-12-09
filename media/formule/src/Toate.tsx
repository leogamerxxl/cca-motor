import React from 'react';
import {TransitionSeries} from '@remotion/transitions';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {C} from './kit';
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

export const TAIETURA = 8;

/** Tăietură scurtă: un fulger cyan care traversează ecranul, peste punctul de tăiere. */
const Taietura: React.FC = () => {
	const f = useCurrentFrame();
	const {durationInFrames, width} = useVideoConfig();
	const t = f / (durationInFrames - 1);
	const x = interpolate(t, [0, 1], [-0.3 * width, 1.3 * width]);
	const flash = interpolate(Math.abs(t - 0.5), [0, 0.12, 0.5], [0.75, 0.25, 0], {extrapolateRight: 'clamp'});
	return (
		<AbsoluteFill style={{pointerEvents: 'none'}}>
			<AbsoluteFill style={{backgroundColor: '#ffffff', opacity: flash, mixBlendMode: 'screen'}} />
			<div
				style={{
					position: 'absolute',
					top: -200,
					left: x,
					width: 90,
					height: 1480,
					rotate: '14deg',
					background: `linear-gradient(90deg, transparent, ${C.cyan}, #ffffff, ${C.cyan}, transparent)`,
					filter: `drop-shadow(0 0 30px ${C.cyan})`,
				}}
			/>
		</AbsoluteFill>
	);
};

export const TOATE_DURATA =
	AER_DURATA + ADERENTA_DURATA + TRACTIUNE_DURATA + BATERIE_DURATA + REDUCTOR_DURATA + CUPLU_DURATA + TENSIUNE_DURATA + SLABIRE_DURATA + PIERDERI_DURATA + AUTONOMIE_DURATA;

export const Toate: React.FC = () => (
	<TransitionSeries>
		<TransitionSeries.Sequence name="Aer" durationInFrames={AER_DURATA}>
			<Aer />
		</TransitionSeries.Sequence>
		<TransitionSeries.Overlay durationInFrames={TAIETURA}>
			<Taietura />
		</TransitionSeries.Overlay>
		<TransitionSeries.Sequence name="Aderenta" durationInFrames={ADERENTA_DURATA}>
			<Aderenta />
		</TransitionSeries.Sequence>
		<TransitionSeries.Overlay durationInFrames={TAIETURA}>
			<Taietura />
		</TransitionSeries.Overlay>
		<TransitionSeries.Sequence name="Tractiune" durationInFrames={TRACTIUNE_DURATA}>
			<Tractiune />
		</TransitionSeries.Sequence>
		<TransitionSeries.Overlay durationInFrames={TAIETURA}>
			<Taietura />
		</TransitionSeries.Overlay>
		<TransitionSeries.Sequence name="Baterie" durationInFrames={BATERIE_DURATA}>
			<Baterie />
		</TransitionSeries.Sequence>
		<TransitionSeries.Overlay durationInFrames={TAIETURA}>
			<Taietura />
		</TransitionSeries.Overlay>
		<TransitionSeries.Sequence name="Reductor" durationInFrames={REDUCTOR_DURATA}>
			<Reductor />
		</TransitionSeries.Sequence>
		<TransitionSeries.Overlay durationInFrames={TAIETURA}>
			<Taietura />
		</TransitionSeries.Overlay>
		<TransitionSeries.Sequence name="Cuplu" durationInFrames={CUPLU_DURATA}>
			<Cuplu />
		</TransitionSeries.Sequence>
		<TransitionSeries.Overlay durationInFrames={TAIETURA}>
			<Taietura />
		</TransitionSeries.Overlay>
		<TransitionSeries.Sequence name="Tensiune" durationInFrames={TENSIUNE_DURATA}>
			<Tensiune />
		</TransitionSeries.Sequence>
		<TransitionSeries.Overlay durationInFrames={TAIETURA}>
			<Taietura />
		</TransitionSeries.Overlay>
		<TransitionSeries.Sequence name="Slabire" durationInFrames={SLABIRE_DURATA}>
			<Slabire />
		</TransitionSeries.Sequence>
		<TransitionSeries.Overlay durationInFrames={TAIETURA}>
			<Taietura />
		</TransitionSeries.Overlay>
		<TransitionSeries.Sequence name="Pierderi" durationInFrames={PIERDERI_DURATA}>
			<Pierderi />
		</TransitionSeries.Sequence>
		<TransitionSeries.Overlay durationInFrames={TAIETURA}>
			<Taietura />
		</TransitionSeries.Overlay>
		<TransitionSeries.Sequence name="Autonomie" durationInFrames={AUTONOMIE_DURATA}>
			<Autonomie />
		</TransitionSeries.Sequence>
	</TransitionSeries>
);
