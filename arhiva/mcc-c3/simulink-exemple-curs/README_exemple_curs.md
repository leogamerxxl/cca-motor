> **Copie înghețată** a README-ului vechi din `simulink/exemple_curs`. Nu mai este actualizată și nu este folosită de niciun rezultat; unele linkuri și căi nu mai funcționează. Modelul proiectului, cu PMSM: [`../../../simulink`](../../../simulink/README.md).

# Exemple de curs C3 și P5–P6 (nu sunt modelul proiectului)

Constructorii istorici de mai jos reproduc exemplele de curs (mașina de curent continuu din `MCC_CCA.slx`, chopperele) și
se lansează explicit cu `ruleaza_exemple_curs`. **Acționarea proiectului este cea cu PMSM din [`../../../simulink/README.md`](../../../simulink/README.md)**; modelele `masina`
și `ansamblu` de mai jos folosesc o mașină de curent continuu echivalentă (`ansamblu` și o punte H) și sunt păstrate doar ca exemple de curs.

## Cerințe

- MATLAB **R2023b** cu **Simulink** și **Simscape Electrical** – biblioteca
  **Specialized Power Systems** (`sps_lib`, cu `powergui`), aceeași cu care sunt făcute exemplele de curs
  (`MCC_CCA.slx`, `Buck_Model 1.slx`, `Boost_Model 1.slx`). Modelul C3 (`c3_A`, `c3_D`) are nevoie doar de Simulink.
  Scripturile sunt scrise pentru R2023b; în versiunile mai noi ar trebui să funcționeze, dar nu au fost încercate.
- Folderul întregului depozit (scripturile citesc datele din `etapa2-calcule`, `etapa3-tema-motor`, `etapa4-convertoare`).

## Rulare

În MATLAB, în folderul `simulink/exemple_curs/`:

```matlab
ruleaza_exemple_curs                         % toate modelele
MODELE = {'c3_A', 'masina'}; ruleaza_exemple_curs   % doar unele
```

Fiecare model se rulează separat (o eroare la un model nu le oprește pe celelalte). La final se afișează un rezumat,
iar în `rezultate/` (din acest folder, neurmărit de git) apar: `jurnal_exemple_curs.txt` (tot ce s-a afișat), `rezultate_exemple_curs.json` și câte o
figură PNG pentru fiecare model.

| Cheie | Model (`exemple_curs/modele/*.slx`) | Ce conține | Comparat cu | Durata estimată |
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

## Verificarea exemplelor istorice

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
`exemple_curs/rezultate/jurnal_exemple_curs.txt`.

Înapoi la modelul proiectului (PMSM): [../../../simulink/README.md](../../../simulink/README.md).
