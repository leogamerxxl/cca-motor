# STORYBOARD — „Lanțul calculelor”: un singur film, în acte

Filmul parcurge, în ordinea în care au fost făcute, cei 44 de pași din `lant/lant.json` (premise → forțe →
puteri → energie → baterie → motoare → reductor → modelul PMSM → convertoare → simulări → bilanț). Fiecare act
răspunde la **o întrebare**, se termină cu **un jeton-rezultat** care coboară pe firul de jos și se ridică de
acolo în formula actului care are nevoie de el, și arată **decizia** pe care rezultatul a impus-o. Regulile
vizuale sunt în `lant/STIL.md`.

> **Revizia 3: filmul nu mai are personaj.** Protagonistul e mașina, iar măsura o fac aparatele (STIL §7).
> Pilotul (Partea 2) e rescris complet. Descrierile din Partea 1 pentru actele 0 și IV–XVI mai conțin
> acțiuni ale omulețului (împinge, ridică, trage frânghia, învârte manivela); ele sunt doar intenția
> fizică a scenei și se vor rescrie, cu mașina, piesele și aparatele, când se storyboardează actele acelea.

Prima parte: firul întregului film (act cu act). A doua parte: **pilotul** (actele I, II, III) cadru cu
cadru, cu cheile exacte de date și cu varianta interactivă pentru web.

### Convenții

- Cheile de date au forma din `lant.json`: `E2:medie.p2.Fra_Va` înseamnă cheia `medie.p2.Fra_Va` din
  `etapa2-calcule/rezultate/rezultate_python.json`.

  | Prescurtare | Fișier |
  |---|---|
  | E2 | `etapa2-calcule/rezultate/rezultate_python.json` |
  | E3 | `etapa3-tema-motor/rezultate/rezultate_python.json` |
  | E4 | `etapa4-convertoare/rezultate/rezultate_python.json` |
  | IP | `etapa3-tema-motor/date/ipoteze_masina.json` |
  | MOT | `etapa3-tema-motor/date/motor_ales.json` |
  | CEL | `etapa2-calcule/date/celula_aleasa.json` |
  | CV | `etapa4-convertoare/date/convertoare.json` |
  | SL/ | `simulink/rezultate/` |

- `calculat: …` = valoare derivată, calculată în `scripts/extrage_date.mjs` din chei citite (nu scrisă de mână).
- Valorile de mai jos sunt cele din rularea curentă, date doar ca să se poată citi storyboard-ul. În
  componente se folosesc **numai** cheile.
- „Jeton” = cartea albă cu rezultatul (vezi STIL §5). `[provizoriu]` = contur întrerupt; `[NU]` = colț crestat.

---

## PARTEA 1 — Filmul întreg (≈ 27 min)

| Act | Pași | Titlu (pe ecran, versalete) | Durată |
|---|---|---|---|
| 0 | P01, P02 | PROLOG · MAȘINA MEDIE ȘI REGULILE | 75 s |
| I | F01 (aer, rulare) | DRUMUL ȘI AERUL | 72 s — **pilot** |
| II | F05 | VITEZA MAXIMĂ | 52 s — **pilot** |
| III | F01, F02, F03, F04 | ADERENȚA | 90 s — **pilot** |
| IV | F06 | UN RAPORT PROVIZORIU | 40 s |
| V | E01, E02, E03 | DRUMUL LUNG: ENERGIA | 110 s |
| VI | B01, B02, B03 | BATERIA | 110 s |
| VII | M01, M02 | PUNȚILE ȘI MOTOARELE | 100 s |
| VIII | M03, M04 | REDUCTORUL ȘI ROBINETELE | 90 s |
| IX | M05, M06 | FRÂNA ȘI TAVANUL DE 800 V | 80 s |
| X | Q01, Q02 | MOTORUL PE DINĂUNTRU | 100 s |
| XI | Q03, Q04, Q05, Q08 | ZIDUL DE TENSIUNE | 130 s |
| XII | Q06, Q07 | CĂLDURA | 90 s |
| XIII | K01–K05 | CONVERTOARELE | 140 s |
| XIV | A01–A04 | PROBELE ÎN TIMP | 120 s |
| XV | S01–S04 | BANCUL VIRTUAL | 110 s |
| XVI | R01, O01, O02 | BILANȚUL | 90 s |

**Ordinea.** Este ordinea din `lant.json`, cu o singură inversare: P_n (F05) vine înaintea aderenței și a
lui P_max (F02–F04). Dependențele o permit: P_n folosește doar F_f, F_ra și v_max, nimic din F02–F04. Pedagogic
e mai clar așa: întâi mersul constant (aer, rulare), apoi accelerarea (inerție, aderență). F06 rămâne după F03,
de care depinde.

**Firul de jos** are un tic pe act. Jetoanele active stau pe fir deasupra ticului lor; în fiecare act se
ridică de pe fir doar jetoanele de care are nevoie (sunt „intrările” din `lant.json`).

---

### Actul 0 — Prolog: mașina medie și regulile (P01, P02) · 75 s

- **Întrebare:** „Pentru ce mașină proiectăm?”
- **Jucat:** pe sol stau zece siluete de mașini (`linie-3`, profiluri diferite). Omulețul trece pe lângă ele,
  le atinge pe rând; siluetele se suprapun, transparente, și din suprapunerea lor rămâne un singur contur
  alb: mașina medie. O siluetă (conceptul AMG GT XX) e dusă de omuleț deoparte: „nu e de serie”.
- **Măsurat:** pe mașina medie apar, pe rând, patru cote: masa (un cântar plat sub roți), lungimea frontală
  (aria S ca un dreptunghi pe fața mașinii), forma (C_x ca o mică linie de curgere care se lipește de
  caroserie), viteza maximă (o linie pe drum).
- **Regulile (P02):** ca obiecte pe sol, fiecare cu o pauză: asfaltul (o pată gri, µ_a), aerul (o ceață
  foarte fină, ρ), roata (cota r), plafonul de 800 V (o linie orizontală sus, tăiată, care va reapărea).
- **Jetoane ieșite:** `M = 2 355,8 kg` (E2:medie.date.M), `S·C_x` (E2:medie.date.S, E2:medie.date.Cx),
  `v_max = 315,9 km/h` (E2:medie.date.vmax), `a_doc = 12,42 m/s²` (E2:medie.date.a_doc),
  `t₀₋₁₀₀ = 2,24 s` (E2:medie.p2.ta_doc), `P declarată = 870,9 kW` (E2:medie.date.P_doc),
  `autonomie = 557,3 km` (E2:medie.date.autonomie); regulile: µ_f, µ_a, ρ, r, g (E2:constante.*),
  `U ≤ 800 V` (E2:constante.U_bat_max_admis), `n_max = 15 000 rot/min [provizoriu]` (E2:constante.n_max).
