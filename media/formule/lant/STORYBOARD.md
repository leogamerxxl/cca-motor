# STORYBOARD — „Lanțul calculelor”: un singur film, în acte

Filmul parcurge, în ordinea în care au fost făcute, cei 44 de pași din `lant/lant.json` (premise → forțe →
puteri → energie → baterie → motoare → reductor → modelul PMSM → convertoare → simulări → bilanț). Fiecare act
răspunde la **o întrebare**, se termină cu **un jeton-rezultat** pe care omulețul îl duce în actul următor și
arată **decizia** pe care rezultatul a impus-o. Regulile vizuale sunt în `lant/STIL.md`.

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
| I | F01 (aer, rulare) | DRUMUL ȘI AERUL | 74 s — **pilot** |
| II | F05 | VITEZA MAXIMĂ | 58 s — **pilot** |
| III | F01, F02, F03, F04 | ADERENȚA | 95 s — **pilot** |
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

**Firul de jos** are 44 de ticuri. Jetoanele active stau pe fir deasupra ticului lor; la începutul fiecărui act
omulețul ia de pe fir doar jetoanele de care are nevoie (sunt „intrările” din `lant.json`).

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

### Actul I — Drumul și aerul (F01, partea de rezistențe) · 74 s · PILOT A

Detaliat în Partea 2. Rezultat: `F_f = 300,4 N`, `F_ra(v) = k·v²` (jeton-funcție).

### Actul II — Viteza maximă: P_n (F05) · 58 s · PILOT B

Detaliat în Partea 2. Rezultat: `P_n = 299,2 kW` → M02 (puterea continuă a motoarelor).

### Actul III — Aderența și P_max (F01, F02, F03, F04) · 95 s · PILOT C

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

## PARTEA 2 — Pilotul: actele I, II, III (≈ 3 min 47 s)

Format: 1920 × 1080, 30 fps. Compozițiile Remotion: `PilotAer` (I), `PilotPn` (II), `PilotAderenta` (III) și
`Pilot` (cele trei legate, cu tranzițiile de act). Randare: `--concurrency 2`.

### Revizia 2 a pilotului (după cele două critici) — are prioritate față de tabelele de mai jos

- **Fără propoziții pe ecran**: întrebările actelor rămân doar subtitluri pe pagina web („Ce frânează mașina
  când merge?” la Actul I). În film apare doar titlul actului, pe negru.
- **Fără id-uri pe ecran** (F01, P01…): jetoanele arată simbol, valoare, unitate; firul are 8 ticuri
  (P01, P02, F01, F05, F02, F03, F04, →) și simbolul rezultatului sub ticul curent.
- **Rânduri de substituție** sub fiecare formulă, scrise din date: `F_f = 0,013 · 2 355,8 · 9,81 = 300,4 N`;
  `k = ½ · 1,293 · 2,38 · 0,2596 = 0,399 N·s²/m²` (jetonul `F_ra(v)` poartă nota „v în m/s”);
  `P_r = F_t·v = 3 376,1 · 87,75 = 296,3 kW`; `a = V_a/t₀₋₁₀₀ = 27,78/2,24 = 12,42 m/s²`;
  `F_a = 0,8 · 2 355,8 · 9,81 = 18 488,3 N`; `Ω_r = V_a/r = 27,78/0,35 = 79,37 rad/s` (cu eticheta `V_a = 100 km/h`).
- **Actul I** (2 575 de cadre): împinsul are anticipare (greutatea înapoi, 12 cadre), ciclu de efort și mâini
  puse exact pe spatele mașinii; pe acoperiș, aplecarea vine din forță (`atan(F_ra/700 N)`), deci crește
  vizibil de la 50 la 100 km/h și ajunge la „ține-te” la v_max. Jetoanele S și C_x vin cu valorile lor și
  devin compacte când intră în formulă; formula se strânge întâi, apoi apare jetonul `F_ra(v)`.
- **Actul II** (1 740 de cadre): jetoanele de intrare (`F_ra(v)`, `F_f`, `v_max`) sunt puse pe sol din mâini,
  fără suprapuneri; dreptunghiul de 87,75 m se arată într-un plan separat, după o **tăietură pe negru**, cu
  cota înălțimii (`3 376,1 N`), a lățimii (`87,75 m`) și rândul de substituție; jetonul `P_r` stă pe sol sub
  transmisie, nu peste omuleț. Final: `Σ P_cont ≥ P_n`, cu motoarele desenate punctat la locul lor
  (fără eticheta „putere continuă → M02”).
