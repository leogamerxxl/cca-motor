// Generează prezentarea de susținere a proiectului CCA, în două variante din același cod:
//   prezentare/CCA_Prezentare_Proiect.pptx        varianta ușoară (în git): fără video; fiecare slide cu animație arată
//                                                 imaginea-afiș la rezoluția întreagă, iar notele trimit la varianta completă
//   prezentare/CCA_Prezentare_Proiect_video.pptx  varianta completă (în .gitignore): toate clipurile Blender și cu formule
//
//   cd prezentare && npm install && node genereaza_prezentare.js                     # ambele variante
//   node genereaza_prezentare.js --varianta=usoara                                   # numai varianta ușoară
//   node genereaza_prezentare.js --varianta=video                                    # numai varianta completă
//
// Structura urmează suportul de curs P12 (8 secțiuni, fiecare cu slide de separare, ca prezentarea să se poată
// împărți între studenți, ~5 minute fiecare):
//   1. Date de identificare  2. Tema de proiectare  3. Documentarea tehnică preparatorie
//   4. Alegerea principalelor componente  5. Schema bloc a acționării  6. Simulare
//   7. Prezentarea rezultatelor obținute  8. Optimizări posibile și concluzii
//
// Mașina electrică este modelată numai ca PMSM (modelul d-q, slăbirea câmpului, harta de pierderi).
//
// Nicio valoare numerică nu este scrisă de mână: toate se citesc la generare din fișierele de rezultate și de date
// ale proiectului (etapa*/rezultate/*.json, etapa*/date/*.json, simulink/rezultate/*.json, media/formule/src/date.json).
// Dacă o valoare lipsește, slide-ul arată „—”, iar subsolul slide-ului spune fișierul și cheia din care trebuia citită.
//
// Media: randările Blender (media/blender/previews, media/blender/video), clipurile cu formule (media/formule/out),
// figurile etapelor și ale simulărilor. Shot-urile Blender încă nerandate se înlocuiesc cu imaginea statică
// corespunzătoare; la o nouă rulare, după ce MP4-ul apare în media/blender/video/, se înglobează automat.
// Clipurile Blender pot fi la 960×540 sau la 1920×1080 (se înlocuiesc pe loc la o nouă randare): rezoluția se citește
// cu ffprobe la generare.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { execFileSync } = require('child_process');

const VARIANTE = { usoara: 'CCA_Prezentare_Proiect.pptx', video: 'CCA_Prezentare_Proiect_video.pptx' };
const ARG = (process.argv.slice(2).find(a => a.startsWith('--varianta=')) || '--varianta=ambele').slice('--varianta='.length);
if (ARG !== 'ambele' && !VARIANTE[ARG]) {
  console.error(`Variantă necunoscută: „${ARG}”. Folosiți --varianta=usoara, --varianta=video sau nimic (ambele).`);
  process.exit(2);
}
if (ARG === 'ambele') {
  // Aceeași cale de cod, rulată de două ori (starea modulului — slide-uri, surse, lipsuri — rămâne separată).
  for (const v of Object.keys(VARIANTE)) execFileSync(process.execPath, [__filename, '--varianta=' + v], { stdio: 'inherit' });
  process.exit(0);
}
const CU_VIDEO = ARG === 'video';
const pptxgen = require('pptxgenjs');

const ROOT = path.join(__dirname, '..');
const rd = rel => path.join(ROOT, ...rel.split('/'));
const exists = rel => fs.existsSync(rd(rel));
const sizeOf = rel => (exists(rel) ? fs.statSync(rd(rel)).size : 0);
const readJson = rel => { try { return JSON.parse(fs.readFileSync(rd(rel), 'utf8')); } catch (e) { return null; } };

// ================================================================ date (citite la generare)
const LIPSA = [];                        // toate valorile negăsite: „fișier → cheie”
let CUR = null;                          // slide-ul curent: {s, src:Set, lipsa:[]}
function sursa(rel) { const d = readJson(rel); if (!d) LIPSA.push(`${rel} (fișierul lipsește)`); return { d, rel }; }
const E2 = sursa('etapa2-calcule/rezultate/rezultate_python.json');
const E2M = sursa('etapa2-calcule/rezultate/rezultate_matlab.json');
const E3 = sursa('etapa3-tema-motor/rezultate/rezultate_python.json');
const E3M = sursa('etapa3-tema-motor/rezultate/rezultate_matlab.json');
const E4 = sursa('etapa4-convertoare/rezultate/rezultate_python.json');
const E4M = sursa('etapa4-convertoare/rezultate/rezultate_matlab.json');
const MOT = sursa('etapa3-tema-motor/date/motor_ales.json');
const IPM = sursa('etapa3-tema-motor/date/ipoteze_masina.json');
const CEL = sursa('etapa2-calcule/date/celula_aleasa.json');
const CNV = sursa('etapa4-convertoare/date/convertoare.json');
const PORN = sursa('simulink/rezultate/pmsm_pornire.json');
const CIC = sursa('simulink/rezultate/pmsm_ciclu.json');
const SLB = sursa('simulink/rezultate/pmsm_slabire_camp.json');
const INC = sursa('simulink/rezultate/incarcator.json');
const VP = sursa('simulink/rezultate/vehicul_performanta.json');
const VC = sursa('simulink/rezultate/vehicul_cicluri.json');
const VA = sursa('simulink/rezultate/vehicul_autonomie.json');
const SCI = sursa('simulink/rezultate/stare_ci.json');
const FOR = sursa('media/formule/src/date.json');

function dig(o, p) {
  for (const k of p.split('.')) { if (o === null || o === undefined) return undefined; o = o[k]; }
  return o;
}
function miss(S, p) {
  const t = `${S.rel} → ${p}`;
  if (!LIPSA.includes(t)) LIPSA.push(t);
  if (CUR && !CUR.lipsa.includes(t)) CUR.lipsa.push(t);
}
// Număr din fișier (sau undefined, cu înregistrarea lipsei); fișierul intră în subsolul slide-ului curent.
function N(S, p) {
  if (CUR) CUR.src.add(S.rel);
  const v = dig(S.d, p);
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'boolean') return v;
  miss(S, p); return undefined;
}
function T(S, p) {                                    // text din fișier
  if (CUR) CUR.src.add(S.rel);
  const v = dig(S.d, p);
  if (typeof v === 'string' && v) return v;
  miss(S, p); return '—';
}
// Format românesc: virgulă zecimală, spațiu nedespărțibil la mii, minus tipografic.
function f(x, d = 0) {
  if (typeof x !== 'number' || !Number.isFinite(x)) return '—';
  const s = Math.abs(x).toFixed(d).split('.');
  s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (x < 0 && /[1-9]/.test(s.join('')) ? '−' : '') + s.join(',');
}
const V = (S, p, d = 1, k = 1) => { const v = N(S, p); return v === undefined ? '—' : f(v * k, d); };
const def = x => typeof x === 'number' && Number.isFinite(x);
const op = (fn, ...xs) => (xs.every(def) ? fn(...xs) : undefined);      // calcul derivat doar din valori existente
// Index într-o listă de obiecte după nume (puncte de funcționare, paliere).
function idx(S, listKey, pred) {
  const l = dig(S.d, listKey);
  const i = Array.isArray(l) ? l.findIndex(pred) : -1;
  return i < 0 ? 'lipsa' : i;
}
// Turația motorului → viteza vehiculului [km/h], cu raportul reductorului și raza roții din date.json (tensiune.i, tensiune.r).
const vRoata = n => op((nn, i, r) => nn / i * 2 * Math.PI * r / 60 * 3.6, n, N(FOR, 'tensiune.i'), N(FOR, 'tensiune.r'));
const PCT_NOM = idx(E3, 'puncte', x => /^nominal/.test(x.nume));
const PCT_50 = idx(E3, 'puncte', x => /^50 km\/h/.test(x.nume));
const PAL1 = idx(E3, 'palier', x => x.N_activ === 1);
const PAL3 = idx(E3, 'palier', x => x.N_activ === 3);
// Tensiunea bus-ului față de maximul motorului (fișa YM720): aceeași verificare pe toate testele Simscape, ca în prezentarea web.
const U_MOT = () => N(MOT, 'U_dc_max_V');
const pctU = u => op((a, b) => (a / b - 1) * 100, u, U_MOT());
const peste = u => op((a, b) => a > b, u, U_MOT());
// Consemnul care ar ține vârful din testul de slăbire sub U_dc,max: U_dc · U_dc,max / U_vârf.
const U_REF = () => op((u, um, v) => u * um / v, N(E4, 'dcdc.U_dc'), U_MOT(), N(SLB, 'Udc_max_V'));
const verUt = u => (peste(u) === undefined ? '' : peste(u)
  ? `Vârful de ${f(u, 0)} V depășește cu ${f(pctU(u), 1)} % tensiunea maximă a motorului (${f(U_MOT(), 0)} V, motor_ales.json); consemnul bus-ului, ${V(E4, 'dcdc.U_dc', 0)} V, este chiar această limită, deci orice supracreștere iese din domeniul motorului. Remediul: un consemn sub U_dc,max (de exemplu ${f(U_REF(), 0)} V, cu V_m și turațiile de bază recalculate) sau un motor pentru peste ${f(U_MOT(), 0)} V.`
  : `Vârful de ${f(u, 0)} V rămâne sub tensiunea maximă a motorului (${f(U_MOT(), 0)} V).`);
const etU = (u, ce) => (peste(u) ? `${ce}: vârf cu ${f(pctU(u), 1)} % peste U_{dc,max} = ${f(U_MOT(), 0)} V al motorului` : `${ce}: în domeniul motorului (≤ ${f(U_MOT(), 0)} V)`);

// Valori citite din fișiere text ale proiectului (cotele scenei 3D), cu sursa lor.
function dinText(rel, re, k = 1) {
  if (CUR) CUR.src.add(rel);
  try {
    const m = fs.readFileSync(rd(rel), 'utf8').match(re);
    if (m) return parseFloat(m[1].replace(/\s| /g, '').replace(',', '.')) * k;
  } catch (e) { /* lipsă */ }
  miss({ rel }, String(re)); return undefined;
}
const AMPATAMENT_EL = () => dinText('design/grup-propulsie/model.mjs', /wheelbase:\s*([\d.]+)/);
const AMPATAMENT_X290 = () => dinText('media/blender/README.md', /ampatament real ([\d\s ]+) mm/);
const SCARA_PACHET = () => dinText('media/blender/README.md', /scalat uniform cu \*\*([\d,]+)\*\*/);
const PODEA_X290 = () => dinText('media/blender/README.md', /~([\d,]+) m de podea între punți/);
const LUNGIME_PACHET = () => dinText('design/grup-propulsie/model.mjs', /size:\s*\[\s*(\d+)/);
// Text (nu număr) dintr-un fișier al proiectului, cu sursa lui.
function dinTextStr(rel, re) {
  if (CUR) CUR.src.add(rel);
  try { const m = fs.readFileSync(rd(rel), 'utf8').match(re); if (m) return m[1]; } catch (e) { /* lipsă */ }
  miss({ rel }, String(re)); return '—';
}

// Starea testelor Simulink din GitHub Actions: aceeași regulă ca raport/genereaza_raport.js (simulink/stare_ci.py).
let STARE = null;
try { STARE = JSON.parse(execFileSync('python3', [rd('simulink/stare_ci.py'), 'stare'], { encoding: 'utf8', timeout: 60000 })); } catch (e) { STARE = null; }
function pasiCI() {
  if (CUR) CUR.src.add(SCI.rel);
  const out = [];
  for (const flux of ['simscape', 'vehicul']) {
    const sec = (SCI.d || {})[flux];
    if (!sec) { miss(SCI, flux); continue; }
    for (const [k, v] of Object.entries(sec.pasi || {})) out.push({ flux, pas: k, rez: v });
  }
  return out;
}
const ciActual = flux => (STARE && STARE[flux] ? STARE[flux].actual : null);
const ciCommit = flux => { const c = dig(SCI.d, `${flux}.commit`); return typeof c === 'string' ? c.slice(0, 7) : '—'; };

// Paritatea MATLAB/Octave ↔ Python: aceeași regulă ca tools/rezumat_rezultate.py (toleranță relativă 10⁻⁶).
function paritate(M, P, e2 = false) {
  if (!M.d || !P.d) return null;
  let nr = 0, dif = 0;
  const cmp = (a, b) => { nr++; if (typeof a === 'boolean' || typeof b === 'boolean') dif += (!!a) !== (!!b); else dif += Math.abs(a - b) > 1e-6 * Math.max(1, Math.abs(a)); };
  if (e2) {
    for (const c of ['medie', 'gt63']) {
      for (const b of ['p2', 'p3', 'baterie', 'date']) {
        for (const [k, vm] of Object.entries(M.d[c][b])) {
          const vp = P.d[c][b][k];
          if (typeof vm === 'boolean' || typeof vp === 'boolean') { cmp(vm, vp); continue; }
          if (typeof vm !== 'number' || typeof vp !== 'number') continue;
          cmp(vm, vp);
        }
      }
      const dm = M.d[c].p3_discretizare;
      for (let q = 0; q < dm.n.length; q++) for (const k of ['P01_med', 'W01_med', 'W01', 'eroare_W01_med_pct', 'eroare_W01_pct']) {
        nr++; const vp = P.d[c].p3.disc[q][k]; dif += Math.abs(dm[k][q] - vp) > 1e-6 * Math.max(1, Math.abs(vp));
      }
    }
    return { nr, dif };
  }
  const rec = (a, b) => {
    if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) { for (const k of Object.keys(a)) if (k in b) rec(a[k], b[k]); }
    else if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) a.forEach((x, i) => rec(x, b[i]));
    else if (typeof a === 'boolean' || typeof b === 'boolean') cmp(a, b);
    else if (typeof a === 'number' && typeof b === 'number') cmp(a, b);
    else if ((a === null) !== (b === null)) dif++;
  };
  rec(M.d, P.d);
  return { nr, dif };
}

// Vehiculele documentate (etapa 1 → etapa 2).
function csv(rel) {
  try {
    const lines = fs.readFileSync(rd(rel), 'utf8').trim().split(/\r?\n/);
    const head = lines[0].split(',');
    return lines.slice(1).map(l => { const c = l.split(','); const o = {}; head.forEach((h, i) => { o[h] = c[i] === '' || isNaN(+c[i]) ? c[i] : +c[i]; }); return o; });
  } catch (e) { LIPSA.push(`${rel} (fișierul lipsește)`); return []; }
}
const VEH_REL = 'etapa2-calcule/date/date_documentare.csv';
const VEH = csv(VEH_REL);

// ================================================================ aspect
const W = 13.333, H = 7.5, MX = 0.62;
const C = {
  bg: '07090C', panel: '0F1318', panel2: '141A21', line: '1F2833', text: 'E9EEF2', soft: 'C3CCD5', mute: '8D99A5', dim: '5C6874',
  cyan: '43D3E6', cyanDim: '1A5560', amber: 'F2A33A', magenta: 'EC4C84', green: '4CC38A', red: 'FF5F5F', white: 'FFFFFF', paper: 'F5F7F9',
};
const FH = 'Calibri Light', FB = 'Calibri';
const PH = '[Nume Prenume]';
const CREDIT_MASINA = 'Mercedes-AMG GT 4-Door Coupé (X290) — model 3D de ZapupaNekra, Sketchfab, licență CC BY 4.0 · grupul de propulsie a fost modelat în acest proiect';

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.author = 'Proiect CCA';
pres.company = 'UNSTPB';
pres.title = 'Sistem de propulsie electrică cu 3 PMSM — proiect CCA';
pres.subject = 'Concepția Asistată de Calculator a Acționărilor Electrice';
pres.theme = { headFontFace: FH, bodyFontFace: FB };

// ---------------------------------------------------------------- imagini generate (voal de gradient pentru text peste randări)
function crc32(buf) {
  let crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) { let c = (crc ^ buf[n]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; }
  return (crc ^ 0xffffffff) >>> 0;
}
function pngChunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function pngRGBA(w, h, px) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    for (let x = 0; x < w; x++) { const [r, g, b, a] = px(x, y); const o = y * (w * 4 + 1) + 1 + x * 4; raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a; }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pngChunk('IHDR', ihdr), pngChunk('IDAT', zlib.deflateSync(raw)), pngChunk('IEND', Buffer.alloc(0))]);
}
const dataUri = (buf, mime = 'image/png') => `data:${mime};base64,` + buf.toString('base64');
const BG_RGB = [7, 9, 12];
const smooth = t => t * t * (3 - 2 * t);
// a(t) cu t ∈ [0,1] de-a lungul direcției: 'jos' (de sus în jos), 'stanga' (de la dreapta la stânga)
const SCRIM = {
  jos: dataUri(pngRGBA(4, 256, (x, y) => [...BG_RGB, Math.round(255 * 0.96 * smooth(Math.min(1, y / 255 / 0.85)))])),
  // de la dreapta la stânga, și cu marginea de sus estompată (fără muchie vizibilă peste randare)
  stanga: dataUri(pngRGBA(256, 64, (x, y) => [...BG_RGB, Math.round(255 * 0.9 * smooth(1 - x / 255) * smooth(Math.min(1, y / 63 / 0.45)))])),
  sus: dataUri(pngRGBA(4, 256, (x, y) => [...BG_RGB, Math.round(255 * 0.85 * smooth(1 - y / 255))])),
  // opac în prima jumătate, apoi se stinge
  antet: dataUri(pngRGBA(4, 256, (x, y) => [...BG_RGB, Math.round(255 * (y < 128 ? 0.97 : 0.97 * smooth(1 - (y - 128) / 127)))])),
};
function scrim(s, kind, box) { s.addImage({ data: SCRIM[kind], ...box, altText: 'voal' }); }

// ---------------------------------------------------------------- media
function pngSize(file) { const b = fs.readFileSync(file); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; }
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'cca-prez-'));
function durata(file) {
  try { return parseFloat(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' })); } catch (e) { return NaN; }
}
// Rezoluția reală a unui clip (ffprobe): clipurile Blender pot fi la 960×540 sau, după noua randare, la 1920×1080.
function rezolutie(file) {
  try {
    const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim().split(',').map(Number);
    return w > 0 && h > 0 ? { w, h } : null;
  } catch (e) { return null; }
}
// Un cadru dintr-un clip, la rezoluția clipului: JPEG de calitate mare pentru imaginile de pe slide (varianta ușoară),
// PNG pentru afișul (cover) clipurilor înglobate (pptxgenjs scrie afișul întotdeauna ca .png).
let CADRU_NR = 0;
function cadru(file, t, fmt = 'jpg') {
  const out = path.join(TMP, `cadru_${++CADRU_NR}.${fmt}`);
  try {
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(Math.max(0, t)), '-i', file, '-frames:v', '1', ...(fmt === 'jpg' ? ['-q:v', '2'] : []), out]);
    return fs.existsSync(out) && fs.statSync(out).size > 0 ? out : null;
  } catch (e) { return null; }
}
// Afișul unui clip cu formulă: cadrul cu concluzia (cu ~1,2 s înainte de final), același ca în prezentarea web.
function afisClip(rel, fmt) { const file = rd(rel); const d = durata(file); return cadru(file, def(d) ? d - 1.2 : 10, fmt); }

// Shot-urile Blender: [video, imaginea statică (afiș / înlocuitor)]. Un MP4 încă în scriere (randarea rulează în
// fundal) nu are durată validă: rămâne imaginea statică.
const FORMULE = ['Aer', 'Aderenta', 'Tractiune', 'Baterie', 'Reductor', 'Cuplu', 'Tensiune', 'Slabire', 'Pierderi', 'Autonomie'];
const SHOT = {
  masina_turnanta: ['media/blender/video/masina_turnanta.mp4', 'media/blender/previews/masina_profil_grafit_it4.png'],
  xray_reveal: ['media/blender/video/xray_reveal.mp4', 'media/blender/previews/cheie_2_xray.png'],
  scheletul: ['media/blender/video/scheletul.mp4', 'media/blender/previews/cheie_3_schelet.png'],
  motor_explodat: ['media/blender/video/motor_explodat.mp4', 'media/blender/previews/motor_explodat_it3.png'],
  pachet_explodat: ['media/blender/video/pachet_explodat.mp4', 'media/blender/previews/pachet_explodat_it3.png'],
  celula: ['media/blender/video/celula.mp4', 'media/blender/previews/celula_macro_it3.png'],
};
let FFPROBE = true;
try { execFileSync('ffprobe', ['-version'], { stdio: 'ignore' }); } catch (e) { FFPROBE = false; }
const videoValid = rel => exists(rel) && (!FFPROBE || (() => { const d = durata(rd(rel)); return def(d) && d > 0.5; })());
const VIDEO_VALID = new Set(Object.keys(SHOT).filter(k => videoValid(SHOT[k][0])));
// Shot-urile înglobate ca video: toate cele valide în varianta completă, niciunul în varianta ușoară.
const VIDEO_OK = new Set(CU_VIDEO ? VIDEO_VALID : []);
const BUGET = 250 * 1024 * 1024, IMAGINI_EST = 22 * 1024 * 1024;   // plasă de siguranță, numai pentru varianta completă
if (CU_VIDEO) {
  const formule = FORMULE.reduce((a, n) => a + sizeOf(`media/formule/out/${n}.mp4`), 0);
  const blender = () => [...VIDEO_OK].reduce((a, k) => a + sizeOf(SHOT[k][0]), 0);
  while (VIDEO_OK.size && formule + blender() + IMAGINI_EST > BUGET) {
    const mare = [...VIDEO_OK].sort((a, b) => sizeOf(SHOT[b][0]) - sizeOf(SHOT[a][0]))[0];
    VIDEO_OK.delete(mare);
    console.log(`Buget de mărime: ${SHOT[mare][0]} rămâne imagine statică.`);
  }
}
const MEDIA_FOLOSITE = [];
const AFISE = [];                         // varianta ușoară: imaginile-afiș puse în locul clipurilor
const NOTA_VIDEO = '▶ video în varianta completă / prezentarea web';

