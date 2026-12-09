// Generează raportul tehnic al proiectului CCA: raport/CCA_Raport_Tehnic.docx
//
//   node raport/genereaza_raport.js            (din rădăcina depozitului sau din raport/)
//
// Structura urmează cerința din suportul de proiect P10–P11 (capitolele 1–8), plus cuprins, liste numerotate de
// figuri și tabele, bibliografie și numere de pagină.
//
// Toate valorile numerice se citesc din fișierele de rezultate ale etapelor și din simulink/rezultate (scrise de
// GitHub Actions pe MATLAB R2023b). Dacă un fișier lipsește, valorile lui apar ca „—” și fișierul este menționat în
// raport (secțiunea 7.6) și în consola generatorului. Calculul de dinamică C1 (etapa-calcul-1) nu are fișier JSON:
// valorile lui se citesc din registrul Excel (valorile calculate memorate de Excel/LibreOffice) prin python3 + openpyxl.
//
// Cuprinsul este un câmp TOC Word real (se poate actualiza în Word cu F9). Numerele de pagină memorate în câmp se
// calculează la generare cu LibreOffice (UNO, python3); fără LibreOffice, Word cere actualizarea câmpurilor la
// deschidere.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const docx = require('docx');
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType,
  AlignmentType, HeadingLevel, PageNumber, Header, Footer, Tab, TabStopType, InternalHyperlink,
  ExternalHyperlink, LevelFormat, BookmarkStart, BookmarkEnd, VerticalAlign, PageBreak, XmlComponent, XmlAttributeComponent, TableLayoutType,
} = docx;

const ROOT = path.join(__dirname, '..');
const OUT = path.join(__dirname, 'CCA_Raport_Tehnic.docx');
const rd = (...p) => path.join(ROOT, ...p);

// ------------------------------------------------------------------------------------------------ date
const LIPSA = [];                                   // fișiere de date / figuri lipsă (raportate în 7.6 și în consolă)
function json(...p) {
  try { return JSON.parse(fs.readFileSync(rd(...p), 'utf8')); } catch (e) { LIPSA.push(p.join('/')); return null; }
}
const E2 = json('etapa2-calcule', 'rezultate', 'rezultate_python.json');
const E3 = json('etapa3-tema-motor', 'rezultate', 'rezultate_python.json');
const E4 = json('etapa4-convertoare', 'rezultate', 'rezultate_python.json');
const MOT = json('etapa3-tema-motor', 'date', 'motor_ales.json');
const IPM = json('etapa3-tema-motor', 'date', 'ipoteze_masina.json');
const CONV = json('etapa4-convertoare', 'date', 'convertoare.json');
const P = json('simulink', 'rezultate', 'parametri_tractiune.json');
const CICLU = json('simulink', 'rezultate', 'pmsm_ciclu.json');
const PORN = json('simulink', 'rezultate', 'pmsm_pornire.json');
const SLAB = json('simulink', 'rezultate', 'pmsm_slabire_camp.json');
const INC = json('simulink', 'rezultate', 'incarcator.json');
const VC = json('simulink', 'rezultate', 'vehicul_cicluri.json');
const VP = json('simulink', 'rezultate', 'vehicul_performanta.json');
const VA = json('simulink', 'rezultate', 'vehicul_autonomie.json');
const STARE = json('simulink', 'rezultate', 'stare_ci.json');
// Starea fluxurilor CI pentru commitul curent, energia rămasă în baterie pe ciclul P3 și parametrii modelului cu PMSM
// care diferă de calculele actuale: aceleași reguli ca tabelele din simulink/README.md (simulink/stare_ci.py).
let SCI = null;
try {
  SCI = JSON.parse(require('child_process').execFileSync('python3', [rd('simulink', 'stare_ci.py'), 'stare'], { encoding: 'utf8' }));
} catch (e) { LIPSA.push('python3 simulink/stare_ci.py stare'); }

// Acces sigur: get(o, 'a.b.0.c') → valoare sau undefined
const get = (o, p) => String(p).split('.').reduce((a, k) => (a === null || a === undefined ? undefined : a[k]), o);
const isNum = x => typeof x === 'number' && Number.isFinite(x);

// Format românesc: virgulă zecimală, spațiu nedespărțibil la mii, minus tipografic.
function f(x, d = 0) {
  if (!isNum(x)) return '—';
  const s = Math.abs(x).toFixed(d).split('.');
  s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (x < 0 && /[1-9]/.test(s.join('')) ? '−' : '') + s.join(',');
}
// Notație științifică cu exponent (marcaj ^{…} pentru superscript): 3,816·10^{8}
function fe(x, d = 3) {
  if (!isNum(x)) return '—';
  if (x === 0) return '0';
  const e = Math.floor(Math.log10(Math.abs(x)));
  return `${f(x / 10 ** e, d)}·10^{${e < 0 ? '−' : ''}${Math.abs(e)}}`;
}
// v(o, 'cale', zecimale, factor) → text formatat sau „—”
const v = (o, p, d = 1, k = 1) => { const x = get(o, p); return isNum(x) ? f(x * k, d) : '—'; };
const n = (o, p) => { const x = get(o, p); return isNum(x) ? x : NaN; };
const da = b => (b === true ? 'DA' : b === false ? 'NU' : '—');
const pct = (o, p, d = 1) => v(o, p, d, 100);

// Date de documentare (CSV)
function csv(rel) {
  try {
    const lines = fs.readFileSync(rd(rel), 'utf8').trim().split(/\r?\n/);
    const head = lines[0].split(',');
    return lines.slice(1).map(l => {
      const c = l.split(','); const o = {};
      head.forEach((h, i) => { o[h] = c[i] === '' || c[i] === undefined ? null : (isNaN(+c[i]) ? c[i] : +c[i]); });
      return o;
    });
  } catch (e) { LIPSA.push(rel); return []; }
}
const VEH = csv('etapa2-calcule/date/date_documentare.csv');

// Parametrii modelului la nivel de vehicul (simulink/parametri_vehicul.m nu are echivalent JSON): se citesc din .m
function paramM(rel) {
  const o = {};
  try {
    const t = fs.readFileSync(rd(rel), 'utf8');
    for (const m of t.matchAll(/pv\.(\w+)\s*=\s*(-?[\d.]+(?:e-?\d+)?)\s*;/g)) o[m[1]] = +m[2];
  } catch (e) { LIPSA.push(rel); }
  return o;
}
const PV = paramM('simulink/parametri_vehicul.m');
// pv.eta_inv nu este un literal în .m: se citește din același fișier ca în parametri_vehicul.m (convertoare.json)
if (!isNum(PV.eta_inv)) PV.eta_inv = n(CONV, 'dcdc.eta_invertor');

// Calculul C1 (etapa-calcul-1): valorile memorate în registrul Excel, citite cu openpyxl
function citesteC1() {
  const rel = 'etapa-calcul-1/CCA_Calcul1_Dinamica_GT63.xlsx';
  const py = `
import json, sys, openpyxl
wb = openpyxl.load_workbook(sys.argv[1], data_only=True)
out = {'intrare': {}, 'regimuri': [], 'indicatori': []}
for r in wb['Date de intrare'].iter_rows(values_only=True):
    if r and r[0] and len(r) > 2 and isinstance(r[2], (int, float)):
        out['intrare'][str(r[0])] = r[2]
sec = None
for r in wb['Rezultate'].iter_rows(values_only=True):
    a = str(r[0]) if r and r[0] is not None else ''
    if a.startswith('2. Regimuri'): sec = 'reg'; continue
    if a.startswith('3. Indicatori'): sec = 'ind'; continue
    if a.startswith('4. Concluzii'): sec = None; continue
    if sec == 'reg' and a[:1] == 'S' and len(a) <= 4: out['regimuri'].append(list(r[:14]))
    if sec == 'ind' and a and a != 'Indicator' and isinstance(r[3], (int, float)):
        out['indicatori'].append([a, r[3], r[4], r[5]])
print(json.dumps(out))
`;
  try {
    const s = cp.execFileSync('python3', ['-c', py, rd(rel)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return JSON.parse(s);
  } catch (e) { LIPSA.push(rel + ' (necesită python3 + openpyxl)'); return null; }
}
const C1 = citesteC1();
const C1i = k => (C1 && isNum(C1.intrare[k]) ? C1.intrare[k] : NaN);

// ------------------------------------------------------------------------------------------------ mărimi derivate
const D = E2 && E2.medie ? E2.medie : null;                     // vehiculul mediu (tema)
const G = E2 && E2.gt63 ? E2.gt63 : null;                       // vehiculul de referință
const CST = E2 ? E2.constante : null;
const CEL = E2 ? E2.celula : null;
const T = E3 ? E3.tema : null, S3 = E3 ? E3.sim : null;
const MO = E3 ? E3.calibrare : null;                           // catalogul YM720 și calibrarea pierderilor
const PM = E3 ? E3.pmsm : null, HP = E3 ? E3.harta : null, CAR = E3 ? E3.caracteristici : null;   // modelul PMSM d-q
const PCT = (E3 && E3.puncte) || [], PAL = (E3 && E3.palier) || [];
const DC = E4 ? E4.dcdc : null, INV = E4 ? E4.invertor : null, CHG = E4 ? E4.incarcator : null;
const INVC = E4 ? E4.invertor_comutatie : null;
const IDIM = INV && Array.isArray(INV.nume) ? Math.max(0, INV.nume.findIndex(x => /^dimensionare/.test(x))) : 0;
const FTP = VC ? VC.FTP75 : null;
const UNM = VA ? VA.un_motor : null;
const GT = VEH.find(x => /GT 63/.test(x.vehicul)) || null;
const IMAX = isNum(get(P, 'Imax')) ? P.Imax : n(P, 'verificare.Imax_A');
// Starea unui test Simulink: pasul din GitHub Actions (stare_ci.json) și commitul rulării. Rezultatele unui test
// care nu a trecut nu se prezintă ca rezultate.
function stareTest(flux, pas) {
  const sec = get(STARE, flux) || {};
  const r = get(sec, `pasi.${pas}`);
  const sha = sec.commit ? String(sec.commit).slice(0, 7) : '—';
  const ver = r && get(SCI, `${flux}.actual`) !== true ? ', în verificare la commitul curent' : '';
  return { ok: r === 'success', text: (r === 'success' ? `trecut în GitHub Actions (commitul ${sha})` : r ? `**${r}** în GitHub Actions (commitul ${sha})` : 'nerulat în GitHub Actions') + ver };
}
// Energia rămasă în baterie la sfârșitul ciclului P3 complet [%] (cerința P3 de 30 % este o rezervă de energie);
// SOC-ul rămas (rezerva_pct) nu se compară cu ea.
const REZ3 = get(SCI, 'rezerve_autonomie.3.1'), REZ1 = get(SCI, 'rezerve_autonomie.1.1');
// Parametrii modelului cu PMSM din ultima rulare CI care diferă de calculul actual al etapelor 3–4.
const PDIF = get(SCI, 'parametri_diferiti') || [];
const shaSim = get(STARE, 'simscape.commit') ? String(STARE.simscape.commit).slice(0, 7) : '—';
const notaParametri = PDIF.length ? `Parametrii din acest tabel sunt cei ai ultimei rulări CI (${shaSim}). ${PDIF.map(x => x.nume.replace(/^p\./, '')).join(', ')} diferă cu până la ${f(Math.max(...PDIF.map(x => Math.abs(x.rulare / x.actual - 1) * 100)), 2)} % de calculul actual al etapei 4, deci rezultatele Simulink sunt în verificare până la rularea următoare.` : '';
const verificareSim = (get(SCI, 'simscape.actual') === false || get(SCI, 'vehicul.actual') === false)
  ? ' După ultima rulare s-au schimbat fișiere citite de modele (etapele 3–4), deci rezultatele de mai jos sunt **în verificare** la commitul curent: sunt ale rulării anterioare și se refac la rularea următoare.' : '';
const FW = stareTest('simscape', 'slabire');
const vLaNmax = n(MOT, 'n_max_rpm') * Math.PI / 30 * n(P, 'r') / n(P, 'gear') * 3.6;      // v la n_max [km/h]
const Rp = n(DC, 'R_bat');
// I_bat la P_max (puterea la bornele bateriei) cu OCV = U_nom: P = (U_nom − R·I)·I
const IbatNom = (n(DC, 'U_bat_nom') - Math.sqrt(n(DC, 'U_bat_nom') ** 2 - 4 * Rp * n(DC, 'P_bat_max'))) / (2 * Rp);
const Va = n(CST, 'Va_kmh') / 3.6, V1 = n(CST, 'V1_kmh') / 3.6;

// Sensibilitatea (P2, P3) la ipotezele cursului: aceleași relații ca în etapa 2, cu integrala exactă pe accelerare
function sensibilitate(rho, mu_f, mu_a) {
  const d = D && D.date; if (!d || !CST) return null;
  const g = CST.g, M = d.M, S = d.S, Cx = d.Cx, pp = CST.pp;
  const Fra = vv => 0.5 * rho * S * Cx * vv * vv, Ff = mu_f * M * g, Fa = mu_a * M * g;
  let Ft = Fra(Va) + Ff + M * d.a_doc, a = d.a_doc;
  if (Ft > Fa) { Ft = Fa; a = (Fa - Fra(Va) - Ff) / M; }
  const Pmax = Ft * Va / (1 - pp), Pn = (Fra(d.vmax) + Ff) * d.vmax / (1 - pp);
  let a3 = d.a_doc; if (Fra(V1) + Ff + M * a3 > Fa) a3 = (Fa - Fra(V1) - Ff) / M;
  const t1 = V1 / a3, k = 0.5 * rho * S * Cx;
  const W01 = k * a3 ** 3 * t1 ** 4 / 4 + (Ff + M * a3) * a3 * t1 * t1 / 2;
  const d2 = d.autonomie - V1 * t1, W12 = (Fra(V1) + Ff) * d2, eta = CST.eta;
  const Wst = W01 / eta + W12 / eta - eta * W01, Wbat = Wst / (1 - CST.rezerva);
  return { a, ta: Va / a, Pmax, Pn, Wbat: Wbat / 3.6e6 };
}

// ------------------------------------------------------------------------------------------------ bibliografie
const BIB = [
  ['C1', 'L. Popescu, „Noțiuni generale de dinamica vehiculului”, suport de curs CCA – C1, Universitatea Națională de Știință și Tehnologie POLITEHNICA București, 2026.'],
  ['C3', 'Suport de curs CCA – C3, „Mașina de curent continuu: ecuații, diagrama de puteri, pierderi, încălzire” (exercițiile 1 și 2), UNSTPB, 2026.'],
  ['C4', 'Suport de curs CCA – C4, „Simularea acționării electrice a vehiculului în Simulink” (Drive Cycle Source, Datasheet Battery, regulatorul de viteză), UNSTPB, 2026.'],
  ['C2', 'Suport de curs CCA – C2, UNSTPB, 2026.'],
  ['P1', 'Suport de proiect CCA – P1, „Documentarea: vehicule electrice de la minimum 7 producători”, UNSTPB, 2026.'],
  ['P2', 'Suport de proiect CCA – P2 (07.10.2026), „Prelucrarea datelor din documentare; puterea mașinii electrice”, UNSTPB.'],
  ['P3', 'Suport de proiect CCA – P3 (14.10.2026), „Necesarul de energie electrică; calculul bateriei”, UNSTPB.'],
  ['P4', 'Suport de proiect CCA – P4, „Tema de proiect; schema bloc a sistemului de propulsie”, UNSTPB, 2026.'],
  ['P5', 'Suport de proiect CCA – P5–P6 (21.10.2026), „Convertoare DC-DC; încărcarea bateriei”, UNSTPB.'],
  ['P7', 'Suporturi de proiect CCA – P7–P9 (modelarea și simularea în MATLAB/Simulink), UNSTPB, 2026.'],
  ['P10', 'Suport de proiect CCA – P10–P11, „Structura raportului tehnic”, UNSTPB, 2026.'],
  ['P12', 'Suport de proiect CCA – P12, „Structura prezentării de susținere”, UNSTPB, 2026.'],
  ['mbz', 'Mercedes-Benz Media, „The new Mercedes-AMG GT 4-Door Coupé: Revolutionary performance. Maximum intensity.”, 20.05.2026.', 'https://media.mercedes-benz.com/en/article/c8b7109f-2287-4070-b776-9204da1513ef'],
  ['mbzax', 'Mercedes-Benz Media, articol despre motorul cu flux axial AMG.EA, 2026.', 'https://media.mercedes-benz.com/en/article/bebac2af-acdc-465a-9538-adb0bf3d8ccf'],
  ['yasa', 'YASA Ltd., „YASA Series Motors: YM360 / YM720” (pagina de produs; P, M, n, masă, dimensiuni, răcire).', 'https://yasa.com/yasa-series-motors/'],
  ['emrax', 'EMRAX d.o.o., EMRAX 348 – fișă tehnică v1.5/v1.7 (p = 10, L_{d}, L_{q}, R_{s}, J – comparație pentru ipotezele PMSM).', 'https://emrax.com/e-motors/emrax-348/'],
  ['molicel', 'Molicel, „Product Data Sheet of INR-21700-P50B (80122)”, versiunea 1.1.', (CEL && CEL.sursa) || 'https://www.molicel.com/inr-21700-p50b/'],
  ['cab760', 'Wolfspeed, CAB760M12HM3 – 1200 V, 760 A SiC Half-Bridge Module, Data Sheet Rev. 5 (09.2025).', 'https://assets.wolfspeed.com/uploads/2024/01/Wolfspeed_CAB760M12HM3_data_sheet.pdf'],
  ['fs01', 'Infineon, FS01MR12A8MA2B – HybridPACK Drive G2, 1200 V / 500 A CoolSiC B6, Data Sheet Rev. 1.00 (2024).', 'https://www.infineon.com/part/FS01MR12A8MA2B'],
  ['tdk', 'TDK Electronics, Film Capacitors – MKP DC Link B32774…B32778 (1100 V), fișă tehnică 2026.', 'https://www.tdk-electronics.tdk.com/inf/20/20/ds/MKP_B32774XYZ_778XYZ.pdf'],
  ['vishay', 'Vishay, MKP1848H DC-Link Automotive Grade, Rev. 20-Feb-2023.', 'https://www.vishay.com/docs/26078/mkp1848hdcl.pdf'],
  ['slva372', 'Texas Instruments, SLVA372D – Basic Calculation of a Boost Converter\'s Power Stage.', 'https://www.ti.com/lit/an/slva372d/slva372d.pdf'],
  ['crd60', 'Wolfspeed, CRD-60DD12N – 60 kW interleaved SiC boost reference design.', 'https://www.wolfspeed.com/crd-60dd12n/'],
  ['crd22a', 'Wolfspeed, CRD-22AD12N – 22 kW bidirectional three-phase AFE (PFC) reference design.', 'https://www.wolfspeed.com/products/power/reference-designs/crd-22ad12n/'],
  ['crd22d', 'Wolfspeed, CRD-22DD12N – 22 kW bidirectional CLLC DC/DC reference design.', 'https://www.wolfspeed.com/products/power/reference-designs/crd-22dd12n/'],
  ['refu', 'REFU Drive, On-Board Charger OBC 22K (800 V), fișă tehnică V11, 2023.', 'https://www.refu-drive.com/en/products/charging-technology/on-board-charger-obc-22k.html'],
  ['brusa', 'BRUSA HyPower, BDC668 (DC-DC bidirecțional 800 V) și BSC6 (convertor auxiliar HV → 12 V), fișe tehnice.', 'https://www.brusahypower.com/portfolio/bdc668/'],
  ['hella', 'Forvia HELLA, HV DC/DC Converter 800 V → 12 V (340–850 V), broșură tehnică.', 'https://www.hella.com/resources-soe/assets/documents/2414-kurz-info-hochvolt-dc-dc-converter-forvia-hella-en.pdf'],
  ['bq79616', 'Texas Instruments, BQ79616-Q1 – 16S Automotive Battery Monitor, Balancer and Integrated Hardware Protector, SLUSE81F.', 'https://www.ti.com/lit/ds/symlink/bq79616-q1.pdf'],
  ['pss5', 'Autoliv, Pyro Safety Switch PSS-5 1000V 2500J, Tech Sheet Rev. 08 (01/2026).', 'https://www.autoliv.com/sites/autoliv/files/2026-02/PSS-5_Tech_Sheet_2026.pdf'],
  ['mersen', 'Mersen, EVpack-fuse MEV100, 1000 VDC, 8–600 A, fișă tehnică.', 'https://mersen.com/en/products/evpack-fuse-mev100a-1000-vdc-max-l-r-less-or-equal-1ms-8-600a-round-body-fuse/mev100a100'],
  ['hx460', 'Sensata Gigavac, HX460 – contactor 1000 A / 1500 VDC, Rev. A.', 'https://res.cloudinary.com/fastron-electronics/image/upload/v1565943033/Gigavac/Datasheets/hx460.pdf'],
  ['evc500', 'TE Connectivity, EVC 500 – contactor auto de înaltă tensiune, Rev. 0519.', 'https://www.te.com/en/products/relays-and-contactors/contactors/automotive-contactors/amp-high-voltage-contactors-evc-500-500l.html'],
  ['sdaa145', 'Texas Instruments, SDAA145 – DC-Link Capacitor Pre-Charge Designs in Automotive Systems.', 'https://www.ti.com/lit/pdf/sdaa145'],
  ['ivts', 'Isabellenhütte, IVT-S – senzor de curent și tensiune pentru baterii, ediția 02/2026.', 'https://www.isabellenhuette.com/hubfs/Files/Data-sheets/IVT-S.pdf'],
  ['hah3', 'LEM, HAH3DR – senzor de curent trifazat pentru invertoare de tracțiune 800 V.', 'https://www.lem.com/en/hah3'],
  ['gate', 'Infineon 1EDI3035AS și Texas Instruments UCC5880-Q1 – drivere de poartă izolate pentru SiC.', 'https://www.infineon.com/part/1EDI3035AS'],
  ['iso6469', 'ISO 6469-3:2021, Electrically propelled road vehicles – Safety specifications – Part 3: Electrical safety (clasele de tensiune A/B).', 'https://cdn.standards.iteh.ai/samples/81746/b711cfe011e041019cc893b9e92ace4c/ISO-6469-3-2021.pdf'],
  ['reiter', 'Reiter et al., „PWM Dead Times in Automotive Traction Inverters”, IET Power Electronics, 2026 (f_{PWM} tipică 10 kHz).', get(CONV, 'invertor.sursa_f_pwm') ? String(get(CONV, 'invertor.sursa_f_pwm')).replace(/^.*?(https?:\/\/\S+).*$/, '$1') : null],
  ['koloch', 'Koloch et al., raportul masă celule / masă pachet pentru pachete NMC, World Electric Vehicle Journal 16:484, 2025.'],
  ['loss', 'Mahmoudi et al., IEEE Transactions on Industry Applications, 2017; Hong et al., Energies, 2024 – repartiția pierderilor în mașinile cu magneți permanenți (cupru / fier / mecanice).'],
  ['inl', 'Idaho National Laboratory, „Electric vehicle auxiliary systems” – consumul auxiliar măsurat (310–640 W).', 'https://avt.inl.gov/sites/default/files/pdf/fsev/auxiliary.pdf'],
  ['lucid', 'Lucid Motors, Lucid Air Sapphire – Technical Specifications 2024 (reductor 7:1 / 6,8:1).', 'https://lucidmotors.com/media/document/lucid-air-sapphire-technical-specs-2024.pdf'],
  ['tesla', 'Tesla, Model S Owner\'s Manual – Specifications (raport 7,56:1).', 'https://www.tesla.com/ownersmanual/models/en_us/GUID-E414862C-CFA1-4A0B-9548-BE21C32CAA58.html'],
  ['porsche', 'Porsche Newsroom, „Taycan components” (reductor față 8,05:1, spate 2 trepte).', 'https://newsroom.porsche.com/christophorus/en/2019/392/taycan-components.html'],
  ['eu740', 'Regulamentul (UE) 2020/740 privind etichetarea anvelopelor (coeficientul de rezistență la rulare, clasele A–E).', 'https://www.legislation.gov.uk/eur/2020/740/annexes'],
  ['mw', 'The MathWorks, MATLAB R2023b, Simulink, Simscape Electrical, Powertrain Blockset – documentația blocurilor PMSM, Battery (Table-Based), Datasheet Battery, Drive Cycle Source.', 'https://www.mathworks.com/help/sps/ref/pmsm.html'],
  ['repo', 'Depozitul proiectului (calcule MATLAB/Python, modele Simulink, rezultate GitHub Actions): README.md, docs/VERIFICARE_COMPLETA.md, research_notes/Componente reale și fișe tehnice.'],
];
const BIBNR = Object.fromEntries(BIB.map((b, i) => [b[0], i + 1]));
const cite = (...k) => '[' + k.map(x => BIBNR[x]).filter(Boolean).join(', ') + ']';

// ------------------------------------------------------------------------------------------------ aspect
const PAGE_W = 11906, PAGE_H = 16838, MARG = 1418;           // A4, margini 2,5 cm
const TEXT_W = PAGE_W - 2 * MARG;                              // 9 070 DXA = 16 cm
const FONT = 'Calibri';
const COL = { accent: '1F4E79', head: 'DCE6F0', grid: 'A6B3C2', muted: '595959', light: 'F2F5F9' };
const STUDENT = '[Nume Prenume]', GRUPA = '[Grupa]', FACULTATE = '[Facultatea]', COORD = '[Titlu didactic Nume Prenume]';
const UNIV = 'Universitatea Națională de Știință și Tehnologie POLITEHNICA București';

// Marcaj inline: **bold**, _{indice}, ^{exponent}
function runs(str, base = {}) {
  const out = []; let bold = !!base.bold, buf = '', i = 0;
  const push = (text, extra = {}) => { if (text) out.push(new TextRun({ ...base, bold, ...extra, text })); };
  str = String(str);
  while (i < str.length) {
    if (str.startsWith('**', i)) { push(buf); buf = ''; bold = !bold; i += 2; continue; }
    if ((str[i] === '_' || str[i] === '^') && str[i + 1] === '{') {
      let depth = 1, j = i + 2;
      while (j < str.length && depth) { if (str[j] === '{') depth++; else if (str[j] === '}') depth--; j++; }
      push(buf); buf = '';
      push(str.slice(i + 2, j - 1), str[i] === '_' ? { subScript: true } : { superScript: true });
      i = j; continue;
    }
    buf += str[i]; i++;
  }
  push(buf);
  return out;
}

const body = [];               // conținutul secțiunii principale
const HEADINGS = [];           // {nivel, text, id} pentru cuprins
let capitol = 0, nrFig = 0, nrTab = 0, nrEq = 0;
const FIGURI = [], TABELE = [];

function P_(text, o = {}) {
  return new Paragraph({
    alignment: o.align || AlignmentType.JUSTIFIED, spacing: { after: o.after !== undefined ? o.after : 120, before: o.before || 0, line: 276 },
    indent: o.indent, keepNext: o.keepNext, keepLines: o.keepLines,
    children: runs(text, { size: o.size, italics: o.italics, color: o.color, bold: o.bold }),
  });
}
const p = (text, o) => body.push(P_(text, o));
function heading(level, text) {
  const id = `_Toc_cca_${HEADINGS.length + 1}`;
  HEADINGS.push({ level, text, id });
  body.push(new Paragraph({
    heading: level === 1 ? HeadingLevel.HEADING_1 : level === 2 ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3,
    pageBreakBefore: level === 1,
    children: [new BookmarkStart(id, HEADINGS.length), new TextRun(text), new BookmarkEnd(HEADINGS.length)],
  }));
}
const h1 = t => { capitol++; nrFig = 0; nrTab = 0; nrEq = 0; heading(1, `${capitol}. ${t}`); };
const h2 = t => heading(2, t);
const h3 = t => body.push(new Paragraph({ heading: HeadingLevel.HEADING_3, children: runs(t) }));

let listInst = 0;
function bullets(items, o = {}) {
  listInst++;
  for (const it of items) {
    body.push(new Paragraph({
      numbering: { reference: o.numbered ? 'numerotat' : 'buline', level: 0, instance: listInst },
      alignment: AlignmentType.JUSTIFIED, spacing: { after: 60, line: 264 }, children: runs(it),
    }));
  }
  body.push(new Paragraph({ spacing: { after: 40 }, children: [] }));
}
const numbered = items => bullets(items, { numbered: true });

// Ecuație numerotată pe capitol: tabel fără borduri, ecuația în stânga, numărul aliniat la dreapta pe același rând
const NOB = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const NOBORDERS = { top: NOB, bottom: NOB, left: NOB, right: NOB, insideHorizontal: NOB, insideVertical: NOB };
function eq(text) {
  nrEq++;
  const wN = 850, wE = TEXT_W - wN;
  const c = (w, children) => new TableCell({ width: { size: w, type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER, borders: NOBORDERS, margins: { top: 20, bottom: 20, left: 0, right: 0 }, children });
  body.push(new Table({
    width: { size: TEXT_W, type: WidthType.DXA }, columnWidths: [wE, wN], borders: NOBORDERS, layout: TableLayoutType.FIXED,
    rows: [new TableRow({ cantSplit: true, children: [
      c(wE, [new Paragraph({ indent: { left: 425 }, spacing: { before: 40, after: 40, line: 264 }, alignment: AlignmentType.LEFT, children: runs(text) })]),
      c(wN, [new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { before: 40, after: 40 }, children: [new TextRun(`(${capitol}.${nrEq})`)] })]),
    ] })],
  }));
  // paragraf-separator minim (două tabele alăturate s-ar contopi în Word)
  body.push(new Paragraph({ spacing: { before: 0, after: 0, line: 40, lineRule: 'exact' }, children: [new TextRun({ text: '', size: 2 })] }));
}

// Tabel cu legendă deasupra. rows: string[] (cu marcaj); opt: {widths, align, size, boldRows, boldLast}
const border = { style: BorderStyle.SINGLE, size: 4, color: COL.grid };
const BORDERS = { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border };
function table(caption, header, rows, opt = {}) {
  nrTab++;
  const nr = `${capitol}.${nrTab}`; TABELE.push(nr + ' ' + caption);
  body.push(new Paragraph({
    style: 'Legenda', keepNext: true, spacing: { before: 160, after: 80 },
    children: [new TextRun({ text: `Tabelul ${nr}. `, bold: true }), ...runs(caption)],
  }));
  const ncol = header.length;
  const rel = opt.widths || Array(ncol).fill(1);
  const tot = rel.reduce((a, b) => a + b, 0);
  const W = rel.map(x => Math.floor(x / tot * TEXT_W)); W[ncol - 1] += TEXT_W - W.reduce((a, b) => a + b, 0);
  const size = opt.size || 18;
  const al = c => ({ l: AlignmentType.LEFT, c: AlignmentType.CENTER, r: AlignmentType.RIGHT }[(opt.align || [])[c] || (c === 0 ? 'l' : 'c')]);
  const cell = (txt, c, hdr, bold, shade, keep) => new TableCell({
    width: { size: W[c], type: WidthType.DXA }, verticalAlign: VerticalAlign.CENTER,
    shading: hdr ? { fill: COL.head, type: ShadingType.CLEAR, color: 'auto' } : shade ? { fill: COL.light, type: ShadingType.CLEAR, color: 'auto' } : undefined,
    margins: { top: 40, bottom: 40, left: 70, right: 70 },
    children: String(txt === undefined || txt === null ? '—' : txt).split('\n').map(line => new Paragraph({
      alignment: hdr ? AlignmentType.CENTER : al(c), spacing: { after: 0, line: 240 }, keepNext: hdr || !!keep,
      children: runs(line, { size, bold: hdr || bold }),
    })),
  });
  const trs = [new TableRow({ tableHeader: true, cantSplit: true, children: header.map((h, c) => cell(h, c, true)) })];
  // Control văduve/orfane: tabelele scurte rămân întregi; la cele lungi cel puțin 3 rânduri la început și la sfârșit
  const tine = i => rows.length <= 9 ? i < rows.length - 1 : (i < 2 || (i >= rows.length - 3 && i < rows.length - 1));
  rows.forEach((r, i) => {
    const bold = (opt.boldLast && i === rows.length - 1) || (opt.boldRows || []).includes(i);
    trs.push(new TableRow({ cantSplit: true, children: r.map((x, c) => cell(x, c, false, bold, bold && opt.boldLast, tine(i))) }));
  });
  body.push(new Table({ width: { size: TEXT_W, type: WidthType.DXA }, columnWidths: W, borders: BORDERS, layout: TableLayoutType.FIXED, rows: trs }));
  if (opt.note) body.push(P_(opt.note, { size: 17, italics: true, color: COL.muted, before: 60, after: 160, align: AlignmentType.LEFT }));
  else body.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
}

// Figură PNG cu legendă dedesubt; dimensiunea se calculează din antetul PNG
function pngSize(file) { const b = fs.readFileSync(file); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; }
function figure(rel, caption, o = {}) {
  nrFig++;
  const nr = `${capitol}.${nrFig}`; FIGURI.push(nr + ' ' + caption);
  const file = rd(rel);
  if (!fs.existsSync(file)) {
    LIPSA.push(rel);
    body.push(P_(`[Figura lipsește: ${rel} – se generează la rularea etapei / a GitHub Actions]`, { align: AlignmentType.CENTER, italics: true, color: 'C00000', keepNext: true }));
  } else {
    const { w, h } = pngSize(file);
    const maxW = o.maxW || 600, maxH = o.maxH || 700;
    const k = Math.min(maxW / w, maxH / h);
    body.push(new Paragraph({
      alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120, after: 60 },
      children: [new ImageRun({
        type: 'png', data: fs.readFileSync(file), transformation: { width: Math.round(w * k), height: Math.round(h * k) },
        altText: { title: `Figura ${nr}`, description: caption.replace(/[_^]\{([^}]*)\}/g, '$1'), name: path.basename(rel) },
      })],
    }));
  }
  body.push(new Paragraph({
    style: 'Legenda', alignment: AlignmentType.CENTER, spacing: { after: 200 },
    children: [new TextRun({ text: `Figura ${nr}. `, bold: true }), ...runs(caption), new TextRun({ text: `  (${rel})`, color: COL.muted, size: 15 })],
  }));
}
const nota = t => p(t, { size: 18, italics: true, color: COL.muted });

