[← Pas anterior](../etapa2-calcule/README.md) · [Acasă](../README.md) · [Pas următor →](../etapa4-convertoare/README.md)

# Etapa 3 – Tema de proiect (P4) și modelul PMSM al motorului (curs C3)

Mașina aleasă în etapa 2 este **3 × YASA YM720**: o mașină sincronă cu magneți permanenți (PMSM), cu flux axial.
Un motor este pe puntea față, două pe puntea spate. Aici se fac calculele cerute în suportul **P4** (tema și schema
bloc) și în cursul **C3** (pierderile, harta de randament, caracteristicile, încălzirea, simulările), toate cu
modelul d-q al PMSM:

- **P4, slide 3** – tema: mașina electrică (P_n, U_n, I_n, n, M_n, P_max, I_max, M_max), reductorul, bateria și
  cerințele vehiculului, cu confirmările lor (§ 1–2);
- **P4, slide 4** – schema bloc (§ 3) și simularea pe ansamblu (§ 9.3);
- **C3, exercițiul 1** – pierderile și harta de randament (§ 4–8);
- **C3, exercițiul 2** – simulările mașinii, integrate cu Runge-Kutta 4 (§ 9). Acționarea completă, cu invertoare
  comutate, este simulată în Simscape, în [`../simulink`](../simulink/README.md).

Varianta veche a acestei etape, cu modelul de mașină de curent continuu (MCC) din C3, nu mai este folosită de niciun
rezultat. Ea este păstrată în [`../arhiva/mcc-c3/etapa3`](../arhiva/mcc-c3/etapa3/README.md).

## Fișiere

| Fișier | Conținut |
|---|---|
| [`matlab/main_tema.m`](matlab/main_tema.m) | Tema de proiect și confirmările (P4, slide 3) |
| [`matlab/main_pierderi.m`](matlab/main_pierderi.m) | Calibrarea pierderilor, parametrii PMSM, pierderile în punctele caracteristice, harta de randament, caracteristicile cuplu-turație |
| [`matlab/main_simulare.m`](matlab/main_simulare.m) | Simulările A, B, C, încălzirea și rezerva bateriei pe ciclul P3 |
| [`matlab/ruleaza_tot.m`](matlab/ruleaza_tot.m) | Rulează tot fără figuri și scrie `rezultate/rezultate_matlab.json` |
| `matlab/calibrare_pierderi.m`, `identificare_pmsm.m`, `punct_pmsm.m` | Calibrarea pierderilor, parametrii d-q, punctul de funcționare (i_d, i_q, tensiune, pierderi) |
| `matlab/harta_randament_pmsm.m`, `caracteristici_pmsm.m`, `incalzire.m` | Harta, caracteristicile cuplu-turație, căldura |
| `matlab/simulare_curent_foc.m`, `simulare_accelerare.m`, `simulare_ciclu.m`, `eficienta_palier.m`, `rk4.m` | Simulările A, B, C, calculul static al ciclului P3, integratorul |
| [`date/motor_ales.json`](date/motor_ales.json), [`date/ipoteze_masina.json`](date/ipoteze_masina.json) | Datele de catalog ale motorului și ipotezele modelului, cu sursele |
| [`python/model_p4.py`](python/model_p4.py), [`python/calcule_p4.py`](python/calcule_p4.py) | A doua implementare (verificare), figurile și tabelele din acest README |
| [`figuri/`](figuri), [`rezultate/`](rezultate) | Graficele și rezultatele numerice (JSON) |

**Rulare MATLAB:** din folderul `matlab/`: `main_tema`, `main_pierderi`, `main_simulare` (afișează rezultatele și
desenează figurile; datele etapei 2 se recalculează automat din `../../etapa2-calcule/matlab`). `ruleaza_tot` rulează
totul fără figuri. **Rulare Python:** `python3 etapa3-tema-motor/python/calcule_p4.py`.

**Verificare:** aceleași formule și același integrator Runge-Kutta 4 cu pas fix sunt scrise independent în MATLAB
(rulat în GNU Octave 8.4) și în Python:
<!-- AUTO:comparatie -->
Implementarea Python (python/model_p4.py) refăcută independent de MATLAB/Octave: 433 mărimi comparate, 0 diferențe peste toleranța relativă 10⁻⁶.
<!-- /AUTO:comparatie -->

## 1. Tema de proiect (P4, slide 3)

Să se proiecteze un sistem de propulsie cu acționare electrică care să aibă următoarele caracteristici:

<!-- AUTO:tema -->
| Mărime | Pe motor (catalog) | Total (3 motoare) | Cerut pe motor | Cum s-a obținut |
|---|---|---|---|---|
| P_n | 180 kW | 540 kW | 99,7 kW la v_max | catalog YASA (continuu); cerut: P_n din P2 / 3 |
| U_n | 800 V | – | – | tensiunea magistralei DC, reglată de DC-DC; la motor: cel mult V_m = k_V·U_dc/√3 = 438,8 V vârf pe fază |
| I_n | 335,4 A vârf (237,2 A RMS) | – | 428,1 A vârf (302,7 A RMS) la v_max (i_d = −416,7 A) | curent de fază PMSM: i_q,n = (M_n + T_m0 + F_m·Ω_n)/K_t, i_d = 0 |
| n | 4 911 rot/min (n_max 10 000) | – | 9 577 rot/min la v_max | n_n = P_n/M_n |
| M_n | 350 Nm | 1 050 Nm | 99,5 Nm la v_max | catalog (continuu) |
| P_max | 350 kW | 1 050 kW | 172,9 kW la 3 032 rot/min | catalog (vârf 30 s); cerut: P_max din P2 / 3 |
| I_max | 666,7 A vârf (471,4 A RMS) | – | 520,3 A vârf (367,9 A RMS) la 100 km/h (i_d = 0 A) | limita comenzii vectoriale: M_max/K_t; cu frecările, la viteza de colț: 668,7 A (limita hărții) |
| M_max | 700 Nm | 2 100 Nm | 544,7 Nm (egal); față 602 Nm | catalog (vârf), până la viteza de colț n_c = P_max/M_max = 4 775 rot/min; cerut pe punți: § 2 |
| Reductor i_rd | 0,2500 (1:4,00) | – | – | ales: n la v_max = 9 577 rot/min, rezervă 4,2 % față de n_max |
| Baterie W_bat | necesar 104,38 kWh | instalat 106,02 kWh | – | P3 + celula Molicel P50B, 190s31p |
<!-- /AUTO:tema -->

