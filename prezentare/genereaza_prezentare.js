// Generează prezentarea de susținere a proiectului CCA: prezentare/CCA_Prezentare_Proiect.pptx
//
//   cd prezentare && npm install && node genereaza_prezentare.js
//
// Toate valorile numerice se citesc din fișierele de rezultate ale etapelor (aceleași fișiere pe care le citesc
// modelele Simulink), iar rezultatele simulărilor Simulink din simulink/rezultate/ (scrise de GitHub Actions pe
// MATLAB R2023b). Dacă un rezultat Simulink lipsește, slide-ul arată „—” și spune ce trebuie rulat.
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
const CICLU = json('simulink', 'rezultate', 'pmsm_ciclu.json');              // varianta medie, ciclul P3
const PORNIRE = json('simulink', 'rezultate', 'pmsm_pornire.json');          // varianta cu comutație
const INC = json('simulink', 'rezultate', 'incarcator.json');                // încărcătorul CC-CV
for (const [n, v] of Object.entries({ E2, E3, E4, MOT, P })) {
  if (!v) throw new Error(`Lipsește fișierul de date ${n}; rulați întâi calculele etapelor (ruleaza_tot).`);
}
const M = E2.medie, G = E2.gt63, T = E3.tema, MO = E3.motor, S = E3.sim;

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
  if (x === undefined || x === null || Number.isNaN(x)) return '—';
  const s = Math.abs(x).toFixed(d).split('.');
  s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (x < 0 && /[1-9]/.test(s.join('')) ? '−' : '') + s.join(',');
}
const has = o => o !== null && o !== undefined;
const sim = (o, k, d = 1, scale = 1) => (has(o) && typeof o[k] === 'number' ? f(o[k] * scale, d) : '—');

// ---------------------------------------------------------------- aspect
const C = {
  ink: '17212B', ink2: '22303D', teal: '0E9AA7', tealDark: '0A6F78', amber: 'E89B2C', red: 'C8414F',
  green: '3E8E5E', gray: '5B6670', muted: '8A96A3', light: 'EEF3F6', line: 'D5DDE3', white: 'FFFFFF', text: '1C2630',
};
const FONT_H = 'Cambria', FONT_B = 'Calibri';
const W = 13.333, H = 7.5, MX = 0.6;

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE';
pres.author = 'Proiect CCA';
pres.title = 'Sistem de propulsie electrică cu 3 PMSM – proiect CCA';
pres.subject = 'Concepția Asistată de Calculator a Acționărilor Electrice';
pres.theme = { headFontFace: FONT_H, bodyFontFace: FONT_B };

pres.defineSlideMaster({
  title: 'TITLU', background: { color: C.ink },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: MX, y: 2.2, w: 11.5, h: 1.6, fontFace: FONT_H, fontSize: 44, bold: true, color: C.white, valign: 'bottom', align: 'left', margin: 0 }, text: '' } },
    { placeholder: { options: { name: 'body', type: 'body', x: MX, y: 4.0, w: 11.5, h: 1.6, fontFace: FONT_B, fontSize: 20, color: 'C9D3DC', valign: 'top', align: 'left', margin: 0 }, text: '' } },
  ],
});
pres.defineSlideMaster({
  title: 'SECTIUNE', background: { color: C.ink },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 3.0, y: 2.55, w: 9.6, h: 1.3, fontFace: FONT_H, fontSize: 40, bold: true, color: C.white, valign: 'bottom', align: 'left', margin: 0 }, text: '' } },
    { placeholder: { options: { name: 'body', type: 'body', x: 3.0, y: 3.95, w: 9.6, h: 1.4, fontFace: FONT_B, fontSize: 18, color: 'C9D3DC', valign: 'top', align: 'left', margin: 0 }, text: '' } },
  ],
  slideNumber: { x: 12.3, y: 6.95, w: 0.6, h: 0.3, fontFace: FONT_B, fontSize: 10, color: C.muted, align: 'right' },
});
pres.defineSlideMaster({
  title: 'CONTINUT', background: { color: C.white },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: MX, y: 0.32, w: 10.9, h: 0.85, fontFace: FONT_H, fontSize: 30, bold: true, color: C.ink, valign: 'middle', align: 'left', margin: 0 }, text: '' } },
    { text: { text: 'CCA · Sistem de propulsie electrică cu 3 PMSM', options: { x: MX, y: 6.98, w: 8, h: 0.3, fontFace: FONT_B, fontSize: 10, color: C.muted, margin: 0 } } },
  ],
  slideNumber: { x: 12.13, y: 6.95, w: 0.6, h: 0.3, fontFace: FONT_B, fontSize: 10, color: C.muted, align: 'right' },
});

// ---------------------------------------------------------------- componente
let sectionNow = '';
function section(title) { pres.addSection({ title }); sectionNow = title; }
function slide(master = 'CONTINUT') { return pres.addSlide({ masterName: master, sectionTitle: sectionNow }); }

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
// Imagine încadrată (fără deformare) în caseta dată; dacă lipsește, o casetă care spune de unde vine.
function figure(s, rel, box, caption) {
  const file = rd(...rel.split('/'));
  if (!fs.existsSync(file)) {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { ...box, fill: { color: C.light }, line: { color: C.line, dashType: 'dash' }, rectRadius: 0.08, objectName: 'Figura lipsa' });
    s.addText([{ text: 'Figura se generează în GitHub Actions (MATLAB R2023b)\n', options: { bold: true } }, { text: rel }],
      { ...box, fontFace: FONT_B, fontSize: 12, color: C.gray, align: 'center', valign: 'middle', isTextBox: true });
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
  s.addText(value, { x: x + 0.2, y: y + 0.12, w: w - 0.4, h: h * 0.52, fontFace: FONT_H, fontSize: h > 1.5 ? 34 : 26, bold: true, color, valign: 'bottom', margin: 0, isTextBox: true });
  s.addText(label, { x: x + 0.2, y: y + h * 0.58, w: w - 0.4, h: h * 0.38, fontFace: FONT_B, fontSize: 13, color: dark ? 'C9D3DC' : C.gray, valign: 'top', margin: 0, isTextBox: true });
}
// Listă cu puncte (fiecare element poate fi text sau [titlu îngroșat, rest]).
function bullets(s, items, box, size = 15) {
  const runs = [];
  items.forEach((it, i) => {
    const last = i === items.length - 1;
    if (Array.isArray(it)) {
      runs.push({ text: it[0] + ' ', options: { bold: true, bullet: true } });
      runs.push({ text: it[1], options: { breakLine: !last } });
    } else runs.push({ text: it, options: { bullet: true, breakLine: !last } });
  });
  s.addText(runs, { ...box, fontFace: FONT_B, fontSize: size, color: C.text, valign: 'top', paraSpaceAfter: 6, margin: 0.02, isTextBox: true });
}
// Tabel cu antet colorat; rows = [[...], ...]; opțional rândul `hi` evidențiat.
function table(s, header, rows, box, opt = {}) {
  const fs_ = opt.size || 12;
  const head = header.map(h => ({ text: h, options: { bold: true, color: C.white, fill: { color: opt.color || C.ink }, fontSize: fs_, valign: 'middle' } }));
  const body = rows.map((r, i) => r.map((c, j) => ({
    text: String(c),
    options: { fontSize: fs_, color: C.text, bold: opt.hi === i || (opt.boldFirst && j === 0), fill: { color: opt.hi === i ? 'DDF1F3' : (i % 2 ? 'F6F8FA' : C.white) }, align: j === 0 ? 'left' : (opt.align || 'center'), valign: 'middle' },
  })));
  s.addTable([head, ...body], { x: box.x, y: box.y, w: box.w, colW: opt.colW, rowH: opt.rowH || 0.32, fontFace: FONT_B, border: { type: 'solid', pt: 0.5, color: C.line }, margin: [0.04, 0.08, 0.04, 0.08] });
}
// Casetă de bloc pentru schemele desenate (fluxul de date, schema de comandă).
function box(s, x, y, w, h, text, color, sub, fontSize = 13) {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, fill: { color }, line: { color }, rectRadius: 0.08, objectName: 'Bloc ' + text.slice(0, 24) });
  const runs = [{ text, options: { bold: true, fontSize, color: C.white, breakLine: !!sub } }];
  if (sub) runs.push({ text: sub, options: { fontSize: fontSize - 3, color: 'E6EEF2' } });
  s.addText(runs, { x, y, w, h, fontFace: FONT_B, align: 'center', valign: 'middle', margin: 0.04, isTextBox: true });
}
function arrow(s, x1, y1, x2, y2, color = C.gray) {
  s.addShape(pres.shapes.LINE, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1) || 0.001, h: Math.abs(y2 - y1) || 0.001, flipH: x2 < x1, flipV: y2 < y1, line: { color, width: 1.5, endArrowType: 'triangle' } });
}
function note(s, t) { s.addNotes(t); }