- **Decizie:** proiectăm pentru mașina medie a clasei, nu pentru un model.

### Actul I — Drumul și aerul (F01, partea de rezistențe) · 72 s · PILOT A

Detaliat în Partea 2. Rezultat: `F_f = 300,4 N`, `F_ra(v) = k·v²` (jeton-funcție).

### Actul II — Viteza maximă: P_n (F05) · 52 s · PILOT B

Detaliat în Partea 2. Rezultat: `P_n = 299,2 kW` → M02 (puterea continuă a motoarelor).

### Actul III — Aderența și P_max (F01, F02, F03, F04) · 90 s · PILOT C

Detaliat în Partea 2. Rezultat: `F_a = 18 488,3 N`, `P_max = 518,8 kW` → B02, K01, M04, M01.

### Actul IV — Un raport provizoriu (F06) · 40 s

- **Întrebare:** „Dacă motorul se învârte de 15 000 de ori pe minut, ce raport îi trebuie?”
- **Jucat:** două roți dințate desenate simplu: roata
  mașinii (mare) și pinionul motorului (mic). Omulețul învârte pinionul cu manivela, roata se învârte mai încet.
- **Măsurat/formula:** `1/i_rd = n_max / n_roată` → `1/i_rd = 6,27` (E2:medie.p2.k_rd);
  `n de bază = 4 748 rot/min` (E2:medie.p2.n_ax_Va); `M_ax = 1 043,3 N·m` (E2:medie.p2.Max).
- **Jeton:** `1/i_rd = 6,27 [provizoriu]`, conturul întrerupt. Stă pe fir până în Actul VIII, unde se rupe.
- **Ține minte (un singur cuvânt pe ecran, versalete):** „PUTERE CONSTANTĂ ≈ 3,2 : 1” (E2:medie.p2.raport_vmax).

### Actul V — Drumul lung: energia (E01, E02, E03) · 110 s

- **Întrebare:** „Câtă energie trebuie pentru 557 km?”
- **Jucat:** drumul P3 privit de sus, foarte lung: pornire (scurtă), palier la 50 km/h (o linie care iese din
  cadru, camera se retrage mult), frânare (scurtă). Omulețul aleargă scurt la pornire, apoi merge liniștit
  lângă mașină pe palier: efortul e mic.
- **Măsurat:** puterea la pornire `P1 = 256,8 kW` (E2:medie.p3.P1) vs. pe palier `P1′ = 5,24 kW`
  (E2:medie.p3.P1p): două săgeți verticale, una de 50 de ori mai scurtă decât cealaltă.
- **E02 (aria de sub curbă):** graficul P(t) al pornirii; omulețul pune dreptunghiuri sub curbă, întâi
  10 groase, apoi 100 subțiri (fără să le scrie pe toate: ele cad ca niște scânduri). Eroarea:
  `1,002 %` (E2:medie.p3.disc.0.eroare_W01_pct) → `0,100 %` (E2:medie.p3.disc.1.eroare_W01_pct).
- **E03:** energia palierului `W12 = 58,43 kWh` (E2:medie.p3.W12) domină; împărțită la η = 0,8 și cu rezerva de
  30 % (un al treilea „rezervor”, ca un bloc pus deasupra): `W_bat = 104,38 kWh` (E2:medie.p3.Wbat_kWh).
- **Jeton:** `W_bat = 104,38 kWh` → B02. Lângă el, mic, `η = 0,80 [ipoteză]` (contur întrerupt), care va cădea în A03.

### Actul VI — Bateria (B01, B02, B03) · 110 s

- **B01, Întrebare:** „Câte celule în serie?” — **Jucat:** omulețul clădește un turn din celule (cilindri mici)
  sub plafonul de 800 V adus din prolog. Fiecare celulă adaugă 4,2 V (CEL:U_max). Turnul ajunge sub plafon;
  a 191-a celulă nu încape. `N_s = 190` (E2:medie.baterie.Ns). Turnul „respiră”: tensiunea variază
  `475 – 798 V` (E2:medie.baterie.U_min, E2:medie.baterie.U_max) — înălțimea turnului coboară și urcă cu SOC-ul.
  Jeton `U = 475…798 V` → Q05, K01.
- **B02, Întrebare:** „Câte turnuri alăturate?” — **Jucat:** turnurile sunt benzi de autostradă; două cerințe
  se compară ca două stive: energia cere `31` (E2:medie.baterie.Np_energie), curentul `23`
  (E2:medie.baterie.Np_curent), unde curentul vine din jetonul `P_max` (Actul III) și `U_min`. Câștigă cea mai
  înaltă. `190s31p`, `5 890 celule` (E2:medie.baterie.N), `106,02 kWh` (E2:medie.baterie.W_real_kWh).
- **B03:** omulețul împarte un „fluviu” de curent (puncte albe care curg) în 31 de pârâuri: `44,0 A` pe celulă
  (E2:medie.baterie.I_celula) sub `60 A`. Apoi ridică pachetul (poza `ridica`): `663,8 kg`
  (E2:medie.baterie.m_pachet) sub linia `706,7 kg` (E2:medie.baterie.m_limita): `28,2 %` (E2:medie.baterie.procent_pachet).
- **Jetoane:** `190s31p · 106 kWh`, `N_p = 31`, `U_min = 475 V`.
- **Decizie:** energia, nu curentul, dimensionează bateria.

### Actul VII — Punțile și motoarele (M01, M02) · 100 s

- **M01, Întrebare:** „Cât cuplu pe fiecare punte?” — **Jucat:** mașina accelerează și „se lasă pe spate”
  (rotație de 1–2°); sub roți, două cântare plate: spatele apasă mai tare. `f_față = 0,368` (E3:tema.f_fata).
  Jetonul `k_rd = 4 [provizoriu]` (IP:k_rd) este adus din „viitor” (conturul întrerupt arată că încă nu e
  justificat). Cuplu pe motor: față `602,1 N·m` (E3:tema.M_nec_fata), spate `516,0 N·m` (E3:tema.M_nec_spate).
- **M02, Întrebare:** „Ce motor și câte?” — **Jucat:** pe un raft (`linie-3`) stau patru configurații ca
  siluete de motoare. Omulețul le montează pe rând în mașină; la fiecare se verifică patru condiții ca patru
  cleme care trebuie să se închidă: P_max (jeton din III), P_n (jeton din II), cuplu față, cuplu spate (M01).
  - YM360 + 2×YM720: clema „cuplu față” nu se închide (360 < 602,1 N·m).
  - 2×YM720 doar spate: puntea față rămâne fără nimeni care să tragă.
  - 2×AF300D: clema „P_n” nu se închide (292 < 299,2 kW).
  - 3×YM720: toate patru se închid. `N = 3` (E3:tema.N), `1 050 kW` vârf, `540 kW` continuu (calculat).
