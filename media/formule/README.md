# Formule animate — „Volt” explică tracțiunea

Zece clipuri scurte (Remotion, 1920×1080, 30 fps, 12–16 s, H.264 CRF 20) în stilul „omuleți care se luptă
fizic cu matematica”: simbolurile sunt obiecte care cad, se împing, se rup și se asamblează, cu anticipare,
squash & stretch, fantome de mișcare, cadre de impact și tremur de cameră.

Personajul principal e **Volt**, un omuleț cyan cu o scânteie-fulger deasupra capului (curentul / motorul).
Figurile secundare poartă pe piept simbolul pe care îl reprezintă (`F_ra`, `M·a`, `V_m`, `i_d`, `P_Cu` …).
Culorile au sens fizic: **cyan** = electric, **chihlimbar** = mecanic / forță, **magenta** = pierderi / căldură,
**verde** = energie / recuperare, pe fundal închis `#0b0d12` cu grilă discretă.

Proiectul e doar PMSM (3 × YASA YM720, 1 față + 2 spate, reductor planetar 1:4, baterie 190s31p Molicel P50B,
convertor DC-DC SiC în 4 faze, invertoare SiC, FOC cu slăbire de câmp).

## Clipurile

| id / fișier | Ce se vede | Formula | Cifrele afișate | Consecința |
|---|---|---|---|---|
| `Aer` → `out/Aer.mp4` | Volt împinge mașina; vântul crește cu viteza, `v²` din formulă se umflă și se înroșește; la ~240 km/h vântul îl aruncă pe Volt, iar motoarele preiau. | F_ra = ½·ρ·S·C_x·v² | ρ = 1,293 kg/m³, S = 2,38 m², C_x = 0,26; 77 N (50 km/h), 308 N (×4), 1 233 N (×16), 3 076 N la 316 km/h (×40) | ~270 kW doar pentru aer la v_max ⇒ v_max dimensionează P_n = 299 kW |
| `Aderenta` → `out/Aderenta.mp4` | Volt sare pe pedală, roțile patinează; controlul tracțiunii taie forța la F_a; un „µ” aruncă anvelope lipicioase. | F_a = µ_a·M·g; a = (F_a − F_f − F_ra)/M; t = v/a | 0,8 · 2 356 kg · 9,81 = 18 488 N; a = 7,59 m/s²; 3,66 s (nu 2,2 s); 1 050 kW disponibili / 519 kW utilizabili la arbori; µ necesar ≈ 1,29 (GT 63: 1,20) | 0–100 în 3,7 s cu µ = 0,8; P_max = 519 kW, nu 838 kW |
| `Tractiune` → `out/Tractiune.mp4` | Tras de funie: Volt (F_t) contra M·a, F_f, F_ra și M·g·sin α (adormit, α = 0). La v_max, M·a cade, F_ra se umflă. Puterea e calculată live din cifrele de pe ecran. | F_t = F_ra + F_f + M·a + M·g·sin α; P = F_t·v/η_rd | 18 488 N · 27,8 m/s / 0,99 = 519 kW; 3 376 N · 87,8 m/s / 0,99 = 299 kW | P_max = 519 kW (accelerare), P_n = 299 kW (v_max); 3 × 350 / 180 kW le acoperă |
| `Baterie` → `out/Baterie.mp4` | Celulele se urcă una pe alta până la linia de 800 V (a 191-a e respinsă), apoi 31 de turnuri în paralel zboară în podeaua mașinii; mulțimea de „curenți” trece întâi prin ușa rezistenței interne (celulele), apoi prin cupru (cabluri, bare). Apoi aceleași celule legate pentru ~400 V: de două ori mai mulți „curenți”, ușa celulelor se scurtează, cuprul se înroșește. | N_s = ⌊U_max/U_cel,max⌋; N_p = ⌈N_min/N_s⌉; W = N_s·N_p·W_cel; R_pachet = N_s·R_cel/N_p; P_J = I²·R | ⌊800/4,2⌋ = 190 (191 × 4,2 = 802,2 V ✗); ⌈5 799/190⌉ = 31; 190·31·18 Wh = 106 kWh; R = 190·12,8 mΩ/31 = 78,5 mΩ; 648 kW la 684 V ⇒ 948 A ⇒ 70,5 kW în celule. Tabel 800 V ↔ ~400 V (95s62p, 342 V): 78,5 ↔ 19,6 mΩ, 948 ↔ 1 896 A, celule 70,5 ↔ 70,5 kW, cupru 1× ↔ 4× | pierderile în celule nu depind de tensiune; la 800 V cele din cabluri/bare/conectoare sunt de 4 ori mai mici (sau secțiunea de cupru de 4 ori mai mică) |
| `Reductor` → `out/Reductor.mp4` | Volt aleargă pe roata-soare (motorul); un omuleț chihlimbar ține port-satelitul (roata), care se rotește de 4 ori mai încet. | i = 1 + Z_inel/Z_soare; n_m = i·v_max/(2πr)·60; T_roată = i·T_m·η | 1 + 72/24 = 4; 9 577 rpm ≤ 10 000 rpm; roata 2 394 rpm; 4·700·0,99 = 2 772 N·m; 3 motoare: 8 316 ≥ 6 471 N·m | reductorul 1:4 ține motorul sub n_max la 316 km/h și dă cuplul necesar la roți |
| `Cuplu` → `out/Cuplu.mp4` | Rotor axial cu 20 de magneți. Figura `i_d` tropăie de-a lungul lui ψ și nimic nu se mișcă; Volt (`i_q`) împinge vârful lui ψ la 90°, ca o cheie pe un șurub, și rotorul pornește. | T_em = 1,5·p·ψ·i_q = K_t·i_q (L_d = L_q) | K_t = 1,5·10·0,070 = 1,05 N·m/A; 700 N·m ⇒ i_q = 667 A | fiecare invertor SiC trebuie să dea 667 A vârf |
| `Tensiune` → `out/Tensiune.mp4` | Invertorul (`V_m`) ridică un zid; tensiunea indusă ω_e·ψ urcă precum apa cu turația. Volt (`i_q`) aruncă „curent” peste zid; după turația de bază mingea ricoșează din apa de la buza zidului și îl lovește. | \|v_dq\| = √(v_d² + v_q²) ≤ V_m = k_V·U_dc/√3; v_q ≈ ω_e·ψ = p·Ω·ψ | V_m = 0,95·800/√3 = 438,8 V; turația de bază 5 011–5 985 rpm (165–197 km/h); la v_max ar trebui 702 V | fără slăbirea câmpului, 316 km/h sunt imposibile |
| `Slabire` → `out/Slabire.mp4` | Același bazin; figura `i_d` pompează apa (curent negativ pe axa d), nivelul rămâne sub zid până la 9 577 rpm. Cercul de curent: Volt ridică `i_q`, `i_d` trage spre stânga. Balanța cupru ↔ fier. | v_q ≈ ω_e·(ψ + L_d·i_d); \|v\| = √(v_d² + v_q²) ≤ V_m; \|i\| = √(i_d² + i_q²) ≤ I_max | 0,070 − 6,5·10⁻⁵·417 = 0,0429 Wb ⇒ v_q = 433 V, v_d = R_s·i_d − ω_e·L_q·i_q = −73 V ⇒ \|v\| = 438,8 V ≤ 438,8 V (la limită); i_q = 98 A, i_d = −417 A, \|i\| = 428 A ≤ 667 A; P_Cu 0,3 → 6,2 kW, P_Fe 6,7 → 2,6 kW | v_max e atinsă cu \|i\| = 428 A; prețul e în cupru, câștigul în fier |
| `Pierderi` → `out/Pierderi.mp4` | Volt sare din invertor și „surfează” pe banda de putere până la roată; din bandă se scurg trei pierderi, fiecare cu figura ei (cuprul prăjește un ou, fierul face hula-hoop cu bucla B-H, ventilatorul). Apoi „50 km/h”: oul se răcește, fierul și ventilația rămân. | η = P_2/(P_2 + P_Cu + P_Fe + P_fv) | nominal: 180,0/(180,0 + 3,8 + 2,6 + 1,1) = 96,0 %; η_max = 96,2 % (6 083 rpm, 371 N·m); 50 km/h: 1 765/(1 765 + 5 + 505 + 181) = 71,9 % | la sarcină mică randamentul scade din cauza fierului și ventilației |
| `Autonomie` → `out/Autonomie.mp4` | Barca cu trei vâslași (Volt în față) și lada-baterie; vâslașii „mănâncă” energie chiar și la 11 N·m. Rewind: cei doi din spate dorm (motoare decuplate). La frânare vâslele se inversează și energia verde intră înapoi în ladă, iar o figură strânge un disc de frână încins. | E = ∫P_bat dt (la borne); rezerva de ENERGIE f_E = ∫₀^SOC OCV dq / ∫₀¹ OCV dq ≥ 30 % | 3 motoare: E = 91,0 kWh; f_E = 14,65/105,76 kWh = 13,9 % (SOC 17,1 %) ✗; motoarele spate decuplate: E = 75,6 kWh; f_E = 30,12/105,76 kWh = 28,5 % (SOC 32,8 %) ✗ (aproape); frânare la 7,7 m/s²: 14 781 N din 17 733 N (83 %) prin motoare, 2 952 N frâne | decuplarea motoarelor nefolosite aproape dublează rezerva, dar nu ajunge la 30 % |
| `Toate` → `out/Toate.mp4` | toate cele 10 scene, cu tăieturi scurte (~136 s, CRF 24) | | | |