// ================================================================================================ CONȚINUT
// Conținutul se regenerează la fiecare construire (docx-js modifică paragrafele cu hiperlegături la compilare).
function genereazaContinut() {
body.length = 0; HEADINGS.length = 0; FIGURI.length = 0; TABELE.length = 0; capitol = 0; listInst = 0;

// ------------------------------------------------------------------------ 1. Date de identificare
h1('Date de identificare');
h2('1.1 Datele proiectului');
table('Datele de identificare ale proiectului', ['Câmp', 'Valoare'], [
  ['Universitatea', UNIV],
  ['Facultatea', FACULTATE],
  ['Disciplina', 'Concepția Asistată de Calculator a Acționărilor Electrice (CCA)'],
  ['Titlul lucrării', '**Concepția Asistată de Calculator a Acționărilor Electrice - Proiect**'],
  ['Tema', `Sistem de propulsie electrică pentru un autoturism electric de înaltă performanță (vehiculul mediu a ${VEH.length || '—'} autoturisme de serie): ${v(T, 'N', 0)} × ${get(MOT, 'nume') || 'YASA YM720'}, reductor 1:${v(T, 'k_rd', 0)}, baterie Molicel P50B ${v(D, 'baterie.Ns', 0)}s${v(D, 'baterie.Np', 0)}p`],
  ['Vehicul de referință', 'Mercedes-AMG GT 63 4MATIC+ 4-Door Coupé (platforma AMG.EA, 3 motoare cu flux axial)'],
  ['Student – nume, prenume', STUDENT],
  ['Grupa', GRUPA],
  ['Facultatea studentului', FACULTATE],
  ['Cadrul didactic coordonator', COORD],
  ['Anul școlar', '2026–2027'],
], { widths: [1, 2.6], align: ['l', 'l'], size: 20, note: 'Câmpurile între paranteze drepte se completează de student înainte de predare.' });
h2('1.2 Obiectul raportului');
p(`Raportul prezintă proiectarea asistată de calculator a acționării electrice de tracțiune a unui autoturism electric de înaltă performanță: documentarea pe ${VEH.length || '—'} vehicule de serie, prelucrarea datelor (forțe, puteri, energie, baterie), tema de proiect, alegerea componentelor reale, schema bloc cu calculul convertoarelor, modelele MATLAB/Simulink/Simscape și rezultatele simulărilor, apoi optimizările posibile și concluziile. Structura urmează cerințele suportului P10–P11 ${cite('P10')}.`);
p(`Toate valorile numerice din raport sunt citite automat din fișierele de rezultate ale proiectului (calcule MATLAB verificate independent în Python, diferențe sub 10^{−6}) și din rezultatele modelelor Simulink rulate în MATLAB R2023b de GitHub Actions ${cite('repo')}. Raportul se regenerează cu „node raport/genereaza_raport.js”.`);

// ------------------------------------------------------------------------ 2. Documentare
h1('Documentare – date de la minimum 7 producători');
h2('2.1 Vehiculele analizate');
const prod = VEH.length;
p(`Tipul de vehicul ales este autoturismul electric de înaltă performanță (GT / super-sport). S-au analizat ${prod} autoturisme electrice de serie de la ${prod} producători diferiți (cerința P1: minimum 7) ${cite('P1')}. Datele au fost verificate pe documentele producătorilor; valorile Tesla, Maserati, Xiaomi și Yangwang provin parțial din surse secundare. Tabelul ${capitol}.${nrTab + 1} conține datele în unitățile din documentare.`);
table('Datele din documentare (unitățile producătorilor)', ['Vehicul', 'P_{max}\n[kW]', 'v_{max}\n[km/h]', 't_{0–v}\n[s]', 'M\n[kg]', 'M_{max}\n[N·m]', 'W_{bat}\n[kWh]', 'Autonomie\n[km]', 'Consum\n[kWh/100 km]', 'C_{x}'],
  VEH.map(x => [x.vehicul, f(x.P_max_kW), f(x.v_max_kmh), f(x.t_acc_s, 2) + (x.v_acc_kmh !== 100 ? `\n(0–${f(x.v_acc_kmh, 1)})` : ''), f(x.masa_kg), f(x.cuplu_Nm),
    f(x.baterie_kWh, 1), `${f(x.autonomie_min_km)}–${f(x.autonomie_max_km)}\n${x.ciclu || ''}`,
    isNum(x.consum_min_kWh100) ? `${f(x.consum_min_kWh100, 1)}–${f(x.consum_max_kWh100, 1)}` : '—', isNum(x.Cx) ? f(x.Cx, 3) : '—']),
  { widths: [2.6, 0.75, 0.75, 0.75, 0.7, 0.75, 0.75, 1.05, 1.05, 0.6], size: 15, note: `Sursa: etapa2-calcule/date/date_documentare.csv (registrul etapei 1, foaia „Surse”). Lucid: 0–96,6 km/h (0–60 mph). Rimac, Tesla și Lucid declară timpi cu „1-foot rollout”. Xiaomi și Yangwang declară autonomia CLTC (mai lent decât WLTP).` });

h2('2.2 Transformarea datelor în unități SI');
p('Datele se transformă în unități SI (suportul P2, slide 2): puterea în W, viteza în m/s, accelerația medie 0–100 km/h a = v/t în m/s², autonomia în m (media intervalului declarat), energia bateriei în Ws (1 kWh = 3,6·10^{6} Ws), consumul în Ws/m (1 kWh/100 km = 36 Ws/m). Vehiculul mediu este media aritmetică a celor 10 vehicule; autonomia și consumul se mediază doar pe valorile WLTP, iar C_{x} și S doar pe valorile publicate.');
const siRows = VEH.map(x => {
  const aut = isNum(x.autonomie_min_km) ? (x.autonomie_min_km + x.autonomie_max_km) / 2 : NaN;
  const cons = isNum(x.consum_min_kWh100) ? (x.consum_min_kWh100 + x.consum_max_kWh100) / 2 * 36 : NaN;
  return [x.vehicul, f(x.P_max_kW * 1000), f(x.v_max_kmh / 3.6, 2), f(x.v_acc_kmh / 3.6 / x.t_acc_s, 2), `${f(aut, 1)}\n(${x.ciclu || '—'})`,
    f(x.masa_kg), fe(x.baterie_kWh * 3.6e6, 3), f(x.cuplu_Nm), f(cons, 1)];
});
siRows.push(['**Vehicul mediu**', v(D, 'date.P_doc', 0), v(D, 'date.vmax', 2), v(D, 'date.a_doc', 2), `${v(D, 'date.autonomie', 1, 1e-3)}\n(WLTP)`,
  v(D, 'date.M', 1), fe(n(D, 'date.W_bat_doc'), 3), v(D, 'date.cuplu_doc', 1), v(D, 'date.consum_doc', 1)]);
table('Datele din documentare în unități SI și vehiculul mediu', ['Vehicul', 'P_{max}\n[W]', 'v_{max}\n[m/s]', 'a_{max}\n[m/s²]', 'Autonomie\n[km]', 'M\n[kg]', 'W_{bat}\n[Ws]', 'M_{max}\n[N·m]', 'Consum\n[Ws/m]'],
  siRows, { widths: [2.5, 1.05, 0.8, 0.8, 0.95, 0.7, 1.15, 0.75, 0.8], size: 15, boldLast: true,
    note: 'a_{max} = accelerația medie 0–100 km/h (cea mai mare accelerație medie declarată). Autonomia: media intervalului declarat, la ciclul indicat (WLTP: viteză medie ≈ 46,5 km/h, maximă 131 km/h; CLTC: ≈ 29 km/h, 114 km/h). Vehiculul mediu: etapa2-calcule/rezultate/rezultate_python.json.' });
table('Vehiculul mediu și vehiculul de referință în unități SI (date de intrare pentru P2–P3)', ['Mărime', 'Vehicul mediu (unitatea din documentare)', 'Vehicul mediu (SI)', 'GT 63 (SI)'], [
  ['Putere maximă', `${v(D, 'date.P_doc', 1, 1e-3)} kW`, `${v(D, 'date.P_doc', 0)} W`, `${v(G, 'date.P_doc', 0)} W`],
  ['Viteză maximă', `${v(D, 'date.vmax', 1, 3.6)} km/h`, `${v(D, 'date.vmax', 3)} m/s`, `${v(G, 'date.vmax', 3)} m/s`],
  ['Accelerație maximă (medie 0–100 km/h)', `0–100 km/h în ${v(D, 'p2.ta_doc', 2)} s`, `${v(D, 'date.a_doc', 3)} m/s²`, `${v(G, 'date.a_doc', 3)} m/s²`],
  ['Autonomie', `${v(D, 'date.autonomie', 1, 1e-3)} km (WLTP)`, `${v(D, 'date.autonomie', 0)} m`, `${v(G, 'date.autonomie', 0)} m`],
  ['Masă', `${v(D, 'date.M', 1)} kg`, `${v(D, 'date.M', 1)} kg`, `${v(G, 'date.M', 0)} kg`],
  ['Capacitate baterie', `${v(D, 'p3.W_bat_doc_kWh', 2)} kWh`, `${fe(n(D, 'date.W_bat_doc'), 4)} Ws`, `${fe(n(G, 'date.W_bat_doc'), 4)} Ws`],
  ['Cuplu', `${v(D, 'date.cuplu_doc', 1)} N·m`, `${v(D, 'date.cuplu_doc', 1)} N·m`, `${v(G, 'date.cuplu_doc', 0)} N·m`],
  ['Consum mediu', `${v(D, 'p3.consum_doc_kWh100', 2)} kWh/100 km`, `${v(D, 'date.consum_doc', 1)} Ws/m`, `${v(G, 'date.consum_doc', 1)} Ws/m`],
  ['Coeficient aerodinamic C_{x}', v(D, 'date.Cx', 4), v(D, 'date.Cx', 4), v(G, 'date.Cx', 2)],
  ['Suprafață frontală S', `${v(D, 'date.S', 3)} m²`, `${v(D, 'date.S', 3)} m²`, `${v(G, 'date.S', 2)} m²`],
], { widths: [1.6, 1.6, 1.3, 1.2], align: ['l', 'c', 'c', 'c'], size: 18 });

h2('2.3 Vehiculul de referință Mercedes-AMG GT 63');
p(`Vehiculul de referință este Mercedes-AMG GT 63 4MATIC+ 4-Door Coupé (platforma AMG.EA, lansat la 20.05.2026) ${cite('mbz', 'mbzax')}: trei motoare cu flux axial (unul pe puntea față cu reductor cu roți dințate cilindrice, două pe puntea spate, fiecare cu reductor planetar), 860 kW de vârf (Launch Control, 80 % SoC), 2 000 N·m, baterie de 106 kWh net la 800 V, cu 2 660 de celule cilindrice NCMA răcite direct în ulei dielectric. La verificarea surselor s-au corectat următoarele premise:`);
bullets([
  'AMG folosește un motor YASA **dezvoltat special** (produs la Berlin-Marienfelde), ale cărui date pe motor nu sunt publicate; YASA YM720 este motorul de catalog folosit în proiect ca **înlocuitor public** cu date verificabile.',
  '0–100 km/h: 2,1 s se obține cu „1-foot rollout”; fără rollout valoarea este 2,4 s (folosită în calcul).',
  'v_{max} = 300 km/h este disponibilă numai cu AMG Driver\'s Package; puterea continuă de 530 kW și aria frontală de 2,44 m² nu au sursă oficială găsită și sunt tratate ca estimări.',
  `Consumul WLTP al GT 63 este ${GT ? f(GT.consum_min_kWh100, 1) + '–' + f(GT.consum_max_kWh100, 1) : '—'} kWh/100 km, iar autonomia ${GT ? f(GT.autonomie_min_km) + '–' + f(GT.autonomie_max_km) : '—'} km.`,
]);
p(`Conform suportului P4 („se preiau datele medii rezultate din faza de documentare”) ${cite('P4')}, tema se calculează pentru **vehiculul mediu**; GT 63 este calculat în paralel, pentru comparație.`);

// ------------------------------------------------------------------------ 3. Prelucrarea datelor
h1('Prelucrarea datelor obținute din documentare');
p(`Calculele urmează pașii suporturilor P2 (puterea mașinii electrice) și P3 (necesarul de energie și bateria) ${cite('P2', 'P3')}. Ele sunt implementate în MATLAB (etapa2-calcule/matlab, rulează și în GNU Octave) și independent în Python; cele două implementări și formulele Excel coincid (diferențe sub 10^{−6}). Valorile de mai jos sunt cele ale vehiculului mediu.`);
h2('3.1 Ipoteze de calcul');
table('Ipotezele de calcul (exemplele din suporturile de curs)', ['Mărime', 'Valoare', 'Justificare'], [
  ['Accelerația gravitațională g', `${v(CST, 'g', 2)} m/s²`, 'valoare uzuală'],
  ['Densitatea aerului ρ', `${v(CST, 'rho', 3)} kg/m³`, 'condiții normale (0 °C, 101 325 Pa); 1,225 la 15 °C (ISA)'],
  ['Coeficientul de rezistență la rulare µ_{f}', v(CST, 'mu_f', 3), 'exemplul din curs; f = 0,01·(1 + V/160) dă 0,013 la 50 km/h'],
  ['Coeficientul de aderență µ_{a}', v(CST, 'mu_a', 2), 'exemplul din curs; asfalt uscat la ≈ 90 km/h'],
  ['Panta α, viteza vântului V_{v}', `${v(CST, 'alpha', 0)}; ${v(CST, 'Vv', 0)} m/s`, 'drum orizontal, fără vânt'],
  ['Raza dinamică a roții r', `${v(CST, 'r', 2)} m`, 'media anvelopelor spate ale clasei (0,364 m liberă × 0,97)'],
  ['Pierderile în reductor P_{p}', `P_{ax}·${v(CST, 'pp', 2)}`, 'suportul P2, slide 7'],
  ['Viteza de capăt a accelerării V_{a}', `${v(CST, 'Va_kmh', 0)} km/h`, 'sfârșitul probei 0–100 km/h'],
  ['Turația maximă a mașinii n_{max} (P2, preliminar)', `${v(CST, 'n_max', 0)} rot/min`, 'motoarele clasei: 13 000–27 200 rot/min'],
  ['Viteza ciclului V_{1}; randamentul η; rezerva', `${v(CST, 'V1_kmh', 0)} km/h; ${v(CST, 'eta', 2)}; ${pct(CST, 'rezerva', 0)} %`, 'suportul P3'],
  ['Tensiunea maximă admisă a bateriei', `${v(CST, 'U_bat_max_admis', 0)} V`, 'domeniul motoarelor YASA (400–800 V)'],
  ['Masa maximă a bateriei', `${pct(CST, 'k_masa_bat', 0)} % din M`, 'suportul P3, slide 9'],
], { widths: [2.2, 1.2, 2.6], align: ['l', 'c', 'l'], size: 17 });

h2('3.2 Forțele rezistente la înaintare');
p('Forțele care se opun înaintării vehiculului sunt rezistența aerodinamică F_{ra}, rezistența la rulare F_{f} și componenta greutății pe pantă G_{t}; forța maximă transmisibilă prin contactul roată–drum este forța de aderență F_{a}:');
eq(`F_{ra} = ½·ρ·S·C_{x}·(V − V_{v})^{2} = ½·${v(CST, 'rho', 3)}·${v(D, 'date.S', 3)}·${v(D, 'date.Cx', 4)}·${f(Va, 3)}^{2} = **${v(D, 'p2.Fra_Va', 1)} N**  (la V_{a} = ${f(Va, 3)} m/s)`);
eq(`F_{f} = µ_{f}·M·g·cos α = ${v(CST, 'mu_f', 3)}·${v(D, 'date.M', 1)}·${v(CST, 'g', 2)}·1 = **${v(D, 'p2.Ff', 1)} N**`);
eq(`G_{t} = M·g·sin α = **${v(D, 'p2.Gt', 1)} N**  (α = 0)`);
eq(`F_{a} = µ_{a}·M·g·cos α = ${v(CST, 'mu_a', 2)}·${v(D, 'date.M', 1)}·${v(CST, 'g', 2)} = **${v(D, 'p2.Fa', 1)} N**`);
p(`La viteza maximă (v_{max} = ${v(D, 'date.vmax', 2)} m/s) rezistența aerodinamică crește la ${v(D, 'p2.Fra_vmax', 1)} N, adică ${f(n(D, 'p2.Fra_vmax') / n(D, 'p2.Ft_vmax') * 100, 0)} % din forța totală la v_{max}; la 50 km/h (ciclul P3) ea este doar ${v(D, 'p3.Fra_V1', 1)} N, sub rezistența la rulare.`);

h2('3.3 Puterea mașinii electrice');
p(`Ciclul de dimensionare este „accelerare – viteză constantă v_{max} – decelerare”: puterea maximă rezultă din accelerarea până la V_{a} = ${v(CST, 'Va_kmh', 0)} km/h cu accelerația medie din documentare, iar puterea nominală din rularea cu v_{max}, fără accelerație. Pașii 1–9 din P2 sunt:`);
h3('Pasul 2 – accelerația medie posibilă');
eq(`a_{doc} = V_{a}/t_{a} = ${f(Va, 3)}/${v(D, 'p2.ta_doc', 3)} = **${v(D, 'p2.a_doc', 3)} m/s²**`);
h3('Pasul 3 – forța de tracțiune la V_{a}, cu accelerație');
eq(`F_{t} = F_{ra} + F_{f} + G_{t} + M·a_{doc} = ${v(D, 'p2.Fra_Va', 1)} + ${v(D, 'p2.Ff', 1)} + ${v(D, 'p2.Gt', 0)} + ${v(D, 'date.M', 1)}·${v(D, 'p2.a_doc', 3)} = **${v(D, 'p2.Ft_doc', 1)} N**`);
h3('Pasul 4 – verificarea aderenței');
eq(`F_{t} ≤ F_{a} ?  ${v(D, 'p2.Ft_doc', 0)} N ≤ ${v(D, 'p2.Fa', 0)} N → **${da(get(D, 'p2.aderenta_ok'))}**;  µ_{necesar} = F_{t}/(M·g) = ${v(D, 'p2.mu_necesar', 3)}`);
p('Aderența nu este respectată cu accelerația din documentare; conform pasului 4 se ia F_{t} = F_{a} și se recalculează accelerația și timpul de accelerare:');
eq(`a = (F_{a} − F_{ra} − F_{f} − G_{t})/M = (${v(D, 'p2.Fa', 1)} − ${v(D, 'p2.Fra_Va', 1)} − ${v(D, 'p2.Ff', 1)})/${v(D, 'date.M', 1)} = **${v(D, 'p2.a', 3)} m/s²**;  t_{a} = V_{a}/a = **${v(D, 'p2.ta', 2)} s**`);
h3('Pasul 5 – cuplul și puterea la roată și la ax');
eq(`M_{r} = r·F_{t} = ${v(CST, 'r', 2)}·${v(D, 'p2.Ft', 1)} = **${v(D, 'p2.Mr', 1)} N·m**`);
eq(`Ω_{r} = V_{a}/r = ${f(Va, 3)}/${v(CST, 'r', 2)} = ${v(D, 'p2.Omega_r_Va', 2)} rad/s;  P_{r} = M_{r}·Ω_{r} = **${v(D, 'p2.Pr', 2, 1e-3)} kW**`);
eq(`P_{ax} = P_{r} + P_{p},  P_{p} = P_{ax}/100  ⇒  P_{ax} = P_{r}/0,99 = **${v(D, 'p2.Pax', 2, 1e-3)} kW**  (P_{p} = ${v(D, 'p2.Pp', 2, 1e-3)} kW)`);
h3('Pasul 6 – reductorul, cuplul și turația la ax');
eq(`i_{rd} = Ω_{r,max}/Ω_{ax,max} = (v_{max}/r)/(2π·n_{max}/60) = ${v(D, 'p2.Omega_r_max', 2)}/${v(D, 'p2.Omega_ax_max', 1)} = **${v(D, 'p2.i_rd', 4)}**  (1/i_{rd} = ${v(D, 'p2.k_rd', 2)})`);
eq(`Ω_{ax} = Ω_{r}/i_{rd} = ${v(D, 'p2.Omega_ax_Va', 1)} rad/s (n = ${v(D, 'p2.n_ax_Va', 0)} rot/min);  M_{ax} = P_{ax}/Ω_{ax} = **${v(D, 'p2.Max', 1)} N·m**`);
nota(`Preliminar – în proiectul final: n_{max} = ${v(CST, 'n_max', 0)} rot/min este presupunerea de lucru din P2. Motorul ales (YASA YM720) are n_{max} = ${v(MOT, 'n_max_rpm', 0)} rot/min, deci reductorul final este 1:${v(T, 'k_rd', 0)}, nu 1:${v(D, 'p2.k_rd', 2)} (cap. 4).`);
h3('Pașii 7–8 – forța de tracțiune la v_{max} fără accelerație');
eq(`F_{t}(v_{max}) = F_{ra}(v_{max}) + F_{f} + G_{t} = ${v(D, 'p2.Fra_vmax', 1)} + ${v(D, 'p2.Ff', 1)} + 0 = **${v(D, 'p2.Ft_vmax', 1)} N**  ≤ F_{a}: **${da(get(D, 'p2.aderenta_vmax_ok'))}**`);
eq(`P_{ax}(v_{max}) = F_{t}(v_{max})·v_{max}/0,99 = ${v(D, 'p2.Ft_vmax', 1)}·${v(D, 'date.vmax', 2)}/0,99 = **${v(D, 'p2.Pax_nom', 2, 1e-3)} kW**;  M_{ax}(v_{max}) = ${v(D, 'p2.Max_vmax', 1)} N·m`);
h3('Pasul 9 – puterea nominală și puterea maximă');
p(`**P_{max} = ${v(D, 'p2.P_max', 1, 1e-3)} kW** (accelerarea la limita de aderență) și **P_{n} = ${v(D, 'p2.P_nom', 1, 1e-3)} kW** (rularea cu v_{max}). Ca verificare a coerenței datelor, aceleași relații cu accelerația din documentare, fără limita de aderență, dau P_{ax} = ${v(D, 'p2.Pax_fara_aderenta', 1, 1e-3)} kW, față de puterea declarată de ${v(D, 'date.P_doc', 1, 1e-3)} kW (diferență ${f((1 - n(D, 'p2.Pax_fara_aderenta') / n(D, 'date.P_doc')) * 100, 0)} %): diferența dintre puterea declarată și P_{max} vine din limita de aderență µ_{a} = ${v(CST, 'mu_a', 1)}.`);
table('Pașii P2 pentru vehiculul mediu și pentru GT 63', ['Pas', 'Mărime', 'Unitate', 'Vehicul mediu', 'GT 63'], [
  ['2', 'a_{doc} = V_{a}/t_{a}', 'm/s²', v(D, 'p2.a_doc', 3), v(G, 'p2.a_doc', 3)],
  ['3', 'F_{ra}(V_{a})', 'N', v(D, 'p2.Fra_Va', 1), v(G, 'p2.Fra_Va', 1)],
  ['3', 'F_{f}', 'N', v(D, 'p2.Ff', 1), v(G, 'p2.Ff', 1)],
  ['3', 'F_{t} = F_{ra} + F_{f} + G_{t} + M·a_{doc}', 'N', v(D, 'p2.Ft_doc', 1), v(G, 'p2.Ft_doc', 1)],
  ['4', 'F_{a} = µ_{a}·M·g', 'N', v(D, 'p2.Fa', 1), v(G, 'p2.Fa', 1)],
  ['4', 'F_{t} ≤ F_{a} ?', '–', da(get(D, 'p2.aderenta_ok')), da(get(G, 'p2.aderenta_ok'))],
  ['4', 'a realizabil / t_{a} (0–100 km/h)', 'm/s² / s', `${v(D, 'p2.a', 3)} / ${v(D, 'p2.ta', 2)}`, `${v(G, 'p2.a', 3)} / ${v(G, 'p2.ta', 2)}`],
  ['5', 'M_{r} = r·F_{t}', 'N·m', v(D, 'p2.Mr', 1), v(G, 'p2.Mr', 1)],
  ['5', 'P_{r} = M_{r}·Ω_{r}', 'kW', v(D, 'p2.Pr', 2, 1e-3), v(G, 'p2.Pr', 2, 1e-3)],
  ['5', 'P_{ax} = P_{r}/0,99', 'kW', v(D, 'p2.Pax', 2, 1e-3), v(G, 'p2.Pax', 2, 1e-3)],
  ['6', 'i_{rd} (n_{max} = 15 000 rot/min); 1/i_{rd}', '–', `${v(D, 'p2.i_rd', 4)}; ${v(D, 'p2.k_rd', 2)}`, `${v(G, 'p2.i_rd', 4)}; ${v(G, 'p2.k_rd', 2)}`],
  ['6', 'n_{ax} la V_{a} / M_{ax}', 'rot/min / N·m', `${v(D, 'p2.n_ax_Va', 0)} / ${v(D, 'p2.Max', 1)}`, `${v(G, 'p2.n_ax_Va', 0)} / ${v(G, 'p2.Max', 1)}`],
  ['7', 'F_{t}(v_{max}) = F_{ra} + F_{f} + G_{t}', 'N', v(D, 'p2.Ft_vmax', 1), v(G, 'p2.Ft_vmax', 1)],
  ['8', 'P_{ax} la v_{max} / M_{ax} la v_{max}', 'kW / N·m', `${v(D, 'p2.Pax_nom', 2, 1e-3)} / ${v(D, 'p2.Max_vmax', 1)}`, `${v(G, 'p2.Pax_nom', 2, 1e-3)} / ${v(G, 'p2.Max_vmax', 1)}`],
  ['9', '**P_{max} / P_{n}**', 'kW', `**${v(D, 'p2.P_max', 1, 1e-3)} / ${v(D, 'p2.P_nom', 1, 1e-3)}**`, `**${v(G, 'p2.P_max', 1, 1e-3)} / ${v(G, 'p2.P_nom', 1, 1e-3)}**`],
], { widths: [0.45, 2.6, 1.1, 1.3, 1.3], align: ['c', 'l', 'c', 'c', 'c'], size: 17 });
figure('etapa2-calcule/figuri/p2_forte_putere.png', 'Forțele rezistente și puterea necesară în funcție de viteză (P2, vehiculul mediu)');

h2('3.4 Necesarul de energie (autonomia)');
p(`Ciclul de testare din P3 (Figura ${capitol}.${nrFig + 1}): accelerare de la 0 la V_{1} = ${v(CST, 'V1_kmh', 0)} km/h, rulare cu V_{1} constantă, decelerare simetrică (d_{f} = d_{1}); lungimea totală a ciclului este autonomia medie din documentare, ${v(D, 'p3.autonomie', 1, 1e-3)} km.`);
figure('etapa2-calcule/figuri/p3_ciclu.png', 'Ciclul de testare P3: accelerare – 50 km/h constant – decelerare', { maxW: 520 });
h3('Pașii 1–7 – accelerarea până la V_{1}');
p(`Accelerația pornește de la a = V_{a}/t_{a} din P2 (${v(D, 'p3.a_P2', 3)} m/s²); aderența nu este respectată nici la V_{1} (pasul 4: ${da(get(D, 'p3.aderenta_ok'))}), deci F_{t1} = F_{a} și:`);
eq(`a = (F_{a} − F_{ra}(V_{1}) − F_{f})/M = (${v(D, 'p3.Fa', 1)} − ${v(D, 'p3.Fra_V1', 2)} − ${v(D, 'p3.Ff', 1)})/${v(D, 'date.M', 1)} = **${v(D, 'p3.a', 3)} m/s²**`);
eq(`t_{1} = V_{1}/a = ${v(D, 'p3.V1', 4)}/${v(D, 'p3.a', 3)} = **${v(D, 'p3.t1', 4)} s**;  P_{1} = F_{t1}·V_{1} = ${v(D, 'p3.Ft1', 1)}·${v(D, 'p3.V1', 4)} = **${v(D, 'p3.P1', 2, 1e-3)} kW**`);
eq(`P_{1}' = (F_{ra}(V_{1}) + F_{f} + G_{t})·V_{1} = ${v(D, 'p3.Ft1p', 2)}·${v(D, 'p3.V1', 4)} = **${v(D, 'p3.P1p', 3, 1e-3)} kW**  (puterea la viteză constantă de 50 km/h)`);
eq(`P_{med} = (P_{0} + P_{1})/2 = ${v(D, 'p3.Pmed', 2, 1e-3)} kW;  W_{med} = P_{med}·t_{1} = ${v(D, 'p3.Wmed', 2, 1e-3)} kJ`);
h3('Pasul 8 – energia la accelerare: exercițiul MATLAB cu n = 100 și n = 1000');
p('Intervalul [0, t_{1}] se împarte în n intervale egale Δt = t_{1}/n (grila t_{i} = (i − 1)·Δt, i = 1…n + 1). Pe fiecare interval forța F_{ti} și viteza V_{ti} sunt constante. Cele două sume din curs sunt:');
eq('P_{01-med} = (1/n)·Σ_{i=1…n} F_{ti}·V_{ti};   W_{01-med} = P_{01-med}·t_{1}  (valorile de la începutul intervalelor: subestimează)');
eq('W_{01} = Σ_{i=1…n+1} P_{ti}·Δt,  P(t_{1}) = 0  (valorile de la sfârșitul intervalelor: supraestimează)');
const disc = get(D, 'p3.disc') || [];
table('Exercițiul MATLAB: discretizarea energiei de accelerare W_{01}', ['n', 'Δt [ms]', 'P_{01-med} [kW]', 'W_{01-med} [kJ] (eroare)', 'W_{01} [kJ] (eroare)', 'timp de calcul [µs]'], [
  ...disc.map(x => [f(x.n), f(x.dt * 1e3, 3), f(x.P01_med / 1e3, 3), `${f(x.W01_med / 1e3, 3)} (${f(x.eroare_W01_med_pct, 3)} %)`, `${f(x.W01 / 1e3, 3)} (+${f(x.eroare_W01_pct, 3)} %)`, f(x.timp_s * 1e6, 0)]),
  ['exact (integrală)', '–', v(D, 'p3.P01_exact', 3, 1e-3), v(D, 'p3.W01_exact', 3, 1e-3), v(D, 'p3.W01_exact', 3, 1e-3), '–'],
], { widths: [1.1, 0.8, 1.1, 1.6, 1.6, 1.0], size: 17, note: 'Timpul de calcul este cel al implementării Python (depinde de calculator). Eroarea este proporțională cu Δt: de 10 ori mai mulți pași dau o eroare de 10 ori mai mică (±1 % → ±0,1 %).' });
figure('etapa2-calcule/figuri/p3_putere_discretizare.png', 'Puterea P(t) la accelerare, discretizată cu n = 100 și n = 1000 pași');
h3('Pașii 9–14 – rularea cu viteză constantă, decelerarea și energia stocată');
eq(`d_{1} = d_{f} = V_{1}·t_{1}/2 = **${v(D, 'p3.d1', 3)} m**;  d_{2} = autonomie − d_{1} − d_{f} = **${v(D, 'p3.d2', 3, 1e-3)} km**`);
eq(`t_{2} − t_{1} = d_{2}/V_{1} = ${v(D, 'p3.t12', 0)} s = **${v(D, 'p3.t12', 3, 1 / 3600)} h**`);
eq(`W_{12} = P_{1}'·(t_{2} − t_{1}) = ${v(D, 'p3.P1p', 3, 1e-3)} kW·${v(D, 'p3.t12', 3, 1 / 3600)} h = **${v(D, 'p3.W12', 3, 1 / 3.6e6)} kWh**`);
eq(`W_{2f} = W_{01} = ${v(D, 'p3.W2f', 3, 1e-3)} kJ (decelerare simetrică);  W_{mec} = W_{01} + W_{12} − W_{2f} = ${v(D, 'p3.Wmec', 3, 1 / 3.6e6)} kWh`);
eq(`W_{stocată} = W_{01}/η + W_{12}/η − η·W_{2f} = ${v(D, 'p3.W01', 4, 1 / 3.6e6)}/${v(CST, 'eta', 1)} + ${v(D, 'p3.W12', 3, 1 / 3.6e6)}/${v(CST, 'eta', 1)} − ${v(CST, 'eta', 1)}·${v(D, 'p3.W2f', 4, 1 / 3.6e6)} = **${v(D, 'p3.Wstocata_kWh', 2)} kWh**`);
eq(`W_{bat} = W_{stocată}/(1 − rezervă) = ${v(D, 'p3.Wstocata_kWh', 3)}/(1 − ${v(CST, 'rezerva', 1)}) = **${v(D, 'p3.Wbat_kWh', 2)} kWh**`);
p(`Energia necesară (${v(D, 'p3.Wbat_kWh', 1)} kWh) este apropiată de capacitatea medie a bateriilor din documentare (${v(D, 'p3.W_bat_doc_kWh', 1)} kWh). Consumul echivalent al ciclului, ${v(D, 'p3.consum_stoc_kWh100', 2)} kWh/100 km, este însă mult sub consumul WLTP mediu (${v(D, 'p3.consum_doc_kWh100', 2)} kWh/100 km): la 50 km/h rezistența aerodinamică este mică, iar ciclul WLTP include porțiuni rapide, pierderile la încărcare și consumatorii auxiliari. Energia de accelerare este neglijabilă față de W_{12}.`);

h2('3.5 Alegerea celulei și calculul bateriei');
p(`Celula aleasă este **${get(CEL, 'nume') || 'Molicel INR-21700-P50B'}** ${cite('molicel')} (fișa tehnică v1.1), recomandată de producător pentru vehicule electrice de mare performanță: ${v(CEL, 'U_nom', 1)} V nominal (${v(CEL, 'U_min', 1)}–${v(CEL, 'U_max', 1)} V), ${v(CEL, 'Cap_Ah', 1)} Ah, ${v(CEL, 'I_max_cont', 0)} A descărcare continuă (cu limita de temperatură de 80 °C), rezistență internă c.c. ${v(CEL, 'R_dc_mOhm', 1)} mΩ (tipic, 50 % SOC), masă maximă ${v(CEL, 'm_kg', 0, 1e3)} g.`);
eq(`W_{celulă} = U_{nom}·C = ${v(CEL, 'U_nom', 1)} V·${v(CEL, 'Cap_Ah', 1)} Ah·3600 = ${v(D, 'baterie.W_celula', 0)} Ws;  N_{min} = W_{bat}/W_{celulă} = **${v(D, 'baterie.N_min', 0)}** celule`);
eq(`N_{s} = ⌊U_{max admis}/U_{max celulă}⌋ = ⌊${v(CST, 'U_bat_max_admis', 0)}/${v(CEL, 'U_max', 1)}⌋ = **${v(D, 'baterie.Ns', 0)}** în serie → ${v(D, 'baterie.U_min', 0)}–${v(D, 'baterie.U_max', 0)} V (nominal ${v(D, 'baterie.U_nom', 0)} V)`);
eq(`N_{p,energie} = ⌈N_{min}/N_{s}⌉ = **${v(D, 'baterie.Np_energie', 0)}**;  I_{bat,max} = P_{max}/(η·U_{min}) = ${v(D, 'baterie.P_el_max', 1, 1e-3)} kW/${v(D, 'baterie.U_min', 0)} V = ${v(D, 'baterie.I_bat_max', 0)} A`);
eq(`N_{p,curent} = ⌈I_{bat,max}/I_{max celulă}⌉ = ⌈${v(D, 'baterie.I_bat_max', 0)}/${v(CEL, 'I_max_cont', 0)}⌉ = **${v(D, 'baterie.Np_curent', 0)}**;  N_{p} = max(${v(D, 'baterie.Np_energie', 0)}; ${v(D, 'baterie.Np_curent', 0)}) = **${v(D, 'baterie.Np', 0)}**`);
table('Calculul bateriei (vehiculul mediu și GT 63)', ['Mărime', 'Vehicul mediu', 'GT 63'], [
  ['Energia necesară W_{bat}', `${v(D, 'p3.Wbat_kWh', 2)} kWh`, `${v(G, 'p3.Wbat_kWh', 2)} kWh`],
  ['Configurația', `**${v(D, 'baterie.Ns', 0)}s${v(D, 'baterie.Np', 0)}p = ${v(D, 'baterie.N', 0)} celule**`, `${v(G, 'baterie.Ns', 0)}s${v(G, 'baterie.Np', 0)}p = ${v(G, 'baterie.N', 0)} celule`],
  ['Energia instalată / capacitatea', `${v(D, 'baterie.W_real_kWh', 2)} kWh / ${v(D, 'baterie.Cap_Ah', 0)} Ah`, `${v(G, 'baterie.W_real_kWh', 2)} kWh / ${v(G, 'baterie.Cap_Ah', 0)} Ah`],
  ['Curentul bateriei la P_{max}: U_{nom} / U_{min}', `${v(D, 'baterie.I_bat_nom', 0)} A / ${v(D, 'baterie.I_bat_max', 0)} A`, `${v(G, 'baterie.I_bat_nom', 0)} A / ${v(G, 'baterie.I_bat_max', 0)} A`],
  ['Curentul pe celulă la P_{max} și U_{min} (max. 60 A)', `${v(D, 'baterie.I_celula', 1)} A`, `${v(G, 'baterie.I_celula', 1)} A`],
  ['Curentul pe celulă la puterea declarată: U_{nom} / U_{min}', `${v(D, 'baterie.I_celula_doc_nom', 1)} / ${v(D, 'baterie.I_celula_doc_min', 1)} A`, `${v(G, 'baterie.I_celula_doc_nom', 1)} / ${v(G, 'baterie.I_celula_doc_min', 1)} A`],
  ['Masa celulelor', `${v(D, 'baterie.m_celule', 1)} kg (${v(D, 'baterie.procent_celule', 1)} % din M)`, `${v(G, 'baterie.m_celule', 1)} kg (${v(G, 'baterie.procent_celule', 1)} %)`],
  [`Masa pachetului (celule / ${v(CEL, 'k_celula_pachet', 2)})`, `${v(D, 'baterie.m_pachet', 1)} kg (${v(D, 'baterie.procent_pachet', 1)} %)`, `${v(G, 'baterie.m_pachet', 1)} kg (${v(G, 'baterie.procent_pachet', 1)} %)`],
  ['Limita de 30 % din M', `${v(D, 'baterie.m_limita', 1)} kg – ${get(D, 'baterie.masa_ok_pachet') ? 'respectată' : 'depășită'}`, `${v(G, 'baterie.m_limita', 1)} kg – ${get(G, 'baterie.masa_ok_pachet') ? 'respectată' : 'DEPĂȘITĂ'}`],
], { widths: [2.3, 1.6, 1.6], align: ['l', 'c', 'c'], size: 17 });
p('**Limitările bateriei.**', { after: 60, keepNext: true });
bullets([
  `N_{p} este impus de energie (${v(D, 'baterie.Np_energie', 0)} ramuri), nu de curent (${v(D, 'baterie.Np_curent', 0)}): bateria are rezervă de curent la P_{max} calculat (${v(D, 'baterie.I_celula', 1)} A/celulă din 60 A, chiar la U_{min}).`,
  `Puterea declarată a clasei (${v(D, 'date.P_doc', 0, 1e-3)} kW) ar cere ${v(D, 'baterie.I_celula_doc_min', 1)} A/celulă la U_{min}, peste limita de 60 A: puterea de vârf nu este disponibilă la stare de încărcare scăzută (o limită comună vehiculelor reale).`,
  'Curba de descărcare de 60 A din fișă se oprește la ≈ 2,15 Ah din cauza limitei termice de 80 °C, nu a tensiunii: vârfurile de curent se pot menține doar câteva secunde fără răcire intensă.',
  `Masa pachetului estimată cu raportul celule/pachet de ${v(CEL, 'k_celula_pachet', 2)} ${cite('koloch')} respectă limita de 30 % cu rezervă mică; ar fi depășită pentru un raport sub ≈ 0,59.`,
]);

h2('3.6 Dinamica vehiculului de referință (curs C1)');
p(`Calculul separat din etapa-calcul-1 aplică relațiile (1)–(50) din cursul C1 ${cite('C1')} pentru Mercedes-AMG GT 63, cu ipotezele cursului C1 (diferite de cele din P2): masa UE în ordine de mers M = ${f(C1i('M_calc'))} kg, C_{x} = ${f(C1i('C_x'), 2)}, S = ${f(C1i('A_f'), 2)} m², ρ = ${f(C1i('rho_aer'), 3)} kg/m³, f = ${f(C1i('f_r'), 3)}, µ = ${f(C1i('mu_us'), 2)} (asfalt uscat) / ${f(C1i('mu_perf'), 2)} (anvelope de performanță), r_{w} = ${f(C1i('r_w'), 4)} m, i_{g} = ${f(C1i('i_g'), 2)}, η = ${f(C1i('eta_t'), 2)}, δ = ${f(C1i('delta_m'), 0)}.`);
eq('F_{t} = ½·ρ·C_{x}·S·v^{2} + f·M·g·cos α + M·g·sin α + δ·M·a;  T_{w} = F_{t}·r_{w};  P_{w} = F_{t}·v;  P_{m} = P_{w}/η;  T_{m} = F_{t}·r_{w}/(i_{g}·η)');
eq('condiția de deplasare: F_{t} ≤ min(F_{t,drive}; µ·F_{z}),  F_{t,drive} = min(T_{m,max}·i_{g}·η/r_{w}; η·P/v),  F_{z} = M·g·cos α');
const vS1 = (C1 && C1.regimuri && C1.regimuri[0] && isNum(C1.regimuri[0][2]) ? C1.regimuri[0][2] : NaN) / 3.6;
const FraS1 = 0.5 * C1i('rho_aer') * C1i('C_x') * C1i('A_f') * vS1 * vS1, FfS1 = C1i('f_r') * C1i('M_calc') * C1i('g_acc');
eq(`Exemplu (S1, 300 km/h): F_{t} = ½·${f(C1i('rho_aer'), 3)}·${f(C1i('C_x'), 2)}·${f(C1i('A_f'), 2)}·${f(vS1, 2)}^{2} + ${f(C1i('f_r'), 3)}·${f(C1i('M_calc'))}·${f(C1i('g_acc'), 2)} = ${f(FraS1, 1)} + ${f(FfS1, 1)} = **${f(FraS1 + FfS1, 1)} N**`);
const REG = (C1 && C1.regimuri) || [];
const ind_ = t => String(t === null || t === undefined ? '' : t).replace(/([\p{L}])_([\p{L}\d]+)/gu, '$1_{$2}');
table('Regimurile caracteristice ale GT 63 (cursul C1)', ['Regim', 'v [km/h]', 'Pantă [%]', 'a [m/s²]', 'F_{t} [N]', 'T_{w} [N·m]', 'P_{m} [kW]', 'T_{m} [N·m]', 'µ necesar', 'Condiția (43)'],
  REG.map(r => [`${r[0]} – ${ind_(r[1])}`, f(r[2]), f(r[3]), f(r[4], 2), f(r[5]), f(r[6]), f(r[8], 1), f(r[9]), f(r[11], 2), String(r[12] || '—').toLowerCase()]),
  { widths: [2.6, 0.55, 0.55, 0.6, 0.75, 0.75, 0.7, 0.7, 0.6, 1.0], size: 15, note: 'Sursa: etapa-calcul-1/CCA_Calcul1_Dinamica_GT63.xlsx, foaia „Rezultate”.' });
const IND = (C1 && C1.indicatori) || [];
table('Indicatorii de performanță ai GT 63: model C1 față de datele oficiale', ['Indicator', 'Calculat', 'Oficial', 'Observație'],
  IND.map(r => [ind_(r[0]), f(r[1], isNum(r[1]) && r[1] < 20 ? 2 : 1), isNum(r[2]) ? f(r[2], r[2] < 20 ? 2 : 0) : (r[2] || '—'), ind_(r[3])]),
  { widths: [2.5, 0.8, 0.7, 2.6], align: ['l', 'c', 'c', 'l'], size: 16 });
p('Concluziile calculului C1 coincid cu cele din P2: viteza maximă de 300 km/h nu este limitată de putere (sunt necesari ≈ 226 kW, 43 % din puterea continuă), iar accelerarea 0–100 km/h în 2,4 s cere µ ≈ 1,19, deci este limitată de aderență, nu de acționare. Peste ≈ 99 km/h accelerarea devine limitată de putere.');
figure('etapa-calcul-1/fig_forte_tractiune.png', 'GT 63: caracteristica de tracțiune F(v) – forța disponibilă, limita de aderență și rezistențele (C1)', { maxW: 430 });
figure('etapa-calcul-1/fig_puteri.png', 'GT 63: puterea cerută motoarelor în funcție de viteză (C1)', { maxW: 430 });
figure('etapa-calcul-1/fig_accelerare.png', 'GT 63: accelerarea 0–200 km/h pentru µ = 0,85 și µ = 1,20 (C1)', { maxW: 430 });

// ------------------------------------------------------------------------ 4. Tema
h1('Definirea temei de proiect');
h2('4.1 Tema de proiect');
p(`Să se proiecteze un sistem de propulsie cu acționare electrică pentru vehiculul mediu din documentare (M = ${v(D, 'date.M', 0)} kg), cu ${v(T, 'N', 0)} mașini sincrone cu magneți permanenți (PMSM) ${get(MOT, 'nume') || 'YASA YM720'} dispuse ${get(MOT, 'dispunere') || '1 față + 2 spate'}, fiecare cu reductorul și invertorul propriu, alimentate dintr-un circuit intermediar de ${v(T, 'U_conv', 0)} V reglat de un convertor DC-DC bidirecțional dintr-o baterie Li-ion ${v(D, 'baterie.Ns', 0)}s${v(D, 'baterie.Np', 0)}p (suportul P4, slide 3) ${cite('P4')}. Mărimile mașinii provin din catalog ${cite('yasa')}. Curenții și tensiunile sunt mărimile de fază ale PMSM din modelul d-q (valori de vârf; RMS = vârf/√2): I = |i| = √(i_{d}^{2} + i_{q}^{2}), cu i_{q} = T/K_{t} ${cite('C3')}.`);
table('Tema: mașina electrică, reductorul și bateria', ['Mărime', 'Pe motor (catalog / model PMSM)', `Total (${v(T, 'N', 0)} motoare)`, 'Necesar pe motor', 'Cum s-a obținut'], [
  ['P_{n}', `${v(MO, 'P_n', 0, 1e-3)} kW`, `${f(n(MO, 'P_n') * n(T, 'N') / 1e3)} kW`, `${v(T, 'Pm_n_nec', 1, 1e-3)} kW la v_{max}`, `catalog (continuu); necesar P_{n}/N = ${v(T, 'P_nec_n', 1, 1e-3)}/${v(T, 'N', 0)}`],
  ['U_{n}', `U_{dc} = ${v(T, 'ME_U_dc', 0)} V; fază ≤ ${v(T, 'ME_V_m', 1)} V`, '–', '–', 'circuitul intermediar (DC-DC); V_{m} = k_{V}·U_{dc}/√3'],
  ['I_{n}', `${v(T, 'ME_I_n', 1)} A vârf (${v(T, 'ME_I_n_rms', 1)} A RMS)`, '–', `${v(T, 'Im_n_nec', 1)} A (i_{d} = ${v(T, 'id_n_nec', 0)} A)`, 'I_{n} = i_{q,n} = (M_{n} + cuplul pierderilor mecanice)/K_{t}; necesar: punctul v_{max}, cu slăbire de câmp'],
  ['n', `${v(MO, 'n_n', 0)} rot/min (n_{max} ${v(MO, 'n_max', 0)})`, '–', `${v(T, 'n_m_vmax', 0)} rot/min la v_{max}`, 'n_{n} = P_{n}/M_{n}'],
  ['M_{n}', `${v(MO, 'M_n', 0)} N·m`, `${f(n(MO, 'M_n') * n(T, 'N'))} N·m`, `${v(T, 'Mm_n_nec', 1)} N·m`, 'catalog (continuu)'],
  ['P_{max}', `${v(MO, 'P_max', 0, 1e-3)} kW`, `${f(n(MO, 'P_max') * n(T, 'N') / 1e3)} kW`, `${v(T, 'Pm_max_nec', 1, 1e-3)} kW`, `catalog (vârf ${v(MOT, 'durata_varf_s', 0)} s); necesar P_{max}/N`],
  ['I_{max}', `${v(T, 'ME_I_max', 1)} A vârf (${v(T, 'ME_I_max_rms', 1)} A RMS)`, '–', `${v(T, 'Im_max_nec', 1)} A (i_{d} = ${v(T, 'id_max_nec', 0)} A)`, `I_{max} = M_{max}/K_{t}; cu frecările, la viteza de colț: ${v(T, 'ME_I_max_harta', 1)} A`],
  ['M_{max}', `${v(MO, 'M_max', 0)} N·m`, `${f(n(MO, 'M_max') * n(T, 'N'))} N·m`, `${v(T, 'Mm_max_nec', 1)} N·m (față ${v(T, 'M_nec_fata', 0)})`, 'catalog (vârf); aderența pe punți'],
  ['Reductor i_{rd}', `${v(T, 'i_rd', 4)} (1:${v(T, 'k_rd', 2)})`, '–', '–', `n(v_{max}) = ${v(T, 'n_m_vmax', 0)} ≤ ${v(MO, 'n_max', 0)} rot/min`],
  ['Baterie W_{bat}', `necesar ${v(T, 'W_bat_nec', 2, 1 / 3.6e6)} kWh`, `instalat ${v(T, 'W_bat_inst', 2, 1 / 3.6e6)} kWh`, '–', `P3; ${v(D, 'baterie.Ns', 0)}s${v(D, 'baterie.Np', 0)}p P50B`],
], { widths: [0.9, 1.6, 1.0, 1.45, 2.05], align: ['l', 'c', 'c', 'c', 'l'], size: 16, note: `K_{t} = 1,5·p·ψ = ${v(PM, 'Kt', 2)} N·m/A (modelul PMSM, § 5.4). Curenții de fază ai celor ${v(T, 'N', 0)} motoare nu se adună: fiecare motor are invertorul lui.` });
p(`**Limita de putere a sistemului.** Bateria și DC-DC-ul sunt dimensionate pentru P_{max} din P2 (${v(T, 'P_nec_max', 1, 1e-3)} kW), nu pentru suma puterilor de vârf ale motoarelor; de aceea comanda limitează puterea fiecărui motor la P_{lim} = P_{max}/N = ${v(T, 'P_lim_motor', 1, 1e-3)} kW. Curentul de fază de vârf al PMSM este I_{max} = M_{max}/K_{t} = ${f(IMAX, 1)} A (amplitudine), atât în calcul, cât și în modelul Simscape.`);

h2('4.2 Cerințele vehiculului');
table('Cerințele vehiculului la roți', ['Regim', 'P_{r}', 'n_{r}', 'M_{r}', 'Observații'], [
  ['nominal (rulare cu v_{max})', `P_{rn} = ${v(T, 'P_rn', 1, 1e-3)} kW`, `n_{rn} = ${v(T, 'n_rn', 0)} rot/min`, `M_{rn} = ${v(T, 'M_rn', 1)} N·m`, `v_{max} = ${v(D, 'date.vmax', 1, 3.6)} km/h; P = M·Ω`],
  ['maxim', `P_{rmax} = ${v(T, 'P_rmax', 1, 1e-3)} kW (la 100 km/h, ${v(T, 'n_r_Va', 0)} rot/min)`, `n_{rmax} = ${v(T, 'n_rmax', 0)} rot/min (la v_{max})`, `M_{rmax} = ${v(T, 'M_rmax', 1)} N·m (aderență)`, 'P_{rmax} și M_{rmax} la accelerarea 0–100 km/h'],
], { widths: [1.3, 1.6, 1.3, 1.3, 1.6], align: ['l', 'c', 'c', 'c', 'l'], size: 17 });
p(`Repartiția cuplului pe punți ține cont de transferul de sarcină (h/L = 0,17): la accelerare f_{față} = 0,5 − (a/g)·(h/L) = ${v(T, 'f_fata', 3)}, deci motorul din față trebuie să dea ${v(T, 'M_nec_fata', 1)} N·m, iar fiecare motor spate ${v(T, 'M_nec_spate', 1)} N·m. La frânarea cu decelerația din P3 (a = ${v(T, 'a_fr', 2)} m/s²) f_{față} = ${v(T, 'f_fata_fr', 3)}: forța de frânare electrică maximă, limitată de cuplul motoarelor și de aderența fiecărei punți, este ${v(T, 'F_rec_max', 2, 1e-3)} kN (față ${v(T, 'F_fata_fr', 2, 1e-3)}, spate ${v(T, 'F_spate_fr', 2, 1e-3)}) față de ${v(T, 'F_fr_nec', 2, 1e-3)} kN necesari: mașinile preiau **${pct(T, 'cota_rec', 1)} %** (T_{rec} = ${v(T, 'T_rec_max', 1)} N·m/motor), restul îl preia frâna mecanică.`);

h2('4.3 Confirmarea temei');
table('Confirmările: mașina electrică, reductorul, bateria (P4)', ['Confirmare', 'Condiție', 'Valori', 'Rezultat'], [
  ['Mașina electrică – putere maximă', 'N·P_{max} ≥ P_{max} necesar', `${f(n(MO, 'P_max') * n(T, 'N') / 1e3)} ≥ ${v(T, 'P_nec_max', 1, 1e-3)} kW`, da(get(T, 'ok_P_max'))],
  ['Mașina electrică – putere nominală', 'N·P_{n} ≥ P_{n} necesar', `${f(n(MO, 'P_n') * n(T, 'N') / 1e3)} ≥ ${v(T, 'P_nec_n', 1, 1e-3)} kW`, da(get(T, 'ok_P_n'))],
  ['Mașina electrică – cuplu punte față', 'M_{max} ≥ f_{față}·M_{nec}', `${v(MO, 'M_max', 0)} ≥ ${v(T, 'M_nec_fata', 1)} N·m`, da(get(T, 'ok_M_fata'))],
  ['Mașina electrică – cuplu punte spate', 'M_{max} ≥ (1 − f_{față})·M_{nec}/2', `${v(MO, 'M_max', 0)} ≥ ${v(T, 'M_nec_spate', 1)} N·m`, da(get(T, 'ok_M_spate'))],
  ['Mașina electrică – tensiune', 'U_{dc,min} ≤ U_{conv} ≤ U_{dc,max}', `${v(MOT, 'U_dc_min_V', 0)} ≤ ${v(T, 'U_conv', 0)} ≤ ${v(MOT, 'U_dc_max_V', 0)} V`, da(get(T, 'ok_U')) + ' (fără rezervă)'],
  ['Reductor – turație', 'n_{max} ≥ n la v_{max}', `${v(MO, 'n_max', 0)} ≥ ${v(T, 'n_m_vmax', 0)} rot/min`, da(get(T, 'ok_n_max'))],
  ['Reductor – cuplu la roți', 'N·M_{max}·k_{rd}·η_{rd} ≥ M_{rmax}', `${v(T, 'M_roti_disp', 0)} ≥ ${v(T, 'M_rmax', 0)} N·m`, da(get(T, 'ok_M_roti'))],
  ['Frânare recuperativă', 'F_{recuperabilă} ≥ F_{necesară}', `${v(T, 'F_rec_max', 2, 1e-3)} față de ${v(T, 'F_fr_nec', 2, 1e-3)} kN`, `${da(get(T, 'ok_frana'))}: ${pct(T, 'cota_rec', 1)} % electric`],
  ['Baterie – energie', 'W_{instalat} ≥ W_{necesar}', `${v(T, 'W_bat_inst', 2, 1 / 3.6e6)} ≥ ${v(T, 'W_bat_nec', 2, 1 / 3.6e6)} kWh`, da(get(T, 'ok_W_bat'))],
  ['Baterie – curent celulă', 'I_{celulă}(P_{max}, U_{min}) ≤ 60 A', `${v(D, 'baterie.I_celula', 1)} A`, da(get(T, 'ok_I_cel'))],
  ['Baterie – putere', '60 A·N_{p}·U_{min}·η ≥ P_{max}', `${v(T, 'P_mec_disp', 0, 1e-3)} ≥ ${v(T, 'P_nec_max', 1, 1e-3)} kW`, da(get(T, 'ok_P_bat'))],
], { widths: [1.6, 1.9, 1.9, 1.2], align: ['l', 'l', 'c', 'c'], size: 16 });

h2('4.4 Alegerea componentelor reale');
p(`Componentele au fost alese din fișele tehnice ale producătorilor; valorile au fost verificate pe fișe sau pe paginile oficiale (notele de cercetare din depozit, decembrie 2026) ${cite('repo')}. Unde o valoare nu este publicată, ea este marcată ca ipoteză.`);
h3('4.4.1 Mașina electrică – YASA YM720');
table('Motorul YASA YM720: date de catalog și ipoteze', ['Mărime', 'Valoare', 'Tip / sursă'], [
  ['Tip', 'PMSM cu flux axial, topologie YASA (Yokeless And Segmented Armature): un stator fără jug, doi rotori', `catalog ${cite('yasa')}`],
  ['Putere de vârf / continuă', `${v(MOT, 'P_max_kW', 0)} kW (${v(MOT, 'durata_varf_s', 0)} s) / ${v(MOT, 'P_n_kW', 0)} kW`, 'confirmat'],
  ['Cuplu de vârf / continuu', `${v(MOT, 'M_max_Nm', 0)} N·m (${v(MOT, 'durata_varf_s', 0)} s) / ${v(MOT, 'M_n_Nm', 0)} N·m`, 'confirmat'],
  ['Turație maximă; tensiune', `${v(MOT, 'n_max_rpm', 0)} rot/min; sisteme de ${v(MOT, 'U_dc_min_V', 0)}–${v(MOT, 'U_dc_max_V', 0)} V`, 'confirmat'],
  ['Masă; dimensiuni; răcire', `${v(MOT, 'masa_kg', 0)} kg; Ø345 × 123 mm; ulei dielectric`, 'confirmat'],
  ['p, L_{d}, L_{q}, ψ, R_{s}, J', `p = ${v(P, 'pp', 0)}, L_{d} = L_{q} = ${v(P, 'Ld', 0, 1e6)} µH, ψ = ${v(P, 'psi', 3)} Wb, R_{s} = ${v(P, 'Rs', 1, 1e3)} mΩ (calculat), J = ${v(P, 'Jrot', 2)} kg·m²`, `**ipoteze** – nepublicate de YASA; comparabile cu EMRAX 348 ${cite('emrax')}`],
], { widths: [1.3, 3.0, 1.7], align: ['l', 'l', 'l'], size: 16 });
p(`YM720 este un produs real din catalogul YASA, dar **nu** este motorul din Mercedes-AMG GT 63: AMG folosește un motor YASA dezvoltat special, ale cărui date pe motor nu sunt publicate. YM720 este folosit ca înlocuitor public: media pe motor a puterii continue a GT 63 (530/3 ≈ 177 kW) este apropiată de cei 180 kW ai YM720. Configurația 3 × YM720 a fost aleasă dintre motoarele din catalog pentru că este singura care îndeplinește simultan puterea de vârf, puterea continuă și cuplul la roți pe fiecare punte.`);
h3('4.4.2 Bateria de tracțiune');
table('Celula Molicel INR-21700-P50B (fișa tehnică v1.1)', ['Parametru', 'Valoare din fișă', 'Observație'], [
  ['Capacitate tipică / minimă', `${v(CEL, 'Cap_Ah', 1)} Ah (18,0 Wh) / 4,85 Ah`, 'energia pachetului: 106,0 kWh tipic, 103,1 kWh minim'],
  ['Tensiune nominală / încărcare / descărcare', `${v(CEL, 'U_nom', 1)} / ${v(CEL, 'U_max', 1)} / ${v(CEL, 'U_min', 1)} V`, '–'],
  ['Curent de încărcare standard / maxim', '5 A (1C) / 25 A (limită 70 °C)', 'încărcare CC-CV la 4,2 V'],
  ['Descărcare continuă maximă', `${v(CEL, 'I_max_cont', 0)} A (limită 80 °C)`, 'curentul de impuls nu este specificat'],
  ['Rezistență internă', `${v(CEL, 'R_dc_mOhm', 1)} mΩ c.c. (50 % SOC); 6,5 mΩ c.a.`, 'valori tipice'],
  ['Masă; dimensiuni', `${v(CEL, 'm_kg', 0, 1e3)} g; Ø21,55 × 70,15 mm`, 'valori **maxime** din fișă'],
  ['Densitate de energie', '260 Wh/kg; 714 Wh/l', '–'],
], { widths: [1.8, 2.0, 2.2], align: ['l', 'c', 'l'], size: 16 });
p(`**Împărțirea în module: 19 × 10s31p.** Fiecare modul are 310 celule, 42,0 / 36,0 / 25,0 V (max./nom./min.), 5,58 kWh și ≈ 22 kg de celule; tensiunea maximă a modulului rămâne în clasa A de tensiune (≤ 60 V c.c.) din ISO 6469-3 ${cite('iso6469')}, deci modulele se pot manipula fără echipament de înaltă tensiune. Aceeași organizare (10s30p cu celule 21700) este folosită de Lucid Air. Varianta 10 × 19s31p ar avea 79,8 V pe modul (clasa B2) și două circuite de monitorizare pe modul.`);
p(`**BMS.** Un circuit de monitorizare Texas Instruments BQ79616-Q1 ${cite('bq79616')} pe modul (16 canale, din care 10 folosite; precizie ±1,5 mV; AEC-Q100 grad 1; până la ASIL D), deci 19 circuite într-un lanț izolat în inel, plus puntea de comunicație BQ79600 către microcontrolerul BMS. Echilibrarea este pasivă (240 mA), iar cele 8 intrări GPIO permit până la 8 termistoare NTC pe modul.`);
p(`**Răcirea.** Răcirea directă în ulei dielectric (ca la AMG) este cea mai potrivită, pentru că limita de 60 A a celulei este termică (80 °C).`);
h3('4.4.3 Protecțiile și comutația de înaltă tensiune');
table('Unitatea de deconectare a bateriei (BDU)', ['Funcție', 'Piesă aleasă', 'Date din fișa tehnică', 'Verificare'], [
  ['Contactoare principale (HV+ / HV−)', `Sensata Gigavac HX460 ${cite('hx460')}`, '1000 A la 85 °C, 1500 V c.c., întrerupere 2 × 2 700 A la 1000 V; 4,17 kg', 'TE EVC 500 este doar pentru 450 V c.c. – nepotrivit la 798 V'],
  ['Preîncărcare', `rezistor ≈ 50 Ω + releu ≥ 16 A / 1000 V ${cite('sdaa145')}`, 'exemplul TI: 800 V, 1000 µF, 150 ms → R ≤ 50 Ω, 16 A', `C_{dc} = ${v(DC, 'C', 2, 1e3)} mF: timp de preîncărcare proporțional`],
  ['Deconectare pirotehnică', `Autoliv PSS-5 1000V 2500J ${cite('pss5')}`, '500 A continuu (350 A la 105 °C), 1000 V c.c., declanșare < 2 ms, ≤ 320 g', `**sub curentul de vârf** (${f(IbatNom, 0)}–${v(DC, 'I_bat_max', 0)} A) – § 8.2`],
  ['Siguranța principală', `Mersen MEV100J500-4 / J600-4 ${cite('mersen')}`, '1000 V c.c., 500 / 600 A, rupere 20 kA', `scurtcircuitul pachetului ≈ ${f(n(D, 'baterie.U_nom') / Rp / 1e3, 1)} kA < 20 kA; curentul de vârf – § 8.2`],
  ['Senzor de curent', `Isabellenhütte IVT-S 1000 A ${cite('ivts')}`, '±0,4 % + offset, 3 canale de tensiune ±1000 V, CAN', 'LEM CAB 500 se saturează la ±530 A'],
], { widths: [1.3, 1.6, 2.1, 1.8], align: ['l', 'l', 'l', 'l'], size: 15 });
h3('4.4.4 Electronica de putere');
table('Componentele electronicii de putere', ['Bloc', 'Piesă', 'Date din fișa tehnică', 'Observație'], [
  ['Semipunte SiC (DC-DC, invertoare)', `${get(DC, 'modul') || 'Wolfspeed CAB760M12HM3'} ${cite('cab760')}`, `1200 V, ${v(CONV, 'dcdc.modul.I_D_A', 0)} A la T_{C} = 90 °C, R_{DS(on)} = ${v(CONV, 'dcdc.modul.R_DS_on_25_mOhm', 2)} mΩ la 25 °C, E_{on}/E_{off} = ${v(CONV, 'dcdc.modul.E_on_mJ', 1)}/${v(CONV, 'dcdc.modul.E_off_mJ', 1)} mJ`, 'energiile de comutație sunt date la **175 °C** (600 V, 760 A): calcul acoperitor'],
  ['Variantă auto pentru invertor', `Infineon FS01MR12A8MA2B ${cite('fs01')}`, 'HybridPACK Drive G2, punte trifazată SiC 1200 V / 500 A', 'capsula 62 mm HM este industrială'],
  ['Drivere de poartă', `Infineon 1EDI3035AS / TI UCC5880-Q1 ${cite('gate')}`, '20 A, CMTI 150 V/ns, izolație întărită', '26 drivere: 3 × 6 + 8 (DC-DC)'],
  ['Condensatoare circuit intermediar', `${get(CONV, 'dcdc.condensator.nume') || 'TDK B32778J0207K000'} ${cite('tdk')}`, `${v(CONV, 'dcdc.condensator.C_uF', 0)} µF, ${v(CONV, 'dcdc.condensator.U_V', 0)} V, ${v(CONV, 'dcdc.condensator.I_rms_A', 0)} A`, `alternativă auto: Vishay MKP1848H ${cite('vishay')}`],
  ['Senzori de curent de fază', `LEM HAH3DR 800/900 A ${cite('hah3')}`, 'trifazat, 3 % precizie globală, 50 kHz', `rezervă 20–35 % peste ${f(IMAX, 0)} A`],
  ['Încărcător de bord 22 kW', `Wolfspeed CRD-22AD12N (PFC) ${cite('crd22a')}`, '22 kW, 3 × 305–450 V c.a., ieșire 650–900 V c.c., 45 kHz, 98,5 %', `CRD-22DD12N dă 360–750 V ${cite('crd22d')}; referințe 800 V: REFU OBC 22K ${cite('refu')}`],
  ['DC-DC 800 V → 12 V', `Forvia HELLA HV DC/DC ${cite('hella')}`, 'intrare 340–850 V, bidirecțional, > 96 %', `sau BRUSA BSC6, 94,4 % ${cite('brusa')}`],
], { widths: [1.35, 1.65, 2.1, 1.7], align: ['l', 'l', 'l', 'l'], size: 15 });
h3('4.4.5 Reductorul');
p(`Raportul 1:${v(T, 'k_rd', 0)} rezultă din turația maximă a motorului ales (${v(MO, 'n_max', 0)} rot/min) și din v_{max}: la ${v(D, 'date.vmax', 1, 3.6)} km/h motorul are ${v(T, 'n_m_vmax', 0)} rot/min (rezervă ${f((1 - n(T, 'n_m_vmax') / n(MO, 'n_max')) * 100, 1)} %). Un singur etaj planetar simplu (soare – sateliți – coroană fixă, i = 1 + Z_{coroană}/Z_{soare}) realizează ușor 4:1. Randamentul η_{rd} = ${v(T, 'eta_rd', 2)} este cel al unui angrenaj la sarcină mare; un reductor complet (lagăre, etanșări, barbotare) are realist 0,97–0,98.`);

// ------------------------------------------------------------------------ 5. Schema bloc
h1('Schema bloc a acționării');
h2('5.1 Schema bloc și elementele ei');
figure('etapa3-tema-motor/figuri/p4_schema_bloc.png', 'Schema bloc a sistemului de propulsie (după suportul P4, slide 4)');
table('Elementele schemei bloc', ['Bloc din schema de curs', 'Realizare în proiect', 'Rol'], [
  ['Sistem de stocare a energiei', `baterie Li-ion ${v(D, 'baterie.Ns', 0)}s${v(D, 'baterie.Np', 0)}p Molicel P50B, ${v(D, 'baterie.U_min', 0)}–${v(D, 'baterie.U_max', 0)} V, ${v(D, 'baterie.W_real_kWh', 1)} kWh`, 'sursa de energie; primește energia recuperată'],
  ['Convertor DC-DC + regulator U_{conv}', `DC-DC bidirecțional cu ${v(DC, 'N_faze', 0)} faze intercalate, ${v(DC, 'f_s', 0, 1e-3)} kHz; PI tensiune → PI curent pe fază`, `menține U_{conv} = ${v(DC, 'U_dc', 0)} V: ridicător la tracțiune, coborâtor la frânare`],
  ['Invertor + regulator I_{mot} (în schema de curs: chopper / invertor)', `${v(T, 'N', 0)} invertoare trifazate SiC, ${v(INV, 'f_pwm', 0, 1e-3)} kHz, comandă vectorială (PI pe d și q)`, 'transformă c.c. în c.a. trifazat, reglează curentul (cuplul)'],
  ['Mașina electrică', `${v(T, 'N', 0)} × YASA YM720 (PMSM)`, 'conversia electromecanică, în ambele sensuri'],
  ['Reductor', `1/i_{rd} = ${v(T, 'k_rd', 2)}, η_{rd} = ${v(T, 'eta_rd', 2)}`, 'adaptează turația și cuplul la roți'],
  ['Roți, ciclu de viteză, regulator de viteză', 'ciclul P3 / FTP75; PI de viteză cu limitări (aderență, putere, T_{rec})', 'impune și urmărește viteza vehiculului'],
  ['Convertor de frânare recuperativă', 'același DC-DC, în regim coborâtor', 'returnează energia de frânare în baterie'],
  ['Convertor AC-DC încărcător + regulator I_{bat}', 'PFC trifazat 880 V + coborâtor cu histerezis, CC-CV', 'încarcă bateria din rețeaua 3 × 400 V'],
], { widths: [1.6, 2.6, 2.0], align: ['l', 'l', 'l'], size: 16 });
p(`Liniile continue din Figura ${capitol}.${nrFig} sunt fluxul de putere la tracțiune și comenzile, liniile întrerupte verzi fluxul la frânarea recuperativă, iar liniile punctate mărimile măsurate (tensiuni, curenți, viteză) folosite de regulatoare.`);

h2('5.2 Sistemele auxiliare');
bullets([
  `**Convertorul DC-DC de 12 V** alimentează consumatorii auxiliari (calculatoare, iluminare, pompe, ventilatoare, climatizare de 12 V). În modelul vehiculului: ${f(PV.Paux, 0)} W medii printr-un convertor de ${f(PV.eta_ldc * 100, 0)} % (ordinul de mărime al măsurătorilor INL, 310–640 W ${cite('inl')}); convertor real: HELLA HV DC/DC 800 V.`,
  `**Încărcătorul de bord de 22 kW**: redresor activ trifazat cu PFC (U_{PFC} = ${v(CHG, 'U_dc', 0)} V) urmat de un coborâtor cu reglarea curentului prin histerezis; încărcare CC (${v(CHG, 'I_CC', 2)} A) până la ${v(CHG, 'U_CV', 0)} V, apoi CV până la ${v(CHG, 'I_taiere', 2)} A.`,
  `**Frânarea recuperativă**: cuplul de frânare cerut de regulatorul de viteză este preluat de motoare până la T_{rec} = ${v(T, 'T_rec_max', 1)} N·m/motor și până la puterea maximă; restul revine frânei mecanice. Recuperarea este redusă lângă U_{max} și SOC = 1.`,
  '**Regulatoarele**: regulatorul de viteză (PI, ieșire cuplu), regulatoarele de curent i_{d}, i_{q} ale fiecărui invertor, regulatorul de tensiune U_{conv} și regulatoarele de curent pe fazele DC-DC-ului, regulatorul de curent / tensiune al încărcătorului (I_{bat}).',
  '**BMS și protecții**: monitorizarea celulelor, echilibrarea, contactoare, preîncărcare, siguranță, deconectare pirotehnică (§ 4.4.3).',
]);

h2('5.3 Calculul parametrilor convertoarelor');
h3('5.3.1 Convertorul DC-DC bidirecțional');
p(`Relațiile ridicătorului (notele TI SLVA372D ${cite('slva372')}): U_{dc} = U_{bat}/(1 − D), ΔI_{L} = U_{bat}·D/(L·f_{s}), C ≥ I_{dc}·D/(ΔU_{dc}·f_{s}); la recuperare aceeași semipunte lucrează coborâtor, U_{bat} = D_{c}·U_{dc}. Punctul de dimensionare: ${v(T, 'N', 0)} × ${v(DC, 'T_motor_Pmax', 1)} N·m la ${v(T, 'n_m_Va', 0)} rot/min (P_{max} la 100 km/h), η_{motor} = ${pct(DC, 'eta_motor_Pmax', 2)} %.`);
eq(`P_{dc} = N·P_{1,motor}/η_{inv} = **${v(DC, 'P_dc_max', 1, 1e-3)} kW**;  P_{bat} = P_{dc}/η_{DC-DC} = **${v(DC, 'P_bat_max', 1, 1e-3)} kW**`);
eq(`D = 1 − U_{bat}/U_{dc} = 1 − ${v(DC, 'U_bat_min', 0)}/${v(DC, 'U_dc', 0)} = **${v(DC, 'D_max', 4)}** (la U_{min});  D_{nom} = ${v(DC, 'D_nom', 3)};  trecere directă pentru U_{bat} > ${v(DC, 'U_trecere', 0)} V`);
eq(`I_{bat,max} = P_{bat}/U_{min} = **${v(DC, 'I_bat_max', 0)} A** = ${v(DC, 'N_faze', 0)} × ${v(DC, 'I_faza_max', 1)} A;  ΔI = 30 %·I_{fază} = ${v(DC, 'dI', 1)} A`);
eq(`L = U_{bat}·D/(ΔI·f_{s}) = ${v(DC, 'U_bat_ondulatie_max', 0)}·${v(DC, 'D_ondulatie_max', 4)}/(${v(DC, 'dI', 1)}·${v(DC, 'f_s', 0)}) = **${v(DC, 'L', 1, 1e6)} µH/fază**`);
eq(`C = I_{dc}·D_{max}/(ΔU·f_{s}) = ${v(DC, 'I_dc_max', 1)}·${v(DC, 'D_max', 4)}/(${v(DC, 'dU', 0)}·${v(DC, 'f_s', 0)}) = **${v(DC, 'C', 0, 1e6)} µF**`);
table('Dimensionarea DC-DC-ului bidirecțional', ['Mărime', 'Valoare', 'Relația / observații'], [
  ['Faze; frecvența de comutație', `${v(DC, 'N_faze', 0)}; ${v(DC, 'f_s', 0, 1e-3)} kHz`, `faze defazate cu T_{s}/4; Wolfspeed CRD-60DD12N lucrează la 78 kHz ${cite('crd60')}`],
  ['D ridicător / D_{c} coborâtor', `${v(DC, 'D_min_regl', 2)}…${v(DC, 'D_max', 4)} / ${v(DC, 'Dc_min', 3)}…${v(DC, 'Dc_max', 4)}`, 'D = 1 − U_{bat}/U_{dc};  D_{c} = U_{bat}/U_{dc}'],
  ['Curentul de vârf pe fază', `${v(DC, 'I_varf_faza', 1)} A`, 'I_{fază} + ΔI/2'],
  ['Bobina / condensatorul', `${v(DC, 'L', 1, 1e6)} µH / ${v(DC, 'C', 0, 1e6)} µF (9 × 200 µF)`, 'ΔI = 30 %, ΔU = 1 %'],
  ['Pierderi în tranzistoare la P_{max}', `${v(DC, 'P_pierderi', 2, 1e-3)} kW (η = ${pct(DC, 'eta_calc', 2)} %)`, `conducție ${v(DC, 'P_cond_faza', 0)} W + comutație ${v(DC, 'P_com_faza', 0)} W pe fază`],
  ['Verificarea modulului', `U: ${da(get(DC, 'ok_U_modul'))}; I: ${da(get(DC, 'ok_I_modul'))}`, 'U_{DS} = 1200 V ≥ U_{dc}/0,8; I_{vârf} ≤ 0,8·765 A'],
], { widths: [1.8, 1.8, 2.4], align: ['l', 'c', 'l'], size: 16 });
p(`Simularea cu comutație (pas 0,25 µs) la U_{bat} = 684 V confirmă calculul: la tracțiune (${v(DC, 'P_dc_max', 0, 1e-3)} kW) D = ${v(E4, 'dcdc_comutatie.tr.D_med', 4)} (teoretic ${v(E4, 'dcdc_comutatie.tr.D_teoretic', 4)}), ΔI pe fază ${v(E4, 'dcdc_comutatie.tr.dI_faza', 1)} A (formula ${v(E4, 'dcdc_comutatie.tr.dI_faza_teoretic', 1)} A), iar intercalarea reduce ondulația curentului bateriei la ${v(E4, 'dcdc_comutatie.tr.dI_bat', 1)} A; la recuperare I_{bat} = ${v(E4, 'dcdc_comutatie.rec.I_bat_med', 0)} A. La schimbările de sarcină cu pante de 2 ms U_{dc} rămâne între ${v(E4, 'dcdc_comutatie.U_dc_min', 1)} și ${v(E4, 'dcdc_comutatie.U_dc_max', 1)} V.`);
figure('etapa4-convertoare/figuri/p5_dcdc_comutatie.png', 'DC-DC bidirecțional cu comutație: tracțiune, recuperare și schimbări de sarcină', { maxH: 450 });
figure('etapa4-convertoare/figuri/p5_dcdc_intercalare.png', 'Intercalarea celor 4 faze: curenții de fază și curentul bateriei', { maxW: 520 });
h3('5.3.2 Invertorul trifazat al fiecărui PMSM');
p(`Fiecare motor are o punte trifazată cu trei semipunți SiC (câte un modul ${get(INV, 'modul') || 'CAB760M12HM3'} pe fază) ${cite('cab760')}, comandată vectorial cu modulație sinusoidală și injecție min-max (echivalentă cu SVPWM). Injecția ridică tensiunea de fază maximă în zona liniară de la U_{dc}/2 la U_{dc}/√3.`);
eq(`f_{e,max} = p·n_{max}/60 = ${v(INV, 'pp', 0)}·${v(MO, 'n_max', 0)}/60 = ${v(INV, 'f_e_max', 0)} Hz;  f_{PWM} = ${v(INV, 'n_esantioane', 0)}·f_{e,max} (rotunjit în sus la kHz) = **${v(INV, 'f_pwm', 0, 1e-3)} kHz**`);
eq(`V_{lin} = U_{dc}/√3 = ${v(INV, 'V_lin', 1)} V;  ΔI_{max} = **${v(INV, 'dI_max', 1)} A** vârf-vârf (la m = ${v(INV, 'm_dI_max', 3)}, L = ${v(INV, 'L', 0, 1e6)} µH);  formula semipunții U_{dc}/(8·L·f_{PWM}) = ${v(INV, 'dI_semipunte', 1)} A`);
eq(`P_{cond} = 3·R_{DS(on)}·I_{rms}^{2};  P_{com} = 3·f_{PWM}·(E_{on} + E_{off})·(U_{dc}/600 V)·(2/π·|i|/760 A);  la dimensionare: ${v(INV, `P_cond.${IDIM}`, 0)} + ${v(INV, `P_com.${IDIM}`, 0)} = **${v(INV, `P_inv.${IDIM}`, 0)} W**, η = **${pct(INV, `eta.${IDIM}`, 2)} %**`);
p(`Frecvența tipică a invertoarelor auto este 10 kHz ${cite('reiter')}. Cu p = ${v(INV, 'pp', 0)} perechi de poli, frecvența electrică la n_{max} este însă ${v(INV, 'f_e_max', 0)} Hz, iar comanda vectorială discretă are nevoie de cel puțin ${v(INV, 'n_esantioane', 0)} eșantioane pe perioada electrică: de aceea f_{PWM} = ${v(INV, 'f_pwm', 0, 1e-3)} kHz. Aceeași valoare este folosită în modelul Simscape (§ 6.2).`);
const INVR = (INV && Array.isArray(INV.nume)) ? INV.nume.map((nm, i) => [nm, f(INV.n[i]), f(INV.T[i], 1), f(INV.I_varf[i], 1), f(INV.I_rms[i], 1), f(INV.m[i], 3), f(INV.dI[i], 1), f(INV.P_cond[i]), f(INV.P_com[i]), f(INV.eta[i] * 100, 2)]) : [];
table('Invertorul trifazat în punctele de funcționare (modelul PMSM d-q)', ['Punct', 'n [rot/min]', 'T [N·m]', '|i| vârf [A]', 'I_{rms} [A]', 'm', 'ΔI [A]', 'P_{cond} [W]', 'P_{com} [W]', 'η [%]'], INVR,
  { widths: [2.3, 0.7, 0.6, 0.7, 0.7, 0.55, 0.6, 0.7, 0.7, 0.6], size: 15, boldRows: [IDIM], note: `Punctul „dimensionare” este P_{max} la 100 km/h, folosit și la DC-DC. Randamentul ipotezei din calcule este ${v(INV, 'eta_ipoteza', 3)}; calculul de aici nu include timpul mort, recuperarea diodei, driverele și conductoarele.` });
table('Verificarea modulului SiC al invertorului', ['Verificare', 'Valoare', 'Limită', 'Rezultat'], [
  ['Tensiunea', `U_{DS} = 1200 V`, `≥ U_{dc}/0,8 = ${f(n(INV, 'U_dc') / 0.8, 0)} V`, da(get(INV, 'ok_U_modul'))],
  ['Curentul la M_{max} (I_{FOC} + ΔI_{max}/2)', `${v(INV, 'I_varf_tranz_Mmax', 1)} A`, `≤ I_{D} = ${v(INV, 'I_D', 0)} A`, da(get(INV, 'ok_I_Mmax'))],
  ['Curentul la M_{max} cu rezervă', `${v(INV, 'I_varf_tranz_Mmax', 1)} A`, `≤ ${v(INV, 'rezerva', 1)}·I_{D} = ${f(n(INV, 'rezerva') * n(INV, 'I_D'), 0)} A`, da(get(INV, 'ok_I_Mmax_rezerva'))],
  ['Curentul la dimensionare cu rezervă', `${v(INV, 'I_varf_tranz_dim', 1)} A`, `≤ ${f(n(INV, 'rezerva') * n(INV, 'I_D'), 0)} A`, da(get(INV, 'ok_I_dim_rezerva'))],
], { widths: [2.2, 1.3, 1.6, 0.8], align: ['l', 'c', 'c', 'c'], size: 16 });
p(`La M_{max} (regim de vârf, cel mult ${v(MOT, 'durata_varf_s', 0)} s) curentul tranzistoarelor rămâne sub I_{D}, dar fără rezerva de 20 % folosită la DC-DC; pentru rezervă ar trebui două module în paralel pe fază. **Simularea cu comutație** (sarcina R-L-t.e.m. a PMSM pe fiecare fază, punctul de dimensionare, f_{e} = ${v(INVC, 'f_e', 1)} Hz, pas ${v(INVC, 'dt', 0, 1e9)} ns) confirmă calculul: I_{rms} = ${v(INVC, 'I_rms', 1)} A (calcul ${v(INVC, 'I_rms_teoretic', 1)} A), ΔI = ${v(INVC, 'dI_pp', 1)} A vârf-vârf (calcul ${v(INVC, 'dI_pp_teoretic', 1)} A), P_{cond} = ${v(INVC, 'P_cond', 0)} W și P_{com} = ${v(INVC, 'P_com', 0)} W (calcul ${v(INVC, 'P_cond_teoretic', 0)} W și ${v(INVC, 'P_com_teoretic', 0)} W).`);
figure('etapa4-convertoare/figuri/p5_invertor_comutatie.png', 'Invertorul trifazat cu comutație: curenții de fază, ondulația curentului și ondulația în funcție de indicele de modulație', { maxH: 520 });
h3('5.3.3 Încărcătorul CC-CV');
eq(`I_{CC} = P_{bat}/U_{CV} = η_{PFC}·η_{coborâtor}·P_{AC}/U_{CV} = ${v(CHG, 'P_bat', 0)}/${v(CHG, 'U_CV', 0)} = **${v(CHG, 'I_CC', 2)} A** (${v(CHG, 'C_rate', 3)}C, ${v(CHG, 'I_cel_CC', 3)} A/celulă)`);
eq(`D = U_{bat}/U_{PFC} = ${v(CHG, 'D_min', 3)}…${v(CHG, 'D_max', 3)};  f = U_{PFC}·D·(1 − D)/(h·L) ≤ 45 kHz → h = ${v(CHG, 'h', 2)} A, **L = ${v(CHG, 'L', 0, 1e6)} µH**`);
eq(`τ_{CV} = R_{bat}·C_{eq} = ${v(CHG, 'R_bat', 4)}·${v(CHG, 'C_eq', 0)} = ${v(CHG, 'tau_CV', 0)} s;  t_{CC} = ${v(CHG, 't_CC', 2, 1 / 3600)} h, t_{CV} = ${v(CHG, 't_CV', 1, 1 / 60)} min, total **${v(CHG, 't_total', 2, 1 / 3600)} h** (SOC ${pct(CHG, 'SOC0', 0)} → 100 %)`);
p(`Modelul mediu dă încărcarea completă în ${v(E4, 'incarcare_medie.t_total', 2, 1 / 3600)} h: din rețea ${v(E4, 'incarcare_medie.E_AC', 2, 1 / 3.6e6)} kWh, stocat ${v(E4, 'incarcare_medie.E_stocata', 2, 1 / 3.6e6)} kWh. Simularea cu comutație (timp scalat 1:10 000) trece din CC în CV la ${v(E4, 'incarcare_comutatie.t_CC', 2, 1e3)} ms și oprește încărcarea la ${v(E4, 'incarcare_comutatie.t_stop', 1, 1e3)} ms (model mediu: ${v(E4, 'incarcare_comutatie.t_stop_teoretic', 1, 1e3)} ms), cu frecvența de comutație ${v(E4, 'incarcare_comutatie.f_CC', 1, 1e-3)} kHz în CC (teoretic ${v(E4, 'incarcare_comutatie.f_CC_teoretic', 1, 1e-3)} kHz).`);
figure('etapa4-convertoare/figuri/p5_incarcare_cccv.png', 'Încărcarea CC-CV completă a bateriei (model mediu)', { maxH: 430 });
figure('etapa4-convertoare/figuri/p5_incarcator_comutatie.png', 'Încărcătorul cu comutație și reglare prin histerezis (timp scalat)', { maxW: 540 });

h2('5.4 Pierderile în lanțul de acționare');
p(`Pierderile apar în fiecare bloc al lanțului baterie → DC-DC → invertoare → motoare → reductoare → roți, la tracțiune și la recuperare (de două ori pe drumul energiei recuperate). Tabelul ${capitol}.${nrTab + 1} le rezumă; pierderile motorului sunt detaliate apoi cu modelul d-q al PMSM.`);
table('Unde intervin pierderi în lanțul de acționare și de ce fel', ['Bloc', 'Natura pierderilor', 'Valoare în proiect'], [
  ['Bateria', 'efect Joule în rezistența internă (R_{pachet} = N_{s}·R_{celulă}/N_{p})', `R = ${f(Rp * 1e3, 1)} mΩ; ${f(IbatNom * IbatNom * Rp / 1e3, 1)} kW la ${f(IbatNom, 0)} A (P_{max}, OCV = U_{nom})`],
  ['DC-DC', 'conducție (R_{DS(on)}·I^{2}) și comutație (f_{s}·(E_{on} + E_{off})) în SiC; pierderi în bobine', `${v(DC, 'P_pierderi', 2, 1e-3)} kW la P_{max} (tranzistoare); ipoteza η = ${v(CONV, 'dcdc.eta_dcdc_ipoteza', 2)}`],
  ['Invertoarele', 'conducție și comutație în SiC', `${v(INV, `P_inv.${IDIM}`, 0)} W/invertor la dimensionare (η = ${pct(INV, `eta.${IDIM}`, 2)} %, § 5.3.2); ipoteza din calcule η_{inv} = ${v(CONV, 'dcdc.eta_invertor', 3)}`],
  ['Motoarele', 'cupru (1,5·R_{s}·|i|^{2}), fier (histerezis ∝ Ω, curenți turbionari ∝ Ω^{2}, scalate cu fluxul statoric), mecanice (frecare ∝ Ω, ventilație ∝ Ω^{2})', `${v(MO, 'SP_n', 1, 1e-3)} kW/motor la punctul nominal; ${v(E3, 'incalzire.p3.SP', 0)} W/motor la 50 km/h`],
  ['Reductoarele', 'frecare în angrenaje și lagăre', `${pct(CST, 'pp', 0)} % din puterea transmisă`],
  ['Frâna mecanică', 'energia de frânare nerecuperată, disipată ca căldură', `${pct(S3, 'C.cota_fm', 1)} % din energia de frânare pe ciclul P3 scurtat`],
  ['Auxiliarele', 'consumul de 12 V și pierderile convertorului de 12 V', `${f(PV.Paux, 0)} W / ${f(PV.eta_ldc, 2)}`],
  ['Încărcătorul', 'PFC și coborâtor', `η = ${v(CONV, 'incarcator.eta_PFC', 3)}·${v(CONV, 'incarcator.eta_buck', 3)}`],
], { widths: [1.1, 2.8, 2.3], align: ['l', 'l', 'l'], size: 16 });

h3('Modelul PMSM al motorului');
p(`YM720 este o mașină sincronă cu magneți permanenți. Modelul folosește ecuațiile d-q (valori de vârf pe fază, ca în blocul PMSM din Simscape) ${cite('C3', 'mw')}. Fluxul magneților nu se poate reduce; peste viteza de bază invertorul îl compensează cu un curent i_{d} < 0, care nu produce cuplu, dar produce pierderi în cupru:`);
eq('v_{d} = R_{s}·i_{d} − ω_{e}·L_{q}·i_{q};  v_{q} = R_{s}·i_{q} + ω_{e}·(L_{d}·i_{d} + ψ);  ω_{e} = p·Ω;  T_{em} = 1,5·p·ψ·i_{q} = K_{t}·i_{q}  (L_{d} = L_{q})');
eq(`|v_{dq}| ≤ V_{m} = k_{V}·U_{dc}/√3 = ${v(PM, 'V_m', 1)} V;  |i| = √(i_{d}^{2} + i_{q}^{2}) ≤ I_{max} = ${v(PM, 'I_FOC', 1)} A`);
eq('P_{Cu} = 1,5·R_{s}·(i_{d}^{2} + i_{q}^{2});  P_{Fe} = (K_{H}·Ω + K_{F}·Ω^{2})·(ψ_{s}/ψ_{s,n})^{2};  P_{fv} = T_{m0}·Ω + F_{m}·Ω^{2};  η = T_{ax}·Ω/(T_{ax}·Ω + P_{Cu} + P_{Fe} + P_{fv})');
p(`**Calibrarea pierderilor.** Din punctul nominal de catalog și η_{n} = ${pct(MO, 'eta_n', 0)} % (ipoteză) pierderile nominale sunt ΣP_{n} = P_{n}·(1/η_{n} − 1) = ${v(MO, 'SP_n', 0)} W, împărțite ca în literatură ${cite('loss')}: cupru ${v(MO, 'P_Cu_n', 0)} W, fier ${v(MO, 'P_Fe_n', 0)} W, mecanice ${v(MO, 'P_fv_n', 0)} W. Coeficienții se obțin din aceste valori și din pierderile presupuse la n_{max}:`, { keepNext: true });
eq(`K_{H} = ${v(MO, 'K_H', 4)} N·m, K_{F} = ${fe(n(MO, 'K_F'), 4)} N·m·s;  T_{m0} = ${v(MO, 'T_m0', 4)} N·m, F_{m} = ${fe(n(MO, 'F_m'), 4)} N·m·s;  R_{s} = ${v(PM, 'Rs', 1, 1e3)} mΩ;  ψ_{s,n} = ${v(PM, 'psi_s_n', 2, 1e3)} mWb`);
table('Parametrii modelului PMSM și proveniența lor', ['Mărime', 'Valoare', 'Proveniență'], [
  ['P_{n}, M_{n}, P_{max}, M_{max}, n_{max}', `${v(MO, 'P_n', 0, 1e-3)} kW, ${v(MO, 'M_n', 0)} N·m, ${v(MO, 'P_max', 0, 1e-3)} kW, ${v(MO, 'M_max', 0)} N·m, ${v(MO, 'n_max', 0)} rot/min`, `catalog YM720 ${cite('yasa')}`],
  ['U_{dc}', `${v(PM, 'U_dc', 0)} V`, 'proiect (DC-DC, § 5.3.1)'],
  ['p, L_{d} = L_{q}, ψ', `${v(PM, 'pp', 0)}; ${v(PM, 'Ld', 0, 1e6)} µH; ${v(PM, 'psi', 3)} Wb`, `ipoteze: YASA nu publică aceste date; comparabile cu EMRAX 348 ${cite('emrax')}; aceleași în modelul Simscape`],
  ['k_{V}', `${v(PM, 'kV', 2)}`, 'ipoteză: rezerva de tensiune a comenzii vectoriale'],
  ['η_{n}; Cu / Fe / mecanice', `${pct(MO, 'eta_n', 0)} %; ${f(n(MO, 'P_Cu_n') / n(MO, 'SP_n') * 100, 0)} / ${f(n(MO, 'P_Fe_n') / n(MO, 'SP_n') * 100, 0)} / ${f(n(MO, 'P_fv_n') / n(MO, 'SP_n') * 100, 0)} %`, `ipoteze din literatură ${cite('loss')}`],
  ['K_{t}', `${v(PM, 'Kt', 3)} N·m/A`, 'calculat: 1,5·p·ψ'],
  ['R_{s}', `${v(PM, 'Rs', 2, 1e3)} mΩ`, 'calculat: 1,5·R_{s}·(M_{n}/K_{t})^{2} = P_{Cu,n}'],
  ['V_{m}; τ_{s} = L/R_{s}', `${v(PM, 'V_m', 1)} V; ${v(PM, 'tau_s', 2, 1e3)} ms`, 'calculat'],
], { widths: [1.8, 2.2, 2.6], align: ['l', 'l', 'l'], size: 16 });
p('Algoritmul se aplică fiecărui punct de funcționare și fiecărui punct al grilei de 120 × 120 (turație × cuplu):', { keepNext: true });
numbered([
  'i_{q} rezultă din cuplul la arbore plus cuplul pierderilor mecanice;',
  'dacă tensiunea cu i_{d} = 0 depășește V_{m}, i_{d} este rădăcina negativă cea mai apropiată de zero a ecuației |v_{dq}|^{2} = V_{m}^{2}, de gradul 2 în i_{d};',
  'se verifică limita de curent și anvelopa din catalog;',
  'se calculează pierderile și randamentul.',
]);
table('Diagrama de puteri a unui motor în punctele caracteristice (modelul PMSM)', ['Punct', 'n [rot/min]', 'T_{ax} [N·m]', 'i_{d} [A]', '|i| [A]', '|v| [V]', 'cos φ', 'P_{Cu} [kW]', 'P_{Fe} [kW]', 'P_{fv} [kW]', 'η [%]'],
  PCT.map(x => [x.nume, f(x.n), f(x.T, 1), f(x.id, 0), f(x.I, 1), f(x.U, 0), f(x.cos_phi, 3), f(x.P_Cu / 1e3, 2), f(x.P_Fe / 1e3, 2), f(x.P_fv / 1e3, 2), f(x.eta * 100, 2)]),
  { widths: [2.2, 0.7, 0.6, 0.6, 0.6, 0.55, 0.55, 0.6, 0.6, 0.6, 0.6], size: 15 });
figure('etapa3-tema-motor/figuri/c3_pierderi_pmsm.png', 'Pierderile unui motor în punctele caracteristice (cupru, fier, frecare + ventilație), modelul PMSM');
figure('etapa3-tema-motor/figuri/c3_harta_randament_pmsm.png', `Harta de randament a PMSM: η_{max} = ${pct(HP, 'eta_max', 2)} % la ${v(HP, 'n_eta_max', 0)} rot/min și ${v(HP, 'T_eta_max', 0)} N·m; η ≥ 95 % pe ${pct(HP, 'cota_95', 1)} % din domeniu`, { maxW: 500 });
figure('etapa3-tema-motor/figuri/c3_harta_pmsm_constructie.png', 'Pașii de calcul ai hărții: i_{d}, |i|, |v_{dq}|, P_{Cu}, P_{Fe} și factorul de putere cos φ');
p(`În punctul nominal modelul dă ${pct(PCT[0], 'eta', 2)} % față de cei ${pct(MO, 'eta_n', 0)} % impuși. Viteza de bază scade cu sarcina, de la ${v(HP, 'n_baza_T0', 0)} rot/min în gol la ${v(HP, 'n_baza_Tmax', 0)} rot/min la cuplul maxim; în hartă i_{d} coboară până la ${v(HP, 'id_min', 0)} A. La v_{max} curentul de slăbire (i_{d} = ${f(get(PCT[3], 'id'), 0)} A) produce ${f(get(PCT[3], 'P_Cu') / 1e3, 1)} kW pierderi în cupru, iar factorul de putere scade la ${f(get(PCT[3], 'cos_phi'), 2)}. La sarcină mică pierderile care nu depind de cuplu (fier și mecanice) domină: la 50 km/h fiecare din cele ${v(T, 'N', 0)} motoare dă ${f(get(PCT[5], 'T'), 1)} N·m cu η = ${f(get(PCT[5], 'eta') * 100, 1)} %, iar randamentul roți ↔ baterie la viteză constantă scade la ${v(S3, 'C.eta_pal_stabil', 3)}. Acesta este motivul optimizării din § 8.1. Rezultatul cel mai incert este zona de cuplu mic lângă n_{max}, pentru că depinde de raportul ψ/L_{d}, care este o ipoteză.`);

// ------------------------------------------------------------------------ 6. Simulare
h1('Simulare');
h2('6.1 Modelele MATLAB/Simulink');
p(`Acționarea este modelată în MATLAB R2023b cu Simulink, Simscape, Simscape Electrical și Powertrain Blockset ${cite('mw')}, numai cu blocuri native (fără blocuri MATLAB Function și fără mașina de curent continuu). Modelele se construiesc automat din scripturi (simulink/model_tractiune.m, model_vehicul.m), citesc aceleași fișiere JSON ca etapele de calcul și sunt verificate automat de GitHub Actions la fiecare modificare, care salvează rezultatele în simulink/rezultate.`);
table('Modelele de simulare', ['Model', 'Ce rezolvă', 'Pas / durată', 'Verificare automată'], [
  ['cca_tractiune_YM720 (comutație)', 'PWM real în 3 invertoare și 4 faze DC-DC, curenții de fază, ondulațiile, pornirea', `${v(P, 'Ts', 0, 1e6)} µs / ${v(P, 'stopPWM', 2)} s`, 'verifica_tractiune(\'pornire\')'],
  ['cca_tractiune_YM720_mediu (valori medii)', 'ciclul P3 scurtat cu frânare recuperativă; accelerare cu slăbire de câmp', `${v(P, 'TsMediu', 0, 1e6)} µs / ${v(P, 'stop', 2)} s`, '(\'ciclu\'), (\'slabire\')'],
  ['cca_incarcator_P50B', 'încărcătorul CC 26,75 A → CV 798 V → oprire la 1,55 A', `${v(P, 'Ts', 0, 1e6)} µs / 0,12 s`, '(\'incarcator\')'],
  ['cca_vehicul_YM720 (nivel de vehicul)', 'FTP75, accelerare și v_{max} pe pante 0–30 %, ciclul P3 complet (557 km)', `${f(PV.dt * 1e3, 0)} ms / până la ${f(n(D, 'p3.tf'), 0)} s`, 'verifica_vehicul(…)'],
  ['etapa 3 (MATLAB și Python, RK4)', 'modelul PMSM d-q (C3): bucla de curent a comenzii vectoriale, accelerarea cu slăbire de câmp, ansamblul pe ciclul P3 scurtat', `${f(n(IPM, 'simulare.A_dt') * 1e6, 0)} µs (A); ${f(n(IPM, 'simulare.B_dt') * 1e3, 0)} ms (B, C)`, 'MATLAB = Python; valori teoretice'],
], { widths: [1.8, 2.6, 1.0, 1.3], align: ['l', 'l', 'c', 'l'], size: 16 });
p('Două niveluri sunt necesare: modelul cu PMSM și comutație arată cum se obțin cuplul și curenții, dar simulează ≈ 460 de pași pe secundă de calcul; pentru minute sau ore de rulare (viteza maximă, pante, consum, autonomie) se folosește modelul la nivel de vehicul, care păstrează aceleași limite și pierderi, fără comutație.');

h2('6.2 Componentele modelului cu PMSM');
p('Lanțul de putere (Simscape): baterie → DC-DC 4 faze → condensatorul circuitului intermediar → 3 × invertor trifazat → 3 × PMSM → senzor de cuplu → inerția vehiculului și cuplul rezistent. Lanțul de comandă (Simulink): Drive Cycle Source → PI de viteză → limitarea cuplului → i_{q}* = T*/K_{t} → comanda vectorială → SVM → porțile invertoarelor.');
h3('Forțele rezistente și cuplul de sarcină');
p('Forțele din P2 sunt raportate la arborele motoarelor prin reductor și se aplică cu un bloc Ideal Torque Source:');
eq(`T_{rez} = µ_{f}·M·g·r/(k_{rd}·η_{rd}) + ½·ρ·S·C_{x}·(r/k_{rd})^{3}/η_{rd}·ω·|ω| + M·g·r/(k_{rd}·η_{rd})·sin α = ${v(P, 'roll', 2)} + ${fe(n(P, 'drag'), 3)}·ω·|ω| + ${v(P, 'Tpanta', 1)}·sin α  [N·m]`);
h3('Regulatorul de viteză');
p(`Referința de viteză vine din blocul Drive Cycle Source (profilul P3 scurtat: 0 → 50 km/h în ${v(P, 'ramp', 3)} s, palier ${v(P, 'hold', 0)} s, frânare, oprire; profilul este reglabil). Un PI discret de viteză (K_{p} = 2·ω_{n}·J, K_{i} = ω_{n}^{2}·J, ω_{n} = ${v(P, 'ww', 0)} rad/s) dă cuplul cerut.`);
h3('Integrarea frânării recuperative');
p(`Cuplul negativ cerut este limitat la T_{rec} = ${v(P, 'Tregen', 1)} N·m/motor și la puterea maximă; diferența dintre cuplul cerut și cel electric este semnalul frânei mecanice, adăugat la cuplul rezistent și afișat separat. Lângă U_{max} și SOC = 1 cuplul de recuperare se reduce, iar DC-DC-ul lucrează coborâtor și încarcă bateria.`);
h3('Protecția PMSM: limitele de cuplu, cercul de curent și slăbirea câmpului');
p(`Limitarea cuplului (MinMax, Divide, Saturation Dynamic): cuplul la aderență ${v(P, 'Tdrive', 1)} N·m/motor, puterea sistemului P = M·ω ≤ ${v(P, 'Pdrive', 1, 1e-3)} kW/motor, reducere lângă U_{min}/U_{max} și SOC 0/1. Peste viteza de bază comanda impune i_{d}* < 0 din limita de tensiune (k_{V} = ${v(P, 'kV', 2)}), iar curentul de fază este limitat la cercul |i| ≤ I_{max} = ${f(IMAX, 1)} A:`);
eq('ψ_{disp} = k_{V}·(U_{dc}/√3)/|ω_{e}|;   i_{d}* = min(0; (√(ψ_{disp}^{2} − (L_{q}·i_{q}*)^{2}) − ψ)/L_{d}) ∈ [−I_{max}; 0];   |i_{q}| ≤ √(I_{max}^{2} − i_{d}*^{2})');
p(`Sub viteza de bază ψ_{disp} > ψ, deci i_{d}* = 0. Fezabilitatea ipotezelor PMSM este verificată automat la construire: 700 N·m la viteza de colț de ${v(P, 'verificare.w_colt_rad_s', 0)} rad/s cer ${v(P, 'verificare.U_colt_V', 1)} V ≤ ${v(P, 'verificare.Umax_faza_V', 1)} V (= 800 V/√3), iar în gol, cu i_{d} = −I_{max}, mașina ar ajunge la ${v(P, 'verificare.n_max_atins_rpm', 0)} rot/min ≥ ${v(MOT, 'n_max_rpm', 0)} rot/min.`);
figure('etapa3-tema-motor/figuri/c3_caracteristici_pmsm.png', `Caracteristicile cuplu-turație ale PMSM pentru U_{dc} = ${(get(CAR, 'U_dc') || []).map(x => f(x, 0)).join(' / ')} V: viteza de bază la I_{max} este ${(get(CAR, 'n_b') || []).map(x => f(x, 0)).join(' / ')} rot/min (modelul d-q, etapa 3)`, { maxW: 520 });
h3('Stocarea energiei');
p(`Bateria este blocul Battery (Table-Based) din Simscape Electrical, cu curba OCV(SOC) a celulei P50B (curba de descărcare la 0,2C din fișă) × ${v(P, 'Ns', 0)} celule, capacitatea ${v(P, 'Ah', 0)} Ah și rezistența internă R = ${v(P, 'Rpack', 1, 1e3)} mΩ. Modelul la nivel de vehicul folosește blocul Datasheet Battery din Powertrain Blockset (ca în cursul C4 ${cite('C4')}) cu aceleași date pe celulă și N_{s} = ${v(P, 'Ns', 0)}, N_{p} = ${v(P, 'Np', 0)}.`);
const socT = Array.isArray(get(P, 'soc')) ? P.soc : [], ocvT = Array.isArray(get(P, 'ocv')) ? P.ocv : [];
table('Tabelul OCV(SOC) al pachetului folosit de blocul Battery (Table-Based)', ['SOC [%]', ...socT.map(x => f(x * 100, 0))], [['OCV [V]', ...ocvT.map(x => f(x, 0))]],
  { widths: [1.1, ...socT.map(() => 0.6)], size: 15 });
h3('Convertorul DC-DC');
p(`Patru faze, fiecare cu o bobină de ${v(P, 'Ldc', 1, 1e6)} µH și o semipunte (Ideal Semiconductor Switch + diodă, R_{on} = ${v(P, 'Ron', 2, 1e3)} mΩ) la ${v(P, 'fdc', 0, 1e-3)} kHz, purtătoarele defazate cu T/4; în varianta medie, Average-Value DC-DC Converter. Condensatorul circuitului intermediar are ${v(P, 'Cdc', 2, 1e3)} mF. Reglarea: PI de tensiune pe ${v(P, 'bus', 0)} V (ω = ${v(P, 'wbus', 0)} rad/s) → referința de curent pe fază → PI de curent pe fiecare fază (ω = ${v(P, 'wdc', 0)} rad/s) → factor de umplere → PWM Generator.`);
h3('PMSM cu comandă vectorială');
p(`Pentru fiecare motor: bloc PMSM (R_{s}, L_{d}, L_{q}, ψ, p, J), invertor Converter (Three-Phase) + Six-Pulse Gate Multiplexer la ${v(P, 'finv', 0, 1e-3)} kHz (varianta medie: Average-Value Voltage Source Converter), senzor Current Sensor (Three-Phase). Comanda vectorială: unghiul electric p·θ → Park Transform pe curenții măsurați → PI pe d și pe q (pas ${v(P, 'Ti', 0, 1e6)} µs) → decuplarea v_{d} = PI_{d} − ω_{e}·L_{q}·i_{q}, v_{q} = PI_{q} + ω_{e}·(L_{d}·i_{d} + ψ) → Inverse Park Transform → PWM Generator (Three-phase, Two-level) cu modulație vectorială (SVM) → cele 6 porți.`);
h3('Osciloscoapele');
p('Viteza de referință și reală; cuplurile cerut / electric limitat / măsurat (Ideal Torque Sensor) / frâna mecanică; tensiunile bateriei și circuitului intermediar; curentul bateriei; SOC; i_{q}*, i_{q}, i_{d} și curenții de fază ai motorului din față. Aceleași mărimi sunt salvate pentru verificarea automată.');

h2('6.3 Modelul la nivel de vehicul');
bullets([
  'Referința: Drive Cycle Source (FTP75), tabelul ciclului P3 complet sau „accelerare la maxim”.',
  `Șoferul: PI (K_{p} = ${f(PV.Kp, 1)}, K_{i} = ${f(PV.Ki, 1)}) cu ieșirea între −1 (frânare / generator) și +1 (motor), ca în cursul C4.`,
  'Forța la roți = comanda × min(cuplul la aderență, puterea sistemului/v, µ·M·g·cos α) × limita n_{max}; la frânare motoarele preiau cât permit T_{rec} și puterea, restul frâna mecanică.',
  `Vehiculul: M_{ech}·dv/dt = F_{motoare} + F_{frână} − F_{rulare} − F_{aer} − M·g·sin α, cu M_{ech} = M + N·J_{rot}·(k_{rd}/r)^{2} = ${f(n(D, 'date.M') + n(P, 'N') * n(P, 'Jrot') * (n(P, 'gear') / n(P, 'r')) ** 2, 1)} kg.`,
  `Motoarele: pierderile din tabelul 2-D cuplu × turație calculat cu harta PMSM (model d-q cu slăbire de câmp, § 5.4) → puterea electrică × randamentul invertor · DC-DC (${f(PV.eta_inv, 3)} · ${v(DC, 'eta_calc', 3)}) + ${f(PV.Paux, 0)} W auxiliare prin DC-DC 12 V (${f(PV.eta_ldc * 100, 0)} %).`,
  'Bateria: Datasheet Battery; SOC-ul blocului este comparat cu o numărare independentă a sarcinii (diferență de ordinul 10^{−14}).',
]);

h2('6.4 Parametrii de simulare');
table('Parametrii de simulare', ['Parametru', 'Valoare', 'Folosit în'], [
  ['Pasul fix – varianta cu comutație', `${v(P, 'Ts', 0, 1e6)} µs`, `PWM ${v(P, 'finv', 0, 1e-3)} kHz, curenții de fază`],
  ['Pasul fix – varianta cu valori medii', `${v(P, 'TsMediu', 0, 1e6)} µs`, 'ciclul P3 scurtat'],
  ['Perioada regulatoarelor de curent (d, q)', `${v(P, 'Ti', 0, 1e6)} µs`, 'comanda vectorială'],
  ['Perioada regulatoarelor DC-DC', `${v(P, 'Tdc', 0, 1e6)} µs`, 'PI tensiune / curent pe fază'],
  ['Frecvențele PWM: invertor / DC-DC / încărcător (max.)', `${v(P, 'finv', 0, 1e-3)} / ${v(P, 'fdc', 0, 1e-3)} / ${v(P, 'chargeFreq', 0, 1e-3)} kHz`, '–'],
  ['Durata: pornire PWM / ciclu P3 scurtat', `${v(P, 'stopPWM', 2)} s / ${v(P, 'stop', 3)} s`, '–'],
  ['Profilul ciclului P3 scurtat [s; km/h]', (get(P, 'profil') || []).map(r => `(${f(r[0], 2)}; ${f(r[1], 0)})`).join(' '), 'Drive Cycle Source'],
  ['SOC inițial: modelul PMSM / vehicul / încărcător', `${pct(P, 'soc0', 0)} % / ${f(PV.soc0 * 100, 0)} % / ${pct(P, 'chargeSOC', 0)} %`, '–'],
  ['Pasul modelului de vehicul / temperatura bateriei', `${f(PV.dt * 1e3, 0)} ms / ${f(PV.Tbat - 273.15, 0)} °C`, 'cicluri lungi'],
  ['Panta drumului', `${v(P, 'panta', 0)} % (implicit); 0–30 % în studiul de performanță`, 'p.panta, pv.panta'],
], { widths: [2.3, 2.3, 1.6], align: ['l', 'c', 'l'], size: 16 });

h2('6.5 Parametrii componentelor – exemple de calcul');
p(`**Rezistența de fază R_{s}** se calculează din pierderile în cupru ale calibrării (${f(n(MO, 'P_Cu_n') / n(MO, 'SP_n') * 100, 0)} % din pierderile nominale, § 5.4): la punctul nominal pierderile sunt P_{n}·(1/η_{n} − 1), iar i_{q,n} = M_{n}/K_{t}:`, { keepNext: true });
eq(`K_{t} = 1,5·p·ψ = 1,5·${v(P, 'pp', 0)}·${v(P, 'psi', 3)} = **${v(P, 'Kt', 3)} N·m/A**;  i_{q,n} = ${v(MO, 'M_n', 0)}/${v(P, 'Kt', 2)} = ${f(n(MO, 'M_n') / n(P, 'Kt'), 1)} A`);
eq(`P_{Cu,n} = ${f(n(MO, 'P_Cu_n') / n(MO, 'SP_n'), 2)}·${v(MO, 'P_n', 0)}·(1/${v(MO, 'eta_n', 2)} − 1) = ${v(MO, 'P_Cu_n', 0)} W = 1,5·R_{s}·i_{q,n}^{2}  ⇒  R_{s} = ${v(MO, 'P_Cu_n', 0)}/(1,5·${f(n(MO, 'M_n') / n(P, 'Kt'), 1)}^{2}) = **${v(P, 'Rs', 1, 1e3)} mΩ**`);
eq(`I_{max} = M_{max}/K_{t} = ${v(P, 'Tpeak', 0)}/${v(P, 'Kt', 2)} = **${f(IMAX, 1)} A**`);
p('**Regulatoarele de curent** sunt acordate prin compensare pol-zero (constanta electrică L/R_{s} este anulată de zeroul PI-ului), cu banda ω_{i} = 2π·500 rad/s:', { keepNext: true });
eq(`K_{p} = L·ω_{i} = ${v(P, 'Ld', 0, 1e6)}·10^{−6}·${v(P, 'wi', 1)} = **${f(n(P, 'Ld') * n(P, 'wi'), 4)} V/A**;  K_{i} = R_{s}·ω_{i} = ${v(P, 'Rs', 4)}·${v(P, 'wi', 1)} = **${f(n(P, 'Rs') * n(P, 'wi'), 2)} V/(A·s)**`);
p('**Inerția raportată la arbore** și **regulatorul de viteză** (poli dubli la −ω_{n}):', { keepNext: true });
eq(`J_{veh} = M·(r/k_{rd})^{2} = ${v(D, 'date.M', 1)}·(${v(P, 'r', 2)}/${v(P, 'gear', 0)})^{2} = **${v(P, 'Jveh', 2)} kg·m²**;  J = J_{veh}/N + J_{rotor} = ${f(n(P, 'Jveh') / n(P, 'N'), 3)} + ${v(P, 'Jrot', 2)} = **${f(n(P, 'Jveh') / n(P, 'N') + n(P, 'Jrot'), 3)} kg·m²**`);
const Jm = n(P, 'Jveh') / n(P, 'N') + n(P, 'Jrot');
eq(`K_{p,ω} = 2·ω_{n}·J = 2·${v(P, 'ww', 0)}·${f(Jm, 3)} = **${f(2 * n(P, 'ww') * Jm, 1)} N·m·s**;  K_{i,ω} = ω_{n}^{2}·J = **${f(n(P, 'ww') ** 2 * Jm, 0)} N·m**`);
p('**Limitele de cuplu pe motor** (din P2/P4):', { keepNext: true });
eq(`T_{drive} = µ_{a}·M·g·r/(N·k_{rd}·η_{rd}) = ${v(D, 'p2.Fa', 1)}·${v(P, 'r', 2)}/(${v(P, 'N', 0)}·${v(P, 'gear', 0)}·${v(T, 'eta_rd', 2)}) = **${v(P, 'Tdrive', 1)} N·m**;  P_{drive} = P_{max}/N = **${v(P, 'Pdrive', 1, 1e-3)} kW**`);
p('**Bateria:**', { keepNext: true });
eq(`R_{pachet} = N_{s}·R_{celulă}/N_{p} = ${v(P, 'Ns', 0)}·${v(CEL, 'R_dc_mOhm', 1)}/${v(P, 'Np', 0)} = **${v(P, 'Rpack', 2, 1e3)} mΩ**;  C = N_{p}·C_{celulă} = **${v(P, 'Ah', 0)} Ah**;  I_{descărcare,max} = ${v(P, 'Idis', 0)} A, I_{încărcare,max} = ${v(P, 'Ichg', 0)} A`);
if (notaParametri) p(notaParametri);
table('Parametrii componentelor în modelele Simulink (simulink/rezultate/parametri_tractiune.json)', ['Componentă', 'Parametri', 'Proveniență'], [
  ['PMSM YM720 (× 3)', `p = ${v(P, 'pp', 0)}; L_{d} = L_{q} = ${v(P, 'Ld', 0, 1e6)} µH; ψ = ${v(P, 'psi', 3)} Wb; R_{s} = ${v(P, 'Rs', 1, 1e3)} mΩ; J = ${v(P, 'Jrot', 2)} kg·m²; ${v(P, 'Trated', 0)}/${v(P, 'Tpeak', 0)} N·m`, 'catalog + ipoteze verificate; R_{s} calculat'],
  ['Comanda vectorială', `K_{t} = ${v(P, 'Kt', 2)} N·m/A; I_{max} = ${f(IMAX, 1)} A; k_{V} = ${v(P, 'kV', 2)}; ω_{i} = ${v(P, 'wi', 0)} rad/s`, 'calcul (§ 6.5)'],
  ['Limite de cuplu', `T_{drive} = ${v(P, 'Tdrive', 1)} N·m; P_{drive} = ${v(P, 'Pdrive', 1, 1e-3)} kW; T_{rec} = ${v(P, 'Tregen', 1)} N·m`, 'P2, P4'],
  ['Vehicul pe arbore', `J_{veh} = ${v(P, 'Jveh', 2)} kg·m²; rulare ${v(P, 'roll', 2)} N·m; aer ${fe(n(P, 'drag'), 3)}·ω|ω| N·m; reductor ${v(P, 'gear', 0)}:1, r = ${v(P, 'r', 2)} m`, 'P2'],
  ['Baterie', `${v(P, 'Ns', 0)}s${v(P, 'Np', 0)}p, ${v(P, 'Ah', 0)} Ah, ${v(P, 'Umin', 0)}–${v(P, 'Umax', 0)} V (${v(P, 'Unom', 0)} V), R = ${v(P, 'Rpack', 1, 1e3)} mΩ`, 'P3, fișa P50B'],
  ['DC-DC', `${v(P, 'nleg', 0)} faze; L = ${v(P, 'Ldc', 1, 1e6)} µH; C = ${v(P, 'Cdc', 2, 1e3)} mF; ${v(P, 'fdc', 0, 1e-3)} kHz; R_{on} = ${v(P, 'Ron', 2, 1e3)} mΩ; U_{dc} = ${v(P, 'bus', 0)} V`, 'P5'],
  ['Încărcător', `U_{PFC} = ${v(P, 'chargeBus', 0)} V; L = ${v(P, 'chargeL', 0, 1e6)} µH; CC ${v(P, 'chargeCC', 2)} A; CV ${v(P, 'chargeCV', 0)} V; tăiere ${v(P, 'chargeCut', 2)} A`, 'P6'],
], { widths: [1.3, 3.5, 1.4], align: ['l', 'l', 'l'], size: 16 });

// ------------------------------------------------------------------------ 7. Rezultate
h1('Prezentarea rezultatelor obținute');
p(`Rezultatele simulărilor sunt cele măsurate de GitHub Actions în MATLAB R2023b (fișierele simulink/rezultate/*.json și figurile exportate). Valorile marcate „—” lipsesc din fișierele de rezultate.${verificareSim}${notaParametri ? ' ' + notaParametri.replace('Parametrii din acest tabel sunt cei', 'Parametrii modelelor sunt cei') : ''}`);
h2('7.1 Urmărirea vitezei impuse');
p(`Pe ciclul P3 scurtat (modelul cu PMSM, valori medii) vehiculul atinge ${v(CICLU, 'vmax_kmh', 2)} km/h (referință 50 km/h) și se oprește la ${v(CICLU, 'vfinal_kmh', 2)} km/h; eroarea maximă de viteză este ${v(CICLU, 'verror_kmh', 2)} km/h. Eroarea apare la accelerare și la frânare: accelerația P3 este chiar limita de aderență, deci regulatorul de viteză lucrează la limita de cuplu (${v(P, 'Tdrive', 1)} N·m/motor) și nu poate recupera întârzierea față de rampa de referință; nu este o problemă de acordare. Pe FTP75 (modelul de vehicul) eroarea maximă este ${v(FTP, 'eroare_max_kmh', 2)} km/h, iar pe ciclul P3 complet ${v(VA, 'eroare_max_kmh', 3)} km/h.`);
figure('simulink/rezultate/pmsm_ciclu.png', 'Ciclul P3 scurtat cu frânare recuperativă (modelul PMSM): viteza, tensiunile, curentul pe celulă, cuplurile, curenții i_{d}, i_{q}', { maxH: 680 });

h2('7.2 Semnale de comandă și mărimi fizice');
p(`**Pornirea cu PWM real** (modelul cu comutație, ${v(PORN, 'durata_s', 2)} s, pas ${v(PORN, 'Ts_s', 0, 1e6)} µs): i_{q} urmărește referința (${v(PORN, 'iq_A', 1)} A față de ${v(PORN, 'iq_ref_A', 1)} A), i_{d} rămâne ≈ 0 (${v(PORN, 'id_A', 2)} A), iar cuplul măsurat pe arbore este ${v(PORN, 'T_masurat_Nm', 1)} N·m față de ${v(PORN, 'T_electric_Nm', 1)} N·m comandat (diferența este cuplul de accelerare al rotorului). Tensiunea circuitului intermediar rămâne între ${v(PORN, 'Udc_min_V', 1)} și ${v(PORN, 'Udc_max_V', 1)} V, cu PWM de ${v(PORN, 'f_PWM_invertor_Hz', 0, 1e-3)} kHz la invertoare și ${v(PORN, 'f_PWM_dcdc_Hz', 0, 1e-3)} kHz la DC-DC.`);
figure('simulink/rezultate/pmsm_pornire_pwm.png', `Pornirea cu PWM de ${v(PORN, 'f_PWM_invertor_Hz', 0, 1e-3)} kHz: curenții de fază (ultimele 20 ms), i_{d}, i_{q} și tensiunile${get(SCI, 'figura_pornire_titlu_vechi') ? `. Titlul din imagine („PWM 10 kHz”) era scris fix în scriptul vechi și este greșit; rularea a folosit ${v(PORN, 'f_PWM_invertor_Hz', 0, 1e-3)} kHz (pmsm_pornire.json), iar figura se reface la următoarea rulare CI` : ''}`, { maxH: 560 });
table('Mărimile fizice pe componente – modelul PMSM', ['Componentă', 'Mărime', 'Valoare simulată', 'Limită / calcul'], [
  ['Circuit intermediar', 'U_{dc} pe ciclul P3', `${v(CICLU, 'Udc_range_V.0', 1)} … ${v(CICLU, 'Udc_range_V.1', 1)} V`, `${v(P, 'bus', 0)} V (vârfurile apar la începutul frânării)`],
  ['Baterie', 'U_{bat} pe ciclul P3', `${v(CICLU, 'Ubat_range_V.0', 1)} … ${v(CICLU, 'Ubat_range_V.1', 1)} V`, `${v(P, 'Umin', 0)}–${v(P, 'Umax', 0)} V`],
  ['Celulă', 'curentul pe celulă', `${v(CICLU, 'Icel_range_A.0', 1)} … ${v(CICLU, 'Icel_range_A.1', 1)} A`, `≤ ${v(CEL, 'I_max_cont', 0)} A`],
  ['Baterie', 'SOC inițial → final', `${pct(CICLU, 'soc_initial', 2)} % → ${pct(CICLU, 'soc_final', 3)} %`, `eroare SOC față de numărarea sarcinii ${fe(n(CICLU, 'soc_coulomb_error'), 1)}`],
  ['Motor față', 'i_{q} / i_{d} la pornire', `${v(PORN, 'iq_A', 1)} / ${v(PORN, 'id_A', 2)} A`, `i_{q}* = ${v(PORN, 'iq_ref_A', 1)} A; i_{d}* = 0`],
  ['Motor față', 'viteza la 0,1 s', `${v(PORN, 'omega_final_rad_s', 2)} rad/s`, '–'],
  ['Baterie', 'curentul mediu la pornire', `${v(PORN, 'Ibat_medie_A', 1)} A`, '–'],
  ['Încărcător', 'curentul în CC (la U = ' + v(INC, 'U_CC_V', 1) + ' V)', `${v(INC, 'I_CC_A', 2)} A`, `${v(INC, 'I_CC_ref_A', 2)} A`],
  ['Încărcător', 'CV pornind de la SOC = ' + pct(INC, 'CV.0.SOC0', 2) + ' %', `${v(INC, 'CV.0.U_V', 2)} V, ${v(INC, 'CV.0.I_A', 2)} A`, `${v(INC, 'U_CV_ref_V', 0)} V`],
  ['Încărcător', 'oprire pornind de la SOC = ' + pct(INC, 'CV.1.SOC0', 3) + ' %', `${v(INC, 'CV.1.U_V', 2)} V, ${fe(n(INC, 'CV.1.I_A'), 1)} A, oprit: ${get(INC, 'CV.1.terminat') === 1 ? 'DA' : get(INC, 'CV.1.terminat') === 0 ? 'NU' : '—'}`, `tăiere sub ${v(INC, 'I_taiere_ref_A', 2)} A`],
], { widths: [1.2, 1.9, 1.8, 1.9], align: ['l', 'l', 'c', 'l'], size: 16 });
p(`**Slăbirea câmpului** (testul verifica_tractiune('slabire'): modelul cu valori medii urmărește o rampă de referință 0 → 220 km/h în 12 s, mai rapidă decât poate vehiculul). Starea testului: ${FW.text}.${SLAB ? '' : ' Fișierul simulink/rezultate/pmsm_slabire_camp.json lipsește, de aceea nu se prezintă valori.'}${SLAB ? ` Testul acoperă numai începutul zonei de slăbire: până la ${v(SLAB, 'v_max_kmh', 1)} km/h (≈ ${f(n(SLAB, 'v_max_kmh') / 3.6 / n(P, 'r') * n(P, 'gear') * 30 / Math.PI, 0)} rot/min), cu i_{d} ≥ ${v(SLAB, 'id_min_A', 0)} A. Slăbirea adâncă, până la v_{max} (i_{d} = ${v(E3, 'puncte.3.id', 0)} A) și n_{max} (i_{d} = ${v(E3, 'puncte.2.id', 0)} A), este verificată numai cu modelul d-q cvasistatic al etapei 3 și prin harta folosită de modelul de vehicul.` : ''}${SLAB && n(SLAB, 'Udc_max_V') > n(MOT, 'U_dc_max_V') ? ` Magistrala urcă în acest test până la ${v(SLAB, 'Udc_max_V', 0)} V, cu ${f((n(SLAB, 'Udc_max_V') / n(MOT, 'U_dc_max_V') - 1) * 100, 1)} % peste tensiunea maximă a motoarelor (${v(MOT, 'U_dc_max_V', 0)} V): criteriul testului (±12 %) este îndeplinit, dar vârful este în afara domeniului motorului; modulul SiC rămâne sub ${f(n(INV, 'rezerva') * n(CONV, 'dcdc.modul.U_DS_V'), 0)} V. Remedii: o buclă de tensiune DC-DC mai rapidă sau limitarea puterii recuperate.` : ''}`);
if (SLAB && FW.ok) {
  table('Slăbirea câmpului – rezultatele testului', ['Mărime', 'Valoare', 'Criteriul testului'], [
    ['Viteza maximă atinsă', `${v(SLAB, 'v_max_kmh', 1)} km/h`, '> 205 km/h'],
    ['Curentul i_{d} minim', `${v(SLAB, 'id_min_A', 0)} A`, '< −30 A (slăbirea câmpului este activă)'],
    ['Curentul de fază maxim |i|', `${v(SLAB, 'i_max_A', 0)} A`, `< 1,05·I_{max} = ${f(1.05 * n(SLAB, 'Imax_A'), 0)} A`],
    ['Tensiunea circuitului intermediar', `${v(SLAB, 'Udc_min_V', 0)} … ${v(SLAB, 'Udc_max_V', 0)} V`, `0,88…1,12·${v(P, 'bus', 0)} V`],
  ], { widths: [2, 1.4, 2.2], align: ['l', 'c', 'l'], size: 16, note: `Timpii 0–100 km/h (${v(SLAB, 't_0_100_s', 2)} s) și 0–200 km/h (${v(SLAB, 't_0_200_s', 2)} s) din acest test urmează rampa referinței; ei nu sunt performanța vehiculului, care este în § 7.4.` });
  figure('simulink/rezultate/pmsm_slabire_camp.png', 'Testul de slăbire a câmpului: viteza, curenții i_{d}, i_{q}, |i| și tensiunea circuitului intermediar', { maxH: 560 });
} else if (SLAB) {
  p('Rezultatele acestui test nu se prezintă ca rezultate de proiect până când testul nu trece în GitHub Actions; comportamentul cerut este i_{d} < 0 peste viteza de bază, cu |i| ≤ ' + f(IMAX, 0) + ' A și U_{dc} în banda de ±12 %.');
}

h2('7.3 Consumul de energie și autonomia');
p(`**Ciclul P3 scurtat (modelul PMSM):** din baterie se iau ${v(CICLU, 'E_discharge_Wh', 1)} Wh și se returnează ${v(CICLU, 'E_charge_Wh', 1)} Wh, din care ${v(CICLU, 'charge_during_braking_Wh', 1)} Wh la frânare (energia recuperată netă). Modelul PMSM din etapa 3 (simularea C) dă pe același tip de ciclu randamentul roți ↔ baterie ${v(S3, 'C.eta_acc', 3)} la accelerare, ${v(S3, 'C.eta_pal_stabil', 3)} la palier și ${v(S3, 'C.eta_rec', 3)} la recuperare.`);
table('Consumul de energie pe cicluri (modelul la nivel de vehicul)', ['Mărime', 'FTP75', 'P3 complet, 3 motoare cuplate', 'P3 complet, un motor activ'], [
  ['Distanța [km]', v(FTP, 'distanta_km', 2), v(VA, 'distanta_km', 1), v(UNM, 'distanta_km', 1)],
  ['Energia netă din baterie [kWh]', v(FTP, 'energie_kWh', 3), v(VA, 'energie_kWh', 2), v(UNM, 'energie_kWh', 2)],
  ['Energia recuperată [kWh] / [%]', `${v(FTP, 'energie_recuperata_kWh', 3)} / ${v(FTP, 'recuperare_pct', 1)}`, `${v(VA, 'energie_recuperata_kWh', 1)} / ${v(VA, 'recuperare_pct', 0)}`, `${v(UNM, 'energie_recuperata_kWh', 1)} / ${v(UNM, 'recuperare_pct', 0)}`],
  ['**Consumul [Wh/km]**', `**${v(FTP, 'consum_Wh_km', 1)}**`, `**${v(VA, 'consum_Wh_km', 1)}**`, `**${v(UNM, 'consum_Wh_km', 1)}**`],
  ['Eroarea maximă de viteză [km/h]', v(FTP, 'eroare_max_kmh', 2), v(VA, 'eroare_max_kmh', 3), v(UNM, 'eroare_max_kmh', 3)],
  ['SOC final [%]', pct(FTP, 'soc_final', 1), pct(VA, 'soc_final', 1), pct(UNM, 'soc_final', 1)],
  ['**Energia rămasă în baterie [%]** (cerința P3: ≥ 30 %)', '–', `**${f(REZ3, 1)}**`, `**${f(REZ1, 1)}**`],
  ['Autonomia estimată [km]', v(FTP, 'autonomie_estimata_km', 0), v(VA, 'autonomie_estimata_km', 0), v(UNM, 'autonomie_estimata_km', 0)],
], { widths: [2.0, 1.2, 1.5, 1.5], align: ['l', 'c', 'c', 'c'], size: 16, note: `Autonomia estimată = energia utilă (${v(VA, 'energie_utila_kWh', 1)} kWh) / consum. FTP75 pornește de la SOC = ${f(PV.soc0 * 100, 0)} %; ciclul P3 complet de la SOC = 100 %. Pe ciclul P3 (viteză constantă) nu există recuperare. Consumul WLTP al GT 63: ${GT ? f(GT.consum_min_kWh100 * 10, 0) + '–' + f(GT.consum_max_kWh100 * 10, 0) : '—'} Wh/km.` });
figure('simulink/rezultate/vehicul_cicluri.png', 'Ciclul FTP75: viteza impusă și realizată, puterea bateriei și SOC', { maxH: 560 });
figure('simulink/rezultate/vehicul_autonomie_p3.png', isNum(get(VA, 'rezerva_energie_pct')) ? 'Ciclul P3 complet (557 km la 50 km/h): energia rămasă în baterie cu 3 motoare cuplate și cu un singur motor activ' : 'Ciclul P3 complet (557 km la 50 km/h): SOC cu 3 motoare cuplate și cu un singur motor activ (linia de 30 % din figură se referă la energie, nu la SOC; energia rămasă este în tabelul de mai sus)');
p(`Calculul P3 (η = ${v(CST, 'eta', 1)}) cerea ${v(D, 'p3.Wstocata_kWh', 2)} kWh în baterie pentru ciclu (${f(n(D, 'p3.consum_stoc_kWh100') * 10, 1)} Wh/km); simularea cu pierderile reale dă ${v(VA, 'energie_kWh', 2)} kWh (${v(VA, 'consum_Wh_km', 1)} Wh/km) cu toate motoarele cuplate. Bateria de ${v(D, 'baterie.W_real_kWh', 1)} kWh parcurge ciclul, dar la sfârșit rămâne **${f(REZ3, 1)} %** din energia ei (SOC ${pct(VA, 'soc_final', 1)} %), sub cei 30 % ceruți; cu un singur motor activ rămâne **${f(REZ1, 1)} %** (SOC ${pct(UNM, 'soc_final', 1)} %), tot sub 30 %. Cerința P3 este o rezervă de energie (W_{bat} = W_{stocată}/(1 − 0,3)); la SOC mic tensiunea celulei este mică, deci energia rămasă este mai mică decât SOC-ul rămas. Modelul de vehicul include ${f(PV.Paux, 0)} W auxiliare și folosește randamentul DC-DC calculat în etapa 4 (${pct(DC, 'eta_calc', 2)} %, numai tranzistoarele, deci optimist față de ipoteza de ${f(n(IPM, 'eta_dcdc') * 100, 0)} % a etapelor 3 și 4).`);

h2('7.4 Performanțele vehiculului');
const pante = get(VP, 'pante_pct') || [];
p(`Accelerarea la maxim pe drum orizontal: 0–100 km/h în **${v(VP, 't_0_100_s.0', 2)} s**, 0–200 km/h în **${v(VP, 't_0_200_s.0', 2)} s**; viteza maximă **${v(VP, 'v_max_kmh.0', 1)} km/h**, limitată de n_{max} = ${v(MOT, 'n_max_rpm', 0)} rot/min la raportul 1:${v(P, 'gear', 0)} (teoretic ${f(vLaNmax, 1)} km/h); accelerația maximă **${v(VP, 'a_max_ms2.0', 2)} m/s²**, limitată de aderență (forța de tracțiune la pornire ${v(VP, 'forta_tractiune_0_N', 0)} N = F_{a}). Panta maximă la pornire este **${v(VP, 'panta_maxima_pct', 1)} %** (aderența, µ = ${v(CST, 'mu_a', 1)}).`);
table('Performanțele vehiculului în funcție de panta drumului (simulare)', ['Panta [%]', 't_{0–100} [s]', 't_{0–200} [s]', 'v_{max} [km/h]', 'a_{max} [m/s²]', 'a_{medie 0–100} [m/s²]'],
  (pante.length ? pante : [NaN]).map((x, i) => [f(x), v(VP, `t_0_100_s.${i}`, 2), v(VP, `t_0_200_s.${i}`, 2), v(VP, `v_max_kmh.${i}`, 1), v(VP, `a_max_ms2.${i}`, 2), v(VP, `a_medie_0_100_ms2.${i}`, 2)]),
  { widths: [0.8, 1, 1, 1, 1, 1.2], size: 17 });
figure('simulink/rezultate/vehicul_performanta.png', 'Accelerarea la maxim pe pante de 0–30 % și viteza maximă în funcție de pantă', { maxH: 560 });

h2('7.5 Simulările modelului PMSM din etapa 3');
p(`Modelul d-q al PMSM (§ 5.4), integrat cu Runge-Kutta 4 cu pas fix în MATLAB și, independent, în Python (etapa3-tema-motor), completează modelele Simulink: el verifică bucla de curent, accelerarea cu slăbire de câmp și bilanțul energetic pe ciclul P3 scurtat cu aceiași parametri ca modelul Simscape (cursul C3, exercițiul 2) ${cite('C3')}.`);
table('Simulările modelului PMSM (etapa 3)', ['Scenariu', 'Rezultat', 'Teoretic / calcul'], [
  ['A – treaptă de curent i_{q}* = I_{max} cu bucla de curent a comenzii vectoriale (rotor practic blocat)', `τ = ${v(S3, 'A.tau_63', 4, 1e3)} ms; t_{95 %} = ${v(S3, 'A.t_95', 3, 1e3)} ms; i_{q} final ${v(S3, 'A.iq_final', 1)} A; |v|_{max} ${v(S3, 'A.U_max', 0)} V; saturație: ${get(S3, 'A.saturat') === false ? 'NU' : get(S3, 'A.saturat') === true ? 'DA' : '—'}`, `τ = 1/ω_{c} = ${v(S3, 'A.tau_teoretic', 4, 1e3)} ms (banda ${f(n(S3, 'A.wc') / (2 * Math.PI), 0)} Hz); i_{d} = ${v(S3, 'A.id_max_abs', 0)} A`],
  ['B – accelerare la maxim până la v_{max}, cu slăbire de câmp', `0–100 km/h ${v(S3, 'B.t_100', 2)} s; 0–200 km/h ${v(S3, 'B.t_200', 2)} s; v_{max} în ${v(S3, 'B.t_vmax', 1)} s; slăbirea câmpului de la ${v(S3, 'B.v_slabire', 1, 3.6)} km/h, i_{d} până la ${v(S3, 'B.id_min', 0)} A, |i|_{max} ${v(S3, 'B.I_varf', 1)} A`, `P2: ${v(D, 'p2.ta', 2)} s; I_{max} = ${v(PM, 'I_FOC', 1)} A`],
  ['C – ansamblu baterie → DC-DC → invertoare → motoare pe ciclul P3 scurtat', `η roți ↔ baterie: ${v(S3, 'C.eta_acc', 3)} / ${v(S3, 'C.eta_pal_stabil', 3)} / ${v(S3, 'C.eta_rec', 3)}; I_{bat} ${v(S3, 'C.I_bat_min', 0)} … ${v(S3, 'C.I_bat_max', 0)} A; U_{bat} ${v(S3, 'C.U_bat_min', 0)} … ${v(S3, 'C.U_bat_max', 0)} V; E_{bat} ${v(S3, 'C.E.total_bat', 1, 1e-3)} kJ`, `P3 cu η = 0,8: ${v(S3, 'C.P3.W_stocata', 1, 1e-3)} kJ`],
], { widths: [1.9, 2.8, 1.6], align: ['l', 'l', 'l'], size: 16 });
figure('etapa3-tema-motor/figuri/sim_A_curent_foc.png', 'Simularea A: răspunsul buclei de curent a comenzii vectoriale la o treaptă i_{q}* = I_{max} (modelul PMSM)', { maxH: 520 });
figure('etapa3-tema-motor/figuri/sim_B_accelerare.png', 'Simularea B: accelerarea cu slăbire de câmp până la v_{max} (modelul PMSM)', { maxH: 600 });
figure('etapa3-tema-motor/figuri/sim_C_ansamblu.png', 'Simularea C: ansamblul baterie → DC-DC → invertoare → motoare pe ciclul P3 scurtat (modelul PMSM)', { maxH: 560 });

h2('7.6 Comparația calcul – simulare');
table('Rezultatele simulării comparate cu calculele', ['Mărime', 'Calcul (etapa)', 'Simulare', 'Observație'], [
  ['0–100 km/h', `${v(D, 'p2.ta', 2)} s (P2)`, `${v(VP, 't_0_100_s.0', 2)} s`, 'inerția rotoarelor, neglijată în P2'],
  ['0–200 km/h', `${v(S3, 'B.t_200', 2)} s (etapa 3, B)`, `${v(VP, 't_0_200_s.0', 2)} s`, 'aceeași limită de putere'],
  ['Viteza maximă', `≥ ${v(D, 'date.vmax', 1, 3.6)} km/h (cerință); ${f(vLaNmax, 1)} km/h la n_{max}`, `${v(VP, 'v_max_kmh.0', 1)} km/h`, 'limitată de n_{max} și 1:4'],
  ['Accelerația maximă', `${v(D, 'p2.a', 2)} m/s² (aderență)`, `${v(VP, 'a_max_ms2.0', 2)} m/s²`, 'limitată de aderență'],
  ['Viteza pe ciclul P3', '50 km/h', `${v(CICLU, 'vmax_kmh', 2)} km/h`, `eroare ≤ ${v(CICLU, 'verror_kmh', 2)} km/h`],
  ['Tensiunea circuitului intermediar', `${v(P, 'bus', 0)} V`, `${v(CICLU, 'Udc_range_V.0', 1)} … ${v(CICLU, 'Udc_range_V.1', 1)} V`, 'vârfuri la trecerea în recuperare'],
  ['Curentul pe celulă', `≤ ${v(CEL, 'I_max_cont', 0)} A; ${v(D, 'baterie.I_celula', 1)} A la P_{max}`, `${v(CICLU, 'Icel_range_A.0', 1)} … ${v(CICLU, 'Icel_range_A.1', 1)} A`, 'ciclul P3 scurtat'],
  ['Frânarea recuperativă', `${pct(T, 'cota_rec', 1)} % din forță`, `${v(CICLU, 'charge_during_braking_Wh', 1)} Wh recuperați net`, 'restul: frâna mecanică'],
  ['Încărcătorul CC / CV', `${v(CHG, 'I_CC', 2)} A / ${v(CHG, 'U_CV', 0)} V`, `${v(INC, 'I_CC_A', 2)} A / ${v(INC, 'CV.1.U_V', 1)} V`, `oprire sub ${v(CHG, 'I_taiere', 2)} A`],
  ['Consumul pe ciclul P3', `${f(n(D, 'p3.consum_stoc_kWh100') * 10, 1)} Wh/km (η = 0,8)`, `${v(VA, 'consum_Wh_km', 1)} / ${v(UNM, 'consum_Wh_km', 1)} Wh/km`, '3 motoare / un motor activ'],
  ['Energia rămasă în baterie pe ciclul P3', `30 % (cerință); etapa 3 (static, fără auxiliare): ${pct(PAL[0], 'rezerva', 1)} / ${pct(PAL[2], 'rezerva', 1)} %`, `${f(REZ3, 1)} / ${f(REZ1, 1)} %`, '3 motoare / un motor activ; modelul de vehicul include auxiliarele'],
  ['Consumul FTP75', `GT 63 WLTP: ${GT ? f(GT.consum_min_kWh100 * 10, 0) + '–' + f(GT.consum_max_kWh100 * 10, 0) : '—'} Wh/km`, `${v(FTP, 'consum_Wh_km', 1)} Wh/km`, 'plauzibil'],
  ['Slăbirea câmpului (rampă până la 220 km/h)', `i_{d} < 0 peste ≈ ${v(S3, 'B.v_slabire', 0, 3.6)} km/h (etapa 3, B); |i| ≤ ${f(IMAX, 0)} A`, SLAB && FW.ok ? `i_{d} ≥ ${v(SLAB, 'id_min_A', 0)} A; |i| ≤ ${v(SLAB, 'i_max_A', 0)} A` : '—', SLAB ? FW.text : 'pmsm_slabire_camp.json lipsește'],
], { widths: [1.5, 1.9, 1.5, 1.6], align: ['l', 'c', 'c', 'l'], size: 16 });
if (LIPSA.length) p(`**Fișiere lipsă la generarea raportului** (valorile lor apar ca „—”): ${[...new Set(LIPSA)].join('; ')}.`, { align: AlignmentType.LEFT });
p(`Încrederea în rezultate: accelerația și viteza maximă sunt sigure în cadrul ipotezei µ = 0,8 (sunt limitate de aderență, respectiv de turația din catalog); cuplul, curenții și tensiunile din modelul PMSM au încredere medie, pentru că p, L_{d}, L_{q} și ψ nu sunt publicate; consumul și autonomia au o incertitudine de ±10–15 % (randamentul invertoarelor și consumul auxiliar sunt ipoteze, randamentul DC-DC din modelul de vehicul este optimist, temperatura bateriei nu este modelată). Rezultatul calitativ privind rezerva bateriei cu 3 motoare cuplate (sub 30 %) este robust: modelul MATLAB din etapa 3 și modelul Simulink dau aceeași concluzie; cu un singur motor activ rezultatul depinde de ipoteze (${pct(PAL[2], 'rezerva', 1)} % în calculul static, fără auxiliare, ${f(REZ1, 1)} % în modelul de vehicul, cu auxiliare). Nu sunt modelate: temperatura componentelor, pierderile de comutație și în fier în modelul Simscape cu PMSM (sunt incluse în modelul de vehicul prin harta PMSM și randamente), saturația magnetică, alunecarea anvelopelor și transferul de sarcină în modelul de vehicul.`);

// ------------------------------------------------------------------------ 8. Optimizări și concluzii
h1('Optimizări posibile și concluzii');
h2('8.1 Decuplarea motoarelor nefolosite');
p(`La 50 km/h puterea la roți este doar ${v(D, 'p3.P1p', 2, 1e-3)} kW, iar pierderile de mers în gol ale celor ${v(T, 'N', 0)} motoare (fier + frecare, ≈ ${f((n(E3, 'puncte.5.P_Fe') + n(E3, 'puncte.5.P_fv')) / 1e3, 2)} kW fiecare) sunt comparabile cu ea. Cu toate motoarele cuplate rămâne la sfârșitul ciclului P3 complet **${f(REZ3, 1)} %** din energia bateriei; cu motoarele nefolosite decuplate mecanic (un singur motor activ la viteză constantă) consumul scade de la ${v(VA, 'consum_Wh_km', 1)} la ${v(UNM, 'consum_Wh_km', 1)} Wh/km (−${f((1 - n(UNM, 'consum_Wh_km') / n(VA, 'consum_Wh_km')) * 100, 0)} %), iar energia rămasă crește la **${f(REZ1, 1)} %**, tot sub cei 30 % ceruți (modelul de vehicul include ${f(PV.Paux, 0)} W auxiliare). Calculul static din etapa 3, fără auxiliare, arată aceeași tendință:`);
table('Efectul numărului de motoare active la 50 km/h (calcul static, etapa 3, modelul PMSM)', ['Motoare active', 'Cuplu pe motor [N·m]', 'η motor [%]', 'η roți → baterie', 'Energia rămasă [%]'],
  PAL.map(x => [f(x.N_activ), f(x.T_motor, 1), f(x.eta_motor * 100, 1), f(x.eta, 3), f(x.rezerva * 100, 1)]), { widths: [1, 1.2, 1, 1.2, 1.2], size: 17 });
p('Decuplarea (unitate de decuplare pe puntea față, ca la variantele GT 53, sau ambreiaje la motoarele spate) devine astfel o cerință a temei, dar nu ajunge singură când se iau în calcul și auxiliarele: mai trebuie o baterie mai mare, un consum auxiliar mai mic sau o rezervă cerută mai mică. Varianta alternativă – mărirea bateriei la 37 de ramuri în paralel (≈ 126,5 kWh) – ar duce pachetul la ≈ 792 kg, peste limita de 30 % din masa vehiculului.');
h2('8.2 Dimensionarea protecțiilor bateriei');
p(`Comutatorul pirotehnic Autoliv PSS-5 și siguranța Mersen MEV100J500-4 propuse sunt de **500 A** continuu, dar bateria dă ${f(IbatNom, 0)} A la puterea maximă cu OCV nominală și până la **${v(DC, 'I_bat_max', 0)} A** la U_{bat} = ${v(DC, 'U_bat_min', 0)} V (P_{max} al DC-DC-ului). Variante: siguranță de 1000 V / ≥ 1 250 A (sau două ramuri în paralel, de exemplu 2 × MEV100J600-4), comutator pirotehnic pentru ≥ 1 200 A, contactoare de clasa HX460 (1000 A) și senzor IVT-S de 1000 A cu domeniu extins, sau limitarea puterii maxime la SOC mic (care oricum scade din cauza căderii de tensiune pe celule, § 8.3). Valoarea continuă a PSS-5 scade la 350–420 A la 85–105 °C, deci trebuie verificat și curentul mediu pe ciclu.`);
h2('8.3 Pierderile în baterie la putere maximă');
eq(`P_{bat} = (U_{nom} − R·I)·I ⇒ I = (U_{nom} − √(U_{nom}^{2} − 4·R·P_{bat}))/(2·R) = ${f(IbatNom, 0)} A  (P_{bat} = ${v(DC, 'P_bat_max', 1, 1e-3)} kW, U_{nom} = ${v(DC, 'U_bat_nom', 0)} V, R = ${f(Rp * 1e3, 1)} mΩ);  ΔU = R·I = ${f(Rp * IbatNom, 1)} V;  P_{J} = R·I^{2} = **${f(Rp * IbatNom ** 2 / 1e3, 1)} kW** (${f(Rp * IbatNom ** 2 / n(DC, 'P_bat_max') * 100, 1)} %)`);
p(`Simularea DC-DC-ului cu comutație din etapa 4 dă același ordin de mărime: ${v(E4, 'dcdc_comutatie.tr.I_bat_med', 0)} A la U_{bat} = ${v(E4, 'dcdc_comutatie.tr.U_bat_med', 1)} V, pentru sarcina P_{dc,max} = ${v(DC, 'P_dc_max', 1, 1e-3)} kW din magistrală.`);
eq(`la U_{min} = ${v(DC, 'U_bat_min', 0)} V: I = ${v(DC, 'I_bat_max', 0)} A, P_{J} = **${f(Rp * n(DC, 'I_bat_max') ** 2 / 1e3, 1)} kW**, I_{celulă} = ${f(n(DC, 'I_bat_max') / n(D, 'baterie.Np'), 1)} A`);
p('Puterea maximă nu este disponibilă la SOC mic: tensiunea pe celulă scade spre 2,5 V sub sarcină, iar pierderile Joule cresc cu pătratul curentului. Vehiculele reale limitează puterea în funcție de SOC și temperatură; în model această limitare există (reducerea cuplului lângă U_{min}).');
h2('8.4 Sensibilitatea la ipotezele cursului');
p(`Ipotezele cursului sunt conservatoare: ρ = 1,293 kg/m³ este densitatea la 0 °C (1,204 la 20 °C: −7 % rezistență aerodinamică); µ_{f} = 0,013 este peste clasa E a etichetei UE (anvelopele moderne au 0,008–0,011 ${cite('eu740')}); µ_{a} = 0,8 nu explică accelerațiile reale ale clasei (care cer µ ≈ 1,2–1,35). Recalculul P2–P3 cu aceleași relații dă:`);
const SENS = [
  ['Ipotezele cursului (bază)', 1.293, 0.013, 0.8], ['ρ = 1,225 kg/m³ (ISA, 15 °C)', 1.225, 0.013, 0.8], ['ρ = 1,204 kg/m³ (20 °C)', 1.204, 0.013, 0.8],
  ['µ_{f} = 0,010', 1.293, 0.010, 0.8], ['µ_{a} = 1,0', 1.293, 0.013, 1.0], ['µ_{a} = 1,2 (anvelope de performanță)', 1.293, 0.013, 1.2],
  ['realist: ρ = 1,204, µ_{f} = 0,010, µ_{a} = 1,0', 1.204, 0.010, 1.0],
];
table('Sensibilitatea dimensionării la ρ, µ_{f} și µ_{a} (vehiculul mediu)', ['Ipoteze', 'a [m/s²]', 't_{0–100} [s]', 'P_{max} [kW]', 'P_{n} [kW]', 'W_{bat} [kWh]'],
  SENS.map(([lab, rho, mf, ma]) => { const s = sensibilitate(rho, mf, ma); return s ? [lab, f(s.a, 2), f(s.ta, 2), f(s.Pmax / 1e3, 1), f(s.Pn / 1e3, 1), f(s.Wbat, 1)] : [lab, '—', '—', '—', '—', '—']; }),
  { widths: [2.6, 0.8, 0.8, 0.9, 0.9, 0.9], size: 16, boldRows: [0], note: `Baza reproduce rezultatele etapei 2 (W_{bat} = ${v(D, 'p3.Wbat_kWh', 2)} kWh în etapa 2; diferența provine din integrala exactă a energiei de accelerare, față de suma cu n = 1000).` });
p('P_{max} depinde numai de µ_{a} (accelerarea este la limita de aderență), P_{n} numai de ρ (la v_{max} domină rezistența aerodinamică), iar energia bateriei aproape numai de µ_{f} (la 50 km/h domină rezistența la rulare). Cu ipoteze realiste bateria necesară scade cu ≈ 20 %, ceea ce ar compensa o parte din pierderile la sarcină mică din § 8.1.');
h2('8.5 Raportul reductorului');
const NLIST = [8000, 10000, 13000, 16000, 20000, 27200];
table('Raportul de transmitere necesar pentru v_{max} în funcție de turația maximă a motorului', ['n_{max} [rot/min]', '1/i_{rd} necesar', 'Cuplul motorului pentru același cuplu la roți (față de 1:4)', 'Exemplu'],
  NLIST.map((nm, i) => { const k = nm * 2 * Math.PI * n(CST, 'r') / (60 * n(D, 'date.vmax')); return [f(nm), f(k, 2), `${f(4 / k * 100, 0)} %`, ['YASA P400', 'YASA YM720 (ales)', 'AMG GT 63 (spate, „peste”)', 'Porsche Taycan', 'Tesla Plaid / Lucid (secundar)', 'Xiaomi V8s'][i]]; }),
  { widths: [1, 1, 1.8, 1.8], size: 17 });
p(`Raportul 1:4 este corect pentru un motor de ${v(MOT, 'n_max_rpm', 0)} rot/min, dar vehiculele de referință folosesc rapoarte de 7–9:1 cu motoare de 13 000–27 000 rot/min ${cite('lucid', 'tesla', 'porsche')}: la aceeași putere, un motor mai rapid are cuplul (deci masa) proporțional mai mic. O optimizare ar fi un motor de turație mai mare cu un reductor planetar în două trepte sau cu sateliți în trepte (7–12:1 la produsele de serie).`);
h2('8.6 Aspecte termice');
bullets([
  `Accelerarea 0–100 km/h încălzește un motor (m·c = ${v(E3, 'incalzire.mc', 0)} J/K, adiabatic) cu doar ${v(E3, 'incalzire.acc.dT', 2)} K; 30 s la cuplul maxim (${v(E3, 'incalzire.varf.SP', 1, 1e-3)} kW pierderi) cu ${v(E3, 'incalzire.varf.dT', 1)} K în medie, dar mult mai mult local, în înfășurare.`,
  `La v_{max} pierderile sunt ${v(E3, 'incalzire.vmax.SP', 2, 1e-3)} kW/motor (${v(E3, 'incalzire.vmax.dT_min', 1)} K/min fără răcire): rularea îndelungată cu v_{max} este limitată termic, nu de putere. Limitele YASA: reducerea cuplului începe la 140 °C în înfășurare, 100 °C în stator, 90 °C în rotor.`,
  `La 50 km/h răcirea trebuie să evacueze ${v(E3, 'incalzire.p3.SP', 0)} W/motor în regim permanent.`,
  'Celula P50B: limita de 60 A este termică (80 °C); curba de 60 A din fișă se oprește la ≈ 2,15 Ah. Răcirea directă în ulei dielectric (ca la AMG) și modelarea temperaturii bateriei (lipsă în modele) sunt pașii următori.',
  'Modelele nu includ temperatura componentelor; un model termic cu rețele RC (înfășurare, stator, rotor, ulei; celule și placă de răcire) ar permite limitarea dinamică a cuplului și a curentului.',
]);
h2('8.7 Concluzii');
numbered([
  `Vehiculul mediu al celor ${VEH.length || '—'} autoturisme de serie (${v(D, 'date.M', 0)} kg) cere P_{max} = ${v(D, 'p2.P_max', 0, 1e-3)} kW la ax, limitată de aderență (0–100 km/h în ${v(D, 'p2.ta', 2)} s cu µ_{a} = ${v(CST, 'mu_a', 1)}), și P_{n} = ${v(D, 'p2.P_nom', 0, 1e-3)} kW la v_{max} = ${v(D, 'date.vmax', 0, 3.6)} km/h. Accelerațiile declarate ale clasei cer µ ≈ ${v(D, 'p2.mu_necesar', 2)} (anvelope de performanță, „1-foot rollout”).`,
  `Bateria ${v(D, 'baterie.Ns', 0)}s${v(D, 'baterie.Np', 0)}p cu celule Molicel P50B (${v(D, 'baterie.W_real_kWh', 1)} kWh, ${v(D, 'baterie.U_min', 0)}–${v(D, 'baterie.U_max', 0)} V) acoperă energia P3 (${v(D, 'p3.Wbat_kWh', 1)} kWh cu rezerva de 30 %) și curentul de vârf (${v(D, 'baterie.I_celula', 1)} A/celulă), cu masa pachetului la ${v(D, 'baterie.procent_pachet', 1)} % din masa vehiculului; se organizează în 19 module 10s31p.`,
  `Cele ${v(T, 'N', 0)} motoare YASA YM720 (1:${v(T, 'k_rd', 0)}) confirmă tema; puterea pe motor este limitată de sistem la ${v(T, 'P_lim_motor', 1, 1e-3)} kW, iar frânarea recuperativă preia ${pct(T, 'cota_rec', 1)} % din forța de frânare a ciclului P3.`,
  `DC-DC-ul bidirecțional cu ${v(DC, 'N_faze', 0)} faze SiC (L = ${v(DC, 'L', 0, 1e6)} µH/fază, C ≈ ${v(DC, 'C', 2, 1e3)} mF) menține ${v(DC, 'U_dc', 0)} V la tracțiune și la recuperare; încărcătorul de 22 kW încarcă bateria în ${v(CHG, 't_total', 1, 1 / 3600)} h.`,
  `Modelele Simscape cu PMSM și comandă vectorială confirmă calculele: i_{q} urmărește referința, U_{dc} rămâne în ${v(CICLU, 'Udc_range_V.0', 0)}…${v(CICLU, 'Udc_range_V.1', 0)} V, energia de frânare este recuperată; modelul de vehicul dă 0–100 km/h în ${v(VP, 't_0_100_s.0', 2)} s, v_{max} = ${v(VP, 'v_max_kmh.0', 1)} km/h și ${v(FTP, 'consum_Wh_km', 0)} Wh/km pe FTP75.`,
  `La viteză constantă mică cele trei motoare mari sunt subîncărcate: pe ciclul P3 complet rămâne ${f(REZ3, 1)} % din energia bateriei cu toate motoarele cuplate și ${f(REZ1, 1)} % cu un singur motor activ (modelul de vehicul, cu auxiliare). Cerința de 30 % nu este îndeplinită; decuplarea motoarelor nefolosite este necesară, dar nu suficientă.`,
  `Protecțiile bateriei (pirotehnică, siguranță) trebuie dimensionate pentru curentul de vârf de ${v(DC, 'I_bat_max', 0)} A, nu pentru 500 A; pierderile în baterie la putere maximă (${f(Rp * IbatNom ** 2 / 1e3, 0)} kW) și limita termică a celulelor arată că puterea maximă nu este disponibilă la SOC mic.`,
]);

// ------------------------------------------------------------------------ Bibliografie
body.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: true, children: [new BookmarkStart(`_Toc_cca_${HEADINGS.length + 1}`, HEADINGS.length + 1), new TextRun('Bibliografie'), new BookmarkEnd(HEADINGS.length + 1)] }));
HEADINGS.push({ level: 1, text: 'Bibliografie', id: `_Toc_cca_${HEADINGS.length + 1}` });
BIB.forEach((b, i) => {
  const ch = [new TextRun({ text: `[${i + 1}]`, bold: true }), new TextRun({ children: [new Tab()] }), ...runs(b[1])];
  if (b[2]) ch.push(new TextRun(' '), new ExternalHyperlink({ link: b[2], children: [new TextRun({ text: b[2], style: 'Hyperlink', size: 18 })] }));
  body.push(new Paragraph({ tabStops: [{ type: TabStopType.LEFT, position: 567 }], indent: { left: 567, hanging: 567 }, spacing: { after: 80, line: 252 }, alignment: AlignmentType.LEFT, children: ch }));
});
p('Notă: datele componentelor au fost verificate în decembrie 2026 pe fișele tehnice și paginile oficiale indicate; unde accesul direct nu a fost posibil, valorile provin din extrase ale acelorași pagini și sunt marcate ca atare în notele de cercetare din depozit.', { size: 18, italics: true, color: COL.muted, before: 160 });

}

