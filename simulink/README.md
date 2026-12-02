# Tracțiune trifazată în Simscape Electrical · MATLAB R2023b

Din folderul `simulink/`:

```matlab
model_tractiune                   % varianta cu comutație: PWM real, pas 1 µs, pornirea (0,1 s)
model_tractiune([],'mediu')       % aceeași schemă, convertoare cu valori medii: ciclul P3 scurtat (palier 2 s, 6,6 s)
model_tractiune([],'incarcator')  % încărcătorul CC-CV
ruleaza_simulink                  % construiește modelele în modele/ și rulează ciclul (varianta medie), pornirea
                                  % cu PWM și încărcătorul; rezultatele ciclului: rezultate/pmsm_ciclu.json și .png
verifica_tractiune                % aceleași rulări, cu verificările automate din GitHub Actions
```

Cerințe: MATLAB R2023b cu Simulink, Simscape și Simscape Electrical (nu este nevoie de Specialized Power Systems) și
tot depozitul (datele se citesc din `etapa2-calcule`, `etapa3-tema-motor`, `etapa4-convertoare`). Fișierele `.slx` din
`modele/` sunt construite de GitHub Actions pe R2023b din aceste scripturi; `model_tractiune` le reconstruiește local.

Convenția de semn: curentul bateriei este pozitiv la descărcare (de la baterie spre invertoare); cuplul și viteza
sunt pozitive la mers înainte, deci la frânarea recuperativă cuplul electric și curentul bateriei sunt negative.

## Ce conține schema

Totul este construit din **blocuri native**: elementele fizice din Simscape (biblioteca de bază) și Simscape Electrical, comanda din
Simulink și din biblioteca de comandă Simscape Electrical (`ee_lib/Control`). **Nu există blocuri MATLAB Function**
și nici modele de mașină de curent continuu.

```
Baterie (Table-Based) ─► DC-DC bidirecțional 4 faze ─► condensator 800 V ─┬─► Invertor ─► PMSM YM720 (față)
   Molicel P50B 190s31p     (20 kHz, faze defazate 90°)                         ├─► Invertor ─► PMSM YM720 (spate st.)
                                                                          └─► Invertor ─► PMSM YM720 (spate dr.)
                                                         cele trei rotoare ─► inerția vehiculului + cuplul rezistent
```

| Bloc din model | Bloc nativ folosit | Date |
|---|---|---|
| Baterie P50B | `Battery (Table-Based)` | curba de descărcare măsurată la 0,2C (etapa 4), DCIR 12,8 mΩ/celulă, 190s31p = 155 Ah, 684 V nominal, 475–798 V |
| Faza DC 1…4 | bobină + semipunte (`Ideal Semiconductor Switch` + diodă); în varianta medie `Average-Value DC-DC Converter` | L ≈ 107 µH, f = 20 kHz din etapa 4 (condensatorul circuitului intermediar, 1,78 mF, este blocul `Condensator DC`); R_on SiC |
| `Invertor trifazat` / `Invertor mediu` (în `Fata`, `Spate stanga`, `Spate dreapta`) | `Converter (Three-Phase)` + `Six-Pulse Gate Multiplexer`; în varianta medie `Average-Value Voltage Source Converter (Three-Phase)` | 10 kHz; R_on SiC doar în varianta cu comutație (în varianta medie invertorul nu are pierderi de conducție) |
| YM720 | `PMSM` | vezi „Datele motorului” |
| Senzor abc | `Current Sensor (Three-Phase)` | |
| `Inertie vehicul` / `Encoder` / `Cuplu rezistent` | `Inertia`, `Ideal Rotational Motion Sensor`, `Ideal Torque Source` | masa vehiculului raportată prin reductorul 4:1, r = 0,35 m |

### Comanda (dublu-click pe un motor → **Comanda vectoriala**)

Comandă vectorială (FOC) cu i_d* = 0, în ordinea în care o face un invertor real:

1. `Park Transform` (Simscape Electrical, axa d aliniată cu faza a, ca blocul PMSM): i_abc, θ_e = p·θ → i_d, i_q;
2. două regulatoare PI (`Discrete PID Controller`), unul pe d și unul pe q, la 10 kHz;
3. decuplarea tensiunilor cu blocuri Gain / Product / Sum: v_d = PI_d − ω_e L_q i_q, v_q = PI_q + ω_e (L_d i_d + ψ);
4. `Inverse Park Transform` → tensiunile de referință abc [V];
5. `PWM Generator (Three-phase, Two-level)` cu modulație vectorială (SVM) → cele 6 porți ale invertorului
   (varianta medie folosește ieșirea „ModWave” a aceluiași generator).

