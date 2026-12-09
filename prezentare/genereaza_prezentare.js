// Generează prezentarea de susținere a proiectului CCA: prezentare/CCA_Prezentare_Proiect.pptx
//
//   cd prezentare && npm install && node genereaza_prezentare.js
//
// Structura urmează cerința din suportul de curs P12 (8 secțiuni, fiecare cu slide de separare, ca prezentarea
// să se poată împărți între studenți):
//   1. Date de identificare  2. Tema de proiectare  3. Documentarea tehnică preparatorie
//   4. Alegerea principalelor componente  5. Schema bloc a acționării  6. Simulare
//   7. Prezentarea rezultatelor obținute  8. Optimizări posibile și concluzii
//
// Toate valorile numerice se citesc din fișierele de rezultate ale etapelor (aceleași fișiere pe care le citesc
// modelele Simulink), iar rezultatele simulărilor Simulink din simulink/rezultate/ (scrise de GitHub Actions pe
// MATLAB R2023b). Dacă un rezultat Simulink lipsește, slide-ul arată „—” și spune ce trebuie rulat.
// Datele componentelor reale (fișe tehnice) vin din research_notes/Componente reale și fișe tehnice/*.md.
'use strict';
const fs = require('fs');
const path = require('path');
const pptxgen = require('pptxgenjs');

const ROOT = path.join(__dirname, '..');
const rd = (...p) => path.join(ROOT, ...p);
const json = (...p) => { try { return JSON.parse(fs.readFileSync(rd(...p), 'utf8')); } catch (e) { return null; } };

// ---------------------------------------------------------------- date
const E2 = json('etapa2-calcule', 'rezultate', 'rezultate_python.json');
const E3 = json('etapa3-tema-motor', 'rezultate', 'rezultate_python.json');
const E4 = json('etapa4-convertoare', 'rezultate', 'rezultate_python.json');
const MOT = json('etapa3-tema-motor', 'date', 'motor_ales.json');
const P = json('simulink', 'rezultate', 'parametri_tractiune.json');        // parametrii exacți ai modelelor
for (const [n, v] of Object.entries({ E2, E3, E4, MOT, P })) {
  if (!v) throw new Error(`Lipsește fișierul de date ${n}; rulați întâi calculele etapelor (ruleaza_tot).`);
}
// Rezultatele simulărilor Simulink (pot lipsi înainte de rularea GitHub Actions)
const SIMF = {
  'pmsm_ciclu.json': json('simulink', 'rezultate', 'pmsm_ciclu.json'),              // PMSM, varianta medie, ciclul P3
  'pmsm_pornire.json': json('simulink', 'rezultate', 'pmsm_pornire.json'),          // PMSM, varianta cu comutație
  'incarcator.json': json('simulink', 'rezultate', 'incarcator.json'),              // încărcătorul CC-CV
  'vehicul_performanta.json': json('simulink', 'rezultate', 'vehicul_performanta.json'),
  'vehicul_cicluri.json': json('simulink', 'rezultate', 'vehicul_cicluri.json'),
  'vehicul_autonomie.json': json('simulink', 'rezultate', 'vehicul_autonomie.json'),
  'pmsm_slabire_camp.json': json('simulink', 'rezultate', 'pmsm_slabire_camp.json'),
};
const CICLU = SIMF['pmsm_ciclu.json'], PORNIRE = SIMF['pmsm_pornire.json'], INC = SIMF['incarcator.json'];
const VP = SIMF['vehicul_performanta.json'], VC = SIMF['vehicul_cicluri.json'], VA = SIMF['vehicul_autonomie.json'];
const SLAB = SIMF['pmsm_slabire_camp.json'];

const M = E2.medie, CST = E2.constante, CEL = E2.celula;
const T = E3.tema, MO = E3.motor, S = E3.sim;
const D = E4.dcdc, CH = E4.chopper, CHG = E4.incarcator;
const FTP = VC && VC.FTP75 ? VC.FTP75 : null;
const UNM = VA && VA.un_motor ? VA.un_motor : null;                          // ciclul P3 cu un singur motor activ
const IMAX = P.Imax !== undefined ? P.Imax : P.verificare.Imax_A;            // curentul de fază de vârf al PMSM
const KV = P.kV !== undefined ? P.kV : 0.95;                                 // rezerva de tensiune a slăbirii de câmp
const palier = n => (S.C.palier || []).find(x => x.N_activ === n) || null;    // etapa 3: palierul P3 cu N motoare active
const PAL1 = palier(1), PAL3 = palier(3);

function csv(file) {
  const lines = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/);
  const head = lines[0].split(',');
  return lines.slice(1).map(l => {
    const c = l.split(','); const o = {};
    head.forEach((h, i) => { o[h] = isNaN(+c[i]) || c[i] === '' ? c[i] : +c[i]; });
    return o;
  });
}
const VEH = csv(rd('etapa2-calcule', 'date', 'date_documentare.csv'));

// Format românesc: virgulă zecimală, spațiu fin (nedespărțibil) la mii.
function f(x, d = 0) {
  if (typeof x !== 'number' || !Number.isFinite(x)) return '—';
  const s = Math.abs(x).toFixed(d).split('.');
  s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (x < 0 && /[1-9]/.test(s.join('')) ? '−' : '') + s.join(',');
}
// Notație științifică: −1,9·10⁻¹⁴
function fsci(x, d = 1) {
  if (typeof x !== 'number' || !Number.isFinite(x)) return '—';
  if (x === 0) return '0';
  const e = Math.floor(Math.log10(Math.abs(x)));
  const sup = String(e).replace('-', '⁻').replace(/\d/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]);
  return f(x / 10 ** e, d) + ' × 10' + sup;
}
const has = o => o !== null && o !== undefined;
const sim = (o, k, d = 1, scale = 1) => (has(o) && typeof o[k] === 'number' ? f(o[k] * scale, d) : '—');
const at = (o, k, i, d = 1) => (has(o) && Array.isArray(o[k]) && typeof o[k][i] === 'number' ? f(o[k][i], d) : '—');
const num = (o, k, i) => (has(o) && Array.isArray(o[k]) ? o[k][i] : (has(o) ? o[k] : undefined));

// ---------------------------------------------------------------- mărimi derivate (din aceleași date)
const VMAX = M.date.vmax;                                                     // [m/s]
const vLaNmax = MOT.n_max_rpm * Math.PI / 30 * P.r / P.gear * 3.6;            // v la n_max [km/h]
const iNecesar = n => n * 2 * Math.PI * P.r / (60 * VMAX);                    // raportul pentru v_max la n_max dat
const Proti = (rho, fr, v) => (0.5 * rho * M.date.S * M.date.Cx * v * v + fr * M.date.M * CST.g) * v;   // puterea la roți
const TPANTA = P.Tpanta !== undefined ? P.Tpanta : M.date.M * CST.g * P.r / (P.gear * T.eta_rd);
// Referințele FOC la accelerare la maxim, cu legea din comanda_tractiune.m (slăbire de câmp + cercul de curent)
function focRef(vkmh) {
  const wm = vkmh / 3.6 / P.r * P.gear;
  const Tm = Math.min(P.Tdrive, P.Pdrive / Math.max(wm, 1));
  let iq = Tm / P.Kt;
  const we = Math.max(P.pp * wm, P.pp);
  const psiDisp = KV * P.bus / Math.sqrt(3) / we;
  const psid2 = psiDisp ** 2 - (P.Lq * iq) ** 2;
  let id = Math.min(0, (Math.sqrt(Math.max(psid2, 0)) - P.psi) / P.Ld);
  id = Math.max(id, -IMAX);
  iq = Math.min(iq, Math.sqrt(IMAX ** 2 - id ** 2));
  return { id, iq, i: Math.hypot(id, iq), T: Tm };
}
let vBaza = NaN;
for (let v = 1; v <= 400; v += 0.5) { if (focRef(v).id < -0.5) { vBaza = v; break; } }

// ---------------------------------------------------------------- aspect
const C = {
  ink: '17212B', ink2: '22303D', teal: '0E9AA7', tealDark: '0A6F78', amber: 'E89B2C', amberDark: '9A5A06', red: 'C8414F',
  green: '3E8E5E', gray: '5B6670', muted: '8A96A3', light: 'EEF3F6', line: 'D5DDE3', white: 'FFFFFF', text: '1C2630',
};
const FONT_H = 'Cambria', FONT_B = 'Calibri';
const MX = 0.6;
const PH = '[Nume Prenume, grupa]';                                           // date de completat

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.author = 'Proiect CCA';
pres.title = 'Sistem de propulsie electrică cu 3 PMSM – proiect CCA';
pres.subject = 'Concepția Asistată de Calculator a Acționărilor Electrice';
pres.theme = { headFontFace: FONT_H, bodyFontFace: FONT_B };

pres.defineSlideMaster({
  title: 'TITLU', background: { color: C.ink },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: MX, y: 2.0, w: 11.5, h: 1.75, fontFace: FONT_H, fontSize: 40, bold: true, color: C.white, valign: 'bottom', align: 'left', margin: 0 }, text: '' } },
    { placeholder: { options: { name: 'body', type: 'body', x: MX, y: 3.95, w: 11.5, h: 1.1, fontFace: FONT_B, fontSize: 20, color: 'C9D3DC', valign: 'top', align: 'left', margin: 0 }, text: '' } },
  ],
});
pres.defineSlideMaster({
  title: 'SECTIUNE', background: { color: C.ink },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 3.0, y: 2.45, w: 9.7, h: 1.4, fontFace: FONT_H, fontSize: 40, bold: true, color: C.white, valign: 'bottom', align: 'left', margin: 0 }, text: '' } },
    { placeholder: { options: { name: 'body', type: 'body', x: 3.0, y: 3.95, w: 9.7, h: 1.4, fontFace: FONT_B, fontSize: 18, color: 'C9D3DC', valign: 'top', align: 'left', margin: 0 }, text: '' } },
  ],
  slideNumber: { x: 12.3, y: 6.95, w: 0.6, h: 0.3, fontFace: FONT_B, fontSize: 10, color: C.muted, align: 'right' },
});
pres.defineSlideMaster({
  title: 'CONTINUT', background: { color: C.white },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: MX, y: 0.32, w: 11.1, h: 0.85, fontFace: FONT_H, fontSize: 30, bold: true, color: C.ink, valign: 'middle', align: 'left', margin: 0 }, text: '' } },
    { text: { text: 'CCA · Sistem de propulsie electrică cu 3 PMSM', options: { x: MX, y: 6.98, w: 8, h: 0.3, fontFace: FONT_B, fontSize: 10, color: C.muted, margin: 0 } } },
  ],
  slideNumber: { x: 12.13, y: 6.95, w: 0.6, h: 0.3, fontFace: FONT_B, fontSize: 10, color: C.muted, align: 'right' },
});

// ---------------------------------------------------------------- componente
let sectionNow = '', slideNo = 0;
const SECTIUNI = [];                                    // {nr, titlu, start} pentru slide-ul cu structura
function section(nr, title) { pres.addSection({ title: `${nr}. ${title}` }); sectionNow = `${nr}. ${title}`; SECTIUNI.push({ nr, titlu: title, start: slideNo + 1 }); }
function slide(master = 'CONTINUT') { slideNo++; return pres.addSlide({ masterName: master, sectionTitle: sectionNow }); }

// Motivul vizual: eticheta rotundă cu suportul de curs (P2, C3, SIM …), în colțul din dreapta-sus.
function chip(s, label, color = C.teal) {
  s.addShape(pres.shapes.OVAL, { x: 11.95, y: 0.37, w: 0.78, h: 0.78, fill: { color }, line: { color }, objectName: 'Eticheta curs' });
  s.addText(label, { x: 11.95, y: 0.37, w: 0.78, h: 0.78, fontFace: FONT_B, fontSize: label.length > 3 ? 11 : 14, bold: true, color: C.white, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
}
function title(s, t, label, color) { s.addText(t, { placeholder: 'title' }); if (label) chip(s, label, color); }

function pngSize(file) {
  const b = fs.readFileSync(file);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}
const exists = rel => fs.existsSync(rd(...rel.split('/')));
const pick = (...rels) => rels.find(exists) || rels[0];
// Imagine încadrată (fără deformare) în caseta dată; dacă lipsește, o casetă care spune de unde vine.
function figure(s, rel, box, caption) {
  const file = rd(...rel.split('/'));
  if (!fs.existsSync(file)) {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { ...box, fill: { color: C.light }, line: { color: C.line, dashType: 'dash' }, rectRadius: 0.08, objectName: 'Figura lipsa' });
    s.addText([{ text: (caption ? caption + '\n\n' : ''), options: { bold: true, color: C.ink } },
      { text: 'Figura se generează în GitHub Actions (MATLAB R2023b):\n', options: {} }, { text: rel, options: { italic: true } }],
    { x: box.x + 0.2, y: box.y + 0.2, w: box.w - 0.4, h: box.h - 0.4, fontFace: FONT_B, fontSize: 12, color: C.gray, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
    return;
  }
  const { w, h } = pngSize(file);
  const capH = caption ? 0.32 : 0;
  const bw = box.w, bh = box.h - capH;
  const k = Math.min(bw / w, bh / h);
  const iw = w * k, ih = h * k;
  s.addImage({ path: file, x: box.x + (bw - iw) / 2, y: box.y + (bh - ih) / 2, w: iw, h: ih, altText: caption || rel });
  if (caption) s.addText(caption, { x: box.x, y: box.y + box.h - capH + 0.04, w: box.w, h: capH - 0.04, fontFace: FONT_B, fontSize: 10, italic: true, color: C.gray, align: 'center', margin: 0, isTextBox: true });
}
// Card cu o valoare mare și eticheta ei.
function stat(s, x, y, w, h, value, label, color = C.teal, dark = false) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, fill: { color: dark ? C.ink2 : C.light }, line: { color: dark ? C.ink2 : C.light }, rectRadius: 0.1, objectName: 'Card ' + label.slice(0, 24) });
  s.addText(value, { x: x + 0.2, y: y + 0.1, w: w - 0.4, h: h * 0.5, fontFace: FONT_H, fontSize: h > 1.5 ? 32 : (h >= 1.15 ? 24 : 20), bold: true, color, valign: 'bottom', margin: 0, fit: 'shrink', isTextBox: true });
  s.addText(label, { x: x + 0.2, y: y + h * 0.56, w: w - 0.4, h: h * 0.4, fontFace: FONT_B, fontSize: 12, color: dark ? 'C9D3DC' : C.gray, valign: 'top', margin: 0, isTextBox: true });
}
// Listă cu puncte (fiecare element poate fi text sau [titlu îngroșat, rest]).
function bullets(s, items, box, size = 15, color = C.text) {
  const runs = [];
  items.forEach((it, i) => {
    const last = i === items.length - 1;
    if (Array.isArray(it)) {
      runs.push({ text: it[0] + ' ', options: { bold: true, bullet: true } });
      runs.push({ text: it[1], options: { breakLine: !last } });
    } else runs.push({ text: it, options: { bullet: true, breakLine: !last } });
  });
  s.addText(runs, { ...box, fontFace: FONT_B, fontSize: size, color, valign: 'top', paraSpaceAfter: 6, margin: 0.02, isTextBox: true });
}
// Tabel cu antet colorat; rows = [[...], ...]; o celulă poate fi text sau {text, options}; rândul `hi` evidențiat.
function table(s, header, rows, box, opt = {}) {
  const fs_ = opt.size || 12;
  const head = header.map(h => ({ text: h, options: { bold: true, color: C.white, fill: { color: opt.color || C.ink }, fontSize: fs_, valign: 'middle' } }));
  const body = rows.map((r, i) => r.map((c, j) => {
    const cell = (c !== null && typeof c === 'object') ? c : { text: String(c) };
    return {
      text: cell.text,
      options: {
        fontSize: fs_, color: C.text, bold: opt.hi === i || (opt.boldFirst && j === 0), fill: { color: opt.hi === i ? 'DDF1F3' : (i % 2 ? 'F6F8FA' : C.white) },
        align: j === 0 || (opt.left || []).includes(j) ? 'left' : (opt.align || 'center'), valign: 'middle', ...(cell.options || {}),
      },
    };
  }));
  s.addTable([head, ...body], { x: box.x, y: box.y, w: box.w, colW: opt.colW, rowH: opt.rowH || 0.32, fontFace: FONT_B, border: { type: 'solid', pt: 0.5, color: C.line }, margin: [0.03, 0.07, 0.03, 0.07] });
}
const sursa = t => ({ text: t, options: { bold: true, color: t === 'confirmat' ? C.green : (t === 'calcul' ? C.tealDark : C.amberDark) } });
const okCell = (b, ok = 'DA', nu = 'NU') => ({ text: b ? ok : nu, options: { bold: true, color: b ? C.green : C.red } });
// Casetă de bloc pentru schemele desenate (fluxul de date, schema de comandă).
function box(s, x, y, w, h, text, color, sub, fontSize = 13) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, fill: { color }, line: { color }, rectRadius: 0.08, objectName: 'Bloc ' + text.slice(0, 24) });
  const runs = [{ text, options: { bold: true, fontSize, color: C.white, breakLine: !!sub } }];
  if (sub) runs.push({ text: sub, options: { fontSize: Math.max(fontSize - 3, 10), color: 'E6EEF2' } });
  s.addText(runs, { x, y, w, h, fontFace: FONT_B, align: 'center', valign: 'middle', margin: 0.04, isTextBox: true });
}
function arrow(s, x1, y1, x2, y2, color = C.gray) {
  s.addShape(pres.shapes.LINE, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1) || 0.001, h: Math.abs(y2 - y1) || 0.001, flipH: x2 < x1, flipV: y2 < y1, line: { color, width: 1.5, endArrowType: 'triangle' } });
}
function seg(s, x1, y1, x2, y2, color = C.muted, width = 1.5) {
  s.addShape(pres.shapes.LINE, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1) || 0.001, h: Math.abs(y2 - y1) || 0.001, flipH: x2 < x1, flipV: y2 < y1, line: { color, width } });
}
// Card cu titlu îngroșat și text (pentru grile de idei, ecuații, pierderi).
function card(s, x, y, w, h, head, body, color = C.teal, size = 13) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, fill: { color: C.light }, line: { color: C.light }, rectRadius: 0.08, objectName: 'Card ' + head.slice(0, 24) });
  s.addText([{ text: head, options: { bold: true, color, fontSize: size + 1, breakLine: true } }, ...(Array.isArray(body) ? body : [{ text: body, options: {} }])],
    { x: x + 0.15, y: y + 0.1, w: w - 0.3, h: h - 0.2, fontFace: FONT_B, fontSize: size, color: C.text, valign: 'top', margin: 0, paraSpaceAfter: 3, isTextBox: true });
}
const chartBase = () => ({
  dataLabelFontFace: '+mn-lt', catAxisLabelFontFace: '+mn-lt', valAxisLabelFontFace: '+mn-lt', titleFontFace: '+mn-lt', legendFontFace: '+mn-lt',
  catAxisLabelFontSize: 11, valAxisLabelFontSize: 10, dataLabelFontSize: 10, catAxisLabelColor: C.gray, valAxisLabelColor: C.muted, dataLabelColor: C.gray,
  valGridLine: { color: 'E3E8EC', size: 0.5 }, catGridLine: { style: 'none' }, titleFontSize: 13, titleColor: C.ink, showTitle: true,
});
function note(s, t) { s.addNotes(t); }
// Slide de separare: numărul secțiunii, titlul, conținutul și cine prezintă (de completat).
function divider(nr, t, sub, notes) {
  const s = slide('SECTIUNE'); s.addText(t, { placeholder: 'title' }); s.addText(sub, { placeholder: 'body' });
  s.addText(String(nr), { x: MX, y: 2.3, w: 2.0, h: 2.6, fontFace: FONT_H, fontSize: 140, bold: true, color: C.teal, margin: 0, isTextBox: true });
  s.addText([{ text: 'Prezintă: ', options: { color: 'C9D3DC' } }, { text: PH, options: { color: C.amber, bold: true } }],
    { x: 3.0, y: 5.55, w: 9.7, h: 0.45, fontFace: FONT_B, fontSize: 16, margin: 0, isTextBox: true });
  note(s, notes);
  return s;
}

