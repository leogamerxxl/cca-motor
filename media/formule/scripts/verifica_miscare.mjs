// Verifică mișcarea în cele trei acte pilot, fără randare (STIL §7.6): texte ≤ 4, un singur jeton în mișcare,
// săgeți = forță × scară, fără sărituri de un cadru, cinematica mașinii și timpii 0–100 din date.
// Rulare: node scripts/verifica_miscare.mjs   → cod de ieșire 1 dacă există probleme.
import {build} from 'esbuild';
import {fileURLToPath, pathToFileURL} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const radacina = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const iesire = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'verifica-')), 'miscare.mjs');
await build({
	entryPoints: [path.join(radacina, 'src/lant/verifica/miscare.ts')],
	bundle: true,
	platform: 'node',
	format: 'esm',
	outfile: iesire,
	loader: {'.css': 'empty', '.woff2': 'empty', '.woff': 'empty', '.ttf': 'empty'},
	logLevel: 'error',
	banner: {js: "import {createRequire as __cr} from 'module'; const require = __cr(import.meta.url);"},
});
const {verifica} = await import(pathToFileURL(iesire).href);
const {probleme, rezumat} = verifica();
console.log(JSON.stringify(rezumat, null, 1));
if (probleme.length === 0) {
	console.log('Mișcare verificată: nicio problemă.');
} else {
	console.table(probleme.slice(0, 60));
	console.log(`${probleme.length} probleme`);
	process.exitCode = 1;
}