Sistemul trebuie să propulseze vehiculul mediu din documentare, cu următoarele cerințe la roți:

<!-- AUTO:vehicul -->
| Regim | P_r | n_r | M_r | Observații |
|---|---|---|---|---|
| nominal (rulare cu v_max) | 296,3 kW | 2 394 rot/min | 1 181,6 Nm | v_max = 315,9 km/h; P = M·Ω |
| maxim | 513,6 kW (la 100 km/h, 758 rot/min) | 2 394 rot/min (turația maximă, la v_max) | 6 470,9 Nm (limita de aderență) | P_rmax și M_rmax la accelerarea 0–100 km/h; n_rmax este alt punct |
<!-- /AUTO:vehicul -->

<!-- AUTO:tema_text -->
- Mărimile mașinii sunt **calculate din cerințele vehiculului** (P2: P_max este puterea la arborii motoarelor la 100 km/h, cu accelerația limitată de aderență; P_n este puterea la v_max; coloana „Cerut pe motor”) și **date de producător** (catalogul YASA). Ele sunt corelate prin reductorul ales liber: turația motoarelor la v_max rămâne sub n_max, cu o rezervă pentru creșterea razei roții la viteză mare.
- **U_n = 800 V** este tensiunea magistralei DC, menținută de convertorul DC-DC bidirecțional (bateria are 475–798 V, vezi etapa 4). Invertorul poate da motorului cel mult V_m = 438,8 V vârf pe fază.
- **I_n și I_max** sunt curenți de fază ai PMSM, în valori de vârf, ca în modelul d-q (valoarea efectivă este vârf/√2). I_n este curentul i_q la punctul nominal, cu i_d = 0. I_max = M_max/K_t este limita de curent a comenzii vectoriale. Curenții de fază nu se adună între motoare și nu sunt curentul din magistrala DC.
- **Limita de putere a sistemului:** bateria și DC-DC-ul sunt dimensionate pentru P_max din P2 (519 kW la arborii motoarelor), nu pentru suma puterilor de vârf ale motoarelor (1 050 kW). De aceea comanda de cuplu este limitată și la P_max/(3·Ω) pe motor, adică 172,9 kW (§ 9).
- Bateria (W_bat) este cea dimensionată în P3 cu celule Molicel P50B (etapa 2).
<!-- /AUTO:tema_text -->

## 2. Confirmări: mașina electrică, reductorul, bateria

<!-- AUTO:confirmari -->
| Confirmare | Condiție | Valori | Rezultat |
|---|---|---|---|
| Mașina electrică – putere maximă | N·P_max ≥ P_max necesar | 1 050 ≥ 518,8 kW | DA |
| Mașina electrică – putere nominală | N·P_n ≥ P_n necesar | 540 ≥ 299,2 kW | DA |
| Mașina electrică – cuplu puntea față | M_max ≥ f_față·M_nec | 700 ≥ 602,1 Nm (f_față = 0,368) | DA |
| Mașina electrică – cuplu puntea spate | M_max ≥ (1 − f_față)·M_nec/2 | 700 ≥ 516,0 Nm | DA |
| Mașina electrică – tensiune | U_dc,min ≤ U_conv ≤ U_dc,max | 400 ≤ 800 ≤ 800 V | DA (fără rezervă, vezi etapa 4) |
| Reductor – turație | n_max ≥ n la v_max | 10 000 ≥ 9 577 rot/min | DA |
| Reductor – cuplu la roți | N·M_max·k_rd·η_rd ≥ M_rmax | 8 316 ≥ 6 471 Nm | DA |
| Frânare recuperativă (a = 7,69 m/s², P3) | F recuperabilă ≥ F necesară | 14,78 kN (față 8,00, spate 6,78) față de 17,73 kN | NU: 83,4 % electric, restul frâna mecanică |
| Baterie – energie | W instalat ≥ W necesar | 106,02 ≥ 104,38 kWh | DA |
| Baterie – curent celulă | I_celulă(P_max, U_min) ≤ 60 A | 44,0 A | DA |
| Baterie – putere | 60 A·N_p·U_min·η ≥ P_max | 707 ≥ 518,8 kW | DA (U_min = tensiunea la borne) |
<!-- /AUTO:confirmari -->

<!-- AUTO:confirmari_text -->
Repartiția cuplului pe punți ține cont de transferul de sarcină: la accelerare f_față = 0,5 − (a/g)·(h/L) = 0,368, la frânare f_față = 0,5 + (a/g)·(h/L) = 0,633 (h/L = 0,17, ipotezele din etapa 2). La accelerare motorul din față și cele din spate au rezervă de cuplu. La frânarea cu decelerația din P3, motorul din față nu poate prelua toată forța pe care o permite aderența punții față (ar trebui ≈ 1 014 Nm, față de M_max = 700 Nm), iar puntea spate este limitată de aderență. Frânarea recuperativă acoperă deci doar o parte din forța necesară; restul îl preia frâna mecanică. În simulări cuplul este împărțit egal între cele 3 motoare (fiecare antrenează 1/3 din vehicul). Forța totală este aceeași, dar la accelerare motorul din față are un cuplu (deci un i_q) cu ≈ 11 % mai mare.
<!-- /AUTO:confirmari_text -->

## 3. Schema bloc (P4, slide 4)

![Schema bloc](figuri/p4_schema_bloc.png)