- **Jeton:** `3 × YM720 (1 față + 2 spate)`.
- **Notă de date:** comparația celor patru configurații nu e într-un JSON (vezi `lant.json`, notele 1):
  valorile se citesc din `motoare_catalog.json` (motoare.1.M_varf_Nm, motoare.2.P_cont_kW).

### Actul VIII — Reductorul și robinetele (M03, M04) · 90 s

- **M03, Întrebare:** „Ce raport ține motorul sub 10 000 rot/min?” — **Jucat:** omulețul trage o frânghie peste
  un scripete cu patru ture (reductorul 1:4): trage 4 m de frânghie ca roata să urce 1 m, dar o ridică de 4 ori
  mai ușor. Plafonul de turație `10 000 rot/min` (MOT:n_max_rpm) e o linie; la v_max motorul ajunge la
  `9 577 rot/min` (E3:tema.n_m_vmax), cu `4,2 %` rezervă (calculat). Limita `4,18` (calculat) vs. ales `4`.
- **Momentul de trasabilitate:** jetonul `1/i_rd = 6,27 [provizoriu]` din Actul IV se rupe și cade;
  jetonul `k_rd = 4` din Actul VII își închide conturul.
- **M04, Întrebare:** „Câtă putere are voie să ceară un motor?” — **Jucat:** o țeavă (bateria, jetonul
  `P_max = 518,8 kW`) și trei robinete mari. Omulețul le deschide pe toate: curge doar cât dă țeava.
  `P_lim = 172,9 kW` pe motor (E3:tema.P_lim_motor), nu 350 kW.
- **Jetoane:** `k_rd = 4`, `P_lim = 172,9 kW`.

### Actul IX — Frâna și tavanul de 800 V (M05, M06) · 80 s

- **M05:** mașina frânează și „se apleacă în față”; cântarul din față apasă acum mai tare
  (`0,633`, E3:tema.f_fata_fr). Puntea față are un singur motor, care nu poate folosi toată aderența ei; restul
  îl ia frâna mecanică (o mică pată de căldură, `caldura`, pe disc). `83,4 %` electric (E3:tema.cota_rec).
  Jeton `[NU] cotă recuperare 83,4 %`, `T_rec = 426,8 N·m` (E3:tema.T_rec_max).
- **M06:** plafonul de 800 V din prolog coboară exact pe capul motorului: „încape la milimetru”.
  `P mecanică disponibilă = 706,8 kW` (E3:tema.P_mec_disp). Jeton `800 V = limita motorului` → K05, S02.

### Actul X — Motorul pe dinăuntru (Q01, Q02) · 100 s

- Fundal fără sol. Secțiunea motorului axial (după randarea Blender `motor_sectiune_it2.png`, redesenată ca
  linie): magneții cu polii N/S (singurul loc unde apar `pol-N`/`pol-S`), bobinajul în `cupru`.
- **Q01, Întrebare:** „Unde se duce căldura?” — puterea pierdută la punctul nominal `7,50 kW` (E3:calibrare.SP_n)
  apare ca un bloc de căldură care se împarte în trei: cupru, fier, frecare (50/35/15 %, IP).
  Esențial (o pauză lungă): fierul și frecarea există și când motorul nu dă cuplu.
- **Q02, Întrebare:** „Câți amperi pentru un N·m?” — omulețul atârnă de o cheie montată pe ax; fiecare amper
  adaugă o greutate egală: `K_t = 1,050 N·m/A` (E3:pmsm.Kt), deci `700 N·m` cer `666,7 A` (E3:pmsm.I_FOC).
  `R_s = 22,50 mΩ` (E3:pmsm.Rs), `V_m = 438,8 V` (E3:pmsm.V_m).
- **Jetoane:** `K_t`, `R_s`, `V_m = 438,8 V`, `I_max = 666,7 A`.

### Actul XI — Zidul de tensiune (Q03, Q04, Q05, Q08) · 130 s

- **Q03:** omulețul învârte rotorul tot mai repede; motorul „împinge înapoi” o tensiune (o săgeată verticală
  care crește liniar cu turația) până lovește tavanul `V_m`. Graficul: tensiunea vs. turația, o dreaptă care
  atinge orizontala V_m la `4 936 rot/min` (E3:caracteristici.n_b.0); la v_max ar trebui `702 V` (calculat).
- **Q04:** slăbirea câmpului: omulețul apasă pe polul magnetului cu o mână (i_d < 0) — liniile de câmp
  roșu/albastru se răresc, săgeata de tensiune coboară sub tavan. `i_d = −416,7 A`, `i_q = 98,2 A`,
  `|i| = 428,1 A` (E3:puncte.3.*). Prețul: cuprul se încălzește (`6,18 kW`, E3:puncte.3.P_Cu).
- **Q05 (decizie):** același grafic la trei tensiuni (800 / 684 / 400 V): tavanul coboară și zona utilă se
  strânge. Cuplul la n_max scade de la `371,5` la `274,3 N·m` (E3:caracteristici.T_el_nmax.0/.1). Decizia:
  un DC-DC ține tavanul fix la 800 V. Jetonul `U = 475…798 V` (Actul VI) intră într-o cutie (DC-DC) și iese
  `800 V constant`.
- **Q08:** dacă invertorul se oprește la n_max: tensiunea indusă sare la `1 270 V` între faze
  (E3:caracteristici.E_nmax_linie), mult peste plafon. Jeton `→ scurtcircuit activ`.

### Actul XII — Căldura (Q06, Q07) · 90 s

- **Q06:** harta de randament ca un relief gri (zone mai deschise = mai bun), un singur contur la 95 %.
  Omulețul mută un punct de funcționare: la 50 km/h fiecare motor dă doar `11,1 N·m`; pierderile fixe
  (`686 W`, calculat) sunt mult mai mari decât cuprul (`4,6 W`, E3:puncte.5.P_Cu) ⇒ `η = 71,88 %`
  (E3:puncte.5.eta). Metafora: camionul care duce o pâine (camion = cutie, pâine = punct mic).
- **Q07:** motorul ca un fierbător: căldura (`caldura`) se adună. `45,1 K/min` la v_max (E3:incalzire.vmax.dT_min).
  Decizie: răcire cu ulei obligatorie.
- **Jeton:** `η(50 km/h) = 71,9 %` → A04.

### Actul XIII — Convertoarele (K01–K05) · 140 s

