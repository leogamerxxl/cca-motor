# Arhivă – etapa 3 cu echivalentul MCC (cursul C3)

Aici este versiunea veche a etapei 3. Ea descria motorul YM720 cu **echivalentul de mașină de curent continuu (MCC)**
din cursul C3: U = E + R_a·I, E = k·Φ·Ω, T = k·Φ·I, cu slăbire de câmp ideală prin Φ/Φ_n, un curent echivalent
I = P1/U și un chopper în locul invertorului trifazat.

Proiectul folosește acum numai modelul **PMSM d-q** din [`../../../etapa3-tema-motor`](../../../etapa3-tema-motor/README.md).
**Niciun rezultat al proiectului nu mai vine din fișierele de aici.** Ele sunt păstrate ca istoric și ca exemplu de
rezolvare a exercițiilor din C3 cu modelul MCC.

## Ce conține

| Fișier | Conținut |
|---|---|
| `matlab/identificare_mcc.m`, `punct_functionare.m`, `harta_randament.m`, `caracteristici_mecanice.m` | modelul MCC: R_a, k, viteza de bază, diagrama de puteri, harta 6.1, caracteristicile mecanice n = f(T_ax) |
| `matlab/derivata_mcc.m`, `simulari.m`, `simulare_ansamblu.m`, `parametri_model.m` | simulările RK4 A (pornire la U_p), B (accelerare cu Φ = Φ_n·Ω_b/Ω), D (rampă de tensiune) și C (ansamblu cu MCC) |
| `matlab/vechi/` | versiunile vechi ale fișierelor care există și în etapa 3 actuală (`tema_proiect`, `incalzire`, `eficienta_palier`, `rk4`, `main_*`, `ruleaza_tot`). Sunt într-un subfolder separat, ca să nu le acopere pe cele noi pe calea MATLAB |
| `python/model_p4_mcc.py`, `python/calcule_p4_mcc.py` | copia înghețată a implementării Python vechi |
| `date/ipoteze_masina_mcc.json` | fișierul de ipoteze în forma veche (cu parametrii simulărilor MCC) |
| `figuri/` | figurile vechi: harta MCC, diagrama de puteri MCC, caracteristicile mecanice, simulările A, B, C, D, schema bloc cu chopper, comparațiile PMSM–MCC |
| `rezultate/` | rezultatele vechi (MATLAB și Python) |
| `README_etapa3_mcc.md` | README-ul vechi al etapei 3, cu toate tabelele MCC |

Copiile sunt înghețate: nu se mai rulează și nu se mai actualizează. Scripturile vechi caută datele în
`etapa3-tema-motor/date/`, unde cheile simulărilor MCC nu mai există; pentru o rulare ar trebui folosit
`date/ipoteze_masina_mcc.json`.

## Folosire

Nicio parte a proiectului nu mai adaugă acest folder pe calea MATLAB. Etapa 4 și `simulink/parametri_simulink.m`
folosesc numai funcțiile PMSM din etapa 3 (`calibrare_pierderi`, `identificare_pmsm`, `punct_pmsm`,
`sarcina_vehicul`). Exercițiul vechi cu chopperul din etapa 4 este în [`../etapa4`](../etapa4/README.md).