## De unde vin cifrele

Nicio cifră nu e scrisă de mână în scene: totul vine din `src/date.json`, generat de
`scripts/extrage_date.mjs` din fișierele de rezultate ale proiectului (cu formatare românească: virgulă
zecimală, spațiu îngust la mii, fără „−0”).

| Secțiune în `date.json` | Sursa | Chei principale |
|---|---|---|
| `constante`, `vehicul`, `aer`, `aderenta`, `tractiune` | `etapa2-calcule/rezultate/rezultate_python.json` | `constante.*`, `medie.date.*`, `medie.p2.*` (F_a, a, t_a, F_ra, P_max, P_nom), `medie.p3.*` (50 km/h) |
| `aderenta.t_100_motor`, `tractiune.vmax_sim_kmh`, `t_100_sim` | `etapa3-…/rezultate_python.json` (`sim.B.t_100`), `simulink/rezultate/vehicul_performanta.json` | |
| `baterie` | `etapa2-…` (`medie.baterie.*`, `celula.*`), `etapa4-…` (`dcdc.R_bat`) / `simulink/rezultate/parametri_tractiune.json` (`Rpack`) | N_s, N_p, N_min, U_max, W_real_kWh, Cap_Ah, I_bat_nom |
| `reductor`, `motor` | `etapa3-…` (`tema.*`, `calibrare.*`), `design/unitate-propulsie-spate/model.mjs` (`GEAR`: Z_soare, Z_inel) | i_rd, n_m_vmax, M_roti_disp |
| `pmsm`, `tensiune`, `slabire` | `etapa3-…` (`pmsm.*`, `harta.*`, `puncte[]` după nume: „v_max”) | ψ, L_d, L_q, R_s, K_t, V_m, n_baza_T0/Tmax, i_d, i_q, P_Cu, P_Fe |
| `pierderi` | `etapa3-…` (`calibrare.K_H/K_F/T_m0/F_m`, `puncte[]`: „nominal”, „50 km/h”, `harta.eta_max`) | |
| `autonomie` | `simulink/rezultate/vehicul_autonomie.json`, `etapa3-…` (`palier[]`, `tema.F_rec_max`, `tema.cota_rec`) | soc_final, energie_kWh, consum |
| `convertoare` | `etapa4-convertoare/rezultate/rezultate_python.json` | N_faze, f_s, f_pwm |