// ================================================================================================ DOCUMENT
// Câmpul TOC (cuprins) cu conținut memorat: intrări cu hiperlegături și numerele de pagină calculate
class FldAttr extends XmlAttributeComponent { constructor(o) { super(o); this.xmlKeys = { type: 'w:fldCharType', dirty: 'w:dirty' }; } }
class FldChar extends XmlComponent { constructor(type, dirty) { super('w:fldChar'); this.root.push(new FldAttr(dirty ? { type, dirty: true } : { type })); } }
class SpaceAttr extends XmlAttributeComponent { constructor(o) { super(o); this.xmlKeys = { space: 'xml:space' }; } }
class InstrText extends XmlComponent { constructor(t) { super('w:instrText'); this.root.push(new SpaceAttr({ space: 'preserve' })); this.root.push(t); } }

function cuprins(pagini) {
  const out = [new Paragraph({ style: 'TitluCuprins', children: [new TextRun('Cuprins')] })];
  HEADINGS.forEach((h, i) => {
    const pg = pagini && pagini[i] ? String(pagini[i]) : '';
    const ch = [];
    if (i === 0) ch.push(new TextRun({ children: [new FldChar('begin')] }), new TextRun({ children: [new InstrText(' TOC \\o "1-2" \\h \\z \\u ')] }), new TextRun({ children: [new FldChar('separate')] }));
    ch.push(new InternalHyperlink({ anchor: h.id, children: [new TextRun(h.text), new TextRun({ children: [new Tab(), pg] })] }));
    if (i === HEADINGS.length - 1) ch.push(new TextRun({ children: [new FldChar('end')] }));
    out.push(new Paragraph({ style: h.level === 1 ? 'TOC1' : 'TOC2', children: ch }));
  });
  return out;
}