| Bloc din schema de curs | Realizare în proiect | Unde se calculează / simulează |
|---|---|---|
| Sistem de stocare de energie | baterie Li-ion 190s31p (Molicel P50B) | etapa 2 (P3), [`../etapa4-convertoare`](../etapa4-convertoare/README.md) |
| Convertor DC-DC + regulator U_conv | DC-DC **bidirecțional** cu 4 faze intercalate: ridicător la tracțiune, coborâtor la frânare | etapa 4 (P5–P6) |
| Invertor + regulator de curent | 3 invertoare trifazate SiC, fiecare cu comandă vectorială (FOC): PI pe i_d și i_q, decuplare, slăbire de câmp, limita de curent | § 9.1, [`../simulink`](../simulink/README.md) |
| Mașină electrică | 3 × YASA YM720, PMSM cu flux axial, modelul d-q din § 4 | § 4–9 |
| Reductor | un reductor pe fiecare motor, raportul din § 1 | § 1 |
| Roți + regulator de viteză + ciclu de viteză | ciclul P3 (0 → 50 → 0 km/h), PI de viteză care dă cuplul de referință | § 9.3, Simulink |
| Convertor frânare recuperativă | invertoarele și același DC-DC în regim coborâtor (nu un convertor separat) | etapa 4 |
| Convertor AC-DC încărcător + regulator I_bat | PFC trifazat + coborâtor, încărcare CC-CV | etapa 4 |

## 4. Modelul PMSM și parametrii lui

### 4.1 Ecuațiile

Pentru un motor; mărimile d-q sunt valori de vârf pe fază (transformarea Park invariantă în amplitudine, la fel ca
blocul PMSM din Simscape):

- tensiunile: v_d = R_s·i_d − ω_e·L_q·i_q,  v_q = R_s·i_q + ω_e·(L_d·i_d + ψ),  cu ω_e = p·Ω;
- în regim dinamic: L_d·di_d/dt = v_d − R_s·i_d + ω_e·L_q·i_q,  L_q·di_q/dt = v_q − R_s·i_q − ω_e·(L_d·i_d + ψ);
- cuplul: T_em = 1,5·p·[ψ·i_q + (L_d − L_q)·i_d·i_q] = 1,5·p·ψ·i_q = K_t·i_q, pentru că L_d = L_q;
- cuplul la arbore: T_ax = T_em − T_fv, cu T_fv = T_m0 + F_m·Ω (frecare și ventilație); J·dΩ/dt = T_ax − T_sarcină;
- limita invertorului: |v_dq| = √(v_d² + v_q²) ≤ V_m = k_V·U_dc/√3 (modulație cu injecție min-max);
- limita de curent: |i| = √(i_d² + i_q²) ≤ I_max;
- pierderile:
  - în cupru (înfășurarea statorului): P_Cu = 1,5·R_s·(i_d² + i_q²);
  - în fier: P_Fe = (K_H·Ω + K_F·Ω²)·(ψ_s/ψ_s,n)², cu ψ_s = √((ψ + L_d·i_d)² + (L_q·i_q)²) fluxul statoric;
  - mecanice: P_fv = T_m0·Ω + F_m·Ω²;
- puterile: P2 = T_ax·Ω,  P1 = 1,5·(v_d·i_d + v_q·i_q) + P_Fe = P2 + P_Cu + P_Fe + P_fv,  η = P2/P1;
- factorul de putere: cos φ = 1,5·(v_d·i_d + v_q·i_q) / (1,5·|v_dq|·|i|).

### 4.2 Ipotezele și calibrarea pierderilor

YASA publică pentru YM720 numai datele de catalog (P_n, M_n, P_max, M_max, n_max, U_dc, masa). Celelalte mărimi sunt
ipoteze, scrise o singură dată în [`date/ipoteze_masina.json`](date/ipoteze_masina.json), fiecare cu sursa ei:

| Ipoteză | Valoare | Sursa / justificarea |
|---|---|---|
| η_n (la P_n, n_n) | 0,96 | YASA: randament de vârf > 96 % (Installation Guide 2021); ORNL: motorul Prius 2010 – 96 % vârf |
| Împărțirea pierderilor la n_n | Cu 50 % / Fe 35 % / mecanice 15 % | în domeniul din literatură, 40–55 / 30–50 / 10–25 %: Mahmoudi et al., IEEE TIA 2017, Tab. I (43/30/24 %); Hong et al., Energies 2024 (YASA, Cu 43 %) |
| P_Fe(n_max)/P_Fe(n_n) | 3,0 | tabla NO20 (Tata Hi-Lite NO20-1300H): 2,8–3,0 la inducție constantă |
| P_fv(n_max)/P_fv(n_n) | 3,5 | rulmenți ∝ n^1,6 (modelul SKF) → 3,1; ventilație ∝ Ω³ (NASA TN D-4849); domeniu 3,1–4,7 |
| J_rotor | 0,2 kg·m² | estimare (YASA nu publică inerția): scalare după EMRAX 228/268 (≈ 0,24, limită superioară) |
| c (căldura specifică medie) | 500 J/(kg·K) | NIST: Cu 385, Fe ≈ 449, Al ≈ 897; NdFeB 460 (Arnold); repartiția maselor YASA (Taran et al., 2022) + carcasă de aluminiu → 515–580; ales acoperitor 500 |

Calibrarea ([`matlab/calibrare_pierderi.m`](matlab/calibrare_pierderi.m)) pornește de la punctul nominal din catalog.
Din η_n rezultă pierderile totale, care se împart în cupru, fier și mecanice. Coeficienții pierderilor în fier și
mecanice se află din două puncte: viteza nominală și viteza maximă.

<!-- AUTO:calibrare -->
| Mărime | Valoare | Relația |
|---|---|---|
| P1_n, ΣP_n | 187,50 kW; 7,500 kW | P1_n = P_n/η_n, ΣP_n = P1_n − P_n |
| P_Cu,n; P_Fe,n; P_fv,n | 3,750; 2,625; 1,125 kW | cotele 50 / 35 / 15 % din ΣP_n |
| K_H, K_F | 2,7727 Nm; 4,5334·10⁻³ Nm·s/rad | P_Fe = K_H·Ω + K_F·Ω² (la ψ_s,n), P_Fe(n_max) = 3,0·P_Fe(n_n) |
| T_m0, F_m | 0,6699 Nm; 2,9508·10⁻³ Nm·s/rad | P_fv = T_m0·Ω + F_m·Ω², P_fv(n_max) = 3,5·P_fv(n_n) |
| Viteza de colț | Ω_c = 500,0 rad/s (4 775 rot/min) | Ω_c = P_max/M_max |
| m, c, J_rotor | 33 kg; 500 J/(kg·K); 0,20 kg·m² | catalog; ipoteze (tabelul de mai sus) |
<!-- /AUTO:calibrare -->

