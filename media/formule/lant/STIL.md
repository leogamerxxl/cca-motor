# STIL — gramatica vizuală a filmului „Lanțul calculelor”

Acest fișier fixează regulile concrete (culori, grosimi, fonturi, mărimi, ritm, personaj) pentru filmul care
parcurge lanțul de calcul din `lant/lant.json` și pentru varianta lui interactivă de pe web. Este scris ca
reacție la cele 10 clipuri respinse din `src/scene/` și pornește de la cadrele din *Animation vs. Physics* și
*Animation vs. Math*: reținere, un singur lucru pe ecran, formula apare abia după ce ideea a fost jucată și
măsurată.

Unitatea de măsură este **H = înălțimea cadrului** (1080 px la 1920 × 1080). Toate mărimile de mai jos sunt
fracțiuni din H, ca să arate la fel la 720p, la 4K și pe web.

---

## 1. Principii (în ordinea importanței)

1. **O idee pe rând.** Un concept este întâi **jucat** (omulețul împinge, simte vântul, ridică, trage),
   apoi **măsurat** (o săgeată subțire, o cotă, un număr cu unitate) și abia apoi **scris** ca formulă,
   mică, lângă lucrul pe care îl descrie, termen cu termen.
2. **Trasabilitate fizică.** Fiecare pas se termină cu un **jeton** (o carte mică albă, „P_n = 299,2 kW”).
   Omulețul duce jetonul în pasul următor, unde devine intrare. Firul de jos arată unde suntem în lanț.
3. **Liniște.** După fiecare informație nouă urmează o pauză de 1–2 s. Nimic nu se mișcă fără motiv.
4. **Fizica are culoare, interfața nu.** Doar omulețul e colorat. În rest totul e alb, negru și gri,
   cu excepția fenomenelor care au culoare sau polaritate (polii N/S, câmpul magnetic, căldura).
5. **Fiecare număr vine din fișierele de rezultate** prin `scripts/extrage_date.mjs` → `src/date.json`
   (și `lant/lant.json`). Niciun număr nu se scrie de mână în componente. Formatarea: `src/kit/fmt.ts`
   (virgulă zecimală, spațiu îngust la mii, „−” tipografic).

---

## 2. Paleta (hex)

| Token | Hex | Folosire |
|---|---|---|
| `fundal` | `#050506` | fundalul scenei (aproape negru, nu `#000` pur) |
| `stea` | `#ffffff` la opacitate 0,08–0,30 | puncte rare de „cer”; maximum 60 pe cadru, 1–2 px, statice (paralaxă 0,05 la panoramare) |
| `sol-sus` | `#9e9ea1` | muchia de sus a planului de sol |
| `sol-mij` | `#69696c` | la 36 % din adâncimea solului |
| `sol-jos` | `#050506` | de la 86 % în jos: solul se stinge în fundal (muchia de jos nu se vede niciodată; gradient vertical, singurul permis) |
| `sol-umbra` | `#000000` la 0,25 | umbra de contact a omulețului și a roților (elipsă plată, fără blur mare: 0,004H) |
| `linie` | `#f2f2f2` | desen principal: mașină, roți, săgeți, axe, formule, jetoane |
| `linie-2` | `#a6a6a6` | elemente secundare: cotă, linii de curgere a aerului, etichete |
| `linie-3` | `#5c5c5c` | fantome, viitorul (pași încă necalculați), pașii trecuți pe fir |
| `umplere` | `#141416` | interiorul obiectelor desenate (mașină, cutie de viteze), ca să acopere ce e în spate |
| `arie` | `#ffffff` la 0,08 | arie sub o curbă, dreptunghiul „lucru mecanic pe secundă” |
| **`personaj`** | **`#35c8ff`** | **numai omulețul** (și nimic altceva; nici jetoanele, nici formulele) |
| `pol-N` / câmp roșu | `#c8483e` | polul N, liniile de câmp spre N (doar în actele despre motor) |
| `pol-S` / câmp albastru | `#3f6fd1` | polul S |
| `caldura` | `#7a2a22`, opacitate 0,35–0,7 | căldură (cupru, fier, transmisie): umplere plată, fără halou |
| `cupru` | `#b87a4b` | doar secțiunea bobinajului în actele X–XII (materialul are culoarea asta) |