- **K01:** patru pompe care lucrează pe rând (omulețul + trei ecouri-fantomă, decalate în fază): fiecare duce un
  sfert din `1 204 A` (E4:dcdc.I_bat_max) → `301,1 A/fază`; pulsațiile se netezesc. `L = 106,8 µH`, `C = 1,779 mF`.
- **K02:** filmul unei roți care se învârte repede: la 10 kHz roata pare că sare, la 20 kHz e lină.
  `f_e,max = 1 667 Hz` (E4:invertor.f_e_max) → `f_PWM = 20 kHz`.
- **K03:** un pod care ține camionul: `717,9 A` ≤ `765 A`, dar peste `612 A` (rezerva de 20 %). Jeton `[NU]`.
- **K04:** găleata umplută repede, apoi încet (CC–CV): `5,31 h` (E4:incarcator.t_total).
- **K05:** lovitura de berbec: la inversarea puterii magistrala sare la `812,1 V` (E4:dcdc_comutatie.U_dc_max),
  peste plafonul de 800 V adus din Actul IX. Primul semn al problemei.

### Actul XIV — Probele în timp (A01–A04) · 120 s

- **A01:** omulețul trage de frânghie; curentul urmează curba `1 − e^{−t/τ}`; `τ = 0,3181 ms` simulat vs.
  `0,3183 ms` teoretic (E3:sim.A.tau_63, E3:sim.A.tau_teoretic). „Volanul e instantaneu.”
- **A02:** cursa 0 → v_max; graficul viteză–timp desenat de mașină; `3,74 s` (E3:sim.B.t_100) lângă fantoma
  `3,66 s` din Actul III. Întâi limitează aderența, apoi puterea.
- **A03:** fiecare verigă a lanțului (baterie, DC-DC, invertor, motor, reductor) ia o „taxă” dintr-un bloc de
  energie. Jetonul `η = 0,80 [ipoteză]` din Actul V se crestează: `0,638–0,735` (E3:sim.C.eta_rec, E3:sim.C.eta_acc). `[NU]`.
- **A04 (decizie):** trei vâslași în barcă, doi trag în gol; rezerva cu 3 motoare `19,6 %`, cu 1 motor `34,3 %`
  (E3:palier.0.rezerva, E3:palier.2.rezerva). Decizie: decuplarea motoarelor.

### Actul XV — Bancul virtual (S01–S04) · 110 s

- Același decor, dar mașina e acum desenată din blocuri (simbolurile Simscape stilizate ca line art).
- **S01:** `i_q = 459,8 A` față de referința `459,7 A` (SL/pmsm_pornire.json); magistrala stă la 800 V.
- **S02:** slăbirea până la `220,8 km/h`; magistrala urcă la `842,5 V` (SL/pmsm_slabire_camp.json:Udc_max_V):
  `5,3 %` peste plafon. Testul trece la ±12 %, dar plafonul a fost atins.
- **S03:** cronometrul pe pistă (o linie de start, una de sosire, nu un ceas): `3,74 s`, `327,8 km/h`.
- **S04:** bateria ca o coloană cu o linie la 30 %. Nivelul coboară pe drumul de 557 km: `13,9 %` cu 3 motoare,
  `28,5 %` cu unul (SL/vehicul_autonomie.json). Sub linie. `[NU]`.

### Actul XVI — Bilanțul (R01, O01, O02) · 90 s

- **R01:** camera se retrage pe fir. Toate jetoanele stau în ordine; cele `[NU]` (F02, M05, K03, A03, S04) și
  cele cu avertisment (K05, S02) sunt singurele pe care omulețul le ridică încă o dată.
- **O01:** două variante ca două obiecte: bateria mai mare (`190s36p`, `770,9 kg`, `32,7 %` din masă — trece de
  linia de 30 %) vs. decuplarea (omulețul scoate două motoare din angrenare).
- **O02:** omulețul „întărește piesele care au mers la limită”: două module SiC pe fază, protecții ≥ 1 250 A
  (recomandare din `docs/VERIFICARE_COMPLETA.md` §7, nu valoare calculată — pe ecran se scrie ca text, fără jeton).
- **Final:** desenul mașinii se topește lent (2 s, opacitate) în randarea Blender existentă
  (`media/blender/previews/car_hero_34_xray_hi.png` sau `masina_xray_it3.png`), cu cele trei motoare la locul
  lor. Fără text. Pauză 3 s. Negru.

---

## PARTEA 2 — Pilotul: actele I, II, III (≈ 3 min 34 s) · revizia 3, fără personaj

Format: 1920 × 1080, 30 fps. Compozițiile Remotion: `PilotAer` (I), `PilotPn` (II), `PilotAderenta` (III) și
`Pilot` (cele trei legate). Randare `--concurrency 2`, CRF 20–24, fiecare mp4 < 8 MB.

Revizia 3 înlocuiește complet reviziile 1–2: **omulețul nu mai există**. Au fost tăiate bătăile care existau
doar pentru el (intrarea cu jetoane la piept, împinsul, săritura pe acoperiș, aplecarea în vânt, „ține-te”,
cheia trasă cu mâinile, ridicatul din umeri, fantomele aruncate). Gramatica nouă e în `STIL.md` §5–§8.

### Ce face camera și ce rămâne pe ecran

- Protagonistul e mașina: rulează liber și se oprește (Actul I), merge constant (I, II), pornește de pe loc
  (III). Mișcarea vine din date (STIL §7.1); ce nu se poate arăta onest în timp real se taie pe negru.
- Aparatele măsoară: săgeți la scară cu bara de scară, cote, rigla de drum, stâlpul de timp, graficul v–F,
  dreptunghiul F·x, conul de frecare, banda de putere, triunghiul vitezelor.
- Fiecare act începe cu **firul deja populat** (teancurile P01 și P02 + jetoanele actelor anterioare).
  Rezultatele se nasc la locul măsurătorii și coboară pe fir; intrările se ridică de pe fir în formulă.
- Coloana „Text nou” conține exact un element nou; coloana „Pe ecran” numără textele vizibile (≤ 4).

### Datele pilotului

Toate numerele vin din `src/date.json`. Cheile existente rămân cele din revizia 2 (`vehicul.*`,
`constante.*`, `aer.*`, `tractiune.*`, `aderenta.*`, `pilot.*`). Se adaugă în blocul `pilot` din
`scripts/extrage_date.mjs` (calculate din chei citite, cu verificare de paritate):