// ================================================================== 1. DATE DE IDENTIFICARE
section(1, 'Date de identificare');
{ // Titlu cu datele de identificare cerute în P12
  const s = slide('TITLU');
  s.addText([
    { text: 'Universitatea Națională de Știință și Tehnologie POLITEHNICA București', options: { bold: true, breakLine: true } },
    { text: '[Facultatea …]', options: { color: C.amber, bold: true } },
  ], { x: MX, y: 0.55, w: 9.9, h: 0.8, fontFace: FONT_B, fontSize: 16, color: 'DCE4EA', valign: 'top', margin: 0, isTextBox: true });
  s.addShape(pres.shapes.OVAL, { x: 10.95, y: 0.5, w: 1.6, h: 1.6, fill: { color: C.teal }, line: { color: C.teal }, objectName: 'Eticheta titlu' });
  s.addText('3×\nPMSM', { x: 10.95, y: 0.5, w: 1.6, h: 1.6, fontFace: FONT_H, fontSize: 22, bold: true, color: C.white, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
  s.addText('Concepția Asistată de Calculator a Acționărilor Electrice – Proiect', { placeholder: 'title' });
  s.addText(`Sistem de propulsie electrică cu 3 PMSM ${MOT.nume} · referință: Mercedes-AMG GT 63`, { placeholder: 'body' });
  const col = (x, w, lab, lines, big = false) => s.addText([
    { text: lab, options: { color: C.muted, fontSize: 12, breakLine: true } },
    ...lines.map((l, i) => ({ text: l, options: { color: l.startsWith('[') ? C.amber : C.white, bold: true, fontSize: big ? 18 : 14, breakLine: i < lines.length - 1 } })),
  ], { x, y: 5.25, w, h: 1.7, fontFace: FONT_B, valign: 'top', margin: 0, paraSpaceAfter: 2, isTextBox: true });
  col(MX, 1.7, 'Subgrupa nr.', ['[nr.]'], true);
  col(2.55, 4.9, 'Studenți participanți (nume, prenume, grupa, facultatea)', ['[Nume Prenume, grupa, facultatea]', '[Nume Prenume, grupa, facultatea]', '[Nume Prenume, grupa, facultatea]']);
  col(7.7, 3.0, 'Cadru didactic coordonator', ['[titlu, Nume Prenume]']);
  col(10.95, 1.8, 'Anul școlar', ['2026–2027'], true);
  note(s, 'Date de identificare cerute de P12: universitatea, facultatea, titlul proiectului, subgrupa, studenții (nume, prenume, grupa, facultatea), cadrul didactic coordonator și anul școlar. Câmpurile între paranteze drepte se completează înainte de susținere. Proiectul dimensionează și simulează sistemul de propulsie al unui automobil electric de înaltă performanță cu trei motoare sincrone cu magneți permanenți.');
}
const AGENDA = slide();   // se completează la final, când se cunosc numerele slide-urilor
title(AGENDA, 'Structura prezentării și împărțirea pe studenți');

// ================================================================== 2. TEMA DE PROIECTARE
section(2, 'Tema de proiectare');
divider(2, 'Tema de proiectare', 'Caracteristicile cerute pentru PMSM, reductor și baterie și caracteristicile vehiculului de propulsat',
  'Tema rezultă din calculele P2–P4 pentru vehiculul mediu al documentării. Slide-ul următor o prezintă în forma cerută de P12.');
{
  const s = slide(); title(s, 'Tema de proiectare', 'P4');
  s.addText('Să se proiecteze un sistem de propulsie cu acționare electrică care să aibă următoarele caracteristici:', { x: MX, y: 1.2, w: 12.1, h: 0.4, fontFace: FONT_B, fontSize: 15, italic: true, color: C.ink, margin: 0, isTextBox: true });
  const lab = (x, y, w, t) => s.addText(t, { x, y, w, h: 0.32, fontFace: FONT_B, fontSize: 14, bold: true, color: C.tealDark, margin: 0, isTextBox: true });
  lab(MX, 1.7, 6.9, `1. PMSM – ${T.N} × ${MOT.nume} (${MOT.dispunere})`);
  table(s, ['Simbol', 'Mărime', 'Pe motor', `Sistem (${T.N} motoare)`], [
    ['P_n', 'putere nominală', f(MO.P_n / 1000) + ' kW', f(T.N * MO.P_n / 1000) + ' kW'],
    ['U_n', 'tensiune nominală', f(MO.U_n) + ' V', `comună (${f(T.U_conv)} V c.c.)`],
    ['I_n', 'curent nominal', f(MO.I_n, 1) + ' A', f(T.N * MO.I_n, 1) + ' A'],
    ['n', 'turație nominală', f(MO.n_n) + ' rot/min', 'aceeași'],
    ['M_n', 'cuplu nominal', f(MO.M_n) + ' N·m', f(T.N * MO.M_n) + ' N·m'],
    ['P_max', 'putere maximă (30 s)', f(MO.P_max / 1000) + ' kW', f(T.N * MO.P_max / 1000) + ' kW'],
    ['I_max', 'curent maxim *', f(MO.I_max, 1) + ' A', f(T.N * MO.I_max, 1) + ' A'],
    ['M_max', 'cuplu maxim (30 s)', f(MO.M_max) + ' N·m', f(T.N * MO.M_max) + ' N·m'],
  ], { x: MX, y: 2.07, w: 6.9 }, { colW: [0.95, 2.15, 1.7, 2.1], rowH: 0.39, size: 13, boldFirst: true, left: [1] });
  s.addText(`* I_max = ${f(MO.I_max, 1)} A este curentul mașinii de c.c. echivalente (C3, la U_n). Curentul de fază de vârf al PMSM pentru M_max este ${f(IMAX, 0)} A (M_max/K_t, modelul Simulink).`,
    { x: MX, y: 5.72, w: 6.9, h: 0.9, fontFace: FONT_B, fontSize: 12, italic: true, color: C.gray, margin: 0, valign: 'top', isTextBox: true });
  lab(7.85, 1.7, 4.9, '2. Reductor · 3. Baterie');
  table(s, ['Simbol', 'Cerință', 'Valoare'], [
    ['i_rd', 'raport n_roată / n_motor', `${f(T.i_rd, 2)} (1:${f(T.k_rd, 0)})`],
    ['W_bat', `energie: necesară / instalată (${M.baterie.Ns}s${M.baterie.Np}p)`, `${f(T.W_bat_nec / 3.6e6, 1)} / ${f(T.W_bat_inst / 3.6e6, 1)} kWh`],
  ], { x: 7.85, y: 2.07, w: 4.9 }, { colW: [0.8, 2.45, 1.65], rowH: 0.39, size: 13, boldFirst: true, left: [1] });
  lab(7.85, 3.7, 4.9, 'Sistemul trebuie să propulseze un vehicul având:');
  table(s, ['Simbol', 'Mărime (la roți)', 'Valoare'], [
    ['P_rn', `putere la v_max = ${f(VMAX * 3.6, 1)} km/h`, f(T.P_rn / 1000, 1) + ' kW'],
    ['n_rn', 'turație la v_max', f(T.n_rn) + ' rot/min'],
    ['M_rn', 'cuplu la v_max', f(T.M_rn, 1) + ' N·m'],
    ['P_rmax', 'putere maximă (aderență)', f(T.P_rmax / 1000, 1) + ' kW'],
    ['n_rmax', 'turație maximă', f(T.n_rmax) + ' rot/min'],
    ['M_rmax', 'cuplu maxim (aderență)', f(T.M_rmax, 1) + ' N·m'],
  ], { x: 7.85, y: 4.07, w: 4.9 }, { colW: [0.95, 2.4, 1.55], rowH: 0.37, size: 13, boldFirst: true, left: [1] });
  note(s, `Tema în forma cerută de P12. Caracteristicile PMSM sunt ale motorului ales din catalog (${MOT.nume}), pe motor și pentru cele ${T.N} motoare. Reductorul are i_rd = ${f(T.i_rd, 2)}, adică motorul se rotește de ${f(T.k_rd, 0)} ori mai repede decât roata. Energia bateriei vine din ciclul P3 cu 30 % rezervă. Mărimile vehiculului sunt la roți: cele nominale la viteza maximă, cele maxime la accelerarea limitată de aderență. Atenție la I_max: ${f(MO.I_max, 1)} A este curentul modelului de curent continuu echivalent; în Simulink curentul de fază de vârf al PMSM este ${f(IMAX, 0)} A.`);
}

// ================================================================== 3. DOCUMENTARE
section(3, 'Documentarea tehnică preparatorie');
divider(3, 'Documentarea tehnică preparatorie', 'P1–P3 · vehiculele de serie documentate, forțele rezistente, puterea mașinii, energia și autonomia',
  'Secțiunea pornește de la datele a zece automobile electrice de înaltă performanță și ajunge la puterea și energia necesare vehiculului mediu.');
{ // Tabelul vehiculelor documentate
  const s = slide(); title(s, 'Vehiculele documentate și vehiculul mediu', 'P1');
  const prod = new Set(VEH.map(v => v.vehicul.split(' ')[0])).size;
  const nm = n => n.replace(' 4MATIC+ 4-Door Coupé', ' 4-Door').replace(' (Weissach)', ' Weissach').replace('GranTurismo ', 'GT ');
  const n_ = x => (typeof x === 'number' ? x : NaN);
  const rows = VEH.map(v => [nm(v.vehicul), f(v.P_max_kW), f(v.cuplu_Nm), f(v.v_max_kmh), f(v.t_acc_s, 2) + (v.v_acc_kmh !== 100 ? '*' : ''), f(v.masa_kg),
    f(n_(v.baterie_kWh), 1), (v.autonomie_min_km === v.autonomie_max_km ? f(v.autonomie_min_km) : `${f(v.autonomie_min_km)}–${f(v.autonomie_max_km)}`) + ' ' + v.ciclu, f(n_(v.Cx), 3)]);
  rows.push(['Vehicul mediu (folosit în P2)', f(M.date.P_doc / 1000), f(M.date.cuplu_doc), f(VMAX * 3.6, 1), f(M.p2.ta_doc, 2), f(M.date.M), f(M.date.W_bat_doc / 3.6e6, 1), f(M.date.autonomie / 1000), f(M.date.Cx, 3)]);
  table(s, ['Vehicul', 'P_max [kW]', 'M [N·m]', 'v_max [km/h]', '0–100 [s]', 'Masă [kg]', 'Baterie [kWh]', 'Autonomie [km]', 'C_x'], rows,
    { x: MX, y: 1.35, w: 12.1 }, { colW: [3.1, 1.05, 0.95, 1.25, 0.95, 1.0, 1.2, 1.75, 0.85], rowH: 0.4, size: 12, hi: rows.length - 1 });
  s.addText(`${VEH.length} vehicule de serie de la ${prod} producători. * Lucid: 0–96,6 km/h (0–60 mph). Valorile lipsă (C_x) se mediază doar pe vehiculele care le au. Sursele fiecărei valori: etapa1-documentare/CCA_Etapa1_Documentare.xlsx (foaia „Surse”).`,
    { x: MX, y: 6.3, w: 12.1, h: 0.6, fontFace: FONT_B, fontSize: 12, italic: true, color: C.gray, margin: 0, valign: 'top', isTextBox: true });
  note(s, `P12 cere un tabel cu date de la cel puțin 7 producători; aici sunt ${VEH.length} vehicule de la ${prod} producători. Tema se calculează cu media lor (rândul evidențiat): ${f(M.date.M)} kg, ${f(M.date.P_doc / 1000)} kW, ${f(VMAX * 3.6, 1)} km/h. Conceptul AMG GT XX nu intră în medie, fiind prototip. Mercedes-AMG GT 63 este vehiculul de referință cu trei motoare cu flux axial.`);
}
{ // P2 pas cu pas
  const s = slide(); title(s, 'P2 – forțele rezistente și puterea mașinii', 'P2');
  table(s, ['Pas', 'Relația', 'Rezultat'], [
    ['Accelerare documentată', 'a_doc = media v_i / t_i', f(M.p2.a_doc, 2) + ' m/s²'],
    ['Rezistența aerodinamică', 'F_ra = ½·ρ·S·C_x·V_a²', f(M.p2.Fra_Va, 1) + ' N'],
    ['Rezistența la rulare', 'F_f = µ_f·M·g', f(M.p2.Ff, 1) + ' N'],
    ['Forța cerută', 'F_t = F_ra + F_f + M·a', f(M.p2.Ft_doc, 0) + ' N'],
    ['Forța de aderență', `F_a = µ_a·M·g (µ_a = ${f(CST.mu_a, 1)})`, f(M.p2.Fa, 0) + ' N'],
    ['F_t > F_a ⇒ F_t = F_a', 'a = F_a/M, t_a = V_a/a', f(M.p2.a, 2) + ' m/s², ' + f(M.p2.ta, 2) + ' s'],
    ['Puterea maximă la ax', 'P_max = F_a·V_a / 0,99', f(M.p2.P_max / 1000, 1) + ' kW'],
    ['Puterea nominală', 'P_n = (F_ra + F_f)·v_max / 0,99', f(M.p2.P_nom / 1000, 1) + ' kW'],
  ], { x: MX, y: 1.4, w: 7.2 }, { colW: [2.4, 2.8, 2.0], rowH: 0.42, size: 13, hi: 6 });
  s.addChart(pres.charts.BAR, [{ name: 'kW', labels: ['fără limita de aderență', 'P_max (aderență)', 'P_n (v_max)'], values: [M.p2.Pax_fara_aderenta / 1000, M.p2.P_max / 1000, M.p2.P_nom / 1000] }], {
    ...chartBase(), x: 8.1, y: 1.35, w: 4.65, h: 4.2, barDir: 'col', chartColors: [C.teal], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0', dataLabelFontSize: 11,
    showLegend: false, title: 'Puterea la ax [kW]',
  });
  s.addText(`Accelerarea documentată (0–100 km/h în ${f(M.p2.ta_doc, 2)} s) ar cere µ = ${f(M.p2.mu_necesar, 2)} > ${f(CST.mu_a, 1)}: roțile ar patina. Cu aderența din curs, 0–100 km/h durează ${f(M.p2.ta, 2)} s.`, { x: 8.1, y: 5.65, w: 4.65, h: 1.1, fontFace: FONT_B, fontSize: 13, color: C.text, margin: 0, isTextBox: true });
  note(s, `Pașii din suportul P2, cu ipotezele cursului: ρ = ${f(CST.rho, 3)} kg/m³, µ_f = ${f(CST.mu_f, 3)}, µ_a = ${f(CST.mu_a, 1)}. Forța cerută de accelerarea declarată depășește forța de aderență, deci puterea maximă se calculează cu forța de aderență. P_n se obține la viteza maximă, unde accelerarea e zero. Aceeași metodă a fost verificată întâi pe vehiculul de referință GT 63 (Calcul 1, etapa-calcul-1): și acolo accelerarea este limitată de aderență, nu de motor.`);
}
{ // P3 energia și autonomia
  const s = slide(); title(s, 'P3 – energia pe ciclu și autonomia', 'P3');
  figure(s, 'etapa2-calcule/figuri/p3_ciclu.png', { x: MX, y: 1.35, w: 7.1, h: 3.4 }, 'Ciclul P3 pe toată autonomia (timp în ore: rampele de 1,8 s nu se văd la această scară)');
  figure(s, 'etapa2-calcule/figuri/p3_putere_discretizare.png', { x: MX, y: 4.8, w: 7.1, h: 2.05 });
  table(s, ['Mărime', 'Valoare'], [
    ['t1 = V1/a', f(M.p3.t1, 4) + ' s'],
    ['P1 = F_t·V1', f(M.p3.P1 / 1000, 2) + ' kW'],
    ['W01, n = 100 pași', f(M.p3.disc[0].W01 / 1000, 1) + ' kJ (' + f(M.p3.disc[0].eroare_W01_pct, 2) + ' %)'],
    ['W01, n = 1000 pași', f(M.p3.disc[1].W01 / 1000, 1) + ' kJ (' + f(M.p3.disc[1].eroare_W01_pct, 2) + ' %)'],
    ['P1′ la 50 km/h constant', f(M.p3.P1p / 1000, 3) + ' kW'],
    ['W12 (palier = autonomia)', f(M.p3.W12 / 3.6e6, 2) + ' kWh'],
    [`W_stocată (η = ${f(CST.eta, 1)})`, f(M.p3.Wstocata_kWh, 2) + ' kWh'],
    [`W_bat (rezervă ${f(CST.rezerva * 100)} %)`, f(M.p3.Wbat_kWh, 2) + ' kWh'],
  ], { x: 7.95, y: 1.4, w: 4.8 }, { colW: [2.5, 2.3], rowH: 0.42, size: 13, hi: 7 });
  s.addText(`Palierul are lungimea autonomiei medii (${f(M.p3.autonomie / 1000, 1)} km). Același ciclu este profilul de viteză din modelele Simulink (scurtat pentru PMSM, complet pentru modelul de vehicul).`, { x: 7.95, y: 5.35, w: 4.8, h: 1.3, fontFace: FONT_B, fontSize: 13, italic: true, color: C.tealDark, margin: 0, isTextBox: true });
  note(s, 'Energia de accelerare se calculează prin discretizare (exercițiul MATLAB din P3, cu n = 100 și n = 1000 de pași); eroarea scade de 10 ori când pasul scade de 10 ori. Palierul are lungimea autonomiei medii, deci domină energia. Cu randamentul de 0,8 din curs și rezerva de 30 % rezultă energia bateriei din temă.');
}

// ================================================================== 4. ALEGEREA COMPONENTELOR
section(4, 'Alegerea principalelor componente');
divider(4, 'Alegerea principalelor componente', 'PMSM · reductor · bateria de tracțiune, cu BMS și protecții · electronica de putere – piese reale, din fișele producătorilor',
  'Pentru fiecare componentă: piesa reală aleasă, valorile din fișa tehnică și verificarea față de temă. Sursele sunt marcate „confirmat” (fișa sau pagina producătorului) sau „sursă secundară”.');
{ // PMSM: fișa YM720 + verificarea față de temă
  const s = slide(); title(s, `PMSM ales: ${MOT.nume} (${T.N} bucăți)`, 'P4');
  table(s, ['Fișa YASA Series Motors', 'Valoare'], [
    ['Putere de vârf (30 s) / continuă', `${f(MOT.P_max_kW)} / ${f(MOT.P_n_kW)} kW`],
    ['Cuplu de vârf (30 s) / continuu', `${f(MOT.M_max_Nm)} / ${f(MOT.M_n_Nm)} N·m`],
    ['Turație maximă', f(MOT.n_max_rpm) + ' rot/min'],
    ['Tensiune c.c.', `${f(MOT.U_dc_min_V)}–${f(MOT.U_dc_max_V)} V (clasa 800 V)`],
    ['Masă', f(MOT.masa_kg) + ' kg'],
    ['Dimensiuni Ø × lungime', '345 × 123 mm'],
    ['Răcire', 'ulei dielectric'],
    ['p, R_s, L_d, L_q, ψ, J', 'nepublicate → ipoteze'],
  ], { x: MX, y: 1.4, w: 5.5 }, { colW: [3.0, 2.5], rowH: 0.4, size: 13 });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: MX, y: 5.15, w: 2.6, h: 0.38, fill: { color: 'E3F1E8' }, line: { color: 'E3F1E8' }, rectRadius: 0.19, objectName: 'Sursa confirmata' });
  s.addText('confirmat · pagina producătorului', { x: MX, y: 5.15, w: 2.6, h: 0.38, fontFace: FONT_B, fontSize: 11, bold: true, color: C.green, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
  s.addText('Mercedes-AMG GT 63 folosește trei motoare YASA cu flux axial dezvoltate la comandă, cu date pe motor nepublicate. YM720 este echivalentul public din catalogul YASA, cu date citabile.',
    { x: MX, y: 5.65, w: 5.5, h: 1.1, fontFace: FONT_B, fontSize: 13, color: C.text, margin: 0, valign: 'top', isTextBox: true });
  table(s, ['Verificare (P4)', `${T.N} × YM720`, 'Necesar', 'OK'], [
    ['P_n', f(T.N * MOT.P_n_kW) + ' kW', f(T.P_nec_n / 1000, 1) + ' kW', okCell(T.ok_P_n)],
    ['P_max', f(T.N * MOT.P_max_kW) + ' kW', f(T.P_nec_max / 1000, 1) + ' kW', okCell(T.ok_P_max)],
    ['M_max motor față', f(MOT.M_max_Nm) + ' N·m', f(T.M_nec_fata, 0) + ' N·m', okCell(T.ok_M_fata)],
    ['M_max motor spate', f(MOT.M_max_Nm) + ' N·m', f(T.M_nec_spate, 0) + ' N·m', okCell(T.ok_M_spate)],
    ['Cuplu la roți', f(T.M_roti_disp) + ' N·m', f(T.M_rmax, 0) + ' N·m', okCell(T.ok_M_roti)],
    ['n_max', f(MOT.n_max_rpm) + ' rot/min', f(T.n_m_vmax, 0) + ' la v_max', okCell(T.ok_n_max)],
    ['Tensiune', f(MOT.U_dc_max_V) + ' V', f(T.U_conv) + ' V (DC-DC)', okCell(T.ok_U)],
  ], { x: 6.45, y: 1.4, w: 6.3 }, { colW: [1.8, 1.65, 2.1, 0.75], rowH: 0.42, size: 13 });
  bullets(s, [
    ['Limita sistemului:', `bateria și DC-DC-ul sunt dimensionate pentru P_max din P2, deci fiecare motor e limitat la ${f(T.P_lim_motor / 1000, 1)} kW și ${f(T.Mm_max_nec, 1)} N·m (aderența) – aceste limite intră în Simulink.`],
    ['Rezerva la n_max:', `${f((1 - T.n_m_vmax / MOT.n_max_rpm) * 100, 1)} % la v_max = ${f(VMAX * 3.6, 1)} km/h.`],
  ], { x: 6.45, y: 4.95, w: 6.3, h: 1.85 }, 14);
  note(s, `Motorul ales există în catalogul YASA (pagina Series Motors): ${f(MOT.P_max_kW)}/${f(MOT.P_n_kW)} kW, ${f(MOT.M_max_Nm)}/${f(MOT.M_n_Nm)} N·m, ${f(MOT.n_max_rpm)} rot/min, ${f(MOT.masa_kg)} kg, 345 × 123 mm, răcire cu ulei dielectric. YASA nu publică parametrii electrici, deci p, R_s, L_d, L_q, ψ și J sunt ipoteze verificate în modelul Simulink. Mercedes-AMG folosește un motor YASA făcut la comandă, cu date nepublicate, așa că YM720 este înlocuitorul public. Toate verificările temei din P4 sunt îndeplinite.`);
}
{ // Reductorul planetar 1:4
  const s = slide(); title(s, `Reductorul: treaptă planetară simplă 1:${f(T.k_rd, 0)}`, 'P4');
  const Zs = 24, Zr = 72, Zp = 24, iPl = 1 + Zr / Zs;          // alegere de proiectare (numărul de dinți)
  const cx = 3.0, cy = 4.0, k = 1.9 / (Zr / 2);                  // raza ∝ Z (același modul)
  const rs = k * Zs / 2, rp = k * Zp / 2, rr = k * Zr / 2, a = rs + rp;
  s.addShape(pres.shapes.OVAL, { x: cx - rr, y: cy - rr, w: 2 * rr, h: 2 * rr, fill: { color: C.light }, line: { color: C.gray, width: 7 }, objectName: 'Inel' });
  const ang = [90, 210, 330].map(d => d * Math.PI / 180);
  const pc = ang.map(t => [cx + a * Math.cos(t), cy - a * Math.sin(t)]);
  pc.forEach((p, i) => seg(s, p[0], p[1], pc[(i + 1) % 3][0], pc[(i + 1) % 3][1], C.ink, 3));
  pc.forEach(p => s.addShape(pres.shapes.OVAL, { x: p[0] - rp, y: p[1] - rp, w: 2 * rp, h: 2 * rp, fill: { color: C.teal }, line: { color: C.white, width: 1.5 }, objectName: 'Satelit' }));
  s.addShape(pres.shapes.OVAL, { x: cx - rs, y: cy - rs, w: 2 * rs, h: 2 * rs, fill: { color: C.amber }, line: { color: C.white, width: 1.5 }, objectName: 'Soare' });
  s.addText(`soare\nZ = ${Zs}`, { x: cx - rs, y: cy - rs, w: 2 * rs, h: 2 * rs, fontFace: FONT_B, fontSize: 11, bold: true, color: C.white, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
  s.addText(`satelit\nZ = ${Zp}`, { x: pc[0][0] - rp, y: pc[0][1] - rp, w: 2 * rp, h: 2 * rp, fontFace: FONT_B, fontSize: 11, bold: true, color: C.white, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
  s.addText(`inel fix Z = ${Zr} · 3 sateliți · port-satelit = ieșire`, { x: MX, y: 6.05, w: 4.8, h: 0.35, fontFace: FONT_B, fontSize: 12, color: C.gray, align: 'center', margin: 0, isTextBox: true });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 5.7, y: 1.4, w: 7.05, h: 1.3, fill: { color: C.light }, line: { color: C.light }, rectRadius: 0.1, objectName: 'Formula raport' });
  s.addText([
    { text: `i = 1 + Z_inel / Z_soare = 1 + ${Zr}/${Zs} = ${f(iPl, 0)}`, options: { fontFace: FONT_H, fontSize: 22, bold: true, color: C.tealDark, breakLine: true } },
    { text: `intrare pe soare (motorul), inel fix, ieșire pe port-satelit (roata); sateliții Z = ${Zp} se potrivesc: Z_inel = Z_soare + 2·Z_satelit.`, options: { fontSize: 13, color: C.text } },
  ], { x: 5.9, y: 1.45, w: 6.7, h: 1.2, fontFace: FONT_B, valign: 'middle', margin: 0, isTextBox: true });
  s.addText([
    { text: 'Turația motorului la v_max: ', options: { bold: true } },
    { text: `n_m = i·v/(2π·r)·60 = ${f(T.k_rd, 0)}·${f(VMAX, 2)}/(2π·${f(P.r, 2)})·60 = ${f(T.n_m_vmax, 0)} rot/min ≤ ${f(MOT.n_max_rpm)} rot/min.` },
  ], { x: 5.7, y: 2.85, w: 7.05, h: 0.65, fontFace: FONT_B, fontSize: 14, color: C.text, margin: 0, valign: 'top', isTextBox: true });
  table(s, ['Vehicul (motor)', 'Raport', 'n_max motor [rot/min]'], [
    [`Proiect (${MOT.nume})`, `${f(T.k_rd, 0)}:1`, f(MOT.n_max_rpm)],
    ['Porsche Taycan (față; spate treapta 2)', '8,05:1', '16 000'],
    ['Tesla Model S Plaid', '7,56:1', '≈ 20 000 (sursă secundară)'],
    ['Lucid Air Sapphire (față / spate)', '7:1 / 6,8:1', '≈ 20 000 (sursă secundară)'],
    ['Mercedes-AMG GT 63 (planetar spate)', 'nepublicat', '> 13 000 / > 15 000 (față)'],
  ], { x: 5.7, y: 3.6, w: 7.05 }, { colW: [3.25, 1.3, 2.5], rowH: 0.36, size: 12, hi: 0 });
  s.addText(`Raportul necesar pentru v_max: i = n_max·2πr/(60·v_max) → ${f(iNecesar(10000), 2)} la 10 000, ${f(iNecesar(16000), 2)} la 16 000, ${f(iNecesar(20000), 2)} la 20 000 rot/min. Motoarele rapide ale mașinilor de referință folosesc 7–9:1; YM720 cere ≈ 4:1, realizabil cu o singură treaptă planetară.`,
    { x: 5.7, y: 5.85, w: 7.05, h: 0.95, fontFace: FONT_B, fontSize: 13, color: C.text, margin: 0, valign: 'top', isTextBox: true });
  note(s, `Reductorul este o treaptă planetară simplă: soarele de ${Zs} dinți primește mișcarea de la motor, inelul de ${Zr} dinți este fix, iar port-satelitul cu trei sateliți de ${Zp} dinți antrenează roata. Raportul este 1 + ${Zr}/${Zs} = ${f(iPl, 0)}, exact k_rd din temă. Raportul rezultă din motor: la v_max motorul se rotește cu ${f(T.n_m_vmax, 0)} rot/min, sub cele ${f(MOT.n_max_rpm)} din catalog. Mașinile de referință au motoare de 13 000–27 000 rot/min și rapoarte de 7–9:1; AMG are câte un planetar la fiecare motor spate, cu raport nepublicat. Un motor mai rapid cu raport mai mare ar avea cuplul și masa mai mici.`);
}
{ // Bateria
  const b = M.baterie;
  const nMod = b.Ns / 10, uMod = 10 * CEL.U_max;
  const s = slide(); title(s, `Bateria: Molicel P50B ${b.Ns}s${b.Np}p (${f(nMod)} × 10s${b.Np}p)`, 'P3', C.amber);
  stat(s, MX, 1.35, 2.85, 1.3, `${b.Ns} în serie`, `⌊${f(CST.U_bat_max_admis)} V / ${f(CEL.U_max, 1)} V⌋ → ${f(b.U_min)}–${f(b.U_max)} V`, C.amber);
  stat(s, MX + 3.05, 1.35, 2.85, 1.3, `${b.Np} în paralel`, `max(energie ${b.Np_energie}, curent ${b.Np_curent})`, C.amber);
  stat(s, MX + 6.1, 1.35, 2.85, 1.3, f(b.W_real_kWh, 2) + ' kWh', `${f(b.N)} celule ≥ ${f(M.p3.Wbat_kWh, 1)} kWh necesar`, C.amber);
  stat(s, MX + 9.15, 1.35, 2.95, 1.3, f(b.I_celula, 1) + ' A', `pe celulă la P_max (≤ ${CEL.I_max_cont} A continuu)`, C.amber);
  table(s, ['Celula P50B (fișa v1.1, doc. 80122)', 'Valoare'], [
    ['Tensiune nominală / încărcare / descărcare', `${f(CEL.U_nom, 1)} / ${f(CEL.U_max, 1)} / ${f(CEL.U_min, 1)} V`],
    ['Capacitate tipică (minimă)', `${f(CEL.Cap_Ah, 2)} Ah (4,85 Ah) · ${f(CEL.U_nom * CEL.Cap_Ah, 1)} Wh`],
    ['Descărcare / încărcare continuă', `${CEL.I_max_cont} A (oprire la 80 °C) / 25 A (70 °C)`],
    ['Rezistență DC (50 % SOC)', `${f(CEL.R_dc_mOhm, 1)} mΩ (AC: 6,5 mΩ la 30 % SOC)`],
    ['Masă · dimensiuni (valori maxime)', `${f(CEL.m_kg * 1000)} g · Ø21,55 × 70,15 mm`],
  ], { x: MX, y: 2.9, w: 6.4 }, { colW: [3.1, 3.3], rowH: 0.42, size: 12 });
  bullets(s, [
    ['Module:', `${f(nMod)} × 10s${b.Np}p, ${f(uMod)} V max/modul → clasa A (≤ 60 V c.c., ISO 6469-3): module manipulate fără scule HV, un monitor BMS pe modul (ca Lucid Air, 10s30p).`],
    ['Masă:', `celule ≤ ${f(b.m_celule, 0)} kg; pachet ≈ ${f(b.m_pachet, 0)} kg = ${f(b.procent_pachet, 1)} % din vehicul (≤ 30 %).`],
    ['Simulink:', `curba OCV(SOC) a celulei × ${b.Ns}, R_pachet = ${f(P.Rpack * 1000, 1)} mΩ, ${f(P.Ah)} Ah.`],
  ], { x: 7.3, y: 2.9, w: 5.45, h: 2.6 }, 13);
  const w = 0.56, g = (12.1 - nMod * w) / (nMod - 1);
  for (let i = 0; i < nMod; i++) {
    const x = MX + i * (w + g);
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 5.6, w, h: 0.6, fill: { color: C.amber }, line: { color: C.amber }, rectRadius: 0.06, objectName: 'Modul ' + (i + 1) });
    s.addText(String(i + 1), { x, y: 5.6, w, h: 0.6, fontFace: FONT_B, fontSize: 11, bold: true, color: C.white, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
  }
  s.addText(`${f(nMod)} module în serie: 10s${b.Np}p = 310 celule, ${f(uMod)} V max, ${f(10 * CEL.U_nom * b.Np * CEL.Cap_Ah / 1000, 2)} kWh fiecare`, { x: MX, y: 6.3, w: 12.1, h: 0.35, fontFace: FONT_B, fontSize: 12, color: C.gray, align: 'center', margin: 0, isTextBox: true });
  note(s, `Numărul de celule în serie vine din tensiunea circuitului intermediar; numărul în paralel este maximul dintre condiția de energie și cea de curent. Toate valorile celulei corespund fișei Molicel v1.1: 71 g și dimensiunile sunt valori maxime, 12,8 mΩ este rezistența DC la 50 % SOC, iar 60 A și 25 A au opriri la 80 °C și 70 °C. Pachetul se împarte în ${f(nMod)} module de 10s${b.Np}p, de ${f(uMod)} V maxim, adică în clasa de tensiune A, cu un circuit de monitorizare pe modul.`);
}
{ // BMS și protecții
  const s = slide(); title(s, 'Bateria: monitorizare (BMS) și protecții', 'P3', C.amber);
  const blocks = [['Pachet', `${M.baterie.Ns}s${M.baterie.Np}p`, C.amber], ['Siguranță', 'Mersen MEV100', C.red], ['Pyro-switch', 'Autoliv PSS-5', C.red],
    ['Senzor curent', 'IVT-S 1000 A', C.tealDark], ['Contactoare', 'HV+ / HV− · preîncărcare', C.ink], ['DC-DC 800 V', '4 faze SiC', C.amber]];
  const bw = 1.85, gap = (12.1 - 6 * bw) / 5;
  blocks.forEach((b, i) => {
    const x = MX + i * (bw + gap);
    box(s, x, 1.4, bw, 0.85, b[0], b[2], b[1], 13);
    if (i < blocks.length - 1) arrow(s, x + bw, 1.825, x + bw + gap, 1.825);
  });
  const Isc = M.baterie.U_nom / D.R_bat / 1000;
  const tPre = 3 * 50 * D.C * 1000;
  table(s, ['Funcție', 'Componentă reală', 'Date din fișă', 'Sursa'], [
    ['Monitorizare celule', `TI BQ79616-Q1 × ${f(M.baterie.Ns / 10)} + punte BQ79600`, '16 canale (6–16 celule), ±1,5 mV, AEC-Q100 grad 1, ASIL D, lanț izolat ≤ 64 circuite', sursa('confirmat')],
    ['Deconectare la impact', 'Autoliv PSS-5 1000V 2500J', '1000 V c.c., 500 A continuu (350 A la 105 °C), declanșare < 2 ms, ≤ 320 g', sursa('confirmat')],
    ['Siguranța principală', 'Mersen MEV100J500-4', `1000 V c.c., 500 A, rupere 20 kA (scurtcircuitul pachetului ≈ ${f(Isc, 1)} kA)`, sursa('confirmat')],
    ['Senzorul de curent', 'Isabellenhütte IVT-S 1000 A (sau LEM CAB 500-C)', 'IVT-S: ±0,4 % + offset, 3 canale de tensiune ±1000 V; CAB 500: ±500 A, 0,5 %', sursa('confirmat')],
    ['Preîncărcarea', 'R ≈ 50 Ω + releu ≥ 16 A / 1000 V', `3τ = 150 ms la 1 mF (nota TI SDAA145); cu C_dc = ${f(D.C * 1e3, 2)} mF: 3τ = ${f(tPre, 0)} ms`, sursa('calcul')],
    ['Contactoarele principale', '≥ 1000 V, ≥ 500 A (ex. Gigavac HX460)', 'HX460: 1000 A, 1500 V c.c., dar 4,17 kg; variantă auto compactă neverificată', sursa('sursă secundară')],
  ], { x: MX, y: 2.55, w: 12.1 }, { colW: [2.0, 3.2, 5.45, 1.45], rowH: 0.5, size: 12, left: [1, 2] });
  s.addText(`Atenție: curentul pachetului ajunge la ${f(D.I_bat_max, 0)} A (DC-DC la P max, U_bat,min). Piesele de 500 A se dublează (două ramuri) sau se aleg variante de 1000 A, verificate pe curbele timp-curent.`,
    { x: MX, y: 6.15, w: 12.1, h: 0.6, fontFace: FONT_B, fontSize: 13, color: C.red, margin: 0, valign: 'top', isTextBox: true });
  note(s, `Calea de înaltă tensiune: pachet, siguranță, deconectare pirotehnică, senzor de curent, contactoare cu preîncărcare, apoi DC-DC-ul. Fiecare modul de 10 celule în serie are un circuit TI BQ79616-Q1; cele ${f(M.baterie.Ns / 10)} circuite formează un lanț izolat legat la microcontrolerul BMS prin puntea BQ79600. Valorile marcate „confirmat” sunt citite din fișele producătorilor. Pentru contactoarele principale nu s-a găsit încă o fișă a unei variante auto compacte de 800 V și 500 A. Curentul de vârf al pachetului depășește 500 A, deci siguranța și deconectorul se dimensionează pentru el.`);
}
{ // Electronica de putere
  const s = slide(); title(s, 'Electronica de putere: componente reale', 'P5', C.amber);
  table(s, ['Funcție', 'Componentă', 'Date din fișă', 'Sursa'], [
    ['Modul SiC (DC-DC, invertoare)', D.modul, '1200 V, 760 A; R_DS(on) 1,33 mΩ (25 °C); E_on / E_off = 23,7 / 17,8 mJ la 175 °C, 600 V, 760 A', sursa('confirmat')],
    ['Alternativă auto (invertor)', 'Infineon FS01MR12A8MA2B (HybridPACK G2)', 'punte trifazată SiC 1200 V / 500 A; R_DS(on) 1,28 mΩ (25 °C, 18 V)', sursa('confirmat')],
    ['Driver de poartă', 'Infineon 1EDI3035AS', `20 A, CMTI 150 V/ns, izolare întărită 8 kV; ${3 * 6 + 2 * D.N_faze} drivere (3 × 6 + ${2 * D.N_faze})`, sursa('confirmat')],
    ['Condensatoare DC-link', 'film MKP 1100 V, ex. Vishay MKP1848H', `1100 V c.c. la 70 °C, AEC-Q200; C_dc al DC-DC = ${f(D.C * 1e3, 2)} mF`, sursa('confirmat')],
    ['Senzori curent fază', 'LEM HAH3DR (800 / 900 A)', `trifazat, 3 %, 50 kHz; curentul de fază de vârf ${f(IMAX, 0)} A`, sursa('confirmat')],
    ['Încărcător 22 kW', 'BRUSA OBC758; ref. Wolfspeed CRD-22AD12N', `400–860 V c.c.; PFC 98,5 %, 45 kHz, 650–900 V (proiect: ${f(CHG.U_dc)} V)`, sursa('confirmat')],
    ['DC-DC 800 V → 12 V', 'HELLA HV DC/DC 800 V (sau BRUSA BSC7)', 'intrare 340–850 V, bidirecțional, randament > 96 %', sursa('sursă secundară')],
  ], { x: MX, y: 1.35, w: 12.1 }, { colW: [2.15, 3.3, 5.25, 1.4], rowH: 0.58, size: 12, left: [1, 2] });
  s.addText('„confirmat” = valoare din fișa sau pagina producătorului; o parte a fost citită prin extrase de căutare și se reverifică pe PDF înainte de predare. Modulul de 62 mm este industrial; în producție se folosește o punte trifazată auto (rândul 2).',
    { x: MX, y: 6.3, w: 12.1, h: 0.6, fontFace: FONT_B, fontSize: 11, italic: true, color: C.gray, margin: 0, valign: 'top', isTextBox: true });
  note(s, `Modulul SiC din calculele P5 este ${D.modul}. Energiile de comutație din fișă sunt date la 175 °C, deci pierderile calculate sunt acoperitoare. Fiecare invertor folosește trei module, câte unul pe fază; la curentul de vârf de ${f(IMAX, 0)} A modulul are rezervă. Pentru o variantă de serie se folosește o punte trifazată auto, de exemplu HybridPACK Drive G2. Încărcătorul de 22 kW și convertorul de 12 V au echivalente comerciale de 800 V.`);
}

// ================================================================== 5. SCHEMA BLOC
section(5, 'Schema bloc a acționării');
divider(5, 'Schema bloc a acționării', 'Lanțul baterie → DC-DC → invertoare → PMSM → reductoare → roți, unde apar pierderile și parametrii convertoarelor',
  'Schema bloc din P4, apoi pierderile fiecărui bloc cu valorile calculate și parametrii convertoarelor din P5–P6.');
{ // Schema bloc P4
  const s = slide(); title(s, 'Schema bloc a sistemului de propulsie', 'P4');
  figure(s, 'etapa3-tema-motor/figuri/p4_schema_bloc.png', { x: MX, y: 1.3, w: 12.1, h: 5.5 }, 'Baterie → DC-DC → invertoare → motoare → reductoare → roți; aceeași schemă este construită în Simscape (secțiunea 6)');
  note(s, 'Schema bloc cerută în P4. Fiecare bloc are un calcul în etapele 2–4 și un bloc corespunzător în modelul Simscape. Un motor acționează puntea față, două motoare acționează roțile spate.');
}
{ // Unde intervin pierderi
  const s = slide(); title(s, 'Unde intervin pierderi și ce fel de pierderi', 'C3');
  const PinvMax = T.N * D.P1_motor_Pmax * (1 / 0.985 - 1);
  const blocuri = [
    ['Baterie', C.amber, 'Joule: I²·R_pachet', [`R_pachet = ${f(D.R_bat * 1000, 1)} mΩ`, `I max = ${f(D.I_bat_max, 0)} A (P max, U_bat,min)`, `ciclul P3 (${f(S.C.I_bat_max, 0)} A): ${f(S.C.I_bat_max ** 2 * D.R_bat / 1000, 1)} kW`],
      `${f(D.I_bat_max ** 2 * D.R_bat / 1000, 0)} kW la I max`],
    ['DC-DC', C.amber, 'Conducție + comutație', [`conducție ${f(D.N_faze * D.P_cond_faza / 1000, 2)} kW`, `comutație ${f(D.N_faze * D.P_com_faza / 1000, 2)} kW`, `${D.N_faze} faze SiC, ${f(D.f_s / 1000)} kHz, la P max`],
      `${f(D.P_pierderi / 1000, 2)} kW (${f(D.eta_calc * 100, 1)} %)`],
    [`Invertoare ×${T.N}`, C.teal, 'Conducție + comutație', ['η ≈ 98,5 % (ipoteză, medie pe ciclu)', `module SiC, ${f(P.finv / 1000)} kHz`, `la P max, ${T.N} invertoare`],
      `≈ ${f(PinvMax / 1000, 1)} kW`],
    [`PMSM ×${T.N}`, C.teal, 'Cupru, fier, mecanice', ['P_a = R_a·I²', 'P_Fe = K_H·Ω + K_F·Ω²', 'P_fv: frecare + ventilație', `la P_n: ${f(MO.P_a_n / 1000, 2)} + ${f(MO.P_Fe_n / 1000, 2)} + ${f(MO.P_fv_n / 1000, 2)} kW`],
      `${f(MO.SP_n / 1000, 1)} kW/motor`],
    [`Reductoare ×${T.N}`, C.tealDark, 'Angrenare + lagăre', [`η_rd = ${f(T.eta_rd, 2)}`, `la v_max, ${T.N} reductoare`],
      `≈ ${f(T.P_nec_n * (1 - T.eta_rd) / 1000, 1)} kW`],
    ['Roți / vehicul', C.ink, 'Rulare + aerodinamic', ['F_f = µ_f·M·g', 'F_ra = ½·ρ·S·C_x·v²', `la v_max: ${f(M.p2.Ff * VMAX / 1000, 1)} + ${f(M.p2.Fra_vmax * VMAX / 1000, 0)} kW`],
      `${f(T.P_rn / 1000, 0)} kW la v_max`],
  ];
  const bw = 1.88, gap = (12.1 - 6 * bw) / 5;
  blocuri.forEach((b, i) => {
    const x = MX + i * (bw + gap);
    box(s, x, 1.4, bw, 0.55, b[0], b[1], null, 14);
    if (i < blocuri.length - 1) arrow(s, x + bw, 1.675, x + bw + gap, 1.675);
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 2.1, w: bw, h: 2.75, fill: { color: C.light }, line: { color: C.light }, rectRadius: 0.08, objectName: 'Pierderi ' + b[0] });
    s.addText([{ text: b[2], options: { bold: true, color: b[1], breakLine: true } }, ...b[3].map((t, j) => ({ text: t, options: { breakLine: j < b[3].length - 1 } }))],
      { x: x + 0.1, y: 2.18, w: bw - 0.2, h: 1.95, fontFace: FONT_B, fontSize: 12, color: C.text, valign: 'top', margin: 0, paraSpaceAfter: 4, isTextBox: true });
    s.addText(b[4], { x: x + 0.1, y: 4.15, w: bw - 0.2, h: 0.62, fontFace: FONT_H, fontSize: 14, bold: true, color: b[1], valign: 'middle', margin: 0, isTextBox: true });
  });
  card(s, MX, 5.05, 5.95, 1.15, 'Auxiliare 12 V (permanent)', '600 W prin DC-DC 800 V → 12 V cu η = 95 % ⇒ 632 W din baterie (ipoteză; măsurători INL: 310–640 W).', C.gray, 12);
  card(s, MX + 6.15, 5.05, 5.95, 1.15, 'Frâna mecanică: energie nerecuperată', `Pe ciclul P3, ${f(S.C.cota_fm * 100, 1)} % din energia de frânare la roți se disipă în frâne; motoarele preiau ${f(T.cota_rec * 100, 1)} % din forța de frânare.`, C.red, 12);
  s.addText(`Pe ciclul P3, randamentul roți ↔ baterie este ${f(S.C.eta_acc, 2)} la accelerare și ${f(S.C.eta_pal_stabil, 2)} la 50 km/h: la sarcină mică domină pierderile de mers în gol ale celor ${T.N} motoare.`,
    { x: MX, y: 6.3, w: 12.1, h: 0.55, fontFace: FONT_B, fontSize: 13, italic: true, color: C.tealDark, margin: 0, valign: 'top', isTextBox: true });
  note(s, `Pierderile, bloc cu bloc. Bateria: efect Joule în rezistența internă a pachetului (${f(D.R_bat * 1000, 1)} mΩ), mare doar la curenți mari. DC-DC: conducție și comutație în modulele SiC, ${f(D.P_pierderi / 1000, 2)} kW la puterea maximă. Invertoarele: aceleași tipuri de pierderi, cu randamentul mediu de 98,5 % presupus în modelul de vehicul. Motoarele: pierderi în cupru, în fier (histerezis proporțional cu Ω, curenți turbionari cu Ω²) și mecanice; la punctul nominal ${f(MO.SP_n / 1000, 1)} kW pe motor. Reductoarele: 1 % din puterea transmisă. Roțile: rulare și aerodinamică, care la v_max cer aproape toată puterea. Plus auxiliarele de 12 V și energia pierdută în frâna mecanică.`);
}
{ // Motorul (C3)
  const I = E3.incalzire;
  const s = slide(); title(s, 'Motorul (C3): pierderi, randament, încălzire', 'C3');
  table(s, ['Parametru', 'Valoare', 'Din'], [
    ['P1_n, ΣP_n', `${f(MO.P1_n / 1000, 1)} kW, ${f(MO.SP_n / 1000, 1)} kW`, `P_n / η_n (η_n = ${f(MO.eta_n, 2)})`],
    ['R_a (echivalent CC)', f(MO.R_a * 1000, 2) + ' mΩ', '50 % din pierderi în înfășurări'],
    ['k', f(MO.k, 4) + ' N·m/A', '(U_n − R_a·I_n)/Ω_n'],
    ['K_H, K_F', `${f(MO.K_H, 3)} N·m, ${f(MO.K_F * 1000, 2)}·10⁻³`, 'P_Fe = K_H·Ω + K_F·Ω²'],
    ['P_Fe(n_n), P_fv(n_n)', `${f(MO.P_Fe_n / 1000, 3)} kW, ${f(MO.P_fv_n / 1000, 3)} kW`, 'cotele din tema C3'],
    ['n_b, L_a', `${f(MO.n_b, 0)} rot/min, ${f(MO.L_a * 1000, 3)} mH`, 'U_n = k·Ω_b + R_a·I_max; τ_a = 8 ms'],
  ], { x: MX, y: 1.4, w: 6.6 }, { colW: [1.9, 2.3, 2.4], rowH: 0.38, size: 12 });
  stat(s, MX, 4.25, 2.05, 1.2, f(I.acc.dT, 2) + ' K', 'o accelerare 0–100 km/h (fără răcire)', C.red);
  stat(s, MX + 2.27, 4.25, 2.05, 1.2, f(I.varf.dT, 1) + ' K', '30 s la cuplul maxim', C.red);
  stat(s, MX + 4.54, 4.25, 2.06, 1.2, f(I.vmax.dT_min, 1) + ' K/min', `la v_max (${f(I.vmax.SP / 1000, 2)} kW/motor)`, C.red);
  s.addText(`Q = m·c·ΔT cu m·c = ${f(I.mc)} J/K: vârfurile scurte sunt suportabile, funcționarea continuă la viteză mare cere răcirea cu ulei a YM720.`, { x: MX, y: 5.65, w: 6.6, h: 1.1, fontFace: FONT_B, fontSize: 13, color: C.text, margin: 0, valign: 'top', isTextBox: true });
  figure(s, 'etapa3-tema-motor/figuri/c3_harta_randament.png', { x: 7.45, y: 1.3, w: 5.3, h: 4.05 }, 'Harta de randament a unui YM720 (modelul C3)');
  bullets(s, [
    ['η_max = ' + f(E3.harta.eta_max * 100, 0) + ' %', `lângă punctul nominal; la 50 km/h constant randamentul scade la ${f(I.p3.eta * 100, 0)} % (motoare mari pentru câțiva kW).`],
    ['Legătura cu PMSM:', 'harta mașinii reale (model d-q) este pe slide-urile următoare.'],
  ], { x: 7.45, y: 5.45, w: 5.3, h: 1.4 }, 13);
  note(s, 'Cursul C3 descrie mașina comandată vectorial prin echivalentul ei de curent continuu. Modelul echivalent servește la pierderi, randament și încălzire. Harta folosită de modelul de vehicul este însă cea a PMSM-ului (slide-urile următoare), cu aceiași parametri ca blocul PMSM din Simscape; R_s se calculează din aceeași cotă de pierderi în cupru.');
}
if (E3.harta_pmsm) { // Harta PMSM: parametri și algoritm
  const PM = E3.pmsm, HP = E3.harta_pmsm;
  const s = slide(); title(s, 'Harta de randament PMSM: din ce parametri și cum se calculează', 'C3');
  table(s, ['Mărime', 'Valoare', 'Proveniență'], [
    ['P_n, M_n / P_max, M_max, n_max', `${f(MO.P_n / 1000, 0)} kW, ${f(MO.M_n, 0)} N·m / ${f(MO.P_max / 1000, 0)} kW, ${f(MO.M_max, 0)} N·m, ${f(MO.n_max, 0)} rot/min`, 'catalog YM720'],
    ['U_dc', '800 V', 'proiect (etapa 4)'],
    ['p, L_d = L_q, ψ', '10, 65 µH, 0,070 Wb', 'ipoteze (YASA nu publică)'],
    ['k_V', '0,95', 'ipoteză (rezerva comenzii vectoriale)'],
    ['η_n; Cu / Fe / mec.', `${f(MO.eta_n * 100, 0)} %; 50 / 35 / 15 %`, 'ipoteze din literatură'],
    ['K_t = 1,5·p·ψ', f(PM.Kt, 3) + ' N·m/A', 'calculat'],
    ['V_m = k_V·U_dc/√3', f(PM.V_m, 1) + ' V', 'calculat'],
    ['R_s', f(PM.Rs * 1000, 1) + ' mΩ', 'calculat: 1,5·R_s·i_q,n² = 50 % din ΣP_n'],
    ['K_H, K_F, T_m0, F_m', 'din C3 (§ motor)', 'calculat la flux nominal'],
    ['I_max', f(PM.I_max, 0) + ' A (vârf)', 'calculat: M_max la viteza de colț'],
  ], { x: MX, y: 1.4, w: 6.7 }, { colW: [2.0, 2.5, 2.2], rowH: 0.47, size: 12 });
  bullets(s, [
    ['1. Cuplul → i_q:', 'T_em = T_ax + P_fv/Ω, i_q = T_em/K_t (cu L_d = L_q cuplul nu depinde de i_d).'],
    ['2. Tensiunea cu i_d = 0:', 'v_d = R_s·i_d − ω_e·L_q·i_q, v_q = R_s·i_q + ω_e·(L_d·i_d + ψ); dacă |v| ≤ V_m, punctul e sub viteza de bază.'],
    ['3. Slăbirea de câmp:', 'altfel i_d < 0 din |v_dq| = V_m (ecuație de gradul 2; rădăcina cea mai apropiată de 0).'],
    ['4. Limitele:', `|i| ≤ ${f(PM.I_max, 0)} A și T_ax ≤ min(M_max, P_max/Ω).`],
    ['5. Pierderile:', 'P_Cu = 1,5·R_s·|i|²; P_Fe = (K_H·Ω + K_F·Ω²)·(ψ_s/ψ_s,n)²; P_fv = T_m0·Ω + F_m·Ω².'],
    ['6. Randamentul:', 'η = T_ax·Ω / (T_ax·Ω + P_Cu + P_Fe + P_fv), pe o grilă 120 × 120.'],
  ], { x: 7.3, y: 1.35, w: 5.45, h: 3.9 }, 14);
  stat(s, 7.3, 5.35, 2.6, 1.35, f(E3.puncte_pmsm[0].eta * 100, 2) + ' %', 'η în punctul nominal (calibrat: 96 %)', C.teal);
  stat(s, 10.1, 5.35, 2.65, 1.35, f(HP.cota_anvelopa * 100, 0) + ' %', 'din anvelopa de catalog este realizabilă cu 800 V', C.teal);
  note(s, `Harta PMSM se calculează punct cu punct din ecuațiile d-q ale mașinii (valori de vârf pe fază, ca în blocul PMSM din Simscape). Parametrii de catalog dau anvelopa și punctul nominal; p, L_d, L_q și ψ sunt ipoteze, pentru că YASA nu le publică, și sunt aceleași în modelul Simscape. R_s și coeficienții pierderilor în fier și mecanice sunt calibrați astfel încât punctul nominal să aibă randamentul de 96 % cu împărțirea pierderilor din literatură. Verificarea: în punctul nominal harta dă ${f(E3.puncte_pmsm[0].eta * 100, 2)} %, iar implementările MATLAB și Python dau aceleași valori. Curentul maxim pe hartă este ${f(HP.I_max_harta, 0)} A, iar i_d minim ${f(HP.id_min, 0)} A.`);
}
if (E3.harta_pmsm) { // Harta PMSM: rezultat
  const HP = E3.harta_pmsm, PP = E3.puncte_pmsm;
  const s = slide(); title(s, `Harta PMSM: η_max = ${f(HP.eta_max * 100, 1)} %; slăbirea de câmp mută pierderile în cupru`, 'C3');
  figure(s, 'etapa3-tema-motor/figuri/c3_harta_randament_pmsm.png', { x: MX, y: 1.3, w: 5.9, h: 5.0 }, 'Harta de randament PMSM a unui YM720 (model d-q)');
  figure(s, 'etapa3-tema-motor/figuri/c3_harta_pmsm_constructie.png', { x: 6.75, y: 1.3, w: 6.0, h: 3.3 }, 'Pașii: i_d, |i|, |v|, P_Cu, P_Fe, diferența față de MCC');
  bullets(s, [
    ['Sub viteza de bază', `(${f(HP.n_baza_Tmax, 0)}–${f(HP.n_baza_T0, 0)} rot/min), i_d = 0, dar P_Fe urmează fluxul statoric: la 50 și 100 km/h PMSM-ul are ${f(PP[5].eta * 100, 1)} și ${f(PP[4].eta * 100, 1)} % față de ${f(E3.puncte[5].eta * 100, 1)} și ${f(E3.puncte[4].eta * 100, 1)} % (MCC). Asta a scăzut consumul cu ≈ 2 %.`],
    ['Putere mare la n_max:', `${f(PP[2].eta * 100, 1)} % față de ${f(E3.puncte[2].eta * 100, 1)} % (MCC), pentru că fluxul scade și pierderile în fier scad odată cu el.`],
    ['La v_max:', `i_d ≈ ${f(PP[3].id, 0)} A doar pentru tensiune, deci ${f(PP[3].P_Cu / 1000, 1)} kW în cupru; randamentul rămâne ${f(PP[3].eta * 100, 1)} % (MCC ${f(E3.puncte[3].eta * 100, 1)} %): pierderile trec din fier în înfășurare.`],
  ], { x: 6.75, y: 4.7, w: 6.0, h: 2.2 }, 11);
  note(s, 'Linia portocalie este viteza de bază: punctele de la dreapta ei au nevoie de curent negativ pe axa d ca tensiunea să rămână sub 0,95·U_dc/√3. Zona cu randament peste 95 % este mai mare decât în modelul MCC. Cele două hărți coincid numai în punctul nominal, unde au fost calibrate. Sub viteza de bază pierderile în fier urmează fluxul statoric, care la sarcină mică este cu aproximativ 9 % mai mic decât la calibrare; de aici vine câștigul la 50 și 100 km/h. Peste viteza de bază fluxul magneților nu se poate reduce, deci slăbirea se plătește cu curent: pierderile trec din fier în cupru, iar PMSM-ul este mai slab doar la cuplu mic lângă n_max (cel mult 2 puncte). Aceasta este harta care intră în modelul de vehicul (consum FTP75 și autonomie).');
}
{ // Frânarea recuperativă
  const s = slide(); title(s, 'Frânarea recuperativă: cât preiau motoarele', 'P4', C.green);
  stat(s, MX, 1.4, 3.8, 1.6, f(T.F_fr_nec / 1000, 2) + ' kN', `forța de frânare cerută de ciclul P3 (a = ${f(T.a_fr, 2)} m/s²)`, C.ink);
  stat(s, MX + 4.15, 1.4, 3.8, 1.6, f(T.F_rec_max / 1000, 2) + ' kN', 'forța electrică maximă (cuplul motoarelor și aderența fiecărei punți)', C.green);
  stat(s, MX + 8.3, 1.4, 3.8, 1.6, f(T.T_rec_max, 1) + ' N·m', 'cuplul de recuperare pe motor (T_rec)', C.green);
  bullets(s, [
    ['Transferul de sarcină:', `la frânare puntea față preia ${f(T.f_fata_fr * 100, 1)} % din greutate (h/L = 0,17); motorul din față este limitat de cuplul lui, cele din spate de aderența punții spate.`],
    ['Rezultat:', `mașinile preiau ${f(T.cota_rec * 100, 1)} % din forța de frânare; restul îl dă frâna mecanică (${f(S.C.cota_fm * 100, 1)} % din energia de frânare pe ciclul P3).`],
    ['În Simulink:', 'cuplul negativ este limitat la T_rec, iar diferența până la cuplul cerut de regulatorul de viteză devine semnalul „Frana mecanica”, în ambele modele (PMSM și vehicul).'],
  ], { x: MX, y: 3.35, w: 7.2, h: 3.45 }, 15);
  const Ef = S.C.E.franare;
  s.addChart(pres.charts.BAR, [{ name: 'kJ', labels: ['la roți', 'frâna mecanică', 'ajunsă în baterie'], values: [-Ef.roata / 1000, -Ef.fm / 1000, -Ef.bat / 1000] }], {
    ...chartBase(), x: 8.05, y: 3.3, w: 4.7, h: 3.5, barDir: 'col', chartColors: [C.green], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0.0',
    showLegend: false, title: 'Energia unei frânări din 50 km/h [kJ] (etapa 3)', titleFontSize: 12, valAxisMinVal: 0,
  });
  note(s, 'Aceeași împărțire a frânării apare în simularea MATLAB a ansamblului (etapa 3), în modelul Simscape cu PMSM și în modelul la nivel de vehicul.');
}
{ // Parametrii convertoarelor
  const s = slide(); title(s, 'Parametrii convertoarelor (P5–P6)', 'P5', C.amber);
  const head = (x, t, c) => box(s, x, 1.4, 3.9, 0.5, t, c, null, 15);
  head(MX, 'DC-DC bidirecțional', C.amber); head(MX + 4.1, 'Invertor (chopper P5)', C.teal); head(MX + 8.2, 'Încărcător CC-CV', C.green);
  table(s, ['Mărime', 'Valoare'], [
    ['Tensiuni', `${f(D.U_bat_min)}–${f(D.U_bat_max)} → ${f(D.U_dc)} V`],
    ['Faze, f_s', `${D.N_faze} intercalate, ${f(D.f_s / 1000)} kHz`],
    ['Putere maximă', f(D.P_dc_max / 1000, 0) + ' kW'],
    ['Factor de umplere D', `${f(D.D_min_regl, 2)} … ${f(D.D_max, 3)}`],
    ['I_bat max / I_fază', `${f(D.I_bat_max, 0)} / ${f(D.I_faza_max, 0)} A`],
    ['L pe fază', f(D.L * 1e6, 1) + ' µH'],
    ['C circuit intermediar', f(D.C * 1e3, 2) + ' mF'],
    ['Pierderi, η', `${f(D.P_pierderi / 1000, 2)} kW, ${f(D.eta_calc * 100, 1)} %`],
  ], { x: MX, y: 2.05, w: 3.9 }, { colW: [1.75, 2.15], rowH: 0.44, size: 12 });
  table(s, ['Mărime', 'Valoare'], [
    ['U_dc, f_PWM', `${f(CH.U_dc)} V, ${f(CH.f_pwm / 1000)} kHz`],
    ['L_a (sarcina)', f(CH.L_a * 1000, 3) + ' mH'],
    ['ΔI max', `${f(CH.dI_max, 1)} A (${f(CH.dI_max_rel * 100, 1)} %)`],
    ['I_max', f(CH.I_max, 1) + ' A'],
    ['I vârf (cu ondulație)', f(CH.I_varf, 1) + ' A'],
    ['Factor de modulație', CH.m.map(x => f(x, 2)).join(' / ')],
    ['În Simulink', '3 invertoare trifazate'],
    ['Modulația', 'vectorială (SVM)'],
  ], { x: MX + 4.1, y: 2.05, w: 3.9 }, { colW: [1.75, 2.15], rowH: 0.44, size: 12 });
  table(s, ['Mărime', 'Valoare'], [
    ['Rețea, putere', `${f(CHG.U_AC)} V c.a., ${f(CHG.P_AC / 1000)} kW`],
    ['U_dc după PFC', f(CHG.U_dc) + ' V'],
    ['I_CC (C-rate)', `${f(CHG.I_CC, 2)} A (${f(CHG.C_rate, 2)}C)`],
    ['U_CV', f(CHG.U_CV) + ' V'],
    ['I de tăiere', f(CHG.I_taiere, 2) + ' A'],
    ['L coborâtor', f(CHG.L * 1e6, 0) + ' µH'],
    ['Histerezis curent', f(CHG.h, 1) + ' A'],
    ['Durata 10 → 100 %', f(E4.incarcare_medie.t_total / 3600, 2) + ' h'],
  ], { x: MX + 8.2, y: 2.05, w: 3.9 }, { colW: [1.75, 2.15], rowH: 0.44, size: 12 });
  s.addText('Același DC-DC ridică tensiunea la tracțiune și o coboară la recuperare, deci nu e nevoie de un convertor de frânare separat. Valorile L, C, f și R_on intră direct în modelul Simscape.',
    { x: MX, y: 6.15, w: 12.1, h: 0.65, fontFace: FONT_B, fontSize: 13, italic: true, color: C.tealDark, margin: 0, valign: 'top', isTextBox: true });
  note(s, `Parametrii celor trei convertoare, din P5–P6. DC-DC: patru faze intercalate cu ${D.modul}, la ${f(D.f_s / 1000)} kHz, cu inductivitatea și condensatorul alese pentru ondulațiile admise. Invertorul este dimensionat cu exemplul de chopper din P5: ondulația curentului rămâne sub ${f(CH.dI_max_rel * 100, 0)} % la ${f(CH.f_pwm / 1000)} kHz. Încărcătorul: redresor PFC la ${f(CHG.U_dc)} V, apoi coborâtor cu curent constant până la ${f(CHG.U_CV)} V și tensiune constantă până la curentul de tăiere.`);
}

// ================================================================== 6. SIMULARE
section(6, 'Simulare');
divider(6, 'Simulare', 'Modelul echivalent (MATLAB) · modelul Simscape cu PMSM și comandă vectorială · modelul la nivel de vehicul (C4)',
  'Trei niveluri de model: ecuațiile MCC din C3 în MATLAB; modelul Simscape cu PMSM, invertoare și FOC; modelul rapid la nivel de vehicul pentru cicluri lungi.');
{ // Simulările MCC (etapa 3)
  const s = slide(); title(s, 'Simulările modelului echivalent (MATLAB, RK4)', 'C3');
  figure(s, 'etapa3-tema-motor/figuri/sim_C_ansamblu.png', { x: MX, y: 1.3, w: 5.4, h: 5.5 }, 'C – ansamblul pe ciclul P3 scurtat');
  table(s, ['Simulare', 'Rezultat'], [
    ['A – pornire în gol + treaptă M_n', `Ω gol ${f(S.A.W_gol, 3)} rad/s (teoretic ${f(S.A.W_gol_teoretic, 3)}), I_vârf ${f(S.A.I_varf, 1)} A`],
    ['B – accelerare cu slăbire de câmp', `0–100 km/h ${f(S.B.t_100, 2)} s (P2: ${f(M.p2.ta, 2)} s), 0–200 ${f(S.B.t_200, 2)} s`],
    ['D – rampă de tensiune', `I_vârf ${f(S.D.I_varf, 1)} A`],
    ['C – ansamblu pe ciclul P3', `eroare viteză ≤ ${f(S.C.eroare_v_max, 2)} km/h; I_bat ${f(S.C.I_bat_min, 0)} … ${f(S.C.I_bat_max, 0)} A`],
    ['C – randamente roți ↔ baterie', `accel. ${f(S.C.eta_acc, 3)}, palier ${f(S.C.eta_pal_stabil, 3)}, recuperare ${f(S.C.eta_rec, 3)}`],
  ], { x: 6.25, y: 1.4, w: 6.5 }, { colW: [2.6, 3.9], rowH: 0.7, size: 13, left: [1] });
  s.addText('Aceste simulări folosesc ecuațiile MCC din C3. Pasul următor înlocuiește echivalentul cu blocul PMSM și comanda vectorială reală, în Simscape.', { x: 6.25, y: 5.75, w: 6.5, h: 1.3, fontFace: FONT_B, fontSize: 14, italic: true, color: C.tealDark, margin: 0, isTextBox: true });
  note(s, 'Rezultatele simulărilor MATLAB sunt comparate cu valorile teoretice (pornirea în gol) și cu P2 (timpul de accelerare). Simularea C dă și randamentele reale ale lanțului, folosite la verificarea bateriei pe ciclul complet.');
}
{ // De ce PMSM + FOC
  const s = slide(); title(s, 'De la mașina de curent continuu la PMSM cu FOC', 'SIM', C.green);
  const col = (x, head, color, items) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.4, w: 5.9, h: 5.25, fill: { color: C.light }, line: { color: C.light }, rectRadius: 0.1, objectName: 'Coloana ' + head });
    s.addShape(pres.shapes.OVAL, { x: x + 0.3, y: 1.6, w: 0.5, h: 0.5, fill: { color }, line: { color }, objectName: 'Punct ' + head });
    s.addText(head, { x: x + 0.95, y: 1.55, w: 4.8, h: 0.6, fontFace: FONT_H, fontSize: 19, bold: true, color: C.ink, valign: 'middle', margin: 0, isTextBox: true });
    bullets(s, items, { x: x + 0.3, y: 2.35, w: 5.3, h: 4.2 }, 17);
  };
  col(MX, 'Exemplele de curs (păstrate separat)', C.muted, [
    'mașina de curent continuu echivalentă (DC Machine, ecuațiile C3);',
    'invertorul reprezentat de o punte H (chopper în 4 cadrane);',
    'semnale aproximate cu funcții matematice;',
    'utile pentru pierderi și randament, dar nu sunt motorul real.',
  ]);
  col(MX + 6.2, 'Modelul proiectului', C.green, [
    ['PMSM:', 'blocul PMSM din Simscape Electrical, câte unul pe motor, cu R_s, L_d, L_q, ψ, perechi de poli, J;'],
    ['Invertor trifazat:', 'Converter (Three-Phase) comandat de PWM (SVM) – nu semipunte, nu punte H;'],
    ['FOC:', 'Park, PI pe d și q cu decuplare, Inverse Park, PWM Generator; i_d* = 0 sub viteza de bază, slăbire de câmp peste ea;'],
    ['Fără MATLAB Function:', 'toată comanda este din blocuri Simulink și din biblioteca Simscape Electrical.'],
  ]);
  note(s, 'Cerința profesorului: blocuri Simulink și Simscape în locul funcțiilor matematice generice, PMSM și comanda necesară pentru PMSM. O semipunte nu poate alimenta o mașină trifazată; de aceea fiecare motor are un invertor trifazat cu modulație vectorială.');
}
{ // Arhitectura (schema desenată)
  const s = slide(); title(s, 'Schema modelului: puterea și comanda', 'SIM', C.green);
  const yP = 1.55, hB = 0.95;
  box(s, MX, yP, 2.0, hB, 'Battery', C.amber, `Table-Based · P50B ${P.Ns}s${P.Np}p`);
  box(s, 2.95, yP, 2.1, hB, `DC-DC ${P.nleg} faze`, C.amber, `L ${f(P.Ldc * 1e6, 0)} µH · ${f(P.fdc / 1000)} kHz`);
  box(s, 5.4, yP, 1.6, hB, `C ${f(P.bus)} V`, C.amber, f(P.Cdc * 1e3, 2) + ' mF');
  box(s, 7.35, yP, 2.1, hB, 'Converter', C.teal, `(Three-Phase) ×${P.N} · ${f(P.finv / 1000)} kHz`);
  box(s, 9.8, yP, 1.4, hB, 'PMSM', C.teal, `YM720 ×${P.N}`);
  box(s, 11.45, yP, 1.3, hB, 'Vehicul', C.ink, 'J + sarcină');
  arrow(s, 2.6, yP + hB / 2, 2.95, yP + hB / 2); arrow(s, 5.05, yP + hB / 2, 5.4, yP + hB / 2); arrow(s, 7.0, yP + hB / 2, 7.35, yP + hB / 2);
  arrow(s, 9.45, yP + hB / 2, 9.8, yP + hB / 2); arrow(s, 11.2, yP + hB / 2, 11.45, yP + hB / 2);
  const yC = 3.85;
  box(s, MX, yC, 2.0, hB, 'Drive Cycle Source', C.green, 'profilul P3 [m/s]');
  box(s, 2.95, yC, 2.1, hB, 'PI viteză', C.green, 'limite cuplu / putere');
  box(s, 5.4, yC, 1.6, hB, 'T* → i_q*', C.green, `÷ K_t = ${f(P.Kt, 2)}`);
  box(s, 7.35, yC, 2.1, hB, 'FOC + SVM', C.tealDark, 'Park · PI d/q · Inv. Park · PWM');
  arrow(s, 2.6, yC + hB / 2, 2.95, yC + hB / 2); arrow(s, 5.05, yC + hB / 2, 5.4, yC + hB / 2); arrow(s, 7.0, yC + hB / 2, 7.35, yC + hB / 2);
  arrow(s, 8.4, yC, 8.4, yP + hB, C.tealDark);
  s.addText('6 porți', { x: 8.5, y: 3.0, w: 1.0, h: 0.3, fontFace: FONT_B, fontSize: 11, color: C.tealDark, margin: 0, isTextBox: true });
  seg(s, 10.5, yP + hB, 10.5, yC + hB / 2); arrow(s, 10.5, yC + hB / 2, 9.45, yC + hB / 2, C.muted);
  s.addText('i_abc, θ', { x: 10.6, y: 3.0, w: 1.2, h: 0.3, fontFace: FONT_B, fontSize: 11, color: C.gray, margin: 0, isTextBox: true });
  seg(s, 12.1, yP + hB, 12.1, 3.35); seg(s, 12.1, 3.35, 4.0, 3.35); arrow(s, 4.0, 3.35, 4.0, yC, C.muted);
  s.addText('ω vehicul', { x: 4.1, y: 3.4, w: 1.4, h: 0.3, fontFace: FONT_B, fontSize: 11, color: C.gray, margin: 0, isTextBox: true });
  bullets(s, [
    ['Putere (Simscape):', `baterie → DC-DC → circuit intermediar de ${f(P.bus)} V → trei invertoare trifazate → trei PMSM → senzor de cuplu → inerția vehiculului și sarcina (rulare + aerodinamic + pantă, din P2).`],
    ['Comandă (Simulink):', 'profil → PI de viteză → limitarea cuplului (aderență, putere, T_rec) → i_q* → FOC → PWM. DC-DC-ul are propria buclă: PI de tensiune pe 800 V → PI de curent pe fiecare fază.'],
  ], { x: MX, y: 5.0, w: 12.1, h: 1.8 }, 14);
  note(s, 'Schema este redesenată pentru citire; imaginile exacte ale modelelor (exportate din MATLAB) sunt pe slide-ul următor. Fiecare dintre cele trei unități (Fata, Spate stanga, Spate dreapta) are invertorul, PMSM-ul, senzorii și comanda vectorială proprie.');
}
{ // Capturile modelelor reale
  const capturi = ['schema_tractiune', 'schema_unitate_pmsm', 'schema_foc'].map(n => `simulink/rezultate/${n}.png`);
  if (capturi.some(exists)) {
    const s = slide(); title(s, 'Modelele reale, exportate din MATLAB R2023b', 'SIM', C.green);
    figure(s, capturi[0], { x: MX, y: 1.35, w: 3.9, h: 5.45 }, 'cca_tractiune_YM720.slx');
    figure(s, capturi[1], { x: MX + 4.1, y: 1.35, w: 3.9, h: 5.45 }, 'Subsistemul „Fata”');
    figure(s, capturi[2], { x: MX + 8.2, y: 1.35, w: 3.9, h: 5.45 }, '„Comanda vectoriala”');
    note(s, 'Imaginile exacte ale modelelor din simulink/modele, generate automat de verifica_tractiune în GitHub Actions: nivelul superior (bateria, cele patru faze ale DC-DC-ului, condensatorul, cele trei unități de tracțiune, inerția vehiculului, reglarea vitezei, profilul și scope-urile), unitatea din față (invertor, PMSM, senzori) și comanda vectorială (Park, PI d/q, decuplare, slăbire de câmp, Inverse Park, SVM).');
  } else { // capturile nu există încă: structura modelelor, din fișierele .slx din depozit
    const s = slide(); title(s, 'Modelele Simulink ale proiectului', 'SIM', C.green);
    const DESC = {
      cca_tractiune_YM720: `3 PMSM cu comutație PWM, DC-DC cu ${P.nleg} faze, FOC (pas 1 µs)`,
      cca_tractiune_YM720_mediu: 'aceeași schemă cu convertoare cu valori medii: ciclul P3, slăbirea câmpului',
      cca_vehicul_YM720: 'modelul la nivel de vehicul (C4): FTP75, performanță, autonomie',
      cca_incarcator_P50B: 'încărcătorul CC-CV cu aceeași baterie P50B',
    };
    let slx = [];
    try { slx = fs.readdirSync(rd('simulink', 'modele')).filter(n => n.endsWith('.slx')).map(n => n.replace(/\.slx$/, '')); } catch (e) { slx = Object.keys(DESC); }
    slx.sort((a, b) => (Object.keys(DESC).indexOf(a) + 99 * !(a in DESC)) - (Object.keys(DESC).indexOf(b) + 99 * !(b in DESC)));
    s.addText('simulink/modele/', { x: MX, y: 1.35, w: 5.9, h: 0.35, fontFace: FONT_B, fontSize: 14, bold: true, color: C.gray, margin: 0, isTextBox: true });
    slx.slice(0, 4).forEach((n, i) => card(s, MX, 1.8 + i * 1.12, 5.9, 0.98, n + '.slx', DESC[n] || '', i === 2 ? C.green : C.tealDark, 13));
    const tx = 7.05, x0 = 7.35, w0 = 5.4;
    box(s, tx - 0.25, 1.35, w0 + 0.55, 0.6, 'cca_tractiune_YM720', C.ink, null, 14);
    const copii = [
      ['Fata · Spate stanga · Spate dreapta', C.teal, 'câte un Converter (Three-Phase), PMSM și senzori'],
      ['Comanda vectoriala (în fiecare unitate)', C.tealDark, 'Park · PI d/q · decuplare · slăbire de câmp · SVM'],
      ['Reglare viteza si franare', C.green, 'PI viteză · limite cuplu și putere · T_rec · frâna mecanică'],
      ['Reglare DC-DC', C.amber, `PI tensiune ${f(P.bus)} V → PI curent pe ${P.nleg} faze`],
    ];
    seg(s, tx, 1.95, tx, 2.2 + 3 * 1.12 + 0.42, C.muted, 2);
    copii.forEach((c, i) => {
      const y = 2.2 + i * 1.12;
      seg(s, tx, y + 0.42, x0, y + 0.42, C.muted, 2);
      box(s, x0, y, w0, 0.84, c[0], c[1], c[2], 13);
    });
    s.addText('Capturile exacte (simulink/rezultate/schema_*.png) se exportă în GitHub Actions și apar aici automat la următoarea generare.',
      { x: MX, y: 6.4, w: 12.1, h: 0.4, fontFace: FONT_B, fontSize: 12, italic: true, color: C.gray, margin: 0, isTextBox: true });
    note(s, 'Modelele sunt construite de scripturi (model_tractiune.m, model_vehicul.m) și salvate în simulink/modele. Modelul de tracțiune are trei unități (Fata, Spate stanga, Spate dreapta), fiecare cu invertorul, PMSM-ul, senzorii și comanda vectorială proprie, plus reglarea vitezei și frânării și reglarea DC-DC-ului. Capturile exacte ale schemelor se exportă în GitHub Actions și înlocuiesc acest slide când există.');
  }
}
{ // Regulatoarele
  const s = slide(); title(s, 'Regulatoarele: câștiguri calculate din parametri', 'FOC', C.green);
  const wi = P.wi, ww = P.ww, J = P.Jveh / P.N + P.Jrot;
  table(s, ['Buclă', 'Bloc', 'K_p', 'K_i', 'Regula'], [
    ['Curent i_d, i_q', 'Discrete PID (PI)', f(P.Ld * wi, 3) + ' V/A', f(P.Rs * wi, 1) + ' V/(A·s)', `K_p = L·ω_i, K_i = R_s·ω_i, ω_i = 2π·${f(wi / 2 / Math.PI, 0)} rad/s`],
    ['Viteză', 'Discrete PID (PI)', f(2 * ww * J, 1) + ' N·m·s', f(ww * ww * J, 0) + ' N·m', `K_p = 2·ω_n·J, K_i = ω_n²·J, ω_n = ${f(ww, 0)} rad/s`],
    [`Tensiune DC ${f(P.bus)} V`, 'Discrete PID (PI)', '–', '–', `banda ${f(P.wbus / 2 / Math.PI, 0)} Hz, cu derating la tensiune mică`],
    ['Curent fază DC-DC', 'Discrete PID (PI)', '–', '–', `banda ${f(P.wdc / 2 / Math.PI, 0)} Hz, D = (U_bat − u_L)/U_dc`],
  ], { x: MX, y: 1.4, w: 12.1 }, { colW: [1.9, 1.9, 1.6, 1.8, 4.9], rowH: 0.5, size: 13 });
  bullets(s, [
    ['Inerția echivalentă pe motor:', `J = J_veh/N + J_rotor = M·(r/i)²/3 + ${f(P.Jrot, 2)} = ${f(J, 2)} kg·m² (din masa vehiculului mediu și raportul 1:${f(P.gear, 0)}).`],
    ['Limitele de cuplu:', `±${f(P.Tdrive, 1)} N·m la tracțiune (aderență), ${f(P.Tregen, 1)} N·m la recuperare (T_rec), puterea ≤ ${f(P.Pdrive / 1000, 1)} kW/motor (cuplul = P/ω, cu ω ≥ 1 rad/s).`],
    ['Conversia cuplu → curent:', `i_q* = T*/K_t, K_t = 1,5·p·ψ = ${f(P.Kt, 3)} N·m/A (L_d = L_q, deci cuplul depinde doar de i_q).`],
    ['Anti-windup:', 'saturația PI-urilor cu metoda clamping (integratorul se oprește la limită).'],
  ], { x: MX, y: 4.05, w: 12.1, h: 2.75 }, 16);
  note(s, 'Câștigurile curentului plasează zeroul PI-ului pe polul electric R/L (compensare pol-zero), deci bucla închisă are banda ω_i. Bucla de viteză este proiectată ca sistem de ordinul 2 cu amortizare 1 și pulsația ω_n din simularea etapei 3.');
}
{ // Datele PMSM
  const V = P.verificare;
  const s = slide(); title(s, 'Parametrii PMSM: calculați și ipoteze verificate', 'SIM', C.green);
  table(s, ['Parametru', 'Valoare', 'Proveniență'], [
    ['R_s', f(P.Rs * 1000, 1) + ' mΩ', 'calculat din η_n și cota Cu (etapa 3)'],
    ['J_rotor', f(P.Jrot, 2) + ' kg·m²', 'ipoteză etapa 3 (ipoteze_masina.json)'],
    ['p (perechi de poli)', f(P.pp), 'ipoteză (nepublicat de YASA)'],
    ['L_d = L_q', f(P.Ld * 1e6, 0) + ' µH', 'ipoteză (flux axial, poli înecați)'],
    ['ψ magneți', f(P.psi, 3) + ' Wb', 'ipoteză'],
    ['K_t = 1,5·p·ψ', f(P.Kt, 3) + ' N·m/A', 'rezultat'],
  ], { x: MX, y: 1.4, w: 6.6 }, { colW: [1.9, 1.5, 3.2], rowH: 0.45, size: 13 });
  s.addText('Verificări automate față de catalog (parametri_tractiune.m)', { x: 7.5, y: 1.4, w: 5.25, h: 0.45, fontFace: FONT_B, fontSize: 15, bold: true, color: C.ink, margin: 0, isTextBox: true });
  stat(s, 7.5, 1.95, 5.25, 1.4, `${f(V.U_colt_V, 1)} V ≤ ${f(V.Umax_faza_V, 0)} V`, `tensiunea de fază pentru ${f(MOT.M_max_Nm)} N·m la viteza de colț ${f(V.w_colt_rad_s, 0)} rad/s (U_dc/√3)`, C.green);
  stat(s, 7.5, 3.5, 5.25, 1.4, f(V.n_max_atins_rpm, 0) + ' rot/min', `în gol, cu slăbire de câmp maximă (i_d = −I_max) ≥ ${f(MOT.n_max_rpm)} rot/min din catalog`, C.green);
  stat(s, 7.5, 5.05, 5.25, 1.4, f(V.Imax_A, 0) + ' A', 'curentul de fază de vârf pentru cuplul maxim (M_max/K_t) = limita de protecție I_max', C.green);
  bullets(s, [
    'Dacă o ipoteză nu respectă catalogul, construirea modelului se oprește (assert).',
    ['Peste viteza de bază', `comanda slăbește câmpul (i_d* < 0, slide-ul următor), deci turația maximă din catalog este accesibilă fără a depăși I_max.`],
  ], { x: MX, y: 4.85, w: 6.6, h: 1.95 }, 13);
  note(s, 'Producătorul publică puterea, cuplul și turația, dar nu parametrii electrici. Ipotezele sunt alese ca mașina să poată da cuplul maxim până la viteza de colț cu 800 V în circuitul intermediar și să atingă turația maximă cu slăbire de câmp, verificate automat la construirea modelului.');
}
{ // FOC: slăbirea câmpului, cercul de curent, panta
  const s = slide(); title(s, 'FOC: slăbirea câmpului și cercul de curent', 'FOC', C.green);
  card(s, MX, 1.4, 5.9, 1.1, '1. Limita de tensiune a invertorului', `ψ_disp = ${f(KV, 2)}·(U_dc/√3)/|ω_e| = ${f(KV * P.bus / Math.sqrt(3), 0)} V / |ω_e|`, C.tealDark, 13);
  card(s, MX, 2.65, 5.9, 1.25, '2. Slăbirea câmpului (feed-forward)', 'i_d* = min(0, (√(ψ_disp² − (L_q·i_q*)²) − ψ) / L_d), cu i_d* ∈ [−I_max, 0]; sub viteza de bază i_d* = 0', C.tealDark, 13);
  card(s, MX, 4.05, 5.9, 1.1, '3. Protecția PMSM: cercul de curent', `|i_q*| ≤ √(I_max² − i_d*²), I_max = M_max/K_t = ${f(IMAX, 0)} A`, C.red, 13);
  card(s, MX, 5.3, 5.9, 1.45, '4. Panta drumului (intrare p.panta [%])', `cuplul la arborele motoarelor: ${f(TPANTA, 1)} N·m·sin(atan(p/100)), adăugat la rulare și aerodinamic; aderența scade cu cos α`, C.amberDark, 13);
  const vs = []; for (let v = 0; v <= 330; v += 10) vs.push(v);
  const R = vs.map(focRef);
  s.addChart(pres.charts.LINE, [
    { name: 'i_q*', labels: vs.map(v => (v % 50 ? ' ' : f(v))), values: R.map(r => r.iq) },
    { name: 'i_d*', labels: vs.map(v => (v % 50 ? ' ' : f(v))), values: R.map(r => r.id) },
    { name: '|i|', labels: vs.map(v => (v % 50 ? ' ' : f(v))), values: R.map(r => r.i) },
  ], {
    ...chartBase(), x: 6.75, y: 1.35, w: 6.0, h: 4.25, chartColors: [C.teal, C.amber, C.red], lineSize: 2, lineDataSymbol: 'none',
    showLegend: true, legendPos: 'b', legendFontSize: 11, legendColor: C.gray, catAxisLabelRotate: 0,
    title: 'Referințele de curent la accelerare la maxim [A]', showCatAxisTitle: true, catAxisTitle: 'v [km/h]', catAxisTitleFontSize: 10, catAxisTitleColor: C.gray,
  });
  const rv = focRef(VMAX * 3.6);
  s.addText(`Viteza de bază la puterea limită: ≈ ${f(vBaza, 0)} km/h. La v_max = ${f(VMAX * 3.6, 1)} km/h: i_d* = ${f(rv.id, 0)}\u00A0A, |i| = ${f(rv.i, 0)}\u00A0A ≤ ${f(IMAX, 0)}\u00A0A. Curbele sunt calculate cu legea din comanda_tractiune.m.`,
    { x: 6.75, y: 5.7, w: 6.0, h: 1.05, fontFace: FONT_B, fontSize: 13, color: C.text, margin: 0, valign: 'top', isTextBox: true });
  note(s, `Comanda vectorială a fost extinsă cu trei funcții. Slăbirea câmpului: din limita de tensiune ${f(KV, 2)}·U_dc/√3 rezultă fluxul disponibil, iar curentul i_d negativ reduce fluxul magneților cât e nevoie. Protecția la supracurent: curentul de fază nu depășește I_max = ${f(IMAX, 0)} A, deci i_q se limitează pe cercul de curent. Panta drumului: o intrare în procente care adaugă cuplul de pantă la sarcina vehiculului. Graficul arată referințele la accelerare la maxim: cuplul limitat de aderență până la 100 km/h, apoi de puterea de ${f(P.Pdrive / 1000, 1)} kW pe motor, iar peste ≈ ${f(vBaza, 0)} km/h curentul i_d devine negativ.`);
}
{ // Modelul la nivel de vehicul
  const s = slide(); title(s, 'Modelul la nivel de vehicul (cca_vehicul_YM720)', 'C4', C.green);
  const bw = 2.85, xs = [MX, MX + 3.08, MX + 6.17, MX + 9.25], y1 = 1.45, y2 = 3.2, hB = 1.05;
  box(s, xs[0], y1, bw, hB, 'Drive Cycle Source', C.green, 'FTP75 · ciclul P3 · accelerare la maxim');
  box(s, xs[1], y1, bw, hB, 'PI viteză (șoferul)', C.green, 'ieșire −1 … 1, ca în C4');
  box(s, xs[2], y1, bw, hB, 'Limitele motoarelor', C.teal, `${f(P.Tdrive, 1)} N·m · ${f(P.Pdrive / 1000, 1)} kW · ${f(MOT.n_max_rpm)} rot/min`);
  box(s, xs[3], y1, bw, hB, 'Vehicul', C.ink, 'M_ech · rulare · aer · pantă · aderență');
  box(s, xs[3], y2, bw, hB, 'Pierderi PMSM', C.teal, 'tabel 2-D din harta PMSM d-q: cuplu × turație');
  box(s, xs[2], y2, bw, hB, 'Invertor × DC-DC', C.amber, `98,5 % × ${f(D.eta_calc * 100, 1)} %`);
  box(s, xs[1], y2, bw, hB, 'Auxiliare 12 V', C.amber, '600 W prin DC-DC de 95 %');
  box(s, xs[0], y2, bw, hB, 'Datasheet Battery', C.amber, `P50B · Ns = ${P.Ns} · Np = ${P.Np}`);
  for (let i = 0; i < 3; i++) arrow(s, xs[i] + bw, y1 + hB / 2, xs[i + 1], y1 + hB / 2);
  for (let i = 3; i > 0; i--) arrow(s, xs[i], y2 + hB / 2, xs[i - 1] + bw, y2 + hB / 2);
  arrow(s, xs[3] + bw / 2 + 0.5, y1 + hB, xs[3] + bw / 2 + 0.5, y2, C.tealDark);
  s.addText('T, n', { x: xs[3] + bw / 2 + 0.6, y: 2.6, w: 0.8, h: 0.3, fontFace: FONT_B, fontSize: 11, color: C.tealDark, margin: 0, isTextBox: true });
  seg(s, xs[3] + 0.6, y1 + hB, xs[3] + 0.6, 2.85); seg(s, xs[3] + 0.6, 2.85, xs[1] + bw / 2, 2.85); arrow(s, xs[1] + bw / 2, 2.85, xs[1] + bw / 2, y1 + hB, C.muted);
  s.addText('v (reacție)', { x: xs[2] - 0.1, y: 2.55, w: 1.4, h: 0.28, fontFace: FONT_B, fontSize: 11, color: C.gray, margin: 0, isTextBox: true });
  const soc = has(VA) ? VA.soc_bloc_minus_numarare : (FTP ? FTP.soc_bloc_minus_numarare : undefined);
  stat(s, MX, 4.6, 3.9, 1.35, fsci(soc, 1), 'SOC bloc Datasheet Battery − SOC numărare de sarcină (ciclul P3 complet)', C.green);
  stat(s, MX + 4.1, 4.6, 3.9, 1.35, `${f(P.Ns)}s${f(P.Np)}p`, 'tabelul OCV(SOC) al celulei P50B, R = 12,8 mΩ (fișa v1.1)', C.amber);
  stat(s, MX + 8.2, 4.6, 3.9, 1.35, '10 ms', `pas fix: ciclul P3 complet (${has(VA) ? f(VA.distanta_km, 0) : '—'} km) în secunde`, C.teal);
  s.addText('Aceleași date ca modelul cu PMSM (parametri_tractiune), plus harta de pierderi PMSM d-q (etapa 3, § 6.2); fără comutație și curenți de fază, de aceea poate rula cicluri de ore.',
    { x: MX, y: 6.1, w: 12.1, h: 0.65, fontFace: FONT_B, fontSize: 13, italic: true, color: C.tealDark, margin: 0, valign: 'top', isTextBox: true });
  note(s, `Modelul la nivel de vehicul (simulink/model_vehicul.m) folosește blocurile cerute în cursul C4. Drive Cycle Source dă ciclul FTP75 (sau ciclul P3 din tabel, sau accelerare la maxim). Regulatorul PI de viteză are ieșirea între −1 (frânare) și 1 (tracțiune), ca în C4. Limitele motoarelor sunt protecția PMSM: cuplul la aderență ${f(P.Tdrive, 1)} N·m, puterea sistemului ${f(P.Pdrive / 1000, 1)} kW pe motor și turația maximă. Pierderile fiecărui motor vin dintr-un tabel 2-D calculat cu harta PMSM (model d-q cu slăbire de câmp, aceiași parametri ca blocul PMSM); urmează randamentul invertorului și al DC-DC-ului, auxiliarele de 600 W printr-un DC-DC de 12 V de 95 % și blocul Datasheet Battery din Powertrain Blockset cu curba P50B, Ns = ${P.Ns}, Np = ${P.Np}. SOC-ul blocului este verificat cu o numărare de sarcină independentă: diferența este de ordinul 10⁻¹⁴.`);
}
{ // Corelarea calcul → bloc
  const s = slide(); title(s, 'Corelarea: fiecare calcul ajunge într-un bloc Simulink', 'SIM', C.green);
  table(s, ['Calcul (etapa)', 'Valoare', 'Bloc / parametru în model'], [
    ['Bateria 190s31p, curba P50B (P3, P5)', `${P.Ns}s${P.Np}p, ${f(P.Ah)} Ah, ${f(P.Rpack * 1000, 1)} mΩ`, 'Battery (Table-Based) / Datasheet Battery'],
    ['DC-DC: L, C, f_s, R_on (P5)', `${f(P.Ldc * 1e6, 1)} µH, ${f(P.Cdc * 1e3, 2)} mF, ${f(P.fdc / 1000, 0)} kHz`, 'Inductor ×4, Capacitor, semipunți / Average-Value DC-DC'],
    ['Invertor: f_PWM (P5, chopper)', `${f(P.finv / 1000, 0)} kHz`, 'PWM Generator (Three-phase, Two-level), Converter (Three-Phase)'],
    ['Motorul YM720, R_s (P4, C3)', `${f(P.Trated)}/${f(P.Tpeak)} N·m, ${f(P.Rs * 1000, 1)} mΩ`, 'PMSM ×3; harta de pierderi PMSM d-q (2-D Lookup Table)'],
    ['Limita de aderență pe motor (P4)', f(P.Tdrive, 1) + ' N·m', 'Saturation „Limitare cuplu electric”'],
    ['Limita de putere a sistemului (P4)', f(P.Pdrive / 1000, 1) + ' kW', 'Constant „Putere maxima” → P/ω'],
    ['Cuplul de recuperare T_rec (P4)', f(P.Tregen, 1) + ' N·m', '„Cuplu maxim recuperare”, „Frana mecanica”'],
    ['Masa, r, reductorul (P2, P4)', `J_veh = ${f(P.Jveh, 2)} kg·m², 1:${f(P.gear, 0)}`, 'Inertia „Inertie vehicul”, Gain v ↔ ω'],
    ['Rezistențele la înaintare (P2)', `rulare ${f(P.roll, 1)} N·m, aer ${f(P.drag * 1e4, 2)}·10⁻⁴·ω|ω|`, '„Cuplu rezistent total” (sursă de cuplu)'],
    ['Ciclul P3: t1, V1 (P3)', `rampă ${f(P.ramp, 3)} s, 50 km/h`, 'Drive Cycle Source „Profil de viteza”'],
    ['Încărcătorul: I_CC, U_CV, I_tăiere (P6)', `${f(P.chargeCC, 2)} A, ${f(P.chargeCV)} V, ${f(P.chargeCut, 2)} A`, 'PI U/I + PWM Generator + logică de oprire'],
  ], { x: MX, y: 1.35, w: 12.1 }, { colW: [3.6, 3.4, 5.1], rowH: 0.43, size: 12 });
  note(s, 'Acesta este slide-ul-cheie al corelării: nicio valoare din model nu este introdusă de mână. parametri_tractiune.m și parametri_vehicul.m citesc rezultatele etapelor și le pun în structurile p și pv din Model Workspace; blocurile folosesc expresii ca p.Ldc, p.Rs, p.Tdrive.');
}