// ================================================================== SLIDE-URI
section('Introducere');
{ // 1. Titlu
  const s = slide('TITLU');
  s.addText('Sistem de propulsie electrică cu 3 PMSM', { placeholder: 'title' });
  s.addText([
    { text: 'De la documentarea vehiculelor la modelul Simscape cu comandă vectorială', options: { breakLine: true } },
    { text: 'Proiect CCA – Concepția Asistată de Calculator a Acționărilor Electrice · UPB', options: { fontSize: 15, color: C.muted } },
  ], { placeholder: 'body' });
  s.addShape(pres.shapes.OVAL, { x: 10.9, y: 0.7, w: 1.6, h: 1.6, fill: { color: C.teal }, line: { color: C.teal }, objectName: 'Eticheta titlu' });
  s.addText('3×\nPMSM', { x: 10.9, y: 0.7, w: 1.6, h: 1.6, fontFace: FONT_H, fontSize: 22, bold: true, color: C.white, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
  note(s, 'Proiectul dimensionează și simulează sistemul de propulsie al unui automobil electric de înaltă performanță. Vehiculul de referință este Mercedes-AMG GT 63 4-Door Coupé (3 motoare cu flux axial), iar tema se calculează pentru vehiculul mediu al celor 10 vehicule de serie din documentare. Prezentarea urmează etapele proiectului și leagă fiecare calcul de blocul Simulink care îl folosește.');
}
{ // 2. Mesajul principal
  const s = slide(); title(s, 'Rezultatul pe scurt');
  stat(s, MX, 1.45, 2.9, 1.75, f(M.p2.P_max / 1000, 0) + ' kW', 'putere maximă necesară la ax (P2), limitată de aderență');
  stat(s, MX + 3.1, 1.45, 2.9, 1.75, f(M.baterie.W_real_kWh, 1) + ' kWh', `baterie Molicel P50B ${M.baterie.Ns}s${M.baterie.Np}p, ${f(M.baterie.U_min)}–${f(M.baterie.U_max)} V`, C.amber);
  stat(s, MX + 6.2, 1.45, 2.9, 1.75, '3 × YM720', `PMSM cu flux axial, ${f(MOT.P_n_kW)}/${f(MOT.P_max_kW)} kW, ${f(MOT.M_max_Nm)} N·m, reductor 1:${f(T.k_rd, 0)}`, C.tealDark);
  stat(s, MX + 9.3, 1.45, 2.85, 1.75, f(T.cota_rec * 100, 1) + ' %', 'din forța de frânare a ciclului P3 este recuperată electric', C.green);
  bullets(s, [
    ['Calcul:', `vehiculul mediu (${f(M.date.M)} kg) cere ${f(M.p2.P_max / 1000, 0)} kW la accelerare și ${f(M.p2.P_nom / 1000, 0)} kW la v_max = ${f(M.date.vmax * 3.6, 0)} km/h; energia pe ciclul P3 cu rezervă de 30 % este ${f(M.p3.Wbat_kWh, 1)} kWh.`],
    ['Alegere:', '3 motoare YASA YM720 (1 față + 2 spate), DC-DC bidirecțional cu 4 faze SiC la 800 V, încărcător CC-CV de 22 kW.'],
    ['Simulare:', 'modele Simscape Electrical din blocuri native: baterie tabelară, DC-DC, invertoare trifazate, blocul PMSM, comandă vectorială (Park, PI d/q, SVM), profil de viteză din Drive Cycle Source.'],
    ['Verificare:', 'simularea confirmă calculele: viteza urmărește ciclul P3, i_q urmărește referința de cuplu, încărcătorul ține CC și CV la valorile calculate.'],
  ], { x: MX, y: 3.5, w: 12.1, h: 3.2 }, 16);
  note(s, 'Mesajul principal: calculele P2–P6 dau o soluție coerentă (motor, baterie, convertoare), iar modelul Simscape cu PMSM și comandă vectorială, alimentat direct cu aceleași date, confirmă dimensionarea.');
}
{ // 3. Traseul proiectului
  const s = slide(); title(s, 'Traseul proiectului, etapă cu etapă');
  const steps = [
    ['1', 'Documentare', 'P1', '10 vehicule, vehiculul mediu', C.gray],
    ['2', 'Putere, energie, baterie', 'P2–P3', 'P_max, P_n, W_bat, 190s31p', C.tealDark],
    ['3', 'Tema, motorul', 'P4, C3', 'YM720, reductor, pierderi, R_s', C.teal],
    ['4', 'Convertoare', 'P5–P6', 'DC-DC, invertor, încărcător', C.amber],
    ['5', 'Simulink / Simscape', 'C3 ex. 2', 'PMSM + FOC, ciclul P3', C.green],
  ];
  const bw = 2.2, gap = 0.27, y = 1.75;
  steps.forEach((st, i) => {
    const x = MX + i * (bw + gap);
    s.addShape(pres.shapes.OVAL, { x: x + bw / 2 - 0.4, y, w: 0.8, h: 0.8, fill: { color: st[4] }, line: { color: st[4] }, objectName: 'Pas ' + st[0] });
    s.addText(st[0], { x: x + bw / 2 - 0.4, y, w: 0.8, h: 0.8, fontFace: FONT_H, fontSize: 24, bold: true, color: C.white, align: 'center', valign: 'middle', margin: 0, isTextBox: true });
    s.addText(st[1], { x, y: y + 0.95, w: bw, h: 0.6, fontFace: FONT_B, fontSize: 16, bold: true, color: C.ink, align: 'center', valign: 'top', margin: 0, isTextBox: true });
    s.addText(st[2], { x, y: y + 1.5, w: bw, h: 0.35, fontFace: FONT_B, fontSize: 12, color: st[4], bold: true, align: 'center', margin: 0, isTextBox: true });
    s.addText(st[3], { x, y: y + 1.85, w: bw, h: 0.7, fontFace: FONT_B, fontSize: 13, color: C.gray, align: 'center', valign: 'top', margin: 0, isTextBox: true });
    if (i < steps.length - 1) arrow(s, x + bw / 2 + 0.5, y + 0.4, x + bw + gap + bw / 2 - 0.5, y + 0.4, C.line);
  });
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: MX, y: 4.75, w: 12.1, h: 1.85, fill: { color: C.light }, line: { color: C.light }, rectRadius: 0.1, objectName: 'Fluxul de date' });
  s.addText([
    { text: 'Fluxul de date (fără copiere de mână)', options: { bold: true, breakLine: true } },
    { text: 'date_documentare.csv → etapa 2 → celula_aleasa.json, motoare_catalog.json → etapa 3 → motor_ales.json, ipoteze_masina.json → etapa 4 → convertoare.json → ', options: {} },
    { text: 'simulink/parametri_simulink.m → parametri_tractiune.m → model_tractiune.m', options: { bold: true, color: C.tealDark } },
    { text: '. Dacă se schimbă o dată de intrare, se schimbă și modelul Simulink.', options: {} },
  ], { x: MX + 0.25, y: 4.85, w: 11.6, h: 1.65, fontFace: FONT_B, fontSize: 14, color: C.text, valign: 'middle', margin: 0, isTextBox: true });
  note(s, 'Fiecare etapă este un folder în depozit, cu calcul în MATLAB (rulează și în Octave), o implementare Python independentă pentru verificare și figuri. Ultima etapă, Simulink, nu are numere introduse manual: citește parametrii din fișierele JSON ale etapelor anterioare.');
}

// ------------------------------------------------------------------ 1. Documentare
section('1. Documentare');
{ const s = slide('SECTIUNE'); s.addText('Documentarea vehiculelor', { placeholder: 'title' });
  s.addText('P1 · 10 automobile electrice de serie, de înaltă performanță → vehiculul mediu folosit în temă', { placeholder: 'body' });
  s.addText('1', { x: MX, y: 2.3, w: 2.0, h: 2.6, fontFace: FONT_H, fontSize: 140, bold: true, color: C.teal, margin: 0, isTextBox: true }); }
{ // 5. Vehiculele (grafic nativ) + vehiculul mediu
  const s = slide(); title(s, 'Vehiculele documentate și vehiculul mediu', 'P1');
  const sorted = [...VEH].sort((a, b) => a.P_max_kW - b.P_max_kW);
  const short = n => n.replace('Mercedes-AMG GT 63 4MATIC+ 4-Door Coupé', 'AMG GT 63').replace(' (Weissach)', '').replace('GranTurismo ', 'GT ').replace('performance', 'perf.');
  s.addChart(pres.charts.BAR, [{ name: 'P_max [kW]', labels: sorted.map(v => short(v.vehicul)), values: sorted.map(v => v.P_max_kW) }], {
    x: MX, y: 1.35, w: 7.4, h: 5.45, barDir: 'bar', chartColors: [C.teal], showValue: true, dataLabelPosition: 'outEnd', dataLabelFontSize: 10, dataLabelColor: C.gray,
    dataLabelFontFace: '+mn-lt', catAxisLabelFontFace: '+mn-lt', valAxisLabelFontFace: '+mn-lt', catAxisLabelFontSize: 11, valAxisLabelFontSize: 10,
    catAxisLabelColor: C.gray, valAxisLabelColor: C.muted, valGridLine: { color: 'E3E8EC', size: 0.5 }, catGridLine: { style: 'none' }, showLegend: false,
    showTitle: true, title: 'Puterea maximă declarată [kW]', titleFontFace: '+mn-lt', titleFontSize: 13, titleColor: C.ink,
  });
  stat(s, 8.4, 1.4, 2.0, 1.25, f(M.date.M) + ' kg', 'masă medie');
  stat(s, 10.55, 1.4, 2.15, 1.25, f(M.date.P_doc / 1000, 0) + ' kW', 'putere medie');
  stat(s, 8.4, 2.8, 2.0, 1.25, f(M.date.vmax * 3.6, 0) + ' km/h', 'v_max medie');
  stat(s, 10.55, 2.8, 2.15, 1.25, f(M.p2.a_doc, 1) + ' m/s²', `accelerație medie (0–100 în ${f(M.p2.ta_doc, 2)} s)`);
  stat(s, 8.4, 4.2, 2.0, 1.25, f(M.date.Cx, 3), 'Cx mediu');
  stat(s, 10.55, 4.2, 2.15, 1.25, f(M.date.autonomie / 1000, 0) + ' km', 'autonomie WLTP medie');
  s.addText('Sursele fiecărei valori: etapa1-documentare/CCA_Etapa1_Documentare.xlsx (foaia „Surse”).', { x: 8.4, y: 5.65, w: 4.3, h: 0.8, fontFace: FONT_B, fontSize: 11, italic: true, color: C.gray, margin: 0, isTextBox: true });
  note(s, 'Suportul P2 cere ca tema să se calculeze cu datele medii din documentare. Media se face pe cele 10 vehicule de serie (conceptul AMG GT XX nu intră). Valorile lipsă (Cx, suprafața frontală) se mediază doar pe vehiculele care le au.');
}
{ // 6. Calcul 1 – GT 63
  const s = slide(); title(s, 'Calcul 1 – dinamica vehiculului de referință (GT 63)', 'C1');
  figure(s, 'etapa-calcul-1/fig_forte_tractiune.png', { x: MX, y: 1.35, w: 7.2, h: 5.4 }, 'Forța de tracțiune disponibilă și rezistențele la înaintare – Mercedes-AMG GT 63');
  bullets(s, [
    ['Relațiile (1)–(50) din C1:', 'rezistența la rulare, aerodinamică, la pantă și la accelerare; forța la roți și puterea la motoare.'],
    ['La 300 km/h:', 'sunt necesari 2 582 N la roți și 226,5 kW la motoare – viteza maximă este limitată electronic, nu de putere.'],
    ['0–100 km/h în 2,4 s:', 'cere un coeficient de aderență µ ≈ 1,19 – accelerarea este limitată de aderență, nu de motor.'],
    ['Aceeași concluzie apare în P2', 'pentru vehiculul mediu: de aici P_max „limitat de aderență”.'],
  ], { x: 8.1, y: 1.45, w: 4.6, h: 5.2 }, 15);
  note(s, 'Calculul 1 verifică metoda pe vehiculul de referință, înainte de a o aplica vehiculului mediu. Excelul și scriptul MATLAB din etapa-calcul-1 dau aceleași valori.');
}