### 4.3 Parametrii d-q și proveniența lor

Valorile marcate „ipoteză” sunt în [`date/ipoteze_masina.json`](date/ipoteze_masina.json) (cheia `pmsm`). Același
fișier îl citește `simulink/parametri_tractiune.m`, deci calculele de aici și simularea Simscape folosesc aceleași
numere. R_s rezultă din pierderile în cupru la punctul nominal ([`matlab/identificare_pmsm.m`](matlab/identificare_pmsm.m)).

<!-- AUTO:pmsm_parametri -->
| Mărime | Valoare | Proveniență | Cum se obține |
|---|---|---|---|
| P_n, M_n | 180 kW, 350 Nm | catalog YM720 | `date/motor_ales.json` |
| P_max, M_max, n_max | 350 kW, 700 Nm, 10 000 rot/min | catalog YM720 | anvelopa T_ax ≤ min(M_max, P_max/Ω) |
| U_dc | 800 V | proiect (etapa 4) | magistrala DC a invertoarelor |
| p (perechi de poli) | 10 | **ipoteză** | YASA nu publică; ω_e = p·Ω |
| L_d = L_q | 65 µH | **ipoteză** | magneți de suprafață, fără cuplu de reluctanță |
| ψ (fluxul magneților) | 0,070 Wb | **ipoteză** | aleasă pentru M_max la ≈ 667 A și n_max atins cu U_dc |
| k_V (rezerva de tensiune) | 0,95 | **ipoteză** | aceeași ca în comanda vectorială din Simulink |
| η_n, cotele de pierderi la n_n | 96 %; Cu 50 / Fe 35 / mec. 15 % | **ipoteze din literatură** | tabelul de ipoteze de mai sus |
| K_t | 1,050 Nm/A | calculat | K_t = 1,5·p·ψ |
| V_m | 438,8 V | calculat | V_m = k_V·U_dc/√3 (vârf pe fază, modulație cu injecție min-max) |
| R_s | 22,50 mΩ | calculat | 1,5·R_s·(M_n/K_t)² = P_Cu,n = 3,750 kW |
| τ_s = L_d/R_s | 2,89 ms | calculat | constanta de timp electrică a statorului |
| ψ/L_d | 1 077 A | calculat | curentul i_d care ar anula fluxul magneților (> I_max) |
| i_q,n | 335,4 A | calculat | (M_n + T_m0 + F_m·Ω_n)/K_t, cu i_d = 0 |
| ψ_s,n | 73,32 mWb | calculat | √(ψ² + (L_q·i_q,n)²): fluxul statoric nominal, referința pierderilor în fier |
| I_max | 668,7 A (vârf) | calculat | (M_max + T_m0 + F_m·Ω_c)/K_t; comanda din Simulink limitează la M_max/K_t = 666,7 A |
<!-- /AUTO:pmsm_parametri -->

De ce L_d = 65 µH și nu 245 µH, cât are motorul YASA Y750R: cu ψ și p de mai sus, 245 µH ar cere la viteza de colț o
cădere de tensiune ω_e·L_q·I_max mult peste V_m, deci cuplul maxim din catalog nu ar fi realizabil cu 800 V (calculul
este în `ipoteze_masina.json`, cheia `surse.pmsm`). YM720 este o mașină mai mică, cu altă înfășurare.

### 4.4 Punctul de funcționare

[`matlab/punct_pmsm.m`](matlab/punct_pmsm.m) (și `punct_pmsm` din `python/model_p4.py`) dă, pentru o viteză Ω și un
cuplu la arbore T_ax, curenții, tensiunea și pierderile:

1. ω_e = p·Ω. Pierderile mecanice se adaugă la cuplu: T_em = T_ax + T_fv. Din cuplu rezultă i_q = T_em/K_t.
2. Se verifică tensiunea cu i_d = 0. Dacă |v_dq| ≤ V_m, punctul este sub viteza de bază și i_d = 0. Cu L_d = L_q
   aceasta este și strategia de curent minim pe unitatea de cuplu (MTPA).
3. Altfel, i_d se află din |v_dq| = V_m, adică din ecuația a·i_d² + b·i_d + c = 0, cu:
   - a = R_s² + (ω_e·L_d)²;
   - b = 2·[−R_s·ω_e·L_q·i_q + ω_e·L_d·(R_s·i_q + ω_e·ψ)];
   - c = (ω_e·L_q·i_q)² + (R_s·i_q + ω_e·ψ)² − V_m².

   Se ia rădăcina negativă cea mai apropiată de zero, adică cel mai mic curent de slăbire. Dacă ecuația nu are
   rădăcini reale, punctul nu se poate atinge cu U_dc.
4. Se verifică |i| ≤ I_max și |T_ax| ≤ min(M_max, P_max/Ω) (anvelopa din catalog).
5. Se calculează ψ_s, P_Cu, P_Fe, P_fv, P1, η și cos φ. Pentru T_ax < 0 (frânare) aceleași relații dau P1 < 0,
   adică puterea trimisă înapoi spre baterie.

## 5. Pierderile în punctele caracteristice (C3, V–VII)

<!-- AUTO:puncte -->
| # | Punct de funcționare | n [rot/min] | T_ax [Nm] | i_d [A] | i_q [A] | \|i\| [A] | \|v\| [V] | cos φ | P1 [kW] | P_Cu [kW] | P_Fe [kW] | P_fv [kW] | P2 [kW] | η [%] |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | nominal (n_n, M_n) | 4 911 | 350,0 | 0,0 | 335,4 | 335,4 | 384,3 | 0,956 | 187,55 | 3,797 | 2,625 | 1,125 | 180,00 | 95,98 |
| 2 | cuplu maxim (viteza de colț) | 4 775 | 700,0 | 0,0 | 668,7 | 668,7 | 424,8 | 0,859 | 369,35 | 15,092 | 3,183 | 1,073 | 350,00 | 94,76 |
| 3 | putere maximă la n_max | 10 000 | 334,2 | −539,7 | 321,9 | 628,4 | 438,8 | 0,888 | 369,69 | 13,328 | 2,428 | 3,938 | 350,00 | 94,67 |
| 4 | v_max (P_n necesar / N) | 9 577 | 99,5 | −416,7 | 98,2 | 428,1 | 438,8 | 0,389 | 112,14 | 6,185 | 2,571 | 3,640 | 99,75 | 88,95 |
| 5 | 100 km/h, viteză constantă | 3 032 | 17,9 | 0,0 | 18,6 | 18,6 | 222,7 | 1,000 | 7,43 | 0,012 | 1,219 | 0,510 | 5,69 | 76,58 |
| 6 | 50 km/h, viteză constantă (P3) | 1 516 | 11,1 | 0,0 | 11,7 | 11,7 | 111,4 | 1,000 | 2,46 | 0,005 | 0,505 | 0,181 | 1,77 | 71,88 |
<!-- /AUTO:puncte -->