// ================================================================== 7. REZULTATE
section(7, 'Prezentarea rezultatelor obținute');
divider(7, 'Prezentarea rezultatelor obținute', 'Rezultatele simulărilor · respectarea temei de proiectare · performanța vehiculului cu sistemul de propulsie proiectat',
  'Rezultatele măsurate în MATLAB R2023b de GitHub Actions, citite din simulink/rezultate/*.json la generarea prezentării.');
{ // Pornirea cu PWM
  const s = slide(); title(s, 'Rezultat 1 – pornirea cu PWM real', 'SIM', C.green);
  figure(s, 'simulink/rezultate/pmsm_pornire_pwm.png', { x: MX, y: 1.3, w: 7.4, h: 5.5 }, 'Curenții de fază, i_dq și tensiunile – motorul din față');
  stat(s, 8.3, 1.4, 4.45, 1.2, `${sim(PORNIRE, 'iq_A')} A`, `i_q măsurat (referință ${sim(PORNIRE, 'iq_ref_A')} A)`, C.green);
  stat(s, 8.3, 2.75, 4.45, 1.2, `${sim(PORNIRE, 'id_A')} A`, 'i_d (referință 0 sub viteza de bază)', C.green);
  stat(s, 8.3, 4.1, 4.45, 1.2, `${sim(PORNIRE, 'T_masurat_Nm')} N·m`, `cuplul măsurat de senzor (comandat ${sim(PORNIRE, 'T_electric_Nm')} N·m)`, C.green);
  s.addText(`Circuitul intermediar: ${sim(PORNIRE, 'Udc_min_V', 0)} … ${sim(PORNIRE, 'Udc_max_V', 0)} V cu DC-DC-ul în buclă închisă; pas 1 µs, PWM ${f(P.finv / 1000, 0)} kHz (invertor) și ${f(P.fdc / 1000, 0)} kHz (DC-DC).` + (has(PORNIRE) ? '' : ' Valorile numerice: simulink/rezultate/pmsm_pornire.json (lipsește).'),
    { x: 8.3, y: 5.45, w: 4.45, h: 1.35, fontFace: FONT_B, fontSize: 12, color: C.text, margin: 0, isTextBox: true });
  note(s, 'Primele 0,1 s cu comutație reală în toate cele trei invertoare și în cele patru faze ale DC-DC-ului. Testul automat cere: i_q la mai puțin de 10 % de referință, i_d aproape de zero, suma curenților de fază zero și cuplul măsurat la mai puțin de 15 % de cel comandat.');
}
{ // Ciclul P3 cu PMSM
  const s = slide(); title(s, 'Rezultat 2 – ciclul P3 cu frânare recuperativă', 'SIM', C.green);
  figure(s, 'simulink/rezultate/pmsm_ciclu.png', { x: MX, y: 1.3, w: 6.2, h: 5.55 }, 'Viteza, tensiunile, curentul pe celulă, cuplul și i_dq pe ciclu');
  stat(s, 7.1, 1.4, 2.75, 1.25, `${sim(CICLU, 'vmax_kmh', 2)} km/h`, 'viteza maximă (referință 50)', C.green);
  stat(s, 10.0, 1.4, 2.75, 1.25, `${sim(CICLU, 'vfinal_kmh', 2)} km/h`, 'viteza la final (oprire)', C.green);
  const ud = has(CICLU) ? `${f(CICLU.Udc_range_V[0], 0)}…${f(CICLU.Udc_range_V[1], 0)} V` : '—';
  const ic = has(CICLU) ? `${f(CICLU.Icel_range_A[0], 1)}…${f(CICLU.Icel_range_A[1], 1)} A` : '—';
  stat(s, 7.1, 2.8, 2.75, 1.25, ud, 'circuitul intermediar (800 V ± 12 %)', C.green);
  stat(s, 10.0, 2.8, 2.75, 1.25, ic, `curent pe celulă (≤ ${CEL.I_max_cont} A)`, C.green);
  if (has(CICLU)) {
    s.addChart(pres.charts.BAR, [{ name: 'Wh', labels: ['descărcare', 'încărcare (recuperare)'], values: [CICLU.E_discharge_Wh, CICLU.E_charge_Wh] }], {
      ...chartBase(), x: 7.1, y: 4.2, w: 5.65, h: 2.6, barDir: 'bar', chartColors: [C.amber], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0.0', dataLabelFontSize: 11,
      showLegend: false, title: 'Energia la bornele bateriei pe ciclu [Wh]', titleFontSize: 12,
    });
  }
  note(s, 'Ciclul P3 scurtat (palier de 2 s) cu convertoarele cu valori medii. Testul automat cere: viteza maximă între 47 și 53 km/h, oprire la final, tensiunea DC în ±12 %, curentul pe celulă în limitele P50B, energie primită de baterie la frânare și bilanțul de sarcină al bateriei (SOC) corect.');
}
{ // Încărcătorul
  const s = slide(); title(s, 'Rezultat 3 – încărcătorul CC-CV', 'SIM', C.green);
  const fig = pick('simulink/rezultate/schema_incarcator.png', 'etapa4-convertoare/figuri/p5_incarcator_comutatie.png');
  figure(s, fig, { x: MX, y: 1.3, w: 7.0, h: 5.5 }, fig.includes('simulink') ? 'cca_incarcator_P50B.slx' : 'Încărcarea cu comutație (MATLAB, etapa 4): CC, CV și oprirea');
  const cv = has(INC) && INC.CV && INC.CV.length ? INC.CV : null;
  const IC = E4.incarcare_comutatie;
  stat(s, 7.9, 1.4, 4.85, 1.2, `${sim(INC, 'I_CC_A', 2)} A`, `Simulink: curent în CC (calculat ${f(CHG.I_CC, 2)} A)`, C.amber);
  stat(s, 7.9, 2.75, 4.85, 1.2, cv ? `${f(cv[0].U_V, 1)} V` : '—', `Simulink: tensiune în CV (limită ${f(CHG.U_CV)} V)`, C.amber);
  stat(s, 7.9, 4.1, 2.35, 1.2, `${f(IC.f_CC / 1000, 2)} kHz`, `MATLAB: f în CC (teoretic ${f(IC.f_CC_teoretic / 1000, 2)})`, C.amber);
  stat(s, 10.4, 4.1, 2.35, 1.2, `${f(IC.t_stop * 1000, 1)} ms`, `MATLAB: oprirea (teoretic ${f(IC.t_stop_teoretic * 1000, 1)})`, C.amber);
  s.addText(has(INC) ? `Trei rulări Simulink independente: pornire în CC, pornire la un SOC ridicat (zona CV) și la un SOC la care curentul scade sub ${f(CHG.I_taiere, 2)} A.`
    : `Rezultatele Simulink (simulink/rezultate/incarcator.json) lipsesc: „—”. Simularea MATLAB cu comutație confirmă CC, CV la ${f(IC.U_final, 1)} V și oprirea sub ${f(CHG.I_taiere, 2)} A.`,
  { x: 7.9, y: 5.5, w: 4.85, h: 1.3, fontFace: FONT_B, fontSize: 12, color: C.text, margin: 0, valign: 'top', isTextBox: true });
  note(s, 'Fereastra simulată în Simulink este scurtă (0,12 s) pentru că modelul păstrează capacitatea reală de 155 Ah: fazele CV și de oprire se verifică pornind direct de la SOC-ul corespunzător, calculat din curba OCV. Simularea MATLAB din etapa 4 folosește o capacitate redusă, ca toate fazele să apară într-o singură rulare; frecvența de comutație și momentul opririi se potrivesc cu valorile teoretice.');
}
{ // Performanța: grafice native
  const s = slide(); title(s, 'Performanța vehiculului pe pante de 0–30 %', 'VEH', C.green);
  stat(s, MX, 1.35, 2.88, 1.2, `${at(VP, 't_0_100_s', 0, 2)} s`, `0–100 km/h pe drum orizontal (P2: ${f(M.p2.ta, 2)} s)`, C.green);
  stat(s, MX + 3.07, 1.35, 2.88, 1.2, `${at(VP, 'v_max_kmh', 0, 1)} km/h`, `viteza maximă (țintă ≥ ${f(VMAX * 3.6, 1)} km/h)`, C.green);
  stat(s, MX + 6.14, 1.35, 2.88, 1.2, `${at(VP, 'a_max_ms2', 0, 2)} m/s²`, 'accelerația maximă (limita de aderență)', C.green);
  stat(s, MX + 9.21, 1.35, 2.89, 1.2, `${sim(VP, 'panta_maxima_pct', 1)} %`, 'panta maximă la pornire', C.green);
  if (has(VP)) {
    const lab = VP.pante_pct.map(p => p + ' %');
    s.addChart(pres.charts.BAR, [{ name: 'v_max [km/h]', labels: lab, values: VP.v_max_kmh }], {
      ...chartBase(), x: MX, y: 2.75, w: 5.95, h: 4.05, barDir: 'col', chartColors: [C.teal], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0',
      showLegend: false, title: 'Viteza maximă [km/h] în funcție de pantă', valAxisMinVal: 0,
    });
    s.addChart(pres.charts.BAR, [
      { name: '0–100 km/h', labels: lab, values: VP.t_0_100_s },
      { name: '0–200 km/h', labels: lab, values: VP.t_0_200_s },
    ], {
      ...chartBase(), x: MX + 6.15, y: 2.75, w: 5.95, h: 4.05, barDir: 'col', barGrouping: 'clustered', chartColors: [C.teal, C.amber], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0.0',
      showLegend: true, legendPos: 'b', legendFontSize: 11, legendColor: C.gray, title: 'Timpul de accelerare [s] în funcție de pantă', valAxisMinVal: 0,
    });
  } else figure(s, 'simulink/rezultate/vehicul_performanta.json', { x: MX, y: 2.75, w: 12.1, h: 4.05 }, 'Rezultatele de performanță');
  note(s, has(VP) ? `Accelerare la maxim cu modelul de vehicul, pe pante de 0 până la 30 %. Pe drum orizontal: 0–100 km/h în ${f(VP.t_0_100_s[0], 2)} s (P2 dă ${f(M.p2.ta, 2)} s fără inerția rotoarelor), viteza maximă ${f(VP.v_max_kmh[0], 1)} km/h, limitată de turația maximă a motoarelor (${f(vLaNmax, 1)} km/h la ${f(MOT.n_max_rpm)} rot/min), peste ținta de ${f(VMAX * 3.6, 1)} km/h. Pe 30 % viteza maximă scade la ${f(VP.v_max_kmh[VP.v_max_kmh.length - 1], 0)} km/h. Panta maximă la pornire, limitată de cuplu și aderență, este ${f(VP.panta_maxima_pct, 1)} %.` : 'Rezultatele de performanță se generează în GitHub Actions (vehicul_performanta.json).');
}
{ // Performanța: simularea + tabel
  const s = slide(); title(s, 'Performanța: accelerarea la maxim, simulată', 'VEH', C.green);
  figure(s, 'simulink/rezultate/vehicul_performanta.png', { x: MX, y: 1.3, w: 6.9, h: 5.5 }, 'Viteza în timp pe fiecare pantă și viteza maximă (model_vehicul)');
  const rows = has(VP) ? VP.pante_pct.map((p, i) => [p + ' %', f(VP.t_0_100_s[i], 2), f(VP.t_0_200_s[i], 2), f(VP.v_max_kmh[i], 1), f(VP.a_max_ms2[i], 2)]) : [['—', '—', '—', '—', '—']];
  table(s, ['Pantă', '0–100 [s]', '0–200 [s]', 'v_max [km/h]', 'a_max [m/s²]'], rows, { x: 7.75, y: 1.4, w: 5.0 }, { colW: [0.8, 1.0, 1.0, 1.2, 1.0], rowH: 0.42, size: 13, hi: 0 });
  bullets(s, [
    ['Forța de tracțiune la pornire:', `${sim(VP, 'forta_tractiune_0_N', 0)} N = forța de aderență din P2.`],
    ['v_max:', `limitată de n_max (${f(vLaNmax, 1)} km/h), nu de putere, pe drum orizontal.`],
  ], { x: 7.75, y: 5.0, w: 5.0, h: 1.8 }, 13);
  note(s, 'Fiecare rând este o simulare cu comanda la maxim. Accelerația maximă scade cu panta pentru că o parte din forța de aderență ține vehiculul pe pantă; viteza maximă scade pentru că puterea limitată a motoarelor se împarte între pantă și rezistențe.');
}
{ // FTP75
  const s = slide(); title(s, 'Ciclul standard FTP75: consum și recuperare', 'VEH', C.green);
  figure(s, 'simulink/rezultate/vehicul_cicluri.png', { x: MX, y: 1.3, w: 7.2, h: 5.5 }, 'Viteza impusă și a vehiculului, puterea bateriei și SOC pe FTP75');
  stat(s, 8.05, 1.4, 2.25, 1.3, `${sim(FTP, 'consum_Wh_km', 0)} Wh/km`, 'consum la baterie', C.green);
  stat(s, 10.5, 1.4, 2.25, 1.3, `${sim(FTP, 'recuperare_pct', 1)} %`, 'energie recuperată din cea descărcată', C.green);
  stat(s, 8.05, 2.9, 2.25, 1.3, `${sim(FTP, 'eroare_max_kmh', 2)} km/h`, 'eroarea maximă de urmărire', C.green);
  stat(s, 10.5, 2.9, 2.25, 1.3, `${sim(FTP, 'autonomie_estimata_km', 0)} km`, `autonomie estimată (${sim(FTP, 'energie_utila_kWh', 1)} kWh utili)`, C.green);
  bullets(s, [
    ['Ciclu:', `${sim(FTP, 'distanta_km', 2)} km, ${sim(FTP, 'energie_kWh', 2)} kWh nete din baterie (${sim(FTP, 'energie_descarcare_kWh', 2)} descărcați, ${sim(FTP, 'energie_recuperata_kWh', 2)} recuperați).`],
    ['Verificare:', `SOC bloc − numărare de sarcină = ${has(FTP) ? fsci(FTP.soc_bloc_minus_numarare, 1) : '—'}.`],
    ['Comparație:', `vehiculele documentate: ${f(Math.min(...VEH.map(v => v.consum_min_kWh100).filter(Number.isFinite)) * 10, 0)}–${f(Math.max(...VEH.map(v => v.consum_max_kWh100).filter(Number.isFinite)) * 10, 0)} Wh/km (WLTP/CLTC).`],
  ], { x: 8.05, y: 4.45, w: 4.7, h: 2.35 }, 13);
  note(s, has(FTP) ? `Ciclul urban FTP75 din Drive Cycle Source, cu regulatorul de viteză (șoferul) care urmărește viteza cu eroare de cel mult ${f(FTP.eroare_max_kmh, 2)} km/h. Consumul la baterie este ${f(FTP.consum_Wh_km, 0)} Wh/km, iar ${f(FTP.recuperare_pct, 1)} % din energia descărcată se întoarce prin frânarea recuperativă. Cu ${f(FTP.energie_utila_kWh, 1)} kWh utili, autonomia estimată pe acest ciclu este ${f(FTP.autonomie_estimata_km, 0)} km. Consumul este mai mare decât la 50 km/h constant din cauza opririlor și accelerărilor dese.` : 'Rezultatele ciclurilor standard se generează în GitHub Actions (vehicul_cicluri.json).');
}
{ // Autonomia P3 complet
  const s = slide(); title(s, `Autonomia: ciclul P3 complet (${has(VA) ? f(VA.distanta_km, 0) : '—'} km)`, 'VEH', C.green);
  figure(s, 'simulink/rezultate/vehicul_autonomie_p3.png', { x: MX, y: 1.3, w: 7.2, h: 4.3 }, 'SOC și puterea bateriei pe distanță');
  stat(s, 8.05, 1.4, 2.25, 1.3, `${sim(VA, 'energie_kWh', 1)} kWh`, 'energie din baterie', C.green);
  stat(s, 10.5, 1.4, 2.25, 1.3, `${sim(VA, 'consum_Wh_km', 0)} Wh/km`, 'consum la 50 km/h', C.green);
  stat(s, 8.05, 2.9, 2.25, 1.3, `${sim(VA, 'rezerva_pct', 1)} %`, `rezerva finală, ${T.N} motoare (cerut 30 %)`, has(VA) && VA.rezerva_pct < 30 ? C.red : C.green);
  stat(s, 10.5, 2.9, 2.25, 1.3, UNM ? `${f(UNM.rezerva_pct, 1)} %` : '—', 'rezerva finală, un singur motor activ (Simulink)', UNM && UNM.rezerva_pct >= 30 ? C.green : C.amberDark);
  bullets(s, [
    ['Etapa 3 (calcul):', `rezerva ${f(PAL3.rezerva * 100, 1)} % cu ${T.N} motoare, ${f(PAL1.rezerva * 100, 1)} % cu un motor activ.`],
    ['Cauza:', `la 50 km/h fiecare motor dă ${f(PAL3.T_motor, 1)} N·m, cu randament ${f(PAL3.eta_motor * 100, 0)} %.`],
  ], { x: 8.05, y: 4.45, w: 4.7, h: 1.6 }, 13);
  s.addText(has(VA) ? `Ciclul P3 se parcurge (${f(VA.distanta_km, 1)} km, eroare de viteză ${f(VA.eroare_max_kmh, 3)} km/h), dar rezerva de ${f(VA.rezerva_pct, 1)} % este sub cei 30 % ceruți cu toate motoarele cuplate.` + (UNM ? ` Cu un singur motor activ (două decuplate) rezerva devine ${f(UNM.rezerva_pct, 1)} % (${f(UNM.consum_Wh_km, 0)} Wh/km).` : ' Rularea cu un motor activ (vehicul_autonomie.json → un_motor) se generează în GitHub Actions.') : 'vehicul_autonomie.json lipsește.',
    { x: MX, y: 5.75, w: 7.2, h: 1.05, fontFace: FONT_B, fontSize: 13, color: C.text, margin: 0, valign: 'top', isTextBox: true });
  note(s, `Ciclul P3 complet: accelerare, 50 km/h pe toată autonomia medie a vehiculelor documentate, frânare, pornind de la SOC 100 %. Energia luată din baterie este ${sim(VA, 'energie_kWh', 1)} kWh, mai mult decât cei ${f(M.p3.Wstocata_kWh, 1)} kWh din P3 calculați cu randamentul de 0,8 al cursului, pentru că la 50 km/h trei motoare de 180 kW lucrează la câțiva kW, cu randament mic. De aceea rezerva finală este ${sim(VA, 'rezerva_pct', 1)} %, sub 30 %. Etapa 3 arată că, dacă se decuplează două motoare, rezerva devine ${f(PAL1.rezerva * 100, 1)} %.`);
}
if (has(SLAB)) { // Slăbirea câmpului (PMSM, varianta medie) – doar dacă rezultatul există
  const s = slide(); title(s, `Rezultat – PMSM cu slăbire de câmp (${f(SLAB.v_max_kmh, 0)} km/h)`, 'FOC', C.green);
  figure(s, 'simulink/rezultate/pmsm_slabire_camp.png', { x: MX, y: 1.3, w: 7.2, h: 5.5 }, 'Viteza, i_d, i_q, |i| și U_dc – motorul din față');
  stat(s, 8.05, 1.4, 2.25, 1.3, `${sim(SLAB, 'v_max_kmh', 1)} km/h`, 'viteza atinsă', C.green);
  stat(s, 10.5, 1.4, 2.25, 1.3, `${sim(SLAB, 't_0_100_s', 2)} s`, `0–100 km/h (0–200: ${sim(SLAB, 't_0_200_s', 2)} s)`, C.green);
  stat(s, 8.05, 2.9, 2.25, 1.3, `${sim(SLAB, 'id_min_A', 0)} A`, 'i_d minim (câmp slăbit)', C.green);
  stat(s, 10.5, 2.9, 2.25, 1.3, `${sim(SLAB, 'i_max_A', 0)} A`, `|i| maxim (I_max = ${sim(SLAB, 'Imax_A', 0)} A)`, C.green);
  bullets(s, [
    ['Circuitul intermediar:', `${sim(SLAB, 'Udc_min_V', 0)} … ${sim(SLAB, 'Udc_max_V', 0)} V.`],
    ['Concluzie:', `peste viteza de bază (≈ ${f(vBaza, 0)} km/h) i_d < 0, curentul rămâne pe cercul I_max.`],
  ], { x: 8.05, y: 4.45, w: 4.7, h: 2.35 }, 13);
  note(s, 'Modelul Simscape cu PMSM (varianta cu valori medii) accelerează la maxim până la 220 km/h. Peste viteza de bază comanda produce i_d negativ, fără să depășească curentul maxim și tensiunea circuitului intermediar.');
}
{ // Calcul ↔ simulare
  const s = slide(); title(s, 'Calcul și simulare: valorile se confirmă', 'SIM', C.green);
  table(s, ['Mărime', 'Calcul (etapa)', 'Simulare', 'Concluzie'], [
    ['Viteza de palier P3', '50 km/h (P3)', `${sim(CICLU, 'vmax_kmh', 2)} km/h max., final ${sim(CICLU, 'vfinal_kmh', 2)}`, 'ciclul este urmărit'],
    ['Cuplul la accelerare', `${f(T.Mm_max_nec, 1)} N·m/motor (P4)`, `limitat la ${f(P.Tdrive, 1)} N·m (scope cuplu)`, 'aceeași limită'],
    ['i_q pentru cuplul comandat', `T/K_t (K_t = ${f(P.Kt, 3)})`, `${sim(PORNIRE, 'iq_A')} A vs ${sim(PORNIRE, 'iq_ref_A')} A`, 'FOC urmărește referința'],
    ['i_d sub viteza de bază', '0', `${sim(PORNIRE, 'id_A')} A`, 'decuplare corectă'],
    ['Tensiunea circuitului intermediar', `${f(D.U_dc)} V (P5)`, has(CICLU) ? `${f(CICLU.Udc_range_V[0], 0)}…${f(CICLU.Udc_range_V[1], 0)} V` : '—', 'DC-DC reglează'],
    ['Curentul pe celulă', `≤ ${CEL.I_max_cont} A; ${f(M.baterie.I_celula, 1)} A la P_max`, has(CICLU) ? `${f(CICLU.Icel_range_A[0], 1)}…${f(CICLU.Icel_range_A[1], 1)} A` : '—', 'bateria e în limite'],
    ['Recuperarea la frânare', `${f(T.cota_rec * 100, 1)} % din forță (P4)`, `${sim(CICLU, 'charge_during_braking_Wh', 1)} Wh net în baterie`, 'energia se întoarce'],
    ['Încărcare CC / CV', `${f(CHG.I_CC, 2)} A / ${f(CHG.U_CV, 0)} V (P6)`, `${sim(INC, 'I_CC_A', 2)} A / ${has(INC) && INC.CV && INC.CV.length ? f(INC.CV[0].U_V, 1) : '—'} V`, 'CC și CV corecte'],
    ['Viteza maximă', `${f(VMAX * 3.6, 1)} km/h (P2)`, `${at(VP, 'v_max_kmh', 0, 1)} km/h (vehicul)`, `limitată de n_max (${f(vLaNmax, 1)})`],
    ['Accelerarea 0–100 km/h', `${f(M.p2.ta, 2)} s (P2); ${f(S.B.t_100, 2)} s (MCC)`, `${at(VP, 't_0_100_s', 0, 2)} s (vehicul)`, '+ inerția rotoarelor'],
    ['Energia pe ciclul P3 complet', `${f(M.p3.Wstocata_kWh, 1)} kWh (η = ${f(CST.eta, 1)}); ${f(S.C.P3.W_stocata_sim / 3.6e6, 1)} kWh (etapa 3)`, `${sim(VA, 'energie_kWh', 1)} kWh`, 'η real la 50 km/h < 0,8'],
    ['Rezerva la final (3 motoare)', `${f(CST.rezerva * 100)} % cerut; ${f(S.C.P3.rezerva_sim * 100, 1)} % (etapa 3)`, `${sim(VA, 'rezerva_pct', 1)} %`, { text: 'sub 30 %', options: { bold: true, color: C.red } }],
    ['Rezerva la final (un motor activ)', `${f(PAL1.rezerva * 100, 1)} % (etapa 3)`, `${sim(UNM, 'rezerva_pct', 1)} %`, UNM ? okCell(UNM.rezerva_pct >= 30, 'peste 30 %', 'sub 30 %') : '—'],
  ], { x: MX, y: 1.35, w: 12.1 }, { colW: [2.75, 3.55, 3.3, 2.5], rowH: 0.37, size: 12, left: [3] });
  note(s, 'Primele rânduri vin din modelul Simscape cu PMSM, ultimele din modelul la nivel de vehicul. Fiecare rând este verificat automat în GitHub Actions; dacă o valoare iese din toleranță, rularea eșuează. Valorile din coloana „Simulare” sunt citite din simulink/rezultate/*.json la generarea prezentării. Singura diferență importantă este energia pe ciclul P3: randamentul real la 50 km/h este mai mic decât 0,8, deci rezerva scade sub 30 %.');
}
{ // Respectarea temei
  const s = slide(); title(s, 'Respectarea temei de proiectare', 'P4');
  const t100 = num(VP, 't_0_100_s', 0), vmx = num(VP, 'v_max_kmh', 0);
  const dash = { text: '—', options: { color: C.gray } };
  table(s, ['Cerință', 'Țintă', 'Obținut (calcul / simulare)', 'Respectat'], [
    ['Viteza maximă', `≥ ${f(VMAX * 3.6, 1)} km/h`, `${f(vmx, 1)} km/h (simulare vehicul)`, has(VP) ? okCell(vmx >= VMAX * 3.6) : dash],
    ['Accelerarea 0–100 km/h', `≈ ${f(M.p2.ta, 2)} s (P2, aderență)`, `${f(t100, 2)} s (simulare vehicul)`, has(VP) ? okCell(Math.abs(t100 - M.p2.ta) / M.p2.ta < 0.1) : dash],
    ['Puterea maximă', `≥ ${f(T.P_nec_max / 1000, 1)} kW`, `${T.N} × ${f(MOT.P_max_kW)} = ${f(T.N * MOT.P_max_kW)} kW (limitat la ${f(T.N * T.P_lim_motor / 1000, 1)} kW)`, okCell(T.ok_P_max)],
    ['Puterea nominală', `≥ ${f(T.P_nec_n / 1000, 1)} kW`, `${T.N} × ${f(MOT.P_n_kW)} = ${f(T.N * MOT.P_n_kW)} kW`, okCell(T.ok_P_n)],
    ['Energia bateriei', `≥ ${f(T.W_bat_nec / 3.6e6, 1)} kWh`, `${f(T.W_bat_inst / 3.6e6, 1)} kWh instalați`, okCell(T.ok_W_bat)],
    ['Curentul pe celulă', `≤ ${CEL.I_max_cont} A`, `${f(M.baterie.I_celula, 1)} A la P_max; ${has(CICLU) ? f(CICLU.Icel_range_A[1], 1) : '—'} A pe ciclul P3 (PMSM)`, okCell(T.ok_I_cel)],
    ['Autonomia (ciclul P3)', `${f(M.date.autonomie / 1000)} km`, has(VA) ? `${f(VA.distanta_km, 1)} km parcurși (simulare vehicul)` : '—', has(VA) ? okCell(VA.distanta_km >= 0.99 * M.date.autonomie / 1000) : dash],
    [`Rezerva la final, ${T.N} motoare`, `≥ ${f(CST.rezerva * 100)} %`, has(VA) ? `${f(VA.rezerva_pct, 1)} % (simulare); ${f(PAL3.rezerva * 100, 1)} % (etapa 3)` : '—', has(VA) ? okCell(VA.rezerva_pct >= 30) : dash],
    ['Rezerva la final, un motor activ', `≥ ${f(CST.rezerva * 100)} %`, UNM ? `${f(UNM.rezerva_pct, 1)} % (simulare); ${f(PAL1.rezerva * 100, 1)} % (etapa 3)` : `— (simulare); ${f(PAL1.rezerva * 100, 1)} % (etapa 3)`,
      UNM ? okCell(UNM.rezerva_pct >= 30) : { text: PAL1.rezerva >= 0.3 ? 'DA (calcul)' : 'NU', options: { bold: true, color: PAL1.rezerva >= 0.3 ? C.amberDark : C.red } }],
    ['Frânarea recuperativă', 'toată forța de frânare', `${f(T.cota_rec * 100, 1)} % din forță (P4)`, { text: 'parțial', options: { bold: true, color: C.amberDark } }],
  ], { x: MX, y: 1.35, w: 12.1 }, { colW: [2.9, 2.6, 5.15, 1.45], rowH: 0.44, size: 13 });
  s.addText(`Tema se respectă, cu o excepție: rezerva de 30 % la sfârșitul ciclului P3 se obține doar cu decuplarea motoarelor nefolosite (secțiunea 8).`,
    { x: MX, y: 6.3, w: 12.1, h: 0.5, fontFace: FONT_B, fontSize: 14, bold: true, color: C.ink, margin: 0, valign: 'top', isTextBox: true });
  note(s, 'Fiecare cerință a temei comparată cu valoarea obținută. Performanța (viteza maximă, accelerarea) vine din simularea vehiculului; puterea și energia din alegerea componentelor. Rezerva cerută de 30 % nu se obține cu toate cele trei motoare cuplate, pentru că la 50 km/h pierderile de mers în gol ale motoarelor mari domină; calculul etapei 3 arată că un singur motor activ o asigură.');
}