// ------------------------------------------------------------------ 2. P2–P3
section('2. Putere, energie, baterie');
{ const s = slide('SECTIUNE'); s.addText('Puterea mașinii, energia și bateria', { placeholder: 'title' });
  s.addText('P2 · forțele rezistente și puterea; P3 · energia pe ciclu și dimensionarea bateriei', { placeholder: 'body' });
  s.addText('2', { x: MX, y: 2.3, w: 2.0, h: 2.6, fontFace: FONT_H, fontSize: 140, bold: true, color: C.teal, margin: 0, isTextBox: true }); }
{ // 8. P2 pas cu pas
  const s = slide(); title(s, 'P2 – puterea maximă este limitată de aderență', 'P2');
  table(s, ['Pas', 'Relația', 'Rezultat'], [
    ['Accelerare documentată', 'a_doc = media v_i / t_i', f(M.p2.a_doc, 2) + ' m/s²'],
    ['Rezistența aerodinamică', 'F_ra = ½·ρ·S·C_x·V_a²', f(M.p2.Fra_Va, 1) + ' N'],
    ['Rezistența la rulare', 'F_f = µ_f·M·g', f(M.p2.Ff, 1) + ' N'],
    ['Forța cerută', 'F_t = F_ra + F_f + M·a', f(M.p2.Ft_doc, 0) + ' N'],
    ['Forța de aderență', 'F_a = µ_a·M·g (µ_a = 0,8)', f(M.p2.Fa, 0) + ' N'],
    ['F_t > F_a ⇒ F_t = F_a', 'a = F_a/M, t_a = V_a/a', f(M.p2.a, 2) + ' m/s², ' + f(M.p2.ta, 2) + ' s'],
    ['Puterea maximă la ax', 'P_max = F_a·V_a / 0,99', f(M.p2.P_max / 1000, 1) + ' kW'],
    ['Puterea nominală', 'P_n = (F_ra + F_f)·v_max / 0,99', f(M.p2.P_nom / 1000, 1) + ' kW'],
  ], { x: MX, y: 1.4, w: 7.2 }, { colW: [2.4, 2.8, 2.0], rowH: 0.42, size: 13, hi: 6 });
  s.addChart(pres.charts.BAR, [{ name: 'kW', labels: ['fără limita de aderență', 'P_max (aderență)', 'P_n (v_max)'], values: [M.p2.Pax_fara_aderenta / 1000, M.p2.P_max / 1000, M.p2.P_nom / 1000] }], {
    x: 8.1, y: 1.35, w: 4.65, h: 4.2, barDir: 'col', chartColors: [C.muted, C.teal, C.amber], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0', dataLabelFontSize: 11, dataLabelColor: C.gray,
    dataLabelFontFace: '+mn-lt', catAxisLabelFontFace: '+mn-lt', valAxisLabelFontFace: '+mn-lt', catAxisLabelFontSize: 11, valAxisLabelFontSize: 10, catAxisLabelColor: C.gray, valAxisLabelColor: C.muted,
    valGridLine: { color: 'E3E8EC', size: 0.5 }, catGridLine: { style: 'none' }, showLegend: false, showTitle: true, title: 'Puterea la ax [kW]', titleFontFace: '+mn-lt', titleFontSize: 13, titleColor: C.ink,
  });
  s.addText(`Accelerarea documentată (0–100 km/h în ${f(M.p2.ta_doc, 2)} s) ar cere µ = ${f(M.p2.mu_necesar, 2)} > 0,8: roțile ar patina. Cu aderența din curs, 0–100 km/h durează ${f(M.p2.ta, 2)} s.`, { x: 8.1, y: 5.65, w: 4.65, h: 1.1, fontFace: FONT_B, fontSize: 13, color: C.text, margin: 0, isTextBox: true });
  note(s, 'Pașii din suportul P2. Forța cerută de accelerarea declarată depășește forța de aderență, deci puterea maximă se calculează cu forța de aderență. P_n se obține la viteza maximă, unde accelerarea e zero.');
}
{ // 9. P3 energia
  const s = slide(); title(s, 'P3 – energia pe ciclul accelerare · 50 km/h · frânare', 'P3');
  figure(s, 'etapa2-calcule/figuri/p3_ciclu.png', { x: MX, y: 1.35, w: 7.1, h: 3.4 }, 'Ciclul P3 pe toată autonomia (timp în ore: rampele de 1,8 s nu se văd la această scară)');
  figure(s, 'etapa2-calcule/figuri/p3_putere_discretizare.png', { x: MX, y: 4.8, w: 7.1, h: 2.05 });
  table(s, ['Mărime', 'Valoare'], [
    ['t1 = V1/a', f(M.p3.t1, 4) + ' s'],
    ['P1 = F_t·V1', f(M.p3.P1 / 1000, 2) + ' kW'],
    ['W01, n = 100 pași', f(M.p3.disc[0].W01 / 1000, 1) + ' kJ (' + f(M.p3.disc[0].eroare_W01_pct, 2) + ' %)'],
    ['W01, n = 1000 pași', f(M.p3.disc[1].W01 / 1000, 1) + ' kJ (' + f(M.p3.disc[1].eroare_W01_pct, 2) + ' %)'],
    ['P1′ la 50 km/h constant', f(M.p3.P1p / 1000, 3) + ' kW'],
    ['W12 (palier = autonomia)', f(M.p3.W12 / 3.6e6, 2) + ' kWh'],
    ['W_stocată (η = 0,8)', f(M.p3.Wstocata_kWh, 2) + ' kWh'],
    ['W_bat (rezervă 30 %)', f(M.p3.Wbat_kWh, 2) + ' kWh'],
  ], { x: 7.95, y: 1.4, w: 4.8 }, { colW: [2.5, 2.3], rowH: 0.42, size: 13, hi: 7 });
  s.addText('Același ciclu (scurtat la 2 s de palier) este profilul de viteză din modelul Simulink.', { x: 7.95, y: 5.45, w: 4.8, h: 0.9, fontFace: FONT_B, fontSize: 13, italic: true, color: C.tealDark, margin: 0, isTextBox: true });
  note(s, 'Energia de accelerare se calculează prin discretizare (exercițiul MATLAB din P3, cu n = 100 și n = 1000 de pași); eroarea scade de 10 ori când pasul scade de 10 ori. Palierul are lungimea autonomiei medii, deci domină energia.');
}
{ // 10. Bateria
  const b = M.baterie;
  const s = slide(); title(s, 'Bateria: Molicel INR-21700-P50B în configurația 190s31p', 'P3', C.amber);
  stat(s, MX, 1.4, 2.85, 1.45, `${b.Ns} în serie`, `⌊800 V / 4,2 V⌋ → ${f(b.U_min)}–${f(b.U_max)} V (nominal ${f(b.U_nom)} V)`, C.amber);
  stat(s, MX + 3.05, 1.4, 2.85, 1.45, `${b.Np} în paralel`, `max(energie ${b.Np_energie}, curent ${b.Np_curent})`, C.amber);
  stat(s, MX + 6.1, 1.4, 2.85, 1.45, f(b.W_real_kWh, 2) + ' kWh', `${f(b.N)} celule ≥ ${f(M.p3.Wbat_kWh, 1)} kWh necesar`, C.amber);
  stat(s, MX + 9.15, 1.4, 2.95, 1.45, f(b.I_celula, 1) + ' A', 'curent pe celulă la P_max (≤ 60 A continuu)', C.amber);
  table(s, ['Celula P50B (fișa v1.1)', 'Valoare'], [
    ['Tensiune nominală / maximă / minimă', '3,6 / 4,2 / 2,5 V'], ['Capacitate', '5,0 Ah'], ['Curent continuu maxim', '60 A'],
    ['Rezistență internă (DCIR)', '12,8 mΩ'], ['Masă', '71 g'],
  ], { x: MX, y: 3.15, w: 5.8 }, { colW: [3.6, 2.2], rowH: 0.4, size: 13 });
  bullets(s, [
    ['Masă:', `celule ${f(b.m_celule, 0)} kg, pachet ≈ ${f(b.m_pachet, 0)} kg = ${f(b.procent_pachet, 1)} % din masa vehiculului (≤ 30 %).`],
    ['În Simulink:', `blocul Battery (Table-Based) primește curba OCV(SOC) măsurată a celulei, înmulțită cu ${b.Ns}, rezistența pachetului ${f(P.Rpack * 1000, 1)} mΩ și capacitatea ${f(P.Ah)} Ah.`],
    ['Aceeași curbă', 'este folosită de încărcătorul CC-CV (P5–P6) și de ciclul de tracțiune.'],
  ], { x: 6.75, y: 3.2, w: 6.0, h: 3.5 }, 15);
  note(s, 'Numărul de celule în serie vine din tensiunea circuitului intermediar; numărul în paralel este maximul dintre condiția de energie și cea de curent. Parametrii celulei sunt din fișa producătorului.');
}