<!-- AUTO:puncte_text -->
- Punctul 1 redă randamentul impus, η_n = 96 % (95,98 %). Diferența vine din cuplul pierderilor mecanice, inclus în i_q.
- În punctul 2 (M_max la viteza de colț) curentul este chiar I_max = 668,7 A, iar tensiunea 424,8 V este sub V_m = 438,8 V. Cuplul maxim se obține deci fără slăbire de câmp (i_d = 0).
- Punctele 3 și 4 sunt peste viteza de bază: tensiunea este la plafonul V_m și i_d < 0. La v_max (punctul 4) i_d = −416,7 A, de patru ori mai mult decât i_q = 98,2 A. Din P_Cu = 6,18 kW, numai 0,33 kW vin din i_q; restul este costul slăbirii de câmp. Factorul de putere scade la 0,39.
- La sarcină mică (punctele 5 și 6, 11,1–17,9 Nm pe motor) pierderile în fier și cele mecanice nu depind de cuplu și domină: η = 71,9–76,6 %. Cu 3 motoare de 180 kW pentru 5,2 kW la roți la 50 km/h, acționarea este supradimensionată la viteză constantă. Cu motoarele nefolosite decuplate mecanic, randamentul motorului la 50 km/h crește la 79,2 % (2 motoare, puntea față decuplată) sau 88,0 % (1 motor), § 9.3.
<!-- /AUTO:puncte_text -->

![Pierderile în punctele caracteristice](figuri/c3_pierderi_pmsm.png)

## 6. Harta de randament (C3, exercițiul 1)

Harta ([`matlab/harta_randament_pmsm.m`](matlab/harta_randament_pmsm.m)) aplică pasul din § 4.4 pe o grilă de
120 de turații × 120 de cupluri. Punctele din afara anvelopei din catalog sau care nu se pot atinge cu U_dc și I_max
rămân albe. Viteza de bază (linia portocalie) și anvelopa realizabilă se află prin bisecție. Aceasta este și harta
pe care o folosește modelul de vehicul din [`../simulink`](../simulink/README.md) pentru consum și autonomie.

<!-- AUTO:harta -->
Randamentul maxim al hărții este **η_max = 96,22 %** la n = 6 083 rot/min și T_ax = 371 Nm. Zona cu η ≥ 95 % ocupă 34,9 % din domeniu (grilă 120 × 120). Viteza de bază scade de la 5 985 rot/min în gol la 5 011 rot/min la cuplu mare, pentru că și căderea de tensiune ω_e·L_q·i_q crește cu cuplul. Toată anvelopa din catalog se poate atinge cu U_dc = 800 V și |i| ≤ 669 A (curentul maxim pe hartă: 668,7 A; i_d minim: −537 A).

Pierderile în fier urmează fluxul statoric ψ_s. Sub viteza de bază, la sarcină mică, ψ_s ≈ ψ, deci P_Fe este cu ≈ 9 % mai mic decât la ψ_s,n. La M_max fluxul statoric crește (ψ_s/ψ_s,n = 1,12), iar în zona de slăbire scade: la n_max și P_max ψ_s/ψ_s,n = 0,56. De aceea la putere mare și turație mare randamentul rămâne ridicat (94,7 % în punctul 3), deși i_d adaugă pierderi în cupru. La cuplu mic și turație mare, i_d mare și cuplul mic dau randamentul cel mai slab din zona de slăbire (colțul din dreapta jos al hărții).
<!-- /AUTO:harta -->

![Harta de randament PMSM](figuri/c3_harta_randament_pmsm.png)

Pașii de calcul, ca hărți intermediare:

1. i_d (zero până la viteza de bază);
2. |i|;
3. |v_dq|, care atinge plafonul V_m în zona de slăbire;
4. P_Cu;
5. P_Fe, care scade după viteza de bază odată cu fluxul statoric;
6. factorul de putere, care scade la cuplu mic și turație mare, unde i_d este mare față de i_q.

![Construcția hărții PMSM](figuri/c3_harta_pmsm_constructie.png)

Prima verificare a hărții este punctul nominal: el redă η_n impus (tabelul din § 5). A doua este paritatea:
MATLAB/Octave și Python dau aceleași valori (rezultatul comparației este la începutul acestui README).

## 7. Caracteristicile cuplu-turație

Caracteristicile ([`matlab/caracteristici_pmsm.m`](matlab/caracteristici_pmsm.m)) dau cuplul maxim la arbore la
fiecare turație, din cele două limite ale PMSM:

- sub viteza de bază limita este curentul: i_d = 0, i_q = I_max, deci cuplul este practic constant;
- peste viteza de bază tensiunea nu mai ajunge. Invertorul adaugă i_d < 0, care slăbește fluxul; cu |i| = I_max
  rămâne mai puțin curent pentru i_q, deci cuplul scade.

Cuplul maxim se află prin bisecție pe cuplu la 100 de turații, pentru trei tensiuni ale magistralei: cea nominală,
tensiunea nominală a bateriei (cazul în care DC-DC-ul ar fi ocolit) și minimul din catalog. Partea de jos a figurii
arată curenții de-a lungul anvelopei din catalog, la tensiunea nominală; zona colorată este zona de slăbire de câmp.