function paginaDeTitlu() {
  const c = (t, o = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: o.before || 0, after: o.after || 0 }, children: runs(t, { size: o.size || 24, bold: o.bold, color: o.color, italics: o.italics }) });
  return [
    c(UNIV.toUpperCase(), { size: 26, bold: true, color: COL.accent }),
    c(`Facultatea: ${FACULTATE}`, { size: 24, before: 120 }),
    new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: COL.accent, space: 4 } }, spacing: { after: 0 }, children: [] }),
    c('RAPORT TEHNIC', { size: 26, bold: true, color: COL.muted, before: 2200 }),
    c('Concepția Asistată de Calculator a Acționărilor Electrice - Proiect', { size: 40, bold: true, color: COL.accent, before: 240 }),
    c(`Sistem de propulsie electrică cu ${v(T, 'N', 0)} mașini sincrone cu magneți permanenți ${get(MOT, 'nume') || 'YASA YM720'} pentru un autoturism electric de înaltă performanță`, { size: 26, before: 360 }),
    c(`(vehicul de referință: Mercedes-AMG GT 63 4MATIC+ 4-Door Coupé)`, { size: 22, italics: true, color: COL.muted, before: 120 }),
    c(`Student: ${STUDENT}`, { size: 24, before: 2400 }),
    c(`Grupa: ${GRUPA}   ·   Facultatea: ${FACULTATE}`, { size: 24, before: 80 }),
    c(`Cadru didactic coordonator: ${COORD}`, { size: 24, before: 80 }),
    c('București · Anul școlar 2026–2027', { size: 24, bold: true, before: 1200 }),
  ];
}

