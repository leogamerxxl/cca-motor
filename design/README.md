[← Pas anterior](../docs/VERIFICARE_COMPLETA.md) · [Acasă](../README.md) · [Pas următor →](../raport/README.md)

# Figurile interactive ale componentelor (Pas 8)

Cinci desene izometrice ale componentelor reale ale proiectului. Fiecare este o pagină HTML de sine stătătoare: se
deschide direct în browser, fără server și fără internet. La trecerea cu mouse-ul (sau la atingere) figura se
desface pe subansambluri; un text sub figură spune ce este fiecare piesă.

Fiecare figură are două variante: tema întunecată (`<nume>.html`) și tema luminoasă (`<nume>-light.html`).
Imaginile din `shots/` sunt capturi ale acelorași pagini.

## Ce arată fiecare figură

| Figura | Ce arată | Numerele proiectului folosite | De unde vin |
|---|---|---|---|
| [`motor-ym720`](motor-ym720/motor-ym720.html) | motorul YASA YM720 pe un banc de montaj, desfăcut: capacele, cei doi rotori, statorul cu 18 segmente, carcasa, arborele, cutia de borne U/V/W, răcirea cu ulei. Un cititor arată turația, cuplul și puterea din anvelopa T = min(T_max, P_max/ω), plus o animație a fazelor. | catalogul YM720 (puterea și cuplul de vârf și continue, turația maximă, masa); modelul PMSM al etapei 3: p, R_s, L_d = L_q, ψ, K_t, I_max | `etapa3-tema-motor/date/motor_ales.json`; `etapa3-tema-motor/rezultate/rezultate_python.json` → `pmsm` |
| [`modul-baterie`](modul-baterie/modul-baterie.html) | un modul de baterie 10s31p pe un dispozitiv de test: blocul de celule, barele colectoare, foaia de măsură cu termistoare, BMS-ul slave BQ79616-Q1, bornele, carcasa, răcirea cu ulei | celula Molicel P50B; N_p și N_s (numărul de module); vârful de curent al bateriei (pe celulă) | `etapa2-calcule/date/celula_aleasa.json`; `etapa2-calcule/rezultate/rezultate_python.json` → `medie.baterie`; `etapa4-convertoare/rezultate/rezultate_python.json` → `dcdc.I_bat_max` |
| [`pachet-baterie`](pachet-baterie/pachet-baterie.html) | pachetul de tracțiune: modulele 10s31p, unitatea de deconectare (contactoare, siguranță, deconectare pirotehnică, senzor de curent), BMS-ul master, barele HV, răcirea, cuva | celula; N_s, N_p, tensiunile, Ah, kWh, masa celulelor și a pachetului | `etapa2-calcule/date/celula_aleasa.json`; `etapa2-calcule/rezultate/rezultate_python.json` → `medie.baterie` |
| [`unitate-propulsie-spate`](unitate-propulsie-spate/unitate-propulsie-spate.html) | una din cele două unități spate: YM720 + reductor planetar (soare 24, sateliți 24, coroană 72) + invertor SiC cu 3 module CAB760M12HM3, 13 piese | catalogul YM720; modelul PMSM (p, K_t, I_max); raportul și randamentul reductorului; raza dinamică și viteza maximă; PWM-ul și tensiunea invertorului | `motor_ales.json`; etapa 3 → `pmsm`, `tema`; etapa 2 → `constante.r`, `medie.p2.vmax`; etapa 4 → `invertor.f_pwm`, `invertor.U_dc` |
| [`grup-propulsie`](grup-propulsie/grup-propulsie.html) | grupul de propulsie complet pe un șasiu simplificat: roțile, unitatea față, unitatea spate, DC-DC-ul cu 4 faze, unitatea de deconectare, pachetul, încărcătorul, DC-DC-ul de 12 V, cablurile HV. Trei moduri animă fluxul de putere: tracțiune 0–100, frânare recuperativă, încărcare | vehiculul mediu (masa, raza, C_x, S, constantele temei); pachetul; DC-DC-ul (faze, L, C, f_s, P_dc, I_bat,max); limita pe motor, cuplurile, frânarea P3; 0–100 km/h din simularea B și din P2; încărcătorul (CC-CV, durate) | etapa 2 → `constante`, `medie.date`, `medie.p2`, `medie.baterie`; etapa 3 → `tema`, `sim.B.t_100`, `calibrare.J_rotor`; etapa 4 → `dcdc`, `incarcator` |

