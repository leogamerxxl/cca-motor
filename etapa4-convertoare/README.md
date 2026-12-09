[← Pas anterior](../etapa3-tema-motor/README.md) · [Acasă](../README.md) · [Pas următor →](../simulink/README.md)

# Etapa 4 – Convertoarele DC-DC, invertorul trifazat și încărcarea bateriei (Proiect P5-P6)

Suportul **CCA – Proiect P5-P6** (21.10.2026) cere, pentru fiecare bloc al schemei bloc, **calcul și simulare cu
componentele de la curs**, și o simulare pe ansamblu. Exemplele din suport sunt convertoarele DC-DC coborâtor (buck),
ridicător (boost), coborâtor-ridicător (buck-boost) și încărcarea bateriei la curent constant cu un coborâtor cu
reglare prin histerezis. Motorul este PMSM, cu modelul d-q din etapa 3. Pentru sistemul de propulsie blocurile devin:

| Bloc | Topologie aleasă | De ce |
|---|---|---|
| Baterie ↔ circuitul intermediar | **DC-DC bidirecțional** (semipunte pe fază, 4 faze intercalate): **ridicător** la tracțiune, **coborâtor** la frânarea recuperativă | U_bat = 475–798 V, U_conv = 800 V constant pentru motoare; aceeași semipunte lucrează în ambele sensuri, deci „convertorul de frânare recuperativă” din schema de curs nu mai este un bloc separat |
| Invertorul fiecărui motor | **invertor trifazat SiC** (punte cu 3 semipunți), comandă vectorială, modulație sinusoidală cu injecție min-max (echivalentă cu SVPWM) | motorul este o mașină sincronă cu magneți permanenți (PMSM); aceeași structură ca în modelul Simscape din [`../simulink`](../simulink/README.md) |
| Încărcătorul | redresor trifazat cu **PFC** (U_PFC = 880 V) + **coborâtor** cu reglare de curent prin **histerezis** și regulator de tensiune: încărcare **CC-CV** | ca în exemplul din suport (slide 3); U_PFC > U_CV = 798 V |

**Limitele de tensiune.** Tensiunea maximă a bateriei (798 V) este aproape egală cu U_conv = 800 V, care este și limita
superioară a domeniului de aplicare al motoarelor YASA (400–800 V). De aceea:

- la tracțiune, când U_bat > 0,95·U_conv = 760 V (baterie aproape plină), ridicătorul nu mai are rezervă de reglare și
  trece în regim de „trecere directă” (tranzistorul superior conduce permanent): U_dc este tensiunea la bornele bateriei,
  mai mică decât OCV ≤ 798 V, deci în domeniul motoarelor; în regim de reglare D ≥ 0,05;
- la frânare, cu bateria aproape plină, tensiunea la borne ar crește peste 800 V (OCV + R_bat·I): curentul de recuperare
  se limitează astfel încât U_bat ≤ 800 V (ca în vehiculele reale, frânarea recuperativă este redusă la încărcare
  completă), iar restul frânării îl preia frâna mecanică;
- coborâtorul-ridicătorul (buck-boost) din suport nu este necesar: tensiunea bateriei rămâne sub U_conv, deci la
  tracțiune tensiunea doar se ridică, iar la frânare doar se coboară. Alternativa ar fi o baterie cu mai puține celule în
  serie (de exemplu 180s, ≈ 756 V la încărcare completă), cu rezervă de tensiune, dar cu altă dimensionare în P3.

Etajul PFC al încărcătorului nu este simulat: este reprezentat printr-o sursă de c.c. de 880 V cu η_PFC = 0,985
(Wolfspeed CRD-22AD12N).

## Fișiere

