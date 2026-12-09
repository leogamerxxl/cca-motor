# Etapa 3 – Tema de proiect (P4) și modelul mașinii electrice (curs C3)

Calculele cerute în suportul **CCA – Proiect P4** (tema de proiect și schema bloc) și în cursul **C3 – MCC**
(ecuațiile mașinii, diagrama de puteri, pierderile de cuplu, căldura produsă, exercițiile 1 și 2):

- **P4, slide 3** – tema: mașina electrică (P_n, U_n, I_n, n, M_n, P_max, I_max, M_max), reductorul (i_rd), bateria
  (W_bat) și cerințele vehiculului (P_rn, n_rn, M_rn, P_rmax, n_rmax, M_rmax), cu **confirmările MCC / reductor /
  baterie**;
- **P4, slide 4** – schema bloc a sistemului de propulsie și simularea pe ansamblu;
- **C3, exercițiul 1** – programul Matlab de calcul al pierderilor și **hărțile de randament**;
- **C3, exercițiul 2** – modelul mașinii cu calculul cuplului la ax (aici în Matlab cu RK4, iar în Simulink în
  folderul [`../simulink/exemple_curs`](../simulink/exemple_curs/README.md); modelul proiectului, cu PMSM, este în [`../simulink`](../simulink/README.md)).

Mașina aleasă în etapa 2 este **3 × YASA YM720** (mașină sincronă cu magneți permanenți, flux axial; 1 motor pe
puntea față, 2 pe puntea spate). Comandată vectorial (i_d = 0 sub viteza de bază), o astfel de mașină se comportă ca
o **mașină de curent continuu cu excitație separată**: T = k·i_q, E = k·Ω (cuplul proporțional cu curentul, t.e.m.
proporțională cu viteza). De aceea, ca în curs, mașina este descrisă și simulată cu **ecuațiile MCC** – „echivalentul
de curent continuu” al motorului – cu slăbirea câmpului realizată de invertor peste viteza de bază.

## Fișiere

| Fișier | Conținut |
|---|---|
| [`matlab/main_tema.m`](matlab/main_tema.m) | Tema de proiect și confirmările (P4, slide 3) |
| [`matlab/main_pierderi.m`](matlab/main_pierderi.m) | C3, ex. 1: parametrii MCC, pornirea, diagrama de puteri, harta de randament, caracteristicile mecanice, încălzirea |
| [`matlab/main_simulare.m`](matlab/main_simulare.m) | C3, ex. 2 și P4: simulările A, B, D și simularea pe ansamblu C |
| [`matlab/ruleaza_tot.m`](matlab/ruleaza_tot.m) | Rulează tot fără figuri și scrie `rezultate/rezultate_matlab.json` |
| `matlab/identificare_mcc.m`, `punct_functionare.m`, `harta_randament.m`, … | Funcțiile de calcul (modelul MCC, pierderile, simulările cu RK4) |
| [`date/motor_ales.json`](date/motor_ales.json), [`date/ipoteze_masina.json`](date/ipoteze_masina.json) | Datele de catalog ale motorului și ipotezele modelului (cu sursele) |
| [`python/model_p4.py`](python/model_p4.py), [`python/calcule_p4.py`](python/calcule_p4.py) | A doua implementare (verificare), figurile și tabelele din acest README |
| [`figuri/`](figuri), [`rezultate/`](rezultate) | Graficele și rezultatele numerice (JSON) |

**Rulare Matlab:** din folderul `matlab/`: `main_tema`, `main_pierderi`, `main_simulare` (afișează rezultatele și
desenează figurile; datele etapei 2 sunt recalculate automat din `../../etapa2-calcule/matlab`). `ruleaza_tot` rulează
totul fără figuri. **Rulare Python:** `python3 etapa3-tema-motor/python/calcule_p4.py`.

**Verificare:** aceleași formule și același integrator Runge-Kutta 4 cu pas fix sunt implementate independent în
Matlab (rulat în GNU Octave 8.4) și în Python:
<!-- AUTO:comparatie -->
Implementarea Python (python/model_p4.py) refăcută independent de MATLAB/Octave: 425 mărimi comparate, 0 diferențe peste toleranța relativă 10⁻⁶.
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

Sistemul trebuie să propulseze vehiculul mediu din documentare (M = 2 356 kg), cu următoarele cerințe la roți:

<!-- AUTO:vehicul -->
| Regim | P_r | n_r | M_r | Observații |
|---|---|---|---|---|
| nominal (rulare cu v_max) | 296,3 kW | 2 394 rot/min | 1 181,6 Nm | v_max = 315,9 km/h; P = M·Ω |
| maxim | 513,6 kW (la 100 km/h, 758 rot/min) | 2 394 rot/min (turația maximă, la v_max) | 6 470,9 Nm (limita de aderență) | P_rmax și M_rmax la accelerarea 0–100 km/h; n_rmax este alt punct |
<!-- /AUTO:vehicul -->