// Imaginea fixă a unui shot Blender: randarea statică din previews/, dacă are cel puțin rezoluția clipului; altfel
// (clipul a fost randat din nou la 1920×1080, randarea statică este mai mică) ultimul cadru al clipului, la rezoluția lui.
const STATIC = {};
// Imaginile pe tot slide-ul (titlul, separatoarele): sub 1000 px înălțime arată moale pe un ecran Full HD. Când clipul
// Blender al aceleiași scene are ≥ 1000 px, se folosește un cadru din clip; altfel imaginea rămâne, cu avertisment la generare
// (se rezolvă singur după ce randarea din fundal înlocuiește clipul cu varianta 1920×1080).
const AVERT_HD = [];
function fundalHD(s, rel, box, o = {}) {
  const vid = o.video;
  if (vid && exists(vid) && FFPROBE) {
    const rv = rezolutie(rd(vid)), ri = exists(rel) ? pngSize(rd(rel)) : { h: 0 };
    const d = durata(rd(vid));
    if (rv && rv.h >= 1000 && rv.h > ri.h && def(d) && d > 0.5) {
      const c = cadru(rd(vid), o.t === 'sf' ? d - 0.1 : (o.t || 0), 'jpg');
      if (c) { s.addImage({ path: c, ...box, altText: rel }); CUR.media.push(`Fundalul este un cadru din ${vid} (${rv.w}×${rv.h}).`); return; }
    }
  }
  if (exists(rel)) { const r = pngSize(rd(rel)); if (r.h < 1000) AVERT_HD.push(`${rel} (${r.w}×${r.h}${vid ? `; clipul ${vid} nu are încă 1080 p` : ''})`); }
  imagine(s, rel, box, 'cover');
}
function staticShot(key, fmt) {
  const ck = key + '|' + fmt;
  if (STATIC[ck]) return STATIC[ck];
  const [vid, img] = SHOT[key];
  let r = { file: rd(img), rel: img };
  if (VIDEO_VALID.has(key) && exists(img)) {
    const rv = rezolutie(rd(vid)), ri = pngSize(rd(img));
    if (rv && rv.h > ri.h) {
      const d = durata(rd(vid));
      const c = cadru(rd(vid), def(d) ? d - 0.1 : 0, fmt);
      if (c) r = { file: c, rel: `${vid} (ultimul cadru, ${rv.w}×${rv.h})` };
    }
  }
  STATIC[ck] = r;
  return r;
}

// Clipurile pornesc singure la intrarea pe slide (nodul <p:timing> se adaugă la scriere, vezi finalul fișierului);
// pe slide nu apare nicio indicație „clic…”: calea fișierului și indicația de redare stau în notele vorbitorului.
function inregVideo(rel, nume, file) {
  const d = durata(file || rd(rel));
  CUR.video.push({ nume, ms: def(d) ? Math.round(d * 1000) : 5000 });
}
// Randare Blender sau shot animat, cu afișul static; în caseta dată (raport 16:9).
function shot(s, key, box) {
  const [vid, img] = SHOT[key];
  if (VIDEO_OK.has(key)) {
    const st = staticShot(key, 'png');
    s.addMedia({ type: 'video', path: rd(vid), ...box, cover: dataUri(fs.readFileSync(st.file)), objectName: 'Video ' + key });
    const r = rezolutie(rd(vid));
    MEDIA_FOLOSITE.push(vid + (r ? ` (${r.w}×${r.h})` : ''));
    inregVideo(vid, 'Video ' + key);
    CUR.media.push(`Animația 3D (${vid}) pornește singură la intrarea pe slide; un clic pe ea o oprește sau o reia.`);
    return true;
  }
  if (!exists(img)) { lipsaFig(s, img, box); return false; }
  const st = staticShot(key, 'jpg');
  s.addImage({ path: st.file, ...box, altText: key });
  if (!CU_VIDEO && VIDEO_VALID.has(key)) {
    AFISE.push(st.rel);
    CUR.media.push(`${NOTA_VIDEO}: animația ${vid}. Pe slide este imaginea fixă ${st.rel}.`);
  } else CUR.media.push(`Pe slide este imaginea statică ${img}; animația ${vid} nu era randată la generarea prezentării (se înglobează automat la o nouă rulare).`);
  return false;
}
// Numele afișate ale clipurilor (fișierele nu au diacritice).
const NUME_CLIP = { Aer: 'Aerul', Aderenta: 'Aderența', Tractiune: 'Tracțiunea', Baterie: 'Bateria', Reductor: 'Reductorul', Cuplu: 'Cuplul',
  Tensiune: 'Tensiunea', Slabire: 'Slăbirea câmpului', Pierderi: 'Pierderile', Autonomie: 'Autonomia' };
// Clip cu formulă (Remotion), cu cadrul-concluzie ca afiș. Varianta ușoară pune numai afișul, la rezoluția clipului.
function clip(s, name, box) {
  const rel = `media/formule/out/${name}.mp4`;
  if (!exists(rel)) { lipsaFig(s, rel, box); return; }
  if (!CU_VIDEO) {
    const afis = afisClip(rel, 'jpg');
    if (!afis) { lipsaFig(s, rel, box); return; }
    s.addImage({ path: afis, ...box, altText: 'Formula ' + name });
    AFISE.push(rel);
    CUR.media.push(`${NOTA_VIDEO}: animația „${NUME_CLIP[name] || name}” (${rel}). Pe slide este cadrul ei final.`);
    return;
  }
  const afis = afisClip(rel, 'png');
  s.addMedia({ type: 'video', path: rd(rel), ...box, cover: afis ? dataUri(fs.readFileSync(afis)) : undefined, objectName: 'Formula ' + name });
  MEDIA_FOLOSITE.push(rel);
  inregVideo(rel, 'Formula ' + name);
  CUR.media.push(`Animația „${NUME_CLIP[name] || name}” (${rel}) pornește singură la intrarea pe slide; un clic pe ea o oprește sau o reia.`);
}
function lipsaFig(s, rel, box) {
  s.addShape(pres.shapes.RECTANGLE, { ...box, fill: { color: C.panel }, line: { color: C.line, dashType: 'dash', width: 1 } });
  s.addText([{ text: '—\n', options: { fontSize: 28, color: C.mute } }, { text: 'lipsește: ' + rel, options: { fontSize: 11, color: C.dim } }],
    { ...box, fontFace: FB, align: 'center', valign: 'middle', margin: 0.2 });
  if (CUR) CUR.lipsa.push(rel + ' (figura lipsește)');
  LIPSA.push(rel + ' (figura lipsește)');
}
// Figurile MATLAB/Python au fond alb. La generare se trec pe tema întunecată a prezentării: negativ + rotirea nuanței
// cu 180° (culorile își păstrează nuanța, fondul devine închis, textul deschis), apoi fondul → C.panel și textul → C.text.
// Opțional se păstrează doar unele panouri ale unei figuri cu subgrafice suprapuse („2-3” = panourile 2…3, detectate
// după liniile orizontale ale axelor). Fișierele figurilor nu se modifică; dacă Python/PIL lipsește, figura rămâne albă.
const FIG_PY = path.join(TMP, 'figura_intunecata.py');
fs.writeFileSync(FIG_PY, `import sys, numpy as np
from PIL import Image
src, dst, panels, bg, fg = sys.argv[1:6]
a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
if panels:
    frac = (a.mean(axis=2) < 110).mean(axis=1)
    lines = []
    for r in np.where(frac > 0.88)[0]:
        if lines and r - lines[-1][-1] <= 2: lines[-1].append(r)
        else: lines.append([r])
    L = [int(np.mean(l)) for l in lines]
    if len(L) % 2: raise SystemExit('axe neidentificate')
    P = [(L[2*k], L[2*k+1]) for k in range(len(L)//2)]
    i, j = [int(x) - 1 for x in panels.split('-')]
    if j >= len(P): raise SystemExit('panouri insuficiente')
    y0 = 0 if i == 0 else int(P[i-1][1] + 0.62 * (P[i][0] - P[i-1][1]))
    y1 = a.shape[0] if j == len(P) - 1 else int(P[j][1] + 0.62 * (P[j+1][0] - P[j][1]))
    a = a[y0:y1]
hsv = np.asarray(Image.fromarray((255 - a).astype(np.uint8)).convert('HSV')).copy()
hsv[..., 0] = (hsv[..., 0].astype(np.int32) + 128) % 256
rgb = np.asarray(Image.fromarray(hsv, 'HSV').convert('RGB')).astype(np.float32)
B = np.array([int(bg[k:k+2], 16) for k in (0, 2, 4)], np.float32)
F = np.array([int(fg[k:k+2], 16) for k in (0, 2, 4)], np.float32)
Image.fromarray(np.clip(B + (F - B) * rgb / 255.0 + 0.5, 0, 255).astype(np.uint8)).save(dst, optimize=True)
`);
let FIG_NR = 0;
function figIntunecata(rel, panouri) {
  const out = path.join(TMP, `fig_${++FIG_NR}.png`);
  try { execFileSync('python3', [FIG_PY, rd(rel), out, panouri || '', C.panel, C.text], { stdio: 'pipe', timeout: 60000 }); return out; } catch (e) {
    console.log(`Figura ${rel}: conversia pe fond închis a eșuat (${String(e.stderr || e.message).trim().split('\n').pop()}); rămâne pe fond alb.`);
    return null;
  }
}
// Figură încadrată fără deformare, pe un panou închis (sau pe „foaie” albă dacă conversia nu e posibilă).
function figura(s, rel, box, cap, o = {}) {
  if (!exists(rel)) { lipsaFig(s, rel, box); return; }
  if (CUR) CUR.src.add(rel);
  const dark = figIntunecata(rel, o.panouri);
  const file = dark || rd(rel);
  const { w, h } = pngSize(file);
  const capH = cap ? 0.3 : 0;
  const pad = dark ? 0.06 : 0.1;
  const k = Math.min((box.w - 2 * pad) / w, (box.h - capH - 2 * pad) / h);
  const iw = w * k, ih = h * k;
  const fx = box.x + (box.w - iw) / 2 - pad, fy = box.y + (box.h - capH - ih) / 2 - pad;
  s.addShape(pres.shapes.RECTANGLE, { x: fx, y: fy, w: iw + 2 * pad, h: ih + 2 * pad, fill: { color: dark ? C.panel : C.paper }, line: { color: dark ? C.line : C.paper, width: dark ? 0.75 : 0 } });
  s.addImage({ path: file, x: fx + pad, y: fy + pad, w: iw, h: ih, altText: cap || rel });
  if (cap) s.addText(rich(cap), { x: box.x, y: fy + ih + 2 * pad + 0.05, w: box.w, h: 0.26, fontFace: FB, fontSize: 10.5, color: C.mute, align: 'center', margin: 0 });
}
// Imagine (randare sau captură) încadrată în casetă, fără foaie.
function imagine(s, rel, box, mode = 'contain') {
  if (!exists(rel)) { lipsaFig(s, rel, box); return; }
  const { w, h } = pngSize(rd(rel));
  if (mode === 'cover') { s.addImage({ path: rd(rel), ...box, sizing: { type: 'cover', w: box.w, h: box.h }, altText: rel }); return; }
  const k = Math.min(box.w / w, box.h / h);
  s.addImage({ path: rd(rel), x: box.x + (box.w - w * k) / 2, y: box.y + (box.h - h * k) / 2, w: w * k, h: h * k, altText: rel });
}

// ---------------------------------------------------------------- text
// „P_max”, „i_{d,ref}”, „10^{-6}” → indici și exponenți adevărați.
const RE_CALE = /(cca_\w+|(?:etapa[\w\-]*|simulink|media|design|prezentare|docs|raport|tools|arhiva)\/[\w\-./<>*]*|[\w\-]+\.(?:json|js|mjs|html|md|mp4|png|py|m|slx|csv)\b)/g;
function rich(str, base = {}) {
  // căile de fișiere rămân neatinse (conțin „_” care nu sunt indici)
  const parts = String(str).split(RE_CALE);
  if (parts.length > 1) {
    const out = [];
    parts.forEach((p, i) => { if (!p) return; if (i % 2) out.push({ text: p, options: { ...base } }); else richSimplu(p, base).forEach(r => out.push(r)); });
    return out.length ? out : [{ text: '', options: base }];
  }
  return richSimplu(str, base);
}
function richSimplu(str, base = {}) {
  const runs = [];
  const re = /([A-Za-zα-ωΑ-Ωµ0-9′])_\{([^}]*)\}|([A-Za-zα-ωΑ-Ωµ′)])_([A-Za-z0-9α-ωăâîșțĂÂÎȘȚ]+)|\^\{([^}]*)\}|\^([−\-0-9]+)/g;
  let last = 0, m;
  const push = (t, o = {}) => { if (t) runs.push({ text: t, options: { ...base, ...o } }); };
  while ((m = re.exec(str))) {
    if (m[1] !== undefined) { push(str.slice(last, m.index) + m[1]); push(m[2], { subscript: true }); }
    else if (m[3] !== undefined) { push(str.slice(last, m.index) + m[3]); push(m[4], { subscript: true }); }
    else { push(str.slice(last, m.index)); push(m[5] !== undefined ? m[5] : m[6], { superscript: true }); }
    last = re.lastIndex;
  }
  push(str.slice(last));
  return runs.length ? runs : [{ text: '', options: base }];
}
function txt(s, str, box, o = {}) {
  s.addText(rich(str), { fontFace: FB, fontSize: 14, color: C.soft, margin: 0, valign: 'top', isTextBox: true, ...box, ...o });
}
// Listă de rânduri scurte: [titlu îngroșat, text] sau text; fiecare rând începe cu o liniuță colorată.
function puncte(s, items, box, o = {}) {
  const size = o.size || 15, color = o.color || C.soft, acc = o.acc || C.cyan;
  const runs = [];
  items.forEach((it, i) => {
    const last = i === items.length - 1;
    runs.push({ text: '▍ ', options: { color: acc, fontSize: size } });
    if (Array.isArray(it)) {
      rich(it[0] + ' ', { bold: true, color: C.text, fontSize: size }).forEach(r => runs.push(r));
      rich(it[1], { color, fontSize: size }).forEach(r => runs.push(r));
    } else rich(it, { color, fontSize: size }).forEach(r => runs.push(r));
    runs[runs.length - 1].options.breakLine = !last;
  });
  s.addText(runs, { ...box, fontFace: FB, valign: 'top', margin: 0, paraSpaceAfter: o.gap === undefined ? 8 : o.gap, isTextBox: true });
}
// Număr mare: valoarea, unitatea și eticheta.
function mare(s, x, y, w, val, unit, label, color = C.cyan, size = 46) {
  const h = size / 72 * 1.12;
  const runs = [{ text: val, options: { fontFace: FH, fontSize: size, color } }];
  if (unit) runs.push({ text: ' ' + unit, options: { fontFace: FB, fontSize: Math.round(size * 0.4), color: C.mute } });
  s.addText(runs, { x, y, w, h, margin: 0, valign: 'bottom', isTextBox: true });
  if (label) s.addText(rich(label), { x, y: y + h + 0.02, w, h: 0.48, fontFace: FB, fontSize: 12, color: C.mute, valign: 'top', margin: 0, isTextBox: true });
}
function panou(s, x, y, w, h, acc) {
  s.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: C.panel }, line: { color: C.line, width: 0.75 } });
  if (acc) s.addShape(pres.shapes.RECTANGLE, { x, y, w: 0.05, h, fill: { color: acc }, line: { color: acc, width: 0 } });
}
// Tabel pe tema întunecată.
function tabel(s, header, rows, box, o = {}) {
  const fsz = o.size || 12;
  const head = header.map((h, j) => ({ text: /[_^]/.test(h) ? rich(h, { bold: true, color: C.cyan, fontSize: fsz - 1 }) : h, options: { bold: true, color: C.cyan, fill: { color: C.panel2 }, fontSize: fsz - 1, align: j === 0 || (o.left || []).includes(j) ? 'left' : 'center', valign: 'middle' } }));
  const body = rows.map((r, i) => r.map((c, j) => {
    const cell = c !== null && typeof c === 'object' ? c : { text: String(c) };
    const t = typeof cell.text === 'string' && /[_^]/.test(cell.text) ? rich(cell.text, { fontSize: fsz, color: (cell.options || {}).color || C.soft, bold: (cell.options || {}).bold || o.hi === i || (o.boldFirst && j === 0) }) : cell.text;
    return { text: t, options: { fontSize: fsz, color: C.soft, fill: { color: o.hi === i ? '12303A' : (i % 2 ? '0D1116' : C.panel) }, bold: o.hi === i || (o.boldFirst && j === 0), align: j === 0 || (o.left || []).includes(j) ? 'left' : 'center', valign: 'middle', ...(cell.options || {}) } };
  }));
  s.addTable([head, ...body], { x: box.x, y: box.y, w: box.w, colW: o.colW, rowH: o.rowH || 0.32, fontFace: FB, border: { type: 'solid', pt: 0.5, color: C.line }, margin: [0.02, 0.08, 0.02, 0.08] });
}
const da = (b, t1 = 'DA', t0 = 'NU') => (b === undefined ? { text: '—', options: { color: C.mute } } : { text: b ? t1 : t0, options: { bold: true, color: b ? C.green : C.red } });

// ---------------------------------------------------------------- slide-uri
const SECT = [];
const SLIDES = [];
let sectiuneCurenta = '';
function sectiune(nr, titlu) { pres.addSection({ title: `${nr}. ${titlu}` }); sectiuneCurenta = { nr, titlu }; SECT.push({ nr, titlu, start: SLIDES.length + 1 }); }
// urm(): sursele citite în argumentele unui helper (evaluate înainte ca slide-ul să existe) merg pe slide-ul următor.
function urm() { CUR = { pending: true, src: new Set(), lipsa: [] }; }
// fel: aspectul slide-ului; două slide-uri consecutive cu același fel (în afară de „altul”) se leagă cu Morph.
function nou(tip, fel = 'altul') {
  const s = pres.addSlide({ sectionTitle: sectiuneCurenta ? `${sectiuneCurenta.nr}. ${sectiuneCurenta.titlu}` : undefined });
  s.background = { color: C.bg };
  const prev = CUR && CUR.pending ? CUR : null;
  CUR = { s, tip, fel, src: new Set(), lipsa: [], sect: sectiuneCurenta, video: [], media: [] };
  if (prev) { prev.src.forEach(x => CUR.src.add(x)); CUR.lipsa.push(...prev.lipsa); }
  SLIDES.push(CUR);
  return s;
}
// Slide de conținut: eticheta secțiunii, titlul (aceeași poziție peste tot, pentru Morph).
function continut(titlu, eticheta, fel) {
  const s = nou('continut', fel);
  const sec = sectiuneCurenta;
  s.addText(`${String(sec.nr).padStart(2, '0')}  ·  ${(eticheta || sec.titlu).toUpperCase()}`, { x: MX, y: 0.36, w: 9, h: 0.28, fontFace: FB, fontSize: 10.5, bold: true, color: C.cyan, charSpacing: 2.5, margin: 0, objectName: 'Eticheta' });
  s.addText(rich(titlu), { x: MX, y: 0.66, w: W - 2 * MX, h: 0.72, fontFace: FH, fontSize: 30, color: C.white, margin: 0, valign: 'top', objectName: 'Titlu', fit: 'shrink' });
  return s;
}
function note(s, t) { const sl = SLIDES.find(x => x.s === s); s.addNotes([t, ...((sl && sl.media) || [])].join(' ')); }
// Slide de separare: randare pe tot slide-ul, banda de jos cu numărul și titlul secțiunii.
function separator(nr, titlu, sub, key, o = {}) {
  sectiune(nr, titlu);
  const s = nou('separator');
  if (o.imagine) fundalHD(s, o.imagine, { x: 0, y: 0, w: W, h: H }, o);
  else {
    shot(s, key, { x: 0, y: 0, w: W, h: H });
    const rv = VIDEO_VALID.has(key) ? rezolutie(rd(SHOT[key][0])) : null, ri = exists(SHOT[key][1]) ? pngSize(rd(SHOT[key][1])) : null;
    const hMax = Math.max(rv ? rv.h : 0, ri ? ri.h : 0);
    if (hMax && hMax < 1000) AVERT_HD.push(`${key} (${hMax} px; clipul ${SHOT[key][0]} nu are încă 1080 p)`);
  }
  const dy = o.scara ? -0.42 : 0;                           // cu nota de scară, banda de jos urcă pentru încă două rânduri
  scrim(s, 'jos', { x: 0, y: 3.9 + dy, w: W, h: H - 3.9 - dy });
  scrim(s, 'stanga', { x: 0, y: 4.6 + dy, w: 7.5, h: H - 4.6 - dy });
  s.addText(String(nr).padStart(2, '0'), { x: MX - 0.05, y: 5.05 + dy, w: 1.9, h: 1.35, fontFace: FH, fontSize: 88, color: C.cyan, margin: 0, valign: 'bottom', objectName: 'Numar sectiune' });
  s.addShape(pres.shapes.RECTANGLE, { x: 2.42, y: 5.32 + dy, w: 0.03, h: 1.55 - dy, fill: { color: C.cyanDim }, line: { color: C.cyanDim, width: 0 } });
  s.addText(titlu, { x: 2.62, y: 5.18 + dy, w: 10.1, h: 0.66, fontFace: FH, fontSize: 34, color: C.white, margin: 0, valign: 'bottom', objectName: 'Titlu' });
  s.addText(rich(sub), { x: 2.62, y: 5.9 + dy, w: 10.1, h: 0.5, fontFace: FB, fontSize: 14, color: C.soft, margin: 0, valign: 'top' });
  s.addText([{ text: 'Prezintă: ', options: { color: C.mute } }, { text: PH, options: { color: C.amber, bold: true } }], { x: 2.62, y: 6.45 + dy, w: 6, h: 0.32, fontFace: FB, fontSize: 13, margin: 0 });
  if (o.scara) s.addText(rich(o.scara), { x: 2.62, y: 6.42, w: 10.3, h: 0.6, fontFace: FB, fontSize: 11, color: C.soft, margin: 0, valign: 'top' });
  if (o.credit) CUR.caroserie = true;
  if (o.credit) s.addText(CREDIT_MASINA, { x: 2.62, y: 7.1, w: W - 2.62 - 1.6, h: 0.24, fontFace: FB, fontSize: 8, color: C.mute, margin: 0, align: 'left', valign: 'middle' });
  return s;
}
// Nota despre scara pachetului din scenele cu caroseria X290 (cotele: media/blender/README.md și design/grup-propulsie).
// „§PLATFORMA§” se înlocuiește la scriere cu numărul slide-ului cu platforma proiectului (separatorul secțiunii 7).
function notaScara() {
  const sc = SCARA_PACHET(), a1 = AMPATAMENT_X290(), a2 = AMPATAMENT_EL(), pod = PODEA_X290(), lp = LUNGIME_PACHET();
  return `Caroseria 3D disponibilă este X290 cu motor termic (ampatament ${f(a1)} mm, ~${f(pod, 2)} m de podea între punți în model); `
    + `pachetul de ${f(op(x => x / 1000, lp), 2)} m al proiectului a fost scalat cu ${f(sc, 2)} numai în această scenă. `
    + `Pe platforma proiectului (ampatament ${f(a2)} mm, slide-ul §PLATFORMA§) pachetul este la scara 1:1.`;
}

