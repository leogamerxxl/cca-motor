# Tracțiune trifazată în Simscape Electrical · MATLAB R2023b

Din folderul `simulink/`:

```matlab
model_tractiune     % construiește și deschide schema editabilă
model_tractiune([],'incarcator')  % deschide încărcătorul fizic CC–CV
ruleaza_simulink    % rulează tracțiunea și încărcătorul, scrie graficul și bilanțul P3
```

Modelul `modele/cca_tractiune_YM720.slx` păstrează structura numerică `p` în Model Workspace. Dublu-click pe **Fata**, **Spate stanga** sau **Spate dreapta** pentru invertorul cu trei brațe, senzorul de curent trifazat, blocul PMSM și comanda vectorială. În **Comanda vectoriala** se pot urmări curenții d/q și regulatoarele PI. Osciloscopul de la nivelul principal afișează viteza arborelui [rad/s], tensiunea continuă [V], curentul bateriei [A] și curenții de fază față [A].

| Element | Parametrizare |
|---|---|
| Baterie | Molicel INR-21700-P50B, varianta „vehicul mediu” din etapa 2. 190s31p = 5 890 celule, 155 Ah, 684 V nominal, 106,02 kWh. Limite la borne 475–798 V. SOC inițial 50%. |
| Bloc Battery (Table-Based) | Curba de descărcare la 0,2C din etapa 4, scalată pe ultima capacitate citită, corectată aproximativ cu I·R și ancorată la limite. DCIR 12,8 mΩ/celulă la 50% SOC, echivalent 78,45 mΩ/pachet, constant. Model izoterm de celule identice. |
| DC–DC bidirecțional | Patru bobine de circa 107 µH. Patru semipunți comandate la 20 kHz, defazate cu 90°. PI de tensiune pe magistrala de 800 V, PI pe cei patru curenți de bobină. Condensatorul dimensionat în etapa 4 pornește preîncărcat. |
| Motor și invertor | Câte un PMSM și șase comutatoare cu diode antiparalel pentru fiecare din cele trei motoare. La 10 kHz, modulatoarele folosesc injecție de mod comun, iar PI-urile pe d și q folosesc măsurători trifazate și unghiul electric. Comutație idealizată, timp mort nul. |
| Arbore și ciclu | Cele trei rotoare antrenează aceeași inerție de vehicul raportată prin 4:1. Repartiție egală a cuplului, rulare în linie dreaptă, rezistență la rulare și aerodinamică. Ciclul 0–50–0 km/h păstrează rampele P3 și palierul scurt de 2 s din simularea de ansamblu. Excesul cererii de frânare se transmite frânei mecanice. |

### Încărcătorul P50B

În `cca_incarcator_P50B.slx`, sursa continuă de 880 V reprezintă ieșirea redresorului PFC de 22 kW din etapa 4. Un comutator, o diodă de liberă circulație și o bobină de circa 605 µH alimentează același model de pachet. PI-ul exterior limitează tensiunea la 798 V și curentul cerut la 26,75 A. PI-ul interior reglează curentul, modulatorul comandă chopperul, iar logica de terminare oprește încărcarea la 1,55 A în zona CV. Fereastra implicită de 0,12 s arată comutația la pornire. Capacitatea reală de 155 Ah se păstrează; pentru observarea fazei CV se poate porni de la un SOC apropiat de 1.

### Precizia datelor de motor

Catalogul YM720 publică 350 Nm și 180 kW în regim continuu, 700 Nm și 350 kW pentru 30 s, respectiv 10 000 rot/min. În `parametri_tractiune.m`, **10 perechi de poli, Rs = 25 mΩ/fază, Ld = Lq = 65 µH, flux PM = 0,070 Wb și J = 0,20 kg·m² sunt ipoteze de simulare**. Curentul q este de vârf pe fază, cu Kt = 1,05 Nm/A. Rs are ca reper un alt motor YASA din documentarea proiectului. Înlocuiți valorile cu fișa înfășurării YM720 utilizate sau cu măsurători pentru comparația la banc. P3 rămâne sub viteza de slăbire a câmpului. Pentru încercări la 10 000 rot/min sunt necesare slăbirea de câmp, hărțile de saturație și pierderile în fier. Rezultatele energetice din acest model exclud pierderile de comutație și efectele termice.

Fișe de producător: [YASA YM720](https://yasa.com/yasa-series-motors/) · [Molicel P50B](https://www.molicel.com/inr-21700-p50b/).

`rezultate/pmsm_ciclu.png` și `rezultate/pmsm_ciclu.json` prezintă urmărirea referinței, intervalele tensiunilor și curenților, energia absorbită și recuperată la borne. Curentul pozitiv al bateriei înseamnă descărcare.

## Exemple de curs C3 și P5–P6

Constructorii istorici de mai jos se lansează explicit cu `ruleaza_exemple_curs`.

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