- Mărimile mașinii sunt **calculate din cerințele vehiculului** (P2: P_max = puterea la axul mașinii la 100 km/h cu
  accelerația limitată de aderență, P_n = puterea la v_max; coloana „Cerut pe motor”) și **date de producător**
  (catalogul YASA), corelate cu reductorul ales liber (turația motoarelor la v_max rămâne sub n_max = 10 000 rot/min,
  cu rezervă pentru creșterea razei roții la viteză mare). În P2 s-a folosit preliminar n_max = 15 000 rot/min;
  reductorul final este ales pentru motorul ales.
- **U_n = 800 V** este tensiunea circuitului intermediar, menținută de convertorul DC-DC bidirecțional (bateria are
  475–798 V; aproape de încărcarea completă DC-DC-ul trece în regim de trecere directă, vezi etapa 4); **I_n și I_max**
  sunt curenții echivalentului MCC (I = P1/U), calculați în § 4.
- **Limita de putere a sistemului:** bateria și DC-DC-ul sunt dimensionate pentru P_max din P2 (≈ 519 kW la axul
  motoarelor), nu pentru suma puterilor de vârf ale motoarelor (1 050 kW); de aceea comanda de cuplu este limitată și la
  P_max/(3·Ω) pe motor (§ 9–10).
- Bateria (W_bat) este cea dimensionată în P3 cu celule Molicel P50B (etapa 2).

## 2. Confirmări: MCC, reductor, baterie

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

Repartiția cuplului pe punți ține cont de transferul de sarcină: la accelerare f_față = 0,5 − (a/g)·(h/L) = 0,368, la
frânare f_față = 0,5 + (a/g)·(h/L) = 0,633 (h/L = 0,17, ipotezele din etapa 2). La accelerare motorul din față și cele
din spate au rezervă de cuplu. La frânarea cu decelerația din P3, motorul din față nu poate prelua toată forța pe care o
permite aderența punții față (ar trebui ≈ 1 000 Nm), iar puntea spate este limitată de aderență: frânarea recuperativă
acoperă doar o parte din forța necesară, restul fiind preluat de frâna mecanică. În simulări cuplul este împărțit egal
între cele 3 motoare (fiecare antrenează 1/3 din vehicul); forța totală este aceeași, dar curentul real al motorului din
față la accelerare este cu ≈ 10 % mai mare.

## 3. Schema bloc (P4, slide 4)

![Schema bloc](figuri/p4_schema_bloc.png)

| Bloc din schema de curs | Realizare în proiect | Unde se calculează / simulează |
|---|---|---|
| Sistem de stocare de energie | baterie Li-ion 190s31p (Molicel P50B), 475–798 V, 106 kWh | etapa 2 (P3), [`../etapa4-convertoare`](../etapa4-convertoare) |
| „Convertor DC-DC step-down” + regulator U_conv | DC-DC **bidirecțional** cu 4 faze intercalate: ridicător la tracțiune (U_conv = 800 V), coborâtor la frânare (în schema de curs: coborâtor) | etapa 4 (P5-P6) |
| Chopper / invertor + regulator I_mot | 3 invertoare SiC; la echivalentul MCC: chopper în punte H (4 cadrane), PI de curent | § 9, etapa 4, Simulink |
| Mașină electrică | 3 × YASA YM720 (model MCC echivalent) | § 4–9 |
| Reductor | 1/i_rd = 4,0, η_rd = 0,99 | § 1 |
| Roți + regulator de viteză + ciclu de viteză | ciclul P3 (0 → 50 → 0 km/h), PI de viteză | § 10, Simulink |
| Convertor frânare recuperativă | același DC-DC în regim coborâtor (nu un convertor separat) | etapa 4 |
| Convertor AC-DC încărcător + regulator I_bat | PFC trifazat + coborâtor cu histerezis, încărcare CC-CV | etapa 4 |

## 4. Modelul MCC echivalent al mașinii (C3, III–VII)

Ecuațiile din curs, pentru un motor:

- U = E + R_a·I + ΔU_p, E = k·Φ·Ω, T_E = k·Φ·I (k_E = k_M = k în unități S.I.), ΔU_p = 0 (fără perii);
- diagrama de puteri: P1 = U·I, P_a = R_a·I², P_em = E·I = T_E·Ω, P_Fe = K_H·Ω + K_F·Ω², P_fv = T_m0·Ω + F_m·Ω²,
  P2 = T_ax·Ω, η = P2 / (P1 + P_ex) cu P_ex = 0 (magneți permanenți);
- pierderile de cuplu: T_ax = T_E − T_f0 − F_v·Ω, cu T_f0 = K_H + T_m0 și F_v = K_F + F_m; J·dΩ/dt = T_ax − T_sarcină;
- slăbirea de câmp: sub viteza de bază Φ = Φ_n și tensiunea este reglată (U < U_n); când tensiunea necesară
  depășește U_n, fluxul se reduce (la PMSM prin curentul i_d), alegând cel mai mare flux k·Φ = x care satisface
  Ω·x² − (U_n − ΔU_p)·x + R_a·T_E = 0.

**Identificarea parametrilor** pornește de la punctul nominal din catalog (180 kW, 350 Nm) și de la ipotezele din
[`date/ipoteze_masina.json`](date/ipoteze_masina.json) (fiecare cu sursa):