<!-- AUTO:caracteristici -->
| U_dc | Viteza de bază la I_max | Cuplul maxim la n_max | Viteza maximă atinsă în gol |
|---|---|---|---|
| 800 V (nominal) | 4 936 rot/min | 371,5 Nm | 15 769 rot/min |
| 684 V (bateria, nominal, fără DC-DC) | 4 199 rot/min | 274,3 Nm | 13 480 rot/min |
| 400 V (minimul din catalog) | 2 393 rot/min | nu se atinge n_max | 7 871 rot/min |

- La 800 V curentul și tensiunea permit mai mult decât catalogul pe toată plaja de turații: cel mai mic raport T_el/T_catalog este 1,0000, iar puterea maximă permisă de curent și tensiune este 423 kW, față de P_max = 350 kW. Peste viteza de colț limita este deci puterea din catalog, nu curentul sau tensiunea invertorului.
- Pe anvelopa din catalog slăbirea de câmp începe la 5 004 rot/min (la 668 Nm). De acolo i_d scade până la −540 A la n_max; |i| rămâne sub 668,7 A.
- Cu o tensiune mai mică viteza de bază scade aproape proporțional. Cu bateria legată direct (684 V) n_max mai este atinsă, dar cu 274 Nm; la 400 V motorul nu trece de 7 871 rot/min nici în gol, pentru că |i| ≤ I_max nu ajunge pentru slăbirea de câmp necesară. De aceea DC-DC-ul menține 800 V.
<!-- /AUTO:caracteristici -->

![Caracteristicile cuplu-turație](figuri/c3_caracteristici_pmsm.png)

## 8. Căldura produsă de pierderi (C3, VIII)

Q = m·c·ΔT, calcul adiabatic (fără răcire) pentru un motor, cu pierderile PMSM din § 4.4
([`matlab/incalzire.m`](matlab/incalzire.m)):

<!-- AUTO:incalzire -->
Un motor: m = 33 kg, c = 500 J/(kg·K), deci m·c = 16 500 J/K. Calcul adiabatic (fără răcire), cu temperatura considerată uniformă în toată masa motorului.

| Regim | P_Cu (înfășurare) | P_Fe + P_fv | Total | η | Durată | Q | ΔT fără răcire |
|---|---|---|---|---|---|---|---|
| Accelerare 0–100 km/h (simularea B) | 9,12 kW (medie) | 0,87 kW (medie) | 9,99 kW | – | 3,73 s | 37,3 kJ | 2,26 K |
| Cuplu maxim la viteza de colț (4 775 rot/min, 700,0 Nm) | 15,092 kW | 4,255 kW | 19,347 kW | 94,8 % | 30 s | 580 kJ | 35,2 K |
| Rulare cu v_max (9 577 rot/min, 99,5 Nm) | 6,185 kW | 6,210 kW | 12,395 kW | 88,9 % | 1 min | 744 kJ | 45,1 K/min |
| Ciclul P3, palier 50 km/h (1 516 rot/min, 11,1 Nm) | 0,005 kW | 0,686 kW | 0,691 kW | 71,9 % | 11,14 h | 27,7 MJ | – (regim permanent: răcirea evacuează 691 W) |

- La accelerare și la cuplul maxim aproape toată căldura este în cupru: 91 % la 0–100 km/h și 78 % la M_max. Înfășurarea are numai o parte din masa motorului, deci temperatura ei crește de mai multe ori mai mult decât media de 35,2 K. Vârful de 30 s este limitat de răcirea cu ulei și de temperatura de pornire.
- La v_max pierderile sunt 12,4 kW pe motor, mai mult decât la punctul nominal (7,5 kW). 50 % din ele sunt în cupru, din curentul de slăbire i_d = −417 A. Rularea îndelungată cu v_max este deci limitată termic, nu de putere.
- La 50 km/h pierderile (691 W) sunt aproape numai în fier și mecanice; răcirea le preia ușor.
<!-- /AUTO:incalzire -->

Limitele de temperatură date de YASA (Installation Guide 2021, sec. 8.4–8.5): reducerea cuplului începe la 140 °C în
înfășurare, 100 °C în miezul statorului și 90 °C în rotor; temperatura tipică a uleiului la intrare este 65 °C.

## 9. Simulările (C3, exercițiul 2 și P4, slide 4)

Toate simulările folosesc același integrator Runge-Kutta 4 cu pas fix ([`matlab/rk4.m`](matlab/rk4.m)). Fiecare
motor antrenează 1/3 din vehicul ([`matlab/sarcina_vehicul.m`](matlab/sarcina_vehicul.m)): la tracțiune
J = J_rotor + M·r²/(N·k_rd²·η_rd) (inerția vehiculului raportată la arbore) și T_sarcină = a0 + a2·Ω² (rezistența la
rulare și cea aerodinamică din P2, raportate prin reductor, tot cu împărțire la η_rd). La recuperare puterea trece prin
reductor în sens invers, deci partea vehiculului se înmulțește cu η_rd
([`matlab/acceleratie_arbore.m`](matlab/acceleratie_arbore.m)). Pasul, durata și banda regulatoarelor sunt în
`date/ipoteze_masina.json`, cheia `simulare`.

### 9.1 A – bucla de curent a comenzii vectoriale

Ecuațiile d-q din § 4.1, cu două regulatoare PI de curent (pe i_d și pe i_q), acordate prin compensarea polului
electric: K_p = L·ω_c, K_i = R_s·ω_c. Termenii de decuplare se adaugă la ieșirea lor: v_d* = u_d − ω_e·L_q·i_q,
v_q* = u_q + ω_e·(L_d·i_d + ψ). Vectorul tensiunii este limitat la V_m, iar integratoarele se opresc cât timp
tensiunea este limitată. Referințele: i_d* = 0 și o treaptă de i_q* până la curentul cuplului maxim, cu rotorul în
repaus ([`matlab/simulare_curent_foc.m`](matlab/simulare_curent_foc.m)).