- **Actul III** (2 850 de cadre): intră cu `t₀₋₁₀₀ = 2,24 s` (pus la linia de start) și `P_decl` (pus cu fața în
  jos, întors abia la verificare). Greutatea `G = 23 110 N` pleacă din centrul de masă și se împarte pe
  **ambele punți** (36,85 % față); peretele aderenței e „ambele punți”. `F_a` devine jeton (F02), e pus pe
  o săgeată orizontală la pata de contact; raza se desenează din butuc spre pata de contact și se rotește
  cu roata. `P_max` (F03) e jetonul de ieșire; fantomele verificării sunt `P_decl` și `P_ax(a_doc)` cu
  paranteza „−3,8 %”.
- **Web**: relația din „Cât de tare apeși” e `≤` sau `>` + „patinează” după caz; „a cerută” (glisorul) și
  „a realizabil 7,59 m/s²”; t₀₋₁₀₀ se calculează mereu din a realizabil (test pe tot domeniul).
  Scenele A și B au omulețul pe acoperiș, cu aceeași poză de vânt ca filmul; v e substituit în m/s.

### Datele pilotului

Toate numerele vin din `src/date.json`. Unele chei există deja; cele marcate **nou** se adaugă în
`scripts/extrage_date.mjs` într-un bloc `pilot` (citite din aceleași fișiere, cu același `get`, deci cu
avertisment dacă lipsesc).

| Simbol pe ecran | Valoare curentă | Sursa | Cale în `date.json` |
|---|---|---|---|
| M | 2 355,8 kg | E2:medie.date.M | `vehicul.M` |
| C_x | 0,2596 | E2:medie.date.Cx | `vehicul.Cx` |
| S | 2,38 m² | E2:medie.date.S | `vehicul.S` |
| ρ | 1,293 kg/m³ | E2:constante.rho | `constante.rho` |
| µ_f | 0,013 | E2:constante.mu_f | `constante.mu_f` |
| µ_a | 0,8 | E2:constante.mu_a | `constante.mu_a` |
| g | 9,81 m/s² | E2:constante.g | `constante.g` |
| r | 0,35 m | E2:constante.r | `constante.r` |
| F_f | 300,4 N | E2:medie.p2.Ff | `tractiune.Ff` |
| k = ½ρSC_x | 0,3994 N·s²/m² | calculat din cele de mai sus | `aer.k_aer` |
| V1 / F_ra(50) | 50 km/h / 77,1 N | E2:constante.V1_kmh / E2:medie.p3.Fra_V1 | `aer.v50_kmh` / `aer.Fra_50` |
| V_a / F_ra(100) | 100 km/h / 308,2 N | E2:constante.Va_kmh / E2:medie.p2.Fra_Va | `aer.v100_kmh` / `aer.Fra_100` |
| F_ra(100)/F_ra(50) | 4 | calculat | `aer.raport_100_50` |
| v la care F_ra = F_f | 98,7 km/h | calculat: √(F_f/k)·3,6 | **nou** `pilot.v_egal_kmh` |
| v_max | 87,75 m/s = 315,9 km/h | E2:medie.date.vmax (E2:medie.p2.vmax) | `vehicul.vmax`, `vehicul.vmax_kmh` |
| F_ra(v_max) | 3 075,7 N | E2:medie.p2.Fra_vmax | `aer.Fra_vmax` |
| F_ra(v_max)/F_ra(100) | 9,98 (≈ 10) | calculat | **nou** `pilot.raport_vmax_100` |
| F_t(v_max) | 3 376,1 N | E2:medie.p2.Ft_vmax | `tractiune.Ft_vmax` |
| aerul din F_t(v_max) | 91,1 % | calculat: Fra_vmax/Ft_vmax | **nou** `pilot.cota_aer_vmax` |
| P_r(v_max) la roți | 296,3 kW | E2:medie.p2.Pr_vmax | **nou** `pilot.Pr_vmax` |
| pierderi transmisie | 1 % | E2:constante.pp | **nou** `pilot.pp` |
| η_tr = 1 − P_p/P_ax | 0,99 | calculat: 1 − pp | **nou** `pilot.eta_tr` (NU `tractiune.eta_rd`, care e η reductorului din etapa 3; are aceeași valoare, dar alt sens) |
| P_n | 299,2 kW | E2:medie.p2.P_nom | `tractiune.P_n` |
| t₀₋₁₀₀ documentat | 2,24 s | E2:medie.p2.ta_doc | `aderenta.ta_doc` |
| a_doc | 12,42 m/s² | E2:medie.p2.a_doc | `aderenta.a_doc` |
| F_t cu a_doc | 29 857,5 N | E2:medie.p2.Ft_doc | `aderenta.Ft_doc` |
| partea de inerție M·a din F_t | 98,0 % | calculat: (Ft_doc − Fra_Va − Ff)/Ft_doc | **nou** `pilot.cota_inertie` |
| G = M·g | 23 110,4 N | calculat | **nou** `pilot.G` |
| F_a = µ_a·M·g | 18 488,3 N | E2:medie.p2.Fa | `aderenta.Fa` |
| µ necesar | 1,292 | E2:medie.p2.mu_necesar | `aderenta.mu_necesar` |
| a realizabil | 7,59 m/s² | E2:medie.p2.a | `aderenta.a` |
| t₀₋₁₀₀ realizabil | 3,66 s | E2:medie.p2.ta | `aderenta.ta` |
| M_r = r·F_a | 6 470,9 N·m | E2:medie.p2.Mr | **nou** `pilot.Mr` |
| Ω_r la 100 km/h | 79,37 rad/s | E2:medie.p2.Omega_r_Va | **nou** `pilot.Omega_r_Va` |
| P_r = M_r·Ω_r | 513,6 kW | E2:medie.p2.Pr | **nou** `pilot.Pr` |
| P_max | 518,8 kW | E2:medie.p2.P_max | `aderenta.P_max` / `tractiune.P_max` |
| P_ax fără limita de aderență | 837,8 kW | E2:medie.p2.Pax_fara_aderenta | `aderenta.P_fara_aderenta` |
| P declarată | 870,9 kW | E2:medie.date.P_doc | `vehicul.P_doc` |
| diferența | −3,8 % | calculat: Pax_fara_aderenta/P_doc − 1 | **nou** `pilot.dif_P_doc` |
| f_față la accelerare | 0,368 | E3:tema.f_fata | **nou** `pilot.f_fata` (doar trimitere spre M01) |