| Ipoteză | Valoare | Sursa / justificarea |
|---|---|---|
| η_n (la P_n, n_n) | 0,96 | YASA: randament de vârf > 96 % (Installation Guide 2021); ORNL: motorul Prius 2010 – 96 % vârf |
| Împărțirea pierderilor la n_n | Cu 50 % / Fe 35 % / mecanice 15 % | în domeniul din literatură, 40–55 / 30–50 / 10–25 %: Mahmoudi et al., IEEE TIA 2017, Tab. I (43/30/24 %); Hong et al., Energies 2024 (YASA, Cu 43 %, fier și curenți turbionari 48 %) |
| P_Fe(n_max)/P_Fe(n_n) | 3,0 | tabla NO20 (Tata Hi-Lite NO20-1300H): 2,8–3,0 la inducție constantă (cu slăbire de câmp raportul real este mai mic) |
| P_fv(n_max)/P_fv(n_n) | 3,5 | rulmenți ∝ n^1,6 (modelul SKF) → 3,1; ventilație ∝ Ω³ (NASA TN D-4849); domeniu 3,1–4,7 |
| τ_a = L_a/R_a | 8 ms | YASA Y750R: L = 245 µH, R = 25 mΩ → 9,8 ms la 20 °C, ≈ 8 ms cu înfășurarea caldă. Valoarea servește numai echivalentului MCC (L_a = τ_a·R_a); modelul d-q al YM720 din § 6.2 are L_d/R_s = 65 µH / 22,5 mΩ ≈ 2,9 ms (vezi acolo de ce L_d este mai mic decât la Y750R) |
| J_rotor | 0,2 kg·m² | estimare (YASA nu publică inerția): scalare după EMRAX 228/268 (≈ 0,24, limită superioară) |
| c (căldura specifică medie) | 500 J/(kg·K) | NIST: Cu 385, Fe ≈ 449, Al ≈ 897; NdFeB 460 (Arnold); repartiția maselor YASA (Taran et al., 2022) + carcasă de aluminiu → 515–580; ales acoperitor 500 |

<!-- AUTO:parametri -->
| Parametru | Valoare | Relația |
|---|---|---|
| P1_n, pierderi la n_n | 187,50 kW; 7,500 kW | P1_n = P_n/η_n |
| R_a | 0,06827 Ω | R_a = 0,50·ΣP_n / I_n² |
| k = k_E = k_M | 1,52444 V·s/rad = Nm/A | k = (U_n − R_a·I_n − ΔU_p)/Ω_n |
| K_H, K_F | 2,7727 Nm; 4,5334·10⁻³ Nm·s/rad | P_Fe = K_H·Ω + K_F·Ω², P_Fe(n_n) = 2,625 kW, P_Fe(n_max) = 3,0·P_Fe(n_n) |
| T_m0, F_m | 0,6699 Nm; 2,9508·10⁻³ Nm·s/rad | P_fv = T_m0·Ω + F_m·Ω², P_fv(n_max) = 3,5·P_fv(n_n) |
| T_f0, F_v | 3,4426 Nm; 7,4842·10⁻³ Nm·s/rad | T_f0 = K_H + T_m0, F_v = K_F + F_m |
| Verificare T_ax(n_n) | 350,000 Nm | k·I_n − T_f0 − F_v·Ω_n = M_n |
| Viteza de bază n_b | 4 813 rot/min | U_n = k·Ω_b + R_a·I_max |
| Pornire directă la U_n | I_p = 11 719 A, M_p = 17 865 Nm | I_p = (U_n − ΔU_p)/R_a – inadmisibil |
| Tensiunea de pornire U_p | 31,67 V | U_p = R_a·I_max + ΔU_p |
| L_a, τ_a | 546 µH; 8,00 ms | L_a = τ_a·R_a |
| J_rotor | 0,200 kg·m² | – |
<!-- /AUTO:parametri -->

Pornirea (C3, IV): la tensiunea nominală curentul de pornire ar fi I_p = U_n/R_a ≈ 11 700 A, deci pornirea se face
la tensiune redusă, dată de convertor: **U_p = R_a·I_max ≈ 32 V** limitează curentul la I_max.

## 5. Diagrama de puteri în punctele caracteristice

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

![Pierderile în punctele caracteristice](figuri/c3_pierderi_puncte.png)

## 6. Harta de randament (C3, exercițiul 1)

Există două hărți. Harta **6.1** este cea cerută în C3: ea folosește modelul MCC echivalent din § 4. Harta **6.2**
este a mașinii reale, un PMSM descris în axele d-q. Ea are aceiași parametri ca modelul Simscape din
[`../simulink`](../simulink/README.md) și este harta folosită de modelul de vehicul (consum, autonomie).

### 6.1 Modelul MCC echivalent (cerința din C3)

<!-- AUTO:harta -->
Randamentul maxim al hărții este **η_max = 96,22 %** la n = 6 083 rot/min și T_ax = 371 Nm. Zona cu η ≥ 95 % ocupă 34,9 % din domeniu (grilă 120 × 120). Viteza de bază scade de la 5 985 rot/min în gol la 5 011 rot/min la cuplu mare, pentru că și căderea de tensiune ω_e·L_q·i_q crește cu cuplul. Toată anvelopa din catalog se poate atinge cu U_dc = 800 V și |i| ≤ 669 A (curentul maxim pe hartă: 668,7 A; i_d minim: −537 A).

