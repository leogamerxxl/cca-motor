[← Pas anterior](../simulink/README.md) · [Acasă](../README.md) · [Pas următor →](../design/README.md)

# Verificarea completă a proiectului: ce este modelat, cât de exact, ce s-a corectat

Documentul explică **ce se întâmplă în fiecare model**, **de unde vine fiecare număr**, **cât de mult se poate avea
încredere în rezultate** și **ce greșeli sau premise greșite au fost găsite și corectate** la verificarea din
decembrie 2026. Valorile simulate sunt cele măsurate de GitHub Actions pe MATLAB R2023b
(`simulink/rezultate/*.json`). Cele calculate vin din etapele 2–4 (MATLAB/Octave, verificate independent în Python).
Tabelele din § 1, § 4 și § 5 și lista din § 7 sunt scrise de `python3 tools/rezumat_rezultate.py` din aceste fișiere.

Surse folosite la verificare: cerințele profesorului (cursul C4, proiectul P10–P11 = structura raportului, P12 =
structura prezentării), notele de cercetare cu fișele tehnice din
[`research_notes/Componente reale și fișe tehnice`](../research_notes/README.md) și rezultatele CI.

Mașina electrică este modelată numai ca PMSM. Varianta veche, cu echivalentul de mașină de curent continuu (MCC) din
cursul C3 și exemplele de curs Simulink cu MCC, este în [`arhiva/`](../arhiva/README.md) și nu dă niciun rezultat.

---

## 1. Verdictul pe scurt

<!-- AUTO:verdict -->
| Întrebare | Răspuns |
|---|---|
| Calculele P2–P6 sunt corecte? | **Da**, cu ipotezele cursului (ρ = 1,293 kg/m³, µ_f = 0,013, µ_a = 0,8, r = 0,35 m). MATLAB/Octave și Python dau aceleași valori: etapa 2: 254 mărimi comparate, 0 diferențe; etapa 3: 433 mărimi comparate, 0 diferențe; etapa 4: 401 mărimi comparate, 0 diferențe. |
| Modelul mașinii | Numai PMSM d-q (etapa 3) și blocul `PMSM` din Simscape, cu aceiași p, L_d, L_q, ψ, R_s. |
| Slăbirea câmpului funcționează? | Testul Simscape: **PASS** la `e273b4b`, în verificare la commitul curent. Rampa până la 220,8 km/h, i_d până la −192 A, \|i\| ≤ 401 A din 667 A. Testul acoperă numai începutul zonei de slăbire; slăbirea adâncă până la v_max (i_d = −417 A) și n_max (i_d = −540 A) este verificată numai cu modelul d-q cvasistatic al etapei 3 și prin harta folosită de modelul de vehicul (§ 4). |
| Ce rezultat de proiectare **nu** este îndeplinit | Rezerva de 30 % a energiei bateriei pe ciclul P3 complet. Modelul de vehicul lasă **13,9 %** cu 3 motoare cuplate și **28,5 %** cu un singur motor activ la viteză constantă (SOC rămas 17,1 % / 32,8 %; cerința P3 este o rezervă de energie). |
| Ce trebuie verificat la o rulare CI nouă | fișierele citite de modele s-au schimbat după ultima rulare a fluxurilor `simscape`, `vehicul` (vezi `simulink/README.md` § 6.1); rezultatele lor sunt „în verificare” până la rularea următoare |
<!-- /AUTO:verdict -->

Componentele și datele lor: YASA YM720 (350/180 kW, 700/350 N·m, 10 000 rot/min, 33 kg), Molicel P50B și Wolfspeed
CAB760M12HM3 există și au valorile folosite. Câteva premise din text erau greșite; ele sunt în § 6.

---

## 2. Harta modelelor: cine face ce