function construieste(pagini) {
  genereazaContinut();
  const hdr = new Header({ children: [new Paragraph({
    tabStops: [{ type: TabStopType.RIGHT, position: TEXT_W }], border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: COL.grid, space: 2 } },
    children: [new TextRun({ text: 'CCA – Proiect · Raport tehnic', size: 16, color: COL.muted }), new TextRun({ children: [new Tab(), `${STUDENT}, grupa ${GRUPA}`], size: 16, color: COL.muted })],
  })] });
  const ftr = new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: COL.muted })] })] });
  const empty = new Header({ children: [new Paragraph({ children: [] })] });
  const emptyF = new Footer({ children: [new Paragraph({ children: [] })] });
  return new Document({
    creator: STUDENT, title: 'CCA – Raport tehnic', description: 'Raportul tehnic al proiectului CCA (P10–P11)',
    features: { updateFields: !pagini },
    styles: {
      default: {
        document: { run: { font: FONT, size: 22 }, paragraph: { spacing: { after: 120 } } },
        heading1: { run: { font: FONT, size: 32, bold: true, color: COL.accent }, paragraph: { spacing: { before: 0, after: 240 }, keepNext: true, outlineLevel: 0 } },
        heading2: { run: { font: FONT, size: 26, bold: true, color: COL.accent }, paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, outlineLevel: 1 } },
        heading3: { run: { font: FONT, size: 22, bold: true, italics: true, color: '333333' }, paragraph: { spacing: { before: 180, after: 80 }, keepNext: true, outlineLevel: 2 } },
      },
      paragraphStyles: [
        { id: 'Legenda', name: 'Legenda', basedOn: 'Normal', run: { font: FONT, size: 19, color: '262626' }, paragraph: { spacing: { after: 120 } } },
        { id: 'TitluCuprins', name: 'Titlu cuprins', basedOn: 'Normal', run: { font: FONT, size: 32, bold: true, color: COL.accent }, paragraph: { spacing: { after: 240 } } },
        { id: 'TOC1', name: 'toc 1', basedOn: 'Normal', next: 'Normal', run: { font: FONT, size: 22, bold: true }, paragraph: { spacing: { before: 70, after: 0, line: 240 }, tabStops: [{ type: TabStopType.RIGHT, position: TEXT_W, leader: 'dot' }] } },
        { id: 'TOC2', name: 'toc 2', basedOn: 'Normal', next: 'Normal', run: { font: FONT, size: 20 }, paragraph: { spacing: { after: 0, line: 240 }, indent: { left: 360 }, tabStops: [{ type: TabStopType.RIGHT, position: TEXT_W, leader: 'dot' }] } },
      ],
      characterStyles: [{ id: 'Hyperlink', name: 'Hyperlink', run: { color: '0563C1', underline: { type: 'single' } } }],
    },
    numbering: { config: [
      { reference: 'buline', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567, hanging: 283 } } } }] },
      { reference: 'numerotat', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567, hanging: 340 } } } }] },
    ] },
    sections: [
      { properties: { page: { size: { width: PAGE_W, height: PAGE_H }, margin: { top: MARG, bottom: MARG, left: MARG, right: MARG, header: 709, footer: 709 } } },
        headers: { default: empty }, footers: { default: emptyF }, children: paginaDeTitlu() },
      { properties: { page: { size: { width: PAGE_W, height: PAGE_H }, margin: { top: MARG, bottom: MARG, left: MARG, right: MARG, header: 709, footer: 709 } } },
        headers: { default: hdr }, footers: { default: ftr }, children: [...cuprins(pagini), ...body] },
    ],
  });
}