| Cheie nouă | Valoare curentă | Calcul | Folosire (niciodată ca text) |
|---|---|---|---|
| `pilot.d100_doc` | 31,1 m | V_a² / (2·a_doc) | poziția stâlpului fantomei |
| `pilot.d100` | 50,8 m | V_a² / (2·a) | poziția stâlpului mașinii |
| `pilot.F_echiv_Pdoc` | 31 039 N | P_doc · η_tr / V_a | înălțimea dreptunghiului puterii declarate (C9) |
| `pilot.unghi_mu_a`, `pilot.unghi_mu_nec` | 38,7°, 52,3° | atan(µ_a), atan(µ necesar) | deschiderea conului, direcția rezultantei cerute |

Numerele care apar pe ecran sunt cele din tabelul reviziei 2 (`F_f`, `aer.Fra_50`, `aer.Fra_100`,
`aer.Fra_vmax`, `aer.k_aer`, `tractiune.Ft_vmax`, `pilot.cota_aer_vmax`, `pilot.Pr_vmax`, `tractiune.P_n`,
`aderenta.*`, `pilot.G`, `pilot.Mr`, `pilot.Omega_r_Va`, `pilot.Pr`, `aderenta.P_max`,
`aderenta.P_fara_aderenta`, `vehicul.P_doc`, `pilot.dif_P_doc`). Constante de punere în scenă (în componentă,
fără text): viteza de plecare a rulării libere ≈ 4 km/h (oprire în ≈ 8,7 s cu a = F_f/M), accelerația de
3 m/s² între 50 și 100 km/h (sub `aderenta.a`).

Scara forțelor (STIL §7.4): Actul I 1 kN = 0,30H, apoi 1 kN = 0,10H după graficul v–F; Actul II
1 kN = 0,10H; Actul III 10 kN = 0,12H.

Teancurile de pe fir în pilot: P01 {M, S, C_x, v_max, a_doc, t₀₋₁₀₀, P_decl}; P02 {g, ρ, µ_f, µ_a, r,
η_tr (din P_p = 1 %), V_a}; F01 {F_f, F_ra(v)}; F05 {P_n, η_tr}; F02 {F_a [NU]}; F03 {P_max}; F04 {P_ax(a_doc) [DA]}.

---

### PILOT A — Actul I · „Drumul și aerul” (F01, rezistențele) · ≈ 72 s

**Întrebarea (doar pe web):** „Ce frânează mașina când merge?”
**Pe fir la început:** P01, P02. **Ies:** `F_f = 300,4 N`, `F_ra(v) = 0,399·v²` → F01.

| # | t (s) | Cameră | Ce se mișcă | Ce se măsoară | Text nou (unul) | Pe ecran | Pauză | Chei |
|---|---|---|---|---|---|---|---|---|
| A1 | 0–3 | negru → larg, fix | titlul 1,5 s; lumea apare: sol, rigla de drum, firul cu teancurile P01, P02 | — | titlul actului | 1 | 1 s | — |
| A2 | 3–13 | larg, fix (mașina 22 % W) | mașina intră din stânga **fără nimeni care s-o tragă**, rulând liber încet; încetinește (a = −(F_f + k v²)/M) și se oprește după ≈ 1 lungime de mașină; roțile cu spițe ascuțite încetinesc cu ea | din pata de contact, de-a lungul solului, săgeata RULARE spre înapoi, **de lungime constantă** cât timp roata se rostogolește; dispare în 6 cadre în cadrul în care mașina se oprește | eticheta `RULARE` | 1 | 1,5 s după oprire | `tractiune.Ff` (lungime), `aer.k_aer`, `vehicul.M` |
| A3 | 13–17 | push-in 1,0 → 1,2× spre săgeată (reapare punctat, `linie-2`, ca „ultima valoare”) | — | cota pe săgeată; bara de scară „1 kN” apare în stânga-jos | `300,4 N` | 3 | 1,5 s | `tractiune.Ff` |
| A4 | 17–28 | fix | sub cotă se scrie `F_f = µ_f · M · g`, termen cu termen; apoi rândul de substituție: jetoanele µ_f (P02), M (P01), g (P02) se ridică de pe fir pe rând și se deschid în valori; numărul măsurat `300,4 N` alunecă în locul rezultatului: măsurat = calculat | — | formula, apoi rândul `0,013 · 2 355,8 · 9,81 = 300,4 N` | 4 | 1 s după fiecare termen, 2 s la final | `constante.mu_f`, `vehicul.M`, `constante.g`, `tractiune.Ff` |
| A5 | 28–31 | fix | formula se condensează în jetonul `F_f = 300,4 N` la cotă; coboară pe arc la ticul F01 | — | jeton `F_f` | 2 | 1 s | — |
| A6 | 31–39 | tăietură pe negru → urmărire (mașina 40 % W, la 0,42W) | mașina merge constant cu 50 km/h: rigla și marcajele curg (blur de obturator), spițele sunt disc, liniile de curgere trec peste caroserie; RULARE e din nou acolo, identică | din botul mașinii crește săgeata AER (vârful în centrul de presiune), mică | eticheta `AER`, apoi `v = 50 km/h` și `77,1 N` intră împreună ca o singură cotă | 3 | 1,5 s | `aer.v50_kmh`, `aer.Fra_50` |
| A7 | 39–46 | urmărire | accelerare 50 → 100 km/h (3 m/s², ≈ 4,6 s, tangaj mic); săgeata AER crește continuu ∝ v²; RULARE nu se schimbă | la 100 km/h: o fantomă `linie-3` a săgeții de la 50 rămâne pe loc, apoi se copiază de 4 ori cap la coadă și acoperă exact noua săgeată | `× 4` (cota de la 50 iese) | 3 | 1,5 s | `aer.raport_100_50` |
| A8 | 46–51 | urmărire, ușor retras | — | linii de proiecție punctate din vârfurile celor două săgeți spre aceeași bază: AER (308,2 N) și RULARE (300,4 N) aproape egale | `v = 100 km/h · 308,2 N` (`× 4` iese) | 3 | 2 s | `aer.v100_kmh`, `aer.Fra_100` |
| A9 | 51–60 | **tăietură pe negru** → graficul v–F, fără sol | axele se trasează; întâi orizontala rulării (`linie-2`), apoi cele două puncte măsurate pe drum (50 km/h, 100 km/h); apoi curba trece prin ele și continuă până la v_max (punctul mătură 6 s); la 98,7 km/h, unde curba taie orizontala, un tic mic fără text | aceeași scară verticală se schimbă vizibil (bara „1 kN” se scurtează la 0,10H) ca să încapă capătul | `315,9 km/h · 3 075,7 N` la capătul curbei | 4 (v, F, bara, capătul) | 2 s | `pilot.v_egal_kmh` (poziția ticului), `vehicul.vmax_kmh`, `aer.Fra_vmax` |
| A10 | 60–68 | fix pe grafic | capătul curbei iese; lângă curbă se construiește formula **începând cu ce s-a văzut**: `v²` (forma), apoi `½ · ρ`, apoi `S · C_x`; jetoanele ρ (P02), S, C_x (P01) se ridică pe rând în locurile lor | — | formula `F_ra = ½·ρ·S·C_x·v²`, apoi rândul `k = ½ · 1,293 · 2,38 · 0,2596 = 0,399 N·s²/m²` | 4 | 1 s după fiecare grup | `constante.rho`, `vehicul.S`, `vehicul.Cx`, `aer.k_aer` |
| A11 | 68–72 (+ ieșire) | fix | formula și curba se condensează în jetonul-funcție `F_ra(v) = 0,399·v²` (cu mica parabolă, nota „v în m/s”), la capătul curbei; coboară la F01, peste `F_f`; ticul F01 devine pe jumătate aprins (F01 continuă în Actul III) | — | jeton `F_ra(v)` | 2 | 1 s, negru 12 cadre | `aer.k_aer` |