// ------------------------------------------------------------------ 3. P4 + C3
section('3. Tema și motorul');
{ const s = slide('SECTIUNE'); s.addText('Tema de proiect și modelul mașinii', { placeholder: 'title' });
  s.addText('P4 · alegerea motoarelor, reductorul, confirmările · C3 · pierderi, randament, încălzire', { placeholder: 'body' });
  s.addText('3', { x: MX, y: 2.3, w: 2.0, h: 2.6, fontFace: FONT_H, fontSize: 140, bold: true, color: C.teal, margin: 0, isTextBox: true }); }
{ // 12. Tema
  const s = slide(); title(s, 'P4 – tema: 3 × YASA YM720 cu reductor 1:4', 'P4');
  table(s, ['Mărime', 'Pe motor (catalog)', 'Total', 'Necesar'], [
    ['P_n', f(MOT.P_n_kW) + ' kW', f(3 * MOT.P_n_kW) + ' kW', f(T.P_nec_n / 1000, 1) + ' kW'],
    ['P_max', f(MOT.P_max_kW) + ' kW', f(3 * MOT.P_max_kW) + ' kW', f(T.P_nec_max / 1000, 1) + ' kW'],
    ['M_n', f(MOT.M_n_Nm) + ' N·m', f(3 * MOT.M_n_Nm) + ' N·m', '–'],
    ['M_max', f(MOT.M_max_Nm) + ' N·m', f(3 * MOT.M_max_Nm) + ' N·m', `față ${f(T.M_nec_fata, 0)}, spate ${f(T.M_nec_spate, 0)} N·m/motor`],
    ['n_max', f(MOT.n_max_rpm) + ' rot/min', '–', f(T.n_m_vmax, 0) + ' rot/min la v_max'],
    ['U_n, I_n', `${f(MO.U_n)} V, ${f(MO.I_n, 1)} A`, '–', '–'],
    ['Reductor', `i_rd = ${f(T.i_rd, 2)} (1:${f(T.k_rd, 0)})`, '–', `rezervă la n_max ${f((1 - T.n_m_vmax / MOT.n_max_rpm) * 100, 1)} %`],
  ], { x: MX, y: 1.4, w: 12.1 }, { colW: [2.0, 3.6, 2.4, 4.1], rowH: 0.42, size: 13 });
  bullets(s, [
    ['Limita de putere:', `bateria și DC-DC-ul sunt dimensionate pentru P_max din P2, deci fiecare motor e limitat la ${f(T.P_lim_motor / 1000, 1)} kW și ${f(T.Mm_max_nec, 0)} N·m (limita de aderență).`],
    ['Confirmări:', 'MCC, reductor, baterie (energie, curent, putere) – toate DA.'],
  ], { x: MX, y: 4.95, w: 12.1, h: 1.8 }, 15);
  note(s, 'Motorul ales are rezervă mare de putere; în simulare nu se folosește puterea de catalog, ci limita sistemului (P_max din P2 împărțit la 3) și cuplul la limita de aderență – exact limitele din blocul „Reglare viteza si franare” al modelului Simulink.');
}
{ // Schema bloc P4
  const s = slide(); title(s, 'P4 – schema bloc a sistemului de propulsie', 'P4');
  figure(s, 'etapa3-tema-motor/figuri/p4_schema_bloc.png', { x: MX, y: 1.3, w: 12.1, h: 5.5 }, 'Baterie → DC-DC → invertoare → motoare → reductoare → roți; aceeași schemă este construită în Simscape (secțiunea 5)');
  note(s, 'Schema bloc cerută în P4, slide 4. Fiecare bloc are un calcul în etapele 2–4 și un bloc corespunzător în modelul Simscape.');
}
{ // 13. Modelul C3
  const s = slide(); title(s, 'C3 – modelul echivalent, pierderile și harta de randament', 'C3');
  table(s, ['Parametru', 'Valoare', 'Din'], [
    ['P1_n, ΣP_n', `${f(MO.P1_n / 1000, 1)} kW, ${f(MO.SP_n / 1000, 1)} kW`, 'P_n / η_n (η_n = 0,96)'],
    ['R_a (echivalent CC)', f(MO.R_a * 1000, 2) + ' mΩ', '50 % din pierderi în înfășurări'],
    ['k', f(MO.k, 4) + ' N·m/A', '(U_n − R_a·I_n)/Ω_n'],
    ['P_Fe(n_n), P_fv(n_n)', `${f(MO.P_Fe_n / 1000, 3)} kW, ${f(MO.P_fv_n / 1000, 3)} kW`, 'cotele din tema C3'],
    ['T_f0, F_v', `${f(MO.T_f0, 3)} N·m, ${f(MO.F_v * 1000, 2)}·10⁻³`, 'K_H + T_m0, K_F + F_m'],
    ['n_b', f(MO.n_b, 0) + ' rot/min', 'U_n = k·Ω_b + R_a·I_max'],
    ['L_a, J_rotor', `${f(MO.L_a * 1000, 3)} mH, ${f(MO.J_rotor, 2)} kg·m²`, 'τ_a = 8 ms'],
  ], { x: MX, y: 1.4, w: 6.7 }, { colW: [1.9, 2.3, 2.5], rowH: 0.38, size: 12 });
  figure(s, 'etapa3-tema-motor/figuri/c3_harta_randament.png', { x: 7.5, y: 1.3, w: 5.25, h: 4.1 }, 'Harta de randament a unui YM720');
  bullets(s, [
    ['η_max = 96 %', 'în jurul punctului nominal; la 50 km/h constant randamentul scade la ~70 % (3 motoare mari pentru câțiva kW).'],
    ['Legătura cu PMSM:', 'R_s al blocului PMSM se calculează din aceeași cotă de pierderi în cupru: R_s = 0,5·P_n(1/η_n − 1)/(1,5·i_q,n²).'],
  ], { x: MX, y: 5.0, w: 6.7, h: 1.85 }, 14);
  note(s, 'Cursul C3 descrie mașina comandată vectorial prin echivalentul ei de curent continuu. Aici modelul echivalent servește la pierderi, randament și încălzire; în Simulink se folosește blocul PMSM real, iar legătura este rezistența de fază calculată din aceeași cotă de pierderi.');
}
{ // 14. Pierderi + încălzire
  const I = E3.incalzire;
  const s = slide(); title(s, 'Pierderi în punctele de funcționare și încălzirea', 'C3');
  figure(s, 'etapa3-tema-motor/figuri/c3_pierderi_puncte.png', { x: MX, y: 1.35, w: 7.6, h: 3.5 }, 'Diagrama pierderilor în punctele caracteristice');
  stat(s, 8.55, 1.4, 4.2, 1.15, f(I.acc.dT, 2) + ' K', 'încălzirea la o accelerare 0–100 km/h (fără răcire)', C.red);
  stat(s, 8.55, 2.7, 4.2, 1.15, f(I.varf.dT, 1) + ' K', '30 s la cuplul maxim', C.red);
  stat(s, 8.55, 4.0, 4.2, 1.15, f(I.p3.SP, 0) + ' W/motor', 'puterea de răcire necesară la 50 km/h în regim permanent', C.red);
  bullets(s, [
    `Q = m·c·ΔT cu m·c = ${f(I.mc)} J/K; la v_max pierderile sunt ${f(I.vmax.SP / 1000, 2)} kW/motor (${f(I.vmax.dT_min, 1)} K/min fără răcire) → răcirea cu ulei a YM720 este obligatorie.`,
  ], { x: MX, y: 5.2, w: 12.1, h: 1.4 }, 15);
  note(s, 'Pierderile (cupru, fier, frecare și ventilație) dau încălzirea. Valorile arată că vârfurile scurte sunt suportabile termic, dar funcționarea continuă la viteză mare cere răcire activă.');
}
{ // 15. Frânarea recuperativă
  const s = slide(); title(s, 'Frânarea recuperativă: cât preiau motoarele', 'P4', C.green);
  stat(s, MX, 1.4, 3.8, 1.6, f(T.F_fr_nec / 1000, 2) + ' kN', `forța de frânare cerută de ciclul P3 (a = ${f(T.a_fr, 2)} m/s²)`, C.ink);
  stat(s, MX + 4.15, 1.4, 3.8, 1.6, f(T.F_rec_max / 1000, 2) + ' kN', 'forța electrică maximă (cuplul motoarelor și aderența fiecărei punți)', C.green);
  stat(s, MX + 8.3, 1.4, 3.8, 1.6, f(T.T_rec_max, 1) + ' N·m', 'cuplul de recuperare pe motor (T_rec)', C.green);
  bullets(s, [
    ['Transferul de sarcină:', `la frânare puntea față preia ${f(T.f_fata_fr * 100, 1)} % din greutate (h/L = 0,17); motorul din față este limitat de cuplul lui, cele din spate de aderența punții spate.`],
    ['Rezultat:', `mașinile preiau ${f(T.cota_rec * 100, 1)} % din forța de frânare; restul îl dă frâna mecanică.`],
    ['În Simulink:', 'blocul „Reglare viteza si franare” limitează cuplul negativ la T_rec, iar diferența până la cuplul cerut de PI-ul de viteză devine semnalul „Frana mecanica” (vizibil în scope-ul de cuplu).'],
  ], { x: MX, y: 3.35, w: 12.1, h: 3.3 }, 16);
  note(s, 'Aceeași împărțire a frânării apare și în simularea MATLAB a ansamblului (etapa 3) și în modelul Simscape.');
}
{ // 16. Simulările MCC
  const s = slide(); title(s, 'Simulările modelului echivalent (MATLAB, RK4)', 'C3');
  figure(s, 'etapa3-tema-motor/figuri/sim_C_ansamblu.png', { x: MX, y: 1.3, w: 5.4, h: 5.5 }, 'C – ansamblul pe ciclul P3 scurtat');
  table(s, ['Simulare', 'Rezultat'], [
    ['A – pornire în gol + treaptă M_n', `Ω gol ${f(S.A.W_gol, 3)} rad/s (teoretic ${f(S.A.W_gol_teoretic, 3)}), I_vârf ${f(S.A.I_varf, 1)} A`],
    ['B – accelerare cu slăbire de câmp', `0–100 km/h ${f(S.B.t_100, 2)} s (P2: ${f(M.p2.ta, 2)} s), 0–200 ${f(S.B.t_200, 2)} s`],
    ['D – rampă de tensiune', `I_vârf ${f(S.D.I_varf, 1)} A`],
    ['C – ansamblu pe ciclul P3', `eroare viteză ≤ ${f(S.C.eroare_v_max, 2)} km/h; I_bat ${f(S.C.I_bat_min, 0)} … ${f(S.C.I_bat_max, 0)} A`],
    ['C – randamente roți ↔ baterie', `accel. ${f(S.C.eta_acc, 3)}, palier ${f(S.C.eta_pal_stabil, 3)}, recuperare ${f(S.C.eta_rec, 3)}`],
  ], { x: 6.25, y: 1.4, w: 6.5 }, { colW: [2.6, 3.9], rowH: 0.55, size: 12 });
  s.addText('Aceste simulări folosesc ecuațiile MCC din C3. Pasul următor (secțiunea 5) înlocuiește echivalentul cu blocul PMSM și comanda vectorială reală, în Simscape.', { x: 6.25, y: 5.2, w: 6.5, h: 1.3, fontFace: FONT_B, fontSize: 14, italic: true, color: C.tealDark, margin: 0, isTextBox: true });
  note(s, 'Rezultatele simulărilor MATLAB sunt comparate cu valorile teoretice (pornirea în gol) și cu P2 (timpul de accelerare). Simularea C dă și randamentele reale ale lanțului, folosite la verificarea bateriei pe ciclul complet.');
}

