// Test: relația afișată în scena web „Cât de tare apeși” e adevărată pe tot domeniul glisorului, iar timpul
// 0–100 corespunde mereu accelerației realizabile. Rulare: node scripts/test_aderenta_web.mjs
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const radacina = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const iesire = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'test-')), 'aderenta.mjs');
await build({entryPoints: [path.join(radacina, 'src/lant/web/aderenta.ts')], bundle: true, platform: 'node', format: 'esm', outfile: iesire, logLevel: 'error'});
const {stareAderenta, randFt, aScena} = await import(pathToFileURL(iesire).href);
const D = JSON.parse(fs.readFileSync(path.join(radacina, 'src/date.json'), 'utf8'));
const A = D.aderenta;

let n = 0;
for (let a = 0; a <= A.a_doc + 1e-9; a += 0.005, n++) {
	const s = stareAderenta(a);
	// relația scrisă pe ecran: „≤” doar când chiar e mai mic sau egal, altfel „>” și „patinează”
	if (s.patineaza) assert.ok(s.FtCeruta > s.Fa, `a=${a}: patinează dar F_t ≤ F_a`);
	else assert.ok(s.FtCeruta <= s.Fa, `a=${a}: ține dar F_t > F_a`);
	assert.ok(s.aRealizabil <= a + 1e-12 && s.aRealizabil <= A.a + 1e-9, `a=${a}: a realizabil prea mare`);
	if (a > 0) assert.ok(Math.abs(s.t100 * s.aRealizabil - D.pilot.Va) < 1e-9, `a=${a}: t și a nu se potrivesc`);
}
// capetele, față de fișierele de rezultate
const lim = stareAderenta(A.a);
assert.ok(Math.abs(lim.FtCeruta - A.Fa) < 0.5, 'la limită F_t = F_a');
assert.ok(Math.abs(lim.t100 - A.ta) < 0.01, 'la limită t = 3,66 s');
const cat = stareAderenta(A.a_doc);
assert.ok(cat.patineaza, 'cu a din catalog roata patinează');
assert.ok(Math.abs(cat.FtCeruta - A.Ft_doc) < 0.5, 'F_t cerută = 29 857,5 N');
assert.ok(Math.abs(cat.muNecesar - A.mu_necesar) < 1e-3, 'µ necesar = 1,292');
assert.ok(Math.abs(cat.t100 - A.ta) < 0.01, 'cu a din catalog, timpul real rămâne 3,66 s');
// rândul afișat se închide și relația scrisă (≤ / >) e adevărată și pentru numerele scrise, pe toată grila
const fixari = [A.a, A.a_doc];
let nr = 0;
const ro1 = (x) => x.toFixed(1);
for (const a0 of [...Array.from({length: Math.round(A.a_doc * 100) + 1}, (_, i) => i / 100), ...fixari]) {
	const a = aScena(a0, fixari);
	const zec = fixari.includes(a) ? 4 : 2;
	const r = randFt(a, zec);
	const s = stareAderenta(a);
	assert.equal(ro1(r.M * r.a + r.Fra + r.Ff), ro1(r.rez), `a=${a}: rândul nu se închide`);
	if (s.patineaza) assert.ok(r.rez > r.Fa, `a=${a}: scrie „>” dar ${r.rez} ≤ ${r.Fa}`);
	else assert.ok(r.rez <= r.Fa, `a=${a}: scrie „≤” dar ${r.rez} > ${r.Fa}`);
	nr++;
}
assert.equal(ro1(randFt(A.a_doc, 4).rez), ro1(A.Ft_doc), 'la a din catalog rândul dă F_t(a_doc) din date');
console.log(`ok: ${n} valori ale glisorului verificate; ${nr} rânduri afișate închise și coerente cu verdictul`);