**Ce rămâne în minte:** rularea e constantă cât timp roata se rostogolește; aerul crește cu pătratul vitezei;
la ~100 km/h sunt egale, la v_max aerul e de ~10 ori mai mare. **De ce urmează Actul II:** la v_max
rezistențele sunt cunoscute în întregime, deci putem afla puterea care le ține piept.

#### Web — „Trage mașina pe drum”

- **Parametru:** viteza v, 0 → v_max. **Mânerul este mașina**: pe muchia drumului stă o riglă de viteză
  (ticuri la 50, 100, 200, 315,9 km/h, cifre doar la punctele de fixare); roata din față e acul ei. Mașina se
  trage de-a lungul riglei; camera n-o urmărește, dar marcajele benzii curg cu v.
- **Ce răspunde:** săgeata AER ∝ k·v² (vârful în centrul de presiune); RULARE fixă; spițele → disc după
  pragul de aliasing; liniile de curgere curg mai repede și se întăresc (∝ ½ρv²), fără să se îndesească; în
  graficul mic punctul alunecă pe parabolă, iar porțiunea parcursă rămâne desenată; un număr `F_ra = … N`;
  formula pe două rânduri `F_ra = ½·ρ·S·C_x·v²` / `= 0,3994 · (v)²` cu v în m/s, subliniat.
- **Puncte de fixare:** 50 km/h, 98,7 km/h (săgețile proiectate se aliniază; versalete `EGALE`), 100 km/h,
  315,9 km/h. La 100 km/h și la v_max, jetoanele corespunzătoare se aprind pe fir.
- **Reținere:** niciun alt control; cel mult 4 texte (AER, RULARE, numărul, formula).

---

### PILOT B — Actul II · „Viteza maximă: P_n” (F05) · ≈ 52 s

**Întrebarea (doar pe web):** „Câtă putere ca să mergi la nesfârșit cu v_max?”
**Pe fir la început:** P01, P02, F01 {F_f, F_ra(v)}. **Iese:** `P_n = 299,2 kW` → M02 (și `η_tr` pentru III).

| # | t (s) | Cameră | Ce se mișcă | Ce se măsoară | Text nou (unul) | Pe ecran | Pauză | Chei |
|---|---|---|---|---|---|---|---|---|
| B1 | 0–3 | negru → urmărire | titlul; mașina merge cu v_max, **constant** (fără tangaj): marcajele curg repede, întinse de obturator; discul roților | — | titlul actului | 1 | 1 s | — |
| B2 | 3–9 | urmărire | jetonul v_max se ridică din P01 și se deschide ca eticheta vitezei sub mașină | — | `v = 315,9 km/h` | 1 | 1 s | `vehicul.vmax_kmh` |
| B3 | 9–15 | urmărire | jetonul F_ra(v) se ridică din F01, zboară la bot și **se desface în săgeata AER** (0,31H, în fața botului); apoi F_f se desface în RULARE la pata de contact | bara de scară „1 kN” (0,10H) | eticheta `AER` | 3 | 1,5 s | `aer.Fra_vmax`, `tractiune.Ff` (lungimi) |
| B4 | 15–23 | urmărire, ușor retras | mașina nu accelerează, deci ceva împinge înainte exact cât frânează cele două: săgețile reale coboară pe o linie de construcție sub sol și se pun cap la coadă (0,8 s); compusul se întoarce spre înainte și urcă la pata de contact: săgeata TRACȚIUNE, plină | cota pe toată lungimea, o paranteză mică peste porțiunea de aer | formula `F_t = F_ra + F_f` | 4 | 1,5 s | — |
| B5 | 23–28 | fix pe săgeată | formula se estompează la 40 % | numărul pe cotă; apoi, mic, partea de aer | `3 376,1 N`, apoi `aer 91,1 %` (AER iese) | 4 | 1,5 s | `tractiune.Ft_vmax`, `pilot.cota_aer_vmax` |
| B6 | 28–40 | **tăietură pe negru** → planul F · x | săgeata TRACȚIUNE stă verticală la x = 0; o siluetă mică a mașinii (la aceeași scară cu axa x) străbate axa **în exact 1 s de timp real**, iar verticala F_t merge cu ea și mătură dreptunghiul (`arie`) | cota orizontală (drumul într-o secundă), cota verticală | `87,75 m` (în 1 s), apoi formula `P_r = F_t · v` și rândul `3 376,1 · 87,75 = 296,3 kW` (jetonul v_max se ridică din P01 în m/s) | 4 | 2 s | `vehicul.vmax`, `pilot.Pr_vmax` |
| B7 | 40–46 | **tăietură pe negru** → banda de putere: arborele motorului, transmisia (o cutie), semiaxul, roata | dreptunghiul se condensează în jetonul `P_r = 296,3 kW` și se așază la roată; de la roată spre motor se trasează banda de putere; în transmisie o ramificație subțire coboară într-o pată `caldura` | — | eticheta `PIERDERI 1 %` | 2 | 1 s | `pilot.pp` |
| B8 | 46–50 | fix | jetonul η_tr se ridică din P02 (din P_p = 1 %): `η_tr = 1 − 0,01` | — | formula `P_n = P_r / η_tr`, apoi rândul `296,3 / 0,99 = 299,2 kW` | 4 | 1,5 s | `pilot.eta_tr`, `tractiune.P_n` |
| B9 | 50–52 (+ ieșire) | fix | se naște la arborele motorului jetonul `P_n = 299,2 kW` cu versaletele `CONTINUĂ`; coboară la F05; `η_tr` se andochează sub el (va fi folosit în III); din P_n o linie punctată spre ticul „→” | — | jeton `P_n` | 2 | 1 s, negru | — |

