# Verificarea completă a proiectului: ce este modelat, cât de exact, ce s-a corectat

Documentul explică, de la cap la coadă, **ce se întâmplă în fiecare model**, **de unde vine fiecare număr**, **cât de
mult se poate avea încredere în rezultate** și **ce greșeli sau premise greșite au fost găsite și corectate** la
verificarea din decembrie 2026. Valorile simulate sunt cele măsurate de GitHub Actions pe MATLAB R2023b
(`simulink/rezultate/*.json`); cele calculate vin din etapele 2–4 (MATLAB/Octave, verificate independent în Python).

Surse folosite la verificare: cerințele profesorului (cursul C4, proiectul P10–P11 = structura raportului, P12 =
structura prezentării), notele de cercetare cu fișele tehnice din
[`research_notes/Componente reale și fișe tehnice`](research_notes/Componente%20reale%20%C8%99i%20fi%C8%99e%20tehnice)
și rezultatele CI.

---

## 1. Verdictul pe scurt

| Întrebare | Răspuns |
|---|---|
| Calculele P2–P6 sunt corecte? | **Da**, cu ipotezele cursului (ρ = 1,293 kg/m³, µ_f = 0,013, µ_a = 0,8, r = 0,35 m). MATLAB și Python dau aceleași valori (diferențe < 10⁻⁶). |
| Componentele există și datele lor sunt corecte? | **Da** pentru YASA YM720 (350/180 kW, 700/350 N·m, 10 000 rot/min, 33 kg), Molicel P50B și Wolfspeed CAB760M12HM3. Câteva premise din text erau greșite (secțiunea 6). |
| Simularea folosește PMSM, comanda lui și blocuri Simulink/Simscape? | **Da**: bloc `PMSM`, invertor trifazat, comandă vectorială (Park, PI d/q, decuplare, SVM), baterie tabelară, DC-DC, `Drive Cycle Source`, `Datasheet Battery`. Fără funcții matematice care să înlocuiască componentele. |
| Ce lipsea față de cerințe și s-a adăugat acum | slăbirea câmpului, protecția explicită la supracurent, panta drumului, viteza maximă / accelerația maximă / performanța pe pante din simulare, un ciclu standard (FTP75), autonomia pe ciclul P3 complet, consumul sistemelor auxiliare de 12 V. |
| Ce rezultat de proiectare **nu** este îndeplinit | Rezerva de 30 % a bateriei pe ciclul P3 complet: cu toate cele 3 motoare cuplate rămân **17,1 %** (simulat). Cu motoarele nefolosite decuplate (un singur motor activ la viteză constantă) rămân **32,8 %**: cerința este îndeplinită numai cu decuplare. |

---

## 2. Harta modelelor: cine face ce

| Nivel | Fișiere | Ce rezolvă | Pas / durată | Verificare automată |
|---|---|---|---|---|
| Calcule de dimensionare | `etapa2-calcule`, `etapa3-tema-motor`, `etapa4-convertoare` (`matlab/`, `python/`) | forțe, puteri, energie, baterie, tema, pierderi, convertoare | — | MATLAB = Python (< 10⁻⁶) |
| Model MCC echivalent (C3) | `etapa3-tema-motor/matlab/*.m` | pierderi, hartă de randament, încălzire, accelerare cu slăbire ideală de câmp (RK4) | 10–100 µs | valori teoretice (pornire în gol) |
| Harta de randament PMSM | `etapa3-tema-motor/matlab/punct_pmsm.m`, `harta_randament_pmsm.m` (+ Python) | model d-q cu slăbire de câmp, aceiași p, L_d, L_q, ψ, R_s ca modelul Simscape; harta de pierderi a modelului de vehicul | grilă 120 × 120 | MATLAB = Python; η nominal = 95,98 % (calibrat 96 %) |
| PMSM cu comutație | `simulink/model_tractiune.m` → `cca_tractiune_YM720.slx` | PWM real în 3 invertoare + 4 faze DC-DC, curenți de fază, ondulații, pornirea | 1 µs, 0,1 s | `verifica_tractiune('pornire')` |
| PMSM cu valori medii | același constructor → `cca_tractiune_YM720_mediu.slx` | ciclul P3 scurtat cu frânare recuperativă; accelerare la maxim până la 220 km/h cu slăbire de câmp | 10 µs, 6,6 s / 16 s | `('ciclu')`, `('slabire')` |
| Încărcătorul | `cca_incarcator_P50B.slx` | CC 26,75 A → CV 798 V → oprire la 1,55 A | 1 µs | `('incarcator')` |
| Vehicul (rapid) | `simulink/model_vehicul.m` → `cca_vehicul_YM720.slx` | FTP75, accelerare și v_max pe pante 0–30 %, ciclul P3 complet (557 km) | 10 ms, până la 40 124 s | `verifica_vehicul(...)` |