<!-- AUTO:sim_A -->
| Mărime | Valoare |
|---|---|
| Treapta de curent | i_d* = 0, i_q* = 0 → 666,7 A (M_max/K_t) la t = 0,5 ms, rotorul în repaus |
| Regulatoarele PI | K_p = L·ω_c = 0,2042 V/A, K_i = R_s·ω_c = 70,69 V/(A·s), ω_c = 2π·500 Hz |
| Constanta de timp | simulată 0,3181 ms (63,2 % din treaptă); teoretic 1/ω_c = 0,3183 ms; statorul singur: L_d/R_s = 2,89 ms |
| Timpul până la 95 % | 0,953 ms (teoretic 3/ω_c = 0,955 ms) |
| La sfârșit (3 ms) | i_q = 666,4 A, T_em = 699,7 Nm, n = 2,29 rot/min |
| Cuplajul d-q | \|i_d\| maxim = 0,000 A |
| Tensiunea | \|v_dq\| maxim = 136,1 V față de V_m = 438,8 V; limitare: NU |
<!-- /AUTO:sim_A -->

<!-- AUTO:sim_A_text -->
Cu polul electric compensat, bucla închisă este de ordinul 1: i_q urmează i_q*·(1 − e^(−t/τ)) cu τ = 1/ω_c. Simularea dă τ = 0,3181 ms, deci regulatoarele sunt acordate corect, iar bucla de curent este de ≈ 9 ori mai rapidă decât statorul singur. Tensiunea cerută (136 V) rămâne sub plafon, deci regulatoarele nu se saturează. i_d rămâne zero pentru că decuplarea folosește aceiași parametri ca mașina și viteza este aproape nulă. Vehiculul abia pornește în 3 ms (n = 2,3 rot/min): bucla de curent este de câteva ordine de mărime mai rapidă decât partea mecanică. De aceea simulările B și C tratează partea electrică cvasistatic.
<!-- /AUTO:sim_A_text -->

![Simularea A](figuri/sim_A_curent_foc.png)

### 9.2 B – accelerarea la maxim, 0 → v_max

Partea mecanică se integrează cu RK4: J·dΩ/dt = T_ax − T_sarcină. Cuplul cerut este cel mai mic dintre cuplul de
aderență din P2, M_max, puterea sistemului P_lim/Ω și cuplul maxim al PMSM din § 7 (slăbirea de câmp inclusă).
Partea electrică este cvasistatică: bucla de curent (§ 9.1) este mult mai rapidă decât vehiculul, deci în fiecare
eșantion curenții, tensiunea și pierderile se află cu `punct_pmsm`
([`matlab/simulare_accelerare.m`](matlab/simulare_accelerare.m)).

<!-- AUTO:sim_B -->
| Mărime | Valoare |
|---|---|
| Cuplul cerut pe motor | min(aderență 544,7 Nm, M_max, P_lim/Ω cu P_lim = 172,9 kW, T_el(Ω)) |
| Inerția raportată la arbore | J = 6,273 kg·m² (J_rotor + M·r²/(N·k_rd²·η_rd)) |
| 0–100 km/h | **3,74 s** (P2: 3,66 s) |
| 0–200 km/h | 9,80 s |
| v_max = 315,9 km/h | atinsă: DA, în 27,5 s |
| Începutul slăbirii de câmp | 188,7 km/h, la t = 8,85 s |
| i_d minim; \|i\| maxim | −434,8 A; 520,3 A (I_max = 668,7 A) |
| \|v_dq\| maxim | 438,8 V (V_m = 438,8 V) |
| Pierderile maxime ale motorului | 13,51 kW |
<!-- /AUTO:sim_B -->

<!-- AUTO:sim_B_text -->
Până la ≈ 100 km/h cuplul este limitat de aderență, ca în P2. Timpul 0–100 km/h este 3,74 s, față de 3,66 s în P2. La roți ajunge aceeași forță ca în P2, forța de aderență: T_ad este raportat prin reductor cu η_rd, iar inerția vehiculului este raportată cu același η_rd. Inerția rotoarelor (J_rotor = 0,20 kg·m² pe motor, neglijată în P2) mărește timpul. Forța aerodinamică îl micșorează: P2 o ia la 100 km/h pe toată accelerarea, simularea o ia la viteza reală. Peste ≈ 100 km/h cuplul este limitat de puterea sistemului, 519 kW la arborii celor 3 motoare (P_max din P2, pentru care sunt dimensionate bateria și DC-DC-ul), nu de cei 1 050 kW de vârf ai motoarelor. Curentul cel mai mare, 520,3 A, apare la limita de aderență, sub viteza de bază. De la 189 km/h tensiunea atinge V_m și i_d devine negativ; la v_max i_d = −435 A. Curentul rămâne tot timpul sub I_max.
<!-- /AUTO:sim_B_text -->

![Simularea B](figuri/sim_B_accelerare.png)

### 9.3 C – sistemul pe ciclul P3 scurtat

Baterie → DC-DC → 3 invertoare → 3 PMSM → reductoare → roți. Regulatorul de viteză PI dă cuplul de referință, limitat
ca în simularea B. La frânare mașinile dau cel mult cuplul recuperativ din § 2; restul îl dă frâna mecanică. Partea
electrică este cvasistatică: P1 al fiecărui motor vine din `punct_pmsm` (negativ la frânare), apoi trece prin
randamentele invertorului și DC-DC-ului (modele medii, randament constant) și prin bateria cu rezistență internă și
tensiune de mers în gol constantă ([`matlab/simulare_ciclu.m`](matlab/simulare_ciclu.m)). Simularea cu comutație a
convertoarelor este în [`../etapa4-convertoare`](../etapa4-convertoare/README.md), iar acționarea completă în
Simscape în [`../simulink`](../simulink/README.md).

<!-- AUTO:sim_C -->
Ciclul P3 scurtat: 0 → 50 km/h cu a = 7,69 m/s² (aceeași accelerație ca în P3), palier 5 s, frânare simetrică, oprire 1 s. Regulatorul de viteză PI are poli dubli la −10 rad/s (K_p = 125,5 Nm·s/rad, K_i = 627,3 Nm/rad). Accelerația din P3 este chiar limita de aderență, iar rotoarele adaugă inerție, deci la accelerare regulatorul lucrează la limita de cuplu: eroarea maximă de viteză, 2,41 km/h, nu măsoară acordarea regulatorului. Fazele sunt separate după viteza reală (accelerarea durează 1,92 s). La frânare mașinile dau cel mult 427 Nm (§ 2); restul îl dă frâna mecanică. Bateria: R_bat = 78,5 mΩ, U_0 = 684 V; randamentele: invertor 0,985, DC-DC 0,98.