| Nivel | Fișiere | Ce rezolvă | Pas / durată | Verificare automată |
|---|---|---|---|---|
| Calcule de dimensionare | `etapa2-calcule`, `etapa3-tema-motor`, `etapa4-convertoare` (`matlab/`, `python/`) | forțe, puteri, energie, baterie, tema, convertoare | — | MATLAB = Python (toleranță 10⁻⁶) |
| Modelul PMSM d-q (C3) | `etapa3-tema-motor/matlab/punct_pmsm.m`, `harta_randament_pmsm.m`, `caracteristici_pmsm.m`, `simulare_*.m` (+ Python) | pierderile, harta de randament, caracteristicile cuplu-turație, încălzirea, simulările A (bucla de curent), B (accelerare), C (ciclul P3 scurtat) | grilă 120 × 120; RK4 cu pas fix | MATLAB = Python |
| PMSM cu comutație | `simulink/model_tractiune.m` → `cca_tractiune_YM720.slx` | PWM real în 3 invertoare + 4 faze DC-DC, curenți de fază, ondulații, pornirea | 1 µs, 0,1 s | `verifica_tractiune('pornire')` |
| PMSM cu valori medii | același constructor → `cca_tractiune_YM720_mediu.slx` | ciclul P3 scurtat cu frânare recuperativă; rampa până la 220 km/h cu slăbire de câmp | 5 µs, 6,6 s / 16 s | `('ciclu')`, `('slabire')` |
| Încărcătorul | `cca_incarcator_P50B.slx` | CC 26,75 A → CV 798 V → oprire la 1,55 A | 1 µs | `('incarcator')` |
| Vehicul (rapid) | `simulink/model_vehicul.m` → `cca_vehicul_YM720.slx` | FTP75, accelerare și v_max pe pante 0–30 %, ciclul P3 complet (557 km) | 10 ms, până la 40 124 s | `verifica_vehicul(...)` |

De ce două niveluri în Simulink: modelul cu PMSM și comutație arată **cum** se obțin cuplul și curenții (fizica
convertorului și a mașinii), dar este lent (6,6 s de ciclu cer zeci de minute). Cerințele P10–P11 cer și viteza
maximă, accelerația maximă, consumul și variația cu panta. Pentru minute sau ore de rulare se folosește modelul la
nivel de vehicul. El păstrează **aceleași limite și pierderi** (cuplul la aderență, puterea sistemului, T_rec, n_max,
harta de pierderi a PMSM-ului, randamentele convertoarelor, bateria P50B), dar nu are comutație.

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
   Peste viteza de bază i_d* < 0 din limita de tensiune (0,95·U_dc/√3), iar |i| ≤ I_max = 667 A (cercul de curent):
   aceasta este protecția PMSM la supracurent.
6. **Invertorul** `Converter (Three-Phase)` (comutație, R_on SiC, 20 kHz) sau `Average-Value Voltage Source Converter`
   (valori medii) alimentează blocul **`PMSM`** (R_s, L_d, L_q, ψ, p, J).
7. **Arborele**: senzor de cuplu (`Ideal Torque Sensor`) → inerția vehiculului raportată la arbore
   (M·(r/i)² = 18,04 kg·m²) și cuplul rezistent: rulare + aerodinamic (din P2) + **panta** (`p.panta`).
