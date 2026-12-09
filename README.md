# CCA – Proiect: sistem de propulsie electrică cu 3 PMSM — pornește aici

Proiectul disciplinei *Concepția Asistată de Calculator a Acționărilor Electrice* (UPB).

**Ce este.** Un automobil electric de înaltă performanță, calculat pentru **vehiculul mediu** al celor 10 vehicule
de serie din documentare. Vehiculul de referință este **Mercedes-AMG GT 63 4MATIC+ 4-Door Coupé**. Soluția:

- 3 motoare **YASA YM720**, mașini sincrone cu magneți permanenți (PMSM) cu flux axial: unul pe puntea față, două pe
  puntea spate, fiecare cu reductor 1:4 și invertor trifazat SiC propriu;
- o baterie **Molicel P50B 190s31p** (106 kWh, 475–798 V);
- un DC-DC bidirecțional cu 4 faze care ține circuitul intermediar la **800 V**;
- un încărcător de bord CC-CV de 22 kW.

Mașina electrică este modelată **numai ca PMSM** (ecuațiile d-q și blocul `PMSM` din Simscape). O variantă veche, cu
echivalentul de mașină de curent continuu din cursul C3, este păstrată doar ca istoric în [`arhiva/`](arhiva/README.md).

Fiecare pas de mai jos răspunde la o întrebare și predă pasului următor un fișier de date. Nimic nu se copiază de
mână: modelele Simulink citesc aceleași fișiere ca și calculele. Paginile pașilor 1–8 și pagina raportului au sus
legăturile **← Pas anterior · Acasă · Pas următor →**; `prezentare/` încă nu le are (se reface separat).

## Drumul prin proiect

### Pas 1 – Documentarea (P1) · [`etapa1-documentare`](etapa1-documentare/README.md)

**Întrebarea:** ce automobile electrice de performanță există și ce pot? Registrul are 11 vehicule de la 10
producători. Conceptul Mercedes-AMG GT XX nu este de serie, de aceea media se face pe celelalte 10.

<!-- AUTO:pas1 -->
- vehiculul mediu al celor 10 vehicule de serie: P = 870,9 kW, v_max = 315,9 km/h, M = 2 355,8 kg
- accelerația medie 0–100 km/h: 12,42 m/s² (echivalent 2,24 s)
- bateria medie 99,3 kWh, autonomia medie WLTP 557,2 km, C_x = 0,2596
<!-- /AUTO:pas1 -->

### Pas 2 – Dinamica vehiculului de referință (C1) · [`etapa-calcul-1`](etapa-calcul-1/README.md)

**Întrebarea:** ce forțe și ce puteri apar la Mercedes-AMG GT 63? Calculul folosește relațiile din cursul C1 și
ipotezele lui (µ = 0,85, ρ = 1,225 kg/m³). Este un calcul de control; tema se dimensionează în pasul 3.

<!-- AUTO:pas2 -->
- 0–100 km/h al GT 63 cere µ ≈ 1,19: accelerarea este limitată de aderență, nu de motoare
- 0–100 km/h: 3,39 s cu µ = 0,85 și 2,39 s cu µ = 1,20 (oficial 2,4 s)
- la 300 km/h motoarele dau 226,5 kW; cu puterea continuă viteza teoretică ar fi 406 km/h
<!-- /AUTO:pas2 -->

### Pas 3 – Puterea și bateria (P2, P3) · [`etapa2-calcule`](etapa2-calcule/README.md)

**Întrebarea:** ce putere trebuie să aibă mașina electrică și câtă energie trebuie stocată? Calculul urmează
suporturile P2 și P3 pentru vehiculul mediu.

<!-- AUTO:pas3 -->
- P_max = 518,8 kW la ax (limitată de aderența µ_a = 0,8: 0–100 km/h în 3,66 s), P_n = 299,2 kW la v_max
- energia necesară în baterie W_bat = 104,4 kWh (ciclul P3 de 557,2 km, rezervă 30 %)
- bateria: Molicel P50B 190s31p = 5 890 celule, 106,0 kWh, 684 V (475–798 V)
- curentul pe celulă la P_max și U_min: 44,0 A (limita fișei 60 A)
<!-- /AUTO:pas3 -->