// ------------------------------------------------------------------ 4. P5–P6
section('4. Convertoare');
{ const s = slide('SECTIUNE'); s.addText('Convertoarele și încărcarea bateriei', { placeholder: 'title' });
  s.addText('P5–P6 · DC-DC bidirecțional baterie ↔ 800 V, invertoarele, încărcătorul CC-CV', { placeholder: 'body' });
  s.addText('4', { x: MX, y: 2.3, w: 2.0, h: 2.6, fontFace: FONT_H, fontSize: 140, bold: true, color: C.teal, margin: 0, isTextBox: true }); }
{ // 18. DC-DC
  const D = E4.dcdc;
  const s = slide(); title(s, 'DC-DC bidirecțional cu 4 faze intercalate (SiC, 20 kHz)', 'P5', C.amber);
  figure(s, 'etapa4-convertoare/figuri/p5_dcdc_comutatie.png', { x: 7.9, y: 1.3, w: 4.85, h: 5.5 }, 'Simularea cu comutație (MATLAB)');
  table(s, ['Mărime', 'Relația', 'Valoare'], [
    ['Putere', 'P_max motoare / η', f(D.P_dc_max / 1000, 0) + ' kW'],
    ['Factor de umplere', 'D = 1 − U_bat/U_dc', `${f(D.D_min_regl, 2)} … ${f(D.D_max, 3)}`],
    ['Curent baterie max.', 'P/U_bat,min', f(D.I_bat_max, 0) + ' A'],
    ['Inductivitate / fază', 'L = U_bat·D/(ΔI·f_s)', f(D.L * 1e6, 1) + ' µH'],
    ['Condensator', 'C ≥ I·D/(ΔU·f_s)', f(D.C * 1e3, 2) + ' mF'],
    ['Pierderi', 'conducție + comutație', f(D.P_pierderi / 1000, 2) + ' kW (η ' + f(D.eta_calc * 100, 1) + ' %)'],
  ], { x: MX, y: 1.4, w: 7.0 }, { colW: [2.1, 2.7, 2.2], rowH: 0.42, size: 13 });
  bullets(s, [
    ['Ridicător la tracțiune, coborâtor la recuperare:', 'aceeași semipunte, deci nu e nevoie de un convertor de frânare separat.'],
    ['În Simulink:', `4 faze cu L = ${f(P.Ldc * 1e6, 1)} µH, condensatorul de ${f(P.Cdc * 1e3, 2)} mF, R_on = ${f(P.Ron * 1000, 2)} mΩ, faze defazate cu T/4; PI tensiune → PI curent pe fiecare fază.`],
  ], { x: MX, y: 4.55, w: 7.0, h: 2.2 }, 14);
  note(s, 'Dimensionarea DC-DC din P5. Intercalarea fazelor reduce ondulația curentului bateriei de câteva ori față de o singură fază. Valorile L, C, f și R_on din convertoare.json intră direct în modelul Simscape.');
}
{ // 19. Încărcătorul
  const I = E4.incarcator, IM = E4.incarcare_medie;
  const s = slide(); title(s, 'Încărcătorul CC-CV de 22 kW', 'P6', C.amber);
  figure(s, 'etapa4-convertoare/figuri/p5_incarcare_cccv.png', { x: MX, y: 1.3, w: 5.4, h: 5.5 }, 'Încărcarea completă (model mediu)');
  stat(s, 6.3, 1.4, 3.1, 1.3, f(I.I_CC, 2) + ' A', `curent constant (${f(I.C_rate, 2)}C) până la ${f(I.U_CV)} V`, C.amber);
  stat(s, 9.6, 1.4, 3.15, 1.3, f(I.I_taiere, 2) + ' A', 'curent de tăiere în zona CV', C.amber);
  stat(s, 6.3, 2.9, 3.1, 1.3, f(IM.t_total / 3600, 2) + ' h', 'încărcare 10 → 100 %', C.amber);
  stat(s, 9.6, 2.9, 3.15, 1.3, f(I.L * 1e6, 0) + ' µH', `bobina coborâtorului (histerezis ${f(I.h, 1)} A)`, C.amber);
  bullets(s, [
    ['Topologie:', `redresor PFC la ${f(I.U_dc)} V + coborâtor; PI de tensiune (CV) peste bucla de curent (CC).`],
    ['În Simulink:', 'cca_incarcator_P50B folosește același bloc Battery (Table-Based) ca tracțiunea; PWM Generator comandă comutatorul, iar o logică (OR + Unit Delay) oprește încărcarea la curentul de tăiere.'],
  ], { x: 6.3, y: 4.45, w: 6.45, h: 2.3 }, 14);
  note(s, 'Încărcătorul urmează exemplul din suportul P5–P6: curent constant, apoi tensiune constantă, apoi oprire. Timpul total se calculează cu modelul mediu al bateriei.');
}

