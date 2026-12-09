# CCA – Proiect: sistem de propulsie electrică cu 3 PMSM

Proiectul disciplinei *Concepția Asistată de Calculator a Acționărilor Electrice* (UPB).
Vehicul de referință: **Mercedes-AMG GT 63 4MATIC+ 4-Door Coupé**. Tema se calculează pentru **vehiculul mediu** al
celor 10 vehicule electrice de serie din documentare. Rezultatul: 3 motoare **YASA YM720** (PMSM cu flux axial),
o baterie **Molicel P50B 190s31p** (106 kWh), un DC-DC bidirecțional de 800 V și un încărcător CC-CV, modelate și
simulate în Simulink / Simscape Electrical cu comandă vectorială.

| Document | Pentru ce |
|---|---|
| **[PREZENTARE_PROIECT.md](PREZENTARE_PROIECT.md)** | toate calculele, etapă cu etapă, cu formule și valori, plus legătura fiecărui calcul cu blocurile din Simulink |
| **[raport/CCA_Raport_Tehnic.docx](raport/CCA_Raport_Tehnic.docx)** | raportul tehnic, structura cerută în P10–P11 (capitolele 1–8), generat din aceleași date |
| **[prezentare/CCA_Prezentare_Proiect.pptx](prezentare/CCA_Prezentare_Proiect.pptx)** | prezentarea de susținere (slide-uri), aceeași poveste cu figurile simulărilor |
| **[VERIFICARE_COMPLETA.md](VERIFICARE_COMPLETA.md)** | verificarea completă: ce este modelat în fiecare model, cât de exacte sunt rezultatele, ce s-a corectat, cerințele profesorului și unde se găsesc |
| [simulink/README.md](simulink/README.md) | ghidul modelelor Simulink: ce bloc face ce, de unde vine fiecare parametru, scope-urile |

## Cum se parcurge proiectul (de la cap la coadă)

Fiecare etapă răspunde la o întrebare și predă etapei următoare un fișier de date. Nimic nu se copiază de mână:
modelele Simulink citesc aceleași fișiere JSON pe care le produc calculele.