Două presupuneri din P2 sunt preliminare și au fost înlocuite mai târziu: n_max = 15 000 rot/min (motorul ales are
10 000 rot/min, deci reductorul este 1:4, nu 1:6,27) și invertorul alimentat direct din baterie (proiectul final
are DC-DC de 800 V). Pagina etapei le marchează.

### Pas 4 – Tema (P4) și modelul PMSM al motorului (C3) · [`etapa3-tema-motor`](etapa3-tema-motor/README.md)

**Întrebarea:** ce motor alegem și cum se comportă? Tema P4 confirmă motorul, reductorul și bateria. Modelul d-q al
PMSM dă pierderile, harta de randament, caracteristicile cuplu-turație, încălzirea și simulările A, B, C cerute în C3.

<!-- AUTO:pas4 -->
- 3 × YASA YM720 (1 față + 2 spate), reductor 1:4; puterea pe motor limitată la 172,9 kW, frânarea recuperativă preia 83,4 % (T_rec = 426,8 N·m)
- modelul PMSM d-q: K_t = 1,05 N·m/A, R_s = 22,5 mΩ, I_max = 666,7 A vârf (471,4 A RMS)
- randamentul: 95,98 % în punctul nominal, η_max = 96,22 % la 6 083 rot/min și 371 N·m
- simularea B (accelerare cu slăbire de câmp): 0–100 km/h în 3,74 s, i_d până la −435 A
- energia rămasă în baterie la sfârșitul ciclului P3, calcul static (fără consumul auxiliar, η_DC-DC = 0,98): 19,6 % cu 3 motoare, 34,3 % cu un motor activ (cerința P3: 30 %)
<!-- /AUTO:pas4 -->

### Pas 5 – Convertoarele și încărcarea (P5, P6) · [`etapa4-convertoare`](etapa4-convertoare/README.md)

**Întrebarea:** cum legăm bateria de motoare și cum o încărcăm? Se dimensionează DC-DC-ul, invertorul trifazat al
fiecărui PMSM și încărcătorul, apoi se verifică prin simulări cu comutație.

<!-- AUTO:pas5 -->
- DC-DC bidirecțional cu 4 faze la 20 kHz: L = 106,8 µH/fază, C = 1,78 mF, I_bat,max = 1 204 A, η = 99,54 %
- invertorul trifazat: f_PWM = 20 kHz (12 perioade pe perioada electrică la n_max), η = 98,71 % la dimensionare
- modulul SiC la M_max: 717,9 A ≤ I_D = 765 A, dar peste rezerva de 20 %
- încărcătorul de 22 kW: CC 26,75 A, CV 798 V, 5,31 h de la SOC = 10 %
<!-- /AUTO:pas5 -->

### Pas 6 – Simularea în Simulink (C3 ex. 2, C4, P4–P6) · [`simulink`](simulink/README.md)

**Întrebarea:** funcționează sistemul întreg? Patru modele cu blocuri native Simulink, Simscape Electrical și
Powertrain Blockset: acționarea cu PMSM, comandă vectorială și PWM real; aceeași acționare cu valori medii (ciclul P3
scurtat, slăbirea câmpului); încărcătorul; modelul la nivel de vehicul (consum, performanțe, autonomie). Modelele se
construiesc și rulează în GitHub Actions, pe MATLAB R2023b.

<!-- AUTO:pas6 -->
- pornirea cu PWM real (Simscape): i_q = 460,0 A față de referința 459,7 A, i_d = −1,5 A — **PASS** la `e273b4b`, în verificare la commitul curent
- ciclul P3 scurtat (Simscape, valori medii): U_dc = 799,5…803,7 V, curentul pe celulă −8,3…13,7 A — **PASS** la `e273b4b`, în verificare la commitul curent
- slăbirea câmpului (Simscape, test pe rampă): 220,8 km/h, i_d până la −192 A, |i| ≤ 401 A — **PASS** la `e273b4b`, în verificare la commitul curent
- modelul de vehicul: 0–100 km/h în 3,74 s, v_max = 327,8 km/h, FTP75 201,5 Wh/km — **PASS** la `e273b4b`, în verificare la commitul curent
- ciclul P3 complet (modelul de vehicul, cu 600 W auxiliare): energia rămasă în baterie 13,9 % cu 3 motoare și 28,5 % cu un motor activ (SOC rămas 17,1 % / 32,8 %; cerința P3: energie ≥ 30 %) — **PASS** la `e273b4b`, în verificare la commitul curent
<!-- /AUTO:pas6 -->