// ------------------------------------------------------------------ 5. Simulink
section('5. Modelele Simulink');
{ const s = slide('SECTIUNE'); s.addText('Modelele Simulink / Simscape', { placeholder: 'title' });
  s.addText('PMSM + comandă vectorială, din blocuri native · aceleași date ca în calcule · rezultate măsurate în MATLAB R2023b', { placeholder: 'body' });
  s.addText('5', { x: MX, y: 2.3, w: 2.0, h: 2.6, fontFace: FONT_H, fontSize: 140, bold: true, color: C.teal, margin: 0, isTextBox: true }); }
{ // 21. De ce PMSM + FOC
  const s = slide(); title(s, 'De la mașina de curent continuu la PMSM cu FOC', 'SIM', C.green);
  const col = (x, head, color, items) => {
    s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 1.4, w: 5.9, h: 5.25, fill: { color: C.light }, line: { color: C.light }, rectRadius: 0.1, objectName: 'Coloana ' + head });
    s.addShape(pres.shapes.OVAL, { x: x + 0.3, y: 1.6, w: 0.5, h: 0.5, fill: { color }, line: { color }, objectName: 'Punct ' + head });
    s.addText(head, { x: x + 0.95, y: 1.55, w: 4.8, h: 0.6, fontFace: FONT_H, fontSize: 19, bold: true, color: C.ink, valign: 'middle', margin: 0, isTextBox: true });
    bullets(s, items, { x: x + 0.3, y: 2.35, w: 5.3, h: 4.2 }, 14);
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
    ['FOC cu i_d = 0:', 'Park, PI pe d și q cu decuplare, Inverse Park, PWM Generator (Three-phase, Two-level);'],
    ['Fără MATLAB Function:', 'toată comanda este din blocuri Simulink și din biblioteca de comandă Simscape Electrical.'],
  ]);
  note(s, 'Cerința profesorului: blocuri Simulink și Simscape în locul funcțiilor matematice generice, PMSM și comanda necesară pentru PMSM. O semipunte nu poate alimenta o mașină trifazată; de aceea fiecare motor are un invertor trifazat cu modulație vectorială.');
}
{ // 22. Arhitectura (schema desenată)
  const s = slide(); title(s, 'Schema modelului: puterea și comanda', 'SIM', C.green);
  // rândul de putere
  const yP = 1.55, hB = 0.95;
  box(s, MX, yP, 2.0, hB, 'Battery', C.amber, 'Table-Based · P50B 190s31p');
  box(s, 2.95, yP, 2.1, hB, 'DC-DC 4 faze', C.amber, `L ${f(P.Ldc * 1e6, 0)} µH · 20 kHz`);
  box(s, 5.4, yP, 1.6, hB, 'C 800 V', C.amber, f(P.Cdc * 1e3, 2) + ' mF');
  box(s, 7.35, yP, 2.1, hB, 'Converter', C.teal, '(Three-Phase) ×3 · 10 kHz');
  box(s, 9.8, yP, 1.4, hB, 'PMSM', C.teal, 'YM720 ×3');
  box(s, 11.45, yP, 1.3, hB, 'Vehicul', C.ink, 'J + sarcină');
  arrow(s, 2.6, yP + hB / 2, 2.95, yP + hB / 2); arrow(s, 5.05, yP + hB / 2, 5.4, yP + hB / 2); arrow(s, 7.0, yP + hB / 2, 7.35, yP + hB / 2);
  arrow(s, 9.45, yP + hB / 2, 9.8, yP + hB / 2); arrow(s, 11.2, yP + hB / 2, 11.45, yP + hB / 2);
  // rândul de comandă (FOC + SVM sub invertor, deci porțile urcă vertical)
  const yC = 3.85;
  box(s, MX, yC, 2.0, hB, 'Drive Cycle Source', C.green, 'profilul P3 [m/s]');
  box(s, 2.95, yC, 2.1, hB, 'PI viteză', C.green, 'limite cuplu / putere');
  box(s, 5.4, yC, 1.6, hB, 'T* → i_q*', C.green, `÷ K_t = ${f(P.Kt, 2)}`);
  box(s, 7.35, yC, 2.1, hB, 'FOC + SVM', C.tealDark, 'Park · PI d/q · Inv. Park · PWM');
  arrow(s, 2.6, yC + hB / 2, 2.95, yC + hB / 2); arrow(s, 5.05, yC + hB / 2, 5.4, yC + hB / 2); arrow(s, 7.0, yC + hB / 2, 7.35, yC + hB / 2);
  arrow(s, 8.4, yC, 8.4, yP + hB, C.tealDark);                                   // 6 porți → invertor
  s.addText('6 porți', { x: 8.5, y: 3.0, w: 1.0, h: 0.3, fontFace: FONT_B, fontSize: 11, color: C.tealDark, margin: 0, isTextBox: true });
  const seg = (x1, y1, x2, y2) => s.addShape(pres.shapes.LINE, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1) || 0.001, h: Math.abs(y2 - y1) || 0.001, line: { color: C.muted, width: 1.5 } });
  seg(10.5, yP + hB, 10.5, yC + hB / 2); arrow(s, 10.5, yC + hB / 2, 9.45, yC + hB / 2, C.muted);   // i_abc, θ → FOC
  s.addText('i_abc, θ', { x: 10.6, y: 3.0, w: 1.2, h: 0.3, fontFace: FONT_B, fontSize: 11, color: C.gray, margin: 0, isTextBox: true });
  seg(12.1, yP + hB, 12.1, 3.35); seg(12.1, 3.35, 4.0, 3.35); arrow(s, 4.0, 3.35, 4.0, yC, C.muted);  // ω → PI viteză
  s.addText('ω vehicul', { x: 4.1, y: 3.4, w: 1.4, h: 0.3, fontFace: FONT_B, fontSize: 11, color: C.gray, margin: 0, isTextBox: true });
  bullets(s, [
    ['Putere (Simscape):', 'baterie → DC-DC → circuit intermediar de 800 V → trei invertoare trifazate → trei PMSM → senzor de cuplu → inerția vehiculului și sarcina (rulare + aerodinamic, din P2).'],
    ['Comandă (Simulink):', 'profil → PI de viteză → limitarea cuplului (aderență, putere, T_rec) → i_q* → FOC → PWM. DC-DC-ul are propria buclă: PI de tensiune pe 800 V → PI de curent pe fiecare fază.'],
  ], { x: MX, y: 5.0, w: 12.1, h: 1.8 }, 14);
  note(s, 'Schema este redesenată pentru citire; imaginile exacte ale modelelor (exportate din MATLAB) sunt pe slide-urile următoare. Fiecare dintre cele trei unități (Fata, Spate stanga, Spate dreapta) are invertorul, PMSM-ul, senzorii și comanda vectorială proprie.');
}
{ // 23. Schema reală (captura)
  const s = slide(); title(s, 'Modelul real: cca_tractiune_YM720.slx', 'SIM', C.green);
  figure(s, 'simulink/rezultate/schema_tractiune.png', { x: MX, y: 1.3, w: 12.1, h: 5.5 }, 'Nivelul superior al modelului (exportat din MATLAB R2023b de GitHub Actions)');
  note(s, 'Aceasta este imaginea exactă a modelului din simulink/modele, generată automat. Se văd bateria, cele patru faze ale DC-DC-ului, condensatorul, cele trei unități de tracțiune, inerția vehiculului, blocul de reglare a vitezei, profilul de viteză și scope-urile.');
}
{ // 24. Unitatea PMSM + FOC
  const s = slide(); title(s, 'Unitatea de tracțiune și comanda vectorială', 'FOC', C.green);
  figure(s, 'simulink/rezultate/schema_unitate_pmsm.png', { x: MX, y: 1.3, w: 6.0, h: 5.5 }, 'Subsistemul „Fata”: invertor, PMSM, senzori');
  figure(s, 'simulink/rezultate/schema_foc.png', { x: 6.75, y: 1.3, w: 6.0, h: 5.5 }, '„Comanda vectoriala”: Park, PI d/q, decuplare, Inverse Park, SVM');
  note(s, 'Fiecare unitate primește i_q* și măsoară curenții de fază și unghiul rotorului. Comanda vectorială: unghiul electric = p·θ; Park transformă curenții în d/q; PI pe d (referință 0) și pe q; decuplarea adaugă −ω·L_q·i_q pe d și ω·(L_d·i_d + ψ) pe q; Inverse Park; PWM Generator (Three-phase, Two-level) cu SVM produce cele 6 porți ale invertorului.');
}
{ // 25. Comanda: regulatoarele și câștigurile
  const s = slide(); title(s, 'Regulatoarele: câștiguri calculate din parametri', 'FOC', C.green);
  const wi = P.wi, ww = P.ww, J = P.Jveh / P.N + P.Jrot;
  table(s, ['Buclă', 'Bloc', 'K_p', 'K_i', 'Regula'], [
    ['Curent i_d, i_q', 'Discrete PID (PI)', f(P.Ld * wi, 3) + ' V/A', f(P.Rs * wi, 1) + ' V/(A·s)', `K_p = L·ω_i, K_i = R_s·ω_i, ω_i = 2π·${f(wi / 2 / Math.PI, 0)} rad/s`],
    ['Viteză', 'Discrete PID (PI)', f(2 * ww * J, 1) + ' N·m·s', f(ww * ww * J, 0) + ' N·m', `K_p = 2·ω_n·J, K_i = ω_n²·J, ω_n = ${f(ww, 0)} rad/s`],
    ['Tensiune DC 800 V', 'Discrete PID (PI)', '–', '–', `banda ${f(P.wbus / 2 / Math.PI, 0)} Hz, cu derating la tensiune mică`],
    ['Curent fază DC-DC', 'Discrete PID (PI)', '–', '–', `banda ${f(P.wdc / 2 / Math.PI, 0)} Hz, D = (U_bat − u_L)/U_dc`],
  ], { x: MX, y: 1.4, w: 12.1 }, { colW: [1.9, 1.9, 1.6, 1.8, 4.9], rowH: 0.5, size: 13 });
  bullets(s, [
    ['Inerția echivalentă pe motor:', `J = J_veh/N + J_rotor = M·(r/i)²/3 + ${f(P.Jrot, 2)} = ${f(J, 2)} kg·m² (din masa vehiculului mediu și raportul 1:${f(P.gear, 0)}).`],
    ['Limitele de cuplu:', `±${f(P.Tdrive, 1)} N·m la tracțiune (aderență), ${f(P.Tregen, 1)} N·m la recuperare (T_rec), puterea ≤ ${f(P.Pdrive / 1000, 1)} kW/motor (cuplul = P/ω, cu ω ≥ 1 rad/s).`],
    ['Conversia cuplu → curent:', `i_q* = T*/K_t, K_t = 1,5·p·ψ = ${f(P.Kt, 3)} N·m/A (i_d* = 0, mașină cu poli înecați).`],
    ['Anti-windup:', 'saturația PI-urilor cu metoda clamping (integratorul se oprește la limită).'],
  ], { x: MX, y: 4.15, w: 12.1, h: 2.6 }, 14);
  note(s, 'Câștigurile curentului plasează zeroul PI-ului pe polul electric R/L (compensare pol-zero), deci bucla închisă are banda ω_i. Bucla de viteză este proiectată ca sistem de ordinul 2 cu amortizare 1 și pulsația ω_n din simularea etapei 3.');
}
{ // 26. Datele PMSM
  const V = P.verificare;
  const s = slide(); title(s, 'Parametrii PMSM: ce e calculat și ce e ipoteză verificată', 'SIM', C.green);
  table(s, ['Parametru', 'Valoare', 'Proveniență'], [
    ['R_s', f(P.Rs * 1000, 1) + ' mΩ', 'calculat din η_n și cota Cu (etapa 3)'],
    ['J_rotor', f(P.Jrot, 2) + ' kg·m²', 'ipoteză etapa 3 (ipoteze_masina.json)'],
    ['p (perechi de poli)', f(P.pp), 'ipoteză (nepublicat de YASA)'],
    ['L_d = L_q', f(P.Ld * 1e6, 0) + ' µH', 'ipoteză (flux axial, poli înecați)'],
    ['ψ magneți', f(P.psi, 3) + ' Wb', 'ipoteză'],
    ['K_t = 1,5·p·ψ', f(P.Kt, 3) + ' N·m/A', 'rezultat'],
  ], { x: MX, y: 1.4, w: 6.6 }, { colW: [1.9, 1.5, 3.2], rowH: 0.45, size: 13 });
  s.addText('Verificări automate față de catalog (în parametri_tractiune.m)', { x: 7.5, y: 1.4, w: 5.25, h: 0.45, fontFace: FONT_B, fontSize: 15, bold: true, color: C.ink, margin: 0, isTextBox: true });
  stat(s, 7.5, 1.95, 5.25, 1.4, `${f(V.U_colt_V, 1)} V ≤ ${f(V.Umax_faza_V, 0)} V`, `tensiunea de fază pentru ${f(MOT.M_max_Nm)} N·m la viteza de colț ${f(V.w_colt_rad_s, 0)} rad/s (U_dc/√3)`, C.green);
  stat(s, 7.5, 3.5, 5.25, 1.4, f(V.n_max_atins_rpm, 0) + ' rot/min', `în gol, cu slăbire de câmp maximă (i_d = −I_max) ≥ ${f(MOT.n_max_rpm)} rot/min din catalog: ipotezele sunt fezabile`, C.green);
  stat(s, 7.5, 5.05, 5.25, 1.4, f(V.Imax_A, 0) + ' A', 'curentul de vârf pentru cuplul maxim (M_max/K_t)', C.green);
  const wmax = P.bus / Math.sqrt(3) / (P.pp * P.psi);
  bullets(s, [
    'Dacă o ipoteză nu respectă catalogul, construirea modelului se oprește (assert).',
    ['Limita modelului:', `comanda folosește i_d* = 0, fără slăbire de câmp: cel mult ${f(wmax * 30 / Math.PI, 0)} rot/min în gol (≈ ${f(wmax * P.r / P.gear * 3.6, 0)} km/h). Ciclul P3 e mult sub; v_max e simulată în etapa 3.`],
  ], { x: MX, y: 4.8, w: 6.6, h: 2.0 }, 13);
  note(s, 'Producătorul publică puterea, cuplul și turația, dar nu parametrii electrici. Ipotezele sunt alese ca mașina să poată da cuplul maxim până la viteza de colț cu 800 V în circuitul intermediar și să atingă turația maximă cu slăbire de câmp.');
}
{ // 27. Corelarea calcul → bloc
  const s = slide(); title(s, 'Corelarea: fiecare calcul ajunge într-un bloc Simulink', 'SIM', C.green);
  table(s, ['Calcul (etapa)', 'Valoare', 'Bloc / parametru în model'], [
    ['Bateria 190s31p, curba P50B (P3, P5)', `${P.Ns}s${P.Np}p, ${f(P.Ah)} Ah, ${f(P.Rpack * 1000, 1)} mΩ`, 'Battery (Table-Based): OCV(SOC), R, capacitate'],
    ['DC-DC: L, C, f_s, R_on (P5)', `${f(P.Ldc * 1e6, 1)} µH, ${f(P.Cdc * 1e3, 2)} mF, ${f(P.fdc / 1000, 0)} kHz`, 'Inductor ×4, Capacitor, semipunți / Average-Value DC-DC'],
    ['Invertor: f_PWM (P5, chopper)', `${f(P.finv / 1000, 0)} kHz`, 'PWM Generator (Three-phase, Two-level), Converter (Three-Phase)'],
    ['Motorul YM720, R_s (P4, C3)', `${f(P.Trated)}/${f(P.Tpeak)} N·m, ${f(P.Rs * 1000, 1)} mΩ`, 'PMSM ×3'],
    ['Limita de aderență pe motor (P4)', f(P.Tdrive, 1) + ' N·m', 'Saturation „Limitare cuplu electric”'],
    ['Limita de putere a sistemului (P4)', f(P.Pdrive / 1000, 1) + ' kW', 'Constant „Putere maxima” → P/ω'],
    ['Cuplul de recuperare T_rec (P4)', f(P.Tregen, 1) + ' N·m', '„Cuplu maxim recuperare”, „Frana mecanica”'],
    ['Masa, r, reductorul (P2, P4)', `J_veh = ${f(P.Jveh, 2)} kg·m², 1:${f(P.gear, 0)}`, 'Inertia „Inertie vehicul”, Gain v ↔ ω'],
    ['Rezistențele la înaintare (P2)', `rulare ${f(P.roll, 1)} N·m, aer ${f(P.drag * 1e4, 2)}·10⁻⁴·ω|ω|`, '„Cuplu rezistent total” (sursă de cuplu)'],
    ['Ciclul P3: t1, V1 (P3)', `rampă ${f(P.ramp, 3)} s, 50 km/h`, 'Drive Cycle Source „Profil de viteza”'],
    ['Încărcătorul: I_CC, U_CV, I_tăiere (P6)', `${f(P.chargeCC, 2)} A, ${f(P.chargeCV)} V, ${f(P.chargeCut, 2)} A`, 'PI U/I + PWM Generator + logică de oprire'],
  ], { x: MX, y: 1.35, w: 12.1 }, { colW: [3.6, 3.4, 5.1], rowH: 0.43, size: 12 });
  note(s, 'Acesta este slide-ul-cheie al corelării: nicio valoare din model nu este introdusă de mână. parametri_tractiune.m citește rezultatele etapelor și le pune în structura p din Model Workspace; blocurile folosesc expresii ca p.Ldc, p.Rs, p.Tdrive.');
}
{ // 28. Profilul de viteză și scope-urile
  const s = slide(); title(s, 'Profilul de viteză reglabil și scope-urile', 'SIM', C.green);
  const prof = P.profil;
  s.addChart(pres.charts.LINE, [{ name: 'v [km/h]', labels: prof.map(r => f(r[0], 2)), values: prof.map(r => r[1]) }], {
    x: MX, y: 1.35, w: 6.0, h: 3.3, chartColors: [C.green], lineSize: 2, lineDataSymbol: 'circle', lineDataSymbolSize: 6,
    catAxisLabelFontFace: '+mn-lt', valAxisLabelFontFace: '+mn-lt', catAxisLabelFontSize: 10, valAxisLabelFontSize: 10, catAxisLabelColor: C.gray, valAxisLabelColor: C.muted,
    valGridLine: { color: 'E3E8EC', size: 0.5 }, catGridLine: { style: 'none' }, showLegend: false, showTitle: true, title: 'p.profil: v [km/h] în punctele t [s]', titleFontFace: '+mn-lt', titleFontSize: 13, titleColor: C.ink,
    showCatAxisTitle: true, catAxisTitle: 't [s]', catAxisTitleFontSize: 10, catAxisTitleColor: C.gray,
  });
  bullets(s, [
    ['Drive Cycle Source', '(Powertrain Blockset) citește p.profil, eșantionat uniform la 10 ms, în m/s; se poate înlocui cu orice tabel t–v, de ex. [0 0; 5 30; 15 30; 20 60; 30 60; 40 0; 42 0].'],
    ['Durata simulării', 'urmează automat ultimul moment din profil (varianta medie).'],
  ], { x: MX, y: 4.85, w: 6.0, h: 1.9 }, 13);
  table(s, ['Scope', 'Ce arată'], [
    ['Scope viteza km_h', 'referința și viteza vehiculului'], ['Scope cuplu [N*m]', 'cerut, electric limitat, măsurat (×3), frâna mecanică'],
    ['Scope tensiuni [V]', 'baterie și circuit intermediar'], ['Scope curent baterie [A]', 'descărcare (+) și recuperare (−)'],
    ['Scope SOC', 'starea de încărcare'], ['Scope curenti dq fata [A]', 'i_q*, i_q, i_d'], ['Scope curenti faza fata [A]', 'i_a, i_b, i_c'],
  ], { x: 6.9, y: 1.4, w: 5.85 }, { colW: [2.5, 3.35], rowH: 0.48, size: 12 });
  note(s, 'Profilul de viteză este reglabil din p.profil (parametri_tractiune.m) sau direct din Model Workspace. Cuplul se măsoară cu Ideal Torque Sensor între fiecare PMSM și arbore, deci în scope apare cuplul real al mașinii, nu doar referința.');
}
{ // 29. Rezultat: pornirea cu PWM
  const s = slide(); title(s, 'Rezultat 1 – pornirea cu PWM real', 'SIM', C.green);
  figure(s, 'simulink/rezultate/pmsm_pornire_pwm.png', { x: MX, y: 1.3, w: 7.4, h: 5.5 }, 'Curenții de fază, i_dq și tensiunile – motorul din față');
  stat(s, 8.3, 1.4, 4.45, 1.2, `${sim(PORNIRE, 'iq_A')} A`, `i_q măsurat (referință ${sim(PORNIRE, 'iq_ref_A')} A)`, C.green);
  stat(s, 8.3, 2.75, 4.45, 1.2, `${sim(PORNIRE, 'id_A')} A`, 'i_d (referință 0 – comandă i_d = 0)', C.green);
  stat(s, 8.3, 4.1, 4.45, 1.2, `${sim(PORNIRE, 'T_masurat_Nm')} N·m`, `cuplul măsurat de senzor (comandat ${sim(PORNIRE, 'T_electric_Nm')} N·m)`, C.green);
  s.addText(`Circuitul intermediar: ${sim(PORNIRE, 'Udc_min_V', 0)} … ${sim(PORNIRE, 'Udc_max_V', 0)} V cu DC-DC-ul în buclă închisă; pas 1 µs, PWM ${f(P.finv / 1000, 0)} kHz (invertor) și ${f(P.fdc / 1000, 0)} kHz (DC-DC).`, { x: 8.3, y: 5.45, w: 4.45, h: 1.3, fontFace: FONT_B, fontSize: 13, color: C.text, margin: 0, isTextBox: true });
  note(s, 'Primele 0,1 s cu comutație reală în toate cele trei invertoare și în cele patru faze ale DC-DC-ului. Testul automat cere: i_q la mai puțin de 10 % de referință, i_d aproape de zero, suma curenților de fază zero și cuplul măsurat la mai puțin de 15 % de cel comandat.');
}
{ // 30. Rezultat: ciclul P3
  const s = slide(); title(s, 'Rezultat 2 – ciclul P3 cu frânare recuperativă', 'SIM', C.green);
  figure(s, 'simulink/rezultate/pmsm_ciclu.png', { x: MX, y: 1.3, w: 6.2, h: 5.55 }, 'Viteza, tensiunile, curentul pe celulă, cuplul și i_dq pe ciclu');
  stat(s, 7.1, 1.4, 2.75, 1.25, `${sim(CICLU, 'vmax_kmh', 2)} km/h`, 'viteza maximă (referință 50)', C.green);
  stat(s, 10.0, 1.4, 2.75, 1.25, `${sim(CICLU, 'vfinal_kmh', 2)} km/h`, 'viteza la final (oprire)', C.green);
  const ud = has(CICLU) ? `${f(CICLU.Udc_range_V[0], 0)}…${f(CICLU.Udc_range_V[1], 0)} V` : '—';
  const ic = has(CICLU) ? `${f(CICLU.Icel_range_A[0], 1)}…${f(CICLU.Icel_range_A[1], 1)} A` : '—';
  stat(s, 7.1, 2.8, 2.75, 1.25, ud, 'circuitul intermediar (800 V ± 12 %)', C.green);
  stat(s, 10.0, 2.8, 2.75, 1.25, ic, 'curent pe celulă (≤ 60 A)', C.green);
  if (has(CICLU)) {
    s.addChart(pres.charts.BAR, [{ name: 'Wh', labels: ['descărcare', 'încărcare (recuperare)'], values: [CICLU.E_discharge_Wh, CICLU.E_charge_Wh] }], {
      x: 7.1, y: 4.2, w: 5.65, h: 2.6, barDir: 'bar', chartColors: [C.amber, C.green], showValue: true, dataLabelPosition: 'outEnd', dataLabelFormatCode: '0.0', dataLabelFontSize: 11, dataLabelColor: C.gray,
      dataLabelFontFace: '+mn-lt', catAxisLabelFontFace: '+mn-lt', valAxisLabelFontFace: '+mn-lt', catAxisLabelFontSize: 11, valAxisLabelFontSize: 10, catAxisLabelColor: C.gray, valAxisLabelColor: C.muted,
      valGridLine: { color: 'E3E8EC', size: 0.5 }, catGridLine: { style: 'none' }, showLegend: false, showTitle: true, title: 'Energia la bornele bateriei pe ciclu [Wh]', titleFontFace: '+mn-lt', titleFontSize: 12, titleColor: C.ink,
    });
  }
  note(s, 'Ciclul P3 scurtat (palier de 2 s) cu convertoarele cu valori medii. Testul automat cere: viteza maximă între 47 și 53 km/h, oprire la final, tensiunea DC în ±12 %, curentul pe celulă în limitele P50B, energie primită de baterie la frânare și bilanțul de sarcină al bateriei (SOC) corect.');
}
{ // 31. Corelarea calcul ↔ simulare
  const s = slide(); title(s, 'Calcul ↔ simulare: valorile se confirmă', 'SIM', C.green);
  table(s, ['Mărime', 'Calcul (etapa)', 'Simulare Simscape', 'Concluzie'], [
    ['Viteza de palier', '50 km/h (P3)', `${sim(CICLU, 'vmax_kmh', 2)} km/h max., final ${sim(CICLU, 'vfinal_kmh', 2)}`, 'ciclul este urmărit'],
    ['Cuplul la accelerare', `${f(T.Mm_max_nec, 1)} N·m/motor (aderență, P4)`, `limitat la ${f(P.Tdrive, 1)} N·m (scope cuplu)`, 'aceeași limită'],
    ['i_q pentru cuplul comandat', `T/K_t (K_t = ${f(P.Kt, 3)})`, `${sim(PORNIRE, 'iq_A')} A vs ${sim(PORNIRE, 'iq_ref_A')} A`, 'FOC urmărește referința'],
    ['i_d', '0 (comandă i_d = 0)', `${sim(PORNIRE, 'id_A')} A`, 'decuplare corectă'],
    ['Tensiunea circuitului intermediar', '800 V (P5)', has(CICLU) ? `${f(CICLU.Udc_range_V[0], 0)}…${f(CICLU.Udc_range_V[1], 0)} V` : '—', 'DC-DC reglează'],
    ['Curentul pe celulă', `≤ 60 A; ${f(M.baterie.I_celula, 1)} A la P_max (P3)`, has(CICLU) ? `${f(CICLU.Icel_range_A[0], 1)}…${f(CICLU.Icel_range_A[1], 1)} A` : '—', 'bateria e în limite'],
    ['Recuperarea la frânare', `${f(T.cota_rec * 100, 1)} % din forță (P4)`, `${sim(CICLU, 'charge_during_braking_Wh', 1)} Wh net în baterie`, 'energia se întoarce'],
    ['Încărcare CC', `${f(E4.incarcator.I_CC, 2)} A (P6)`, `${sim(INC, 'I_CC_A', 2)} A`, 'curent constant corect'],
    ['Încărcare CV', `${f(E4.incarcator.U_CV, 0)} V (P6)`, has(INC) && INC.CV && INC.CV.length ? `${f(INC.CV[0].U_V, 1)} V` : '—', 'tensiune limitată corect'],
  ], { x: MX, y: 1.35, w: 12.1 }, { colW: [2.7, 3.3, 3.5, 2.6], rowH: 0.5, size: 12 });
  note(s, 'Fiecare rând este verificat automat în GitHub Actions; dacă o valoare iese din toleranță, rularea eșuează. Valorile din coloana „Simulare” sunt citite din simulink/rezultate/*.json la generarea prezentării.');
}
{ // 32. Încărcătorul în Simulink
  const s = slide(); title(s, 'Rezultat 3 – încărcătorul CC-CV în Simscape', 'SIM', C.green);
  figure(s, 'simulink/rezultate/schema_incarcator.png', { x: MX, y: 1.3, w: 7.0, h: 5.5 }, 'cca_incarcator_P50B.slx');
  stat(s, 7.9, 1.4, 4.85, 1.25, `${sim(INC, 'I_CC_A', 2)} A`, `curent în CC (calculat ${f(E4.incarcator.I_CC, 2)} A)`, C.amber);
  const cv = has(INC) && INC.CV && INC.CV.length ? INC.CV : null;
  stat(s, 7.9, 2.8, 4.85, 1.25, cv ? `${f(cv[0].U_V, 1)} V` : '—', `tensiune în CV (limită ${f(E4.incarcator.U_CV)} V)`, C.amber);
  stat(s, 7.9, 4.2, 4.85, 1.25, cv && cv[1] ? (cv[1].terminat ? 'oprit' : 'activ') : '—', `la curent sub ${f(E4.incarcator.I_taiere, 2)} A încărcarea se oprește`, C.amber);
  s.addText('Trei rulări independente: pornire în CC, apoi pornire la un SOC ridicat (zona CV) și la un SOC la care curentul scade sub pragul de tăiere.', { x: 7.9, y: 5.6, w: 4.85, h: 1.2, fontFace: FONT_B, fontSize: 13, color: C.text, margin: 0, isTextBox: true });
  note(s, 'Fereastra simulată este scurtă (0,12 s) pentru că modelul păstrează capacitatea reală de 155 Ah: fazele CV și de oprire se verifică pornind direct de la SOC-ul corespunzător, calculat din curba OCV.');
}