| Fișier | Conținut |
|---|---|
| [`matlab/main_p5p6.m`](matlab/main_p5p6.m) | Dimensionarea și simulările (afișează rezultatele, desenează figurile) |
| [`matlab/ruleaza_tot.m`](matlab/ruleaza_tot.m) | Rulează fără figuri și scrie `rezultate/rezultate_matlab.json` |
| `matlab/dimensionare_dcdc.m`, `dimensionare_invertor.m`, `dimensionare_incarcator.m` | Calculul convertoarelor |
| `matlab/ondulatie_invertor.m` | Ondulația curentului de fază a invertorului, calculată pe perioada de comutație |
| `matlab/sim_dcdc_comutatie.m`, `sim_invertor_comutatie.m`, `sim_incarcare_comutatie.m`, `sim_incarcare_medie.m` | Simulările (cu comutație și model mediu) |
| [`date/convertoare.json`](date/convertoare.json) | Ipotezele de proiectare, datele componentelor alese și sursele |
| [`python/model_p5p6.py`](python/model_p5p6.py), [`python/calcule_p5p6.py`](python/calcule_p5p6.py) | A doua implementare (verificare), figurile și tabelele din acest README |
| [`figuri/`](figuri), [`rezultate/`](rezultate) | Graficele și rezultatele numerice |

Motorul vine din etapa 3: calibrarea pierderilor (`calibrare_pierderi`), parametrii d-q (`identificare_pmsm`) și
punctul de funcționare (`punct_pmsm`). Varianta veche a acestei etape, cu chopperul în punte H al echivalentului MCC,
este în [`../arhiva/mcc-c3/etapa4`](../arhiva/mcc-c3/etapa4/README.md); niciun rezultat de aici nu vine din ea.

**Rulare Matlab:** din folderul `matlab/`: `main_p5p6` (datele etapelor 2 și 3 se recalculează automat).
**Rulare Python:** `python3 etapa4-convertoare/python/calcule_p5p6.py`. Modelul Simulink al proiectului (PMSM,
Simscape Electrical) este în [`../simulink`](../simulink/README.md); el ia de aici L și C ale DC-DC-ului și frecvența
PWM a invertoarelor.

**Verificare:**
<!-- AUTO:comparatie -->
Implementarea Python (python/model_p5p6.py) refăcută independent de MATLAB/Octave: 401 mărimi comparate, 0 diferențe peste toleranța relativă 10⁻⁶.
<!-- /AUTO:comparatie -->
Simulările cu comutație sunt deterministe (pas fix, purtătoarea PWM calculată din numărul pasului), de aceea Matlab și
Python dau aceleași valori și pentru ele.

## 1. Convertorul DC-DC bidirecțional

Relațiile din curs / notele de aplicație TI (SLVA372D, SLVA477):

- ridicător: U_dc = U_bat/(1 − D); ΔI_L = U_bat·D/(L·f_s); C ≥ I_dc·D/(ΔU_dc·f_s);
- coborâtor (recuperare): U_bat = D_c·U_dc, D_c = 1 − D (aceeași semipunte, aceeași ondulație a curentului);
- ondulația curentului aleasă 30 % (TI: 20–40 %), a tensiunii 1 % (alegere de proiectare);
- pierderi în tranzistoare: conducție R_DS(on)·I_rms² (comandă sincronă) + comutație f_s·(E_on + E_off)
  scalate liniar cu tensiunea și curentul față de condițiile din fișa tehnică.

Punctul de dimensionare este puterea maximă din P2 la 100 km/h. Randamentul motorului în acest punct vine din modelul
PMSM d-q al etapei 3 (`punct_pmsm`); randamentul invertorului este ipoteza de 98,5 %, verificată în § 2.