| # | Întrebarea | Folder | Ce deschizi | Rezultatul care merge mai departe | Curs |
|---|---|---|---|---|---|
| 1 | Ce vehicule există și ce performanțe au? | [`etapa1-documentare`](etapa1-documentare) | `CCA_Etapa1_Documentare.xlsx` | vehiculul mediu: 2 356 kg, 871 kW, accelerație medie 12,4 m/s² (0–100 echivalent 2,24 s), Cx 0,26 | P1 |
| 1b | Ce forțe și puteri apar la vehiculul de referință? | [`etapa-calcul-1`](etapa-calcul-1) | `CCA_Calcul1_Dinamica_GT63.xlsx` | 0–100 km/h al GT 63 este limitat de aderență (µ ≈ 1,19) | C1 |
| 2 | Ce putere trebuie să aibă mașina electrică? Câtă energie trebuie stocată? | [`etapa2-calcule`](etapa2-calcule) | `CCA_Etapa2_Calcule.xlsx`, `matlab/ruleaza_tot.m` | P_max = 519 kW, P_n = 299 kW, W_bat = 104,4 kWh → bateria 190s31p P50B (106 kWh) | P2, P3 |
| 3 | Ce motor alegem și cum se comportă (pierderi, randament, încălzire)? | [`etapa3-tema-motor`](etapa3-tema-motor) | `matlab/ruleaza_tot.m`, `figuri/` | 3 × YM720, reductor 1:4, η_max = 96 %, R_s, limitele de cuplu și putere, frânarea recuperativă 83 %; harta de randament PMSM (model d-q, [§ 6.2](etapa3-tema-motor/README.md#62-harta-pmsm-cum-a-fost-construită-și-din-ce-parametri): cum e construită și din ce parametri) | P4, C3 |
| 4 | Cum legăm bateria de motoare și cum o încărcăm? | [`etapa4-convertoare`](etapa4-convertoare) | `matlab/ruleaza_tot.m`, `figuri/` | DC-DC 4 faze 20 kHz (L = 107 µH, C = 1,78 mF), invertor 10 kHz, încărcător CC-CV 22 kW | P5–P6 |
| 5 | Funcționează sistemul întreg, cu PMSM și comandă vectorială? | [`simulink`](simulink) | `modele/*.slx`, `ruleaza_simulink.m` | ciclul 0–50–0 km/h urmărit, i_q urmărește referința, energia recuperată, încărcarea CC-CV | C3 ex. 2, P4–P6 |

```
etapa1  date_documentare.csv ─► etapa2  celula_aleasa.json, motoare_catalog.json
                                  │  P_max, P_n, W_bat, 190s31p
                                  ▼
                                etapa3  motor_ales.json, ipoteze_masina.json
                                  │  YM720, reductor, R_s, J, limite de cuplu/putere, T_rec
                                  ▼
                                etapa4  convertoare.json
                                  │  DC-DC (L, C, f, R_on), invertor (f_PWM), încărcător (CC, CV, I_tăiere)
                                  ▼
                                simulink  parametri_simulink.m ─► parametri_tractiune.m ─► model_tractiune.m
```

## Modelele Simulink

Toate modelele de proiect sunt construite din **blocuri native** Simulink, Simscape, Simscape Electrical și
Powertrain Blockset, fără blocuri MATLAB Function și fără mașina de curent continuu:

- bateria `Battery (Table-Based)` cu curba măsurată a celulei P50B;
- DC-DC-ul bidirecțional cu 4 faze intercalate;
- pentru fiecare motor YM720: un invertor trifazat `Converter (Three-Phase)` și un bloc `PMSM`;
- comanda vectorială cu i_d = 0: `Park Transform`, PI pe d și q cu decuplare, `Inverse Park Transform`,
  `PWM Generator (Three-phase, Two-level)` cu SVM;
- regulatorul de viteză PI alimentat de profilul de viteză reglabil din `Drive Cycle Source`;
- scope-uri pentru viteză, cuplu, tensiuni, curentul bateriei, SOC, curenții dq și curenții de fază.

| Model (`simulink/modele/`) | Ce arată | Durata simulată |
|---|---|---|
| `cca_tractiune_YM720` | comutația reală (PWM 10/20 kHz, pas 1 µs): curenții de fază, ondulațiile, pornirea | 0,1 s |
| `cca_tractiune_YM720_mediu` | aceeași schemă și comandă, cu convertoare cu valori medii (pas 10 µs): ciclul P3 scurtat 0–50–0 km/h cu frânare recuperativă, energia și SOC | 6,6 s (după profil) |
| `cca_incarcator_P50B` | încărcătorul CC-CV pe același model de baterie | 0,12 s |

În MATLAB R2023b, din `simulink/`: `ruleaza_simulink`. Modelele se construiesc și se verifică automat la fiecare
modificare în GitHub Actions ([.github/workflows/simscape.yml](.github/workflows/simscape.yml)), care adaugă în
depozit fișierele `.slx` și rezultatele măsurate (`simulink/rezultate/`).

Constructorii exemplelor de curs cu mașina de curent continuu (C3 ex. 2 și chopperele P5–P6, Specialized Power
Systems) sunt separați, în [`simulink/exemple_curs`](simulink/exemple_curs/README.md); nu sunt modelul proiectului.

## Structura depozitului

```
etapa1-documentare/   registrul vehiculelor (Excel + generatorul Python)
etapa-calcul-1/       dinamica longitudinală a GT 63 (Excel, MATLAB, figuri)
etapa2-calcule/       P2–P3: date/, matlab/, python/, rezultate/, figuri/, Excel
etapa3-tema-motor/    P4 + C3: date/, matlab/, python/, rezultate/, figuri/
etapa4-convertoare/   P5–P6: date/, matlab/, python/, rezultate/, figuri/
simulink/             modelele de proiect (PMSM): constructori .m, modele/*.slx, rezultate/
  exemple_curs/       exemplele de curs cu MCC (separate)
prezentare/           prezentarea de susținere (.pptx) și generatorul ei
scripts/              generatorul PREZENTARE_PROIECT.md
```

## Reproducere

| Ce | Comandă |
|---|---|
| calculele unei etape (MATLAB sau GNU Octave 8) | `cd etapaX/matlab; ruleaza_tot` |
| aceleași calcule, independent, în Python | `python3 etapaX/python/calcule_*.py` |
| modelele Simulink (MATLAB R2023b) | `cd simulink; ruleaza_simulink` (sau `verifica_tractiune` pentru testele automate) |
| prezentarea Markdown | `python3 scripts/prezentare_proiect.py` |
| prezentarea PowerPoint (Node.js) | `cd prezentare; npm install; node genereaza_prezentare.js` |

Programele MATLAB rulează și în GNU Octave 8; fiecare etapă are și o implementare Python independentă, cu care
rezultatele au fost comparate (diferențe sub 10⁻⁶).