Interzis: neon, glow, `box-shadow`, gradiente pe text sau pe săgeți, saturații peste cele de mai sus,
culori „semantice” de interfață (verde = bine, roșu = rău). Verdictul DA/NU se spune în cuvinte, nu în culori.

---

## 3. Grosimi de linie (relativ la H)

| Element | Grosime | La 1080 px |
|---|---|---|
| membrele omulețului | 0,07 × înălțimea omulețului (h) | ~10 px pentru h = 0,13H |
| contur mașină, roți, cutii | 0,0028H | 3 px |
| săgeată de forță | 0,0022H, vârf triunghi plin cu latura 0,012H | 2,4 px |
| linie de cotă, axe de grafic | 0,0012H, capete cu tic perpendicular de 0,010H | 1,3 px |
| curba unui grafic | 0,0020H | 2,2 px |
| linii de curgere a aerului | 0,0010H, `linie-2`, întrerupte la capete (fade pe 15 % din lungime) | 1,1 px |
| conturul jetonului | 0,0012H; jeton provizoriu: întrerupt 0,006H / 0,004H | 1,3 px |
| firul de jos | 0,0010H | 1,1 px |

Toate liniile au capete și îmbinări rotunde (`stroke-linecap: round; stroke-linejoin: round`).

---

## 4. Tipografie

### Fonturi (offline, vendorizate în `public/fonts/`)

- **Text, etichete, numere: EB Garamond** (OFL), pachetul `@fontsource/eb-garamond` (subseturile `latin`
  și `latin-ext`, greutățile 400 și 500, plus italic 400). Acoperă ă â î ș ț (cu virgulă dedesubt) și are
  versalete reale (`font-feature-settings: "smcp", "c2sc"`), cifre aliniate și tabelare (`"lnum", "tnum"`).
  Instalare: `npm i @fontsource/eb-garamond`, apoi se copiază fișierele `.woff2` în `public/fonts/` și se
  încarcă din `src/kit/tema.ts` cu `loadFont` (ca Inter acum). La vendorizare se verifică că `smcp` a
  supraviețuit subsetării; dacă nu, versaletele se simulează: majuscule la 0,78 din mărime, `letter-spacing`
  0,16em (acceptabil la mărimea mică a etichetelor).
- **Matematică: KaTeX** (`katex` e deja dependență; fonturile `KaTeX_*` sunt în `public/fonts/`).
  KaTeX_Main acoperă practic doar Latin-1: cuvintele românești din indici se scriu prin
  `\text{…}` randat cu EB Garamond (`\htmlStyle` sau CSS pe `.katex .text`), sau se aleg indici fără
  diacritice, ca în cod (`F_f`, `F_{ra}`, `P_n`). Se verifică vizual fiecare formulă cu diacritice.
- **Inter nu se mai folosește** în film (era fontul clipurilor respinse).

### Mărimi (relativ la H)

| Rol | Font | Mărime | Detalii |
|---|---|---|---|
| etichetă (FORȚĂ AER, RULARE) | EB Garamond 500, versalete | 0,017H (~18 px) | `letter-spacing` 0,16em, culoare `linie-2` |
| număr cu unitate | EB Garamond 400, `lnum tnum` | 0,022H (~24 px) | culoare `linie`; unitatea la 0,85 din mărime, `linie-2`, separată prin spațiu îngust |
| formulă | KaTeX | 0,030H (~32 px) | culoare `linie`; termenul nou poate fi 100 %, cei vechi 70 % opacitate |
| jeton | KaTeX (simbol) + EB Garamond (valoare) | 0,021H | id-ul pasului (F05) în colț, versalete 0,011H, `linie-3` |
| întrebarea actului | EB Garamond italic 400 | 0,026H | o singură propoziție, stânga-sus, dispare după 3 s |
| titlul actului | EB Garamond 500, versalete | 0,019H | „ACTUL III · ADERENȚA”, apare doar pe cadrul de început al actului |

Nu există subtitrări-propoziție, nu există paragrafe pe ecran, nu există titlu-formulă de la primul cadru.

### Limita de text