Scale fixate (în componentă, nu în date): Actul I, 1 kN = 0,10H pentru rulare/aer la viteze mici, trecere
vizibilă la 1 kN = 0,035H înainte de v_max; Actul III, 10 kN = 0,12H.

---

### PILOT A — Actul I · „Drumul și aerul” (F01, rezistențele) · 74 s

**Întrebarea actului (doar pe web):** „Ce frânează mașina când merge?”
**Intră:** jetoanele `M`, `S`, `C_x` (din prolog). **Ies:** `F_f = 300,4 N`, `F_ra(v) = 0,399·v²`.

| # | t (s) | Cameră | Omulețul (principii) | Desen | Text nou (unul) | Pauză | Chei |
|---|---|---|---|---|---|---|---|
| A1 | 0–5 | larg, fix; sol în treimea de jos | intră din stânga, mers (`mers`), mic (0,10H), cu trei jetoane la piept (`cara-jeton`) | sol gri, stele rare | titlul actului 1,5 s, apoi întrebarea 3 s | 1 s | — |
| A2 | 5–10 | fix | se oprește: capul se întoarce primul spre dreapta, corpul după 4 cadre (acțiune suprapusă); `priveste` | mașina se trasează (20 cadre), parcată, roți nemișcate | — | 1,5 s | — |
| A3 | 10–16 | push-in lent 1,0 → 1,15× spre mașină | se apropie, pune jetonul `M` pe acoperiș (`pune-jeton`: se apleacă, pune, se ridică încet); jetonul se lipește ca o etichetă | umbra de contact a jetonului | jeton `M = 2 355,8 kg` | 1 s | `vehicul.M` |
| A4 | 16–24 | fix | merge în spatele mașinii; **anticipare** 8 cadre (`impinge-anticipare`), apoi `impinge`; mașina rezistă 10 cadre, apoi se urnește lent; picioarele lucrează, greutatea trece de pe un picior pe altul | o săgeată albă scurtă din pata de contact a roții din spate, spre înapoi | eticheta `RULARE` | 1,5 s | — |
| A5 | 24–32 | fix | continuă să împingă în ritm constant | o cotă sub săgeată | formula se scrie lângă săgeată, termen cu termen: `F_f =` … `µ_f ·` … `M ·` … `g`. La „M”, jetonul de pe acoperiș alunecă în formulă și devine simbolul | 1 s după fiecare termen | `constante.mu_f`, `vehicul.M`, `constante.g` |
| A6 | 32–37 | fix | rămâne în `impinge` | — | numărul `300,4 N` sub cotă (formula se estompează la 40 %) | 1,5 s | `tractiune.Ff` |
| A7 | 37–43 | panoramare lentă spre dreapta, care urmărește mașina | mașina prinde viteză; omulețul aleargă (`alearga`), sare pe acoperiș (anticipare, arc, aterizare cu genunchii îndoiți), rămâne `ghemuit-pe-acoperis` | săgeata RULARE rămâne **identică** la orice viteză; formula se condensează (18 cadre) în jetonul `F_f = 300,4 N`, pe care omulețul îl ține | jeton `F_f` | 1,5 s | `tractiune.Ff` |
| A8 | 43–50 | camera urmărește mașina (decorul trece: stâlpi rari pe marginea drumului) | se înclină în vânt (`sta-in-vant`); antebrațul în fața capului | linii de curgere a aerului peste caroserie, tot mai dese; din botul mașinii crește o săgeată spre înapoi | eticheta `AER` | 1 s | — |
| A9 | 50–55 | mașina se „fixează” la 50 km/h (decorul încetinește și stă) | stă nemișcat, privește săgeata | un tic pe drum; săgeata AER are lungimea lui F_ra(50) | `50 km/h · 77,1 N` | 1,5 s | `aer.v50_kmh`, `aer.Fra_50` |
| A10 | 55–61 | decorul accelerează și se fixează la 100 km/h | aceeași poză, mai înclinat | săgeata AER crește de 4 ori; o fantomă (`linie-3`) a săgeții de la 50 rămâne lângă ea; apoi fantoma se înmulțește: patru fantome puse cap la cap = noua săgeată | `× 4` (numărul precedent dispare) | 1,5 s | `aer.raport_100_50` |
| A11 | 61–64 | fix | coboară privirea spre roată, apoi spre bot (capul conduce) | săgeata AER (308,2 N) și săgeata RULARE (300,4 N) apar una sub alta: aproape egale | `100 km/h · 308,2 N` | 2 s (bătaia „egale!”) | `aer.v100_kmh`, `aer.Fra_100` |
| A12 | 64–69 | retragere de cameră 1,15 → 0,85×; în colțul stânga-jos apar axe mici (v orizontal, F vertical) | se ține de acoperiș cu o mână (`tine-te`) pe măsură ce mașina accelerează spre v_max; picioarele sunt duse de vânt (urmare, fără exagerare) | scala săgeților se schimbă vizibil (1 s, cu cotă de referință); punctul curent (v, F_ra) desenează parabola pe grafic; dreapta orizontală a rulării, în `linie-2`; cele două se intersectează la 98,7 km/h (un tic mic, fără text) | `315,9 km/h · 3 075,7 N` | 2 s | `vehicul.vmax_kmh`, `aer.Fra_vmax`, `pilot.v_egal_kmh` (doar poziția ticului) |
| A13 | 69–72 | fix pe grafic | se uită la parabolă; `gandeste` | lângă curbă, formula se construiește începând cu ce s-a văzut: întâi `v²`, apoi `½ · ρ`, apoi `S · C_x` (jetoanele S și C_x zboară din buzunar și intră în formulă) | formula `F_ra = ½·ρ·S·C_x·v²` | 1 s după fiecare grup | `constante.rho`, `vehicul.S`, `vehicul.Cx` |
| A14 | 72–74 (+ ieșire) | fix | ia cele două jetoane, le pune la piept, coboară de pe mașină și iese din cadru spre dreapta | formula se condensează în jetonul-funcție `F_ra(v) = 0,399·v²` (cu mica parabolă); pe fir, ticul F01 devine `linie-2`, jumătate (F01 continuă în Actul III) | jeton `F_ra(v)` | 1 s, apoi negru 12 cadre | `aer.k_aer` |