<!-- AUTO:dcdc -->
| Mărime | Valoare | Relația / observații |
|---|---|---|
| Punctul de dimensionare | 3 × 544,7 Nm la 3 032 rot/min | P_max (P2) la 100 km/h; η motor = 93,94 %, \|i\| = 520,3 A vârf (model PMSM d-q, etapa 3) |
| P în circuitul intermediar | 560,6 kW | 3·P1 / η_invertor (η = 0,985) |
| P cerută bateriei | 572,1 kW | / η_DC-DC (ipoteză 0,980) |
| U_dc / U_bat | 800 V / 475…798 V (nominal 684 V) | – |
| D ridicător | 0,05 … 0,4062 (nominal 0,145) | D = 1 − U_bat/U_dc; pentru U_bat > 760 V: trecere directă (D = 0) |
| D coborâtor (recuperare) | 0,594 … 0,9975 | D_c = U_bat/U_dc |
| I_bat max (U_bat = U_min) | 1 204 A | 4 faze × 301,1 A |
| Ondulația curentului pe fază ΔI | 90,3 A (30 %) | TI SLVA372D: 20–40 % |
| Bobina pe fază L | **106,8 µH** | L = U_bat·D/(ΔI·f_s), maxim la U_bat = 475 V |
| Curentul de vârf pe fază | 346,2 A | I_faza + ΔI/2 |
| Condensatorul circuitului intermediar | **≥ 1 779 µF** (9 × 200 µF) | C = I_dc·D_max/(ΔU·f_s), ΔU = 8 V (1 %), o fază echivalentă (acoperitor) |
| Modulul | Wolfspeed CAB760M12HM3 (semipunte SiC 1200 V) | U_DS = 1200 V ≥ U_dc/0,8: DA; I_vârf ≤ 0,8·765 A: DA |
| Pierderi în tranzistoare la P_max | 2,61 kW (η = 99,54 %) | conducție 214 W + comutație 438 W pe fază |
<!-- /AUTO:dcdc -->

Componentele: modulul SiC **Wolfspeed CAB760M12HM3** (1200 V, 765 A la T_C = 90 °C, R_DS(on) = 2,34 mΩ la 175 °C,
E_on/E_off = 23,7/17,8 mJ la 600 V/760 A – fișa tehnică Rev. 5, p. 1–2) și condensatoare de circuit intermediar
**TDK B32778J0207K000** (MKP, 200 µF, 1100 V, 66 A). Frecvența de comutație de 20 kHz este o alegere de proiectare
(Wolfspeed CRD-60DD12N, un ridicător SiC intercalat 470–800 V → 850 V, lucrează la 78 kHz cu componente discrete).
Pierderile calculate în tabel cuprind doar tranzistoarele, cu energiile de comutație scalate liniar cu tensiunea (în
realitate ≈ U^1,3–1,5); cu bobinele și condensatoarele randamentul real este mai mic. De aceea în calcule s-a păstrat
ipoteza η_DC-DC = 98 %, între randamentul de vârf al unui ridicător SiC intercalat (99,5 %, Wolfspeed CRD-60DD12N) și cel
al unui convertor SiC de 100 kW (97,4 %, Ni et al., IEEE TPEL 2020 – convertor cu condensatoare comutate).

<!-- AUTO:dcdc_baterie -->
Curentul maxim al bateriei (1 204 A, 38,8 A/celulă) este calculat aici cu randamentul motorului din modelul PMSM, cu ipotezele pentru invertor și DC-DC. În P3 și în confirmările etapei 3 s-a folosit randamentul global η = 0,8, care dă 1 365 A (44,0 A/celulă). Ambele valori sunt sub limita celulelor (31 × 60 A = 1 860 A).
<!-- /AUTO:dcdc_baterie -->

![DC-DC bidirecțional](figuri/p5_dcdc_comutatie.png)
![Intercalarea fazelor](figuri/p5_dcdc_intercalare.png)

<!-- AUTO:dcdc_text -->
Cele 4 faze defazate cu T_s/4 își compensează ondulațiile; efectul depinde de factorul de umplere. La tracțiune (D ≈ 0,23, aproape de 1/4, unde compensarea este aproape completă) ondulația curentului bateriei este de 7,7 ori mai mică decât a unei faze (8,9 A față de 68,6 A); la recuperare (D ≈ 0,11) reducerea este mai mică (23,8 A față de 36,8 A). Ondulația tensiunii circuitului intermediar (0,18 V, respectiv 0,18 V) este mult sub cele 8 V ale calculului acoperitor cu o singură fază (în simulare sarcina este ideală, fără ondulația de curent a invertoarelor). Puterea sarcinii trece de la 0 la 561 kW și apoi la −280 kW (o schimbare de 841 kW) cu pante de 2 ms; tensiunea circuitului intermediar rămâne între 791,6 V și 812,1 V – vârful depășește cu 1,5 % tensiunea maximă din domeniul de aplicare al motoarelor (800 V); peste 808 V (+1 %) tensiunea stă în total 0,92 ms.
<!-- /AUTO:dcdc_text -->