// ================================================================== 1. DATE DE IDENTIFICARE
sectiune(1, 'Date de identificare');
{ // Titlul
  const s = nou('titlu');
  CUR.caroserie = true;
  fundalHD(s, 'media/blender/previews/cheie_1_vopsea.png', { x: 0, y: 0, w: W, h: H }, { video: SHOT.masina_turnanta[0], t: 0 });
  scrim(s, 'jos', { x: 0, y: 3.7, w: W, h: H - 3.7 });
  scrim(s, 'antet', { x: 0, y: 0, w: W, h: 1.15 });          // banda de sus acoperă barele de lumină ale tunelului
  s.addText('UNSTPB  ·  CONCEPȚIA ASISTATĂ DE CALCULATOR A ACȚIONĂRILOR ELECTRICE (CCA)  ·  PROIECT', { x: MX, y: 0.2, w: 11, h: 0.3, fontFace: FB, fontSize: 10.5, bold: true, color: C.cyan, charSpacing: 2.5, margin: 0 });
  s.addText('Propulsie electrică cu trei motoare PMSM', { x: MX, y: 5.2, w: 12, h: 0.8, fontFace: FH, fontSize: 42, color: C.white, margin: 0, valign: 'bottom', objectName: 'Titlu' });
  const nM = N(E3, 'tema.N'), kr = N(E3, 'tema.k_rd'), fp = N(E4, 'invertor.f_pwm'), nf = N(E4, 'dcdc.N_faze'), ud = N(E4, 'dcdc.U_dc');
  s.addText(rich(`${f(nM)} × ${T(MOT, 'nume')} cu flux axial · reductor planetar 1:${f(kr)} · invertoare SiC la ${f(fp / 1000)} kHz · DC-DC cu ${f(nf)} faze la ${f(ud)} V · baterie ${T(CEL, 'nume').replace('INR-21700-', '')} ${V(E2, 'medie.baterie.Ns', 0)}s${V(E2, 'medie.baterie.Np', 0)}p`),
    { x: MX, y: 6.05, w: 12.1, h: 0.4, fontFace: FB, fontSize: 15, color: C.soft, margin: 0 });
  s.addText([{ text: 'Studenți: ', options: { color: C.mute } }, { text: `${PH} · ${PH} · ${PH} · ${PH}`, options: { color: C.amber, bold: true } },
    { text: '     Coordonator: ', options: { color: C.mute } }, { text: '[Titlu Nume Prenume]', options: { color: C.amber, bold: true } }],
  { x: MX, y: 6.55, w: 12.1, h: 0.32, fontFace: FB, fontSize: 13, margin: 0 });
  s.addText(CREDIT_MASINA, { x: MX, y: 7.1, w: 12.1, h: 0.22, fontFace: FB, fontSize: 8, color: C.dim, margin: 0 });
  note(s, `Deschiderea. Prezentăm sistemul de propulsie electrică al unui automobil de performanță de tipul AMG GT 4 uși: trei motoare YASA YM720, mașini sincrone cu magneți permanenți și flux axial, unul pe puntea față și două pe puntea spate, fiecare cu reductor planetar 1:${f(kr)} și invertor SiC propriu la ${f(fp / 1000)} kHz. Bateria de ${V(E2, 'medie.baterie.W_real_kWh', 1)} kWh este legată de circuitul intermediar de ${f(ud)} V printr-un convertor DC-DC cu ${f(nf)} faze intercalate. Motorul este modelat numai ca PMSM: modelul d-q, slăbirea câmpului și harta de pierderi. Imaginea este o randare Blender a proiectului; caroseria 3D este modelul X290 de ZapupaNekra (Sketchfab, licență CC BY 4.0), grupul de propulsie este modelat de noi. Completați numele studenților și al coordonatorului.`);
}
{ // Date de identificare
  const s = continut('Date de identificare');
  const rows = [
    ['Universitatea', 'Universitatea Națională de Știință și Tehnologie POLITEHNICA București (UNSTPB)'],
    ['Facultatea', '[Facultatea]'],
    ['Disciplina', 'Concepția Asistată de Calculator a Acționărilor Electrice (CCA) — proiect'],
    ['Coordonator', '[Titlu Nume Prenume]'],
    ['Studenți', `${PH}, grupa [...]   ·   ${PH}, grupa [...]   ·   ${PH}, grupa [...]   ·   ${PH}, grupa [...]`],
    ['An universitar', '[20.. – 20..]'],
  ];
  rows.forEach((r, i) => {
    const y = 1.75 + i * 0.66;
    s.addShape(pres.shapes.LINE, { x: MX, y: y + 0.6, w: W - 2 * MX, h: 0, line: { color: C.line, width: 0.75 } });
    s.addText(r[0].toUpperCase(), { x: MX, y, w: 2.6, h: 0.55, fontFace: FB, fontSize: 11, bold: true, color: C.mute, charSpacing: 2, margin: 0, valign: 'middle' });
    s.addText(r[1], { x: MX + 2.7, y, w: W - 2 * MX - 2.7, h: 0.55, fontFace: FB, fontSize: 17, color: r[1].includes('[') ? C.amber : C.text, margin: 0, valign: 'middle' });
  });
  txt(s, `Tema: sistem de propulsie electrică pentru vehiculul mediu al documentării, cu vehiculul de referință AMG GT 4 uși electric (ampatament ${f(AMPATAMENT_EL())} mm).`,
    { x: MX, y: 5.85, w: W - 2 * MX, h: 0.6 }, { fontSize: 14, color: C.soft });
  note(s, 'Datele de identificare cerute de P12. Câmpurile între paranteze drepte se completează: facultatea, coordonatorul, numele și grupele studenților, anul universitar. Fiecare student prezintă una sau două secțiuni, aproximativ 5 minute; împărțirea este pe slide-ul următor.');
}
const AGENDA = continut('Structura prezentării');

// ================================================================== 2. TEMA DE PROIECTARE
{
  urm();
  const s = separator(2, 'Tema de proiectare', 'Ce trebuie să poată face vehiculul și ce cere asta de la motoare, reductor și baterie', 'masina_turnanta', { credit: true });
  note(s, 'Secțiunea 2: tema de proiectare. Pornim de la cerințele vehiculului (viteză maximă, accelerare, autonomie) și ajungem la caracteristicile cerute mașinii electrice, reductorului și bateriei. Imaginea: caroseria X290 în studioul-tunel (model 3D ZapupaNekra, CC BY 4.0).');
}
{ // Cerințele vehiculului — numere mari
  const s = continut('Să se proiecteze propulsia electrică a unui vehicul cu:');
  const items = [
    [V(E2, 'medie.date.M', 1), 'kg', 'masa vehiculului mediu (10 vehicule de serie)', C.text],
    [V(E2, 'medie.date.vmax', 1, 3.6), 'km/h', 'viteza maximă', C.cyan],
    [V(E2, 'medie.p2.ta', 2), 's', 'accelerare 0–100 km/h (limitată de aderență, µ_a = ' + V(E2, 'constante.mu_a', 1) + ')', C.cyan],
    [V(E2, 'medie.p2.P_max', 1, 1e-3), 'kW', 'P_max la axul mașinii electrice (accelerare)', C.amber],
    [V(E2, 'medie.p2.P_nom', 1, 1e-3), 'kW', 'P_n la axul mașinii electrice (la v_max)', C.amber],
    [V(E2, 'medie.date.autonomie', 1, 1e-3), 'km', 'autonomie pe ciclul P3 (50 km/h constant)', C.green],
    [V(E2, 'medie.p3.Wbat_kWh', 1), 'kWh', 'energie necesară în baterie (η = ' + V(E2, 'constante.eta', 1) + ')', C.green],
    [V(E2, 'constante.rezerva', 0, 100), '%', 'rezervă de energie la finalul ciclului P3', C.magenta],
  ];
  items.forEach((it, i) => mare(s, MX + (i % 4) * 3.07, 2.0 + Math.floor(i / 4) * 2.05, 2.9, it[0], it[1], it[2], it[3], 48));
  s.addShape(pres.shapes.LINE, { x: MX, y: 6.5, w: W - 2 * MX, h: 0, line: { color: C.line, width: 0.75 } });
  txt(s, `Vehiculul mediu: P_doc = ${V(E2, 'medie.date.P_doc', 1, 1e-3)} kW, C_x = ${V(E2, 'medie.date.Cx', 4)}, S = ${V(E2, 'medie.date.S', 2)} m², r = ${V(E2, 'constante.r', 2)} m · ipotezele cursului: ρ = ${V(E2, 'constante.rho', 3)} kg/m³, f = ${V(E2, 'constante.mu_f', 3)}`,
    { x: MX, y: 6.58, w: W - 2 * MX, h: 0.35 }, { fontSize: 12, color: C.mute });
  note(s, `Tema, în forma cerută de P12, este dată de vehiculul mediu al celor zece vehicule de serie documentate: ${V(E2, 'medie.date.M', 1)} kg, viteză maximă ${V(E2, 'medie.date.vmax', 1, 3.6)} km/h. Cu aderența µ_a = ${V(E2, 'constante.mu_a', 1)} accelerarea 0–100 km/h nu poate coborî sub ${V(E2, 'medie.p2.ta', 2)} s; de aici puterea maximă la ax de ${V(E2, 'medie.p2.P_max', 1, 1e-3)} kW. Puterea nominală, ${V(E2, 'medie.p2.P_nom', 1, 1e-3)} kW, vine din viteza maximă. Ciclul P3 de ${V(E2, 'medie.date.autonomie', 1, 1e-3)} km la 50 km/h, cu randament global ${V(E2, 'constante.eta', 1)} și rezervă ${V(E2, 'constante.rezerva', 0, 100)} %, cere ${V(E2, 'medie.p3.Wbat_kWh', 1)} kWh în baterie. Toate cifrele sunt citite din etapa2-calcule/rezultate/rezultate_python.json.`);
}
{ // Tema P4: caracteristicile cerute
  const s = continut('Tema P4: mașina electrică, reductorul, bateria');
  const nM = N(E3, 'tema.N');
  s.addText(rich(`1. PMSM — ${f(nM)} × ${T(MOT, 'nume')} (${T(MOT, 'dispunere')})`), { x: MX, y: 1.6, w: 6.8, h: 0.34, fontFace: FB, fontSize: 14, bold: true, color: C.cyan, margin: 0 });
  tabel(s, ['Mărime', 'Pe motor', `Sistem (${f(nM)} motoare)`], [
    ['P_n — putere nominală', V(MOT, 'P_n_kW', 0) + ' kW', f(op((a, b) => a * b, nM, N(MOT, 'P_n_kW'))) + ' kW'],
    ['P_max — putere maximă (' + V(MOT, 'durata_varf_s', 0) + ' s)', V(MOT, 'P_max_kW', 0) + ' kW', f(op((a, b) => a * b, nM, N(MOT, 'P_max_kW'))) + ' kW'],
    ['M_n — cuplu nominal', V(MOT, 'M_n_Nm', 0) + ' N·m', f(op((a, b) => a * b, nM, N(MOT, 'M_n_Nm'))) + ' N·m'],
    ['M_max — cuplu maxim', V(MOT, 'M_max_Nm', 0) + ' N·m', f(op((a, b) => a * b, nM, N(MOT, 'M_max_Nm'))) + ' N·m'],
    ['n_n = P_n/M_n / n_max — turații', `${V(E3, 'tema.ME_n_n', 0)} / ${V(MOT, 'n_max_rpm', 0)} rot/min`, 'aceleași'],
    ['U_dc — tensiunea circuitului intermediar', V(E3, 'tema.ME_U_dc', 0) + ' V', 'comună'],
    ['I_n — curent de fază (vârf / RMS)', `${V(E3, 'tema.ME_I_n', 1)} / ${V(E3, 'tema.ME_I_n_rms', 1)} A`, '—'],
    ['I_max — curent de fază (vârf / RMS)', `${V(E3, 'tema.ME_I_max', 1)} / ${V(E3, 'tema.ME_I_max_rms', 1)} A`, '—'],
  ], { x: MX, y: 2.0, w: 6.8 }, { colW: [3.3, 1.9, 1.6], rowH: 0.42, size: 13, left: [0] });
  s.addText('2. Reductor  ·  3. Baterie', { x: 7.75, y: 1.6, w: 5, h: 0.34, fontFace: FB, fontSize: 14, bold: true, color: C.cyan, margin: 0 });
  tabel(s, ['Mărime', 'Valoare'], [
    ['k_rd = n_motor / n_roată', `${V(E3, 'tema.k_rd', 0)} (i = 1 + Z_coroană/Z_soare = ${V(FOR, 'reductor.i', 0)})`],
    ['energie necesară / instalată', `${V(E3, 'tema.W_bat_nec', 1, 1 / 3.6e6)} / ${V(E3, 'tema.W_bat_inst', 1, 1 / 3.6e6)} kWh`],
    ['configurație', `${V(E2, 'medie.baterie.Ns', 0)}s${V(E2, 'medie.baterie.Np', 0)}p, ${V(E2, 'medie.baterie.N', 0)} celule`],
  ], { x: 7.75, y: 2.0, w: 4.95 }, { colW: [2.55, 2.4], rowH: 0.42, size: 13, left: [0] });
  s.addText('Vehiculul de propulsat (la roți)', { x: 7.75, y: 3.85, w: 5, h: 0.34, fontFace: FB, fontSize: 14, bold: true, color: C.cyan, margin: 0 });
  tabel(s, ['Mărime', 'Valoare'], [
    ['putere / cuplu la v_max', `${V(E3, 'tema.P_rn', 1, 1e-3)} kW / ${V(E3, 'tema.M_rn', 0)} N·m`],
    ['putere / cuplu maxim (aderență)', `${V(E3, 'tema.P_rmax', 1, 1e-3)} kW / ${V(E3, 'tema.M_rmax', 0)} N·m`],
    ['turația roții la v_max', `${V(E3, 'tema.n_rn', 0)} rot/min`],
  ], { x: 7.75, y: 4.25, w: 4.95 }, { colW: [2.55, 2.4], rowH: 0.42, size: 13, left: [0] });
  txt(s, `Puterea pe motor este limitată la ${V(E3, 'tema.P_lim_motor', 1, 1e-3)} kW de aderență: ${f(nM)} × ${V(E3, 'tema.P_lim_motor', 1, 1e-3)} kW = ${V(E2, 'medie.p2.P_max', 1, 1e-3)} kW la axe.`,
    { x: MX, y: 6.0, w: 12.1, h: 0.5 }, { fontSize: 13, color: C.mute });
  note(s, `Tema P4. Caracteristicile PMSM sunt cele din catalogul ${T(MOT, 'nume')}, pe motor și pentru cele ${f(nM)} motoare. Curenții sunt valori de vârf ale curentului de fază, ca în modelul d-q și în blocul PMSM din Simscape; I_max = M_max/K_t = ${V(E3, 'tema.ME_I_max', 1)} A. Reductorul are raportul ${V(E3, 'tema.k_rd', 0)}:1, ales din turația maximă a motorului și viteza maximă. Bateria ${V(E2, 'medie.baterie.Ns', 0)}s${V(E2, 'medie.baterie.Np', 0)}p acoperă energia necesară. Mărimile vehiculului sunt la roți: cele nominale la viteza maximă, cele maxime la accelerarea limitată de aderență.`);
}