// Numerele de pagină ale titlurilor, calculate cu LibreOffice (UNO). Întoarce null dacă LibreOffice lipsește.
function paginiLibreOffice(fisier) {
  const py = `
import sys, time, subprocess, uno, os, json
from com.sun.star.beans import PropertyValue
def pv(n, v):
    p = PropertyValue(); p.Name = n; p.Value = v; return p
port = int(sys.argv[2]); prof = sys.argv[3]
proc = subprocess.Popen(['soffice', '--headless', '--invisible', '--norestore', '--nologo',
    '--accept=socket,host=127.0.0.1,port=%d;urp;' % port, '-env:UserInstallation=' + uno.systemPathToFileUrl(prof)],
    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    local = uno.getComponentContext()
    res = local.ServiceManager.createInstanceWithContext('com.sun.star.bridge.UnoUrlResolver', local)
    ctx = None
    for i in range(120):
        try:
            ctx = res.resolve('uno:socket,host=127.0.0.1,port=%d;urp;StarOffice.ComponentContext' % port); break
        except Exception:
            time.sleep(0.5)
    desk = ctx.ServiceManager.createInstanceWithContext('com.sun.star.frame.Desktop', ctx)
    doc = desk.loadComponentFromURL(uno.systemPathToFileUrl(os.path.abspath(sys.argv[1])), '_blank', 0, (pv('Hidden', True),))
    vc = doc.getCurrentController().getViewCursor()
    out = []
    en = doc.getText().createEnumeration()
    while en.hasMoreElements():
        p = en.nextElement()
        if p.supportsService('com.sun.star.text.Paragraph') and p.ParaStyleName in ('Heading 1', 'Heading 2'):
            vc.gotoRange(p.getStart(), False)
            out.append(vc.getPage())
    print(json.dumps(out))
    doc.close(True)
    try: desk.terminate()
    except Exception: pass
finally:
    try: proc.wait(timeout=30)
    except Exception: proc.kill()
`;
  try {
    const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'cca_lo_'));
    const port = 20000 + Math.floor(Math.random() * 20000);
    const s = cp.execFileSync('python3', ['-c', py, fisier, String(port), prof], { encoding: 'utf8', timeout: 240000, stdio: ['ignore', 'pipe', 'ignore'] });
    fs.rmSync(prof, { recursive: true, force: true });
    const arr = JSON.parse(s.trim().split('\n').pop());
    return Array.isArray(arr) && arr.length === HEADINGS.length ? arr : null;
  } catch (e) { return null; }
}