## 2. Invertorul trifazat (PMSM)

Fiecare motor are un invertor trifazat în punte: trei brațe, fiecare cu câte un modul semipunte SiC, același modul ca
la DC-DC. Comanda este vectorială (curenții i_d, i_q din etapa 3), cu modulație sinusoidală și injecție min-max.
Injecția mută tensiunea de mod comun și lasă neschimbate tensiunile între faze. Așa tensiunea de fază maximă în zona
liniară crește de la U_dc/2 la U_dc/√3, ca la SVPWM.

Relațiile folosite:

- frecvența electrică f_e = p·n/60; la n_max ea este cea mai mare;
- frecvența de comutație: f_pwm = 12·f_e,max, rotunjită în sus la kHz. Comanda vectorială discretă primește astfel
  cel puțin 12 eșantioane pe perioada electrică. Este aceeași regulă ca în `simulink/parametri_tractiune.m`, care ia
  valoarea de aici. Frecvența tipică a invertoarelor auto este 10 kHz (Reiter et al., IET Power Electronics 2026 –
  Infineon). Cu p = 10 perechi de poli, frecvența electrică la n_max este mare, iar 10 kHz ar da prea puține
  eșantioane pe perioada electrică;
- curentul de fază: valoarea de vârf \|i\| = √(i_d² + i_q²) din `punct_pmsm`, RMS = vârf/√2;
- ondulația curentului (`ondulatie_invertor.m`): pe o perioadă de comutație factorii de umplere sunt constanți.
  Tensiunea fazei față de neutrul motorului este u_a = U_dc·(s_a − (s_a + s_b + s_c)/3). Abaterea ei de la medie
  trece numai prin inductanța L_d = L_q, deci curentul variază liniar pe porțiuni. Calculul dă ondulația vârf-vârf și
  valoarea ei efectivă pentru fiecare unghi electric; în tabel este cea mai mare valoare pe o perioadă electrică.
  R_s și variația t.e.m. pe o perioadă de comutație sunt neglijate. Pentru comparație este dată și formula
  semipunții (convertorul c.c.-c.c. cu o semipunte), U_dc/(8·L·f), la m = 0,5;
- pierderi în cele trei brațe: conducție 3·R_DS(on)·I_rms², cu I_rms² = \|i\|²/2 + ΔI_rms² (comandă sincronă:
  curentul invers trece prin canal); comutație 3·f_pwm·(E_on + E_off)·(U_dc/600 V)·(2/π·\|i\|/760 A), unde 2/π·\|i\|
  este media lui \|i\| pe perioada electrică. Timpul mort, recuperarea diodei, driverele și conductoarele nu sunt
  incluse.