**Ce rămâne în minte:** la viteză constantă nu există inerție; tracțiunea e suma rezistențelor, iar aerul
ia 91 % din ea; puterea = forța × drumul pe secundă; P_n e puterea pe care motoarele trebuie s-o țină
continuu. **De ce urmează Actul III:** P_n acoperă mersul constant, nu pornirea.

Notă: η_tr = 0,99 vine din `constante.pp` (pierderi în transmisie, 1 % din puterea la ax), nu din η = 0,8
al ciclului P3 și nici din η_rd al reductorului din etapa 3. Pe web, la hover pe 0,99 apare sursa.

#### Web — „Cât costă viteza”

- **Parametru:** aceeași viteză v, același mâner (mașina pe rigla de viteză); valoarea e păstrată din scena A.
- **Ce răspunde:** TRACȚIUNE = AER + RULARE, două segmente cap la coadă (`linie`, `linie-2`); lângă mașină,
  dreptunghiul F · x pe o secundă: înălțimea și lățimea cresc amândouă cu v, deci aria crește mult mai repede
  decât oricare latură; graficul mic P(v) = (F_f + k·v²)·v / η_tr (cubică) cu o orizontală subțire la P_n;
  un număr `P = … kW` și, mic, partea de aer în procente.
- **Puncte de fixare:** 100 km/h, 200 km/h (`aer.Fra_200`), v_max: aici P = `tractiune.P_n`, jetonul `P_n`
  se naște în scenă și coboară pe firul paginii.
- **Reținere:** fără slider de η, fără comparații cu alte mașini.

---

### PILOT C — Actul III · „Aderența și P_max” (F01, F02, F03, F04) · ≈ 90 s

**Întrebarea (doar pe web):** „Cât de tare poate accelera mașina?”
**Pe fir la început:** P01, P02, F01 {F_f, F_ra(v)}, F05 {P_n, η_tr}.
**Ies:** `F_a = 18 488,3 N [NU]` → M01; `P_max = 518,8 kW` → B02, K01, M04; `P_ax(a_doc) = 837,8 kW [DA]`.

| # | t (s) | Cameră | Ce se mișcă | Ce se măsoară | Text nou (unul) | Pe ecran | Pauză | Chei |
|---|---|---|---|---|---|---|---|---|
| C1 | 0–3 | negru → larg, fix (≈ 60 m de drum vizibili) | titlul; mașina și fantoma (suprapuse) la linia de start; rigla de drum cu ticuri mari la 10 m | — | titlul actului | 1 | 1 s | — |
| C2 | 3–9 | larg, fix | **fantoma** (clasa documentată) pornește singură cu a_doc constant, în timp real; la 100 km/h trece de un loc al drumului unde apare stâlpul ei (31,1 m) | jetonul t₀₋₁₀₀ se ridică din P01 și se așază pe stâlp | `t₀₋₁₀₀ = 2,24 s` | 2 | 1,5 s | `pilot.d100_doc`, `aderenta.ta_doc` |
| C3 | 9–14 | fix | fantoma revine estompată la start (nu se „derulează”: se stinge și reapare în 12 cadre) | — | formula `a = V_a / t₀₋₁₀₀`, rândul `27,78 / 2,24 = 12,42 m/s²` (V_a din P02) | 4 | 1,5 s | `pilot.Va`, `aderenta.a_doc` |
| C4 | 14–24 | tăietură → mediu, fix pe mașina noastră (40 % W) | schimbarea scării: bara „1 kN” se scurtează și devine „10 kN”; jetoanele F_ra(v) și F_f se ridică din F01 și se desfac în săgețile AER (la 100 km/h) și RULARE: la noua scară sunt aproape puncte; jetoanele M și a_doc se unesc într-o săgeată mare `M·a` din pata de contact spre înainte; cele trei se pun cap la coadă: tracțiunea cerută | cota pe săgeata totală | formula `F_t = M·a + F_ra + F_f`, apoi `29 857,5 N` | 4 | 2 s | `aer.Fra_100`, `tractiune.Ff`, `vehicul.M`, `aderenta.a_doc`, `aderenta.Ft_doc` |
| C5 | 24–28 | fix | formula iese | o paranteză peste segmentul M·a | `inerție 98 %` | 3 | 1,5 s | `pilot.cota_inertie` |
| C6 | 28–40 | push-in 1,0 → 1,3× | din centrul de masă coboară greutatea (jetoanele M, g → `G`); sub mașină, **punctul rezultantei** (între pete, după împărțirea sarcinii); din el reacțiunea normală în sus, egală cu G; tracțiunea se mută în același punct; din el se trasează **conul de frecare** (deschidere atan µ_a, jetonul µ_a din P02 se așază pe muchia lui); rezultanta cerută (diagonala punctată a lui F_t și N) **iese din con** | eticheta pe greutate, apoi numărul limitei pe un tic vertical („peretele”) la F_a pe linia solului | `G = 23 110 N` (iese când intră formula), apoi formula `F_a = µ_a · M · g` și `18 488,3 N`; pe diagonală `µ necesar 1,292` | 4 | 2 s | `pilot.G`, `constante.mu_a`, `aderenta.Fa`, `aderenta.mu_necesar` |
| C7 | 40–44 | fix | jetonul `F_a = 18 488,3 N` se naște la perete cu colțul crestat și `NU` (F_t ≤ F_a? nu); coboară la F02 | — | jeton `F_a` | 2 | 1 s | — |
| C8 | 44–47 | mediu, fix | mașina încearcă a_doc: roțile se învârt vizibil mai repede decât drumul (spițe ascuțite la ω real), pata de contact lasă o urmă gri pe sol, mașina abia se urnește | — | — | 1 | 0,5 s | — |
| C9 | 47–56 | **tăietură pe negru** → larg, fix (ca în C1) | pornire curată, la limită: tracțiunea stă lipită de perete (F_t = F_a); mașina cu a constant, fantoma alături cu a_doc, amândouă din repaus, în timp real; fantoma își atinge stâlpul la 2,24 s, mașina pe al ei (50,8 m) la 3,66 s | stâlpul mașinii | formula `a = (F_a − F_ra − F_f) / M` + `7,59 m/s²`, apoi `3,66 s` pe stâlp | 4 | 2 s | `aderenta.a`, `pilot.d100`, `aderenta.ta` |
| C10 | 56–64 | **tăietură pe negru** → roata în prim-plan (0,45H), pe negru | jetonul r din P02 se desface în cota butuc → pată; jetonul F_a se ridică din F02 și se desface în săgeata la pată; un arc subțire în jurul butucului (cuplul) | — | formula `M_r = r · F_a`, rândul `0,35 · 18 488,3 = 6 470,9 N·m` | 4 | 1,5 s | `constante.r`, `aderenta.Fa`, `pilot.Mr` |
| C11 | 64–70 | fix | roata se rostogolește la 100 km/h (disc); triunghiul vitezelor: v butucului (V_a, din P02) și viteza petei față de butuc, cu raza între ele | — | formula `Ω_r = V_a / r`, rândul `27,78 / 0,35 = 79,37 rad/s` (formula cuplului iese) | 4 | 1,5 s | `pilot.Va`, `pilot.Omega_r_Va` |
| C12 | 70–76 | retragere: roata + transmisia + arborele (banda de putere din II) | `P_r = M_r · Ω_r = 513,6 kW` intră la roată; banda urcă spre motor; jetonul η_tr se ridică **din F05** (folosit în Actul II, aceeași trecere, 1 s) | — | formula `P_max = P_r / η_tr`, rândul `513,6 / 0,99 = 518,8 kW` | 4 | 2 s | `pilot.Pr`, `pilot.eta_tr`, `aderenta.P_max` |
| C13 | 76–78 | fix | jetonul `P_max = 518,8 kW` se naște la arbore, coboară la F03 | — | jeton `P_max` | 2 | 1 s | — |
| C14 | 78–84 | **tăietură pe negru** → planul F · x din Actul II, lățimea = V_a (27,78 m în 1 s) | dreptunghiul plin F_a × V_a (puterea la limită); peste el, punctat, F_t(a_doc) × V_a; jetonul P_decl se ridică din P01 și se desface într-un contur întrerupt de aceeași lățime, cu înălțimea puterii declarate: cade la câțiva pixeli deasupra dreptunghiului punctat | paranteză între cele două contururi punctate | `837,8 kW`, apoi `870,9 kW`, apoi `−3,8 %` | 4 | 2 s | `aderenta.P_fara_aderenta`, `vehicul.P_doc`, `pilot.F_echiv_Pdoc`, `pilot.dif_P_doc` |
| C15 | 84–86 | fix | jetonul `P_ax(a_doc) = 837,8 kW` cu `DA` (formulele reproduc fișa tehnică) coboară la F04 | — | jeton | 2 | 1 s | — |
| C16 | 86–90 (+ ieșire) | tăietură → mediu pe mașină, sub pornire | punctul rezultantei se desface în cele două pete: două conuri, de mărimi după sarcina pe punte (`pilot.f_fata`, fără număr), două săgeți de tracțiune lipite de pereții lor; și roata din față trage | — | eticheta `AMBELE PUNȚI TRAG` | 1 | 1 s | `pilot.f_fata` (proporții) |
| — | ieșire | — | din F_a și P_max pornesc linii punctate spre ticul „→” (M01, B02, K01, M04, fără nume); ticurile F01–F04 se aprind | — | (pe fir) | 0 | 1 s, negru | — |

