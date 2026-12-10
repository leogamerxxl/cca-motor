// Construiește pagina pilotului: prezentare/lant/lant.js (+ lant.css cu KaTeX) și copiază fonturile.
// Rulare: node scripts/construieste_web_lant.mjs   (din media/formule). Servire: din rădăcina repo-ului,
//   python3 -m http.server 8000   apoi http://localhost:8000/prezentare/lant/
import {build} from 'esbuild';
import {cpSync, readdirSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const aici = dirname(fileURLToPath(import.meta.url));
const radacina = join(aici, '..');
const iesire = join(radacina, '..', '..', 'prezentare', 'lant');

for (const f of readdirSync(join(radacina, 'public', 'fonts')).filter((x) => x.startsWith('eb-garamond'))) {
	cpSync(join(radacina, 'public', 'fonts', f), join(iesire, 'fonts', f));
}
await build({
	entryPoints: {lant: join(radacina, 'src', 'lant', 'web', 'app.tsx')},
	outdir: iesire,
	bundle: true,
	minify: true,
	format: 'esm',
	target: 'es2020',
	jsx: 'automatic',
	loader: {'.woff2': 'file', '.woff': 'file', '.ttf': 'file'},
	assetNames: 'katex/[name]',
	define: {'process.env.NODE_ENV': '"production"'},
	legalComments: 'none',
	logLevel: 'warning',
});
console.log('gata →', iesire);
