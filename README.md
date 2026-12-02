# CCA – Proiect: sistem de propulsie electrică

Proiectul disciplinei *Concepția Asistată de Calculator a Acționărilor Electrice* (UPB). Vehicul de referință:
Mercedes-AMG GT 63 4MATIC+ 4-Door Coupé; tema este calculată pentru vehiculul mediu al celor 10 vehicule electrice
de serie din documentare.

**Prezentarea întregului proiect, cu toate calculele: [PREZENTARE_PROIECT.md](PREZENTARE_PROIECT.md)**

| Folder | Conținut | Suport de curs |
|---|---|---|
| [`etapa1-documentare`](etapa1-documentare) | Datele vehiculelor (registrul Excel cu surse) | P1 |
| [`etapa-calcul-1`](etapa-calcul-1) | Dinamica longitudinală a vehiculului de referință | C1 |
| [`etapa2-calcule`](etapa2-calcule) | Puterea mașinii electrice, energia pe ciclu, bateria (Matlab, Python, Excel) | P2, P3 |
| [`etapa3-tema-motor`](etapa3-tema-motor) | Tema de proiect, schema bloc, modelul MCC al mașinii, pierderi, hărți de randament, încălzire, simulări | P4, C3 |
| [`etapa4-convertoare`](etapa4-convertoare) | DC-DC bidirecțional, chopperul invertorului, încărcătorul CC-CV, simulări cu comutație | P5-P6 |
| [`simulink`](simulink) | Acționarea cu 3 PMSM YM720, invertoare trifazate cu comandă vectorială, DC-DC cu 4 faze și bateria P50B, plus încărcătorul CC-CV (Simscape Electrical R2023b); exemplele de curs sunt separate | C3 ex. 2, P4–P6 |

## Modelele Simulink

Toate modelele de proiect sunt construite din blocuri native Simulink, Simscape și Simscape Electrical (fără blocuri
MATLAB Function și fără mașina de curent continuu), cu datele reale ale componentelor: bateria `Battery (Table-Based)`
cu curba măsurată a celulei Molicel P50B (190s31p), DC-DC-ul bidirecțional cu 4 faze din etapa 4, câte un invertor
trifazat (`Converter (Three-Phase)`) și un bloc `PMSM` pentru fiecare din cele trei motoare YASA YM720, cu comandă
vectorială (`Park Transform`, PI pe d și q, decuplare, `Inverse Park Transform`, `PWM Generator (Three-phase, Two-level)` cu modulație vectorială (SVM)).

| Model (`simulink/modele/`, construit de `model_tractiune`) | Ce arată | Durata simulată |
|---|---|---|
| `cca_tractiune_YM720` | comutația reală (PWM 10/20 kHz, pas 1 µs): curenții de fază, ondulațiile, pornirea | 0,1 s |
| `cca_tractiune_YM720_mediu` | aceeași schemă și aceeași comandă, cu convertoarele native cu valori medii (pas 10 µs): ciclul P3 scurtat 0–50–0 km/h (palier 2 s) cu frânare recuperativă, energia și SOC | 6,6 s |
| `cca_incarcator_P50B` | încărcătorul CC-CV pe același model de baterie: implicit pornirea în CC cu comutație; faza CV și oprirea la curentul de tăiere pornind de la un SOC apropiat de 1 (ca în `verifica_tractiune`) | 0,12 s |

În MATLAB, din `simulink/`: `ruleaza_simulink`. Detalii, date și ipoteze: [simulink/README.md](simulink/README.md).
Modelele se construiesc și se verifică automat la fiecare modificare, pe MATLAB R2023b, în GitHub Actions
([.github/workflows/simscape.yml](.github/workflows/simscape.yml)).

Programele Matlab rulează și în GNU Octave 8; fiecare etapă are și o implementare Python independentă, cu care
rezultatele au fost comparate. Prezentarea se regenerează cu `python3 scripts/prezentare_proiect.py`.