Subsistemul `Reglare viteza si franare`: PI de viteză → cuplul cerut; limitele de cuplu la motor și la recuperare
(cuplul maxim, puterea maximă / ω, reducerea lângă U_min / U_max și lângă SOC 0 / 1) sunt făcute cu
`MinMax`, `Divide`, `Saturation`, `Product` și `Saturation Dynamic`; diferența de cuplu la frânare merge la frâna
mecanică. Subsistemul `Reglare DC-DC`: PI de tensiune pe circuitul intermediar → referința de curent pe fază → PI de curent pe fiecare
fază → factor de umplere → `PWM Generator` nativ, cu purtătoarea fazei k întârziată cu (k−1)·T/4.

### Profilul de viteză (reglabil)

Referința de viteză vine din blocul **`Drive Cycle Source`** (Powertrain Blockset), urmat de un Gain care o transformă
din m/s în viteza motorului (×k_rd/r). Implicit blocul citește tabelul **`p.profil`** = [timp s, viteză km/h], adică
ciclul P3 scurtat. Profilul se schimbă în trei feluri:

1. în `parametri_tractiune.m`, de exemplu `p.profil = [0 0; 5 30; 15 30; 20 60; 30 60; 40 0; 42 0];`, apoi
   `model_tractiune([],'mediu')` (durata simulării urmează automat ultimul moment din tabel);
2. fără reconstruire: în Model Explorer → Model Workspace se editează `p.profil` (la Run modelul îl reeșantionează
   automat pentru `Drive Cycle Source`, iar în varianta medie Stop Time urmează ultimul moment din tabel);
3. în dialogul blocului `Profil de viteza` se alege alt ciclu (FTP75, Wide Open Throttle sau un fișier .mat / .xlsx).

Ciclurile standard sunt lungi (FTP75: 2 474 s), iar modelul electric cu valori medii are nevoie de câteva minute de
calcul pentru fiecare secundă de ciclu (pas 10 µs, trei motoare cu comanda vectorială). Un ciclu standard întreg ar dura
deci multe ore: pentru el se reduce Stop Time la porțiunea care interesează. Fără Powertrain Blockset, constructorul pune în loc un `1-D Lookup Table` cu același `p.profil`.

### Osciloscoapele

| Osciloscop | Semnale |
|---|---|
| `Scope viteza km_h` | viteza de referință și viteza vehiculului [km/h] |
| `Scope cuplu [N*m]` | cuplul cerut de regulatorul de viteză și cuplul electric limitat (pe motor), cuplul **măsurat** pe arborele fiecărui motor (`Ideal Torque Sensor`), cuplul frânei mecanice |
| `Scope tensiuni [V]` | tensiunea bateriei și a circuitului intermediar |
| `Scope curent baterie [A]` | curentul bateriei (pozitiv la descărcare) |
| `Scope SOC` | starea de încărcare |
| `Scope curenti dq fata [A]` | i_q de referință, i_q și i_d ale motorului din față |
| `Scope curenti faza fata [A]` | curenții de fază a, b, c ai motorului din față |

Aceleași mărimi se salvează și în rezultatul `out` al lui `sim` (`vref_kmh`, `v_kmh`, `T_cerut`, `T_electric`,
`T_frana`, `T1`…`T3`, `ubat`, `udc`, `ibat`, `soc`, `iq_ref`, `id1`, `iq1`, `iabc1`, …).

### Cele două variante

| | `cca_tractiune_YM720` (comutație) | `cca_tractiune_YM720_mediu` (valori medii) |
|---|---|---|
| Invertoare / DC-DC | punți cu comutatoare, PWM real | convertoare native cu valori medii, comandate de aceeași comandă |
| Pas | 1 µs | 10 µs |
| Simulat implicit | pornirea, 0,1 s | ciclul P3 scurtat 0–50–0 km/h (palier 2 s), 6,6 s |
| Arată | PWM, ondulații, curenții de fază reali | urmărirea vitezei, energia absorbită și recuperată, SOC |

Ciclul cu comutație are 6,6 milioane de pași și nu se termină în timp rezonabil (pe GitHub a rulat peste
85 de minute fără să se termine); de aceea ciclul se rulează pe varianta medie, iar varianta cu comutație arată
ce se întâmplă în interiorul unei perioade PWM.

### Datele motorului

Din catalogul YM720 (etapa 3): 350 Nm / 180 kW continuu, 700 Nm / 350 kW timp de 30 s, 10 000 rot/min, 800 V.
YASA nu publică parametrii electrici, deci în `parametri_tractiune.m`:

- **Rs = 22,5 mΩ este calculat** din datele etapei 3: la punctul nominal pierderile sunt P_n(1/η_n − 1) = 7,5 kW,
  din care 50 % în înfășurări, la i_q,n = M_n / K_t;
- **10 perechi de poli, L_d = L_q = 65 µH și ψ = 0,070 Wb sunt ipoteze** (J = 0,20 kg·m² este estimarea din etapa 3),
  verificate automat față de catalog: cu 700 Nm la viteza de colț P_max / M_max = 500 rad/s tensiunea necesară este ≈ 424 V ≤ 462 V
  (= 800 V/√3), iar cu slăbire de câmp maximă se poate ajunge la ≈ 16 500 rot/min > 10 000 rot/min.
  Dacă se schimbă ipotezele și una din condiții nu mai este îndeplinită, construirea modelului se oprește cu un mesaj.

Ciclul P3 rămâne sub viteza de colț, deci nu are nevoie de slăbire de câmp. Rezultatele energetice nu includ
pierderile de comutație, pierderile în fier și efectele termice; în varianta medie nici pierderile de conducție din
invertoare, deci energia absorbită pe ciclu este ușor subestimată.

Fișe de producător: [YASA YM720](https://yasa.com/yasa-series-motors/) · [Molicel P50B](https://www.molicel.com/inr-21700-p50b/).

### Încărcătorul P50B

În `cca_incarcator_P50B.slx`, sursa continuă de 880 V reprezintă ieșirea redresorului PFC de 22 kW din etapa 4. Un comutator, o diodă de liberă circulație și o bobină de circa 605 µH alimentează același model de pachet. PI-ul exterior limitează tensiunea la 798 V și curentul cerut la 26,75 A. PI-ul interior reglează curentul, modulatorul comandă chopperul, iar logica de terminare oprește încărcarea la 1,55 A în zona CV. Fereastra implicită de 0,12 s arată comutația la pornire. Capacitatea reală de 155 Ah se păstrează; pentru observarea fazei CV se poate porni de la un SOC apropiat de 1.

## Exemple de curs C3 și P5–P6 (nu sunt modelul proiectului)

Constructorii istorici de mai jos reproduc exemplele de curs (mașina de curent continuu din `MCC_CCA.slx`, chopperele) și
se lansează explicit cu `ruleaza_exemple_curs`. **Acționarea proiectului este cea cu PMSM de mai sus**; modelele `masina`
și `ansamblu` de mai jos folosesc o mașină de curent continuu echivalentă (`ansamblu` și o punte H) și sunt păstrate doar ca exemple de curs.

### Cerințe

- MATLAB **R2023b** cu **Simulink** și **Simscape Electrical** – biblioteca
  **Specialized Power Systems** (`sps_lib`, cu `powergui`), aceeași cu care sunt făcute exemplele de curs
  (`MCC_CCA.slx`, `Buck_Model 1.slx`, `Boost_Model 1.slx`). Modelul C3 (`c3_A`, `c3_D`) are nevoie doar de Simulink.
  Scripturile sunt scrise pentru R2023b; în versiunile mai noi ar trebui să funcționeze, dar nu au fost încercate.
- Folderul întregului depozit (scripturile citesc datele din `etapa2-calcule`, `etapa3-tema-motor`, `etapa4-convertoare`).

## Rulare

În MATLAB, în folderul `simulink/`:

```matlab
ruleaza_exemple_curs                         % toate modelele
MODELE = {'c3_A', 'masina'}; ruleaza_exemple_curs   % doar unele
```

Fiecare model se rulează separat (o eroare la un model nu le oprește pe celelalte). La final se afișează un rezumat,
iar în [`rezultate/`](rezultate) apar: `jurnal_exemple_curs.txt` (tot ce s-a afișat), `rezultate_exemple_curs.json` și câte o
figură PNG pentru fiecare model.

| Cheie | Model (`modele/*.slx`) | Ce conține | Comparat cu | Durata estimată |
|---|---|---|---|---|
| `c3_A` | `cca_c3_mcc_A` | C3, ex. 2: ecuațiile MCC cu blocuri Simulink (Sum, Gain, Integrator, Product, Sign, MinMax), cuplul la ax, slăbirea câmpului; pornire în gol la U_p + treaptă de sarcină | `rk4.m` (același algoritm, ode4) | secunde |
| `c3_D` | `cca_c3_mcc_D` | același model, rampă de tensiune cu sarcina vehiculului | `rk4.m` | secunde |
| `masina` | `cca_sps_masina_ym720` | blocul **DC Machine** (magneți permanenți) cu parametrii YM720 echivalenți: R_a, L_a, k, J, B_m = F_v, T_f = T_f0 (ca în `MCC_CCA.slx`) | `rk4.m` și valorile teoretice | secunde |
| `dcdc` | `cca_sps_dcdc_bidirectional` | baterie + DC-DC bidirecțional cu 4 faze (MOSFET, bobine, condensator), PI tensiune → PI curent → PWM intercalat; sarcina trece în pante de 2 ms de la 0 la tracțiune și apoi la recuperare | `sim_dcdc_comutatie.m` | ~1 min |
| `incarcator` | `cca_sps_incarcator_cccv` | coborâtor cu MOSFET + diodă, curent reglat prin histerezis (Relay), PI de tensiune (CC-CV), baterie R + C (timp scalat), oprire la I_tăiere | `sim_incarcare_comutatie.m` | câteva minute |
| `ansamblu` | `cca_sps_ansamblu` | sistemul complet: baterie → DC-DC 4 faze → punte H → DC Machine + sarcina vehiculului; ciclul P3 cu regulator de viteză (cu anti-windup) și de curent, limita de putere a sistemului, frânare recuperativă limitată la T_rec, restul cu frâna mecanică | `simulare_ansamblu.m` (model mediu) | 5–30 min (estimare) |

Ciclul simulat pe ansamblu are palierul de 50 km/h scurtat la 2 s (în etapa 3 palierul are 5 s; pentru comparație
modelul Matlab este rulat din nou cu același palier de 2 s). `model_sps_ansamblu(P, t_palier, Ts)` permite alte
valori; durata de calcul crește proporțional cu palierul.

## Cum sunt construite

- `biblioteci.m` – căile blocurilor (pentru fiecare bloc sunt date variantele `sps_lib/...` și `sps...Lib/...`,
  verificate în modelele de curs și în documentația R2023b);
- `bloc.m`, `leaga.m` – adăugarea unui bloc cu parametrii și legarea porturilor (inclusiv bornele fizice LConn/RConn);
- `adauga_dcdc.m` – bateria și DC-DC-ul, folosite de modelele `dcdc` și `ansamblu`;
- `powergui` în modul **Discrete** pentru circuitele cu comutație, cu pasul simulărilor Matlab cu comutație
  (0,25 µs pentru DC-DC, 0,1 µs pentru încărcător); pentru ansamblu 2 µs (nu există o simulare Matlab cu comutație a
  ansamblului; referința este modelul mediu); rezolvitor cu pas fix `ode4`. La 2 µs perioada DC-DC-ului (50 µs) are
  doar 25 de pași, deci factorul de umplere are o rezoluție de 4 % și ondulațiile din ansamblu sunt mai mari decât în
  modelul `dcdc`; pentru o rezoluție mai bună: `model_sps_ansamblu(parametri_simulink(), 2, 1e-6)` (durată dublă);
- modelul `masina` pornește cu stările electrice nule (`powergui`: `x0status = zero`), ca referința `rk4.m`; altfel
  SPS ar porni circuitul în regim staționar, cu i_A(0) = U_p/R_a;
- măsurile folosite de regulatoare (inclusiv curentul din bucla cu histerezis a încărcătorului) trec printr-o
  întârziere de un pas (`Unit Delay`), ca în simulările Matlab și ca să nu apară bucle algebrice;
- polaritatea surselor de curent comandate (sarcina DC-DC și „celelalte două motoare”) este verificată după simulare;
  dacă este inversă, modelul se reconstruiește automat cu bornele schimbate.

### Verificarea exemplelor istorice

Scripturile **nu au putut fi rulate în Simulink** în mediul în care au fost scrise (nu există MATLAB/Simulink).
Au fost verificate astfel:

1. calculele de referință (etapele 3 și 4) – în GNU Octave și independent în Python, cu rezultate identice;
2. **structura modelelor** – în GNU Octave, cu un simulator al funcțiilor `add_block` / `set_param` / `add_line` /
   `sim` ([`verificare_octave/`](verificare_octave)): căile blocurilor, valorile permise ale parametrilor importanți,
   ordinea parametrilor la DC Machine (`PresetModel = 'No'` înainte de restul), existența porturilor, intrări și borne
   nelegate și lista nodurilor electrice ale fiecărui circuit;
3. numele de blocuri, parametri și opțiuni – față de modelele de curs (XML din `.slx`) și documentația R2023b.

Dacă la rularea în MATLAB apare o eroare, mesajul indică blocul și parametrul (de exemplu
`Blocul "Masina": FieldType = "Permanent magnet" nu a putut fi setat: ...`), iar tot jurnalul este în
`rezultate/jurnal_exemple_curs.txt`.