Ce trebuie să rămână în minte: **rularea e constantă, aerul crește cu pătratul vitezei; la ~100 km/h sunt
egale, la v_max aerul e de ~10 ori mai mare.**

#### Interactiv (web) — „Trage mașina pe drum”

- **Parametru:** viteza v, 0 → v_max (`vehicul.vmax_kmh`). Mânerul este **mașina însăși**: se trage pe drum
  spre dreapta (sau un mic triunghi sub roata din spate); poziția pe drum = viteza (scară logaritmică vizual
  nu: liniară, ca parabola să se vadă).
- **Ce răspunde:**
  - săgeata AER își schimbă lungimea (`k·v²`, cu `k = aer.k_aer`); săgeata RULARE rămâne fixă (`tractiune.Ff`);
  - liniile de curgere se îndesesc (densitatea ∝ v, plafonată);
  - omulețul pe acoperiș trece din `sta` în `sta-in-vant`, apoi `tine-te` (pragurile: 100 km/h și 220 km/h);
  - pe graficul mic, punctul curent alunecă pe parabolă, iar parabola deja parcursă rămâne desenată;
  - un singur număr: `F_ra = … N` (cifre tabelare, fără animație de numărare);
  - formula pe două rânduri: `F_ra = ½·ρ·S·C_x·v²` și dedesubt `= 0,3994 · (v)²`, cu `v` subliniat.