Câteva valori sunt calculate de script, cu formulele proiectului:
- pierderile în fier la v_max fără slăbire (6,7 kW) și tensiunile complete în punctul v_max
  (`v_d = R_s·i_d − ω_e·L_q·i_q` = −73 V, `v_q = R_s·i_q + ω_e·(ψ + L_d·i_d)` = 433 V, |v| = 438,8 V = V_m);
- rezistența pachetului din DCIR-ul celulei, `R = N_s·R_cel/N_p` (verificată față de `etapa4 dcdc.R_bat`), și
  varianta de comparație `baterie.v400` cu aceleași celule (N_s/2 serie, 2·N_p paralel): R/4, I·2, aceleași
  pierderi în celule, pierderi de 4 ori mai mari în conductoarele de secțiune dată;
- rezerva de ENERGIE din SOC-ul final, cu curba OCV a modelului (`parametri_tractiune.json`: `soc`, `ocv`):
  `f_E = ∫₀^SOC OCV dq / ∫₀¹ OCV dq`, plus energiile în kWh (`Q·∫ OCV dq`: 14,65 / 30,12 din 105,76 kWh).
  Scriptul avertizează dacă rezultatul diferă de `rezerva_energie_pct` din simulare sau dacă kWh afișați cu
  2 zecimale nu reproduc procentul afișat. (Nu `1 − ∫P_bat dt / W_bat`: energia la borne nu include
  pierderile interne, iar W_bat = N·U_nom·Q nu este ∫OCV dq.)

