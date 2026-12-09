[← Pas anterior](../docs/VERIFICARE_COMPLETA.md) · [Acasă](../README.md) · [Pas următor →](../raport/README.md)

# Figurile interactive ale componentelor (Pas 8)

Cinci desene izometrice ale componentelor reale ale proiectului. Fiecare este o pagină HTML de sine stătătoare: se
deschide direct în browser, fără server și fără internet. La trecerea cu mouse-ul (sau la atingere) figura se
desface pe subansambluri; un text sub figură spune ce este fiecare piesă.

Fiecare figură are două variante: tema întunecată (`<nume>.html`) și tema luminoasă (`<nume>-light.html`).
Imaginile din `shots/` sunt capturi ale acelorași pagini.

## Ce arată fiecare figură

| Figura | Ce arată | Numerele proiectului folosite | Fișierul cu numerele |
|---|---|---|---|
| [`motor-ym720`](motor-ym720/motor-ym720.html) | motorul YASA YM720 pe un banc de montaj, desfăcut: capacele, cei doi rotori, statorul cu 18 segmente, carcasa, arborele, cutia de borne U/V/W, răcirea cu ulei. Un cititor arată turația, cuplul și puterea din anvelopa T = min(T_max, P_max/ω), plus o animație a fazelor. | catalogul YM720 (350/180 kW, 700/350 N·m, 10 000 rot/min, 33 kg); modelul PMSM al etapei 3: p = 10, R_s = 22,5 mΩ, L_d = L_q = 65 µH, ψ = 0,070 Wb, K_t = 1,05 N·m/A | [`motor-ym720/model.mjs`](motor-ym720/model.mjs) |
| [`modul-baterie`](modul-baterie/modul-baterie.html) | un modul de baterie 10s31p pe un dispozitiv de test: blocul de 310 celule, barele colectoare, foaia de măsură cu termistoare, BMS-ul slave BQ79616-Q1, bornele, carcasa, răcirea cu ulei | celula Molicel P50B (5,0 Ah, 3,6 V, 12,8 mΩ); 10s31p = 36 V, 155 Ah, 5,58 kWh | [`modul-baterie/model.mjs`](modul-baterie/model.mjs) |
| [`pachet-baterie`](pachet-baterie/pachet-baterie.html) | pachetul de tracțiune: 19 module 10s31p, unitatea de deconectare (contactoare, siguranță, deconectare pirotehnică, senzor de curent), BMS-ul master, barele HV, răcirea, cuva | 190s31p = 5 890 celule, 684 V (475–798 V), 155 Ah, 106,0 kWh (etapa 2) | [`pachet-baterie/model.mjs`](pachet-baterie/model.mjs) |
| [`unitate-propulsie-spate`](unitate-propulsie-spate/unitate-propulsie-spate.html) | una din cele două unități spate: YM720 + reductor planetar 1:4 (soare 24, sateliți 24, coroană 72) + invertor SiC cu 3 module CAB760M12HM3, 13 piese | 350 kW, 700 N·m × 4 × 0,99 = 2 772 N·m la roată; I_max = 667 A vârf | [`unitate-propulsie-spate/model.mjs`](unitate-propulsie-spate/model.mjs) |
| [`grup-propulsie`](grup-propulsie/grup-propulsie.html) | grupul de propulsie complet pe un șasiu simplificat: roțile, unitatea față, unitatea spate, DC-DC-ul cu 4 faze, unitatea de deconectare, pachetul, încărcătorul de 22 kW, DC-DC-ul de 12 V, cablurile HV. Trei moduri animă fluxul de putere: tracțiune 0–100, frânare recuperativă, încărcare | vehiculul mediu (2 355,8 kg, r = 0,35 m), 106,0 kWh, 684 → 800 V, 3 × 172,9 kW, 518,8 kW la axe | [`grup-propulsie/model.mjs`](grup-propulsie/model.mjs) |

Numerele sunt scrise în `model.mjs` al fiecărei figuri, cu sursa lângă fiecare valoare. Pagina citește aceleași
numere pentru desen, animație și text. Cotele pe care producătorii nu le publică (de exemplu dimensiunile modulului)
sunt marcate „ales” în `model.mjs`.

### Valori care nu mai corespund calculelor actuale

Figurile au fost desenate înainte ca etapa 4 să fie refăcută cu modelul PMSM. Următoarele valori din `model.mjs`
trebuie actualizate la o reconstruire a figurilor:

| Figura | Valoarea din figură | Valoarea actuală | Sursa actuală |
|---|---|---|---|
| `grup-propulsie` | DC-DC: L = 107,1 µH, P = 559 kW, I_bat,max = 1 202 A | L = 106,8 µH, P_dc = 560,6 kW, I_bat,max = 1 204 A | `etapa4-convertoare/rezultate/rezultate_python.json` → `dcdc` |
| `unitate-propulsie-spate` | PWM 10 kHz la invertor | 20 kHz | `etapa4-convertoare/rezultate/rezultate_python.json` → `invertor.f_pwm` |
| `modul-baterie` | vârful pachetului `packPeakA` = 1 202 A și comentariul „DC-DC-ul de 559 kW” | 1 204 A; P_dc = 560,6 kW | `etapa4-convertoare/rezultate/rezultate_python.json` → `dcdc.I_bat_max`, `dcdc.P_dc_max` |

Comentariul de la începutul `grup-propulsie/model.mjs` (și al paginii HTML generate) citează ca sursă
`PREZENTARE_PROIECT.md`. Fișierul a fost șters; sursele actuale sunt rezultatele etapelor 2–4 de mai sus.

## Cum se deschid și cum se reconstruiesc

Deschidere: dublu clic pe fișierul `.html` (orice browser modern). Figurile se pot folosi și din tastatură
(săgețile trec prin piese sau schimbă regimul, după figură).

Reconstruire (Node.js 18+, fără pachete npm), din folderul figurii:

| Figura | Comandă | Ce scrie |
|---|---|---|
| `motor-ym720`, `modul-baterie` | `node build.mjs` | ambele teme |
| `pachet-baterie`, `unitate-propulsie-spate`, `grup-propulsie` | `node build.mjs` și `node build.mjs --light` | tema întunecată, apoi cea luminoasă |

Opțiuni: `--audit` verifică geometria (suprapuneri, ordinea de adâncime) cu `kit/audit.mjs`; `--quick` / `--fast`
calculează ordinea de adâncime pe mai puține stări, pentru iterații rapide.

## Structura folderului

```
<figura>/model.mjs    numerele și textele figurii (modul pur, fără DOM)
<figura>/build.mjs    desenul: geometria, ordinea de desenare, pagina HTML
<figura>/live.js      interacțiunea din pagină (inclus în HTML la construire)
<figura>/*.css        stilul paginii
<figura>/shots/       capturi ale paginii
kit/                  biblioteca de desen izometric comună (iso-kit, lathe, tube, audit; restul nu este folosit de build-uri)
scripts/inline-kit.mjs   include biblioteca în pagină
LICENSE-anatomy-kit   licența MIT a bibliotecii de desen
```

Fișierele `.html` sunt generate. O modificare se face în `model.mjs` sau `build.mjs`, apoi se reconstruiește figura.
