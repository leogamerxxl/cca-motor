[← Pas anterior](../etapa4-convertoare/README.md) · [Acasă](../README.md) · [Pas următor →](../docs/VERIFICARE_COMPLETA.md)

# Simulink: acționarea cu 3 × PMSM YM720 și bateria Molicel P50B

Acesta este ultimul pas de calcul al proiectului. Modelele Simulink pun împreună ce s-a calculat în etapele 2–4:
bateria, DC-DC-ul, invertoarele, motoarele și vehiculul. Toate valorile vin din aceleași fișiere de date ca
calculele (`parametri_simulink.m` apelează scripturile etapelor 2, 3 și 4).

Modelele au nevoie de MATLAB R2023b. În acest depozit ele sunt construite și rulate de GitHub Actions: fișierele
`.slx` din `modele/` și rezultatele din `rezultate/` sunt scrise de acolo. Starea ultimei rulări este în tabelul din [§ 6](#6-rezultate).

## 1. Cele patru modele

| Model (`modele/`) | Ce este | Pas de calcul | Durata simulată | Ce arată |
|---|---|---|---|---|
| `cca_tractiune_YM720` | acționarea completă cu **comutație reală** (punți cu tranzistoare, PWM) | 1 µs | 0,1 s (pornirea) | curenții de fază, ondulațiile, comanda vectorială în interiorul unei perioade PWM |
| `cca_tractiune_YM720_mediu` | **aceeași schemă și aceeași comandă**, cu convertoare cu valori medii | `p.TsMediu` = 5 µs | tot profilul `p.profil` (ciclul P3 scurtat, 6,6 s) | urmărirea vitezei, tensiunile, curentul bateriei, energia, SOC; testul de slăbire a câmpului |
| `cca_incarcator_P50B` | încărcătorul CC-CV pe același model de baterie | 1 µs | 0,12 s | curentul CC, tensiunea CV, oprirea la curentul de tăiere |
| `cca_vehicul_YM720` | modelul **la nivel de vehicul**, fără comutație și fără curenți de fază | 10 ms | ciclul ales (FTP75: 2 474 s; P3 complet: 557 km) | consumul pe ciclu, performanțele pe pante, autonomia |

Primele trei se construiesc cu `model_tractiune.m` și se verifică cu `verifica_tractiune.m`. Al patrulea se
construiește cu `model_vehicul.m` și se verifică cu `verifica_vehicul.m`.

Varianta cu comutație ar avea nevoie de milioane de pași pentru ciclul P3. De aceea ciclul se rulează pe varianta cu
valori medii, iar varianta cu comutație arată doar pornirea.

Toate modelele folosesc **numai blocuri native** Simulink, Simscape, Simscape Electrical și Powertrain Blockset. Nu
există blocuri MATLAB Function.

Convenția de semn: curentul bateriei este pozitiv la descărcare. Cuplul și viteza sunt pozitive la mers înainte. La
frânarea recuperativă cuplul electric și curentul bateriei sunt negative.

## 2. Lanțul de putere (`cca_tractiune_YM720`, `_mediu`)

```
Baterie P50B ─► DC-DC bidirecțional ─► magistrala 800 V ─┬─► invertor trifazat 20 kHz ─► PMSM YM720 (față)
  190s31p         4 faze, 20 kHz         (condensator)   ├─► invertor trifazat 20 kHz ─► PMSM YM720 (spate stânga)
                  defazate cu 90°                        └─► invertor trifazat 20 kHz ─► PMSM YM720 (spate dreapta)
                                              cele trei rotoare ─► inerția vehiculului + cuplul rezistent
```

Pas cu pas, de la baterie spre roți:

1. **Bateria** – blocul `Battery (Table-Based)`. Curba OCV(SOC) este curba celulei P50B măsurată la 0,2C (etapa 4),
   înmulțită cu 190 celule în serie. Rezistența internă este DCIR-ul celulei × 190 / 31. Capacitatea este 31 × 5 Ah.
2. **DC-DC-ul bidirecțional cu 4 faze** – pentru fiecare fază o bobină și o semipunte (`Ideal Semiconductor Switch`
   cu diodă, R_on SiC). În varianta medie semipunta este blocul `Average-Value DC-DC Converter`. Bobina, frecvența
   (20 kHz) și condensatorul magistralei vin din dimensionarea etapei 4.
3. **Magistrala de 800 V** – blocul `Capacitor`, încărcat inițial la 800 V. Cele trei invertoare sunt legate în
   paralel pe ea.
4. **Invertorul trifazat** al fiecărui motor – blocul `Converter (Three-Phase)` cu 6 comutatoare SiC, comandat prin
   `Six-Pulse Gate Multiplexer`. Frecvența PWM este 20 kHz: la 10 000 rot/min și 10 perechi de poli frecvența
   electrică este 1 667 Hz, iar comanda primește cel puțin 12 eșantioane pe perioadă (etapa 4, § 2). În varianta
   medie invertorul este `Average-Value Voltage Source Converter (Three-Phase)` și nu are pierderi de conducție.
5. **Motorul** – blocul `PMSM`, cu un `Current Sensor (Three-Phase)` pe faze și un `Ideal Torque Sensor` pe arbore
   (cuplul măsurat). Parametrii sunt cei din etapa 3: p = 10, L_d = L_q = 65 µH, ψ = 0,07 Wb, R_s = 22,5 mΩ,
   J = 0,2 kg·m². YASA nu publică p, L_d, L_q și ψ; ele sunt ipoteze din `etapa3-tema-motor/date/ipoteze_masina.json`
   (cheia `pmsm`), aceleași ca pentru harta de randament din etapa 3.
6. **Vehiculul** – cele trei rotoare sunt pe același arbore cu blocul `Inertia` (masa vehiculului raportată prin
   reductorul 1:4 și raza roții). Un `Ideal Torque Source` aplică cuplul rezistent: rularea, aerodinamica, panta
   drumului (`p.panta`) și frâna mecanică.

`parametri_tractiune.m` verifică ipotezele motorului înainte de construire: cuplul maxim la viteza de colț
P_max/M_max trebuie să fie realizabil cu U_dc = 800 V, iar n_max trebuie să fie atins cu slăbire de câmp. Dacă una
din condiții nu este îndeplinită, construirea se oprește cu un mesaj.

## 3. Comanda

### 3.1 Comanda vectorială a fiecărui motor (subsistemul `Comanda vectoriala`)

Comanda este eșantionată la frecvența PWM (T_i = 1/20 kHz = 50 µs). Ordinea blocurilor este cea a unui invertor real:

1. **Transformata Park** (`Park Transform`, axa d aliniată cu faza a): i_abc → i_d, i_q. Curenții sunt eșantionați
   cu o perioadă în urmă, deci transformata folosește unghiul din momentul măsurării, θ_e − ω_e·T_i.
2. **Slăbirea câmpului** – din limita de tensiune, calculată cu U_dc măsurat:
   ψ_disp = k_V·(U_dc/√3)/|ω_e|, cu k_V = 0,95 (rezerva de tensiune);
   i_d* = min(0, (√(ψ_disp² − (L_q·i_q*)²) − ψ)/L_d), limitat la [−I_max, 0].
   Sub viteza de bază ψ_disp > ψ, deci i_d* = 0. Peste ea i_d* devine negativ.
3. **Cercul de curent** – |i_q*| ≤ √(I_max² − i_d*²), cu I_max = M_max/K_t ≈ 667 A (vârf pe fază). Curentul de fază
   nu depășește I_max nici în slăbirea câmpului (protecția PMSM).
4. **Două regulatoare PI** (`Discrete PID Controller`), pe d și pe q: K_p = L·ω_i, K_i = R_s·ω_i, cu ω_i = 2π·500 rad/s.
   Ieșirea este limitată la ±U_dc/√3, cu anti-windup prin blocarea integratorului.
5. **Decuplarea** cu blocuri Gain / Product / Sum: v_d = PI_d − ω_e·L_q·i_q, v_q = PI_q + ω_e·(L_d·i_d + ψ).
6. **Compensarea întârzierii** – tensiunea calculată acum se aplică în medie după 1,5 perioade de eșantionare. Unghiul
   pentru transformata Park inversă este avansat cu 1,5·ω_e·T_i.
7. **Transformata Park inversă** (`Inverse Park Transform`) → tensiunile de referință abc.
8. **`PWM Generator (Three-phase, Two-level)`** cu modulație vectorială (SVM) → cele 6 porți ale invertorului. Varianta
   medie folosește ieșirea „ModWave” a aceluiași generator.

### 3.2 Regulatorul de viteză (subsistemul `Reglare viteza si franare`)

- **Profilul de viteză** vine din blocul `Drive Cycle Source` (Powertrain Blockset), care citește tabelul `p.profil`
  [s, km/h]. Implicit este ciclul P3 scurtat (rampa din etapa 3 până la 50 km/h, palier 2 s, frânare, oprire). Fără
  Powertrain Blockset, constructorul pune în loc un `1-D Lookup Table` cu același tabel.
- **PI de viteză**: eroarea de viteză → cuplul cerut, limitat la ±T_drive. Câștigurile sunt calculate pentru
  ω_w = 10 rad/s (ipoteza `C_wn_viteza` din etapa 3) și inerția raportată la un motor.
- **Limitele de cuplu**: cuplul maxim și puterea maximă / ω la tracțiune; T_rec și puterea maximă / ω la recuperare.
  Limita de tracțiune scade liniar lângă U_min și lângă SOC 0, iar limita de recuperare lângă U_max și lângă SOC 1.
- **Frâna mecanică** preia diferența dintre cuplul cerut la frânare și cuplul electric permis.
- Ieșirea este i_q* = T/K_t pentru cele trei comenzi vectoriale.

### 3.3 Reglarea DC-DC-ului (subsistemul `Reglare DC-DC`)

PI de tensiune pe magistrala de 800 V (150 Hz) → curentul total al bateriei, redus lângă U_min / U_max → referința
pe fază (÷ 4) → PI de curent pe fiecare fază (1 kHz) → factorul de umplere (U_bat − u)/U_dc → `PWM Generator` nativ.
Purtătoarea fazei k este întârziată cu (k − 1)·T/4, deci fazele sunt defazate cu 90°.

Bucla de tensiune este mai rapidă decât polul instabil pe care îl introduc invertoarele la putere constantă
(comentariul din `parametri_tractiune.m` dă calculul).

## 4. Încărcătorul (`cca_incarcator_P50B`)

O sursă continuă de 880 V reprezintă ieșirea redresorului PFC de 22 kW din etapa 4. Un comutator, o diodă de nul și o
bobină alimentează același model de pachet P50B. PI-ul de tensiune limitează tensiunea la 798 V, iar curentul cerut
la curentul CC din etapa 4. PI-ul de curent dă factorul de umplere, iar modulatorul comandă comutatorul la 45 kHz.
Logica de terminare oprește încărcarea când, în zona CV, curentul scade sub curentul de tăiere. Fereastra implicită
de 0,12 s arată comutația la pornire. Testul CV pornește de la un SOC apropiat de 1, cu capacitatea reală de 155 Ah.

## 5. Modelul la nivel de vehicul (`cca_vehicul_YM720`)

Este un model rapid, cu pas de 10 ms, construit cu blocurile cerute în cursul C4:

1. **`Drive Cycle Source`** – ciclul de viteză (implicit FTP75); alternativ, ciclul P3 complet din tabel sau
   accelerarea la maxim.
2. **Șoferul** – un PI de viteză cu ieșirea între −1 (frânare) și 1 (tracțiune).
3. **Limitele motoarelor** – cuplul la aderență, puterea sistemului, T_rec la recuperare, n_max.
4. **Pierderile fiecărui YM720** – un tabel 2-D cuplu × turație calculat cu harta PMSM d-q din etapa 3 (§ 6), cu
   aceiași p, L_d, L_q, ψ, R_s ca blocul PMSM din Simscape.
5. **Convertoarele** – randamentul invertorului (98,5 %, ipoteză verificată în etapa 4, § 2) × randamentul DC-DC
   calculat în etapa 4. Acesta conține numai pierderile tranzistoarelor, deci este optimist față de ipoteza
   etapelor 3 și 4 (vezi observațiile din § 6.2).
6. **Sistemele auxiliare** – 600 W la 12 V, printr-un DC-DC 800 V → 12 V cu randament 95 % (ipoteze).
7. **`Datasheet Battery`** – celula P50B (curba OCV, 12,8 mΩ), 190s31p.
8. **Vehiculul** – masa cu inerția rotoarelor, rularea, aerodinamica, panta.

Modelul nu are comutație și nici curenți de fază. Acelea sunt în `cca_tractiune_YM720*`.

## 6. Rezultate

Fiecare test scrie un fișier JSON în `rezultate/`. Pasul de commit al fiecărui flux din GitHub Actions scrie și
[`rezultate/stare_ci.json`](rezultate/stare_ci.json): commitul testat, fluxul și rezultatul fiecărui pas
(`success` / `failure` / `skipped`). Un rezultat eșuat se publică și el, dar apare marcat ca eșuat.

Tabelul de mai jos este generat de `python3 simulink/stare_ci.py readme` din aceste fișiere. Coloana „Criterii”
recalculează din JSON verificările din `verifica_tractiune.m` și `verifica_vehicul.m`. „Valori scrise la” este
commitul la care valorile din fișier s-au schimbat ultima dată. **PASS** înseamnă că pasul din CI a trecut și că
valorile din fișier respectă criteriile.

<!-- AUTO:rezultate -->
| Test (pasul din CI) | Fișier în `rezultate/` | Valori | Criterii (recalculate din JSON) | Valori scrise la | Ultima rulare CI | Stare |
|---|---|---|---|---|---|---|
| construirea și compilarea modelelor Simscape (`build`) | — | — | — | — | [`e273b4b`: success](https://github.com/leogamerxxl/cca-motor/actions/runs/48360367198) | **PASS** la `e273b4b`; **în verificare** la commitul curent (§ 6.1) |
| exportul parametrilor modelelor (`capturi`) | `parametri_tractiune.json` | f_PWM invertor 20 kHz, DC-DC 20 kHz; L_dc 107,05 µH, C_dc 1,775 mF; R_s 22,5 mΩ; I_max 666,7 A; k_V 0,95 | ✓ tensiunea la viteza de colț ≤ U_dc/√3 | `867c37e` | [`e273b4b`: success](https://github.com/leogamerxxl/cca-motor/actions/runs/48360367198) | **PASS** la `e273b4b`; **în verificare** la commitul curent (§ 6.1) |
| încărcătorul CC-CV (`incarcator`) | `incarcator.json` | CC 26,77 A (referință 26,75 A); CV 797,82 V (referință 798 V), 11,10 A; oprire: 0,0001 A | ✓ \|I_CC − ref\| < 12 %<br>✓ CV: \|U − U_CV\| < 0,6 V, I_tăiere < I < I_CC, neoprit<br>✓ oprire la I_tăiere: oprit, \|I\| < 0,2 A | `df26482` | [`e273b4b`: success](https://github.com/leogamerxxl/cca-motor/actions/runs/48360367198) | **PASS** la `e273b4b`; **în verificare** la commitul curent (§ 6.1) |
| pornirea cu PWM real (`pornire`) | `pmsm_pornire.json` | i_q 460,0 A (referință 459,7 A), i_d −1,5 A; cuplu măsurat 468,0 N·m (electric 482,7 N·m); U_dc 788,9…805,5 V; PWM 20 kHz | ✓ \|i_q − i_q*\| < 10 %<br>✓ \|i_d\| < 10 % din i_q* (sub viteza de bază i_d* = 0)<br>✓ \|T_măsurat − T_electric\| < 15 %<br>✓ ω > 0, I_bat medie > 0 | `867c37e` | [`e273b4b`: success](https://github.com/leogamerxxl/cca-motor/actions/runs/48360367198) | **PASS** la `e273b4b`; **în verificare** la commitul curent (§ 6.1) |
| ciclul P3 scurtat, varianta medie (`ciclu`) | `pmsm_ciclu.json` | v max 50,33 km/h, eroare max 2,01 km/h; U_dc 799,5…803,7 V; I celulă −8,25…13,67 A; descărcat 83,8 Wh, încărcat 43,1 Wh | ✓ 47 < v max < 53 km/h, \|v final\| < 1 km/h<br>✓ 0,88 < U_dc/800 V < 1,12<br>✓ −25 A < I celulă < 60 A<br>✓ energie recuperată la frânare > 1 Wh<br>✓ bilanțul de sarcină < 2·10⁻⁵ | `867c37e` | [`e273b4b`: success](https://github.com/leogamerxxl/cca-motor/actions/runs/48360367198) | **PASS** la `e273b4b`; **în verificare** la commitul curent (§ 6.1) |
| slăbirea câmpului până la 220 km/h (`slabire`) | `pmsm_slabire_camp.json` | v max 220,8 km/h; i_d min −192 A; \|i\| max 401 A (I_max 667 A); U_dc 779…843 V; 0–100 5,45 s, 0–200 11,99 s (urmează rampa referinței) | ✓ v max > 205 km/h<br>✓ i_d min < −30 A (slăbirea câmpului activă)<br>✓ \|i\| max < 1,05·I_max<br>✓ 0,88 < U_dc/800 V < 1,12 | `867c37e` | [`e273b4b`: success](https://github.com/leogamerxxl/cca-motor/actions/runs/48360367198) | **PASS** la `e273b4b`; **în verificare** la commitul curent (§ 6.1) |
| construirea modelului la nivel de vehicul (`vbuild`) | — | — | — | — | [`e273b4b`: success](https://github.com/leogamerxxl/cca-motor/actions/runs/48360367167) | **PASS** la `e273b4b`; **în verificare** la commitul curent (§ 6.1) |
| ciclul FTP75 (`cicluri`) | `vehicul_cicluri.json` | FTP75: 17,77 km, 201,5 Wh/km la baterie, recuperat 24,1 %, eroare max 1,19 km/h | ✓ ciclul FTP75 rulat<br>✓ FTP75: eroare < 3 km/h, SOC bloc = numărare (±0,005) | `1ce45fd` | [`e273b4b`: success](https://github.com/leogamerxxl/cca-motor/actions/runs/48360367167) | **PASS** la `e273b4b`; **în verificare** la commitul curent (§ 6.1) |
| accelerarea la maxim pe pante 0–30 % (`performanta`) | `vehicul_performanta.json` | pe drum orizontal: 0–100 3,74 s, 0–200 9,81 s, v max 327,8 km/h; panta maximă la pornire 78,7 % | ✓ \|t 0–100 − 3,66 s (P2)\| < 0,4 s<br>✓ v max ≥ 315 km/h<br>✓ v max scade cu panta | `c00cdda` | [`e273b4b`: success](https://github.com/leogamerxxl/cca-motor/actions/runs/48360367167) | **PASS** la `e273b4b`; **în verificare** la commitul curent (§ 6.1) |
| autonomia pe ciclul P3 complet (`autonomie`) | `vehicul_autonomie.json` | ciclul P3 complet: 557,2 km, 163,3 Wh/km; la sfârșit SOC 17,1 % și energie 13,9 % (3 motoare), SOC 32,8 % și energie 28,5 % (un motor activ); cerința P3: energie ≥ 30 % | ✓ 550 < distanța < 565 km<br>✓ SOC final > 0<br>✓ un motor activ consumă mai puțin | `1ce45fd` | [`e273b4b`: success](https://github.com/leogamerxxl/cca-motor/actions/runs/48360367167) | **PASS** la `e273b4b`; **în verificare** la commitul curent (§ 6.1) |

> Secțiunea simscape a fost reconstruită din API-ul GitHub Actions (rularea 48360367198), înainte ca fluxul să scrie singur acest fișier. În acea rulare toate testele au trecut, dar pasul de commit a eșuat (conflict pe figurile PNG cu rularea anterioară), deci fișierele din rezultate/ sunt cele scrise la 867c37e (rularea 48345418618, toți pașii success). Fișierele JSON din artefactul rulării 48360367198 au exact aceleași valori.
> Secțiunea vehicul a fost reconstruită din API-ul GitHub Actions (rularea 48360367167, toți pașii success), înainte ca fluxul să scrie singur acest fișier. Rularea a dat aceleași valori JSON ca fișierele din rezultate/, de aceea commitul ei (4d4bb85) a schimbat numai modelul .slx și figurile.
<!-- /AUTO:rezultate -->

### 6.1 Parametrii rulării față de calculele actuale

Starea **în verificare** se stabilește separat pentru fiecare flux: după commitul testat de flux s-a schimbat cel puțin
un fișier pe care fluxul îl citește (căile din `on: push: paths` ale fluxului, fără `.github/`). Rezultatele sunt
atunci ale rulării anterioare și se refac la rularea următoare, pe care aceeași modificare o declanșează. Tabelul
arată în plus ce parametri ai modelului cu PMSM diferă: compară parametrii modelului testat
(`rezultate/parametri_tractiune.json`, citiți din spațiul de lucru al modelului salvat) cu calculele actuale ale
etapelor 3 și 4.

<!-- AUTO:parametri -->
| Parametru | Ce este | În ultima rulare CI | Calculul actual | Sursa calculului | Diferență |
|---|---|---|---|---|---|
| `p.Ldc` | bobina DC-DC [µH] | 107,05 | 106,82 | etapa 4, `dcdc.L` | 0,22 % |
| `p.Cdc` | condensatorul circuitului intermediar [mF] | 1,7754 | 1,7793 | etapa 4, `dcdc.C` | −0,22 % |
| `p.Idis` | curentul maxim al bateriei [A] | 1 201,7 | 1 204,3 | etapa 4, `dcdc.I_bat_max` | −0,22 % |
| `p.finv` | frecvența PWM a invertorului [kHz] | 20 | 20 | etapa 4, `invertor.f_pwm` | aceeași valoare |
| `p.Rs` | rezistența de fază [mΩ] | 22,50 | 22,50 | etapa 3, `pmsm.Rs` | aceeași valoare |
| `p.Imax` | curentul maxim de fază (vârf) [A] | 666,7 | 666,7 | etapa 3, `pmsm.I_FOC` | aceeași valoare |
| `p.pp` | perechi de poli | 10 | 10 | etapa 3, `pmsm.pp` | aceeași valoare |
| `p.Ld` | L_d [µH] | 65 | 65 | etapa 3, `pmsm.Ld` | aceeași valoare |
| `p.psi` | ψ [Wb] | 0,070 | 0,070 | etapa 3, `pmsm.psi` | aceeași valoare |
| `p.kV` | rezerva de tensiune k_V | 0,95 | 0,95 | etapa 3, `pmsm.kV` | aceeași valoare |

3 parametri diferă de calculele actuale: rezultatele de mai sus sunt ale rulării anterioare și se refac la următoarea rulare a fluxurilor din GitHub Actions.

Fișierele citite de fiecare flux, față de commitul testat:

- `simscape`: 43 fișiere citite de flux s-au schimbat după `e273b4b` (`etapa3-tema-motor/date/ipoteze_masina.json`, `etapa3-tema-motor/matlab/acceleratie_arbore.m`, `etapa3-tema-motor/matlab/calibrare_pierderi.m`, `etapa3-tema-motor/matlab/caracteristici_mecanice.m`, `etapa3-tema-motor/matlab/caracteristici_pmsm.m`, `etapa3-tema-motor/matlab/derivata_mcc.m` și încă 37): **în verificare**.
- `vehicul`: 44 fișiere citite de flux s-au schimbat după `e273b4b` (`etapa3-tema-motor/date/ipoteze_masina.json`, `etapa3-tema-motor/matlab/acceleratie_arbore.m`, `etapa3-tema-motor/matlab/calibrare_pierderi.m`, `etapa3-tema-motor/matlab/caracteristici_mecanice.m`, `etapa3-tema-motor/matlab/caracteristici_pmsm.m`, `etapa3-tema-motor/matlab/derivata_mcc.m` și încă 38): **în verificare**.
<!-- /AUTO:parametri -->

### 6.2 Cum se citesc rezultatele

- **Pornirea cu PWM** este sub viteza de bază, deci comanda cere i_d* = 0. Testul verifică urmărirea lui i_q, faptul
  că i_d rămâne aproape de zero și că cuplul măsurat pe arbore este cel cerut.
- **Ciclul P3 scurtat** are palierul de 50 km/h scurtat la 2 s (în etapa 3 palierul are 5 s), deci energiile nu se
  compară direct cu cele din etapa 3.
- **Slăbirea câmpului** se testează pe varianta medie cu referința `p.profil = [0 0; 12 220; 16 220]`
  (`verifica_tractiune.m`): o rampă până la 220 km/h în 12 s, mai rapidă decât poate vehiculul peste viteza de bază.
  Timpii 0–100 și 0–200 din acest test urmează rampa referinței, deci **nu** sunt performanțele vehiculului.
  Testul arată că peste viteza de bază comanda face i_d < 0 fără să depășească I_max și fără să scoată magistrala din
  banda de ±12 %. Performanțele (0–100, v_max) sunt cele din modelul la nivel de vehicul.
- **Istoric:** testul de slăbire a câmpului a **eșuat la commitul `f493a11`**: v max 152,2 km/h, |i| până la
  2 060 A față de I_max = 667 A, U_dc între 520 și 1 020 V (fișierul `pmsm_slabire_camp.json` din commitul `29a6115`).
  Au urmat corecturile `5f031c1` (transformata Park folosește unghiul din momentul eșantionării; PWM 20 kHz) și
  `867c37e` (pasul variantei medii ≤ 1/(10·f_PWM)). Valorile din tabel sunt cele de după aceste corecturi.
- Rezultatele energetice ale modelelor Simscape nu includ pierderile de comutație, pierderile în fier și efectele
  termice. În varianta medie invertoarele nu au nici pierderi de conducție. Pierderile motorului sunt incluse în
  modelul la nivel de vehicul, prin harta PMSM.

Figurile scrise de aceleași teste: `pmsm_pornire_pwm.png`, `pmsm_ciclu.png`, `pmsm_slabire_camp.png`,
`vehicul_cicluri.png`, `vehicul_performanta.png`, `vehicul_autonomie_p3.png`.

Observații scrise de `python3 simulink/stare_ci.py readme` din aceleași fișiere:

<!-- AUTO:note -->
- Testul Simscape de slăbire a câmpului acoperă începutul zonei de slăbire: până la 220,8 km/h (≈ 6 695 rot/min din 10 000), cu i_d ≥ −192 A și |i| ≤ 401 A. Slăbirea adâncă, până la v_max (i_d = −417 A la 9 577 rot/min) și n_max (i_d = −540 A), este verificată numai cu modelul d-q cvasistatic al etapei 3 și prin harta de pierderi folosită de modelul de vehicul. În același test magistrala urcă până la 843 V, cu 5,3 % peste tensiunea maximă a motoarelor (800 V, `motor_ales.json`). Criteriul testului este banda de ±12 %, deci testul trece, dar vârful este în afara domeniului motorului. Modulul SiC rămâne sub 960 V (80 % din 1 200 V). Remedii: o buclă de tensiune DC-DC mai rapidă sau limitarea puterii recuperate.
- Rezerva pe ciclul P3 complet: cerința de 30 % din P3 este o rezervă de **energie** (W_bat = W_stocată/(1 − 0,3)). SOC-ul rămas (17,1 % cu 3 motoare, 32,8 % cu un motor activ) nu se compară direct cu ea: la SOC mic tensiunea celulei este mică. Energia rămasă (∫OCV dq, `rezerva_energie.m`) este 13,9 %, respectiv 28,5 %. Nici cu un singur motor activ cerința nu este îndeplinită. Calculul static al etapei 3 nu include consumul sistemelor auxiliare; modelul de vehicul îl include.
- Modelul de vehicul folosește pentru DC-DC randamentul calculat în etapa 4 (99,54 %, numai pierderile tranzistoarelor). Etapa 4 îl consideră optimist și păstrează în calcule ipoteza de 98 %, folosită și de etapa 3. Consumul și rezerva din modelul de vehicul sunt deci puțin optimiste față de această ipoteză.
- Figura `pmsm_pornire_pwm.png` are în titlu „PWM 10 kHz”, scris fix în scriptul de la `867c37e`. Rularea a folosit 20 kHz (`f_PWM_invertor_Hz` în `pmsm_pornire.json`). Scriptul ia acum titlul din `p.finv`; figura se reface la următoarea rulare CI.
<!-- /AUTO:note -->

## 7. Cum se rulează

Cerințe: MATLAB R2023b cu Simulink, Simscape, Simscape Electrical și Powertrain Blockset, și tot depozitul (datele se
citesc din `etapa2-calcule`, `etapa3-tema-motor`, `etapa4-convertoare`).

Din folderul `simulink/`:

```matlab
model_tractiune                   % construiește varianta cu comutație (pornirea, 0,1 s)
model_tractiune([],'mediu')       % construiește varianta cu valori medii (tot p.profil)
model_tractiune([],'incarcator')  % construiește încărcătorul CC-CV
ruleaza_simulink                  % construiește și rulează: ciclul P3 (varianta medie), pornirea cu PWM, încărcătorul
verifica_tractiune('slabire')     % testul de slăbire a câmpului (cel mai lung test)
model_vehicul                     % construiește modelul la nivel de vehicul
verifica_vehicul                  % ciclurile, performanțele pe pante și autonomia, cu verificările automate
```

`verifica_tractiune` și `verifica_vehicul` primesc și numele unui singur test: `'construire'`, `'capturi'`,
`'incarcator'`, `'pornire'`, `'ciclu'`, `'slabire'`, respectiv `'construire'`, `'cicluri'`, `'performanta'`,
`'autonomie'`. Acestea sunt pașii din GitHub Actions.

**Profilul de viteză se poate schimba** fără să se modifice comanda:

1. în `parametri_tractiune.m`, de exemplu `p.profil = [0 0; 5 30; 15 30; 20 60; 30 60; 40 0; 42 0];`, apoi
   `model_tractiune([],'mediu')`; durata simulării urmează ultimul moment din tabel;
2. fără reconstruire: în Model Explorer → Model Workspace se editează `p.profil`;
3. în dialogul blocului `Profil de viteza` se alege alt ciclu (FTP75, Wide Open Throttle sau un fișier .mat / .xlsx).

Modelul electric cu valori medii are nevoie de câteva minute pentru fiecare secundă de ciclu. Pentru un ciclu standard
întreg se folosește modelul la nivel de vehicul.

**Osciloscoapele** modelelor Simscape: viteza (referință și vehicul), cuplurile (cerut, electric limitat, măsurat pe
fiecare arbore, frâna mecanică), tensiunile bateriei și magistralei, curentul bateriei, SOC, curenții d-q și curenții
de fază ai motorului din față. Aceleași mărimi sunt în rezultatul `out` al lui `sim` (`vref_kmh`, `v_kmh`, `T_cerut`,
`T_electric`, `T_frana`, `T1`…`T3`, `ubat`, `udc`, `ibat`, `soc`, `iq_ref`, `id1`, `iq1`, `iabc1`, …).

### În GitHub Actions

| Flux | Fișier | Pornește la | Pași testați |
|---|---|---|---|
| Simscape traction drive | [`simscape.yml`](../.github/workflows/simscape.yml) | push care schimbă `simulink/*.m` (fără `*vehicul*.m` și `rezerva_energie.m`), `etapa*/matlab`, `etapa*/date` | `build`, `capturi`, `incarcator`, `pornire`, `ciclu`, `slabire` |
| Vehicle-level model | [`vehicul.yml`](../.github/workflows/vehicul.yml) | push care schimbă `simulink/*vehicul*.m`, `rezerva_energie.m`, `parametri_tractiune.m`, `parametri_simulink.m`, `etapa*/matlab`, `etapa*/date` | `vbuild`, `cicluri`, `performanta`, `autonomie` |

Fiecare flux are un grup de concurență pe ramură: un push nou oprește rularea veche. Pasul final publică rezultatele
chiar dacă un test a eșuat și scrie `stare_ci.json`. Dacă între timp ramura s-a schimbat, pasul face `git pull --rebase`
(păstrând rezultatele rulării curente), reface starea și tabelul de mai sus și reîncearcă de până la 5 ori.

Parametrii din `parametri_tractiune.m` și `parametri_vehicul.m` se pot verifica și fără MATLAB, în GNU Octave:
`cd simulink; p = parametri_tractiune(); pv = parametri_vehicul();`. Modelele în sine nu pot fi construite în Octave.

## 8. Fișierele din folder

| Fișier | Rol |
|---|---|
| `parametri_simulink.m` | apelează calculele etapelor 2–4: datele, calibrarea pierderilor și parametrii d-q ai motorului (etapa 3), DC-DC-ul, invertorul și încărcătorul (etapa 4), sarcina vehiculului |
| `parametri_tractiune.m` | structura `p` a modelelor Simscape și verificarea ipotezelor PMSM față de catalog |
| `parametri_vehicul.m` | structura `pv` a modelului la nivel de vehicul, cu tabelul de pierderi din harta PMSM |
| `model_tractiune.m`, `comanda_tractiune.m` | constructorii modelelor Simscape și ai subsistemelor de comandă |
| `model_vehicul.m` | constructorul modelului la nivel de vehicul |
| `verifica_tractiune.m`, `verifica_vehicul.m`, `raport_tractiune.m` | testele automate și scrierea rezultatelor |
| `rezerva_energie.m` | energia rămasă în baterie la un SOC dat (∫OCV dq), comparată cu rezerva de 30 % din P3 |
| `ruleaza_simulink.m` | construiește și rulează modelele Simscape local |
| `stare_ci.py` | scrie `rezultate/stare_ci.json` în CI și generează tabelele din § 6 |

Exemplele de curs mai vechi, cu mașina de curent continuu și Specialized Power Systems, nu mai fac parte din proiect.
Sunt în [`../arhiva/mcc-c3/simulink-exemple-curs`](../arhiva/mcc-c3/simulink-exemple-curs/README.md).

Fișe de producător: [YASA YM720](https://yasa.com/yasa-series-motors/) · [Molicel P50B](https://www.molicel.com/inr-21700-p50b/).