| Faza | E la roți [kJ] | E la arbori [kJ] | Pierderi în motoare [kJ] | E la bornele motoarelor [kJ] | E în magistrala DC [kJ] | E din celule [kJ] | E în frânele mecanice [kJ] | η roți ↔ baterie |
|---|---|---|---|---|---|---|---|---|
| accelerare | 231,7 | 241,6 | 52,3 | 293,8 | 298,3 | 315,3 | 0,0 | 0,735 |
| palier 50 km/h | 25,7 | 26,0 | 10,2 | 36,2 | 36,7 | 37,6 | 0,0 | 0,683 |
| frânare (recuperat / energia de frânare) | −222,9 | −181,6 | 31,4 | −150,2 | −147,9 | −142,2 | −47,1 | 0,638 |

- La frânare 20,6 % din energia de frânare de la arbori trece prin frânele mecanice.
- Energia luată din baterie pe ciclul scurt: **210,7 kJ** (estimarea P3 cu η = 0,8: 136,9 kJ); ΔSOC = 0,055 %.
- Curentul bateriei: −248 … 453 A, adică −8,0 … 14,6 A pe celulă; U_bat = 648 … 703 V; factorul de umplere maxim al DC-DC-ului 0,189.
- Curentul de fază maxim: 519,8 A vârf; i_d minim 0,0 A (tot ciclul este sub viteza de bază).
<!-- /AUTO:sim_C -->

![Simularea C](figuri/sim_C_ansamblu.png)

<!-- AUTO:baterie_ciclu -->
**Confirmarea bateriei pe ciclu.** P3 a folosit un randament global η = 0,8 atât la tracțiune, cât și la recuperare. Simularea C dă randamente mai mici: 0,735 la accelerare, 0,638 la frânare (cu partea frânei mecanice) și 0,686 în regim staționar la 50 km/h (7,64 kW din baterie pentru 5,24 kW la roți).

Calculul static de mai jos reface energia ciclului P3 complet (palierul de 11,14 h) cu randamentele de accelerare și de frânare din simulare și cu randamentul de palier din `punct_pmsm`. Motoarele decuplate mecanic nu au pierderi. Rezerva este partea din energia bateriei care rămâne la sfârșitul ciclului, ca în P3. Randamentul DC-DC-ului, 0,98, este ipoteza acestei etape (`ipoteze_masina.json`), iar consumul sistemelor auxiliare nu este inclus. Modelul de vehicul din Simulink folosește randamentul DC-DC calculat în etapa 4 și adaugă consumul auxiliar, de aceea rezervele lui diferă de cele de mai jos.

| Motoare active la 50 km/h | Cuplu pe motor | η motor | η roți → baterie | Energia ciclului P3 | Rezerva bateriei |
|---|---|---|---|---|---|
| 3 (toate) | 11,1 Nm | 71,9 % | 0,686 | 85,2 kWh | 19,6 % |
| 2 (puntea față decuplată) | 16,7 Nm | 79,2 % | 0,756 | 77,3 kWh | 27,0 % |
| 1 (celelalte decuplate) | 33,4 Nm | 88,0 % | 0,840 | 69,6 kWh | 34,3 % |

Concluzie: bateria instalată (106,0 kWh) parcurge ciclul P3 în toate cazurile. Cu toate cele 3 motoare cuplate rezerva scade de la 30 % la 19,6 %; cu regula din P3 ar fi necesari 121,7 kWh. Cu puntea față decuplată rezerva este 27,0 %, cu un singur motor 34,3 %. Decuplarea motoarelor nefolosite la sarcină mică este deci o cerință a temei. Varianta cealaltă, mărirea bateriei la 36 ramuri în paralel (123,1 kWh), ar duce pachetul la ≈ 771 kg, 32,7 % din masa vehiculului, peste limita de 30 % din P3.
<!-- /AUTO:baterie_ciclu -->

## 10. Limitările modelului

- Parametrii d-q (p, L_d, L_q, ψ) sunt ipoteze: YASA nu îi publică. Forma rezultatelor urmează din ecuațiile d-q, care
  sunt standard pentru PMSM; valorile absolute depind de aceste ipoteze.
- Coeficienții pierderilor sunt calibrați din două puncte (nominal și n_max) cu ipoteze din literatură, nu din
  măsurători pe YM720 (fișa completă YASA este disponibilă doar la cerere).
- Pierderile în fier se scalează cu ψ_s². Legea neglijează diferența dintre histerezis (∝ B^1,6…2) și curenții
  turbionari (∝ B²). R_s este considerată la temperatură constantă.
- Nu sunt modelate saturația, armonicile PWM, pierderile în magneți și pierderile invertorului (acestea intră separat,
  ca randament constant, în simularea C și în modelul de vehicul).
- Rezultatul cel mai sensibil este randamentul la viteză mare și cuplu mic. El depinde direct de ψ/L_d, adică de cât
  i_d trebuie pentru slăbirea de câmp.
- Comanda vectorială din Simulink folosește o formă simplificată a aceleiași legi de slăbire, ψ_disp = k_V·U_dc/(√3·ω_e),
  fără căderea pe R_s. Ea cere un i_d puțin diferit de cel din § 4.4; diferența intră în rezerva de tensiune k_V.
- Simulările B și C tratează partea electrică cvasistatic (justificat de simularea A) și împart cuplul egal între
  motoare. Randamentul reductorului este constant (η_rd), iar inerția roților este neglijată.
- Convertoarele au randamente constante în simularea C (pierderile la sarcină mică nu sunt modelate), deci randamentul
  la 50 km/h este o limită superioară.
<!-- AUTO:limitari -->
- La n_max t.e.m. a magneților este ω_e·ψ = 733 V vârf pe fază, adică ≈ 1 270 V între faze, ≈ 1,6·U_dc. La o oprire a invertorului la viteză mare este nevoie de o protecție (de exemplu scurtcircuit activ al înfășurărilor), ca tensiunea indusă să nu depășească tensiunea tranzistoarelor.
<!-- /AUTO:limitari -->