// ================================================================== 3. DOCUMENTARE
{
  urm();
  const s = separator(3, 'Documentarea tehnică preparatorie', 'P1–P3 · zece vehicule de serie, forțele rezistente, aderența, puterea și energia', 'xray_reveal', { credit: true, scara: notaScara() });
  note(s, `Secțiunea 3: documentarea. Animația arată mașina în regim X-ray, cu grupul de propulsie al proiectului montat. Observație de onestitate: ${notaScara()} Scalarea este o limită a modelului 3D al caroseriei disponibile, nu a dimensionării pachetului. Pe platforma proiectului, cu ampatamentul de ${f(AMPATAMENT_EL())} mm, între anvelope rămân ${f(dinText('design/grup-propulsie/model.mjs', /rămân ([\d\s ]+) mm la înălțimea capacului/))} mm la înălțimea capacului, deci pachetul de ${f(LUNGIME_PACHET())} mm are loc la 1:1 (design/grup-propulsie/model.mjs). Nu afirmăm cum ar arăta pe caroseria electrică reală: nu avem modelul ei 3D.`);
}
{ // Vehiculele documentate
  const s = continut('Zece vehicule de serie → vehiculul mediu', 'Documentarea tehnică · P1');
  CUR.src.add(VEH_REL);
  // Coloanele arată exact mărimile mediate de etapa2-calcule/python/calcule_p2_p3.py: autonomia = (min + max)/2, mediată
  // numai pe ciclurile WLTP (CLTC exclus); 0–100 mediu = 100 km/h / media accelerațiilor v_acc/t_acc.
  const nm = n => n.replace(' 4MATIC+ 4-Door Coupé', ' electric 2026').replace(' (Weissach)', '').replace('GranTurismo ', 'GT ');
  const dz = x => f(x, Number.isInteger(x) ? 0 : 1);
  const alt = VEH.filter(v => v.v_acc_kmh !== 100);
  const rows = VEH.map(v => [nm(v.vehicul), f(v.P_max_kW), f(v.v_max_kmh), f(v.t_acc_s, 2) + (v.v_acc_kmh !== 100 ? ' *' : ''), f(v.masa_kg), f(v.baterie_kWh, 1),
    v.ciclu === 'WLTP' ? dz((v.autonomie_min_km + v.autonomie_max_km) / 2) : { text: `${v.ciclu}, exclus`, options: { color: C.dim } }]);
  rows.push(['Vehiculul mediu', V(E2, 'medie.date.P_doc', 1, 1e-3), V(E2, 'medie.date.vmax', 1, 3.6), V(E2, 'medie.p2.ta_doc', 2), V(E2, 'medie.date.M', 1), V(E2, 'medie.p3.W_bat_doc_kWh', 1), V(E2, 'medie.date.autonomie', 1, 1e-3)]);
  // Control: aceleași reguli recalculate din CSV trebuie să dea valorile din rezultate_python.json.
  const wl = VEH.filter(v => v.ciclu === 'WLTP').map(v => (v.autonomie_min_km + v.autonomie_max_km) / 2);
  const aMed = VEH.reduce((a, v) => a + v.v_acc_kmh / 3.6 / v.t_acc_s, 0) / VEH.length;
  const chk = [[wl.reduce((a, b) => a + b, 0) / wl.length, op(x => x / 1000, N(E2, 'medie.date.autonomie')), 'autonomia medie'], [100 / 3.6 / aMed, N(E2, 'medie.p2.ta_doc'), '0–100 mediu']];
  chk.forEach(([a, b, t]) => { if (!def(b) || Math.abs(a - b) > 1e-6 * Math.max(1, b)) console.log(`ATENȚIE slide documentare: ${t} recalculat din CSV (${a}) ≠ rezultate_python.json (${b}).`); });
  tabel(s, ['Vehicul', 'P [kW]', 'v_max [km/h]', '0–100 [s]', 'masă [kg]', 'baterie [kWh]', 'autonomie [km]'], rows,
    { x: MX, y: 1.6, w: 8.55 }, { colW: [2.75, 0.7, 0.95, 0.8, 0.85, 1.1, 1.4], rowH: 0.37, size: 12, hi: rows.length - 1 });
  mare(s, 9.5, 1.7, 3.25, V(E2, 'medie.date.P_doc', 1, 1e-3), 'kW', 'putere declarată, media', C.amber, 44);
  mare(s, 9.5, 3.3, 3.25, V(E2, 'medie.p2.ta_doc', 2), 's', '0–100 km/h din media accelerațiilor declarate', C.cyan, 44);
  mare(s, 9.5, 4.9, 3.25, V(E2, 'medie.p3.W_bat_doc_kWh', 1), 'kWh', 'baterie, media', C.green, 44);
  txt(s, [`Autonomie = (min + max)/2 declarat; media numai pe ciclul WLTP (CLTC exclus, mai optimist). 0–100 mediu = 100 km/h / media accelerațiilor v_acc/t_acc`,
    alt.map(v => `; * ${nm(v.vehicul).split(' ')[0]}: 0–${f(v.v_acc_kmh, 1)} km/h`).join(''), '.'].join(''),
  { x: MX, y: 6.2, w: 12.1, h: 0.3 }, { fontSize: 11, color: C.mute });
  txt(s, `Vehiculul de referință este noul AMG GT 4 uși electric (2026; ampatament ${f(AMPATAMENT_EL())} mm, ${V(E2, 'gt63.date.M', 0)} kg, ${V(E2, 'gt63.date.P_doc', 0, 1e-3)} kW), nu X290-ul cu motor termic al randărilor 3D.`,
    { x: MX, y: 6.52, w: 12.1, h: 0.3 }, { fontSize: 11, color: C.mute });
  note(s, `Registrul P1 cu zece automobile electrice de performanță de la zece producători. Pentru dimensionare folosim vehiculul mediu: ${V(E2, 'medie.date.P_doc', 1, 1e-3)} kW declarați, ${V(E2, 'medie.date.vmax', 1, 3.6)} km/h, ${V(E2, 'medie.date.M', 1)} kg, baterie de ${V(E2, 'medie.p3.W_bat_doc_kWh', 1)} kWh. Accelerarea declarată, în medie ${V(E2, 'medie.p2.ta_doc', 2)} s pentru 0–100 km/h, va fi verificată pe slide-urile următoare cu aderența. Datele: etapa2-calcule/date/date_documentare.csv.`);
}
function slideClip(titlu, eticheta, clipName, stats, extra, notes) {
  const s = continut(titlu, eticheta, 'media');
  stats.forEach((st, i) => mare(s, MX, 1.62 + i * 1.33, 4.3, st[0], st[1], st[2], st[3] || C.cyan, st[4] || 40));
  clip(s, clipName, { x: 5.25, y: 1.62, w: 7.46, h: 4.2 });
  if (extra) txt(s, extra, { x: 5.25, y: 6.3, w: 7.46, h: 0.6 }, { fontSize: 13, color: C.soft });
  note(s, notes);
  return s;
}
urm(); slideClip('Rezistența aerului crește cu pătratul vitezei', 'Documentarea tehnică · P2', 'Aer', [
  [V(FOR, 'aer.Fra_50', 0), 'N', 'F_ra la 50 km/h'],
  [V(FOR, 'aer.Fra_100', 0), 'N', 'F_ra la 100 km/h'],
  [V(FOR, 'aer.Fra_vmax', 0), 'N', `F_ra la ${V(FOR, 'aer.vmax_kmh', 1)} km/h`, C.magenta],
  [V(FOR, 'aer.P_aer_vmax', 0, 1e-3), 'kW', 'numai pentru aer, la v_max', C.amber],
], `F_ra = ½·ρ·S·C_x·v² — de aceea viteza maximă dimensionează puterea nominală, P_n = ${V(E2, 'medie.p2.P_nom', 1, 1e-3)} kW.`,
`Forța de rezistență a aerului, cu ρ = ${V(FOR, 'constante.rho', 3)} kg/m³, S = ${V(FOR, 'vehicul.S', 2)} m² și C_x = ${V(FOR, 'vehicul.Cx', 4)}. La 50 km/h sunt doar ${V(FOR, 'aer.Fra_50', 0)} N; la viteza maximă de ${V(FOR, 'aer.vmax_kmh', 1)} km/h sunt ${V(FOR, 'aer.Fra_vmax', 0)} N, adică de ${V(FOR, 'aer.raport_vmax_50', 0)} de ori mai mult, iar puterea consumată numai de aer este ${V(FOR, 'aer.P_aer_vmax', 0, 1e-3)} kW. Cifrele din animație vin din același fișier, media/formule/src/date.json.`);
urm(); slideClip('Aderența, nu motorul, limitează accelerarea', 'Documentarea tehnică · P2', 'Aderenta', [
  [V(E2, 'medie.p2.Fa', 0), 'N', `F_a = µ_a·M·g, µ_a = ${V(E2, 'constante.mu_a', 1)}`, C.amber],
  [V(E2, 'medie.p2.a', 2), 'm/s²', 'accelerația maximă transmisibilă'],
  [V(E2, 'medie.p2.ta', 2), 's', `0–100 km/h (declarat: ${V(E2, 'medie.p2.ta_doc', 2)} s)`],
  [V(E2, 'medie.p2.mu_necesar', 2), '', `µ necesar pentru valoarea declarată (GT 63: ${V(E2, 'gt63.p2.mu_necesar', 2)})`, C.magenta],
], `Fără limita de aderență ar trebui ${V(E2, 'medie.p2.Pax_fara_aderenta', 0, 1e-3)} kW la ax; cu ea ajung ${V(E2, 'medie.p2.P_max', 1, 1e-3)} kW.`,
`Forța de tracțiune nu poate depăși forța de aderență µ_a·M·g = ${V(E2, 'medie.p2.Fa', 0)} N. Rezultă o accelerație de cel mult ${V(E2, 'medie.p2.a', 2)} m/s² și 0–100 km/h în ${V(E2, 'medie.p2.ta', 2)} s. Valoarea declarată de producători, ${V(E2, 'medie.p2.ta_doc', 2)} s, ar cere µ ≈ ${V(E2, 'medie.p2.mu_necesar', 2)}, posibil doar cu anvelope de performanță pe asfalt pregătit. Consecința pentru dimensionare: puterea maximă utilă la ax este ${V(E2, 'medie.p2.P_max', 1, 1e-3)} kW, nu ${V(E2, 'medie.p2.Pax_fara_aderenta', 0, 1e-3)} kW.`);
urm(); slideClip('Puterea la axul mașinii electrice', 'Documentarea tehnică · P2', 'Tractiune', [
  [V(E2, 'medie.p2.Ft', 0), 'N', 'F_t la accelerare (limita de aderență)'],
  [V(E2, 'medie.p2.P_max', 1, 1e-3), 'kW', 'P_max la ax, la 100 km/h', C.amber, 46],
  [V(E2, 'medie.p2.Ft_vmax', 0), 'N', 'F_t la viteza maximă (a = 0)'],
  [V(E2, 'medie.p2.P_nom', 1, 1e-3), 'kW', 'P_n la ax, la v_max', C.amber, 46],
], `F_t = F_ra + F_f + M·a + M·g·sin α;  P = F_t·v / η_rd, cu η_rd = ${V(FOR, 'tractiune.eta_rd', 2)}.`,
`Bilanțul forțelor la roată (P2): rezistența aerului, rezistența la rulare, forța de inerție și componenta greutății pe pantă. La accelerare domină forța de inerție, limitată de aderență la ${V(E2, 'medie.p2.Ft', 0)} N; la 100 km/h asta înseamnă ${V(E2, 'medie.p2.P_max', 1, 1e-3)} kW la axul mașinii electrice. La viteza maximă accelerația este zero și rămân aerul și rularea: ${V(E2, 'medie.p2.Ft_vmax', 0)} N și ${V(E2, 'medie.p2.P_nom', 1, 1e-3)} kW. Acestea sunt cele două puteri ale temei.`);
urm(); slideClip('Energia și bateria: 190 de celule în serie, 31 în paralel', 'Documentarea tehnică · P3', 'Baterie', [
  [V(E2, 'medie.p3.Wbat_kWh', 1), 'kWh', 'energie necesară (ciclul P3, rezervă 30 %)', C.green],
  [`${V(E2, 'medie.baterie.Ns', 0)}s${V(E2, 'medie.baterie.Np', 0)}p`, '', `${V(E2, 'medie.baterie.N', 0)} celule ${T(CEL, 'nume').replace('INR-21700-', '')}`, C.cyan],
  [V(E2, 'medie.baterie.W_real_kWh', 1), 'kWh', `instalat · ${V(E2, 'medie.baterie.U_min', 0)}–${V(E2, 'medie.baterie.U_max', 0)} V`, C.green],
  [V(E2, 'medie.baterie.I_celula', 1), 'A', `pe celulă la P_max și U_min (limita: ${V(CEL, 'I_max_cont', 0)} A)`, C.amber],
], `N_s = ⌊${V(FOR, 'baterie.U_admis', 0)} V / ${V(CEL, 'U_max', 1)} V⌋ = ${V(E2, 'medie.baterie.Ns', 0)};  N_p = ⌈${V(E2, 'medie.baterie.N_min', 0)} / ${V(E2, 'medie.baterie.Ns', 0)}⌉ = ${V(E2, 'medie.baterie.Np', 0)}.`,
`Energia ciclului P3 (accelerare la 50 km/h, palier pe toată autonomia, frânare), împărțită la randamentul global ${V(E2, 'constante.eta', 1)} și cu rezerva de ${V(E2, 'constante.rezerva', 0, 100)} %, dă ${V(E2, 'medie.p3.Wbat_kWh', 1)} kWh. Celula aleasă este ${T(CEL, 'nume')}: ${V(CEL, 'U_nom', 1)} V, ${V(CEL, 'Cap_Ah', 1)} Ah, ${V(CEL, 'I_max_cont', 0)} A continuu. Cel mult ${V(E2, 'medie.baterie.Ns', 0)} celule în serie rămân sub ${V(FOR, 'baterie.U_admis', 0)} V la ${V(CEL, 'U_max', 1)} V pe celulă; ${V(E2, 'medie.baterie.Np', 0)} ramuri în paralel dau ${V(E2, 'medie.baterie.W_real_kWh', 1)} kWh. La puterea maximă și tensiunea minimă fiecare celulă dă ${V(E2, 'medie.baterie.I_celula', 1)} A, sub limita fișei. De ce 800 V: la puterea electrică maximă, ${V(FOR, 'baterie.P_el_max', 0, 1e-3)} kW, pachetul ${V(FOR, 'baterie.Ns', 0)}s${V(FOR, 'baterie.Np', 0)}p (${V(FOR, 'baterie.U_nom', 0)} V nominal) dă ${V(FOR, 'baterie.I_bat', 0)} A, iar rezistența lui, ${V(FOR, 'baterie.Ns', 0)} × ${V(FOR, 'baterie.R_cel_mOhm', 1)} mΩ / ${V(FOR, 'baterie.Np', 0)} = ${V(FOR, 'baterie.R_pachet', 1, 1000)} mΩ, înseamnă ${V(FOR, 'baterie.P_J', 1, 1e-3)} kW pierduți în celule. Un pachet de ~400 V din aceleași ${V(FOR, 'baterie.N', 0)} celule (${V(FOR, 'baterie.v400.Ns', 0)}s${V(FOR, 'baterie.v400.Np', 0)}p, ${V(FOR, 'baterie.v400.U_nom', 0)} V nominal) ar avea rezistența de ${V(FOR, 'baterie.v400.raport_R', 0)} ori mai mică, ${V(FOR, 'baterie.v400.R_pachet', 1, 1000)} mΩ, și ar da ${V(FOR, 'baterie.v400.I_bat', 0)} A: în celule aceleași ${V(FOR, 'baterie.v400.P_J', 1, 1e-3)} kW, pentru că fiecare celulă duce același curent, ${V(FOR, 'baterie.v400.I_cel', 1)} A. Diferența este în conductoarele cu secțiune dată (cabluri, bare, conectoare): la curent de ${V(FOR, 'baterie.v400.raport_I', 0)} ori mai mare pierderile lor cresc de ${V(FOR, 'baterie.v400.raport_cupru', 0)} ori, sau secțiunea de cupru trebuie să crească de ${V(FOR, 'baterie.v400.raport_cupru', 0)} ori. Animația arată această comparație ca tabel.`);

// ================================================================== 4. ALEGEREA COMPONENTELOR
{
  urm();
  const s = separator(4, 'Alegerea principalelor componente', 'Motorul YM720, reductorul planetar, bateria P50B, convertoarele SiC', 'scheletul', { credit: true, scara: notaScara() });
  note(s, `Secțiunea 4: componentele. Caroseria a fost scoasă: rămân roțile, suspensia, cele trei unități de propulsie și pachetul de baterie. ${notaScara()}`);
}
function slideComponenta(titlu, key, stats, linii, notes, o = {}) {
  const s = continut(titlu, 'Alegerea componentelor', 'media');
  stats.forEach((st, i) => mare(s, MX, 1.62 + i * 1.33, 4.3, st[0], st[1], st[2], st[3] || C.cyan, 40));
  const box = { x: 5.25, y: 1.62, w: 7.46, h: 4.2 };
  if (o.imagine) imagine(s, o.imagine, box, 'cover'); else shot(s, key, box);
  s.addShape(pres.shapes.RECTANGLE, { ...box, fill: { type: 'none' }, line: { color: C.line, width: 0.75 } });
  if (linii) puncte(s, linii, { x: 5.25, y: 6.05, w: 7.46, h: 0.9 }, { size: 13, gap: 3 });
  note(s, notes);
  return s;
}
urm(); slideComponenta(`Motorul: ${T(MOT, 'nume')}, PMSM cu flux axial`, 'motor_explodat', [
  [`${V(MOT, 'P_max_kW', 0)} / ${V(MOT, 'P_n_kW', 0)}`, 'kW', `putere maximă (${V(MOT, 'durata_varf_s', 0)} s) / nominală`, C.amber],
  [`${V(MOT, 'M_max_Nm', 0)} / ${V(MOT, 'M_n_Nm', 0)}`, 'N·m', 'cuplu maxim / nominal', C.amber],
  [V(MOT, 'n_max_rpm', 0), 'rot/min', 'turația maximă'],
  [V(MOT, 'masa_kg', 0), 'kg', `masa unui motor (${V(E3, 'tema.N', 0)} motoare: ${T(MOT, 'dispunere')})`, C.text],
], [
  `Puterea folosită pe motor: ${V(E3, 'tema.P_lim_motor', 1, 1e-3)} kW (aderența), cuplul cerut: ${V(E3, 'tema.Mm_max_nec', 1)} N·m.`,
], `Motorul ales din catalog este ${T(MOT, 'nume')}: ${T(MOT, 'tip')}. Are ${V(MOT, 'P_max_kW', 0)} kW vârf timp de ${V(MOT, 'durata_varf_s', 0)} s, ${V(MOT, 'P_n_kW', 0)} kW continuu, ${V(MOT, 'M_max_Nm', 0)} N·m și ${V(MOT, 'n_max_rpm', 0)} rot/min, la doar ${V(MOT, 'masa_kg', 0)} kg. Trei motoare depășesc puterea cerută; de fapt aderența limitează puterea folosită la ${V(E3, 'tema.P_lim_motor', 1, 1e-3)} kW pe motor. Randarea arată motorul desfăcut: capacele, cei doi rotori cu magneți, statorul cu bobine concentrate, carcasa. Cotele vin din design/motor-ym720/model.mjs.`);
urm(); slideComponenta('Unitatea spate: YM720 + planetar 1:4 + invertor SiC', null, [
  [V(FOR, 'reductor.T_roata', 0), 'N·m', `la roată pe motor (${V(MOT, 'M_max_Nm', 0)} × ${V(E3, 'tema.k_rd', 0)} × ${V(E3, 'tema.eta_rd', 2)})`, C.amber],
  [V(E3, 'tema.M_roti_disp', 0), 'N·m', `la roți, ${V(E3, 'tema.N', 0)} motoare (necesar: ${V(E3, 'tema.M_rmax', 0)} N·m)`, C.amber],
  [V(E3, 'tema.n_m_vmax', 0), 'rot/min', `motorul la v_max (n_max = ${V(MOT, 'n_max_rpm', 0)})`],
  [V(E4, 'invertor.f_pwm', 0, 1e-3), 'kHz', `PWM, ${T(E4, 'invertor.modul').split(' (')[0]}`, C.cyan],
], [`Două unități spate și una față; fiecare cu invertorul ei trifazat SiC.`],
`Unitatea de propulsie spate: motorul YM720, reductorul planetar 1:${V(E3, 'tema.k_rd', 0)} și invertorul SiC cu trei module ${T(E4, 'invertor.modul')}. Pe motor, la roată ajung ${V(FOR, 'reductor.T_roata', 0)} N·m; cu trei motoare ${V(E3, 'tema.M_roti_disp', 0)} N·m, peste cei ${V(E3, 'tema.M_rmax', 0)} N·m ceruți de accelerarea la limita de aderență. La viteza maximă motorul se rotește cu ${V(E3, 'tema.n_m_vmax', 0)} rot/min, sub limita de ${V(MOT, 'n_max_rpm', 0)}.`,
{ imagine: 'media/blender/previews/unitate_spate_it3.png' });
urm(); slideClip('Reductorul planetar 1:4', 'Alegerea componentelor', 'Reductor', [
  [`1 + ${V(FOR, 'reductor.Zr', 0)}/${V(FOR, 'reductor.Zs', 0)} = ${V(FOR, 'reductor.i', 0)}`, '', `soare ${V(FOR, 'reductor.Zs', 0)}, ${V(FOR, 'reductor.sateliti', 0)} sateliți ${V(FOR, 'reductor.Zp', 0)}, coroană ${V(FOR, 'reductor.Zr', 0)} dinți`, C.cyan, 34],
  [V(FOR, 'reductor.n_m_vmax', 0), 'rot/min', 'motorul la viteza maximă'],
  [V(FOR, 'reductor.n_r_vmax', 0), 'rot/min', 'roata la viteza maximă'],
  [V(FOR, 'reductor.T_roata', 0), 'N·m', 'cuplul la roată pe motor', C.amber],
], `Raportul P2 preliminar (n_max = ${V(E2, 'constante.n_max', 0)} rot/min) era ${V(E2, 'medie.p2.k_rd', 2)}; motorul ales are ${V(MOT, 'n_max_rpm', 0)} rot/min, deci 1:${V(E3, 'tema.k_rd', 0)}.`,
`Reductorul este un planetar simplu: soarele pe arborele motorului, coroana fixă, port-sateliții la roată. Raportul este 1 + Z_coroană/Z_soare = 1 + ${V(FOR, 'reductor.Zr', 0)}/${V(FOR, 'reductor.Zs', 0)} = ${V(FOR, 'reductor.i', 0)}. La ${V(FOR, 'reductor.vmax_kmh', 1)} km/h roata are ${V(FOR, 'reductor.n_r_vmax', 0)} rot/min și motorul ${V(FOR, 'reductor.n_m_vmax', 0)} rot/min, sub ${V(MOT, 'n_max_rpm', 0)}. P2 presupusese o turație maximă de ${V(E2, 'constante.n_max', 0)} rot/min și obținuse raportul ${V(E2, 'medie.p2.k_rd', 2)}; cu motorul real raportul devine ${V(E3, 'tema.k_rd', 0)}.`);
urm(); slideComponenta(`Bateria: ${V(E2, 'medie.baterie.Ns', 0)}s${V(E2, 'medie.baterie.Np', 0)}p din celule ${T(CEL, 'nume').replace('INR-21700-', '')}`, 'pachet_explodat', [
  [V(E2, 'medie.baterie.W_real_kWh', 1), 'kWh', `${V(E2, 'medie.baterie.N', 0)} celule, ${V(E2, 'medie.baterie.Cap_Ah', 0)} Ah`, C.green],
  [`${V(E2, 'medie.baterie.U_min', 0)}–${V(E2, 'medie.baterie.U_max', 0)}`, 'V', `nominal ${V(E2, 'medie.baterie.U_nom', 0)} V; ridicat la ${V(E4, 'dcdc.U_dc', 0)} V de DC-DC`],
  [V(E2, 'medie.baterie.m_pachet', 0), 'kg', `pachet estimat (celule: ${V(E2, 'medie.baterie.m_celule', 0)} kg)`, C.text],
  [V(E4, 'dcdc.R_bat', 1, 1000), 'mΩ', `rezistența pachetului (${V(CEL, 'R_dc_mOhm', 1)} mΩ pe celulă)`, C.amber],
], ['19 module 10s31p, BMS, unitate de deconectare (contactoare, siguranță), răcire cu ulei.'],
`Pachetul are ${V(E2, 'medie.baterie.N', 0)} celule ${T(CEL, 'nume')} în configurația ${V(E2, 'medie.baterie.Ns', 0)}s${V(E2, 'medie.baterie.Np', 0)}p: ${V(E2, 'medie.baterie.W_real_kWh', 1)} kWh, ${V(E2, 'medie.baterie.Cap_Ah', 0)} Ah, între ${V(E2, 'medie.baterie.U_min', 0)} și ${V(E2, 'medie.baterie.U_max', 0)} V. Masa estimată a pachetului, ${V(E2, 'medie.baterie.m_pachet', 0)} kg, este sub limita de ${V(E2, 'medie.baterie.m_limita', 0)} kg din P3. ${VIDEO_OK.has('pachet_explodat') ? 'Animația arată' : 'Randarea arată'} pachetul desfăcut pe straturi, la scara 1:1.`);
{ // Convertoarele
  const s = continut('Convertoarele: DC-DC cu 4 faze, invertoare SiC, încărcător', 'Alegerea componentelor');
  const col = (x, titlu, acc, stats, linii) => {
    panou(s, x, 1.62, 3.95, 4.55, acc);
    s.addText(titlu, { x: x + 0.25, y: 1.75, w: 3.6, h: 0.34, fontFace: FB, fontSize: 15, bold: true, color: C.text, margin: 0 });
    stats.forEach((st, i) => mare(s, x + 0.25, 2.18 + i * 1.08, 3.6, st[0], st[1], st[2], acc, 32));
    if (linii) txt(s, linii, { x: x + 0.25, y: 5.45, w: 3.55, h: 0.65 }, { fontSize: 11, color: C.mute });
  };
  col(MX, `DC-DC bidirecțional, ${V(E4, 'dcdc.N_faze', 0)} faze`, C.cyan, [
    [V(E4, 'dcdc.f_s', 0, 1e-3), 'kHz', 'pe fază, intercalat'],
    [V(E4, 'dcdc.L', 1, 1e6), 'µH', `pe fază; C = ${V(E4, 'dcdc.C', 2, 1e3)} mF`],
    [V(E4, 'dcdc.eta_calc', 2, 100), '%', `randament; I_{bat,max} = ${V(E4, 'dcdc.I_bat_max', 0)} A`],
  ], `${V(E4, 'dcdc.U_bat_min', 0)}–${V(E4, 'dcdc.U_bat_max', 0)} V → ${V(E4, 'dcdc.U_dc', 0)} V`);
  col(MX + 4.1, 'Invertor trifazat SiC (× 3)', C.amber, [
    [V(E4, 'invertor.f_pwm', 0, 1e-3), 'kHz', `${V(E4, 'invertor.raport_f', 0)} perioade PWM pe perioada electrică la n_max`],
    [V(E4, 'invertor.eta.0', 2, 100), '%', 'randament la punctul de dimensionare'],
    [V(E4, 'invertor.I_varf_tranz_Mmax', 1), 'A', `vârf pe tranzistor la M_max (I_D = ${V(E4, 'invertor.I_D', 0)} A)`],
  ], T(E4, 'invertor.modul'));
  col(MX + 8.2, 'Încărcător de bord CC-CV', C.green, [
    [V(E4, 'incarcator.P_AC', 0, 1e-3), 'kW', `${V(E4, 'incarcator.U_AC', 0)} V c.a. trifazat`],
    [`${V(E4, 'incarcator.I_CC', 2)} A / ${V(E4, 'incarcator.U_CV', 0)} V`, '', 'curent CC / tensiune CV'],
    [V(E4, 'incarcator.t_total', 2, 1 / 3600), 'h', `de la SOC = ${V(E4, 'incarcator.SOC0', 0, 100)} % la plin`],
  ], 'PFC activ + convertor coborâtor');
  const lim = op((a, b) => a * b, N(E4, 'invertor.I_D'), N(E4, 'invertor.rezerva'));
  txt(s, `Modulul SiC la M_max: ${V(E4, 'invertor.I_varf_tranz_Mmax', 1)} A ≤ I_D = ${V(E4, 'invertor.I_D', 0)} A, dar peste rezerva de 20 % (≤ ${f(lim, 0)} A).`,
    { x: MX, y: 6.35, w: 12.1, h: 0.4 }, { fontSize: 13, color: C.amber });
  note(s, `Convertoarele (P5, P6). DC-DC-ul ridică tensiunea bateriei, ${V(E4, 'dcdc.U_bat_min', 0)}–${V(E4, 'dcdc.U_bat_max', 0)} V, la ${V(E4, 'dcdc.U_dc', 0)} V constanți; are ${V(E4, 'dcdc.N_faze', 0)} faze intercalate la ${V(E4, 'dcdc.f_s', 0, 1e-3)} kHz, L = ${V(E4, 'dcdc.L', 1, 1e6)} µH pe fază, C = ${V(E4, 'dcdc.C', 2, 1e3)} mF, randament calculat ${V(E4, 'dcdc.eta_calc', 2, 100)} %. Fiecare motor are un invertor trifazat cu module ${T(E4, 'invertor.modul')}, PWM la ${V(E4, 'invertor.f_pwm', 0, 1e-3)} kHz, randament ${V(E4, 'invertor.eta.0', 2, 100)} % la punctul de dimensionare. Spunem deschis o limită: la cuplul maxim curentul de vârf pe tranzistor, ${V(E4, 'invertor.I_varf_tranz_Mmax', 1)} A, este sub curentul nominal al modulului, dar peste rezerva de 20 % pe care ne-am impus-o. Încărcătorul de ${V(E4, 'incarcator.P_AC', 0, 1e-3)} kW încarcă de la ${V(E4, 'incarcator.SOC0', 0, 100)} % în ${V(E4, 'incarcator.t_total', 2, 1 / 3600)} h.`);
}