**Maximum 4 elemente de text vizibile simultan** (o etichetă, un număr, o formulă și un jeton; sau
două jetoane și două etichete). Firul de jos nu se socotește. Un element nou intră doar după ce altul a ieșit
sau s-a condensat într-un jeton.

---

## 5. Jetonul (dispozitivul de trasabilitate)

- Formă: dreptunghi 0,14H × 0,050H (se lungește după conținut), colțuri rotunjite 0,004H, contur
  `linie` 0,0012H, umplere `umplere`. Este un **obiect fizic** (o carte), nu un panou de interfață:
  are umbră de contact când stă pe sol, se înclină când e cărat, cade cu greutate.
- Conținut: simbol KaTeX + „=” + valoare + unitate. **Fără id-ul pasului** (F01, M01… nu apar pe ecran).
- Textul jetonului are cel puțin 22 px pe ecran la 1080p, oricât de departe e camera (`JetonLume`, `minEcran`).
- Cărat sau aflat în zbor spre o formulă, jetonul devine **compact** (doar simbolul); valoarea reapare
  în rândul de substituție al formulei.
- Variante:
  - **provizoriu** (ipoteză, înlocuită mai târziu, ex. `1/i_rd = 6,27` din F06, `k_rd = 4` înainte de M03):
    contur întrerupt; când pasul care îl confirmă sau înlocuiește rulează, conturul se închide sau jetonul
    se rupe în două și cade din cadru;
  - **verificare NU** (F02, M05, K03, A03, S04): colțul dreapta-sus lipsește (o crestătură de 45°) și scrie
    „NU” în versalete; jetonul rămâne în lanț, nu dispare;
  - **funcție** (ex. `F_ra(v) = 0,399·v²`): conține un mic desen al curbei (0,03H) în stânga.
- Omulețul ține jetonul cu ambele mâini la piept când merge, îl pune pe sol sau pe obiect când îl
  folosește, îl împinge în locul simbolului din formulă (simbolul se transformă în valoare).
- La sfârșitul fiecărui act, jetoanele rezultate stau pe fir, deasupra ticului pasului.

## 6. Firul de jos

- O linie orizontală la `y = H − 0,04H`, între 0,3W și 0,7W, culoare `linie-3`, pe o **bandă neagră** de
  0,075H (stratul de ecran): solul nu trece niciodată peste fir.
- **Cel mult ~8 ticuri**: în pilot P01, P02, F01, F05, F02, F03, F04 și „→” (ce urmează, punctat). În filmul
  întreg, câte un tic pe act, nu pe pas. Trecute: `linie-2`. Curent: `linie`, aprins.
- Sub ticul curent: **simbolul** rezultatului (KaTeX, ex. `P_n`), niciodată id-ul. Deasupra ticurilor trecute,
  cutiile mici ale jetoanelor câștigate. Firele spre pași viitori pleacă doar din jetonul real (din mâinile
  omulețului), nu dintr-un punct gol, și se sting odată cu actul.

---

## 7. Personajul (rig)

Un omuleț **original**: cerc gol ca cap, fără pălărie, fără ochi, fără mâini sau degete, linii groase
plate cu capete rotunde. Culoare `#35c8ff`, nicio umbră în afară de umbra de contact.

### Proporții (h = înălțimea totală, de la tălpi la creștetul capului)

| Segment | Lungime |
|---|---|
| diametrul capului (cerc gol) | 0,17h (~1/6) |
| gât | 0,03h |
| piept (umăr → mijloc) | 0,15h |
| bazin (mijloc → șold) | 0,15h |
| braț (umăr → cot) | 0,17h |
| antebraț (cot → capăt) | 0,16h |
| coapsă (șold → genunchi) | 0,23h |
| gambă (genunchi → talpă) | 0,23h |
| grosimea liniei | 0,07h |

Articulații: gât, umăr, cot, mijloc (coloana în două segmente, pentru transferul greutății), șold, genunchi.
Picioarele folosesc IK cu talpa fixată pe sol (nu alunecă decât când alunecarea e chiar ideea, ex. F02).
Înălțimea pe ecran: 0,08–0,15H în cadrele largi (ca la Becker, omulețul e mic), până la 0,45H în prim-plan.

### Principii de animație obligatorii