Pierderile în fier urmează fluxul statoric ψ_s. Sub viteza de bază, la sarcină mică, ψ_s ≈ ψ, deci P_Fe este cu ≈ 9 % mai mic decât la ψ_s,n. La M_max fluxul statoric crește (ψ_s/ψ_s,n = 1,12), iar în zona de slăbire scade: la n_max și P_max ψ_s/ψ_s,n = 0,56. De aceea la putere mare și turație mare randamentul rămâne ridicat (94,7 % în punctul 3), deși i_d adaugă pierderi în cupru. La cuplu mic și turație mare, i_d mare și cuplul mic dau randamentul cel mai slab din zona de slăbire (colțul din dreapta jos al hărții).
<!-- /AUTO:harta -->

![Harta de randament](figuri/c3_harta_randament.png)

### 6.2 Harta PMSM: cum a fost construită și din ce parametri

**De ce nu ajunge harta 6.1.** Echivalentul MCC are un singur curent, I, care produce cuplul. Peste viteza de bază
el slăbește fluxul „gratuit”, prin factorul Φ/Φ_n. YM720 este însă o mașină sincronă cu magneți permanenți (PMSM),
iar fluxul magneților nu se poate micșora. Invertorul îl compensează cu un curent suplimentar pe axa d (i_d < 0),
care nu produce cuplu dar încălzește înfășurările. Tot din cauza fluxului constant, modelul MCC păstrează
pierderile în fier la valoarea de la flux nominal chiar și când fluxul scade. Harta PMSM corectează ambele efecte.

**Modelul (pentru un motor; mărimile d-q sunt valori de vârf pe fază, transformarea Park invariantă în amplitudine,
la fel ca blocul PMSM din Simscape):**

- tensiunile: v_d = R_s·i_d − ω_e·L_q·i_q,  v_q = R_s·i_q + ω_e·(L_d·i_d + ψ),  cu ω_e = p·Ω;
- cuplul: T_em = 1,5·p·[ψ·i_q + (L_d − L_q)·i_d·i_q] = 1,5·p·ψ·i_q = K_t·i_q, pentru că L_d = L_q;
- limita invertorului: |v_dq| = √(v_d² + v_q²) ≤ V_m = k_V·U_dc/√3 (cu modulația cu injecție min-max);
- limita de curent: |i| = √(i_d² + i_q²) ≤ I_max;
- pierderile:
  - în cupru: P_Cu = 1,5·R_s·(i_d² + i_q²);
  - în fier: P_Fe = (K_H·Ω + K_F·Ω²)·(ψ_s/ψ_s,n)², cu ψ_s = √((ψ + L_d·i_d)² + (L_q·i_q)²) fluxul statoric;
  - mecanice: P_fv = T_m0·Ω + F_m·Ω²;
- puterile: P2 = T_ax·Ω,  P1 = 1,5·(v_d·i_d + v_q·i_q) + P_Fe = P2 + P_Cu + P_Fe + P_fv,  η = P2/P1.

**Parametrii și proveniența lor.** Valorile marcate „ipoteză” sunt scrise în
[`date/ipoteze_masina.json`](date/ipoteze_masina.json) (cheia `pmsm`). Același fișier îl citește
`simulink/parametri_tractiune.m`, deci harta și simularea Simscape folosesc exact aceleași numere:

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

**Algoritmul, pentru fiecare punct al grilei** (120 de turații × 120 de cupluri, aceeași grilă ca harta 6.1;
fișierele [`matlab/punct_pmsm.m`](matlab/punct_pmsm.m) și [`matlab/harta_randament_pmsm.m`](matlab/harta_randament_pmsm.m),
refăcute independent în `python/model_p4.py`):

1. Ω = n·2π/60 și ω_e = p·Ω.
2. Pierderile mecanice se adaugă la cuplu: T_em = T_ax + P_fv/Ω. Din cuplu rezultă i_q = T_em/K_t.
3. Se verifică tensiunea cu i_d = 0. Dacă |v_dq| ≤ V_m, punctul este sub viteza de bază și i_d = 0. Cu L_d = L_q
   aceasta este și strategia de curent minim pe unitatea de cuplu (MTPA).
4. Altfel, i_d se află din |v_dq| = V_m, adică ecuația de gradul 2 a·i_d² + b·i_d + c = 0, cu:
   - a = R_s² + (ω_e·L_d)²;
   - b = 2·[−R_s·ω_e·L_q·i_q + ω_e·L_d·(R_s·i_q + ω_e·ψ)];
   - c = (ω_e·L_q·i_q)² + (R_s·i_q + ω_e·ψ)² − V_m².

   Se ia rădăcina negativă cea mai apropiată de zero, adică cel mai mic curent de slăbire. Dacă ecuația nu are
   rădăcini reale, punctul nu se poate atinge cu U_dc.
5. Se verifică |i| ≤ I_max și T_ax ≤ min(M_max, P_max/Ω), anvelopa din catalog. Punctele care nu respectă
   aceste limite rămân albe pe hartă.