// ================================================================== 5. SCHEMA BLOC
{
  urm();
  const s = separator(5, 'Schema bloc a acționării', 'Fluxul de putere de la celulă la roată și comanda vectorială a fiecărui PMSM', null, { imagine: 'media/blender/previews/cheie_4_explodat.png', credit: true });
  note(s, 'Secțiunea 5: schema bloc. Randarea arată grupul de propulsie desfăcut: cele trei unități de propulsie, pachetul pe straturi, DC-DC-ul și unitatea de deconectare. Pe slide-urile următoare: schema bloc a acționării și comanda vectorială.');
}
function bloc(s, x, y, w, h, titlu, sub, color, o = {}) {
  s.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: o.fill || C.panel }, line: { color, width: 1.25 }, objectName: 'Bloc ' + titlu.slice(0, 20) });
  const tr = rich(titlu, { bold: true, color: C.text, fontSize: o.size || 13 });
  if (sub) tr[tr.length - 1].options = { ...tr[tr.length - 1].options, breakLine: true };
  s.addText([...tr, ...(sub ? rich(sub, { color: C.mute, fontSize: o.sub || 10.5 }) : [])],
    { x: x + 0.06, y: y + 0.04, w: w - 0.12, h: h - 0.08, fontFace: FB, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
}
function sageata(s, x1, y1, x2, y2, color = C.cyan, o = {}) {
  s.addShape(pres.shapes.LINE, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1) || 0.0001, h: Math.abs(y2 - y1) || 0.0001, flipH: x2 < x1, flipV: y2 < y1,
    line: { color, width: o.w || 1.75, dashType: o.dash || 'solid', endArrowType: o.end === false ? undefined : 'triangle', beginArrowType: o.both ? 'triangle' : undefined } });
}
{ // Schema bloc
  const s = continut('Schema bloc: de la celulă la roată', 'Schema bloc a acționării');
  const y = 2.05, h = 1.3, bw = 1.5, gap = 0.27;
  const xs = [0, 1, 2, 3, 4, 5, 6].map(i => MX + i * (bw + gap));
  const nM = V(E3, 'tema.N', 0);
  bloc(s, xs[0], y, bw, h, 'Baterie', `${V(E2, 'medie.baterie.Ns', 0)}s${V(E2, 'medie.baterie.Np', 0)}p · ${V(E2, 'medie.baterie.W_real_kWh', 1)} kWh\n${V(E2, 'medie.baterie.U_min', 0)}–${V(E2, 'medie.baterie.U_max', 0)} V`, C.green);
  bloc(s, xs[1], y, bw, h, 'DC-DC', `${V(E4, 'dcdc.N_faze', 0)} faze · ${V(E4, 'dcdc.f_s', 0, 1e-3)} kHz\nridicător / coborâtor`, C.cyan);
  bloc(s, xs[2], y, bw, h, `Circuit ${V(E4, 'dcdc.U_dc', 0)} V`, `C = ${V(E4, 'dcdc.C', 2, 1e3)} mF`, C.cyan);
  bloc(s, xs[3], y, bw, h, `${nM} × invertor SiC`, `PWM ${V(E4, 'invertor.f_pwm', 0, 1e-3)} kHz`, C.cyan);
  bloc(s, xs[4], y, bw, h, `${nM} × PMSM`, `${T(MOT, 'nume')}\n${V(MOT, 'P_max_kW', 0)} kW · ${V(MOT, 'M_max_Nm', 0)} N·m`, C.amber);
  bloc(s, xs[5], y, bw, h, `${nM} × reductor`, `planetar 1:${V(E3, 'tema.k_rd', 0)}\nη = ${V(E3, 'tema.eta_rd', 2)}`, C.amber);
  bloc(s, xs[6], y, bw, h, 'Roți', `${T(MOT, 'dispunere')}\nr = ${V(E2, 'constante.r', 2)} m`, C.amber);
  for (let i = 0; i < 6; i++) sageata(s, xs[i] + bw + 0.02, y + h / 2, xs[i + 1] - 0.02, y + h / 2, i < 3 ? C.cyan : C.amber, { both: true });
  s.addText('tracțiune →    ← frânare recuperativă', { x: xs[0], y: y - 0.42, w: 6.4, h: 0.3, fontFace: FB, fontSize: 11, color: C.mute, margin: 0 });
  // comanda
  const yc = 4.35, hc = 1.1;
  bloc(s, xs[0] - 0.0, yc, bw, hc, 'BMS', 'SOC, tensiuni, temperaturi', C.green, { size: 12 });
  bloc(s, xs[1], yc, bw, hc, 'Reglare U_dc', 'PI tensiune → PI curent', C.cyan, { size: 12 });
  bloc(s, xs[3], yc, bw * 2 + gap, hc, 'Comandă vectorială (FOC)', `i_q* = T*/K_t · i_d* < 0 peste n_b · |i| ≤ ${V(E3, 'pmsm.I_FOC', 0)} A`, C.magenta, { size: 12 });
  bloc(s, xs[5], yc, bw * 2 + gap, hc, 'Regulator de viteză / cuplu', `T* ≤ ${V(MOT, 'M_max_Nm', 0)} N·m, P ≤ ${V(E3, 'tema.P_lim_motor', 1, 1e-3)} kW, aderență`, C.magenta, { size: 12 });
  sageata(s, xs[1] + bw / 2, yc, xs[1] + bw / 2, y + h + 0.03, C.mute, { dash: 'dash', w: 1.25 });
  sageata(s, xs[3] + bw / 2, yc, xs[3] + bw / 2, y + h + 0.03, C.mute, { dash: 'dash', w: 1.25 });
  sageata(s, xs[0] + bw / 2, y + h + 0.03, xs[0] + bw / 2, yc, C.mute, { dash: 'dash', w: 1.25 });
  sageata(s, xs[4] + bw / 2, y + h + 0.03, xs[4] + bw / 2, yc, C.mute, { dash: 'dash', w: 1.25 });
  sageata(s, xs[5] - 0.01, yc + hc / 2, xs[4] + bw + 0.01, yc + hc / 2, C.magenta, { w: 1.25 });
  s.addText(rich('θ_e, i_{abc}'), { x: xs[4] + bw / 2 + 0.08, y: y + h + 0.25, w: 1.2, h: 0.3, fontFace: FB, fontSize: 10, color: C.mute, margin: 0 });
  bloc(s, xs[0], 5.85, bw, 0.75, `Încărcător ${V(E4, 'incarcator.P_AC', 0, 1e-3)} kW`, 'CC-CV', C.green, { size: 12, sub: 10 });
  sageata(s, xs[0] + bw / 2, 5.85, xs[0] + bw / 2, yc + hc + 0.02, C.green, { w: 1.25 });
  txt(s, `Valori pe ansamblu: P_{bat,max} = ${V(E4, 'dcdc.P_bat_max', 0, 1e-3)} kW, I_{bat,max} = ${V(E4, 'dcdc.I_bat_max', 0)} A (cu η_{DC-DC} = ${V(CNV, 'dcdc.eta_dcdc_ipoteza', 2)}, ipoteză de dimensionare), P_dc = ${V(E4, 'dcdc.P_dc_max', 0, 1e-3)} kW la ${V(E4, 'dcdc.U_dc', 0)} V.`,
    { x: xs[1], y: 6.0, w: 10.4, h: 0.6 }, { fontSize: 12.5, color: C.soft });
  note(s, `Schema bloc a acționării. Puterea circulă de la baterie (${V(E2, 'medie.baterie.U_min', 0)}–${V(E2, 'medie.baterie.U_max', 0)} V) prin DC-DC-ul cu ${V(E4, 'dcdc.N_faze', 0)} faze în circuitul intermediar de ${V(E4, 'dcdc.U_dc', 0)} V, apoi prin cele trei invertoare SiC în cele trei PMSM și prin reductoarele 1:${V(E3, 'tema.k_rd', 0)} la roți. La frânare sensul se inversează: motoarele lucrează ca generatoare, DC-DC-ul lucrează coborâtor și încarcă bateria. Comanda are trei niveluri: regulatorul de viteză sau de cuplu produce T*, limitat de cuplul și puterea motorului și de aderență; comanda vectorială transformă T* în referințele de curent i_d*, i_q*; DC-DC-ul își reglează tensiunea de ieșire cu o buclă de tensiune peste o buclă de curent. BMS-ul supraveghează bateria, încărcătorul CC-CV o încarcă din rețea.`);
}
{ // FOC
  const s = continut('Comanda vectorială a fiecărui PMSM', 'Schema bloc a acționării');
  const y = 1.95, h = 1.05;
  const B = [
    ['T*', 'regulator viteză / cuplu', C.magenta, 1.25],
    ['i_q* = T*/K_t', `K_t = ${V(E3, 'pmsm.Kt', 2)} N·m/A`, C.cyan, 1.8],
    ['i_d* — slăbire', `|v_dq| ≤ V_m = ${V(E3, 'pmsm.V_m', 1)} V`, C.cyan, 1.8],
    ['PI i_d, PI i_q', '+ decuplare ω_e·L·i', C.cyan, 1.6],
    ['dq → abc', 'θ_e = p·θ', C.cyan, 1.3],
    ['PWM SiC', `${V(E4, 'invertor.f_pwm', 0, 1e-3)} kHz`, C.amber, 1.3],
    ['PMSM', `p = ${V(E3, 'pmsm.pp', 0)}`, C.amber, 1.15],
  ];
  let x = MX;
  const pos = [];
  B.forEach((b, i) => { bloc(s, x, y, b[3], h, b[0], b[1], b[2], { size: 13, sub: 10.5 }); pos.push([x, b[3]]); x += b[3] + 0.17; });
  for (let i = 0; i < B.length - 1; i++) sageata(s, pos[i][0] + pos[i][1] + 0.01, y + h / 2, pos[i + 1][0] - 0.01, y + h / 2, C.cyan, { w: 1.5 });
  // reacția
  bloc(s, pos[3][0], y + 1.55, pos[4][0] + pos[4][1] - pos[3][0], 0.62, 'abc → dq (Park)', 'i_d, i_q măsurați', C.mute, { size: 12, sub: 10 });
  sageata(s, pos[6][0] + pos[6][1] / 2, y + h + 0.02, pos[6][0] + pos[6][1] / 2, y + 1.86, C.mute, { end: false, w: 1.25, dash: 'dash' });
  sageata(s, pos[6][0] + pos[6][1] / 2, y + 1.86, pos[4][0] + pos[4][1] + 0.01, y + 1.86, C.mute, { w: 1.25, dash: 'dash' });
  sageata(s, pos[3][0] + pos[3][1] / 2, y + 1.55, pos[3][0] + pos[3][1] / 2, y + h + 0.02, C.mute, { w: 1.25, dash: 'dash' });
  // ecuațiile
  panou(s, MX, 4.35, 6.0, 2.35, C.cyan);
  s.addText(rich('Modelul d-q (L_d = L_q, magneți pe suprafață)'), { x: MX + 0.25, y: 4.45, w: 5.6, h: 0.3, fontFace: FB, fontSize: 13, bold: true, color: C.text, margin: 0 });
  puncte(s, ['v_d = R_s·i_d + L_d·di_d/dt − ω_e·L_q·i_q', 'v_q = R_s·i_q + L_q·di_q/dt + ω_e·(L_d·i_d + ψ)', 'T_em = 1,5·p·ψ·i_q = K_t·i_q'],
    { x: MX + 0.25, y: 4.85, w: 5.6, h: 1.7 }, { size: 15, gap: 6, color: C.text });
  panou(s, MX + 6.2, 4.35, 5.9, 2.35, C.amber);
  [[V(E3, 'pmsm.psi', 3), 'Wb', 'ψ, fluxul magneților'], [V(E3, 'pmsm.Ld', 0, 1e6), 'µH', 'L_d = L_q'], [V(E3, 'pmsm.Rs', 1, 1e3), 'mΩ', 'R_s'], [V(E3, 'pmsm.I_FOC', 1), 'A', 'I_max (vârf)']]
    .forEach((st, i) => mare(s, MX + 6.45 + (i % 2) * 2.85, 4.45 + Math.floor(i / 2) * 1.12, 2.7, st[0], st[1], st[2], C.amber, 28));
  note(s, `Comanda vectorială (FOC) a fiecărui motor. Cuplul cerut T* se transformă în curentul pe axa q, i_q* = T*/K_t, cu K_t = 1,5·p·ψ = ${V(E3, 'pmsm.Kt', 2)} N·m/A. Sub viteza de bază i_d* = 0; peste ea, când tensiunea cerută ar depăși V_m = ${V(E3, 'pmsm.V_m', 1)} V (adică ${V(E3, 'pmsm.kV', 2)}·U_dc/√3), i_d* devine negativ: slăbirea câmpului. Curentul total este limitat la I_max = ${V(E3, 'pmsm.I_FOC', 1)} A vârf. Două regulatoare PI cu decuplare produc v_d*, v_q*, care prin transformarea inversă Park și PWM la ${V(E4, 'invertor.f_pwm', 0, 1e-3)} kHz comandă invertorul SiC. Parametrii mașinii (p = ${V(E3, 'pmsm.pp', 0)}, ψ, L_d = L_q, R_s) sunt aceiași în calcul și în blocul PMSM din Simscape.`);
}
urm(); slideClip('Cuplul vine din curentul pe axa q', 'Schema bloc a acționării', 'Cuplu', [
  [V(FOR, 'pmsm.Kt', 2), 'N·m/A', `K_t = 1,5 · ${V(FOR, 'pmsm.p', 0)} · ${V(FOR, 'pmsm.psi', 3)}`, C.cyan],
  [V(FOR, 'pmsm.T_max', 0), 'N·m', 'cuplul maxim cerut', C.amber],
  [V(FOR, 'pmsm.iq_Tmax', 1), 'A', 'i_q pentru cuplul maxim (vârf)', C.magenta],
  [V(E3, 'tema.ME_I_max_rms', 1), 'A', 'același curent, valoare efectivă', C.text],
], 'T_em = 1,5·p·[ψ·i_q + (L_d − L_q)·i_d·i_q]; cu L_d = L_q, i_d nu produce cuplu.',
`Pentru o mașină cu magneți pe suprafață L_d = L_q, deci termenul de reluctanță dispare și cuplul depinde numai de i_q: T = K_t·i_q, cu K_t = ${V(FOR, 'pmsm.Kt', 2)} N·m/A. Pentru ${V(FOR, 'pmsm.T_max', 0)} N·m invertorul trebuie să dea ${V(FOR, 'pmsm.iq_Tmax', 1)} A vârf pe fază, adică ${V(E3, 'tema.ME_I_max_rms', 1)} A efectivi. Animația arată de ce: i_d trage în lungul fluxului magneților și nu rotește nimic, i_q împinge la 90° de flux.`);