// ================================================================== 8. OPTIMIZĂRI ȘI CONCLUZII
section(8, 'Optimizări posibile și concluzii');
divider(8, 'Optimizări posibile și concluzii', 'Decuplarea motoarelor, aderența, raportul reductorului, limitele termice, ipotezele cursului · concluzii',
  'Optimizările rezultă direct din rezultatele simulărilor: rezerva de energie, accelerarea limitată de aderență, alegerea raportului de transmisie și ipotezele cursului.');
{ // Optimizări
  const s = slide(); title(s, 'Optimizări posibile');
  const castig3 = PAL3 && PAL1 ? (PAL3.P_bat / PAL1.P_bat - 1) * 100 : NaN;
  const castigSim = UNM && has(VA) ? (VA.consum_Wh_km / UNM.consum_Wh_km - 1) * 100 : NaN;
  const items = [
    ['Decuplarea motoarelor nefolosite', C.green, `La 50 km/h ajunge un motor (${f(M.p3.P1p / 1000, 1)} kW la roți). Cu 2 motoare decuplate (DCU, ca puntea față AMG): rezerva ${f(PAL1.rezerva * 100, 1)} % în loc de ${f(PAL3.rezerva * 100, 1)} % (etapa 3), autonomie +${f(castig3, 0)} %` + (UNM ? `; Simulink: ${f(UNM.rezerva_pct, 1)} %, +${f(castigSim, 0)} %.` : '; Simulink: —.')],
    ['Aderența anvelopelor', C.teal, `µ = ${f(CST.mu_a, 1)} limitează 0–100 km/h la ${f(M.p2.ta, 2)} s; valoarea documentată (${f(M.p2.ta_doc, 2)} s) cere µ = ${f(M.p2.mu_necesar, 2)}. Cu anvelope de performanță (µ ≈ 1,2): ≈ ${f(M.p2.Va / (1.2 * CST.g), 2)} s, cu aceleași motoare.`],
    ['Raportul reductorului', C.tealDark, `YM720 (${f(MOT.n_max_rpm)} rot/min) cere i ≈ ${f(T.k_rd, 0)}. Un motor de 16 000–20 000 rot/min cu i ≈ ${f(iNecesar(16000), 1)}–${f(iNecesar(20000), 1)} dă același cuplu la roți cu cuplu de motor de ~2 ori mai mic: motor mai mic și mai ușor.`],
    ['Limitele termice ale bateriei', C.amberDark, `${CEL.I_max_cont} A pe celulă au oprire la 80 °C; curba de 60 A din fișă se oprește la ≈ 2,15 Ah. La P_max: ${f(M.baterie.I_celula, 1)} A pe celulă → răcire directă cu ulei (ca AMG).`],
    ['Slăbirea câmpului', C.green, `Peste ≈ ${f(vBaza, 0)} km/h, i_d* < 0 permite v_max = ${at(VP, 'v_max_kmh', 0, 1)} km/h fără a depăși I_max = ${f(IMAX, 0)} A și ${f(KV, 2)}·U_dc/√3.`],
    ['Ipotezele cursului', C.red, `ρ = ${f(CST.rho, 3)} kg/m³ (0 °C) și f = ${f(CST.mu_f, 3)} sunt conservatoare: cu ρ = 1,204 (20 °C) și f = 0,010 puterea la roți la 50 km/h scade cu ${f((1 - Proti(1.204, 0.010, M.p3.V1) / Proti(CST.rho, CST.mu_f, M.p3.V1)) * 100, 0)} % (slide-ul următor).`],
  ];
  items.forEach((it, i) => {
    const x = MX + (i % 3) * 4.1, y = 1.4 + Math.floor(i / 3) * 2.75;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: 3.9, h: 2.55, fill: { color: C.light }, line: { color: C.light }, rectRadius: 0.1, objectName: 'Optimizare ' + (i + 1) });
    s.addShape(pres.shapes.OVAL, { x: x + 0.2, y: y + 0.2, w: 0.5, h: 0.5, fill: { color: it[1] }, line: { color: it[1] }, objectName: 'Numar ' + (i + 1) });
    s.addText(String(i + 1), { x: x + 0.2, y: y + 0.2, w: 0.5, h: 0.5, fontFace: FONT_H, fontSize: 16, bold: true, color: C.white, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
    s.addText(it[0], { x: x + 0.85, y: y + 0.2, w: 2.9, h: 0.5, fontFace: FONT_B, fontSize: 15, bold: true, color: C.ink, valign: 'middle', margin: 0, isTextBox: true });
    s.addText(it[2], { x: x + 0.2, y: y + 0.82, w: 3.5, h: 1.65, fontFace: FONT_B, fontSize: 15, color: C.text, valign: 'top', margin: 0, isTextBox: true });
  });
  note(s, `Șase direcții de îmbunătățire, toate cuantificate cu datele proiectului. Cea mai importantă este decuplarea motoarelor nefolosite: la viteză constantă mică un singur motor ajunge, iar celelalte două, decuplate, nu mai au pierderi de mers în gol; calculul etapei 3 dă o autonomie cu ${f(castig3, 0)} % mai mare și rezerva peste 30 %. Accelerarea este limitată de aderență, nu de motoare. Raportul reductorului rezultă din turația maximă a motorului ales. Bateria are limită termică la curenți mari. Slăbirea câmpului face accesibilă viteza maximă. Ipotezele cursului sunt conservatoare.`);
}
{ // Sensibilitatea la ipotezele cursului
  const s = slide(); title(s, 'Sensibilitatea la ipotezele cursului (ρ, f)');
  const cazuri = [['curs', CST.rho, CST.mu_f], ['ρ 1,204', 1.204, CST.mu_f], ['f 0,010', CST.rho, 0.010], ['ρ 1,204 · f 0,010', 1.204, 0.010], ['ρ 1,204 · f 0,008', 1.204, 0.008]];
  const grafic = (x, v, t, fmt) => s.addChart(pres.charts.BAR, [{ name: 'kW', labels: cazuri.map(c => c[0]), values: cazuri.map(c => Proti(c[1], c[2], v) / 1000) }], {
    ...chartBase(), x, y: 1.35, w: 5.95, h: 3.65, barDir: 'col', chartColors: [C.teal], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: fmt,
    showLegend: false, title: t, valAxisMinVal: 0, catAxisLabelFontSize: 10,
  });
  grafic(MX, VMAX, `Puterea la roți la v_max = ${f(VMAX * 3.6, 1)} km/h [kW]`, '0');
  grafic(MX + 6.15, M.p3.V1, 'Puterea la roți la 50 km/h (ciclul P3) [kW]', '0.00');
  bullets(s, [
    ['ρ:', `${f(CST.rho, 3)} kg/m³ este densitatea aerului la 0 °C; la 20 °C este 1,204 (−${f((1 - 1.204 / CST.rho) * 100, 1)} % rezistență aerodinamică).`],
    ['f:', `${f(CST.mu_f, 3)} este conservator: anvelopele moderne au 0,008–0,011 (eticheta UE: clasa E ≥ 0,0106).`],
  ], { x: MX, y: 5.2, w: 5.95, h: 1.6 }, 13);
  bullets(s, [
    ['µ:', `${f(CST.mu_a, 1)} pentru drum uscat obișnuit; 1,2–1,4 doar la lansare cu anvelope de performanță.`],
    ['Efect:', `cu ρ = 1,204 și f = 0,010 puterea la v_max scade cu ${f((1 - Proti(1.204, 0.010, VMAX) / T.P_rn) * 100, 1)} %, iar la 50 km/h cu ${f((1 - Proti(1.204, 0.010, M.p3.V1) / M.p3.P1p) * 100, 0)} %: tema are rezervă.`],
  ], { x: MX + 6.15, y: 5.2, w: 5.95, h: 1.6 }, 13);
  note(s, `Ipotezele cursului (ρ = ${f(CST.rho, 3)}, f = ${f(CST.mu_f, 3)}, µ = ${f(CST.mu_a, 1)}) sunt acoperitoare. Puterea la roți se recalculează cu aceleași relații din P2 pentru valori realiste: densitatea aerului la 20 °C și coeficienți de rulare ai anvelopelor actuale. La viteza maximă domină aerodinamica, deci contează ρ; la 50 km/h domină rularea, deci contează f. Cu ipoteze realiste puterea și energia necesare scad, așa că dimensionarea are rezervă.`);
}
{ // Concluzii
  const s = slide('TITLU');
  s.addText('Concluzii', { placeholder: 'title' });
  [[`${at(VP, 'v_max_kmh', 0, 1)} km/h`, 'viteza maximă simulată', C.teal], [`${at(VP, 't_0_100_s', 0, 2)} s`, '0–100 km/h (limita de aderență)', C.teal],
    [`${sim(VA, 'distanta_km', 0)} km`, 'ciclul P3 complet parcurs', C.amber], [UNM ? `${f(UNM.rezerva_pct, 1)} %` : '—', 'rezervă cu două motoare decuplate', C.green]]
    .forEach((c, i) => stat(s, MX + i * 3.07, 0.6, 2.88, 1.3, c[0], c[1], c[2], true));
  const r = [
    `Vehiculul mediu (${f(M.date.M)} kg) cere ${f(M.p2.P_max / 1000, 0)} kW la accelerare (limitat de aderență) și ${f(M.p2.P_nom / 1000, 0)} kW la v_max = ${f(VMAX * 3.6, 1)} km/h.`,
    `${T.N} × ${MOT.nume} cu reductor planetar 1:${f(T.k_rd, 0)}, baterie P50B ${M.baterie.Ns}s${M.baterie.Np}p (${f(M.baterie.W_real_kWh, 1)} kWh, ${f(M.baterie.Ns / 10)} module) și DC-DC SiC cu ${D.N_faze} faze la ${f(D.U_dc)} V – componente reale, cu fișe tehnice.`,
    `Simularea vehiculului: v_max ${at(VP, 'v_max_kmh', 0, 1)} km/h, 0–100 km/h în ${at(VP, 't_0_100_s', 0, 2)} s, panta maximă la pornire ${sim(VP, 'panta_maxima_pct', 1)} %, FTP75 ${sim(FTP, 'consum_Wh_km', 0)} Wh/km.`,
    'Modelul Simscape cu PMSM, FOC cu slăbire de câmp și protecție la I_max confirmă calculele, cu aceleași date, fără valori introduse de mână.',
    `Ciclul P3 complet (${sim(VA, 'distanta_km', 0)} km) se parcurge, dar rezerva finală este ${sim(VA, 'rezerva_pct', 1)} % < 30 % cu ${T.N} motoare și ${UNM ? f(UNM.rezerva_pct, 1) : '—'} % cu două decuplate.`,
  ];
  s.addText(r.map((t, i) => ({ text: t, options: { bullet: true, breakLine: i < r.length - 1 } })),
    { x: MX, y: 3.95, w: 12.1, h: 3.1, fontFace: FONT_B, fontSize: 16, color: 'DCE4EA', valign: 'top', paraSpaceAfter: 6, margin: 0, isTextBox: true });
  note(s, 'Concluziile urmează cele opt secțiuni. Toate valorile din prezentare se citesc din fișierele de rezultate ale proiectului: calculele etapelor (MATLAB/Octave, cu verificare independentă în Python), modelele Simulink construite de scripturi și rezultatele măsurate în GitHub Actions. Generatorul este prezentare/genereaza_prezentare.js.');
}