8. **Circuitul de 800 V**: condensatorul de 1,78 mF este ținut la 800 V de **DC-DC-ul bidirecțional cu 4 faze**
   intercalate (bobina din etapa 4, 20 kHz, PI tensiune → PI curent pe fază, faze defazate cu T/4), care ia energia din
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
   ([§ 6](../etapa3-tema-motor/README.md#6-harta-de-randament-c3-exercițiul-1)) → puterea electrică.
   Harta este un model d-q cu slăbire de câmp: pierderi în cupru 1,5·R_s·(i_d² + i_q²), pierderi în fier scalate cu
   fluxul statoric, pierderi mecanice calibrate în punctul nominal. Puterea electrică se împarte (la tracțiune) sau
   se înmulțește (la recuperare) cu randamentul invertoare · DC-DC, iar la ea se adaugă 600 W auxiliare prin DC-DC
   12 V (95 %). Invertoarele au ipoteza de 98,5 % (`convertoare.json`). DC-DC-ul are randamentul calculat în etapa 4,
   care conține numai pierderile tranzistoarelor; el este optimist față de ipoteza etapelor 3 și 4 (valorile în § 4).
6. **Bateria**: blocul **`Datasheet Battery`** (Powertrain Blockset, ca în C4) cu tabelul OCV al celulei, R = 12,8 mΩ,
   Ns = 190, Np = 31. SOC-ul blocului este comparat cu o numărare independentă a sarcinii: diferență **10⁻¹⁴**.

---

## 4. Rezultatele măsurate (MATLAB R2023b, GitHub Actions)

Coloana „Stare” este starea pasului din CI, cu aceleași criterii ca tabelul din
[`simulink/README.md` § 6](../simulink/README.md#6-rezultate). „În verificare” înseamnă că fișierele citite de fluxul
respectiv s-au schimbat după ultima lui rulare (§ 6.1 acolo); valorile sunt ale rulării anterioare.

<!-- AUTO:rezultate -->
| Mărime | Simulare | Calcul / țintă | Modelul | Stare |
|---|---|---|---|---|
| 0–100 km/h (drum orizontal) | **3,74 s** | 3,66 s (P2); 3,74 s (etapa 3, simularea B) | vehicul | **PASS** la `e273b4b`, în verificare la commitul curent |
| 0–200 km/h | **9,81 s** | 9,80 s (etapa 3, simularea B) | vehicul | **PASS** la `e273b4b`, în verificare la commitul curent |
| Viteza maximă | **327,8 km/h** | ≥ 315,9 km/h; limitată de n_max = 10 000 rot/min la 1:4 | vehicul | **PASS** la `e273b4b`, în verificare la commitul curent |
| Accelerația maximă | **7,60 m/s²** | 7,59 m/s² (aderența, µ = 0,8) | vehicul | **PASS** la `e273b4b`, în verificare la commitul curent |
| Pante 5 / 10 / 15 / 20 % | 0–100 în 4,00 / 4,31 / 4,68 / 5,13 s; v_max 322,8 / 297,6 / 273,8 / 251,7 km/h | — | vehicul | **PASS** la `e273b4b`, în verificare la commitul curent |
| Panta maximă la pornire | **78,7 %** | limitată de aderență | vehicul | **PASS** la `e273b4b`, în verificare la commitul curent |
| FTP75 | **201,5 Wh/km** la baterie; 24,1 % recuperat; eroare de viteză ≤ 1,19 km/h | — | vehicul | **PASS** la `e273b4b`, în verificare la commitul curent |
| Ciclul P3 complet (557 km, 50 km/h) | 3 motoare: **163,3 Wh/km**, energie rămasă **13,9 %** (SOC 17,1 %); un motor activ: **135,6 Wh/km**, energie rămasă **28,5 %** (SOC 32,8 %) | energie rămasă ≥ 30 %; calcul static etapa 3 (fără auxiliare, η_DC-DC = 0,98): 19,6 / 34,3 % | vehicul | **PASS** la `e273b4b`, în verificare la commitul curent |
| Pornirea cu PWM | i_q 460,0 A (referință 459,7 A), i_d −1,5 A; cuplu măsurat 468,0 N·m | i_d* = 0 sub viteza de bază | Simscape, comutație | **PASS** la `e273b4b`, în verificare la commitul curent |
| Ciclul P3 scurtat | v_max 50,33 km/h; U_dc 799,5…803,7 V; celulă −8,3…13,7 A; 42,3 Wh recuperați la frânare | 50 km/h, 800 V, ≤ 60 A | Simscape, valori medii | **PASS** la `e273b4b`, în verificare la commitul curent |
| Încărcătorul | CC 26,77 A; CV 797,8 V; oprire sub 1,55 A | 26,75 A; 798 V | Simscape | **PASS** la `e273b4b`, în verificare la commitul curent |
| Slăbirea câmpului (rampă 0 → 220 km/h în 12 s) | v 220,8 km/h; i_d min −192 A; \|i\| max 401 A; U_dc 779…843 V | i_d < 0 peste viteza de bază; \|i\| ≤ 667 A | Simscape, valori medii | **PASS** la `e273b4b`, în verificare la commitul curent |

- Testul Simscape de slăbire a câmpului acoperă începutul zonei de slăbire: până la 220,8 km/h (≈ 6 695 rot/min din 10 000), cu i_d ≥ −192 A și |i| ≤ 401 A. Slăbirea adâncă, până la v_max (i_d = −417 A la 9 577 rot/min) și n_max (i_d = −540 A), este verificată numai cu modelul d-q cvasistatic al etapei 3 și prin harta de pierderi folosită de modelul de vehicul. În același test magistrala urcă până la 843 V, cu 5,3 % peste tensiunea maximă a motoarelor (800 V, `motor_ales.json`). Criteriul testului este banda de ±12 %, deci testul trece, dar vârful este în afara domeniului motorului. Modulul SiC rămâne sub 960 V (80 % din 1 200 V). Remedii: o buclă de tensiune DC-DC mai rapidă sau limitarea puterii recuperate.
- Rezerva pe ciclul P3 complet: cerința de 30 % din P3 este o rezervă de **energie** (W_bat = W_stocată/(1 − 0,3)). SOC-ul rămas (17,1 % cu 3 motoare, 32,8 % cu un motor activ) nu se compară direct cu ea: la SOC mic tensiunea celulei este mică. Energia rămasă (∫OCV dq, `rezerva_energie.m`) este 13,9 %, respectiv 28,5 %. Nici cu un singur motor activ cerința nu este îndeplinită. Calculul static al etapei 3 nu include consumul sistemelor auxiliare; modelul de vehicul îl include.
- Modelul de vehicul folosește pentru DC-DC randamentul calculat în etapa 4 (99,54 %, numai pierderile tranzistoarelor). Etapa 4 îl consideră optimist și păstrează în calcule ipoteza de 98 %, folosită și de etapa 3. Consumul și rezerva din modelul de vehicul sunt deci puțin optimiste față de această ipoteză.
<!-- /AUTO:rezultate -->

Testul de slăbire a câmpului folosește o rampă de referință (0 → 220 km/h în 12 s), mai rapidă decât poate vehiculul.
Timpii lui de accelerare nu sunt performanța vehiculului; aceea este în rândurile „0–100 km/h” și „0–200 km/h”.
Istoric: același test a eșuat la commitul `f493a11` și trece după corecturile `5f031c1` și `867c37e` (detalii în
[`simulink/README.md` § 6.2](../simulink/README.md#62-cum-se-citesc-rezultatele)).

---

## 5. Cât de exacte sunt rezultatele

<!-- AUTO:incredere -->
| Rezultat | Încredere | De ce |
|---|---|---|
| Accelerația, 0–100 km/h | **mare** în cadrul ipotezei µ = 0,8 | e limitată de aderență: calculul C1 cu µ = 1,20 (anvelope sport) dă 2,39 s pentru GT 63. Rezultatul depinde de µ, nu de motor. |
| Viteza maximă | **mare** | e limitată de turația maximă din catalog și de raportul 1:4; puterea are rezervă. |
| Cuplul, curenții, tensiunile din modelul PMSM | **medie** | forma și mărimea sunt corecte (același K_t, aceleași limite), dar p, L_d, L_q, ψ nu sunt publicate de YASA: sunt ipoteze, verificate să permită 700 N·m la viteza de colț cu 800 V și 350 kW la 10 000 rot/min (\|i\| = 628 A < 669 A în harta PMSM d-q). |
| Consumul (Wh/km) | **medie (±10–15 %)** | randamentul invertoarelor (98,5 %) și consumul auxiliar (600 W) sunt ipoteze; randamentul DC-DC din modelul de vehicul (99,54 %) conține numai tranzistoarele și este optimist față de ipoteza de 98 %; harta de pierderi a motorului are cote de pierderi presupuse (η_n = 96 %) și p, L_d, L_q, ψ presupuse; temperatura bateriei nu este modelată. |
| Autonomia pe P3 complet | **medie** | aceleași motive. Rezultatul calitativ, energia rămasă sub 30 % cu 3 motoare cuplate, este robust: și calculul static al etapei 3 dă 19,6 % (§ 4). Cu un motor activ rezultatul depinde de ipoteze: 34,3 % în calculul static, fără auxiliare, și 28,5 % în modelul de vehicul, cu ele. |
| Încărcătorul | **mare** pentru CC/CV; timpul total vine din modelul mediu | celula are o singură rezistență, fără dependență de temperatură. |
<!-- /AUTO:incredere -->

Ce **nu** este modelat (limitări declarate): temperatura componentelor (bateria are 25 °C constant, motorul nu se
încălzește în Simulink), pierderile de comutație și în fier în modelul Simscape cu PMSM (sunt în modelul de vehicul
prin harta PMSM și randamente), saturația magnetică a PMSM, dinamica anvelopelor (alunecare), transferul de sarcină
între punți în modelul de vehicul (forța de aderență este a vehiculului întreg).

---

## 6. Ce a fost corectat la această verificare

**În modele:**
1. **Comanda PMSM nu avea slăbire de câmp** (i_d = 0 permanent): modelul nu putea depăși viteza de bază, unde
   t.e.m. a magneților atinge tensiunea invertorului, deci nu putea arăta viteza maximă. → adăugată (`comanda_tractiune.m`, „foc”). Testul pe rampă până
   la 220 km/h a eșuat întâi (`f493a11`) și trece după corecturile `5f031c1` și `867c37e`; starea curentă este în § 4.
2. **Protecția PMSM** era doar limitarea cuplului; acum curentul de fază este limitat explicit la I_max = 667 A
   (cercul de curent), ca în cerința „protejarea PMSM” (C4: limitare la I_max).
3. **Panta drumului** lipsea → `p.panta` în modelul PMSM, `pv.panta` în modelul de vehicul.
4. **Lipseau din simulare**: viteza maximă, accelerația maximă, variația cu panta, consumul pe un ciclu standard,
   autonomia → modelul la nivel de vehicul cu `Drive Cycle Source` (FTP75) și `Datasheet Battery` (ca în C4).
5. **Sistemele auxiliare** (cerute în C4 și P10–P11) nu apăreau → 600 W la 12 V printr-un DC-DC 800 V → 12 V (95 %).
6. **Mașina electrică este modelată numai ca PMSM** în toate etapele: pierderile, harta, caracteristicile, simulările
   din etapa 3, invertorul trifazat și dimensionarea DC-DC-ului din etapa 4, modelele Simulink. Parametrii p, L_d,
   L_q, ψ sunt scriși o singură dată, în `etapa3-tema-motor/date/ipoteze_masina.json` (`pmsm`), și sunt citiți și de
   modelul Simscape.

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
| Pierderile DC-DC 2,6 kW la 561 kW (99,5 %) | plauzibile, dar optimiste; formularea sigură: „≥ 99 %”. |

Ipotezele cursului rămân cele din curs (cerute de suport), dar sunt comentate: ρ = 1,293 kg/m³ este densitatea la
0 °C (1,204 la 20 °C, −7 % rezistență aerodinamică); µ_f = 0,013 este conservator (anvelope moderne 0,008–0,011).

---

## 7. Constatări de proiectare (nu sunt erori de model)

<!-- AUTO:constatari -->
1. **Rezerva bateriei.** Cu toate cele 3 motoare cuplate la 50 km/h, pierderile de mers în gol ale fiecărui motor (fier + frecare, 0,69 kW) sunt comparabile cu puterea la roți (5,2 kW pentru tot vehiculul). Consumul real este deci mai mare decât cel calculat cu η = 0,8, iar energia rămasă este sub cei 30 % ceruți. Decuplarea motoarelor nefolosite (soluția AMG) ajută, dar nu ajunge: modelul de vehicul, cu un singur motor activ și consumul auxiliar, lasă 28,5 %; calculul static al etapei 3, fără auxiliare, 34,3 % (§ 4). Variante: o baterie mai mare, un consum auxiliar mai mic sau o rezervă cerută mai mică.
2. **Pierderile în baterie la putere maximă.** La P_bat,max = 572,1 kW la bornele bateriei (etapa 4), cu OCV = 684 V și R_bat = 78,5 mΩ, curentul este 937 A: I²R = 69 kW, căderea de tensiune 74 V. Simularea DC-DC cu comutație din etapa 4 dă același ordin: 915 A la U_bat = 612,2 V, pentru sarcina P_dc,max = 560,6 kW din magistrală. La U_bat = 475 V: 1 204 A, I²R = 114 kW și 38,8 A/celulă. Puterea maximă nu este disponibilă la SOC mic: o limită reală, comună tuturor bateriilor de mare putere.
3. **Curentul celulei.** 60 A continuu are o limită de temperatură de 80 °C în fișă; curbele de 50–60 A se opresc la ≈ 2,2–2,6 Ah (limita termică): fără răcire intensă, vârfurile se pot ține doar câteva secunde.
4. **Protecțiile bateriei trebuie dimensionate pentru curentul de vârf.** Comutatorul pirotehnic Autoliv PSS-5 și siguranța Mersen MEV100J500-4 propuse sunt de 500 A, dar bateria dă 937 A la puterea maximă cu OCV nominală și până la 1 204 A la U_bat = 475 V. Variante: siguranță de 1 000 V / ≥ 1 250 A (sau două ramuri în paralel), comutator pirotehnic pentru ≥ 1 200 A, sau limitarea puterii maxime la SOC mic (care oricum scade din cauza căderii de tensiune pe celule, punctul 2).
5. **Modulul SiC al invertorului la M_max.** Curentul de vârf al tranzistoarelor (717,9 A, cu ondulația) este sub I_D = 765 A, dar peste rezerva de 20 % folosită la DC-DC. Pentru rezervă: două module în paralel pe fază ([etapa 4, § 2](../etapa4-convertoare/README.md#2-invertorul-trifazat-pmsm)).
6. **Raportul 1:4** este corect pentru un motor de 10 000 rot/min; vehiculele de referință folosesc 7–9:1 cu motoare de 13 000–27 000 rot/min.
<!-- /AUTO:constatari -->

---

## 8. Cerințele profesorului și unde se găsesc

| Cerință (P10–P11 / P12 / C4) | Unde |
|---|---|
| Documentare ≥ 7 producători, cu unități SI | [`etapa1-documentare`](../etapa1-documentare/README.md), `etapa2-calcule/date/date_documentare.csv` |
| Forțe rezistente, aderență, putere la roată și la ax, P_n, P_max | [`etapa2-calcule`](../etapa2-calcule/README.md) (P2) |
| Ciclu, energie (exercițiu Matlab n = 100 / 1000), baterie, celule, limitări | [`etapa2-calcule`](../etapa2-calcule/README.md) (P3) |
| Tema: PMSM (P_n, U_n, I_n, n, M_n, P_max, I_max, M_max), reductor, baterie, cerințele vehiculului | [`etapa3-tema-motor`](../etapa3-tema-motor/README.md) § 1–2 |
| Schema bloc, componente, sisteme auxiliare, parametrii convertoarelor | `etapa3-tema-motor/figuri/p4_schema_bloc.png`, [`etapa4-convertoare`](../etapa4-convertoare/README.md) |
| Unde intervin pierderi și ce fel | [`etapa3-tema-motor`](../etapa3-tema-motor/README.md) § 5 (pierderile PMSM), raportul § 5.4 |
| Modele Simulink: forțe și cuplu, regulator de viteză, frânare recuperativă, protecția PMSM, stocare, DC-DC, PMSM | [`simulink/`](../simulink/README.md) (secțiunea 3 de mai sus) |
| Rezultate: viteza impusă, consum, semnale (tensiuni, curenți, SOC), v_max, accelerația maximă, pantă | `simulink/rezultate/` (secțiunea 4) |
| Optimizări și concluzii | secțiunea 7, raportul cap. 8 |
| Prezentare: 5 min/student, structura 1–8 | [`prezentare/`](../prezentare/README.md). Prezentarea de acolo este încă varianta veche, cu echivalentul MCC; generatorul ei nu rulează cu rezultatele actuale și se reface separat. |
| Desene / reprezentări grafice | figurile din fiecare etapă; desenele ansamblurilor în [`design/`](../design/README.md) |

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
depozit. După o rulare nouă: `python3 simulink/stare_ci.py readme` și `python3 tools/rezumat_rezultate.py` refac
tabelele.