- **Puncte de fixare:** 50 km/h (`aer.Fra_50`), 98,7 km/h (`pilot.v_egal_kmh`, aici săgețile se aliniază și
  apare cuvântul `EGALE` în versalete), 100 km/h (`aer.Fra_100`, id `F01`), 315,9 km/h (`aer.Fra_vmax`, id `F05`).
- **Reținere:** niciun alt control (nu se pot schimba C_x sau ρ pe această scenă). Cel mult 4 texte:
  etichetele AER și RULARE, numărul, formula.

---

### PILOT B — Actul II · „Viteza maximă: P_n” (F05) · 58 s

**Întrebarea actului:** „Câtă putere ca să mergi la nesfârșit cu v_max?”
**Intră:** `F_f = 300,4 N` (F01), `F_ra(v)` (F01), `v_max` (P01). **Iese:** `P_n = 299,2 kW` → M02.

| # | t (s) | Cameră | Omulețul (principii) | Desen | Text nou (unul) | Pauză | Chei |
|---|---|---|---|---|---|---|---|
| B1 | 0–5 | larg; drum lung, drept | intră cu jetoanele, le așază pe sol la stânga, unul lângă altul (`pune-jeton`, de două ori, cu ritm diferit) | sol, mașina departe în dreapta | titlu, apoi întrebarea | 1 s | — |
| B2 | 5–13 | panoramare spre mașină, apoi camera „merge” cu ea | se urcă pe acoperiș; mașina e deja la v_max și **nu mai accelerează**: omulețul stă drept, fără înclinare spre înainte (a = 0 se citește din postură) | linii de curgere dese; în spate două săgeți: AER lungă, RULARE scurtă (scala de la A12) | — | 1,5 s | `aer.Fra_vmax`, `tractiune.Ff` (lungimi) |
| B3 | 13–20 | fix pe mașină | coboară lângă săgeți; ridică săgeata RULARE ca pe o bară (anticipare, greutate mică), o pune în prelungirea săgeții AER; apoi le întoarce pe amândouă împreună spre înainte și le „înfige” la roțile din spate | săgeata TRACȚIUNE spre înainte = suma celor două (aceeași lungime totală) | formula `F_t = F_ra + F_f` | 1,5 s | — |
| B4 | 20–25 | fix | `arata` spre săgeata nouă | cota pe toată lungimea săgeții TRACȚIUNE | `3 376,1 N` | 1,5 s | `tractiune.Ft_vmax` |
| B5 | 25–29 | push-in ușor pe săgeată | `priveste` | pe săgeată, o cotă scurtă deasupra părții de aer | `aer 91,1 %` (formula se estompează) | 1,5 s | `pilot.cota_aer_vmax` |
| B6 | 29–37 | retragere; vedere laterală, drumul se derulează sub mașină | merge pe drum lângă săgeata TRACȚIUNE și „o duce” înainte o secundă (o numără: „unu”, fără text) | săgeata mătură un dreptunghi (înălțimea = forța, lungimea = distanța parcursă într-o secundă); dreptunghiul se umple cu `arie`; cota orizontală a dreptunghiului: `87,75 m în 1 s` | `87,75 m/s` | 1,5 s | `vehicul.vmax` |
| B7 | 37–42 | fix | `arata` spre aria plină | — | formula `P_r = F_t · v` și sub ea `296,3 kW` (înlocuiește `87,75 m/s`) | 1,5 s | `pilot.Pr_vmax` |
| B8 | 42–50 | fără tăietură: panoramare lentă și push-in 1,6× pe roata din spate | ia aria condensată în jetonul `P_r = 296,3 kW`, merge cu el de la roată spre motor de-a lungul unui ax subțire; trece printr-o cutie (transmisia); la ieșire jetonul e puțin mai mare | ax, cutia transmisiei (line art), în cutie o mică pată `caldura` (pierderea de 1 %) | eticheta `PIERDERI 1 %` | 1 s | `pilot.pp` |
| B9 | 50–54 | fix | ține jetonul crescut | — | formula `P_n = P_r / 0,99` (0,99 se scrie ca η_tr = 1 − 0,01), apoi jetonul devine `P_n = 299,2 kW` | 1,5 s | `pilot.eta_tr`, `tractiune.P_n` |
| B10 | 54–58 (+ ieșire) | retragere lentă; în fundal, foarte palid (`linie-3`, întrerupt), trei siluete de motor | sub jeton apare, în versalete, `CONTINUĂ`; omulețul se uită o clipă spre siluetele-fantomă (trimiterea spre M02), apoi iese | pe fir, ticul F05 se aprinde | eticheta `PUTERE CONTINUĂ → M02` | 1 s, negru | — |