De ce două niveluri în Simulink: modelul cu PMSM și comutație arată **cum** se obțin cuplul și curenții (fizica
convertorului și a mașinii), dar simulează aproximativ 460 de pași pe secundă (6,6 s de ciclu ≈ 24 min). Cerințele
P10–P11 cer și viteza maximă, accelerația maximă, consumul și variația cu panta: pentru minute sau ore de rulare se
folosește modelul la nivel de vehicul, care păstrează **aceleași limite și pierderi** (cuplul la aderență, puterea
sistemului, T_rec, n_max, harta de pierderi a PMSM-ului, randamentele convertoarelor, bateria P50B), dar nu comutația.

---

## 3. Ce se întâmplă, pas cu pas, în modelele Simulink

### 3.1 Modelul cu PMSM (cca_tractiune_YM720 / _mediu)

1. **Viteza impusă**: `Drive Cycle Source` (Powertrain Blockset) redă profilul `p.profil` (implicit ciclul P3 scurtat:
   0 → 50 km/h în 1,807 s, palier 2 s, frânare, oprire). Profilul este reglabil.
2. **Regulatorul de viteză** (PI discret, K_p = 2·ω_n·J, K_i = ω_n²·J, J = J_veh/3 + J_rotor = 6,21 kg·m², ω_n = 10 rad/s)
   cere un cuplu.
3. **Limitarea cuplului** = protecția mecanică și a bateriei: cuplul la aderență 544,7 N·m/motor (P2/P4), puterea
   sistemului 172,9 kW/motor (P = M·ω), la frânare T_rec = 426,8 N·m; reducere la U_bat min/max și SOC 0/1. Ce nu
   poate prelua motorul la frânare devine **frâna mecanică** (semnal separat, vizibil în scope-ul de cuplu).
4. **Cuplu → curent**: i_q* = T*/K_t, K_t = 1,5·p·ψ = 1,05 N·m/A.
5. **Comanda vectorială (FOC)**, câte una pe motor: unghiul electric p·θ, `Park Transform` pe curenții măsurați,
   PI pe d și q (K_p = L·ω_i, K_i = R_s·ω_i, ω_i = 2π·500 rad/s), decuplare (−ω_e·L_q·i_q pe d, ω_e·(L_d·i_d + ψ) pe q),
   `Inverse Park Transform`, `PWM Generator (Three-phase, Two-level)` cu SVM → 6 porți.
   **Nou:** peste viteza de bază, i_d* < 0 din limita de tensiune (0,95·U_dc/√3), iar |i| ≤ I_max = 667 A
   (cercul de curent) — protecția PMSM la supracurent.
6. **Invertorul** `Converter (Three-Phase)` (comutație, R_on SiC) sau `Average-Value Voltage Source Converter`
   (valori medii) alimentează blocul **`PMSM`** (R_s, L_d, L_q, ψ, p, J).
7. **Arborele**: senzor de cuplu (`Ideal Torque Sensor`) → inerția vehiculului raportată la arbore
   (M·(r/i)² = 18,04 kg·m²) și cuplul rezistent: rulare + aerodinamic (din P2) + **panta** (nou, `p.panta`).
8. **Circuitul de 800 V**: condensatorul de 1,78 mF este ținut la 800 V de **DC-DC-ul bidirecțional cu 4 faze**
   intercalate (L = 107 µH/fază, 20 kHz, PI tensiune → PI curent pe fază, faze defazate cu T/4), care ia energia din
   **bateria** `Battery (Table-Based)`: curba OCV(SOC) a celulei P50B × 190, R = 78,5 mΩ, 155 Ah.