// ================================================================== 6. SIMULARE
{
  urm();
  const s = separator(6, 'Simulare', 'Modelul PMSM d-q, limita de tensiune, slăbirea câmpului, pierderile · modelele Simulink', null, { imagine: SHOT.motor_explodat[1], video: SHOT.motor_explodat[0], t: 'sf' });
  note(s, 'Secțiunea 6: simularea. Întâi modelul d-q al motorului (calculat în MATLAB/Octave și verificat independent în Python), apoi modelele Simulink cu blocuri Simscape Electrical, rulate automat în GitHub Actions. Imaginea: motorul YM720 desfăcut (randare Blender după cotele din design/motor-ym720/model.mjs).');
}
urm(); slideClip('Limita de tensiune: viteza de bază', 'Simulare · modelul PMSM', 'Tensiune', [
  [V(FOR, 'tensiune.V_m', 1), 'V', `V_m = ${V(FOR, 'tensiune.kV', 2)}·U_dc/√3, U_dc = ${V(FOR, 'tensiune.U_dc', 0)} V`, C.cyan],
  [`${V(FOR, 'tensiune.n_baza_Mmax', 0)}–${V(FOR, 'tensiune.n_baza_T0', 0)}`, 'rot/min', `turația de bază: la M_max … în gol (U_dc = ${V(FOR, 'tensiune.U_dc_n_baza_Mmax', 0)} V)`, C.cyan, 34],
  [`${f(vRoata(N(FOR, 'tensiune.n_baza_Mmax')), 0)}–${f(vRoata(N(FOR, 'tensiune.n_baza_T0')), 0)}`, 'km/h', `aceeași limită ca viteză a vehiculului (1:${V(FOR, 'tensiune.i', 0)}, r = ${V(FOR, 'tensiune.r', 2)} m)`, C.amber, 34],
  [V(FOR, 'tensiune.E_vmax', 0), 'V', 'ω_e·ψ la v_max, fără slăbire', C.magenta],
], 'Tensiunea indusă crește cu turația; peste viteza de bază curentul nu mai „intră” fără i_d < 0.',
`Invertorul poate da cel mult V_m = ${V(FOR, 'tensiune.V_m', 1)} V pe fază (vârf), cu rezerva k_V = ${V(FOR, 'tensiune.kV', 2)}. Tensiunea de fază cerută, |v_dq|, crește cu turația: tensiunea indusă de magneți, ω_e·ψ, plus, la cuplu mare, căderea ω_e·L_q·i_q; de aceea turația de bază depinde de cuplu. |v_dq| atinge V_m la ${V(FOR, 'tensiune.n_baza_T0', 0)} rot/min în gol și la ${V(FOR, 'tensiune.n_baza_Mmax', 0)} rot/min la cuplul maxim M_max = ${V(MOT, 'M_max_Nm', 0)} N·m, adică ${f(vRoata(N(FOR, 'tensiune.n_baza_T0')), 0)} și ${f(vRoata(N(FOR, 'tensiune.n_baza_Mmax')), 0)} km/h; exact intervalul din animație. Harta de randament arată ${V(E3, 'harta.n_baza_Tmax', 0)} rot/min la colțul anvelopei din catalog (${V(FOR, 'tensiune.T_colt', 0)} N·m la acea turație), puțin peste. Dacă vă întreabă de alte valori: ${V(E3, 'caracteristici.n_b.0', 0)} rot/min este viteza de bază la curentul I_max = ${V(E3, 'pmsm.I_FOC', 1)} A (curbele cuplu-turație), iar ${V(E3, 'caracteristici.n_baza_anv', 0)} rot/min este cea de pe anvelopa din catalog, la ${V(E3, 'caracteristici.T_baza_anv', 0)} N·m. La viteza maximă tensiunea indusă ar fi ${V(FOR, 'tensiune.E_vmax', 0)} V, mult peste V_m: fără slăbirea câmpului viteza maximă nu poate fi atinsă.`);
urm(); slideClip('Slăbirea câmpului: i_d negativ', 'Simulare · modelul PMSM', 'Slabire', [
  [V(FOR, 'slabire.id', 0), 'A', `i_d la v_max (i_q = ${V(FOR, 'slabire.iq', 0)} A)`, C.cyan],
  [V(FOR, 'slabire.I', 0), 'A', `|i| ≤ I_max = ${V(FOR, 'slabire.I_FOC', 0)} A`],
  [V(FOR, 'slabire.psi_ef', 4), 'Wb', `flux rezultant (ψ = ${V(FOR, 'slabire.psi', 3)} Wb)`, C.amber],
  [V(FOR, 'slabire.eta', 1, 100), '%', 'randamentul motorului la v_max', C.green],
], 'v_q = R_s·i_q + ω_e·(ψ + L_d·i_d),  v_d = R_s·i_d − ω_e·L_q·i_q;  √(v_d² + v_q²) ≤ V_m;  |i| ≤ I_max.',
`Curentul negativ pe axa d produce un flux opus magneților: fluxul rezultant scade la ${V(FOR, 'slabire.psi_ef', 4)} Wb, tensiunea rămâne sub V_m și motorul atinge ${V(FOR, 'slabire.n', 0)} rot/min. Prețul: i_d = ${V(FOR, 'slabire.id', 0)} A pentru un cuplu de doar ${V(FOR, 'slabire.T', 1)} N·m, deci pierderi în cupru de ${V(FOR, 'slabire.P_Cu', 0, 1e-3)} kW în loc de ${V(FOR, 'slabire.P_Cu_fara', 1, 1e-3)} kW; în schimb pierderile în fier scad de la ${V(FOR, 'slabire.P_Fe_fara', 1, 1e-3)} la ${V(FOR, 'slabire.P_Fe', 1, 1e-3)} kW. Curentul total, ${V(FOR, 'slabire.I', 0)} A, rămâne sub I_max. Verificarea completă a tensiunii la v_max, ca în animație: v_q = ${V(FOR, 'slabire.v_q', 0)} V și v_d = ${V(FOR, 'slabire.v_d', 0)} V (căderea ω_e·L_q·i_q nu se neglijează), deci |v| = ${V(FOR, 'slabire.U', 1)} V, exact la limita V_m = ${V(FOR, 'slabire.V_m', 1)} V a invertorului: punctul de funcționare este pe limita de tensiune.`);
urm(); slideClip('Pierderile și randamentul', 'Simulare · modelul PMSM', 'Pierderi', [
  [V(E3, `puncte.${PCT_NOM}.eta`, 2, 100), '%', `în punctul nominal (${V(MOT, 'P_n_kW', 0)} kW, ${V(MOT, 'M_n_Nm', 0)} N·m)`, C.green],
  [V(E3, 'harta.eta_max', 2, 100), '%', `maxim, la ${V(E3, 'harta.n_eta_max', 0)} rot/min și ${V(E3, 'harta.T_eta_max', 0)} N·m`, C.green],
  [V(E3, `puncte.${PCT_50}.eta`, 1, 100), '%', `la 50 km/h cu 3 motoare (${V(E3, `puncte.${PCT_50}.T`, 1)} N·m)`, C.magenta],
  [V(FOR, 'autonomie.P_gol_motor', 0), 'W', 'pierderi de mers în gol pe motor (fier + ventilație)', C.amber],
], 'η = P_2 / (P_2 + P_Cu + P_Fe + P_fv)',
`Pierderile modelului: în cupru R_s·i², în fier după K_H și K_F (histerezis și curenți turbionari), mecanice. În punctul nominal randamentul este ${V(E3, `puncte.${PCT_NOM}.eta`, 2, 100)} %, iar maximul hărții, ${V(E3, 'harta.eta_max', 2, 100)} %, este la ${V(E3, 'harta.n_eta_max', 0)} rot/min și ${V(E3, 'harta.T_eta_max', 0)} N·m. La 50 km/h, cu trei motoare care împart doar ${V(E3, `puncte.${PCT_50}.T`, 1)} N·m fiecare, pierderile în fier și ventilație domină și randamentul cade la ${V(E3, `puncte.${PCT_50}.eta`, 1, 100)} %. Aceasta este cauza principală a rezervei insuficiente de energie din secțiunea 7.`);
{ // Harta de randament + caracteristici
  const s = continut('Harta de randament și caracteristicile cuplu-turație', 'Simulare · modelul PMSM');
  figura(s, 'etapa3-tema-motor/figuri/c3_harta_randament_pmsm.png', { x: MX, y: 1.55, w: 6.35, h: 4.85 }, `harta de randament, un motor · viteza de bază ${V(E3, 'harta.n_baza_Tmax', 0)} (colțul anvelopei) … ${V(E3, 'harta.n_baza_T0', 0)} rot/min (în gol)`);
  figura(s, 'etapa3-tema-motor/figuri/c3_caracteristici_pmsm.png', { x: 7.15, y: 1.55, w: 5.56, h: 4.85 }, `anvelopa la 800 / 684 / 400 V · n_b = ${V(E3, 'caracteristici.n_b.0', 0)} rot/min la I_max`);
  txt(s, `Curentul: comanda FOC limitează la I_max = M_max/K_t = ${V(E3, 'pmsm.I_FOC', 1)} A; harta și anvelopa din catalog ajung la ${V(E3, 'harta.I_max_harta', 1)} A, pentru că acolo cuplul la ax este M_max și curentul acoperă și pierderile mecanice. Pe anvelopa din catalog slăbirea începe la ${V(E3, 'caracteristici.n_baza_anv', 0)} rot/min.`,
    { x: MX, y: 6.45, w: 12.1, h: 0.45 }, { fontSize: 11, color: C.mute });
  note(s, `Harta de randament a unui motor, calculată cu modelul d-q pe o grilă de 120 × 120 puncte, în limitele de curent și de tensiune (V_m = ${V(E3, 'pmsm.V_m', 1)} V). Linia portocalie este viteza de bază; la dreapta ei i_d < 0. Viteza de bază depinde de cuplu: ${V(E3, 'harta.n_baza_T0', 0)} rot/min în gol, ${V(E3, 'harta.n_baza_Tmax', 0)} rot/min la colțul anvelopei din catalog (la M_max = ${V(MOT, 'M_max_Nm', 0)} N·m: ${V(FOR, 'tensiune.n_baza_Mmax', 0)} rot/min). Randamentul maxim este ${V(E3, 'harta.eta_max', 2, 100)} %. În dreapta: anvelopa cuplu-turație la trei tensiuni ale circuitului intermediar și curenții de-a lungul anvelopei. La ${V(E3, 'caracteristici.U_dc.0', 0)} V viteza de bază la curentul I_max = ${V(E3, 'pmsm.I_FOC', 1)} A este ${V(E3, 'caracteristici.n_b.0', 0)} rot/min, iar pe anvelopa din catalog (${V(E3, 'caracteristici.T_baza_anv', 0)} N·m la ax) ${V(E3, 'caracteristici.n_baza_anv', 0)} rot/min; la ${V(E3, 'caracteristici.U_dc.1', 0)} V (tensiunea nominală a bateriei, fără DC-DC) ar scădea la ${V(E3, 'caracteristici.n_b.1', 0)} rot/min. De aceea circuitul intermediar se ține la 800 V. Despre curent: comanda FOC limitează la I_max = M_max/K_t = ${V(E3, 'pmsm.I_FOC', 1)} A, iar figurile ajung la ${V(E3, 'harta.I_max_harta', 1)} A (în titlul figurii, rotunjit: ${V(E3, 'harta.I_max_harta', 0)} A), pentru că pe anvelopa din catalog cuplul la ax este M_max și curentul acoperă în plus pierderile mecanice.`);
}
{ // Modelele Simulink + CI
  const s = continut('Patru modele Simulink, rulate automat în GitHub Actions', 'Simulare · Simulink');
  const mod = [
    ['cca_tractiune_YM720', 'PMSM cu FOC și PWM real (Simscape Electrical)', C.cyan],
    ['cca_tractiune_YM720_mediu', 'aceeași acționare cu valori medii: ciclul P3 scurtat, slăbirea câmpului', C.cyan],
    ['cca_incarcator_P50B', 'încărcătorul CC-CV cu pachetul P50B', C.green],
    ['cca_vehicul_YM720', 'modelul la nivel de vehicul: performanțe, FTP75, ciclul P3 complet', C.amber],
  ];
  mod.forEach((m, i) => { panou(s, MX, 1.62 + i * 1.12, 5.9, 0.98, m[2]); s.addText([{ text: m[0] + '\n', options: { bold: true, color: C.text, fontSize: 14, fontFace: 'Consolas' } }, { text: m[1], options: { color: C.mute, fontSize: 12 } }], { x: MX + 0.25, y: 1.66 + i * 1.12, w: 5.5, h: 0.9, fontFace: FB, margin: 0, valign: 'middle' }); });
  const pasi = pasiCI();
  const nOK = pasi.filter(p => p.rez === 'success').length;
  mare(s, 6.95, 1.55, 5.7, `${nOK} / ${pasi.length}`, '', 'teste automate trecute la ultima rulare în GitHub Actions', nOK === pasi.length && pasi.length ? C.green : C.red, 54);
  const commit = `${ciCommit('simscape')}${ciCommit('vehicul') !== ciCommit('simscape') ? ' / ' + ciCommit('vehicul') : ''}`;
  const act = ['simscape', 'vehicul'].map(ciActual);
  const stare = act.every(a => a === true) ? 'rezultatele corespund fișierelor actuale' : (act.some(a => a === false) ? 'fișierele citite de modele s-au schimbat după rulare: rezultatele sunt „în verificare”' : 'starea față de versiunea curentă a fișierelor nu a putut fi verificată');
  txt(s, stare, { x: 6.95, y: 3.0, w: 5.75, h: 0.5 }, { fontSize: 12, color: act.every(a => a === true) ? C.green : C.amber });
  const FLUX_RO = { simscape: 'acționarea (Simscape)', vehicul: 'vehiculul' };
  const PAS_RO = { build: 'construire', construire: 'construire', incarcator: 'încărcător', slabire: 'slăbirea câmpului', performanta: 'performanță',
    pornire: 'pornire', ciclu: 'ciclu de conducere', cicluri: 'cicluri de omologare', autonomie: 'autonomie', tractiune: 'tracțiune' };
  tabel(s, ['Model', 'Test automat', 'Rezultat'], pasi.map(p => [FLUX_RO[p.flux] || p.flux, PAS_RO[p.pas] || p.pas, da(p.rez === 'success', 'TRECUT', p.rez === 'failure' ? 'EȘUAT' : 'nerulat')]), { x: 6.95, y: 3.5, w: 5.75 }, { colW: [2.05, 2.3, 1.4], rowH: 0.3, size: 11 });
  note(s, `Modelele Simulink se construiesc din scripturi (nu sunt desenate de mână) și citesc aceleași fișiere de date ca și calculele: parametrii mașinii, ai convertoarelor și ai bateriei. GitHub Actions le construiește și le rulează pe MATLAB R2023b, apoi scrie rezultatele în simulink/rezultate/*.json; un pas eșuează dacă un rezultat iese din toleranță. La ultima rulare (commit ${commit}): ${nOK} din ${pasi.length} pași trecuți (${pasi.map(p => `${p.flux}/${p.pas}: ${p.rez}`).join(', ')}). ${stare[0].toUpperCase() + stare.slice(1)}; starea se verifică cu simulink/stare_ci.py.`);
}
{ // Pornirea cu PWM real
  const s = continut('Pornirea cu PWM real: curenții urmăresc referința', 'Simulare · Simulink', 'fig');
  mare(s, MX, 1.62, 4.2, `${V(PORN, 'iq_A', 1)}`, 'A', `i_q măsurat (referința: ${V(PORN, 'iq_ref_A', 1)} A)`, C.cyan, 44);
  mare(s, MX, 2.95, 4.2, V(PORN, 'id_A', 1), 'A', 'i_d măsurat (referința: 0 sub viteza de bază)', C.cyan, 44);
  mare(s, MX, 4.28, 4.2, `${V(PORN, 'Udc_min_V', 0)}–${V(PORN, 'Udc_max_V', 0)}`, 'V', etU(N(PORN, 'Udc_max_V'), 'U_dc la pornire') + (peste(N(PORN, 'Udc_max_V')) ? '; remediu: consemn sub U_{dc,max}' : ''), peste(N(PORN, 'Udc_max_V')) ? C.red : C.amber, 36);
  mare(s, MX, 5.5, 4.2, `${V(PORN, 'f_PWM_invertor_Hz', 0, 1e-3)} / ${V(PORN, 'f_PWM_dcdc_Hz', 0, 1e-3)}`, 'kHz', 'PWM invertor / DC-DC, pas de calcul ' + V(PORN, 'Ts_s', 0, 1e6) + ' µs', C.text, 36);
  figura(s, 'simulink/rezultate/pmsm_pornire_pwm.png', { x: 5.0, y: 1.6, w: 7.71, h: 5.35 }, 'cca_tractiune_YM720 · curenții de fază, i_d / i_q, tensiunile');
  note(s, `Modelul cu comutație reală: invertor SiC trifazat la ${V(PORN, 'f_PWM_invertor_Hz', 0, 1e-3)} kHz, DC-DC la ${V(PORN, 'f_PWM_dcdc_Hz', 0, 1e-3)} kHz, blocul PMSM din Simscape cu parametrii etapei 3, pas de calcul ${V(PORN, 'Ts_s', 0, 1e6)} µs. La pornirea cu cuplu mare, i_q ajunge la ${V(PORN, 'iq_A', 1)} A față de referința ${V(PORN, 'iq_ref_A', 1)} A, iar i_d rămâne aproape de zero (${V(PORN, 'id_A', 1)} A): decuplarea axelor funcționează. Tensiunea circuitului intermediar rămâne între ${V(PORN, 'Udc_min_V', 0)} și ${V(PORN, 'Udc_max_V', 0)} V. ${verUt(N(PORN, 'Udc_max_V'))}`);
}
{ // Slăbirea câmpului în Simscape (panourile curenți și tensiuni ale figurii)
  const s = continut('Slăbirea câmpului în Simscape: rampa de viteză', 'Simulare · Simulink', 'fig');
  const crit = dinTextStr('simulink/README.md', /`slabire`\)[^\n]*?✓ (0,\d+ < U_dc\/800 V < 1,\d+)/);
  const uMax = N(SLB, 'Udc_max_V'), uMot = N(MOT, 'U_dc_max_V');
  mare(s, MX, 1.62, 4.2, V(SLB, 'v_max_kmh', 1), 'km/h', 'atins pe rampa de viteză impusă', C.cyan, 40);
  mare(s, MX, 2.85, 4.2, V(SLB, 'id_min_A', 0), 'A', `i_d minim; |i| ≤ ${V(SLB, 'i_max_A', 0)} A din I_max = ${V(SLB, 'Imax_A', 0)} A`, C.cyan, 40);
  mare(s, MX, 4.08, 4.2, `${V(SLB, 'Udc_min_V', 0)}…${V(SLB, 'Udc_max_V', 0)}`, 'V', `U_dc: vârf cu ${f(op((a, b) => (a / b - 1) * 100, uMax, uMot), 1)} % peste ${f(uMot)} V, tensiunea maximă a motorului`, peste(uMax) ? C.red : C.amber, 34);
  txt(s, `Curenții și U_dc oscilează tot mai tare până la capătul rampei. Testul trece (criteriul: ${crit}), dar vârful iese din domeniul motorului; și pornirea (${V(PORN, 'Udc_max_V', 0)} V) și ciclul (${V(CIC, 'Udc_range_V.1', 0)} V) trec de ${f(uMot)} V, pentru că consemnul este chiar U_{dc,max}. Remediu: consemn sub U_{dc,max} sau un motor pentru peste ${f(uMot)} V.`,
    { x: MX, y: 5.3, w: 4.2, h: 1.6 }, { fontSize: 11.5, color: C.soft });
  figura(s, 'simulink/rezultate/pmsm_slabire_camp.png', { x: 5.0, y: 1.55, w: 7.71, h: 5.3 }, 'curenții i_d, i_q, |i| și tensiunile U_dc, U_bat (panourile 2 și 3 ale figurii), motorul din față', { panouri: '2-3' });
  note(s, `Modelul cu valori medii accelerează pe o rampă de viteză impusă, mai rapidă decât poate vehiculul, până la ${V(SLB, 'v_max_kmh', 1)} km/h. Peste viteza de bază comanda produce i_d negativ, până la ${V(SLB, 'id_min_A', 0)} A, iar curentul total rămâne ${V(SLB, 'i_max_A', 0)} A, sub I_max = ${V(SLB, 'Imax_A', 0)} A. Spunem deschis ce se vede în figură: în zona de slăbire curenții, tensiunea circuitului intermediar și curentul bateriei oscilează, cu amplitudine crescătoare, iar U_dc ajunge la ${V(SLB, 'Udc_max_V', 1)} V, cu ${f(op((a, b) => (a / b - 1) * 100, uMax, uMot), 1)} % peste tensiunea maximă a motorului (${f(uMot)} V, motor_ales.json). Testul trece pentru că criteriul lui de tensiune este ${crit}, dar vârful iese din domeniul motorului. Cauza cea mai probabilă este bucla de tensiune a DC-DC-ului, prea lentă la puterea mare; o buclă de tensiune DC-DC mai rapidă sau limitarea puterii recuperate (simulink/README.md) doar micșorează vârful. ${verUt(uMax)} Căderea bruscă a curenților de la sfârșit nu este un colaps: vehiculul a ajuns la referința de viteză, iar regulatorul de viteză reduce cuplul la cel de croazieră. Testul acoperă numai începutul zonei de slăbire; slăbirea adâncă, până la viteza maximă, este verificată cu modelul d-q al etapei 3.`);
}
{ // Ciclul P3 scurtat în Simscape (panourile viteză, tensiuni, curentul pe celulă)
  const s = continut('Ciclul P3 scurtat în Simscape: frânarea recuperativă', 'Simulare · Simulink', 'fig');
  mare(s, MX, 1.62, 4.2, `${V(CIC, 'Udc_range_V.0', 1)}…${V(CIC, 'Udc_range_V.1', 1)}`, 'V', etU(N(CIC, 'Udc_range_V.1'), 'U_dc pe ciclul P3 scurtat'), peste(N(CIC, 'Udc_range_V.1')) ? C.red : C.amber, 34);
  if (peste(N(CIC, 'Udc_range_V.1'))) txt(s, `Consemnul bus-ului, ${V(E4, 'dcdc.U_dc', 0)} V, este chiar U_{dc,max} al motorului: orice supracreștere la frânare iese din domeniul lui. Remediu: consemn sub U_{dc,max} (de exemplu ${f(U_REF(), 0)} V) sau un motor pentru peste ${f(U_MOT(), 0)} V (secțiunea 8).`,
    { x: MX, y: 5.35, w: 4.2, h: 1.5 }, { fontSize: 12, color: C.soft });
  mare(s, MX, 2.85, 4.2, `${V(CIC, 'Icel_range_A.0', 1)}…${V(CIC, 'Icel_range_A.1', 1)}`, 'A', `curentul pe celulă, frânare … accelerare (limita: ${V(CEL, 'I_max_cont', 0)} A)`, C.green, 34);
  mare(s, MX, 4.08, 4.2, V(CIC, 'charge_during_braking_Wh', 1), 'Wh', 'întorși în baterie la frânare', C.green, 40);
  figura(s, 'simulink/rezultate/pmsm_ciclu.png', { x: 5.0, y: 1.55, w: 7.71, h: 5.3 }, 'viteza, tensiunile U_dc și U_bat, curentul pe celulă (panourile 1–3 ale figurii)', { panouri: '1-3' });
  note(s, `Ciclul P3 scurtat, pe modelul cu valori medii: accelerare la 50 km/h, palier, frânare recuperativă. Tensiunea circuitului intermediar rămâne între ${V(CIC, 'Udc_range_V.0', 1)} și ${V(CIC, 'Udc_range_V.1', 1)} V, curentul pe celulă între ${V(CIC, 'Icel_range_A.0', 1)} și ${V(CIC, 'Icel_range_A.1', 1)} A; la frânare se întorc în baterie ${V(CIC, 'charge_during_braking_Wh', 1)} Wh. ${verUt(N(CIC, 'Udc_range_V.1'))} Figura completă (simulink/rezultate/pmsm_ciclu.png) are încă două panouri: cuplurile și curenții i_d, i_q.`);
}