// ---------------------------------------------------------------- structura prezentării (numerele slide-urilor sunt cunoscute acum)
{
  const s = AGENDA;
  SECTIUNI.forEach((sec, i) => {
    const end = i < SECTIUNI.length - 1 ? SECTIUNI[i + 1].start - 1 : slideNo;
    const x = MX + (i < 4 ? 0 : 6.2), y = 1.4 + (i % 4) * 1.33;
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: 5.9, h: 1.15, fill: { color: C.light }, line: { color: C.light }, rectRadius: 0.1, objectName: 'Sectiune ' + sec.nr });
    s.addShape(pres.shapes.OVAL, { x: x + 0.22, y: y + 0.27, w: 0.62, h: 0.62, fill: { color: C.teal }, line: { color: C.teal }, objectName: 'Numar sectiune ' + sec.nr });
    s.addText(String(sec.nr), { x: x + 0.22, y: y + 0.27, w: 0.62, h: 0.62, fontFace: FONT_H, fontSize: 18, bold: true, color: C.white, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
    s.addText([
      { text: sec.titlu, options: { bold: true, fontSize: 16, color: C.ink, breakLine: true } },
      { text: `slide-urile ${sec.start}–${end}  ·  `, options: { fontSize: 13, color: C.gray } },
      { text: i === 0 ? 'toți studenții' : PH, options: { fontSize: 13, bold: true, color: i === 0 ? C.gray : C.amberDark } },
    ], { x: x + 1.05, y: y + 0.12, w: 4.7, h: 0.92, fontFace: FONT_B, valign: 'middle', margin: 0, isTextBox: true });
  });
  note(s, `Prezentarea urmează structura cerută în P12, în opt secțiuni, fiecare începând cu un slide de separare. Fiecare student prezintă aproximativ 5 minute: secțiunile se împart între studenți completând numele pe acest slide și pe slide-urile de separare. Total: ${slideNo} slide-uri.`);
}