6. Se calculează ψ_s, P_Cu, P_Fe, P_fv, apoi P1 și η.
7. Viteza de bază (linia portocalie) și anvelopa realizabilă se află prin bisecție.

Prima verificare este punctul nominal. Cu i_d = 0 el redă η_n = 96 % (95,98 %), pentru că acolo au fost calibrate
R_s, K_H, K_F, T_m0 și F_m; diferența de 0,02 puncte vine din cuplul pierderilor mecanice inclus în i_q. A doua
verificare este paritatea: MATLAB/Octave și Python dau aceleași valori, cu 0 diferențe în comparația de mai sus.

<!-- AUTO:pmsm_harta -->
Randamentul maxim al hărții PMSM este **η_max = 96,22 %** la n = 6 083 rot/min, T_ax = 371 Nm; zona cu η ≥ 95 % ocupă 34,9 % din domeniu (modelul MCC: 23,8 %). În anvelopa din catalog viteza de bază scade de la 5 985 rot/min în gol la 5 011 rot/min la cuplu mare (căderea de tensiune ω_e·L_q·i_q crește cu cuplul); la M_max limita de tensiune nu este atinsă înainte de viteza de colț, deci nu există slăbire de câmp la cuplul maxim. Toată anvelopa din catalog este realizabilă cu U_dc = 800 V și |i| ≤ 669 A (curentul maxim pe hartă: 668,7 A; i_d minim: −537 A).

**De unde vin diferențele față de harta MCC.** Cele două hărți coincid numai în punctul nominal (95,98 % față de 96,00 %), unde au fost calibrate. Două efecte le despart:

1. *Pierderile în fier urmează fluxul statoric* ψ_s, nu fluxul nominal. Referința ψ_s,n = 73,3 mWb include reacția indusului la sarcina nominală (L_q·i_q,n). La sarcină mică ψ_s ≈ ψ = 70 mWb, deci P_Fe este cu ≈ 9 % mai mic (100 km/h: 1,22 kW față de 1,34 kW) și PMSM-ul are cu 1,2–1,5 puncte mai mult la 50 și 100 km/h (71,9 față de 70,4 %, 76,6 față de 75,3 %). La M_max fluxul statoric crește (3,18 kW față de 2,52 kW) și PMSM-ul are cu 0,3 puncte mai puțin. Pe toată zona de sub viteza de bază diferența este între −0,8 și +2,6 puncte. **Acest efect, nu slăbirea de câmp, schimbă consumul vehiculului** (ciclurile urbane și 50 km/h sunt sub viteza de bază).
2. *Slăbirea de câmp* (peste viteza de bază). La putere mare fluxul statoric scade (la n_max și P_max ψ_s ≈ 56 % din cel nominal), deci pierderile în fier scad la 2,43 kW (MCC: 7,88 kW) și PMSM-ul are 94,7 % față de 92,8 %. Curentul i_d < 0 produce însă pierderi în cupru fără cuplu: la v_max (punctul 4) 6,18 kW din 12,39 kW sunt în cupru (i_d = −417 A), dar randamentul rămâne practic același (88,95 % față de 89,01 %), pentru că modelul MCC are în schimb pierderi în fier la flux nominal (7,34 kW). Pierderile doar se mută din fier în cupru (deci din tolă în înfășurare, ceea ce contează pentru încălzire). PMSM-ul este mai slab numai într-o fâșie îngustă la cuplu mic și turație mare: 7 % din zona de slăbire, cu cel mult 2,0 puncte; la n_max el devine mai bun de la ≈ 118 Nm în sus.
<!-- /AUTO:pmsm_harta -->

![Harta de randament PMSM](figuri/c3_harta_randament_pmsm.png)

Pașii de calcul, ca hărți intermediare:
1. i_d (zero până la viteza de bază);
2. |i|;
3. |v_dq|, care atinge plafonul V_m = 438,8 V în zona de slăbire;
4. P_Cu;
5. P_Fe, care scade după viteza de bază odată cu fluxul;
6. diferența de randament față de modelul MCC.

![Construcția hărții PMSM](figuri/c3_harta_pmsm_constructie.png)

<!-- AUTO:pmsm_puncte -->
| # | Punct de funcționare | n [rot/min] | T_ax [Nm] | i_d [A] | i_q [A] | \|i\| [A] | \|v\| [V] | P_Cu [kW] | P_Fe [kW] | P_fv [kW] | η PMSM [%] | η MCC [%] |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | nominal (n_n, M_n) | 4 911 | 350,0 | 0,0 | 335,4 | 335,4 | 384,3 | 3,797 | 2,625 | 1,125 | 95,98 | 96,00 |
| 2 | cuplu maxim (P_max/M_max) | 4 775 | 700,0 | 0,0 | 668,7 | 668,7 | 424,8 | 15,092 | 3,183 | 1,073 | 94,76 | 95,04 |
| 3 | putere maximă la n_max | 10 000 | 334,2 | −539,7 | 321,9 | 628,4 | 438,8 | 13,328 | 2,428 | 3,938 | 94,67 | 92,85 |
| 4 | v_max (P_n necesar / N) | 9 577 | 99,5 | −416,7 | 98,2 | 428,1 | 438,8 | 6,185 | 2,571 | 3,640 | 88,95 | 89,01 |
| 5 | 100 km/h, viteză constantă | 3 032 | 17,9 | 0,0 | 18,6 | 18,6 | 222,7 | 0,012 | 1,219 | 0,510 | 76,58 | 75,34 |
| 6 | 50 km/h, viteză constantă (P3) | 1 516 | 11,1 | 0,0 | 11,7 | 11,7 | 111,4 | 0,005 | 0,505 | 0,181 | 71,88 | 70,40 |
<!-- /AUTO:pmsm_puncte -->

