// Verifică continuitatea mișcării omulețului în cele trei acte pilot (fără randare).
// Rulare: node scripts/verifica_miscare.mjs   → cod de ieșire 1 dacă există pocnituri.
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
const {verifica, urma} = await import(pathToFileURL(iesire).href);
if (process.argv[2] === 'urma') {
	console.log(urma(process.argv[3], Number(process.argv[4]), Number(process.argv[5])));
	process.exit(0);
}
const rez = verifica(Number(process.argv[2] ?? 14), Number(process.argv[3] ?? 4));
if (rez.length === 0) {
	console.log('Mișcare continuă: nicio pocnitură.');
} else {
	console.table(rez);
	process.exitCode = 1;
}