- **anticipare** înainte de orice efort (ghemuire 6–10 cadre la 30 fps, centrul de greutate coboară 0,05h);
- **transferul greutății**: șoldul trece peste piciorul de sprijin înainte ca celălalt să se ridice;
- **acțiune suprapusă**: capul conduce (se întoarce primul), corpul urmează la 3–4 cadre, brațele la 5–6;
- **urmare** (follow-through): după o oprire bruscă membrele depășesc cu ≤ 4° și revin în 6–8 cadre;
- **arce**: mâinile și capul se mișcă pe arce, nu în linie dreaptă;
- **ease-in / ease-out** pe orice mișcare; nicio mișcare liniară, nicio săritură elastică (overshoot) la text;
- **pauze**: în pauza de citire omulețul respiră (pieptul ±0,005h în 2 s) sau stă complet nemișcat; nu
  gesticulează.

### Biblioteca de poze (`src/kit/rig/poze.ts`)

| Id | Poza |
|---|---|
| `sta` | în picioare, contrapost ușor |
| `priveste` | capul întors / înclinat spre obiect |
| `mers` | ciclu de mers, 8 poze cheie / 24 cadre |
| `alearga` | ciclu de alergare, 6 poze / 16 cadre |
| `impinge-anticipare` | ghemuit în spatele obiectului, mâinile pe el |
| `impinge` | înclinat 35°, piciorul din spate întins, umerii în obiect |
| `impinge-aluneca` | ca `impinge`, tălpile alunecă înapoi (doar F02) |
| `sta-in-vant` | înclinat în vânt, un antebraț în fața capului |
| `tine-te` | agățat cu o mână de acoperiș, picioarele duse de vânt |
| `ghemuit-pe-acoperis` | pe mașina în mers, centrul de greutate jos |
| `cara-jeton` | jetonul ținut cu două mâini la piept |
| `pune-jeton` | aplecat, așază jetonul (urmare: se ridică încet) |
| `impinge-jeton` | împinge jetonul în locul unui simbol din formulă |
| `arata` | brațul întins, capătul brațului pe un obiect sau pe capătul unei săgeți |
| `masoara` | în genunchi, întinde o linie de cotă între două tic-uri |
| `trage-franghie` | trage o frânghie peste un scripete (reductorul) |
| `ridica` | genuflexiune → ridicare deasupra capului (greutate, baterie) |
| `cheie` | atârnă / trage de capătul unei chei fixate pe butucul roții (cuplu) |
| `gandeste` | o mână la bărbie, greutatea pe un picior |
| `ridica-din-umeri` | umerii sus 0,03h, capul ușor înclinat |
| `pas-inapoi` | surprindere: un pas înapoi, trunchiul se trage, fără mâini ridicate |
| `sezut` | așezat pe marginea unui obiect sau pe sol, privește |

Ecouri: când un act cere mai multe „brațe” (4 faze ale DC-DC, 3 motoare), se folosesc copii-fantomă ale
omulețului în `linie-3`, decalate în fază; numai cel principal e colorat.

---

### Reguli de mișcare verificate automat

- **Nicio „pocnitură”**: `node scripts/verifica_miscare.mjs` calculează articulațiile pe ecran în fiecare
  cadru și eșuează dacă o articulație sare de > 4× mediana vecinilor (și > 14 px), în afara negrului.
  Se rulează înainte de orice randare.
- Mâinile se amestecă pe **arc** în jurul umărului (unghi + rază), nu pe dreaptă; întoarcerea (`dir`)
  trece continuu prin 0 în ≥ 14 cadre; fazele ciclurilor (mers, împins) nu sar niciodată.
- Stratul **„viață”** pe orice poză statică: umerii ±0,006h (64 cadre), capul ±1,4° (150), trunchiul ±0,6° (97).
  Efortul susținut (împins) are un ciclu de 36 de cadre (coborâre, aplecare, capul în jos) și călcâiul din
  spate care se ridică (72).
- Mâinile ating obiectul: poziția omulețului se calculează din țintă (`apropie`: umărul la 0,86 din
  lungimea brațului), nu se ghicește.
- **Vântul e o forță**: aplecarea pe acoperiș = `atan(F_ra / 700 N)` (kit/rig/vant.ts), monotonă în F_ra:
  drept la 50 km/h, aplecat la 100, ghemuit, apoi culcat și prins de acoperiș la v_max.

