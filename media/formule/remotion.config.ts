/**
 * Configurare Remotion pentru clipurile „formule”.
 * Fără GPU în mediul de lucru: folosim Chromium-ul Playwright, dacă există, în loc să descărcăm
 * Chrome Headless Shell. Pe o mașină cu Remotion obișnuit, liniile cu browserul sunt ignorate.
 */

import fs from 'node:fs';
import {Config} from '@remotion/cli/config';

Config.setRspack(true);
Config.setVideoImageFormat('jpeg');
Config.setOverwriteOutput(true);
Config.setDefaultPremountInSeconds(2);
Config.setCodec('h264');
Config.setCrf(20);
Config.setPixelFormat('yuv420p');

const browsere = [
	'/opt/pw-browsers/chromium_headless_shell',
	'/opt/pw-browsers/chromium',
];
const gasit = browsere.find((p) => {
	try {
		return fs.existsSync(p);
	} catch {
		return false;
	}
});
if (gasit) {
	Config.setBrowserExecutable(gasit);
}