<!-- AUTO:invertor -->
| Mărime | Valoare | Relația / observații |
|---|---|---|
| Topologie | punte trifazată, 3 × Wolfspeed CAB760M12HM3 (un modul pe fază), un invertor pe motor | modulație sinusoidală cu injecție min-max (echivalentă cu SVPWM) |
| Frecvența electrică maximă | f_e,max = 1 667 Hz | p·n_max/60 = 10·10 000/60 |
| Frecvența de comutație | **20 kHz** | 12·f_e,max rotunjit în sus la kHz: 12,0 perioade de comutație pe perioada electrică la n_max |
| Tensiunea de fază maximă (vârf) | V_lin = U_dc/√3 = 461,9 V; comanda folosește V_m = 438,8 V | zona liniară a modulației cu injecție min-max |
| Curentul de fază la M_max | **666,7 A vârf = 471,4 A RMS** | limita FOC M_max/K_t; cu frecările, la viteza de colț: 668,7 A |
| Curentul de fază la dimensionare | 520,3 A vârf = 367,9 A RMS | P_max la 100 km/h, i_d = 0,0 A |
| Ondulația curentului (L_d = 65 µH) | cel mult **102,6 A** vârf-vârf (la m = 1,155); 57,2 A la dimensionare, 94,3 A la M_max | calcul pe perioada de comutație; formula semipunții U_dc/(8·L_d·f) = 76,9 A |
| Modulul: tensiunea | U_DS = 1200 V | ≥ U_dc/0,8 = 1 000 V: DA |
| Modulul: curentul la M_max | I_FOC + ΔI_max/2 = 717,9 A | ≤ I_D = 765 A (T_C = 90 °C): DA; ≤ 0,8·I_D = 612 A: NU |
| Modulul: curentul la dimensionare | 548,9 A | ≤ 0,8·I_D: DA |
| Pierderi la dimensionare (un invertor) | 951 W conducție + 1 447 W comutație = 2 398 W | **η = 98,71 %** (ipoteza din calcule: 98,5 %) |
| P din circuitul intermediar la dimensionare (3 invertoare) | 559,4 kW | cu ipoteza η = 0,985: 560,6 kW (folosită la DC-DC) |
<!-- /AUTO:invertor -->

<!-- AUTO:invertor_modul_text -->
La M_max curentul de vârf al tranzistoarelor (717,9 A, cu jumătate din cea mai mare ondulație) rămâne sub I_D = 765 A, dar este 94 % din I_D, peste rezerva de 20 % folosită la DC-DC. M_max este un regim de vârf (cel mult 30 s, fișa YASA); în punctul de dimensionare curentul (548,9 A) respectă rezerva. Pentru rezervă și la M_max ar trebui două module în paralel pe fază sau un modul cu I_D mai mare.
<!-- /AUTO:invertor_modul_text -->

Pierderile și randamentul invertorului în punctul de dimensionare și în punctele caracteristice ale etapei 3
(\|i\| și m = \|v\|/(U_dc/2) din modelul d-q):

<!-- AUTO:invertor_puncte -->
| Punct | n [rot/min] | T [Nm] | \|i\| vârf [A] | I_rms [A] | m | ΔI [A] | P_cond [W] | P_com [W] | η invertor |
|---|---|---|---|---|---|---|---|---|---|
| dimensionare DC-DC (P_max la 100 km/h) | 3 032 | 544,7 | 520,3 | 368,1 | 0,643 | 57,2 | 951 | 1 447 | 98,71 % |
| nominal (n_n, M_n) | 4 911 | 350,0 | 335,4 | 237,6 | 0,961 | 85,3 | 396 | 933 | 99,30 % |
| cuplu maxim (viteza de colț) | 4 775 | 700,0 | 668,7 | 473,1 | 1,062 | 94,3 | 1 571 | 1 860 | 99,08 % |
| putere maximă la n_max | 10 000 | 334,2 | 628,4 | 444,6 | 1,097 | 97,4 | 1 388 | 1 748 | 99,16 % |
| v_max (P_n necesar / N) | 9 577 | 99,5 | 428,1 | 303,0 | 1,097 | 97,4 | 645 | 1 190 | 98,39 % |
| 100 km/h, viteză constantă | 3 032 | 17,9 | 18,6 | 17,1 | 0,557 | 49,9 | 2 | 52 | 99,28 % |
| 50 km/h, viteză constantă (P3) | 1 516 | 11,1 | 11,7 | 10,8 | 0,278 | 33,9 | 1 | 32 | 98,66 % |
<!-- /AUTO:invertor_puncte -->

<!-- AUTO:invertor_text -->
Randamentul calculat al invertorului este între 98,39 % (punctul „v_max (P_n necesar / N)”) și 99,30 % (punctul „nominal (n_n, M_n)”). În punctul de dimensionare el este 98,71 %, puțin peste ipoteza de 98,5 % folosită la DC-DC (etapa 4, § 1), în bilanțul etapei 3 și în modelul la nivel de vehicul (simulink/parametri_vehicul.m). Ipoteza rămâne: calculul de aici nu cuprinde timpul mort, recuperarea diodei, driverele și conductoarele. La sarcină mică (punctul „50 km/h, viteză constantă (P3)”) pierderile de comutație (32 W) sunt mult mai mari decât cele de conducție (1 W), pentru că scad doar liniar cu curentul, iar ondulația este mai mare decât fundamentala (ΔI/\|i\| = 2,9).
<!-- /AUTO:invertor_text -->