## 8. Scena și camera

- Fundal `fundal` cu stele rare; sol plan (vedere ușor de sus, orizontul la 0,62–0,70H) sau fără sol
  (actele „abstracte”: formule, grafice, d-q).
- **Spațiu negativ enorm**: obiectul principal ocupă 20–45 % din lățime; nimic în colțuri în afară de
  întrebarea actului (stânga-sus, temporar) și de fir (jos).
- Camera 2D virtuală (o transformare pe containerul lumii): panoramări de 2–4 s, push-in de cel mult
  1,6×, curba `cubic-bezier(0.45, 0, 0.55, 1)`. Fără rotație, fără tremur, fără zoom rapid.
- **Tăieturi doar între acte**, cu o excepție: un salt de scară foarte mare (Actul II, planul B al
  dreptunghiului de 87,75 m) se face prin tăietură **pe negru** (8–10 cadre), nu printr-un zoom de 9×.
- Negrul de intrare/ieșire acoperă **toate** straturile (lume, HTML, fir); doar titlul actului stă deasupra lui.
- **Fără propoziții pe ecran în film** (nici întrebarea actului): întrebarea e subtitlul de pe pagina web.
- Trecerea între acte: 12 cadre de negru (`fundal`), apoi titlul actului 1,5 s, apoi scena. Nicio
  tranziție cu efecte (wipe, glitch, blur).

## 9. Desenul (line art)

- Mașina: un profil lateral simplu, trasat după silueta modelului Blender (`media/blender/previews/car_side_xray.png`)
  ca proporții, desenat cu `linie` 0,0028H și umplut cu `umplere`. Roțile: două cercuri cu butuc, se
  rotesc corect cu viteza (ω = v/r). Fără reflexii, fără faruri aprinse.
- Săgețile de forță pornesc din punctul de aplicație (pata de contact a roții, centrul frontal al
  mașinii). Lungimea este proporțională cu forța **la o scară fixată pe act** (ex. 1 kN = 0,02H în actul I);
  scara se schimbă doar cu o tranziție vizibilă (săgeata se scurtează pe 1 s și apare o cotă de referință).
- Graficele: axe subțiri `linie`, ticuri mici, etichete în versalete 0,013H, o singură curbă,
  desenată de acțiune (punctul curent este legat de mașină / omuleț).
- Intrarea unui desen: trasare (stroke-dashoffset) în 12–24 cadre; ieșirea: opacitate în 10 cadre.

## 10. Ritm (30 fps)

| Situație | Durată |
|---|---|
| un termen nou de formulă | intră în 10 cadre (opacitate + urcare 0,002H), apoi **pauză 30–45 cadre** |
| un număr nou | numără de la valoarea anterioară sau apare direct (10 cadre); pauză 45–60 cadre |
| o săgeată nouă | crește în 15–20 cadre, ease-out; pauză 30 cadre |
| condensarea în jeton | 18 cadre (formula se strânge în carte), pauză 30 cadre |
| bătaie de acțiune (împinge, ridică) | 1,5–4 s, cu anticipare și urmare |
| întrebarea actului | 3 s pe ecran, apoi dispare în 15 cadre |
| ritm general | 1 informație nouă la 4–7 s în medie |

Curbe: mișcări de obiecte `cubic-bezier(0.33, 0, 0.2, 1)`; camera `cubic-bezier(0.45, 0, 0.55, 1)`;
apariții de text: ease-out simplu. **Fără** spring cu overshoot pentru text, numere, săgeți sau grafice
(springul e permis doar în membrele omulețului, ca urmare).

## 11. Sunet (opțional)

Foley discret: pași, frecarea roților, vântul ca zgomot alb filtrat, clic la așezarea jetonului. Fără
muzică epică, fără „whoosh” la apariția textului.

## 12. Web (varianta interactivă)

- Aceleași reguli de culoare, font, grosime și limită de text. Fondul paginii = `fundal`.
- **Un singur parametru trăgibil pe scenă**, iar mânerul este un obiect din scenă (mașina pe drum, roata,
  apăsarea omulețului), nu un slider de interfață. Pe tastatură: săgeți stânga/dreapta, `Home`/`End`;
  `aria-valuetext` în română („viteza 100 kilometri pe oră, forța aerului 308 newtoni”).