![Pierderile PMSM față de MCC](figuri/c3_pierderi_pmsm.png)

**Cât de exactă este harta.**
- Forma ei urmează din ecuațiile d-q, care sunt standard pentru PMSM.
- Valorile absolute depind de patru ipoteze:
  - p, L_d, L_q și ψ: YASA nu le publică;
  - împărțirea pierderilor la punctul nominal;
  - legea pierderilor în fier ∝ ψ_s², care neglijează diferența dintre histerezis (∝ B^1,6…2) și curenți turbionari (∝ B²);
  - R_s la temperatură constantă.
- Nu sunt modelate: saturația, armonicile PWM, pierderile în magneți și pierderile invertorului (acestea sunt
  incluse separat, ca randament constant, în modelul de vehicul).
- Rezultatul cel mai sensibil este randamentul la viteză mare și cuplu mic. El depinde direct de ψ/L_d, adică de
  cât i_d trebuie pentru slăbire. Cu un L_d mai mare ar fi nevoie de mai puțin i_d pentru aceeași reducere a fluxului.
- De ce L_d = 65 µH și nu 245 µH, cât are Y750R: cu ψ = 0,07 Wb și p = 10, 245 µH ar cere la viteza de colț
  (500 rad/s) o cădere ω_e·L_q·I_max ≈ 5 000·245·10⁻⁶·667 ≈ 820 V, mult peste V_m = 439 V. Cuplul maxim din
  catalog nu ar mai fi realizabil cu 800 V. YM720 este o mașină mai mică, cu altă înfășurare, deci inductanța
  Y750R nu se poate prelua direct; 65 µH este valoarea care face catalogul realizabil cu fluxul ales.
- Comanda vectorială din Simulink folosește o formă simplificată a aceleiași legi: ψ_disp = k_V·U_dc/(√3·ω_e), fără
  căderea pe R_s. Ea cere un i_d puțin mai mic decât harta (la n_max și P_max: −518 A față de −540 A), iar tensiunea
  reală ajunge la ≈ 451 V în loc de 439 V. Diferența intră în rezerva de 5 % a lui k_V (U_dc/√3 = 462 V).

## 7. Caracteristicile mecanice n = f(T_ax)

Reglarea vitezei prin tensiune (cu flux plin, sub viteza de bază) și prin slăbirea câmpului (la U_n, peste viteza de
bază), după Ω = (U − ΔU_p)/(k_E·Φ) − R_a·I/(k_E·Φ), n = 30·Ω/π (C3, III):

![Caracteristici mecanice](figuri/c3_caracteristici_mecanice.png)

## 8. Căldura produsă de pierderi (C3, VIII)

Q = m·c·ΔT, calcul adiabatic (fără răcire) pentru un motor:

<!-- AUTO:incalzire -->
Un motor: m = 33 kg, c = 500 J/(kg·K), deci m·c = 16 500 J/K. Calcul adiabatic (fără răcire), cu temperatura considerată uniformă în toată masa motorului.

| Regim | P_Cu (înfășurare) | P_Fe + P_fv | Total | η | Durată | Q | ΔT fără răcire |
|---|---|---|---|---|---|---|---|
| Accelerare 0–100 km/h (simularea B) | 9,12 kW (medie) | 0,87 kW (medie) | 9,99 kW | – | 3,70 s | 37,0 kJ | 2,24 K |
| Cuplu maxim la viteza de colț (4 775 rot/min, 700,0 Nm) | 15,092 kW | 4,255 kW | 19,347 kW | 94,8 % | 30 s | 580 kJ | 35,2 K |
| Rulare cu v_max (9 577 rot/min, 99,5 Nm) | 6,185 kW | 6,210 kW | 12,395 kW | 88,9 % | 1 min | 744 kJ | 45,1 K/min |
| Ciclul P3, palier 50 km/h (1 516 rot/min, 11,1 Nm) | 0,005 kW | 0,686 kW | 0,691 kW | 71,9 % | 11,14 h | 27,7 MJ | – (regim permanent: răcirea evacuează 691 W) |

- La accelerare și la cuplul maxim aproape toată căldura este în cupru: 91 % la 0–100 km/h și 78 % la M_max. Înfășurarea are numai o parte din masa motorului, deci temperatura ei crește de mai multe ori mai mult decât media de 35,2 K. Vârful de 30 s este limitat de răcirea cu ulei și de temperatura de pornire.
- La v_max pierderile sunt 12,4 kW pe motor, mai mult decât la punctul nominal (7,5 kW). 50 % din ele sunt în cupru, din curentul de slăbire i_d = −417 A. Rularea îndelungată cu v_max este deci limitată termic, nu de putere.
- La 50 km/h pierderile (691 W) sunt aproape numai în fier și mecanice; răcirea le preia ușor.
<!-- /AUTO:incalzire -->