9. **Ce se măsoară**: viteza, cuplurile (cerut / electric / măsurat / frâna), tensiunile, curentul bateriei, SOC,
   i_d / i_q, curenții de fază — fiecare într-un scope și salvat pentru verificare.

### 3.2 Modelul la nivel de vehicul (cca_vehicul_YM720)

1. `Drive Cycle Source` (FTP75) sau tabelul ciclului P3 complet, sau „accelerare la maxim”.
2. **Șoferul**: PI cu ieșirea între −1 (frânare / generator) și +1 (motor), **exact ca în C4**.
3. **Forța la roți** = comanda × min(cuplul la aderență, puterea sistemului / v, µ·M·g·cos α) × limita n_max.
   La frânare: comanda × aderența, din care motoarele preiau cât permit T_rec și puterea, restul frâna mecanică.
4. **Vehiculul**: M_ech·dv/dt = F_motoare + F_frână − F_rulare − F_aer − M·g·sin α, M_ech = 2 434 kg (cu inerția rotoarelor).
5. **Motoarele**: cuplul pe motor → pierderile din tabelul 2-D calculat cu harta PMSM a etapei 3
   ([§ 6.2](etapa3-tema-motor/README.md#62-harta-pmsm-cum-a-fost-construită-și-din-ce-parametri)) → puterea electrică.
   Harta este un model d-q cu slăbire de câmp: pierderi în cupru 1,5·R_s·(i_d² + i_q²), pierderi în fier scalate cu
   fluxul statoric, pierderi mecanice din C3. Puterea electrică se împarte (la tracțiune) sau se înmulțește (la
   recuperare) cu randamentul invertoare · DC-DC (0,985 · 0,995), iar la ea se adaugă 600 W auxiliare prin
   DC-DC 12 V (95 %).
6. **Bateria**: blocul **`Datasheet Battery`** (Powertrain Blockset, ca în C4) cu tabelul OCV al celulei, R = 12,8 mΩ,
   Ns = 190, Np = 31. SOC-ul blocului este comparat cu o numărare independentă a sarcinii: diferență **10⁻¹⁴**.

---

## 4. Rezultatele măsurate (MATLAB R2023b, GitHub Actions)

Consumul și autonomia de mai jos sunt calculate cu harta de pierderi PMSM (din `1ce45fd`). Cu harta MCC
folosită înainte erau 205,1 Wh/km pe FTP75 și o rezervă de 15,2 % / 32,2 % pe P3; concluzia de proiectare nu se schimbă.

| Mărime | Simulare | Calcul / țintă | Comentariu |
|---|---|---|---|
| 0–100 km/h (drum orizontal) | **3,74 s** | 3,66 s (P2) | diferența = inerția rotoarelor (neglijată în P2) |
| 0–200 km/h | **9,81 s** | 9,72 s (simularea B, etapa 3) | aceeași limită de putere |
| Viteza maximă | **327,8 km/h** | ≥ 315,9 km/h | limitată de n_max = 10 000 rot/min la 1:4 (329,9 km/h teoretic) |
| Accelerația maximă | **7,60 m/s²** | 7,59 m/s² (aderența, µ = 0,8) | limitată de aderență, nu de motor |
| Pante 5 / 10 / 20 / 30 % | 0–100 în 4,00 / 4,31 / 5,13 / 6,34 s; v_max 322,8 / 297,6 / 251,7 / 213,4 km/h | — | `vehicul_performanta.json` |
| Panta maximă la pornire | **78,7 %** | — | limitată de aderență (µ = 0,8) |
| FTP75 (17,8 km) | **201,5 Wh/km** la baterie; 24,1 % din energie recuperată; eroare viteză ≤ 1,19 km/h | GT 63 real: 179–210 Wh/km (WLTP) | plauzibil |
| Ciclul P3 complet (557 km, 50 km/h) | 3 motoare cuplate: **163,3 Wh/km**, SOC final **17,1 %**; un motor activ: **135,6 Wh/km**, SOC final **32,8 %** | rezerva cerută 30 % (P3 cu η = 0,8) | îndeplinit **numai cu decuplarea** motoarelor nefolosite |
| Pornirea cu PWM | i_q urmărește referința (< 10 %), i_d ≈ 0, Σi_abc ≈ 0, cuplul măsurat ≈ cel comandat | — | `pmsm_pornire.json` |
| Ciclul P3 scurtat (model PMSM) | v_max 50,33 km/h, v final 0,00, U_dc 796,8…830,2 V, celulă −8,3…13,7 A, 42,4 Wh recuperați net | 50 km/h, 800 V, ≤ 60 A | `pmsm_ciclu.json` |
| Încărcătorul | CC la 26,77 A (calcul 26,75 A), CV la 797,8 V (798 V), oprire sub 1,55 A | — | `incarcator.json` |
| Slăbirea câmpului (până la 220 km/h) | vezi `pmsm_slabire_camp.json` | i_d < 0 peste ≈ 190 km/h, |i| ≤ 667 A | test nou |

---

## 5. Cât de exacte sunt rezultatele

| Rezultat | Încredere | De ce |
|---|---|---|
| Accelerația, 0–100 km/h | **mare** în cadrul ipotezei µ = 0,8 | e limitată de aderență: un µ de 1,2 (anvelope sport) ar da ≈ 2,5 s. Rezultatul depinde de µ, nu de motor. |
| Viteza maximă | **mare** | e limitată de turația maximă din catalog și de raportul 1:4; puterea are rezervă (334 kW necesari la 330 km/h, 514 kW disponibili). |
| Cuplul, curenții, tensiunile din modelul PMSM | **medie** | forma și mărimea sunt corecte (același K_t, aceleași limite), dar p, L_d, L_q, ψ nu sunt publicate de YASA: sunt ipoteze, verificate să permită 700 N·m la 500 rad/s cu 800 V și 350 kW la 10 000 rot/min (|i| ≈ 628 A < 669 A, harta PMSM d-q). |
| Consumul (Wh/km) | **medie (±10–15 %)** | randamentul invertoarelor (98,5 %) și consumul auxiliar (600 W) sunt ipoteze; harta de pierderi a motorului este harta PMSM d-q (cote de pierderi presupuse, η_n = 96 %, p, L_d, L_q, ψ presupuse); temperatura bateriei nu este modelată. |
| Autonomia pe P3 complet | **medie** | aceleași motive; rezultatul calitativ (rezerva < 30 % cu 3 motoare) este robust: și modelul MATLAB din etapa 3 dă 17,9 %. |
| Încărcătorul | **mare** pentru CC/CV; timpul total vine din modelul mediu | celula are o singură rezistență (12,8 mΩ), fără dependență de temperatură. |

Ce **nu** este modelat (limitări declarate): temperatura componentelor (bateria are 25 °C constant, motorul nu se
încălzește în Simulink), pierderile de comutație și în fier în modelul Simscape cu PMSM (sunt în modelul de vehicul prin harta PMSM
și randamente), saturația magnetică a PMSM, dinamica anvelopelor (alunecare), transferul de sarcină între punți în
modelul de vehicul (forța de aderență este a vehiculului întreg).

---

## 6. Ce a fost corectat la această verificare

**În modele:**
1. **Comanda PMSM nu avea slăbire de câmp** (i_d = 0 permanent): modelul nu putea depăși ≈ 6 300 rot/min în gol
   (≈ 208 km/h), deci nu putea arăta viteza maximă. → adăugată (`comanda_tractiune.m`, „foc”), testată la 220 km/h.
2. **Protecția PMSM** era doar limitarea cuplului; acum curentul de fază este limitat explicit la I_max = 667 A
   (cercul de curent), ca în cerința „protejarea PMSM” (C4: limitare la I_max).
3. **Panta drumului** lipsea → `p.panta` în modelul PMSM, `pv.panta` în modelul de vehicul.
4. **Lipseau din simulare**: viteza maximă, accelerația maximă, variația cu panta, consumul pe un ciclu standard,
   autonomia → modelul la nivel de vehicul cu `Drive Cycle Source` (FTP75) și `Datasheet Battery` (ca în C4).
5. **Sistemele auxiliare** (cerute în C4 și P10–P11) nu apăreau → 600 W la 12 V printr-un DC-DC 800 V → 12 V (95 %).
6. Exemplele de curs cu mașina de curent continuu își scriau modelele peste cele ale proiectului → separate în
   `simulink/exemple_curs`.
7. **Harta de randament era a echivalentului MCC, nu a PMSM-ului.** Acel model nu are curent de axă d, deci slăbirea
   câmpului nu costă nimic, iar pierderile în fier rămân cele de la flux nominal. → adăugată harta PMSM d-q
   (`etapa3-tema-motor`, § 6.2), cu explicația construcției și proveniența fiecărui parametru; ea înlocuiește harta
   MCC în modelul de vehicul.
   - Cele două hărți coincid numai în punctul nominal, unde au fost calibrate (95,98 % față de 96,00 %).
   - Sub viteza de bază (5 011–5 985 rot/min) pierderile în fier ale PMSM urmează fluxul statoric. La sarcină mică el
     este cu ≈ 9 % mai mic decât la calibrare, deci PMSM-ul are cu 1,2–1,5 puncte mai mult la 50 și 100 km/h.
     **Acest efect, nu slăbirea de câmp, a scăzut consumul vehiculului cu ≈ 2 %.**
   - La 350 kW și 10 000 rot/min PMSM-ul are 94,7 % față de 92,8 %, pentru că fluxul și pierderile în fier scad.
   - La v_max curentul de slăbire i_d ≈ −417 A dă 6,2 kW pierderi în cupru, dar randamentul este același (89,0 %):
     modelul MCC avea în schimb 7,3 kW în fier. Pierderile se mută din tole în înfășurare. PMSM-ul este mai slab doar
     la cuplu mic lângă n_max (cel mult ≈ 2 puncte).
   - Parametrii p, L_d, L_q, ψ sunt acum scriși o singură dată, în `etapa3-tema-motor/date/ipoteze_masina.json`
     (`pmsm`), și sunt citiți și de modelul Simscape.

**În premise și texte** (din cercetarea fișelor tehnice):

| Afirmație | Corect |
|---|---|
| AMG GT 63 folosește 3 × YASA YM720 | AMG folosește un motor YASA **dezvoltat special** (Berlin-Marienfelde); YM720 este motorul de catalog folosit ca **înlocuitor public**. |
| 0–100 km/h al GT 63: 2,4 s | 2,1 s cu „1-foot rollout”; 2,4 s fără. Ambele trebuie menționate. |
| v_max GT 63 = 300 km/h | numai cu AMG Driver's Package. |
| 530 kW putere continuă, 2,44 m² arie frontală, încărcare AC 22 kW | nu au sursă oficială găsită → marcate „estimare”. |
| E_on = 23,7 mJ, E_off = 17,8 mJ (CAB760M12HM3) | sunt valorile la **175 °C** (600 V, 760 A). |
| Masa P50B 71 g, Ø 21,55 × 70,15 mm | sunt valori **maxime** din fișă; 12,8 mΩ = DC tipic la 50 % SOC. |
| Încărcătorul ca referința Wolfspeed CRD-22DD12N | referința dă 360–750 V, sub 798 V: proiectul folosește propriul coborâtor după PFC (880 V), ceea ce este corect; CRD-22AD12N (PFC) rămâne referința. |
| Contactoare TE EVC 500 | sunt pentru 450 V c.c.; pentru 800 V: clasă 1000–1500 V (de ex. Gigavac HX460). |
| Pierderile DC-DC 2,6 kW la 559 kW (99,5 %) | plauzibile, dar optimiste; formularea sigură: „≥ 99 %”. |

Ipotezele cursului rămân cele din curs (cerute de suport), dar sunt comentate: ρ = 1,293 kg/m³ este densitatea la
0 °C (1,204 la 20 °C, −7 % rezistență aerodinamică); µ_f = 0,013 este conservator (anvelope moderne 0,008–0,011).

---

## 7. Constatări de proiectare (nu sunt erori de model)

1. **Rezerva bateriei.** Cu toate cele 3 motoare cuplate la 50 km/h, pierderile de mers în gol ale motoarelor
   (fier + frecare, ≈ 0,7 kW fiecare) sunt comparabile cu puterea la roți (5,2 kW): consumul real este 163,3 Wh/km, nu
   cel cu η = 0,8. Rămân 17,1 %, sub cei 30 % ceruți. Soluția AMG — decuplarea motoarelor nefolosite — este simulată
   (un singur motor activ la viteză constantă): consumul scade la 135,6 Wh/km (−17 %) și rămân 32,8 %.
2. **Pierderile în baterie la putere maximă.** La 571 kW din baterie: 835 A la 684 V → I²R = 55 kW (≈ 10 %), cădere de
   65 V; la U_bat = 475 V: 1 202 A, 113 kW și 39 A/celulă, cu tensiunea pe celulă coborând spre 2,5 V. Puterea maximă
   nu este disponibilă la SOC mic — o limită reală, comună tuturor bateriilor de mare putere.
3. **Curentul celulei.** 60 A continuu are o limită de temperatură de 80 °C în fișă; curbele de 50–60 A se opresc
   la ≈ 2,2–2,6 Ah (limita termică): fără răcire intensă, vârfurile se pot ține doar câteva secunde.
4. **Protecțiile bateriei trebuie dimensionate pentru curentul de vârf.** Comutatorul pirotehnic Autoliv PSS-5 și
   siguranța Mersen MEV100J500-4 propuse sunt de 500 A, dar bateria dă 835 A la tensiunea nominală și până la 1 202 A
   la U_bat = 475 V (P_max din DC-DC). Variante: siguranță de 1 000 V / ≥ 1 250 A (sau două ramuri în paralel),
   comutator pirotehnic pentru ≥ 1 200 A, sau limitarea puterii maxime la SOC mic (care oricum scade din cauza
   căderii de tensiune pe celule, punctul 2).
5. **Raportul 1:4** este corect pentru un motor de 10 000 rot/min; vehiculele de referință folosesc 7–9:1 cu motoare
   de 13 000–27 000 rot/min.

---

## 8. Cerințele profesorului și unde se găsesc

| Cerință (P10–P11 / P12 / C4) | Unde |
|---|---|
| Documentare ≥ 7 producători, cu unități SI | `etapa1-documentare`, `etapa2-calcule/date/date_documentare.csv` |
| Forțe rezistente, aderență, putere la roată și la ax, P_n, P_max | `etapa2-calcule` (P2) |
| Ciclu, energie (exercițiu Matlab n = 100 / 1000), baterie, celule, limitări | `etapa2-calcule` (P3) |
| Tema: PMSM (P_n, U_n, I_n, n, M_n, P_max, I_max, M_max), reductor, baterie, cerințele vehiculului | `etapa3-tema-motor`, slide-ul „Tema de proiectare” |
| Schema bloc, componente, sisteme auxiliare, parametrii convertoarelor | `etapa3-tema-motor/figuri/p4_schema_bloc.png`, `etapa4-convertoare` |
| Unde intervin pierderi și ce fel | `etapa3-tema-motor` (diagrama de puteri), slide-ul de pierderi din prezentare |
| Modele Simulink: forțe și cuplu, regulator de viteză, frânare recuperativă, protecția PMSM, stocare, DC-DC, PMSM | `simulink/` (secțiunea 3 de mai sus) |
| Rezultate: viteza impusă, consum, semnale (tensiuni, curenți, SOC), v_max, accelerația maximă, pantă | `simulink/rezultate/` (secțiunea 4) |
| Optimizări și concluzii | secțiunea 7, ultimele slide-uri |
| Prezentare: 5 min/student, structura 1–8 | `prezentare/CCA_Prezentare_Proiect.pptx` |
| Desene / reprezentări grafice | figurile din fiecare etapă; desenele ansamblurilor în `design/` |

---

## 9. Cum se reproduce totul

```matlab
% MATLAB R2023b, din simulink/
verifica_tractiune('construire'); verifica_tractiune('incarcator');
verifica_tractiune('pornire');    verifica_tractiune('ciclu');    verifica_tractiune('slabire');
verifica_vehicul('construire');   verifica_vehicul('cicluri');
verifica_vehicul('performanta');  verifica_vehicul('autonomie');
```

GitHub Actions rulează aceleași comenzi la fiecare modificare (`.github/workflows/simscape.yml` pentru modelele cu
PMSM, `.github/workflows/vehicul.yml` pentru modelul la nivel de vehicul) și pune modelele și rezultatele înapoi în
depozit.
