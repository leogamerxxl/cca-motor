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
  (= 800 V/√3), iar în gol (i_q = 0), cu slăbire de câmp maximă (i_d = −I_max), mașina ar putea ajunge la ≈ 16 500 rot/min
  > 10 000 rot/min – verificare de fezabilitate a ipotezelor, nu a comenzii.
  Dacă se schimbă ipotezele și una din condiții nu mai este îndeplinită, construirea modelului se oprește cu un mesaj.

**Limita modelului:** comanda vectorială folosește permanent i_d* = 0 și nu face slăbire de câmp, deci tensiunea
invertorului limitează turația la cel mult (800 V/√3)/(p·ψ) ≈ 660 rad/s ≈ 6 300 rot/min în gol (≈ 208 km/h). Modelul
acoperă ciclul P3 (50 km/h ≈ 1 516 rot/min, mult sub viteza de colț), dar nu v_max; accelerarea până la v_max cu
slăbire de câmp este simulată în etapa 3 (simularea B, modelul echivalent). Rezultatele energetice nu includ
pierderile de comutație, pierderile în fier și efectele termice; în varianta medie nici pierderile de conducție din
invertoare, deci energia absorbită pe ciclu este ușor subestimată.

Fișe de producător: [YASA YM720](https://yasa.com/yasa-series-motors/) · [Molicel P50B](https://www.molicel.com/inr-21700-p50b/).

### Încărcătorul P50B

În `cca_incarcator_P50B.slx`, sursa continuă de 880 V reprezintă ieșirea redresorului PFC de 22 kW din etapa 4. Un comutator, o diodă de liberă circulație și o bobină de circa 605 µH alimentează același model de pachet. PI-ul exterior limitează tensiunea la 798 V și curentul cerut la 26,75 A. PI-ul interior reglează curentul, modulatorul comandă chopperul, iar logica de terminare oprește încărcarea la 1,55 A în zona CV. Fereastra implicită de 0,12 s arată comutația la pornire. Capacitatea reală de 155 Ah se păstrează; pentru observarea fazei CV se poate porni de la un SOC apropiat de 1.

## Rezultatele măsurate (scrise de GitHub Actions)

| Fișier în `rezultate/` | Scris de | Conținut |
|---|---|---|
| `parametri_tractiune.json` | `verifica_tractiune('capturi')` | structura `p` exactă a modelelor (datele etapelor + ipotezele PMSM + câștigurile) |
| `schema_*.png` | `verifica_tractiune('capturi')` | imaginile schemelor: nivelul superior, unitatea „Fata”, comanda vectorială, reglarea vitezei, reglarea DC-DC, încărcătorul |
| `incarcator.json` | `verifica_tractiune('incarcator')` | curentul CC și tensiunea CV măsurate, oprirea |
| `pmsm_pornire.json`, `pmsm_pornire_pwm.png` | `verifica_tractiune('pornire')` | i_q, i_d, cuplul măsurat, U_dc la pornirea cu PWM |
| `pmsm_ciclu.json`, `pmsm_ciclu.png` | `verifica_tractiune('ciclu')` | viteza, tensiunile, curentul pe celulă, energia și cuplul pe ciclul P3 |

Prezentarea de susținere ([`../prezentare`](../prezentare)) și [`PREZENTARE_PROIECT.md`](../PREZENTARE_PROIECT.md) citesc aceste
fișiere, deci valorile din slide-uri sunt cele măsurate în MATLAB R2023b.

## Exemple de curs (separate)

Constructorii istorici care reproduc exemplele de curs cu mașina de curent continuu (C3 ex. 2, chopperele P5–P6, Specialized Power Systems) sunt în [`exemple_curs/`](exemple_curs/README.md) și se rulează cu `ruleaza_exemple_curs` din acel folder. **Nu sunt modelul proiectului**: acționarea proiectului este cea cu PMSM de mai sus.