Limitele de temperatură date de YASA (Installation Guide 2021, sec. 8.4–8.5): reducerea cuplului începe la 140 °C în
înfășurare, 100 °C în miezul statorului și 90 °C în rotor; temperatura tipică a uleiului la intrare este 65 °C.

## 9. Simulările mașinii (C3, exercițiul 2)

Modelul dinamic al unui motor care antrenează 1/3 din vehicul: J = J_rotor + M·r²/(N·k_rd²) (inerția vehiculului
raportată la ax), T_sarcină = a0 + a2·Ω² (rezistența la rulare și cea aerodinamică din P2, raportate prin reductor).
Toate simulările folosesc același integrator Runge-Kutta 4 cu pas fix (`rk4.m`).

<!-- AUTO:simulari -->
| Scenariu | Rezultat |
|---|---|
| A – pornire în gol la U_p = 31,67 V, apoi treaptă de sarcină 350 Nm la 150 ms | I de vârf 283,6 A (I_max = 463,9 A); Ω în gol 20,667 rad/s (teoretic 20,669); cu sarcină Ω = 10,390 rad/s, I = 231,9 A (teoretic 10,390 rad/s, 231,9 A) |
| B – accelerare, regulator PI de curent (500 Hz), slăbire de câmp, cuplu limitat de aderență, M_max și puterea sistemului (172,9 kW/motor) | 0–100 km/h: **3,71 s** (P2: 3,66 s); 0–200 km/h: 9,72 s; v_max atinsă: DA în 27,2 s; I de vârf 360,5 A |
| D – rampă de tensiune 120 V/s, sarcina vehiculului | I de vârf 463,9 A; n după 10 s = 7 411 rot/min (< n_max) |
<!-- /AUTO:simulari -->

![Simularea A](figuri/sim_A_pornire_gol.png)
![Simularea B](figuri/sim_B_accelerare.png)
![Simularea D](figuri/sim_D_rampa.png)

<!-- AUTO:simulari_text -->
Simularea B confirmă dimensionarea: cu cuplul limitat de aderență (ca în P2) vehiculul accelerează 0–100 km/h în 3,71 s (P2: 3,66 s; diferența vine din inerția rotoarelor, J_rotor = 0,20 kg·m² pe motor, care în P2 a fost neglijată). Peste ≈ 100 km/h cuplul este limitat de puterea sistemului, 519 kW la axul celor 3 motoare (P_max din P2, pentru care sunt dimensionate bateria și DC-DC-ul), nu de cei 1 050 kW de vârf ai motoarelor; cu slăbirea câmpului vehiculul atinge v_max în 27,2 s. În scenariul D fluxul urmează legea ideală Φ = Φ_n·Ω_b/Ω (t.e.m. constantă), de aceea curentul tinde spre I_max. Scenariile A și D sunt refăcute și cu blocuri Simulink (modelele `c3_A`, `c3_D` din [`../simulink/exemple_curs`](../simulink/exemple_curs/README.md)); modelele nu au fost încă rulate în MATLAB.
<!-- /AUTO:simulari_text -->

## 10. Simularea pe ansamblu (P4, slide 4)

Baterie → DC-DC → 3 invertoare → 3 motoare → reductoare → roți, pe ciclul P3 scurtat, cu reglare în cascadă
(viteză → cuplu → curent) și frânare recuperativă. Convertoarele sunt reprezentate aici prin randamente constante (modele
medii). Cu comutație, DC-DC-ul și încărcătorul sunt simulate în [`../etapa4-convertoare`](../etapa4-convertoare);
chopperul (invertorul echivalent) și ansamblul cu comutație există ca modele Simulink ([`../simulink/exemple_curs`](../simulink/exemple_curs/README.md)),
încă nerulate în MATLAB.

<!-- AUTO:ansamblu -->
Ciclul P3 scurtat: 0 → 50 km/h cu a = 7,69 m/s² (aceeași accelerație ca în P3), palier 5 s, frânare simetrică, oprire 1 s. Regulator de viteză PI cu poli dubli la −10 rad/s (K_p = 124,2 Nm·s/rad, K_i = 621,2 Nm/rad). Accelerația din P3 este chiar limita de aderență, iar rotoarele adaugă inerție, deci regulatorul de viteză lucrează la limita de cuplu: eroarea maximă de viteză, 2,04 km/h, nu este o măsură a acordării regulatorului. Fazele sunt separate după viteza reală (accelerarea durează 1,91 s). La frânare mașinile dau cel mult 427 Nm (limitele motoarelor și ale aderenței pe punți, § 2); restul îl dă frâna mecanică.

| Faza | E la roți [kJ] | E la ax [kJ] | E la bornele motoarelor [kJ] | E în circuitul intermediar [kJ] | E din celule [kJ] | E în frânele mecanice [kJ] | η roți ↔ baterie |
|---|---|---|---|---|---|---|---|
| accelerare | 231,6 | 239,2 | 289,3 | 293,7 | 310,4 | 0,0 | 0,746 |
| palier 50 km/h | 25,8 | 26,0 | 37,0 | 37,6 | 38,5 | 0,0 | 0,670 |
| frânare (recuperat / energia de frânare) | −222,8 | −182,7 | −152,8 | −150,5 | −144,6 | −47,6 | 0,649 |