- Valorile din fișierele de rezultate sunt **puncte de fixare** (snap): când mânerul trece la ±2 % de ele,
  se lipește și apare un tic mic cu id-ul pasului (ex. `F05`). Între puncte, pagina calculează aceeași
  formulă cu coeficienții extrași (ex. `k = ½ρSC_x` din `date.json`); scriptul de extragere verifică
  paritatea (k·v² la v_max = `E2:medie.p2.Fra_vmax` cu abatere < 0,1 %).
- Formula afișată are două rânduri: simbolică și cu valori substituite; termenul care depinde de
  parametrul tras este subliniat cu o linie subțire (nu colorat).
- Tranziții între secțiuni: 400 ms, opacitate și translație ≤ 16 px; jetonul rezultat „zboară” în
  secțiunea următoare (View Transitions API, element comun). `prefers-reduced-motion`: fără zbor,
  doar schimbare de opacitate.
- Fără tooltip-uri cu chenar, fără panouri, fără grafice cu legende.
- Playerul filmului **fără comenzile de serie**: un buton text („pornește”/„pauză”), o linie de timp de 1 px
  și ora; săgețile sar câte 5 s.
- Text secundar cu contrast ≥ 4,5:1 (`#8f8f8f` pe fundal); `linie-3` rămâne doar pentru linii.
- Pe telefon (< 640 px) etichetele mici din SVG se ascund; valorile sunt în rândul HTML de sub scenă.
- La fiecare act: rândul „iese din act” (jetoanele rezultate) și, la actul următor, „intră în act”; dedesubt,
  „de unde vin numerele” (titlul, formula, fișierul și linia de cod din `lant.json`).
- O relație afișată trebuie să fie adevărată pentru orice valoare a glisorului (`≤` sau `>` + „patinează”);
  logica stă într-o funcție pură cu test pe tot domeniul (`scripts/test_aderenta_web.mjs`).

---

## 13. Ce facem / ce nu facem (față de clipurile respinse)

| Clipurile respinse (`src/scene/*.tsx`) | Acum |
|---|---|
| paletă neon multicoloră (cyan, amber, magenta, verde, roșu) | alb–gri pe negru; o singură culoare, a omulețului; culoare doar pentru fizică (N/S, căldură) |
| glow, haloane, umbre luminoase | linii plate, fără niciun efect de lumină |
| fundal cu grilă („hârtie milimetrică”) | negru cu stele rare sau sol gri plat |
| ceasuri, gauge-uri, HUD, panouri cu chenar | măsura este o săgeată, o cotă sau un nivel fizic; jetonul e un obiect, nu un panou |
| 12–15 elemente de text deodată | cel mult 4 |
| formula ca titlu de la primul cadru | formula apare ultima, după acțiune și măsură, termen cu termen, lângă obiect |
| subtitrări-propoziție care explică | fără propoziții pe ecran; doar întrebarea actului, 3 s |
| fiecare clip izolat, fără legătură între formule | un singur film; jetonul unui pas devine intrarea următorului; firul de jos |
| mișcare permanentă, animații decorative | acțiune → pauză; tot ce se mișcă are cauză fizică |
| springuri care sar, scale-pop pe text | ease-in/out; textul nu sare niciodată |
| omuleț „Volt” cu expresii, mascotă | omuleț fără față, care face fizica, nu comentează |
| Inter (sans) pentru tot | EB Garamond (serif, versalete) + KaTeX |
| numere multe, mari | puține, mici, precise, cu unitate |

### Lista de verificare pentru fiecare cadru

1. Pot spune într-o propoziție ce idee arată cadrul?
2. Sunt ≤ 4 elemente de text?
3. Există altă culoare decât griurile și cyanul omulețului? Dacă da, are fizica acea culoare?
4. Formula a apărut după acțiune și măsură?
5. Fiecare număr are cheie în `date.json` sau `lant.json`?
6. După ultima informație nouă există cel puțin 1 s de liniște?
7. Se vede de unde vine fiecare intrare (jetonul adus) și unde pleacă rezultatul?