![Invertorul trifazat cu comutație](figuri/p5_invertor_comutatie.png)

## 3. Încărcătorul (CC-CV)

<!-- AUTO:incarcator -->
| Mărime | Valoare | Observații |
|---|---|---|
| Rețea / putere AC | 3 × 400 V, 22 kW | încărcător de bord (mod 3, IEC 61851) |
| U_PFC (tensiunea după PFC) | 880 V | > √2·U_AC = 566 V și > U_CV: DA |
| P în baterie | 21,34 kW | η_PFC·η_coborâtor = 0,970 |
| Faza CC | 26,75 A = 0,173C (0,863 A/celulă) | I_CC = P_bat/U_CV; fișa celulei: standard 1C, maxim 5C |
| Faza CV | 798 V (4,2 V/celulă) | oprire la 1,55 A (50 mA/celulă, sursă secundară) |
| D coborâtor | 0,540 … 0,907 | D = U_bat/U_PFC |
| Histerezis / bobină | h = 8,02 A → L = 605 µH | f = U_PFC·D(1−D)/(h·L) ≤ 45 kHz |
| Baterie (model) | R = 78,5 mΩ, OCV 570…798 V, C_eq = 2 447 F, τ_CV = 192 s | OCV liniar, medie = U_nom |
| Durata (analitic) de la SOC = 10 % | CC 5,16 h + CV 9,1 min = 5,31 h | – |
<!-- /AUTO:incarcator -->

- Încărcarea standard a celulei P50B este CC-CV la 4,2 V, 5 A (1C), maxim 25 A (5C) (fișa Molicel); încărcătorul de
  bord de 22 kW (redresor activ trifazat cu PFC, tip Wolfspeed CRD-22AD12N, 650–900 V c.c.) dă doar 0,17C, deci
  ≈ 5,3 h pentru 10 → 100 %. Încărcarea rapidă în c.c. (de exemplu până la 320 kW la stațiile de 800 V, Porsche Taycan –
  Porsche Newsroom) ar ocoli încărcătorul. Cu reglare la putere constantă în locul curentului constant încărcarea ar
  fi mai scurtă (curentul ar putea fi mai mare la tensiune mică).
- În realitate etajul DC-DC al încărcătorului este izolat (rezonant CLLC); aici este simplificat la coborâtorul
  neizolat din exemplul de curs.
- Modelul bateriei: rezistența internă (12,8 mΩ/celulă, fișa Molicel) și o tensiune de mers în gol liniară în SOC,
  ca în exemplul de curs (tensiunea crește liniar la încărcarea cu curent constant). Capetele, 3,0 V și 4,2 V pe celulă,
  dau media 3,6 V = tensiunea nominală, deci energia modelului este cea a bateriei reale:

![Modelul OCV](figuri/p5_model_ocv.png)

## 4. Simulări