// ================================================================== 7. REZULTATE
{
  urm();
  const s = separator(7, 'Prezentarea rezultatelor obținute', 'Performanțele vehiculului, energia pe ciclul P3, respectarea temei, verificarea', null, { imagine: 'media/blender/previews/platforma_it3.png' });
  note(s, 'Secțiunea 7: rezultatele. Valorile vin din modelul Simulink la nivel de vehicul (cca_vehicul_YM720), rulat în GitHub Actions. Imaginea: platforma „skateboard” cu pachetul și cele trei unități de propulsie.');
}
{ // Performanțe
  const s = continut('Performanțele vehiculului simulat', 'Rezultate · modelul de vehicul', 'fig');
  mare(s, MX, 1.62, 4.2, V(VP, 't_0_100_s.0', 2), 's', `0–100 km/h pe drum orizontal (calcul P2: ${V(E2, 'medie.p2.ta', 2)} s)`, C.cyan, 54);
  mare(s, MX, 3.05, 4.2, V(VP, 'v_max_kmh.0', 1), 'km/h', `viteza maximă (tema: ${V(E2, 'medie.date.vmax', 1, 3.6)} km/h)`, C.cyan, 54);
  mare(s, MX, 4.48, 2.0, V(VP, 'a_max_ms2.0', 2), 'm/s²', 'a_max', C.amber, 32);
  mare(s, MX + 2.15, 4.48, 2.1, V(VP, 'panta_maxima_pct', 1), '%', 'panta maximă la pornire (calcul analitic, limita de aderență)', C.amber, 32);
  mare(s, MX, 5.6, 2.0, V(VC, 'FTP75.consum_Wh_km', 1), 'Wh/km', 'consum FTP75', C.green, 32);
  mare(s, MX + 2.15, 5.6, 2.1, V(VC, 'FTP75.recuperare_pct', 1), '%', 'energie recuperată pe FTP75', C.green, 32);
  figura(s, 'simulink/rezultate/vehicul_performanta.png', { x: 5.0, y: 1.6, w: 7.71, h: 5.35 }, 'accelerare la maxim pe pante 0–30 % · viteza maximă pe fiecare pantă');
  note(s, `Modelul la nivel de vehicul folosește harta de cuplu și de pierderi a motoarelor, bateria și convertoarele, cu aceleași date. Pe drum orizontal: 0–100 km/h în ${V(VP, 't_0_100_s.0', 2)} s, limitat de aderență ca în calculul P2 (${V(E2, 'medie.p2.ta', 2)} s; diferența vine din inerția rotoarelor), viteza maximă ${V(VP, 'v_max_kmh.0', 1)} km/h, peste cerința temei. Pe o pantă de 30 % accelerarea 0–100 durează ${V(VP, 't_0_100_s.6', 2)} s. Pe ciclul urban FTP75 consumul este ${V(VC, 'FTP75.consum_Wh_km', 1)} Wh/km, iar frânarea recuperativă întoarce ${V(VC, 'FTP75.recuperare_pct', 1)} % din energie; autonomia estimată pe FTP75 este ${V(VC, 'FTP75.autonomie_estimata_km', 0)} km, cu ${V(VC, 'FTP75.energie_utila_kWh', 1)} kWh utilizabili (${f(op((a, b) => a / b * 100, N(VC, 'FTP75.energie_utila_kWh'), N(E2, 'medie.baterie.W_real_kWh')), 0)} % din ${V(E2, 'medie.baterie.W_real_kWh', 1)} kWh). Panta maximă la pornire, ${V(VP, 'panta_maxima_pct', 1)} %, este calculul analitic al limitei de aderență, nu o simulare.`);
}
{ // Energia pe P3 — cerința neîndeplinită
  const s = continut(`Rezerva de energie: cerința de ${V(E2, 'constante.rezerva', 0, 100)} % NU este îndeplinită`, 'Rezultate · ciclul P3 complet', 'fig');
  const r3 = N(VA, 'rezerva_energie_pct'), r1 = N(VA, 'un_motor.rezerva_energie_pct'), rc = op(x => x * 100, N(E2, 'constante.rezerva'));
  mare(s, MX, 1.62, 4.2, f(r3, 1), '%', `energie rămasă, 3 motoare cuplate (SOC ${V(VA, 'soc_final', 1, 100)} %)`, C.red, 60);
  mare(s, MX, 3.2, 4.2, f(r1, 1), '%', `energie rămasă, motoarele nefolosite decuplate (SOC ${V(VA, 'un_motor.soc_final', 1, 100)} %)`, C.amber, 60);
  mare(s, MX, 4.78, 4.2, f(rc, 0), '%', 'cerința temei (P3)', C.text, 40);
  txt(s, `Lipsesc ${f(op((a, b) => a - b, rc, r3), 1)} puncte procentuale cu 3 motoare și ${f(op((a, b) => a - b, rc, r1), 1)} cu un motor activ.`, { x: MX, y: 6.1, w: 4.2, h: 0.75 }, { fontSize: 13, color: C.soft });
  figura(s, 'simulink/rezultate/vehicul_autonomie_p3.png', { x: 5.0, y: 1.6, w: 7.71, h: 4.6 }, `energia rămasă pe ${V(VA, 'distanta_km', 1)} km la 50 km/h`);
  txt(s, `${V(VA, 'energie_kWh', 1)} kWh consumați (${V(VA, 'consum_Wh_km', 1)} Wh/km) cu 3 motoare · ${V(VA, 'un_motor.energie_kWh', 1)} kWh (${V(VA, 'un_motor.consum_Wh_km', 1)} Wh/km) cu unul`, { x: 5.0, y: 6.4, w: 7.71, h: 0.45 }, { fontSize: 12, color: C.mute, align: 'center' });
  note(s, `Aceasta este cerința de proiectare pe care NU o îndeplinim și o spunem deschis. Pe ciclul P3 complet, ${V(VA, 'distanta_km', 1)} km la 50 km/h, modelul de vehicul lasă în baterie ${f(r3, 1)} % din energie cu toate cele trei motoare cuplate (SOC ${V(VA, 'soc_final', 1, 100)} %). Cu motoarele nefolosite decuplate (o soluție folosită de unele vehicule electrice de performanță cu mai multe motoare), rămân ${f(r1, 1)} % (SOC ${V(VA, 'un_motor.soc_final', 1, 100)} %): mult mai bine, dar tot sub ${f(rc, 0)} %. Calculul static al etapei 3 (fără consum auxiliar) dădea ${V(E3, `palier.${PAL3}.rezerva`, 1, 100)} % și ${V(E3, `palier.${PAL1}.rezerva`, 1, 100)} %; modelul de vehicul include consumul auxiliar și este mai sever. Cauza este pe slide-ul următor.`);
}
urm(); slideClip('De ce: la 50 km/h, trei motoare mari pierd aproape o treime din putere în mers în gol', 'Rezultate · ciclul P3 complet', 'Autonomie', [
  [V(E3, `palier.${PAL3}.T_motor`, 1), 'N·m', `pe motor cu 3 motoare: η_motor = ${V(E3, `palier.${PAL3}.eta_motor`, 1, 100)} %`, C.magenta],
  [V(E3, `palier.${PAL1}.T_motor`, 1), 'N·m', `cu un singur motor activ: η_motor = ${V(E3, `palier.${PAL1}.eta_motor`, 1, 100)} %`, C.green],
  [`${V(E3, `palier.${PAL3}.P_pierderi`, 0)} → ${V(E3, `palier.${PAL1}.P_pierderi`, 0)}`, 'W', 'pierderile motoarelor pe palier, 3 → 1 motor', C.amber, 32],
  [V(E3, 'tema.cota_rec', 1, 100), '%', `din forța de frânare preluată electric (generator: față ${V(FOR, 'autonomie.T_gen_fata', 0)} · spate ${V(FOR, 'autonomie.T_gen_spate', 0)} N·m)`, C.cyan],
], 'Pierderile de mers în gol (fier + ventilație) nu depind de cuplu: decuplarea motoarelor nefolosite le elimină.',
`Pe palierul de 50 km/h fiecare din cele trei motoare dă doar ${V(E3, `palier.${PAL3}.T_motor`, 1)} N·m, la un randament de ${V(E3, `palier.${PAL3}.eta_motor`, 1, 100)} %: pierderile în fier și ventilație, aproape independente de cuplu, domină. Cu un singur motor activ cuplul pe motor se triplează, randamentul urcă la ${V(E3, `palier.${PAL1}.eta_motor`, 1, 100)} %, iar pierderile scad de la ${V(E3, `palier.${PAL3}.P_pierderi`, 0)} la ${V(E3, `palier.${PAL1}.P_pierderi`, 0)} W. La frânare motoarele preiau ${V(E3, 'tema.cota_rec', 1, 100)} % din forță: pe puntea față limita este cuplul motorului (${V(FOR, 'autonomie.F_fata_fr', 1, 1e-3)} kN din ${V(FOR, 'autonomie.F_fata_aderenta', 1, 1e-3)} kN permiși de aderență, ${V(FOR, 'autonomie.T_gen_fata', 0)} N·m generator), pe puntea spate aderența (${V(FOR, 'autonomie.F_spate_fr', 1, 1e-3)} kN, ${V(FOR, 'autonomie.T_gen_spate', 0)} N·m pe fiecare motor); restul merge în frânele mecanice. Animația „Autonomie” arată acest bilanț și rezerva de energie calculată exact, cu tensiunea de circuit deschis: f_E = ∫₀^SOC OCV dq / ∫₀¹ OCV dq = ${V(FOR, 'autonomie.trei.E_rest_kWh', 2)} / ${V(FOR, 'autonomie.E_tot_ocv_kWh', 2)} kWh = ${V(FOR, 'autonomie.trei.E_rest', 1, 100)} % cu 3 motoare și ${V(FOR, 'autonomie.unul.E_rest_kWh', 2)} / ${V(FOR, 'autonomie.E_tot_ocv_kWh', 2)} kWh = ${V(FOR, 'autonomie.unul.E_rest', 1, 100)} % cu motoarele nefolosite decuplate, față de ${V(FOR, 'autonomie.rezerva_ceruta', 0, 100)} % cerut.`);
{ // Respectarea temei
  const s = continut('Respectarea temei de proiectare', 'Rezultate');
  const t100 = N(VP, 't_0_100_s.0'), ta = N(E2, 'medie.p2.ta'), vmx = N(VP, 'v_max_kmh.0'), vt = op(x => x * 3.6, N(E2, 'medie.date.vmax'));
  const r3 = N(VA, 'rezerva_energie_pct'), r1 = N(VA, 'un_motor.rezerva_energie_pct'), rc = op(x => x * 100, N(E2, 'constante.rezerva'));
  const nM = N(E3, 'tema.N');
  const lim = op((a, b) => a * b, N(E4, 'invertor.I_D'), N(E4, 'invertor.rezerva'));
  // Toleranțele sunt criteriile testelor Simulink din GitHub Actions (tabelul din simulink/README.md).
  const tolAcc = dinText('simulink/README.md', /t 0–100 − [\d,]+ s \(P2\)\\\| < ([\d,]+) s/);
  const p3lo = dinText('simulink/README.md', /✓ (\d+) < distanța < \d+ km/), p3hi = dinText('simulink/README.md', /✓ \d+ < distanța < (\d+) km/);
  const dAcc = op((a, b) => (a / b - 1) * 100, t100, ta);
  const uPk = [N(PORN, 'Udc_max_V'), N(CIC, 'Udc_range_V.1'), N(SLB, 'Udc_max_V')];
  tabel(s, ['Cerință', 'Țintă (toleranța testului)', 'Obținut', 'Respectat'], [
    ['Viteza maximă', `≥ ${f(vt, 1)} km/h`, `${f(vmx, 1)} km/h (modelul de vehicul)`, da(op((a, b) => a >= b, vmx, vt))],
    ['Accelerarea 0–100 km/h (µ_a, P2)', `${f(ta, 2)} s ± ${f(tolAcc, 1)} s`, `${f(t100, 2)} s: ${dAcc >= 0 ? '+' : ''}${f(dAcc, 1)} %, inerția rotoarelor`, da(op((a, b, t) => Math.abs(a - b) < t, t100, ta, tolAcc))],
    ['0–100 km/h declarat (media)', `${V(E2, 'medie.p2.ta_doc', 2)} s`, `${f(t100, 2)} s (ar cere µ = ${V(E2, 'medie.p2.mu_necesar', 2)})`, da(op((a, b) => a <= b, t100, N(E2, 'medie.p2.ta_doc')))],
    ['Puterea maximă la ax', `≥ ${V(E3, 'tema.P_nec_max', 1, 1e-3)} kW`, `${f(nM)} × ${V(MOT, 'P_max_kW', 0)} kW (folosiți ${f(op((a, b) => a * b / 1000, nM, N(E3, 'tema.P_lim_motor')), 1)} kW)`, da(N(E3, 'tema.ok_P_max'))],
    ['Puterea nominală', `≥ ${V(E3, 'tema.P_nec_n', 1, 1e-3)} kW`, `${f(nM)} × ${V(MOT, 'P_n_kW', 0)} kW`, da(N(E3, 'tema.ok_P_n'))],
    ['Cuplul la roți', `≥ ${V(E3, 'tema.M_rmax', 0)} N·m`, `${V(E3, 'tema.M_roti_disp', 0)} N·m`, da(N(E3, 'tema.ok_M_roti'))],
    ['Turația motorului la v_max', `≤ ${V(MOT, 'n_max_rpm', 0)} rot/min`, `${V(E3, 'tema.n_m_vmax', 0)} rot/min`, da(N(E3, 'tema.ok_n_max'))],
    ['Energia bateriei', `≥ ${V(E3, 'tema.W_bat_nec', 1, 1 / 3.6e6)} kWh`, `${V(E3, 'tema.W_bat_inst', 1, 1 / 3.6e6)} kWh instalați`, da(N(E3, 'tema.ok_W_bat'))],
    ['Curentul pe celulă la P_max', `≤ ${V(CEL, 'I_max_cont', 0)} A`, `${V(E2, 'medie.baterie.I_celula', 1)} A`, da(N(E3, 'tema.ok_I_cel'))],
    ['Ciclul P3 complet', `${V(E2, 'medie.date.autonomie', 2, 1e-3)} km (${f(p3lo)}…${f(p3hi)} km)`, `${V(VA, 'distanta_km', 2)} km parcurși`, da(op((a, lo, hi) => a > lo && a < hi, N(VA, 'distanta_km'), p3lo, p3hi))],
    ['Rezerva de energie, 3 motoare', `≥ ${f(rc, 0)} %`, `${f(r3, 1)} %`, da(op((a, b) => a >= b, r3, rc))],
    ['Rezerva, motoare nefolosite decuplate', `≥ ${f(rc, 0)} %`, `${f(r1, 1)} %`, da(op((a, b) => a >= b, r1, rc))],
    ['Frânarea recuperativă', 'toată forța de frânare', `${V(E3, 'tema.cota_rec', 1, 100)} % din forță`, da(N(E3, 'tema.ok_frana'))],
    ['Modulul SiC, rezervă 20 % la M_max', `≤ ${f(lim, 0)} A`, `${V(E4, 'invertor.I_varf_tranz_Mmax', 1)} A (I_D = ${V(E4, 'invertor.I_D', 0)} A)`, da(N(E4, 'invertor.ok_I_Mmax_rezerva'))],
    ['U_dc în testele Simscape', `≤ ${f(U_MOT(), 0)} V (U_{dc,max} motor)`, `${uPk.map(u => f(u, 0)).join(' / ')} V (pornire / ciclu / slăbire)`, da(uPk.every(def) ? uPk.every(u => !peste(u)) : undefined)],
  ], { x: MX, y: 1.5, w: 12.1 }, { colW: [3.45, 2.6, 4.45, 1.6], rowH: 0.335, size: 11.5 });
  note(s, `Fiecare cerință a temei comparată cu rezultatul; unde rezultatul nu atinge exact ținta, coloana Țintă arată toleranța testului Simulink din GitHub Actions. Accelerarea: ${f(t100, 2)} s față de ${f(ta, 2)} s din calculul P2, adică ${dAcc >= 0 ? '+' : ''}${f(dAcc, 1)} %, din cauza inerției rotoarelor; testul automat admite ± ${f(tolAcc, 1)} s față de P2 (simulink/README.md), singura toleranță folosită. Valoarea declarată de producători, ${V(E2, 'medie.p2.ta_doc', 2)} s, nu este atinsă: ar cere µ = ${V(E2, 'medie.p2.mu_necesar', 2)}. Ciclul P3: ${V(VA, 'distanta_km', 2)} km parcurși din ${V(E2, 'medie.date.autonomie', 2, 1e-3)} km, în intervalul ${f(p3lo)}…${f(p3hi)} km al testului. Performanțele (viteza maximă, accelerarea) vin din modelul de vehicul; puterile, cuplul, turația și bateria din alegerea componentelor. Verificările cu rezultatul NU le asumăm: 0–100 declarat; rezerva de energie de ${f(rc, 0)} % pe ciclul P3 (${f(r3, 1)} % cu trei motoare, ${f(r1, 1)} % cu motoarele nefolosite decuplate); frânarea recuperativă, care preia ${V(E3, 'tema.cota_rec', 1, 100)} % din forța de frânare (față: cuplul motorului, spate: aderența); modulul SiC, care la cuplul maxim lucrează peste rezerva de 20 % pe care ne-am impus-o; tensiunea bus-ului, care în toate cele trei teste Simscape trece de ${f(U_MOT(), 0)} V (${uPk.map(u => f(u, 0)).join(' / ')} V), pentru că consemnul de ${V(E4, 'dcdc.U_dc', 0)} V este chiar U_dc,max al motorului. Lista completă a verificărilor este în docs/VERIFICARE_COMPLETA.md.`);
}
{ // Verificarea
  const s = continut('Cât de mult ne putem baza pe rezultate', 'Rezultate · verificare');
  const P = [['Etapa 2 (P2, P3)', paritate(E2M, E2, true), 'etapa2-calcule'], ['Etapa 3 (P4, C3, PMSM)', paritate(E3M, E3), 'etapa3-tema-motor'], ['Etapa 4 (P5, P6)', paritate(E4M, E4), 'etapa4-convertoare']];
  [E2M, E3M, E4M].forEach(x => CUR.src.add(x.rel));
  P.forEach((p, i) => {
    panou(s, MX + i * 4.1, 1.62, 3.9, 2.2, p[1] && p[1].dif === 0 ? C.green : C.red);
    mare(s, MX + i * 4.1 + 0.3, 1.75, 3.4, p[1] ? f(p[1].nr) : '—', 'mărimi', p[0], C.text, 40);
    s.addText(p[1] ? `${f(p[1].dif)} diferențe MATLAB ↔ Python` : '— (lipsește rezultate_matlab.json)', { x: MX + i * 4.1 + 0.3, y: 3.25, w: 3.4, h: 0.35, fontFace: FB, fontSize: 13, bold: true, color: p[1] && p[1].dif === 0 ? C.green : C.red, margin: 0 });
  });
  puncte(s, [
    ['Două implementări independente:', 'fiecare calcul al etapelor 2–4 este scris în MATLAB/Octave și în Python; valorile se compară cu toleranța relativă 10^{−6}.'],
    ['Modelele Simulink citesc aceleași fișiere', 'ca și calculele: nicio valoare nu este copiată de mână; GitHub Actions le construiește și le rulează pe MATLAB R2023b.'],
    ['Prezentarea, raportul și animațiile', 'citesc la generare aceleași fișiere de rezultate; nicio cifră nu este scrisă de mână.'],
    ['Limitele asumate:', 'parametrii PMSM nepublicați de YASA (p, ψ, L_d, L_q) sunt ipoteze, calibrate pe catalog.'],
  ], { x: MX, y: 4.15, w: 12.1, h: 2.7 }, { size: 14, gap: 7 });
  note(s, `Cum am verificat. Calculele etapelor 2, 3 și 4 sunt scrise de două ori, în MATLAB/Octave și în Python; la generarea acestei prezentări am comparat din nou toate mărimile numerice ale celor două fișiere de rezultate: ${P.map(p => `${p[0]}: ${p[1] ? f(p[1].nr) + ' mărimi, ' + f(p[1].dif) + ' diferențe' : '—'}`).join('; ')}. Modelele Simulink rulează automat în GitHub Actions. Limita principală: YASA nu publică parametrii electrici ai motorului, așa că numărul de perechi de poli, fluxul magneților și inductanțele sunt ipoteze, calibrate pe datele din catalog (randamentul nominal, cuplul, turația de colț); ele sunt în etapa3-tema-motor/date/ipoteze_masina.json. Această prezentare este generată de prezentare/genereaza_prezentare.js.`);
}