(async () => {
  let pagini = null;
  const tmp = path.join(os.tmpdir(), `cca_raport_${process.pid}.docx`);
  for (let it = 0; it < 3; it++) {
    const buf = await Packer.toBuffer(construieste(pagini));
    fs.writeFileSync(tmp, buf);
    const noi = paginiLibreOffice(tmp);
    if (!noi) { console.log('LibreOffice indisponibil: cuprinsul se actualizează în Word la deschidere.'); break; }
    if (pagini && noi.join() === pagini.join()) break;
    pagini = noi;
  }
  const buf = await Packer.toBuffer(construieste(pagini));
  fs.writeFileSync(OUT, buf);
  // Fără intrări de director în arhivă (Word le refuză la deschiderea prin servicii de coeditare)
  try { cp.execFileSync('zip', ['-q', '-d', OUT, '*/'], { stdio: 'ignore' }); } catch (e) { /* zip indisponibil sau nimic de șters */ }
  try { fs.unlinkSync(tmp); } catch (e) { /* */ }
  console.log(`Scris: ${path.relative(ROOT, OUT)} (${HEADINGS.length} titluri în cuprins, ${FIGURI.length} figuri, ${TABELE.length} tabele)`);
  if (pagini) console.log('Pagini cuprins:', HEADINGS.map((h, i) => `${h.text.split(' ')[0]}→${pagini[i]}`).join(' '));
  const lipsa = [...new Set(LIPSA)];
  if (lipsa.length) console.log('Fișiere lipsă (afișate ca „—” în raport):\n  ' + lipsa.join('\n  '));
})();