Testul de slăbire a câmpului folosește o rampă de viteză impusă. Timpii lui de accelerare nu sunt performanța
vehiculului; aceea vine din modelul la nivel de vehicul. Starea fiecărui test este în
[`simulink/README.md` § 6](simulink/README.md#6-rezultate).

### Pas 7 – Verificarea completă · [`docs/VERIFICARE_COMPLETA.md`](docs/VERIFICARE_COMPLETA.md)

**Întrebarea:** cât de mult ne putem baza pe rezultate? Documentul spune ce face fiecare model, cât de exacte sunt
rezultatele, ce s-a corectat și unde se găsește fiecare cerință a profesorului.

<!-- AUTO:pas7 -->
- MATLAB/Octave și Python dau aceleași valori (toleranță relativă 10⁻⁶): etapa 2: 254 mărimi, 0 diferențe; etapa 3: 433 mărimi, 0 diferențe; etapa 4: 401 mărimi, 0 diferențe
- testele Simulink din GitHub Actions: 10 din 10 pași trecuți la ultima rulare; fișierele citite de modele s-au schimbat de atunci, deci rezultatele sunt „în verificare” până la rularea următoare
- cerința de proiectare neîndeplinită: rezerva de 30 % a energiei bateriei pe ciclul P3 complet. Modelul de vehicul lasă 13,9 % cu 3 motoare cuplate și 28,5 % cu un singur motor activ
- alte verificări cu rezultat NU, asumate prin proiect: frânarea recuperativă preia 83,4 % (restul este frâna mecanică); modulul SiC la M_max (717,9 A) este peste rezerva de 20 % (≤ 612 A); protecțiile bateriei de 500 A sunt prea mici pentru curentul de vârf (docs/VERIFICARE_COMPLETA.md § 7)
<!-- /AUTO:pas7 -->

### Pas 8 – Figurile interactive · [`design`](design/README.md)

**Întrebarea:** cum arată componentele? Cinci figuri HTML desfăcute pe subansambluri: motorul YM720, modulul de
baterie, pachetul de baterie, unitatea de propulsie spate și grupul de propulsie complet. Ele folosesc numerele
proiectului:

<!-- AUTO:pas8 -->
- pachetul: 190s31p, 5 890 celule P50B, 106,0 kWh, 684 V ridicați la 800 V
- grupul de propulsie: 3 × 172,9 kW pe motor
- unitatea spate: YM720 cu reductor 1:4, 2 772 N·m la roată pe motor (700 N·m × 4 × 0,99)
- câteva valori din figuri sunt mai vechi decât calculele actuale; lista lor este în `design/README.md`
<!-- /AUTO:pas8 -->

### Pas 9 – Raportul și prezentarea (P10–P12) · [`raport`](raport/README.md), [`prezentare`](prezentare/README.md)

**Întrebarea:** ce se predă? Raportul tehnic [`raport/CCA_Raport_Tehnic.docx`](raport/CCA_Raport_Tehnic.docx)
are structura P10–P11 (capitolele 1–8). Se generează cu `node genereaza_raport.js` din aceleași fișiere de rezultate.
Prezentarea de susținere (P12) este în [`prezentare/`](prezentare/README.md). Prezentarea de acolo este încă varianta
veche, cu echivalentul MCC; generatorul ei nu rulează cu rezultatele actuale și se reface separat.

## Rezultatele principale

Fiecare număr spune ce model l-a produs. Calculele (etapele 2–4) sunt scrise de două ori, în MATLAB/Octave și în
Python. Rezultatele Simulink sunt măsurate de GitHub Actions; starea lor vine din `simulink/rezultate/stare_ci.json`.

<!-- AUTO:principale -->
| Mărime | Valoare | Modelul care a produs-o | Verificare | Fișierul cu rezultatul |
|---|---|---|---|---|
| Vehiculul mediu (masă / putere declarată) | 2 355,8 kg / 870,9 kW | media celor 10 vehicule de serie (P1, P2) | MATLAB = Python: 254 mărimi, 0 diferențe | `etapa2-calcule/rezultate/rezultate_python.json` |
| Puterea maximă / nominală la ax | 518,8 / 299,2 kW | calculul P2 (forțe rezistente, aderență µ_a = 0,8) | MATLAB = Python: 254 mărimi, 0 diferențe | `etapa2-calcule/rezultate/rezultate_python.json` |
| Energia necesară în baterie → bateria aleasă | 104,4 kWh → 190s31p, 106,0 kWh | calculul P3 (ciclul de 557 km la 50 km/h, η = 0,8) | MATLAB = Python: 254 mărimi, 0 diferențe | `etapa2-calcule/rezultate/rezultate_python.json` |
| Motoarele și reductorul | 3 × YM720, 1:4; 172,9 kW/motor | tema P4 (catalog YASA + cerințele P2) | MATLAB = Python: 433 mărimi, 0 diferențe | `etapa3-tema-motor/rezultate/rezultate_python.json` |
| Randamentul motorului (nominal / maxim) | 95,98 % / 96,22 % | modelul PMSM d-q (etapa 3, harta 120 × 120) | MATLAB = Python: 433 mărimi, 0 diferențe | `etapa3-tema-motor/rezultate/rezultate_python.json` |
| Curentul maxim de fază | 666,7 A vârf | modelul PMSM: I_max = M_max/K_t | MATLAB = Python: 433 mărimi, 0 diferențe | `etapa3-tema-motor/rezultate/rezultate_python.json` |
| 0–100 km/h (calcul) | 3,66 s (P2); 3,74 s (simularea B) | P2 fără inerția rotoarelor; simularea B cu modelul PMSM (RK4) | MATLAB = Python: 254 mărimi, 0 diferențe; MATLAB = Python: 433 mărimi, 0 diferențe | `etapa2-calcule/rezultate/rezultate_python.json`, `etapa3-tema-motor/rezultate/rezultate_python.json` |
| DC-DC: bobina / condensatorul | 106,8 µH/fază / 1,78 mF | calculul P5 (4 faze, 20 kHz, punctul P_max la 100 km/h) | MATLAB = Python: 401 mărimi, 0 diferențe | `etapa4-convertoare/rezultate/rezultate_python.json` |
| Invertorul: f_PWM / randament la dimensionare | 20 kHz / 98,71 % | calculul P5 (modelul d-q al motorului) | MATLAB = Python: 401 mărimi, 0 diferențe | `etapa4-convertoare/rezultate/rezultate_python.json` |
| Încărcarea 10 → 100 % la 22 kW | 5,31 h | calculul P6 (CC-CV) | MATLAB = Python: 401 mărimi, 0 diferențe | `etapa4-convertoare/rezultate/rezultate_python.json` |
| Pornirea cu PWM real: i_q / i_q* | 460,0 / 459,7 A | Simscape, PMSM cu comutație (`cca_tractiune_YM720`) | **PASS** la `e273b4b`, în verificare la commitul curent | `simulink/rezultate/pmsm_pornire.json` |
| U_dc pe ciclul P3 scurtat | 799,5…803,7 V | Simscape, PMSM cu valori medii (`cca_tractiune_YM720_mediu`) | **PASS** la `e273b4b`, în verificare la commitul curent | `simulink/rezultate/pmsm_ciclu.json` |
| Slăbirea câmpului (test pe rampă până la 220 km/h) | 220,8 km/h; i_d ≥ −192 A; \|i\| ≤ 401 A | Simscape, PMSM cu valori medii | **PASS** la `e273b4b`, în verificare la commitul curent | `simulink/rezultate/pmsm_slabire_camp.json` |
| 0–100 km/h / v_max / a_max (drum orizontal) | 3,74 s / 327,8 km/h / 7,60 m/s² | modelul la nivel de vehicul (`cca_vehicul_YM720`) | **PASS** la `e273b4b`, în verificare la commitul curent | `simulink/rezultate/vehicul_performanta.json` |
| Consumul pe FTP75 | 201,5 Wh/km | modelul la nivel de vehicul | **PASS** la `e273b4b`, în verificare la commitul curent | `simulink/rezultate/vehicul_cicluri.json` |
| Energia rămasă în baterie pe ciclul P3 complet (3 motoare / un motor activ) | 13,9 % / 28,5 % (cerință 30 %); SOC rămas 17,1 % / 32,8 % | modelul la nivel de vehicul (η_DC-DC = 99,54 % din etapa 4, 600 W auxiliare); calculul static al etapei 3 (η_DC-DC = 0,98, fără auxiliare) dă 19,6 % / 34,3 % | **PASS** la `e273b4b`, în verificare la commitul curent | `simulink/rezultate/vehicul_autonomie.json` |
<!-- /AUTO:principale -->

## Glosar

Curenții și tensiunile de fază sunt valori de vârf (amplitudini), ca în blocul `PMSM` din Simscape, dacă nu scrie RMS.

<!-- AUTO:glosar -->
| Simbol | Ce este | Valoarea în proiect | De unde vine |
|---|---|---|---|
| p | numărul de perechi de poli | 10 | ipoteză (YASA nu publică), `ipoteze_masina.json` → `pmsm` |
| K_t | constanta de cuplu: T = K_t·i_q | 1,05 N·m/A | K_t = 1,5·p·ψ |
| ψ | fluxul magneților | 0,070 Wb | ipoteză, aceeași în Simscape |
| L_d = L_q | inductanțele pe axele d și q | 65 µH | ipoteză (magneți pe suprafață) |
| R_s | rezistența unei faze | 22,5 mΩ | din pierderile în cupru la punctul nominal (3,75 kW) |
| V_m | tensiunea de fază maximă folosită de comandă (vârf) | 438,8 V | V_m = k_V·U_dc/√3, k_V = 0,95 |
| I_max | curentul de fază maxim (vârf) | 666,7 A (471,4 A RMS) | M_max/K_t; harta, cu frecările la viteza de colț: 668,7 A |
| I_n | curentul de fază la punctul nominal (vârf) | 335,4 A (237,2 A RMS) | (M_n + cuplul pierderilor mecanice)/K_t |
| n_b | viteza de bază: de aici începe slăbirea câmpului la I_max | 4 936 rot/min la U_dc = 800 V | modelul d-q (etapa 3, § 7); la I_max cuplul depășește anvelopa din catalog, iar pe anvelopă slăbirea începe la 5 004 rot/min |
| n_c | viteza de colț: P_max/M_max | 4 775 rot/min | catalog YM720 |
| n_max | turația maximă | 10 000 rot/min | catalog YM720 |
| f_PWM | frecvența de comutație a invertoarelor și a DC-DC-ului | 20 kHz / 20 kHz | invertor: 12·f_e,max (etapa 4, § 2); DC-DC: alegere de proiectare (etapa 4, § 1, `convertoare.json`) |
| U_dc | tensiunea circuitului intermediar | 800 V | DC-DC-ul o menține constantă |
| U_bat | tensiunea bateriei (min – nominal – max) | 475 – 684 – 798 V | 190 celule în serie |
| T_rec | cuplul maxim de frânare recuperativă pe motor | 426,8 N·m | aderența pe punți (P4) |
| k_rd | raportul reductorului (n_motor/n_roată) | 4 | n_max și v_max (P4) |
<!-- /AUTO:glosar -->

## Cum circulă datele

```
etapa1  registrul vehiculelor ─► etapa2  date_documentare.csv, celula_aleasa.json, motoare_catalog.json
                                   │  P_max, P_n, W_bat, 190s31p
                                   ▼
                                 etapa3  motor_ales.json, ipoteze_masina.json (cheia pmsm: p, L_d, L_q, ψ)
                                   │  YM720, reductor 1:4, R_s, K_t, I_max, limite de cuplu și putere, T_rec, harta PMSM
                                   ▼
                                 etapa4  convertoare.json
                                   │  DC-DC (L, C, f, R_on), invertor (f_PWM), încărcător (CC, CV, I_tăiere)
                                   ▼
                                 simulink  parametri_simulink.m ─► parametri_tractiune.m / parametri_vehicul.m ─► modele
```

## Harta folderelor

```
README.md             această pagină (pornește aici)
etapa1-documentare/   Pas 1 – P1: registrul vehiculelor (Excel + generatorul Python)
etapa-calcul-1/       Pas 2 – C1: dinamica longitudinală a GT 63 (Excel, MATLAB, figuri)
etapa2-calcule/       Pas 3 – P2, P3: date/, matlab/, python/, rezultate/, figuri/, Excel
etapa3-tema-motor/    Pas 4 – P4 + modelul PMSM (C3): date/, matlab/, python/, rezultate/, figuri/
etapa4-convertoare/   Pas 5 – P5, P6: date/, matlab/, python/, rezultate/, figuri/
simulink/             Pas 6 – modelele Simscape cu PMSM și modelul de vehicul: constructori .m, modele/*.slx, rezultate/
docs/                 Pas 7 – VERIFICARE_COMPLETA.md
design/               Pas 8 – figurile interactive ale componentelor (HTML generat din build.mjs)
raport/               Pas 9 – raportul tehnic (.docx) și generatorul lui
prezentare/           Pas 9 – prezentarea de susținere (.pptx) și generatorul ei
research_notes/       notele de cercetare cu fișele tehnice ale componentelor (în engleză)
arhiva/               materialele înlocuite (echivalentul MCC), nefolosite de niciun rezultat
tools/                utilitare: tabelele acestei pagini, lansatorul serverului MCP Perplexity
media/                animații și randări (în lucru)
.github/workflows/    fluxurile GitHub Actions pentru modelele Simulink
```

Blocurile dintre marcajele `<!-- AUTO:... -->` din fișierele README sunt scrise de scripturi. O modificare făcută de
mână acolo se pierde la regenerare.

## Cum se reproduce

| Ce | Comandă |
|---|---|
| calculele unei etape (MATLAB sau GNU Octave 8) | `cd etapaX/matlab; ruleaza_tot` |
| aceleași calcule, în Python, cu comparația MATLAB/Python și tabelele din README-ul etapei | `python3 etapa2-calcule/python/calcule_p2_p3.py`, `python3 etapa3-tema-motor/python/calcule_p4.py`, `python3 etapa4-convertoare/python/calcule_p5p6.py` |
| registrul și figurile C1 | `cd etapa-calcul-1; python3 build_calcul.py CCA_Calcul1_Dinamica_GT63.xlsx; python3 grafice_calcul1.py CCA_Calcul1_Dinamica_GT63.xlsx` |
| modelele Simulink (MATLAB R2023b) | `cd simulink; ruleaza_simulink` sau `verifica_tractiune` / `verifica_vehicul` pentru testele automate |
| tabelul de rezultate Simulink | `python3 simulink/stare_ci.py readme` |
| tabelele acestei pagini și ale verificării | `python3 tools/rezumat_rezultate.py` |
| raportul (Node.js) | `cd raport; npm install; node genereaza_raport.js` |
| prezentarea (Node.js) | `cd prezentare; npm install; node genereaza_prezentare.js` — varianta veche, cu echivalentul MCC; generatorul nu rulează cu rezultatele actuale și se reface separat |

Ordinea contează: etapele 2 → 3 → 4, apoi `tools/rezumat_rezultate.py` și raportul. Programele MATLAB rulează și în
GNU Octave 8. Modelele Simulink au nevoie de MATLAB R2023b; parametrii lor se pot verifica în Octave cu
`cd simulink; p = parametri_tractiune(); pv = parametri_vehicul();`.