// ================================================================== 8. OPTIMIZĂRI ȘI CONCLUZII
{
  urm();
  const s = separator(8, 'Optimizări posibile și concluzii', 'Ce am schimba pentru a îndeplini toate cerințele temei', 'celula');
  note(s, 'Secțiunea 8: optimizări și concluzii. Animația: o celulă Molicel P50B pe barele de cupru ale modulului 10s31p, unitatea de bază a celor 5 890 de celule. Energia lor pe ciclul P3 este exact cerința pe care nu am îndeplinit-o, de aceea începem optimizările cu ea.');
}
{ // Optimizări
  const s = continut('Optimizări posibile', 'Optimizări');
  const r3 = N(VA, 'rezerva_energie_pct'), r1 = N(VA, 'un_motor.rezerva_energie_pct'), rc = op(x => x * 100, N(E2, 'constante.rezerva'));
  const lim = op((a, b) => a * b, N(E4, 'invertor.I_D'), N(E4, 'invertor.rezerva'));
  const items = [
    ['Decuplarea motoarelor nefolosite', C.green, `Energia rămasă urcă de la ${f(r3, 1)} % la ${f(r1, 1)} %. Pentru ${f(rc, 0)} % mai lipsesc ${f(op((a, b) => a - b, rc, r1), 1)} puncte: consum auxiliar mai mic sau câteva ramuri în plus în pachet.`],
    ['Pierderi în fier mai mici la cuplu mic', C.cyan, `La 50 km/h un motor dă ${V(E3, `palier.${PAL1}.T_motor`, 1)} N·m din ${V(MOT, 'M_max_Nm', 0)}, cu η = ${V(E3, `palier.${PAL1}.eta_motor`, 1, 100)} %. Tole mai subțiri pe motorul față ridică η; un motor față mai mic nu, pentru că el limitează deja frânarea recuperativă.`],
    ['Aderența', C.amber, `Cu µ_a = ${V(E2, 'constante.mu_a', 1)}: 0–100 în ${V(E2, 'medie.p2.ta', 2)} s. Peste µ ≈ ${V(FOR, 'aderenta.mu_limita_motoare', 2)} limita devine cuplul motoarelor (${V(FOR, 'aderenta.F_motoare_roti', 1, 1e-3)} kN la roți): 0–\u2060100 ≈ ${V(FOR, 'aderenta.t_100_gt63_motoare', 2)} s. Cele ${V(E2, 'medie.p2.ta_doc', 2)} s declarate cer și motoare mai puternice.`],
    ['Electronica de putere', C.magenta, `SiC: ${V(E4, 'invertor.I_varf_tranz_Mmax', 1)} A > ${f(lim, 0)} A; module în paralel pe fază. Bus: consemnul ${V(E4, 'dcdc.U_dc', 0)} V = U_{dc,max}; consemn ≤ ${f(U_REF(), 0)}\u00a0V sau un motor pentru peste ${f(U_MOT(), 0)}\u00a0V.`],
    ['Frânarea recuperativă', C.cyan, `Preia ${V(E3, 'tema.cota_rec', 1, 100)} %. Față: cuplul motorului (${V(FOR, 'autonomie.F_fata_fr', 1, 1e-3)} din ${V(FOR, 'autonomie.F_fata_aderenta', 1, 1e-3)} kN, ${V(FOR, 'autonomie.T_gen_fata', 0)} N·m); spate: aderența (${V(FOR, 'autonomie.T_gen_spate', 0)} N·m/motor). Remediu: un motor față mai puternic sau două motoare față.`],
    ['Raportul reductorului', C.amber, `La v_max motorul are ${V(E3, 'tema.n_m_vmax', 0)} din ${V(MOT, 'n_max_rpm', 0)} rot/min. Un motor mai rapid cu raport mai mare ar da același cuplu la roată cu un motor mai mic și mai ușor.`],
  ];
  items.forEach((it, i) => {
    const x = MX + (i % 3) * 4.1, y = 1.6 + Math.floor(i / 3) * 2.68;
    panou(s, x, y, 3.92, 2.5, it[1]);
    s.addText(String(i + 1).padStart(2, '0'), { x: x + 0.25, y: y + 0.15, w: 0.7, h: 0.5, fontFace: FH, fontSize: 26, color: it[1], margin: 0, valign: 'middle' });
    s.addText(it[0], { x: x + 0.95, y: y + 0.15, w: 2.85, h: 0.5, fontFace: FB, fontSize: 15, bold: true, color: C.text, margin: 0, valign: 'middle' });
    txt(s, it[2], { x: x + 0.25, y: y + 0.78, w: 3.5, h: 1.65 }, { fontSize: 13, color: C.soft });
  });
  note(s, `Șase direcții, toate cuantificate cu datele proiectului. Prima și cea mai importantă: decuplarea motoarelor nefolosite la viteză mică ridică energia rămasă de la ${f(r3, 1)} % la ${f(r1, 1)} %; diferența până la ${f(rc, 0)} % se poate acoperi prin consum auxiliar mai mic sau prin mai multe ramuri în paralel. A doua: pierderi în fier mai mici pe motorul față, care rămâne cuplat la viteză mică (tole mai subțiri); nu un motor față mai mic, pentru că pe puntea față cuplul motorului limitează deja frânarea recuperativă, deci cele două direcții trebuie cântărite împreună. Accelerarea este limitată de aderență la µ_a = ${V(E2, 'constante.mu_a', 1)}; peste µ ≈ ${V(FOR, 'aderenta.mu_limita_motoare', 2)} limita devine cuplul motoarelor, ${V(FOR, 'aderenta.F_motoare_roti', 1, 1e-3)} kN la roți, iar 0–100 nu coboară sub ≈ ${V(FOR, 'aderenta.t_100_gt63_motoare', 2)} s. µ ≈ ${V(E2, 'gt63.p2.mu_necesar', 2)} este valoarea cerută de GT 63 pentru accelerația lui declarată (media declarată cere ${V(E2, 'medie.p2.mu_necesar', 2)}); cu anvelope de performanță aceleași motoare dau ≈ ${V(FOR, 'aderenta.t_100_gt63_motoare', 2)} s, deci valoarea declarată cere și motoare mai puternice. Modulul SiC își recâștigă rezerva de 20 % cu module în paralel pe fază. Tensiunea bus-ului: consemnul de ${V(E4, 'dcdc.U_dc', 0)} V este chiar U_dc,max al motorului, iar vârfurile simulate ajung la ${V(PORN, 'Udc_max_V', 0)} (pornire), ${V(CIC, 'Udc_range_V.1', 0)} (ciclu) și ${V(SLB, 'Udc_max_V', 0)} V (slăbire); remediul este un consemn sub U_dc,max, de exemplu ${f(U_REF(), 0)} V, cu V_m și turațiile de bază recalculate, sau un motor dimensionat pentru peste ${f(U_MOT(), 0)} V. Frânarea recuperativă: pe față limita este cuplul motorului (${V(FOR, 'autonomie.T_gen_fata', 0)} N·m generator), pe spate aderența (${V(FOR, 'autonomie.T_gen_spate', 0)} N·m pe motor); un motor față mai puternic sau două motoare față ar crește partea recuperată. Raportul reductorului rezultă din turația maximă a motorului ales.`);
}
{ // Concluzii
  const s = continut('Concluzii', 'Concluzii');
  const r3 = N(VA, 'rezerva_energie_pct'), r1 = N(VA, 'un_motor.rezerva_energie_pct');
  [[V(VP, 't_0_100_s.0', 2), 's', '0–100 km/h (limita de aderență)', C.cyan], [V(VP, 'v_max_kmh.0', 1), 'km/h', 'viteza maximă simulată', C.cyan],
    [V(VA, 'distanta_km', 0), 'km', 'ciclul P3 complet, parcurs', C.green], [`${f(r3, 1)} / ${f(r1, 1)}`, '%', 'energie rămasă: 3 motoare / decuplate (cerință 30 %)', C.red]]
    .forEach((c, i) => mare(s, MX + i * 3.07, 1.6, 2.95, c[0], c[1], c[2], c[3], 40));
  puncte(s, [
    `Vehiculul mediu (${V(E2, 'medie.date.M', 1)} kg) cere ${V(E2, 'medie.p2.P_max', 1, 1e-3)} kW la axele motoarelor (${V(E3, 'tema.P_rmax', 1, 1e-3)} kW la roți) la accelerare, limitat de aderență, și ${V(E2, 'medie.p2.P_nom', 1, 1e-3)} kW la v_max.`,
    `${V(E3, 'tema.N', 0)} × ${T(MOT, 'nume')} cu reductor planetar 1:${V(E3, 'tema.k_rd', 0)}, baterie ${V(E2, 'medie.baterie.Ns', 0)}s${V(E2, 'medie.baterie.Np', 0)}p de ${V(E2, 'medie.baterie.W_real_kWh', 1)} kWh, DC-DC cu ${V(E4, 'dcdc.N_faze', 0)} faze la ${V(E4, 'dcdc.U_dc', 0)} V și invertoare SiC la ${V(E4, 'invertor.f_pwm', 0, 1e-3)} kHz: componente reale, cu fișe tehnice.`,
    `Modelul PMSM d-q cu slăbirea câmpului dă η_max = ${V(E3, 'harta.eta_max', 2, 100)} % și permite v_max fără a depăși I_max sau V_m; modelele Simscape confirmă calculele.`,
    `Cerința de rezervă de 30 % pe ciclul P3 nu este îndeplinită: ${f(r3, 1)} % cu 3 motoare, ${f(r1, 1)} % cu motoarele nefolosite decuplate.`,
    `Consemnul bus-ului, ${V(E4, 'dcdc.U_dc', 0)} V, este chiar U_{dc,max} al motorului: vârfurile simulate ajung la ${V(PORN, 'Udc_max_V', 0)} / ${V(CIC, 'Udc_range_V.1', 0)} / ${V(SLB, 'Udc_max_V', 0)} V; remediu: consemn sub U_{dc,max} sau un motor pentru peste ${f(U_MOT(), 0)} V.`,
  ], { x: MX, y: 3.3, w: 12.1, h: 3.6 }, { size: 15, gap: 8 });
  note(s, `Concluziile urmează cele opt secțiuni. Toate valorile din prezentare sunt citite la generare din fișierele de rezultate ale proiectului: calculele etapelor (MATLAB/Octave, verificate independent în Python), modelele Simulink rulate în GitHub Actions și animațiile generate din aceleași date. Ce am obținut: performanțele cerute, cu componente reale. Ce nu am obținut: rezerva de energie de 30 % pe ciclul P3; cauza (pierderile de mers în gol ale motoarelor la sarcină mică) și remediul (decuplarea, un motor de croazieră, mai multă energie) sunt identificate. Tot deschis: vârful de ${V(SLB, 'Udc_max_V', 0)} V al bus-ului la slăbirea câmpului (și ${V(PORN, 'Udc_max_V', 0)} / ${V(CIC, 'Udc_range_V.1', 0)} V la pornire și pe ciclu) trece de U_dc,max = ${f(U_MOT(), 0)} V al motorului, pentru că consemnul este chiar această limită; frânarea recuperativă preia ${V(E3, 'tema.cota_rec', 1, 100)} % din forță.`);
}
{ // Prezentarea web
  const s = continut('Figurile 3D interactive: prezentarea web', 'Materiale interactive');
  // O figură mare (grupul de propulsie) și celelalte patru mici, în varianta deschisă (contrast bun pe fondul închis).
  const erou = ['design/grup-propulsie/shots/02-tractiune-light.png', 'grupul de propulsie: fluxul de putere la tracțiune'];
  const mici = [
    ['design/motor-ym720/shots/apart-light.png', 'motorul YM720'],
    ['design/unitate-propulsie-spate/shots/02-desfacut-light.png', 'unitatea spate'],
    ['design/modul-baterie/shots/asamblat-light.png', 'modulul 10s31p'],
    ['design/pachet-baterie/shots/01-inchis-light.png', 'pachetul 190s31p'],
  ];
  const ex = MX, ey = 1.55, ew = 7.0, eh = 4.4;
  imagine(s, erou[0], { x: ex, y: ey, w: ew, h: eh });
  s.addText(erou[1], { x: ex, y: ey + eh + 0.05, w: ew, h: 0.28, fontFace: FB, fontSize: 12, bold: true, color: C.text, margin: 0, align: 'center' });
  mici.forEach((sh, i) => {
    const w = 2.3, h = 1.82, x = ex + ew + 0.28 + (i % 2) * (w + 0.15), y = ey + Math.floor(i / 2) * (h + 0.4);
    imagine(s, sh[0], { x, y, w, h });
    s.addText(sh[1], { x, y: y + h + 0.03, w, h: 0.26, fontFace: FB, fontSize: 11.5, bold: true, color: C.text, margin: 0, align: 'center' });
  });
  puncte(s, [
    ['Prezentarea web:', 'aceleași secțiuni, cu randările, animațiile și figurile vii.'],
    ['Cinci figuri izometrice:', 'se desfac pe subansambluri la atingere sau la trecerea cu mouse-ul; fără server, fără internet.'],
  ], { x: MX, y: 6.36, w: 12.1, h: 0.66 }, { size: 12.5, gap: 2 });
  note(s, 'Pentru demonstrația live a componentelor: prezentarea web (prezentare/web/index.html) și cele cinci figuri interactive din design/. Fiecare figură este o pagină HTML de sine stătătoare: la trecerea cu mouse-ul se desface pe subansambluri, iar un text spune ce este fiecare piesă și ce valori din proiect folosește. Fișierele: design/<figura>/<figura>.html. Figurile folosesc kitul de anatomie izometrică (licență MIT).');
}
const CREDITE = continut('Credite', 'Credite');
function crediteFinal() { // după ce se cunosc numerele slide-urilor cu caroseria
  const s = CREDITE;
  const cu = SLIDES.map((x, i) => (x.caroserie ? i + 1 : null)).filter(Boolean);
  puncte(s, [
    ['Model 3D al caroseriei:', `Mercedes-AMG GT 4-Door Coupé (X290) — model 3D de ZapupaNekra, Sketchfab, licență CC BY 4.0; proveniența modelului nu poate fi verificată independent. Apare pe slide-urile ${cu.join(', ')}.`],
    ['Grupul de propulsie:', 'modelat în acest proiect (motoare, reductoare, invertoare, DC-DC, pachet, celule), după cotele din fișele tehnice; pachetul apare scalat în scena cu caroseria (vezi secțiunea 3).'],
    ['Randări și animații 3D:', 'Blender 4.2 LTS (Cycles), scripturi proprii.'],
    ['Animațiile cu formule:', 'Remotion, cu cifrele citite din rezultatele proiectului.'],
    ['Figurile interactive:', 'anatomy kit (licență MIT).'],
    ['Simulare:', 'MATLAB R2023b, Simulink, Simscape Electrical, Powertrain Blockset, rulate în GitHub Actions; calcule în MATLAB/Octave și Python.'],
    ['Prezentarea:', 'generată cu pptxgenjs din fișierele de rezultate.'],
    ['Mărci:', 'Mercedes-Benz, Mercedes-AMG, YASA, Molicel, Wolfspeed sunt mărci ale deținătorilor lor, folosite doar descriptiv; nu am adăugat sigle. Sigla vizibilă pe caroserie face parte din modelul 3D.'],
  ], { x: MX, y: 1.6, w: 12.1, h: 5.3 }, { size: 14, gap: 9 });
  note(s, 'Creditele materialelor folosite. Modelul 3D al caroseriei aparține autorului ZapupaNekra (Sketchfab, CC BY 4.0); tot ce ține de grupul de propulsie a fost modelat în acest proiect. Numele de producători sunt folosite doar pentru a descrie componentele reale alese. Fișierele: proveniența modelului 3D în media/blender/README.md; cotele grupului de propulsie în design/*/model.mjs; scripturile Blender în media/blender/; animațiile cu formule în media/formule/ (cifrele din media/formule/src/date.json); licența kitului în design/LICENSE-anatomy-kit; generatorul acestei prezentări: prezentare/genereaza_prezentare.js.');
}

// ---------------------------------------------------------------- structura prezentării (numerele slide-urilor sunt cunoscute acum)
{
  CUR = SLIDES.find(x => x.s === AGENDA);
  const s = AGENDA;
  SECT.forEach((sec, i) => {
    const end = i < SECT.length - 1 ? SECT[i + 1].start - 1 : SLIDES.length;
    const x = MX + (i % 4) * 3.07, y = 1.65 + Math.floor(i / 4) * 2.55;
    panou(s, x, y, 2.9, 2.3, i === 0 ? C.dim : C.cyan);
    s.addText(String(sec.nr).padStart(2, '0'), { x: x + 0.25, y: y + 0.12, w: 1.2, h: 0.75, fontFace: FH, fontSize: 40, color: C.cyan, margin: 0, valign: 'middle' });
    s.addText(sec.titlu, { x: x + 0.25, y: y + 0.88, w: 2.55, h: 0.72, fontFace: FB, fontSize: 15, bold: true, color: C.text, margin: 0, valign: 'top' });
    s.addText([{ text: `slide-urile ${sec.start}–${end}\n`, options: { color: C.mute } }, { text: i === 0 ? 'toți studenții' : PH, options: { color: i === 0 ? C.mute : C.amber, bold: true } }],
      { x: x + 0.25, y: y + 1.62, w: 2.55, h: 0.6, fontFace: FB, fontSize: 12, margin: 0, valign: 'top' });
  });
  note(s, `Prezentarea urmează structura P12, în opt secțiuni; fiecare începe cu un slide de separare pe care se trece numele studentului care o prezintă (aproximativ 5 minute pe student). Completați numele pe acest slide și pe separatoare. Total: ${SLIDES.length} slide-uri.`);
}

crediteFinal();

// ---------------------------------------------------------------- subsolul fiecărui slide: sursele datelor, lipsurile, numărul
SLIDES.forEach((sl, i) => {
  const s = sl.s;
  if (sl.tip === 'continut') {
    // fișierele din același director se grupează: dir/{a, b}.json — subsolul rămâne pe cel mult două rânduri
    const grup = new Map();
    [...sl.src].filter(x => !x.endsWith('.png')).forEach(x => {
      const d = path.posix.dirname(x), b = path.posix.basename(x), e = path.posix.extname(b);
      const k = d + '|' + e;
      if (!grup.has(k)) grup.set(k, { d, e, b: [] });
      grup.get(k).b.push(b.slice(0, b.length - e.length));
    });
    const src = [...grup.values()].map(g => (g.b.length === 1 ? `${g.d}/${g.b[0]}${g.e}` : `${g.d}/{${g.b.join(', ')}}${g.e}`));
    if (src.length) s.addText('Date: ' + src.join('  ·  '), { x: MX, y: 7.0, w: 10.75, h: 0.4, fontFace: FB, fontSize: 7.5, color: C.dim, margin: 0, valign: 'bottom' });
  }
  if (sl.lipsa.length) {
    s.addText('— lipsește: ' + sl.lipsa.join('  ·  '), { x: MX, y: 6.82, w: 11.5, h: 0.26, fontFace: FB, fontSize: 8, color: C.red, margin: 0, valign: 'middle', fit: 'shrink' });
  }
  if (sl.tip !== 'titlu') s.addText(`${i + 1} / ${SLIDES.length}`, { x: W - 1.5, y: 7.1, w: 1.0, h: 0.26, fontFace: FB, fontSize: 9, color: C.dim, align: 'right', margin: 0, valign: 'middle' });
  // tranziția spre acest slide: Morph între slide-uri consecutive cu același aspect, altfel Fade
  const prev = SLIDES[i - 1];
  sl.tr = sl.tip === 'separator' ? 'fade-med' : (prev && sl.fel !== 'altul' && prev.fel === sl.fel ? 'morph' : 'fade-fast');
});
const NR_PLATFORMA = SLIDES.findIndex(x => x.tip === 'separator' && x.sect && x.sect.nr === 7) + 1;

// ---------------------------------------------------------------- tranziții și pornirea automată a clipurilor (XML)
// pptxgenjs nu scrie tranziții și nici nodul <p:timing>; le adăugăm în XML-ul fiecărui slide.
const NS_MC = 'http://schemas.openxmlformats.org/markup-compatibility/2006';
const NS_P159 = 'http://schemas.microsoft.com/office/powerpoint/2015/09/main';
function xmlTranzitie(tr) {
  if (tr === 'morph') {
    return `<mc:AlternateContent xmlns:mc="${NS_MC}"><mc:Choice xmlns:p159="${NS_P159}" Requires="p159"><p:transition spd="slow"><p159:morph option="byObject"/></p:transition></mc:Choice>`
      + '<mc:Fallback><p:transition spd="slow"><p:fade/></p:transition></mc:Fallback></mc:AlternateContent>';
  }
  return `<p:transition spd="${tr === 'fade-med' ? 'med' : 'fast'}"><p:fade/></p:transition>`;
}
// Un clip pe slide: pornește singur, după tranziție („Start: Automatically” în PowerPoint).
function xmlTiming(spid, ms) {
  return '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>'
    + '<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>'
    + '<p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst>'
    + '<p:par><p:cTn id="4" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'
    + '<p:par><p:cTn id="5" presetID="1" presetClass="mediacall" presetSubtype="0" fill="hold" nodeType="afterEffect"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>'
    + `<p:cmd type="call" cmd="playFrom(0.0)"><p:cBhvr><p:cTn id="6" dur="${ms}" fill="hold"/><p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl></p:cBhvr></p:cmd>`
    + '</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>'
    + '</p:childTnLst></p:cTn><p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>'
    + '<p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst></p:seq>'
    + `<p:video><p:cMediaNode vol="80000"><p:cTn id="7" fill="hold" display="0"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst></p:cTn><p:tgtEl><p:spTgt spid="${spid}"/></p:tgtEl></p:cMediaNode></p:video>`
    + '</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>';
}
function animaSlide(xml, sl) {
  let extra = xmlTranzitie(sl.tr);
  if (sl.video.length) {
    const v = sl.video[0];
    const m = xml.match(new RegExp(`<p:cNvPr id="(\\d+)" name="${v.nume.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
    if (m) extra += xmlTiming(m[1], v.ms);
    else console.log(`ATENȚIE: nu găsesc clipul „${v.nume}” în XML; nu pornește automat.`);
  }
  return xml.replace('</p:clrMapOvr></p:sld>', '</p:clrMapOvr>' + extra + '</p:sld>');
}

// ---------------------------------------------------------------- scriere
const out = path.join(__dirname, VARIANTE[ARG]);
(async () => {
  const JSZip = require('jszip');
  const src = await JSZip.loadAsync(await pres.write({ outputType: 'nodebuffer' }));
  const dst = new JSZip();
  for (const [name, entry] of Object.entries(src.files)) {
    if (entry.dir) continue;
    if (/^ppt\/slides\/slide\d+\.xml$/.test(name)) {
      // pptxgenjs scrie un al doilea <a:pPr> în mijlocul paragrafului pentru rulajele fără „bullet”: îl eliminăm.
      let xml = (await entry.async('string')).replace(/(<\/a:r>)<a:pPr\b[^>]*?(?:\/>|>[\s\S]*?<\/a:pPr>)/g, '$1');
      xml = xml.replace(/§PLATFORMA§/g, String(NR_PLATFORMA));
      const sl = SLIDES[+name.match(/slide(\d+)\.xml$/)[1] - 1];
      if (!xml.includes('</p:clrMapOvr></p:sld>')) console.log(`ATENȚIE: ${name} nu are structura așteptată; fără tranziție.`);
      else xml = animaSlide(xml, sl);
      dst.file(name, xml, { createFolders: false });
    } else if (/^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(name)) {
      dst.file(name, (await entry.async('string')).replace(/§PLATFORMA§/g, String(NR_PLATFORMA)), { createFolders: false });
    } else if (/\.(mp4|png|jpe?g)$/i.test(name)) {
      dst.file(name, await entry.async('nodebuffer'), { createFolders: false, compression: 'STORE' });
    } else dst.file(name, await entry.async('nodebuffer'), { createFolders: false });
  }
  fs.writeFileSync(out, await dst.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  fs.rmSync(TMP, { recursive: true, force: true });
  const mb = fs.statSync(out).size / 1048576;
  console.log(`Scris: ${out} (varianta ${CU_VIDEO ? 'completă, cu video' : 'ușoară, fără video'}; ${SLIDES.length} slide-uri, ${mb.toFixed(1)} MB)`);
  if (CU_VIDEO) {
    console.log('Clipuri înglobate: ' + MEDIA_FOLOSITE.join(', '));
    const nefolosite = Object.keys(SHOT).filter(k => !VIDEO_OK.has(k)).map(k => SHOT[k][0]);
    if (nefolosite.length) console.log('Shot-uri înlocuite cu imagini statice (MP4 inexistent sau peste buget): ' + nefolosite.join(', '));
  } else {
    console.log(`Fără video: ${AFISE.length} clipuri înlocuite cu imaginea-afiș (${AFISE.join(', ')}).`);
    if (mb > 15) console.log(`ATENȚIE: varianta ușoară are ${mb.toFixed(1)} MB, peste ținta de 15 MB.`);
  }
  if (AVERT_HD.length) console.log('ATENȚIE: imagini pe tot slide-ul sub 1000 px (se înlocuiesc singure când clipul ajunge la 1080 p):\n  ' + [...new Set(AVERT_HD)].join('\n  '));
  if (LIPSA.length) console.log('Valori lipsă („—” pe slide):\n  ' + LIPSA.join('\n  '));
})();
