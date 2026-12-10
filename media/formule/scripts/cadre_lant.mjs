#!/usr/bin/env node
// Extrage cadre PNG dintr-o compoziție (pentru verificare vizuală), cu un singur bundle și un singur browser.
// Rulare: node scripts/cadre_lant.mjs <Compozitie> <dir-iesire> <pas-secunde | lista,de,cadre> [scala]
import path from 'node:path';
import fs from 'node:fs';
import {bundle} from '@remotion/bundler';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';

const [comp, out, pas = '1.5', scala = '0.5'] = process.argv.slice(2);
fs.mkdirSync(out, {recursive: true});
const browsere = ['/opt/pw-browsers/chromium_headless_shell', '/opt/pw-browsers/chromium'];
const browserExecutable = browsere.find((p) => fs.existsSync(p)) ?? null;
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts'), enableCaching: true});
const browser = await openBrowser('chrome', {browserExecutable});
const c = await selectComposition({serveUrl, id: comp, puppeteerInstance: browser, browserExecutable});
const cadre = pas.includes(',') || pas.includes('-')
	? pas.split(',').flatMap((x) => {
		if (x.includes('-')) {
			const [a, b] = x.split('-').map(Number);
			return Array.from({length: b - a + 1}, (_, i) => a + i);
		}
		return [Number(x)];
	})
	: Array.from({length: Math.floor(c.durationInFrames / (Number(pas) * c.fps)) + 1}, (_, i) => Math.round(i * Number(pas) * c.fps)).filter((f) => f < c.durationInFrames);
for (const fr of cadre) {
	await renderStill({serveUrl, composition: c, frame: fr, output: path.join(out, `${comp}_${String(fr).padStart(5, '0')}.png`), puppeteerInstance: browser, scale: Number(scala), imageFormat: 'png', browserExecutable});
}
await browser.close({silent: true});
console.log(`${cadre.length} cadre → ${out}`);