const out = path.join(__dirname, 'CCA_Prezentare_Proiect.pptx');
(async () => {
  // Fără intrările de tip folder din arhivă (unele servicii cloud refuză altfel fișierul).
  const JSZip = require('jszip');
  const src = await JSZip.loadAsync(await pres.write({ outputType: 'nodebuffer' }));
  const dst = new JSZip();
  for (const [name, entry] of Object.entries(src.files)) {
    if (entry.dir) continue;
    if (/^ppt\/slides\/slide\d+\.xml$/.test(name)) {
      // pptxgenjs scrie un al doilea <a:pPr> (cu buNone) în mijlocul paragrafului pentru rulajele fără „bullet”
      // (eticheta îngroșată + text): îl eliminăm, ca paragraful să păstreze proprietățile primului rulaj.
      const xml = (await entry.async('string')).replace(/(<\/a:r>)<a:pPr\b[^>]*?(?:\/>|>[\s\S]*?<\/a:pPr>)/g, '$1');
      dst.file(name, xml, { createFolders: false });
    } else dst.file(name, await entry.async('nodebuffer'), { createFolders: false });
  }
  fs.writeFileSync(out, await dst.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  const lipsa = Object.entries(SIMF).filter(x => !x[1]).map(x => x[0]);
  if (VA && !UNM) lipsa.push('vehicul_autonomie.json → un_motor');
  console.log(`Scris: ${out} (${slideNo} slide-uri)` + (lipsa.length ? '\nLipsesc rezultatele Simulink: ' + lipsa.join(', ') + ' (se generează în GitHub Actions).' : ''));
})();