Ce trebuie să rămână în minte: **la viteză constantă nu există inerție; aerul ia 91 % din forță; puterea =
forța × distanța pe secundă; P_n e puterea pe care motoarele trebuie s-o țină continuu.**

Notă de proiect: η_tr = 0,99 vine din `constante.pp` (pierderile în transmisie, 1 % din puterea la ax), nu din
η = 0,8 al ciclului P3 (Actul V) și nici din η_rd al reductorului din etapa 3. Pe ecran se scrie doar „0,99”;
în pagina web, la hover pe 0,99 apare sursa `E2:constante.pp`.

#### Interactiv (web) — „Cât costă viteza”

- **Parametru:** aceeași viteză v, tot cu mașina ca mâner (pagina păstrează valoarea din scena I, ca să se vadă
  că e același drum).
- **Ce răspunde:**
  - săgeata TRACȚIUNE = AER + RULARE (două segmente, `linie` și `linie-2`, puse cap la cap);
  - dreptunghiul „forță × distanța pe o secundă” își schimbă înălțimea și lățimea în același timp (ambele cresc
    cu v), deci aria crește mult mai repede decât oricare latură;
  - graficul mic: P(v) = (F_f + k·v²)·v / η_tr, o curbă cubică; punctul curent alunecă pe ea; o orizontală
    subțire marchează P_n;
  - un singur număr: `P = … kW`; sub el, mic, partea de aer în procente.
- **Puncte de fixare:** 100 km/h, 200 km/h (din `aer.v200_kmh`, `aer.Fra_200`) și v_max: aici P = `tractiune.P_n`,
  apare id-ul `F05`, iar jetonul `P_n` se poate trage în secțiunea următoare.
- **Reținere:** fără slider de η. Fără comparații cu alte mașini.

---

### PILOT C — Actul III · „Aderența și P_max” (F01, F02, F03, F04) · 95 s

**Întrebarea actului:** „Cât de tare poate accelera mașina?”
**Intră:** `M`, `a_doc`, `t₀₋₁₀₀ = 2,24 s`, `P declarată` (P01); `µ_a`, `r`, `g` (P02); `F_f`, `F_ra(v)` (Actul I).
**Ies:** `F_a = 18 488,3 N` → M01; `P_max = 518,8 kW` → B02, K01, M04.