**Ce rămâne în minte:** forța pentru pornirea documentată e aproape toată inerție; asfaltul nu poate da mai
mult de µ_a·M·g; de aceea proiectăm pentru 0–100 în 3,66 s, nu 2,24 s, iar puterea maximă a sistemului este
519 kW. Formulele nu greșesc: cu accelerația documentată dau 838 kW, la 3,8 % de fișa tehnică — diferența
871 → 519 kW vine din aderență. **De ce urmează Actul VII:** fiecare punte își are propriul con, deci
fiecare punte trebuie să tragă.

#### Web — „Cât de tare accelerezi”

- **Parametru:** accelerația cerută a, de la 0 la a_doc. **Mânerul este vârful săgeții de tracțiune** din
  punctul rezultantei: se trage înainte. Pe tastatură, săgețile.
- **Ce răspunde:** săgeata `F_t = M·a + F_ra(100) + F_f` crește liniar; conul de frecare și peretele F_a stau
  fixe; rezultanta punctată (F_t, N) se rotește spre muchia conului. Când o atinge (`a = aderenta.a`):
  săgeata se oprește la perete, excesul trage după ea o prelungire punctată `linie-3`, roțile încep să se
  învârtă mai repede decât drumul, iar urma gri se lungește cu cât tragi mai mult. Un număr: `t₀₋₁₀₀ = … s`,
  care scade până la 3,66 s și **rămâne acolo**; stâlpul-fantomă 2,24 s stă punctat, inaccesibil. Formula pe
  două rânduri: `F_t = M·a + F_ra + F_f` și, de la perete încolo, `≤ µ_a·M·g`.
- **Puncte de fixare:** `aderenta.a` (versalete `LIMITA`; jetonul F_a se naște și coboară pe fir) și
  `aderenta.a_doc` (`µ necesar 1,292`).
- **Al doilea strat:** butonul-text „și puterea?” derulează C10–C12 (roata, cuplul, Ω_r, banda de putere) cu
  F_t fixat la F_a și apoi C14 (cele trei dreptunghiuri); nu există un al doilea parametru trăgibil.
- **Variantă ulterioară (nu în pilot):** suprafața drumului (gheață, ud, uscat) mută deschiderea conului.

---

## PARTEA 3 — Ce se construiește pentru revizia 3 (pași tehnici)

1. `scripts/extrage_date.mjs`: cheile noi din blocul `pilot` (tabelul de mai sus), cu paritate
   `d100 = V_a·ta/2`, `F_echiv_Pdoc·V_a/η_tr = P_doc`.
2. `src/lant/kit/`: scoaterea `rig/` din scene (directorul rămâne în repo, nefolosit); componente noi
   `Cinematica.ts` (v(t), x(t), unghiul roților, tangaj), `Rigla.tsx` (drum, viteză), `Stalp.tsx`,
   `ScaraForte.tsx`, `ConFrecare.tsx`, `DiagramaFx.tsx`, `BandaPutere.tsx`, `TriunghiViteze.tsx`; în `Jeton.tsx`
   și `Fir.tsx`: teancuri, naștere, coborâre, ridicare-copie cu fir de legătură, desfacere în săgeată;
   în `Masina.tsx`: pragul de aliasing al spițelor, pata de contact după sarcină, fantoma.
3. `scripts/verifica_miscare.mjs`: verificările din STIL §7.6 în locul celor pentru articulații.
4. Scenele `ActAer.tsx`, `ActPn.tsx`, `ActAderenta.tsx` rescrise după tabelele de mai sus; `cadre_lant.mjs`
   pentru cadrele de control; randare `--concurrency=2`, CRF 20–24, < 8 MB pe act.
5. Pagina web: aceleași componente în SVG; firul ca navigație fixă; `scripts/test_aderenta_web.mjs` pe tot
   domeniul lui a; build cu `scripts/construieste_web_lant.mjs`.