### De unde vin numerele

Niciun rezultat al proiectului nu este scris de mână în `design/`. [`kit/rezultate.mjs`](kit/rezultate.mjs) citește, la
fiecare `node build.mjs`, fișierele etapelor (`etapa2-calcule`, `etapa3-tema-motor`, `etapa4-convertoare`, `date/` și
`rezultate/`, plus `simulink/rezultate/vehicul_performanta.json`) și le dă figurilor ca obiectul `REZ`. `model.mjs` al
fiecărei figuri importă `REZ`; în pagina HTML, `scripts/inline-kit.mjs` (`modelScript`) înlocuiește importul cu valorile
citite atunci, deci pagina rămâne de sine stătătoare. O cheie lipsă oprește construirea.

Fiecare `build.mjs` verifică și că ce calculează figura singură (din celulă, din dantura aleasă, din formulele P2) dă
rezultatele etapelor (`potriveste` din `kit/rezultate.mjs`): de exemplu tensiunea și energia pachetului, raportul 1 + 72/24
față de `tema.k_rd`, turația la viteza maximă, K_t = 1,5·p·ψ, P_ax și limita pe motor. O abatere oprește construirea.

În `model.mjs` rămân scrise doar datele de catalog care nu sunt în fișierele etapelor (de exemplu Ø345 × 123 mm ai
motorului, cotele celulei, piesele invertorului, ale BDU-ului și ale încărcătorului auxiliar, cu sursa lângă fiecare) și
cotele alese pentru desen, marcate „ales”.

### 0–100 km/h în figura grupului de propulsie

Figura arată două lucruri diferite, care nu trebuie confundate:

- rezultatul: „0–100 km/h în … s (simularea B)”, citit din `etapa3-tema-motor/rezultate/rezultate_python.json` →
  `sim.B.t_100`, în cititor (după tracțiune) și în textul de sub figură, alături de P2 (`medie.p2.ta`);
- ceasul animației: în timpul modului „Tracțiune” cititorul arată „t = … s”, timpul scurs de la pornire. Turul automat
  pornește singur la încărcarea paginii, deci o captură făcută la alt moment arată alt t (de exemplu 1,7 s sau 3,0 s).
  Valorile acestea nu sunt timpi 0–100.

Animația integrează aceeași forță ca proiectul (aderența, apoi puterea) cu masa plus inerția celor trei rotoare și ajunge
la 100 km/h după același timp ca simularea B (construirea verifică abaterea, sub 1 %). Pentru o captură care arată mereu
aceeași stare, pagina se deschide cu `?static` (de exemplu `grup-propulsie-light.html?static`): turul automat nu pornește,
ca la „reduce motion”.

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
<figura>/model.mjs    numerele și textele figurii (modul pur, fără DOM; rezultatele vin din REZ)
<figura>/build.mjs    desenul: geometria, ordinea de desenare, pagina HTML
<figura>/live.js      interacțiunea din pagină (inclus în HTML la construire)
<figura>/*.css        stilul paginii
<figura>/shots/       capturi ale paginii
kit/rezultate.mjs     citește rezultatele etapelor la construire (REZ) și verifică potrivirea lor (potriveste)
kit/                  biblioteca de desen izometric comună (iso-kit, lathe, tube, audit; restul nu este folosit de build-uri)
scripts/inline-kit.mjs   include biblioteca și model.mjs (cu REZ înlocuit prin valori) în pagină
LICENSE-anatomy-kit   licența MIT a bibliotecii de desen
```

Fișierele `.html` sunt generate. O modificare se face în `model.mjs` sau `build.mjs`, apoi se reconstruiește figura. După o recalculare a etapelor 2–4, figurile se reconstruiesc ca să preia rezultatele noi.