La frânare 20,7 % din energia de frânare trece prin frânele mecanice. Energia luată din baterie pe ciclul scurt: **204,2 kJ** (estimarea P3 cu η = 0,8: 136,9 kJ). Curentul bateriei −249 … 450 A (max. 14,5 A pe celulă), U_bat ≥ 649 V.
<!-- /AUTO:ansamblu -->

![Simularea pe ansamblu](figuri/sim_C_ansamblu.png)

<!-- AUTO:baterie_ciclu -->
**Confirmarea bateriei pe ciclu.** P3 a folosit un randament global η = 0,8 atât la tracțiune, cât și la recuperare. Simularea C dă randamente mai mici: 0,742 la accelerare, 0,643 la frânare (cu partea frânei mecanice) și 0,686 în regim staționar la 50 km/h (7,64 kW din baterie pentru 5,24 kW la roți).

Calculul static de mai jos reface energia ciclului P3 complet (palierul de 11,14 h) cu randamentele de accelerare și de frânare din simulare și cu randamentul de palier din `punct_pmsm`. Motoarele decuplate mecanic nu au pierderi.

| Motoare active la 50 km/h | Cuplu pe motor | η motor | η roți → baterie | Energia ciclului P3 | Rezerva bateriei |
|---|---|---|---|---|---|
| 3 (toate) | 11,1 Nm | 71,9 % | 0,686 | 85,2 kWh | 19,6 % |
| 2 (puntea față decuplată) | 16,7 Nm | 79,2 % | 0,756 | 77,3 kWh | 27,0 % |
| 1 (celelalte decuplate) | 33,4 Nm | 88,0 % | 0,840 | 69,6 kWh | 34,3 % |

Concluzie: bateria instalată (106,0 kWh) parcurge ciclul P3 în toate cazurile. Cu toate cele 3 motoare cuplate rezerva scade de la 30 % la 19,6 %; cu regula din P3 ar fi necesari 121,7 kWh. Cu puntea față decuplată rezerva este 27,0 %, cu un singur motor 34,3 %. Decuplarea motoarelor nefolosite la sarcină mică este deci o cerință a temei. Varianta cealaltă, mărirea bateriei la 36 ramuri în paralel (123,1 kWh), ar duce pachetul la ≈ 771 kg, 32,7 % din masa vehiculului.
<!-- /AUTO:baterie_ciclu -->

## 11. Modelele Simulink

Modelul din C3 (ecuațiile MCC cu blocuri Simulink), mașina ca bloc **DC Machine** din Specialized Power Systems,
convertoarele și sistemul complet se construiesc automat cu scripturile din [`../simulink/exemple_curs`](../simulink/exemple_curs/README.md) (MATLAB R2023b); acționarea proiectului cu PMSM și comandă vectorială este în [`../simulink`](../simulink/README.md).

## 12. Limitările modelului

- Echivalentul MCC reproduce comportarea unui PMSM comandat vectorial (cuplu ∝ curent, t.e.m. ∝ viteză); nu modelează
  mărimile trifazate, ondulația de cuplu și pierderile suplimentare din slăbirea de câmp (i_d ≠ 0).
- Coeficienții pierderilor sunt identificați din două puncte (nominal și n_max) cu ipoteze din literatură, nu din
  măsurători pe YM720 (fișa completă YASA este disponibilă doar la cerere).
- În modelul MCC pierderile în fier se consideră independente de flux (forma K_H·Ω + K_F·Ω² din curs), iar
  slăbirea câmpului nu costă curent suplimentar. Harta PMSM din § 6.2 corectează ambele efecte: peste n_b
  randamentul real este mai bun la putere mare și mai slab la cuplu mic.
- Simulările împart cuplul egal între motoare (fiecare antrenează 1/3 din vehicul); inerția vehiculului raportată la ax
  nu include randamentul reductorului, iar inerția roților este neglijată (≈ 2 %).
- Convertoarele au randamente constante în modelul de ansamblu (pierderile la sarcină mică și la turație zero nu sunt
  modelate), deci randamentul la 50 km/h este o limită superioară.
- Curenții echivalentului MCC (de exemplu I_max ≈ 464 A) nu sunt curenții de fază ai invertorului trifazat real
  (harta PMSM: 669 A vârf la M_max, 628 A la P_max și n_max); ondulația curentului calculată cu L_a = τ_a·R_a este și ea mai mică decât în mașina reală.
- La n_max t.e.m. a magneților este ω_e·ψ = 733 V vârf pe fază, adică ≈ 1 270 V între faze ≈ 1,6·U_dc (modelul PMSM;
  echivalentul MCC dă ≈ 2·U_dc): la o oprire a invertorului la viteză mare este nevoie
  de o protecție (de exemplu scurtcircuit activ al înfășurărilor), ca tensiunea indusă să nu depășească tensiunea
  tranzistoarelor.