Clipurile nu poartă număr de ordine („Formula N”): colțul din stânga-sus arată doar eticheta subiectului
(`<Titlu tema="baterie" …>`), ca ordinea din prezentări să nu poată fi contrazisă de clip.
Scriptul tolerează schimbările de structură (alternative de chei, puncte de funcționare căutate după nume);
o valoare negăsită devine `null`, apare în `_info.avertismente`, iar animația afișează „—”.

## Cum se re-randează

```bash
cd media/formule
npm install                      # o singură dată
npm run date                     # regenerează src/date.json din rezultate
npx remotion studio              # previzualizare interactivă
npx remotion render Aer out/Aer.mp4          # un clip
npm run render:toate             # toate cele 10 clipuri + Toate.mp4
npx remotion still Cuplu stills/cuplu.png --frame=200   # un cadru de verificare
```

Fără GPU: `remotion.config.ts` folosește Chromium-ul Playwright din `/opt/pw-browsers` dacă există
(altfel Remotion își descarcă propriul Chrome Headless Shell). Ieșirea e H.264, CRF 20, cadre JPEG
(ffprobe raportează `yuvj420p`; clipurile se redau normal). `out/Toate.mp4` (~136 s) depășește 8 MB și nu
e urmărit în git (vezi `.gitignore`); se regenerează local.

## Structură

- `src/kit/` — rig-ul omulețului (`Omulet.tsx`: articulații posabile, IK pentru mâini/picioare, cicluri de
  mers și alergare), efecte (`Efecte.tsx`: linii de viteză, fantome/smear, cadre de impact, flash, fum,
  căldură), formula cinetică (`Formula.tsx`: fiecare simbol e un element animat separat), bazinul de
  tensiune (`Apa.tsx`), mașina (`Masina.tsx`), instrumente (`Instrumente.tsx`: cadran, cronometru, bară),
  scena (`Scena.tsx`: fundal, cameră, titlu, legendă, concluzie), curbe de timp și tremur (`anim.ts`),
  formatare românească (`fmt.ts`), paleta (`tema.ts`).
- `src/scene/` — câte o scenă pe fișier; `src/Toate.tsx` le înlănțuie; `src/Root.tsx` declară compozițiile.
- `scripts/extrage_date.mjs` — extragerea cifrelor; `src/date.json` — rezultatul.
- `out/` — clipurile finale.

Animația e strict pe cadre (`useCurrentFrame`, `interpolate`, `spring`): fără tranziții CSS sau temporizatoare,
deci orice cadru se randează identic. Cifrele animate (cadrane, contoare) folosesc curbe fără depășire, ca să nu
apară niciodată valori care nu există în calcule; doar obiectele fizice (zidul, simbolurile, figurile) „sar” elastic.