// ------------------------------------------------------------------ Încheiere
section('Încheiere');
{ // 33. Verificare și reproducere
  const s = slide(); title(s, 'Cum se verifică și cum se reproduce', 'CI');
  table(s, ['Ce', 'Unde / cum'], [
    ['Calculele fiecărei etapei', 'etapaX/matlab/ruleaza_tot.m (MATLAB sau GNU Octave) + etapaX/python (verificare independentă, diferențe < 10⁻⁶)'],
    ['Modelele Simulink', 'simulink/model_tractiune.m le construiește; simulink/modele/*.slx sunt construite pe R2023b'],
    ['Testele automate', 'simulink/verifica_tractiune.m: construire, încărcător, pornire cu PWM, ciclul P3'],
    ['Rezultatele măsurate', 'simulink/rezultate/*.json și *.png, scrise de GitHub Actions la fiecare modificare'],
    ['Exemplele de curs (MCC, SPS)', 'simulink/exemple_curs (separate, nu sunt modelul proiectului)'],
    ['Această prezentare', 'prezentare/genereaza_prezentare.js (citește aceleași rezultate)'],
  ], { x: MX, y: 1.4, w: 12.1 }, { colW: [3.0, 9.1], rowH: 0.55, size: 13, align: 'left' });
  bullets(s, [
    ['GitHub Actions', '(.github/workflows/simscape.yml) instalează MATLAB R2023b cu Simulink, Simscape, Simscape Electrical și Powertrain Blockset, construiește modelele, rulează testele și pune modelele și rezultatele înapoi în depozit.'],
  ], { x: MX, y: 5.55, w: 12.1, h: 1.2 }, 15);
  note(s, 'Depozitul este organizat ca un traseu: README-ul principal arată ordinea etapelor; fiecare folder are propriul README cu formulele și fișierele.');
}
{ // 34. Concluzii
  const s = slide('TITLU');
  s.addText('Concluzii', { placeholder: 'title' });
  s.addText([
    { text: `Vehiculul mediu (${f(M.date.M)} kg) cere ${f(M.p2.P_max / 1000, 0)} kW la accelerare (limitat de aderență) și ${f(M.p2.P_nom / 1000, 0)} kW la v_max.`, options: { bullet: true, breakLine: true } },
    { text: `Bateria P50B ${M.baterie.Ns}s${M.baterie.Np}p (${f(M.baterie.W_real_kWh, 1)} kWh) acoperă energia P3 cu 30 % rezervă și curentul de vârf.`, options: { bullet: true, breakLine: true } },
    { text: `3 × YM720 cu reductor 1:${f(T.k_rd, 0)} confirmă tema; DC-DC-ul cu 4 faze menține 800 V la tracțiune și la recuperare.`, options: { bullet: true, breakLine: true } },
    { text: 'Modelul Simscape cu PMSM și comandă vectorială, din blocuri native și cu aceleași date, confirmă calculele.', options: { bullet: true, breakLine: true } },
    { text: 'La viteză mică randamentul lanțului scade: decuplarea motoarelor nefolosite este o cerință a temei.', options: { bullet: true } },
  ], { x: MX, y: 3.95, w: 12.1, h: 3.0, fontFace: FONT_B, fontSize: 17, color: 'DCE4EA', valign: 'top', paraSpaceAfter: 6, margin: 0, isTextBox: true });
  note(s, 'Concluziile urmează cele cinci etape. Ultimul punct vine din simularea etapei 3: cu toate cele trei motoare cuplate la 50 km/h rezerva bateriei scade sub 30 %, cu un singur motor activ rezerva se păstrează.');
}

const out = path.join(__dirname, 'CCA_Prezentare_Proiect.pptx');
(async () => {
  // Fără intrările de tip folder din arhivă (unele servicii cloud refuză altfel fișierul).
  const JSZip = require('jszip');
  const src = await JSZip.loadAsync(await pres.write({ outputType: 'nodebuffer' }));
  const dst = new JSZip();
  for (const [name, entry] of Object.entries(src.files)) {
    if (!entry.dir) dst.file(name, await entry.async('nodebuffer'), { createFolders: false });
  }
  fs.writeFileSync(out, await dst.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  const lipsa = [['pmsm_ciclu.json', CICLU], ['pmsm_pornire.json', PORNIRE], ['incarcator.json', INC]].filter(x => !x[1]).map(x => x[0]);
  console.log('Scris: ' + out + (lipsa.length ? '\nLipsesc rezultatele Simulink: ' + lipsa.join(', ') + ' (se generează în GitHub Actions).' : ''));
})();