<!-- AUTO:simulari -->
| Simulare | Rezultat | Verificare |
|---|---|---|
| Încărcare completă, model mediu (pas 1 s) | CC 5,16 h, total 5,31 h, SOC final 99,95 %; din rețea 100,22 kWh, în baterie 97,23 kWh, stocat 96,94 kWh | analitic: 5,16 h / 5,31 h |
| Încărcător cu comutație (timp scalat 1:10000) | trecere CC → CV la 20,63 ms; I la t_CC + τ = 9,93 A; f în CC = 15,2 kHz; oprire (I < 1,55 A) la 74,9 ms | model mediu: 20 ms (impus prin OCV inițial); 9,84 A; 15,3 kHz; oprire la 74,7 ms |
| DC-DC cu comutație – tracțiune (561 kW) | I_bat = 915 A, U_bat = 612,2 V, D = 0,2347, U_dc = 800,00 V; ΔI pe fază 68,6 A, ΔI_bat 8,9 A, ΔU_dc 0,18 V | D = 0,2347; ΔI pe fază = 67,3 A; ΔU_dc ≤ 8 V |
| DC-DC cu comutație – recuperare (280 kW) | I_bat = −393 A, U_bat = 714,8 V, D = 0,1071, U_dc = 800,14 V; ΔI pe fază 36,8 A, ΔI_bat 23,8 A | D = 0,1065; ΔI pe fază = 35,6 A |
| DC-DC – schimbările de sarcină (pante de 2 ms) | U_dc min 791,6 V, max 812,1 V (vârful la trecerea în recuperare) | −1,1 % / +1,5 % |
| Invertor trifazat cu comutație (punctul de dimensionare, f_e = 505 Hz, pas 50 ns, ultima perioadă electrică) | I_rms = 367,6 A; ΔI vârf-vârf 57,3 A, ΔI_rms 11,63 A; P_dc = 182,07 kW; P_cond = 950 W, P_com = 1 443 W | calcul: 368,1 A; 57,2 A, 11,56 A; P_el motor = 182,56 kW; 951 W, 1 447 W |
<!-- /AUTO:simulari -->

![Încărcarea CC-CV](figuri/p5_incarcare_cccv.png)

Simularea cu comutație a încărcătorului folosește bateria cu capacitatea redusă de 10 000 de ori (timp scalat), ca faza
CV să se vadă în 0,12 s simulate cu pasul de 0,1 µs; comutația, banda de histerezis și curenții rămân cei reali.
Rezultatul coincide cu modelul mediu scalat la fel (trecerea CC → CV, curentul în faza CV, oprirea la I_tăiere):

![Încărcătorul cu comutație](figuri/p5_incarcator_comutatie.png)

La curent mic, în faza CV, banda fixă de histerezis duce la funcționare în impulsuri (conducție întreruptă); curentul
mediu urmează totuși referința, iar încărcarea se oprește la 50 mA/celulă.

Simularea invertorului (`sim_invertor_comutatie.m`) folosește sarcina R-L-t.e.m. a PMSM pe fiecare fază, cu neutrul
izolat: u_xn = R_s·i_x + L·di_x/dt + e_x, e_x = −ω_e·ψ·sin(θ − φ_x). Viteza este constantă (punctul de dimensionare), iar
comanda este în buclă deschisă: tensiunile v_d, v_q ale punctului, trecute în a-b-c la mijlocul fiecărei perioade de
comutație, plus injecția min-max. Curenții pornesc din valorile staționare (i_d, i_q). Se simulează două perioade
electrice cu 1 000 de pași pe perioada de comutație; mărimile din tabel sunt calculate pe ultima perioadă electrică.
Simularea confirmă curentul, ondulația și pierderile calculate în § 2 (figura din § 2).

## 5. Observații

- Simularea DC-DC-ului este făcută la U_bat = 684 V (nominal); cazul cel mai greu pentru curent (475 V) este acoperit de
  dimensionare, nu de simulare.
- Ondulația calculată a tensiunii pe condensator (o fază echivalentă) este acoperitoare; criteriul care contează este
  variația tensiunii la schimbările rapide de sarcină. Condensatoarele invertoarelor (400–600 µF pentru 300 kW, TDK
  xEVCap) sunt în paralel pe același circuit intermediar.
- Simularea invertorului este în buclă deschisă, fără timp mort și cu modulul ideal (pierderile se calculează din
  curenți, nu intră în circuit). Comanda vectorială în buclă închisă, cu slăbire de câmp și limitarea curentului, este
  în modelul Simscape din [`../simulink`](../simulink/README.md).
- Randamentul invertorului din modelele de ansamblu (etapa 3 și modelul la nivel de vehicul) rămâne ipoteza de 98,5 %;
  valorile calculate în § 2 sunt apropiate de ea.
- Datele de catalog folosite sunt în [`date/convertoare.json`](date/convertoare.json), fiecare cu sursa.