| # | t (s) | Cameră | Omulețul (principii) | Desen | Text nou (unul) | Pauză | Chei |
|---|---|---|---|---|---|---|---|
| C1 | 0–6 | larg; o linie de start pe drum | intră, pune jetonul `t₀₋₁₀₀ = 2,24 s` pe linia de start (ce fac mașinile documentate) | mașina la start; o a doua linie, la distanța de 100 km/h, discretă | titlu, întrebarea, apoi jetonul | 1 s | `aderenta.ta_doc` |
| C2 | 6–15 | fix, ușor de jos | în spatele mașinii: **anticipare lungă** (12 cadre, ghemuire adâncă), apoi `impinge` cu tot corpul | din pata de contact crește spre înainte o săgeată **uriașă** (scala 10 kN = 0,12H) | eticheta `M · a` și numărul `12,42 m/s²` | 1,5 s | `aderenta.a_doc` |
| C3 | 15–21 | fix | rămâne în efort; apoi întoarce capul spre spate | lângă săgeata uriașă apar, la aceeași scală, săgețile AER (la 100 km/h) și RULARE: două linii scurte, aproape puncte | formula `F_t = M·a + F_ra + F_f` | 1,5 s | `aer.Fra_100`, `tractiune.Ff` (lungimi) |
| C4 | 21–26 | fix | `ridica-din-umeri` scurt (singurul gest de „comentariu” din pilot) | cota pe săgeata totală | `29 857,5 N` (formula estompată); dedesubt mic `inerție 98 %` | 2 s | `aderenta.Ft_doc`, `pilot.cota_inertie` |
| C5 | 26–34 | push-in 1,6× pe roata din spate; sol în prim-plan | se lasă pe vine lângă roată (`masoara`) | o săgeată verticală în jos pe roată (greutatea) | eticheta `GREUTATE` și `23 110 N` | 1 s | `pilot.G` |
| C6 | 34–42 | fix | întinde o cotă orizontală la pata de contact: capătul cotei este **limita** (un tic vertical înalt, ca un perete mic) | pata de contact, cota, peretele | formula `F_a = µ_a · M · g`, termen cu termen (µ_a ultimul, cu 0,8) și apoi `18 488,3 N` | 1,5 s | `constante.mu_a`, `aderenta.Fa` |
| C7 | 42–50 | retragere 1,6 → 1,2×: roata și săgeata în același cadru | se ridică și împinge din nou, mai tare; săgeata de tracțiune trece de perete; **anvelopa alunecă**: roata se învârte în gol, o urmă gri pe sol, iar tălpile omulețului alunecă înapoi (`impinge-aluneca`, singura alunecare de tălpi din film) | urma de patinare; săgeata trece de peretele F_a | `µ necesar 1,292` lângă `µ_a 0,8` | 2 s | `aderenta.mu_necesar`, `constante.mu_a` |
| C8 | 50–56 | fix | slăbește apăsarea (ease-out lung), se reechilibrează pe picioare (transfer de greutate vizibil) | săgeata se retrage exact la perete și se „blochează” (un tic mic) | eticheta `F_t = F_a` | 1,5 s | — |
| C9 | 56–63 | retragere largă; drumul de start | mașina pornește la limita de aderență; omulețul aleargă lângă ea până la linia de 100 km/h | fantoma (întreruptă) a cursei documentate ajunge la 2,24 s; cursa reală ajunge la 3,66 s: două semne pe o linie de timp subțire deasupra drumului | `a = 7,59 m/s² · 3,66 s` | 2 s | `aderenta.a`, `aderenta.ta` |
| C10 | 63–70 | push-in pe roată, de lângă | fixează o cheie pe butucul roții (lungimea cheii = r) și trage de capătul ei cu forța F_a (`cheie`): pârghia | cota cheii `0,35 m`; săgeata F_a la capătul cheii | formula `M_r = r · F_a` și `6 470,9 N·m` | 1,5 s | `constante.r`, `pilot.Mr` |
| C11 | 70–76 | fix | roata se învârte (la 100 km/h); omulețul lasă cheia, care descrie un arc | arcul mătură un unghi pe secundă | `Ω_r = 79,37 rad/s` | 1,5 s | `pilot.Omega_r_Va` |
| C12 | 76–82 | fix | `arata` | — | formula `P_r = M_r · Ω_r` → `513,6 kW`, apoi `/ 0,99` → jetonul **`P_max = 518,8 kW`** (aceeași trecere prin transmisie ca în Actul II, scurtată la 1 s, fără repetarea explicației) | 2 s | `pilot.Pr`, `pilot.eta_tr`, `aderenta.P_max` |
| C13 | 82–88 | fix; jetonul P_max la stânga | ține în cealaltă mână un jeton-fantomă întrerupt `837,8 kW` („fără limita de aderență”); de pe sol ridică jetonul `P declarată = 870,9 kW` din prolog: cele două fantome sunt aproape de aceeași mărime | — | eticheta `FĂRĂ ADERENȚĂ` și `−3,8 %` | 1,5 s | `aderenta.P_fara_aderenta`, `vehicul.P_doc`, `pilot.dif_P_doc` |
| C14 | 88–91 | fix | lasă cele două fantome să cadă (cad cu greutate, se estompează); păstrează P_max | — | — | 1 s | — |
| C15 | 91–95 (+ ieșire) | retragere: mașina întreagă; sub ambele punți câte o pată de contact cu peretele ei | mașina se „lasă pe spate” 1°; pata din spate e mai mare, cea din față mai mică, **dar există**; omulețul `arata` spre roata din față: și ea trebuie să tragă | două pereți de aderență, unul pe punte | eticheta `AMBELE PUNȚI TRAG → M01` | 1 s | (proporția pereților din `pilot.f_fata`, fără număr pe ecran) |
| — | ieșire | — | strânge `F_a` și `P_max`; din P_max pornesc trei fire subțiri spre ticurile B02, K01, M04 de pe firul de jos; ticurile F01–F04 se aprind | — | (pe fir) | 1 s, negru | — |

Ce trebuie să rămână în minte: **forța pentru accelerare e aproape toată inerție; asfaltul nu poate da mai mult
de µ_a·M·g; de aceea proiectăm pentru 0–100 în 3,66 s, nu 2,24 s, și puterea maximă a sistemului este
519 kW, nu 838 sau 871 kW. Aderența fiecărei punți va cere un motor pe fiecare punte.**

#### Interactiv (web) — „Cât de tare apeși”

- **Parametru:** cât de tare împinge omulețul = accelerația cerută a, de la 0 la a_doc (`aderenta.a_doc`).
  Mânerul este **omulețul**: se trage în spate (ghemuire, mai mult efort) sau se folosește roata mouse-ului
  peste el. Pe tastatură, săgețile.
- **Ce răspunde:**
  - săgeata de tracțiune `F_t = M·a + F_ra(100) + F_f` crește liniar;
  - peretele F_a stă fix (`aderenta.Fa`); când săgeata îl atinge (`a = aderenta.a`), săgeata se oprește din
    crescut, roata începe să patineze (urma gri se lungește cu cât tragi mai mult), iar omulețul trece în
    `impinge-aluneca`;
  - un singur număr: `t₀₋₁₀₀ = … s`, care scade cu a până la `aderenta.ta` (3,66 s) și **rămâne acolo**,
    oricât ai trage mai departe; fantoma 2,24 s (`aderenta.ta_doc`) stă întreruptă deasupra, inaccesibilă;
  - formula pe două rânduri: `F_t = M·a + F_ra + F_f` și `≤ µ_a·M·g` (al doilea rând apare abia când a atins
    peretele).
- **Puncte de fixare:** `aderenta.a` (aici apare id-ul `F02` și cuvântul `LIMITA`) și `aderenta.a_doc`
  (id `P01`, `µ necesar 1,292`).
- **Al doilea strat (după ce cititorul a atins peretele):** un buton-text discret „și puterea?” derulează
  scena cheii (C10–C12) cu F_t fixat la F_a; nu există al doilea parametru trăgibil.
- **Variantă ulterioară (nu în pilot):** suprafața drumului ca trei mostre fizice (gheață, ud, uscat) care
  mută peretele µ_a. Se adaugă doar dacă scena de bază e clară fără ea.

---

## PARTEA 3 — Ce se construiește pentru pilot (pași tehnici)

1. `scripts/extrage_date.mjs`: blocul `pilot` cu cheile **nou** din tabelul de mai sus; verificări de
   paritate: `k·vmax² ≈ Fra_vmax`, `k·Va² ≈ Fra_Va`, `Fa ≈ µ_a·M·g`, `Mr·Omega_r_Va ≈ Pr`,
   `Pr/(1 − pp) ≈ P_max`, `Ft_vmax·vmax/(1 − pp) ≈ P_nom` (abatere < 0,1 %, altfel avertisment).
2. `src/kit/tema.ts`: paleta și fonturile din STIL (EB Garamond vendorizat); clipurile vechi rămân neatinse
   până la aprobarea pilotului.
3. `src/kit/rig/`: omulețul (segmente, IK pentru picioare, poze din STIL §7, interpolare între poze cu
   easing și urmare pe membre).
4. `src/kit/jeton.tsx`, `src/kit/fir.tsx` (firul de jos, citește lista de pași din `lant/lant.json`),
   `src/kit/sageata.tsx`, `src/kit/cota.tsx`, `src/kit/formulaTermeni.tsx` (KaTeX, termen cu termen).
5. Compozițiile `PilotAer`, `PilotPn`, `PilotAderenta`, `Pilot`; randare `--concurrency 2`.
6. Pagina web (mai târziu): aceleași componente de desen în SVG, cu `date.json` și `lant.json` importate.
