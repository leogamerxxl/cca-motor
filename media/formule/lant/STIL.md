# STIL — gramatica vizuală a filmului „Lanțul calculelor”

Acest fișier fixează regulile concrete (culori, grosimi, fonturi, mărimi, ritm, mișcare) pentru filmul care
parcurge lanțul de calcul din `lant/lant.json` și pentru varianta lui interactivă de pe web. Pornește de la
cadrele din *Animation vs. Physics* și *Animation vs. Math*: scenă neagră, sol gri, desen alb, puține
elemente, formula apare abia după ce lucrul a fost văzut și măsurat, și stă pe ecran cât să poată fi citită.

**Revizia 3 (decizia de proiect): fără personaj.** Omulețul a fost scos complet. Pe ecran rămân doar
mașina, săgețile de forță, aparatele de măsură, formulele și jetoanele-rezultat. Nimic nu „joacă” fizica în
locul fizicii: acțiunea este mișcarea mașinii însăși, iar camera face punerea în scenă.

Unitatea de măsură este **H = înălțimea cadrului** (1080 px la 1920 × 1080). Toate mărimile de mai jos sunt
fracțiuni din H, ca să arate la fel la 720p, la 4K și pe web.

---

## 1. Principii (în ordinea importanței)

1. **Acțiune → măsură → formulă.** Fiecare idee începe cu o mișcare reală a mașinii (rulează liber și se
   oprește, merge constant, pornește de pe loc). Apoi apare **aparatul** care o măsoară (o săgeată la scară,
   o cotă, o riglă, un grafic care se desenează singur). Abia apoi se scrie **formula**, mică, lângă aparat,
   termen cu termen, și se verifică pe rândul de substituție că dă exact numărul măsurat.
2. **Trasabilitate vizibilă.** Fiecare rezultat devine un **jeton** (o carte mică albă) născut acolo unde a
   fost măsurat; jetonul alunecă pe **firul de jos** și se așază la ticul pasului său. Când o formulă de mai
   târziu are nevoie de o valoare, jetonul se ridică de pe fir și intră în locul simbolului. Privitorul vede
   de unde vine fiecare intrare și de ce pasul următor arată cum arată.
3. **Fizică adevărată sau nimic.** Mișcarea mașinii respectă datele (accelerații, viteze, timpi); roțile se
   rotesc cu ω = v/r; săgețile au lungimea forței la o scară declarată. Regula: **o săgeată este corectă sau
   lipsește**. Nu există gesturi, aplecări sau efecte care să sugereze o forță pe care calculul nu o are.
4. **Liniște.** După fiecare informație nouă urmează o pauză de 1–2 s. Nimic nu se mișcă fără cauză fizică.
5. **Fiecare număr vine din fișierele de rezultate** prin `scripts/extrage_date.mjs` → `src/date.json`
   (și `lant/lant.json`). Niciun număr nu se scrie de mână în componente; constantele de punere în scenă
   (viteza de rulare liberă, durata unei tăieturi) nu apar niciodată ca text. Formatarea: `src/kit/fmt.ts`
   (virgulă zecimală, spațiu îngust la mii, „−” tipografic).

---

## 2. Paleta (hex) și decizia de culoare

| Token | Hex | Folosire |
|---|---|---|
| `fundal` | `#050506` | fundalul scenei (aproape negru, nu `#000` pur) |
| `stea` | `#ffffff` la 0,06–0,22 | puncte rare de „cer”; maximum 40 pe cadru, 1–2 px, statice (paralaxă 0,05 la panoramare) |
| `sol-sus` | `#38383b` | solul e un plan gri-închis **plat**: `sol-sus` → `sol-mij` variază ≤ 8 % în luminanță |
| `sol-mij` | `#333336` | până la 72 % din adâncimea solului (0,15H) |
| `sol-jos` | `#050506` | ultimele 28 %: solul se stinge în negru (gradient vertical, singurul permis) |
| `sol-muchie` | `#6a6a6e` | muchia de sus a solului, o linie de 0,0014H; sub `SUB_SOL = SOL_Y + 0,175H` fondul e negru și acolo stau cotele și numerele, niciodată pe gri |
| `sol-umbra` | `#000000` la 0,30 | umbra de contact a roților (elipsă plată, blur 0,004H) |
| `linie` | `#f2f2f2` | desen principal: mașină, roți, săgeți, formule, jetoane |
| `linie-2` | `#a6a6a6` | aparate: cote, rigle, axe, conul de frecare, liniile de curgere, etichete |
| `linie-3` | `#5c5c5c` | fantome (cursa documentată, săgeți vechi), pașii viitori pe fir, firul de legătură al unui jeton |
| `umplere` | `#141416` | interiorul obiectelor desenate (mașină, cutii), ca să acopere ce e în spate |
| `arie` | `#ffffff` la 0,08 | aria sub o curbă, dreptunghiul F · x (lucru mecanic pe o secundă) |
| `caldura` | `#7a2a22`, opacitate 0,35–0,7 | căldură reală (pierderea din transmisie; mai târziu cupru, fier): umplere plată, fără halou |
| `pol-N` / `pol-S` | `#c8483e` / `#3f6fd1` | polii magneților (doar în actele despre motor) |
| `cupru` | `#b87a4b` | secțiunea bobinajului (actele X–XII) |

### Decizia: monocrom, fără culoare de accent

Fără personaj nu mai există cyanul. **Pilotul rămâne monocrom**; singura culoare din cele trei acte este
`caldura`, pe pata mică a pierderii de 1 % din transmisie (Actul II și reluarea din Actul III). Motive:

1. **Doar fizica are culoare.** Rularea, aerul, aderența și puterea nu au culoare; căldura are. O culoare de
   accent pentru „mărimea calculată acum” ar fi o convenție de interfață, exact ce regula interzice.
2. **Ierarhia se face cu luminanța, nu cu nuanța.** Ce se calculează acum este `linie` la 100 %; ce s-a
   calculat (fir, termeni vechi) este `linie-2` sau 70 % opacitate; ce urmează sau e ipotetic (fantome,
   tic viitor) este `linie-3`, eventual întrerupt. Locul din formulă care așteaptă o valoare are o
   subliniere subțire (0,0012H), nu o culoare. Trei niveluri de gri ajung, cum arată desenele tehnice.
3. **Culoarea rămâne un eveniment.** Când apar polii N/S și cuprul (Actele X–XII), culoarea înseamnă
   „aici e un fenomen cu polaritate sau temperatură”. Un accent folosit 40 de minute ar toci acest semnal.
4. **Nivelul randărilor Blender și al diagramelor de anatomie** (desen tehnic pe negru, alb–gri) este
   reperul de calitate; un accent ar împinge filmul spre infografic.

Interzis: neon, glow, `box-shadow`, gradiente pe text sau pe săgeți, culori „semantice” de interfață
(verde = bine, roșu = rău). Verdictul DA/NU se spune ca relație în rândul de substituție („1,292 > 0,8”,
„≤ µ_a·M·g”) și prin forma jetonului (colțul crestat), nu prin cuvinte pe carte.

---

## 3. Grosimi de linie (relativ la H)

| Element | Grosime | La 1080 px |
|---|---|---|
| contur mașină, roți, cutii | 0,0028H | 3 px |
| săgeată de forță | 0,0022H; vârf triunghi plin cu latura `min(0,012H; 0,4 × lungimea)` | 2,4 px |
| săgeată-fantomă (valoare documentată, nerealizabilă) | 0,0018H, întreruptă 0,008H / 0,005H, `linie-3` | 2 px |
| linie de cotă, axe, rigle | 0,0012H, capete cu tic perpendicular de 0,010H | 1,3 px |
| conul de frecare | 0,0012H, `linie-2`, se stinge spre capăt (ultimele 25 %) | 1,3 px |
| curba unui grafic | 0,0020H | 2,2 px |
| linii de curgere a aerului | 0,0010H, `linie-2`, întrerupte la capete (fade pe 15 % din lungime) | 1,1 px |
| pata de contact a anvelopei | 0,0040H, `linie`, pe linia solului | 4,3 px |
| conturul jetonului | 0,0012H; jeton provizoriu: întrerupt 0,006H / 0,004H | 1,3 px |
| firul de jos; firul de legătură al unui jeton în zbor | 0,0010H | 1,1 px |

Toate liniile au capete și îmbinări rotunde (`stroke-linecap: round; stroke-linejoin: round`).

---

## 4. Tipografie

### Fonturi (offline, vendorizate în `public/fonts/`)

- **Text, etichete, numere: EB Garamond** (OFL), pachetul `@fontsource/eb-garamond` (subseturile `latin`
  și `latin-ext`, greutățile 400 și 500, plus italic 400). Acoperă ă â î ș ț (cu virgulă dedesubt) și are
  versalete reale (`font-feature-settings: "smcp", "c2sc"`), cifre aliniate și tabelare (`"lnum", "tnum"`).
  Dacă `smcp` nu supraviețuiește subsetării, versaletele se simulează: majuscule la 0,78 din mărime,
  `letter-spacing` 0,16em.
- **Matematică: KaTeX** (fonturile `KaTeX_*` în `public/fonts/`). KaTeX_Main acoperă practic doar Latin-1:
  cuvintele românești din indici se scriu prin `\text{…}` randat cu EB Garamond, sau se aleg indici fără
  diacritice, ca în cod (`F_f`, `F_{ra}`, `P_n`). Se verifică vizual fiecare formulă cu diacritice.
- Inter nu se folosește în film.

### Mărimi (relativ la H)

| Rol | Font | Mărime | Detalii |
|---|---|---|---|
| etichetă (AER, RULARE, PIERDERI 1 %) | EB Garamond 500, versalete | 0,017H (~18 px) | `letter-spacing` 0,16em, culoare `linie-2` |
| număr cu unitate | EB Garamond 400, `lnum tnum` | 0,022H (~24 px) | culoare `linie`; unitatea la 0,85 din mărime, `linie-2`, separată prin spațiu îngust |
| formulă | KaTeX | 0,030H (~32 px) | culoare `linie`; termenul nou 100 %, cei vechi 70 % |
| rând de substituție | KaTeX | 0,024H | sub formulă, aliniat la „=”; fiecare valoare vine dintr-un jeton |
| jeton (deplin) | KaTeX (simbol) + EB Garamond (valoare) | 0,021H | vezi §5 |
| jeton (compact, pe fir) | KaTeX (simbol) | 0,016H | doar simbolul; minimum 17 px pe ecran |
| scara forțelor | EB Garamond 500, versalete | 0,013H | „1 KN” lângă bara de referință (§7.4) |
| titlul actului | EB Garamond 500, versalete | 0,019H | „ACTUL III · ADERENȚA”, doar pe negru, la început |

Nu există propoziții pe ecran, nici întrebarea actului (ea e subtitlul de pe pagina web), nici id-uri de
pas (F01, P02…).

### Limita de text

**Maximum 4 elemente de text vizibile simultan** (o etichetă, un număr, o formulă cu rândul ei de
substituție socotite ca două, un jeton deplin; bara de scară se socotește ca etichetă). Firul de jos și
jetoanele compacte de pe el nu se socotesc. Un element nou intră doar după ce altul a ieșit sau s-a
condensat într-un jeton.

---

## 5. Jetonul (dispozitivul de trasabilitate)

### Forma

- Dreptunghi 0,14H × 0,050H (se lungește după conținut), colțuri rotunjite 0,004H, contur `linie` 0,0012H,
  umplere `umplere`. Este o carte, nu un panou: fără umbră luminoasă, fără chenar dublu.
- **Deplin**: simbol KaTeX + „=” + valoare + unitate. **Compact** (pe fir, în zbor spre o formulă): doar
  simbolul, 0,030H înălțime.
- Variante:
  - **provizoriu** (ipoteză, înlocuită mai târziu): contur întrerupt;
  - **verificare NU** (F02, apoi M05, K03, A03, S04): colțul dreapta-sus crestat la 45°, fără cuvânt; jetonul
    rămâne în lanț (revizia 4: „NU”/„DA” scoase de pe carte, verdictul e relația din rândul de substituție);
  - **verificare DA** (F04): colț întreg, fără cuvânt;
  - **funcție** (`F_ra(v) = 0,399·v²`): un mic desen al curbei (0,03H) în stânga simbolului.

### Mișcările (30 fps; toate cu `cubic-bezier(0.33, 0, 0.2, 1)`, fără overshoot)

| Mișcare | Cum | Durată |
|---|---|---|
| **naștere** | formula și rândul de substituție se strâng în carte **pe locul măsurătorii** (la cota săgeții, la capătul curbei, la arborele motorului) | 18 cadre, apoi pauză 30 |
| **coborâre pe fir** | cartea alunecă pe un arc (punctul de control la 0,06H deasupra coardei) spre ticul pasului; în ultimele 40 % din drum se strânge din deplin în compact | 20–27 cadre (0,65–0,9 s) |
| **andocare** | cartea se oprește deasupra ticului; ticul trece din `linie-3` în `linie` în 8 cadre; fără săritură | 8 cadre |
| **ridicare** | o **copie** a jetonului urcă 0,02H din teanc (originalul rămâne pe fir), apoi zboară spre locul din formulă; un fir de legătură de 1 px (`linie-3`) unește ticul cu cartea cât durează zborul și pauza | 8 + 18–24 cadre |
| **deschidere în formulă** | ajunsă în loc, cartea își pierde conturul (6 cadre) și rămâne doar valoarea, ca text al rândului de substituție | 6 cadre |
| **desfacere în săgeată** | când valoarea e o forță, cartea se strânge în punctul de aplicație și din el crește săgeata la scară | 6 + 15–20 cadre |

- **Un singur jeton în mișcare deodată**; zborurile succesive sunt decalate cu cel puțin 12 cadre.
- Un jeton nu trece niciodată peste mașină sau peste o formulă: arcul se ridică deasupra lor.
- Firul de legătură dispare odată cu formula; jetonul-copie dispare când formula se condensează.

## 6. Firul de jos

- O linie orizontală la `y = H − 0,04H`, între 0,25W și 0,75W, culoare `linie-3`, pe o **bandă neagră** de
  0,085H (strat de ecran, deasupra lumii, sub negrul de tranziție). Solul se stinge înainte de bandă.
- **8 ticuri în pilot**: P01, P02, F01, F05, F02, F03, F04, „→” (ce urmează, punctat). În filmul întreg, un
  tic pe act. Sub ticul curent: simbolul rezultatului (KaTeX, `linie-2`), niciodată id-ul.
- Deasupra fiecărui tic stă **teancul** lui, desenat ca linii scurte (una pe carte, maximum 4), fără chenare.
  La un teanc de rezultate se scrie doar simbolul cărții de sus (KaTeX, `T.jetonCompact` = 0,019H, `linie-2`;
  `linie` cât e aprins); teancurile de premise P01 și P02 rămân doar linii, iar între ticurile lor stă o
  singură etichetă în versalete `linie-3`: „date”. Id-urile pașilor nu se scriu (§4: anti-HUD).
- **Firul stă stins la 15 %** (`opacitateFir`) și se aprinde doar cât lucrează: la deschiderea și închiderea
  actului și în fereastra fiecărui eveniment (naștere/coborâre, ridicare/zbor), cu 15 cadre de intrare și 24
  de ieșire. Cărțile în zbor și firele lor de legătură nu sunt atenuate.
- **Fiecare act începe cu firul deja populat**: titlul pe negru, apoi lumea apare cu teancurile actelor
  anterioare la locul lor. Ticul actului curent este aprins (`linie`), cele trecute `linie-2`, cele viitoare
  `linie-3`.
- La finalul unui act, din jetonul care merge mai departe pornește o linie punctată scurtă spre ticul „→”;
  numele pasului următor nu se scrie.

---

## 7. Mașina, forțele și aparatele de măsură

### 7.1 Mașina (protagonistul)

- Profil lateral trasat după silueta modelului Blender (`media/blender/previews/car_side_xray.png`), contur
  `linie` 0,0028H, umplere `umplere`. Fără reflexii, fără faruri, fără roți stilizate cu efecte.
- **Cinematica vine din date.** Poziția mașinii se obține integrând v(t) cadru cu cadru; v(t) e una din:
  - **rulare liberă**: a = −(F_f + k·v²)/M, din `tractiune.Ff`, `aer.k_aer`, `vehicul.M`; viteza de plecare
    e o constantă de punere în scenă, aleasă ca oprirea să dureze 8–9 s;
  - **palier**: v constant (a = 0) — singurul regim în care se desenează și tracțiunea, egală cu rezistențele;
  - **pornire**: a constant, din date (`aderenta.a`; fantoma cu `aderenta.a_doc`), din repaus, în timp real;
  - **trecere între paliere**: smoothstep cu accelerația de vârf ≤ `aderenta.a`. Trecerile lungi (100 km/h
    → v_max ar dura zeci de secunde) **nu se arată**: se taie pe negru, iar intervalul se parcurge pe grafic.
- **Tangaj**: la accelerare caroseria se lasă pe spate cu un unghi ∝ a (cel mult 0,8° la `aderenta.a`); la
  viteză constantă, zero. Fără alt „joc” al caroseriei.
- **Fantoma** (mașina documentată, a_doc): același contur în `linie-3`, întrerupt, fără umplere, suprapusă pe
  aceeași bandă; are propria cinematică, nu o copie întârziată.

### 7.2 Roțile și pata de contact

- Rotația: unghiul = ∫ v/r dt, cu `constante.r`; sensul corect față de mers.
- **Antialiasing temporal**: cu 5 spițe, la 30 fps spițele par să meargă înapoi peste 36°/cadru
  (≈ 24 km/h pentru r = 0,35 m). Sub 15 km/h spițele se văd ascuțite; între 15 și 24 km/h trec într-un disc
  „mișcat” (cercuri concentrice `linie-2` la 40 %, fără spițe); peste 24 km/h rămâne discul. Pragurile se
  calculează din r și din numărul de spițe, nu se scriu de mână. La patinare (Actul III) spițele revin
  ascuțite cu viteza unghiulară reală a roții, vizibil mai mare decât v/r.
- **Pata de contact**: coarda plată a anvelopei (0,12r) și o linie scurtă de 0,004H pe sol; lungimea ei
  crește cu sarcina normală a punții (în Actul III, după `pilot.f_fata`). Umbra de contact sub fiecare roată.

### 7.3 Săgețile de forță

- **Punctul de aplicație** este cel fizic, și săgeata nu traversează niciodată caroseria:
  - forțele drumului pe anvelopă (rulare, tracțiune, aderență): coada în pata de contact, de-a lungul liniei
    solului. Rezultanta pe ambele punți se desenează într-un singur punct al liniei solului, **punctul
    rezultantei** (între pete, la poziția dată de împărțirea sarcinii), marcat cu o cruce mică și două
    linii subțiri spre pete;
  - aerul: **vârful** săgeții în centrul de presiune de pe botul mașinii (la înălțimea centrului ariei
    frontale), săgeata stă în aer, în fața mașinii: aerul împinge botul;
  - greutatea: coada în centrul de masă, în jos; reacțiunea normală: din punctul rezultantei, în sus.
- **Lungimea ∝ forța, la scara actului** (§7.4). Săgețile urmăresc fizica în fiecare cadru (aerul ∝ v²,
  rularea constantă cât timp roata se rostogolește și zero când mașina stă).
- Etichetă în versalete lângă coadă, numărul pe cota săgeții, niciodată în interiorul ei.
- Construcția vectorială (Actul II: aer + rulare = tracțiune) se face mutând săgețile reale, cap la coadă,
  pe o linie de construcție sub sol, în 0,8 s; nu apar săgeți noi „din nimic”.

### 7.4 Scara forțelor

| Act | Scară | Motiv |
|---|---|---|
| I, vitezele mici (rulare, 50 și 100 km/h) | 1 kN = 0,30H | F_ra(50) = 77,1 N trebuie să se vadă (0,023H) |
| I, după graficul v–F, și II | 1 kN = 0,10H | F_ra(v_max) = 3 075,7 N încape (0,31H) |
| III | 10 kN = 0,12H | F_t(a_doc) = 29 857,5 N încape (0,36H) |

- **Bara de scară**: o bară orizontală `linie-2` de lungimea lui 1 kN (10 kN în Actul III), în stânga-jos
  a lumii, deasupra solului, cu eticheta în versalete. Este prezentă cât timp se văd săgeți.
- **Schimbarea scării** se face numai pe ecran, nu pe ascuns: bara își schimbă lungimea în 1 s, iar
  săgețile vizibile se scurtează în același ritm. Prima schimbare are loc în tăietura pe negru spre grafic
  (Actul I), a doua la deschiderea Actului III (săgețile de aer și rulare aduse de pe fir devin aproape
  puncte la noua scară — exact mesajul).

### 7.5 Aparatele de măsură (în locul personajului)

| Aparat | Desen | Unde |
|---|---|---|
| **cota** | linie `linie-2` paralelă cu obiectul, ticuri la capete, numărul deasupra | lungimea unei săgeți, raza roții, lățimea dreptunghiului F·x |
| **rigla de drum** | ticuri pe muchia de sus a solului: mici la 1 m, mari la 10 m, fără cifre; marcajele benzii cu perioada de 12 m | tot timpul; cu camera care urmărește mașina, rigla curge cu v și **arată viteza** |
| **stâlpul de timp** | un tic vertical de 0,05H pe sol, unde mașina atinge 100 km/h; jetonul cu timpul se așază pe el | Actul III (pozițiile din `pilot.d100_doc`, `pilot.d100`) |
| **graficul v–F / P(v)** | axe `linie-2`, o curbă `linie`; punctele măsurate pe drum apar întâi ca puncte, apoi curba trece prin ele | Actul I (tăietură pe negru), web |
| **dreptunghiul F · x** | înălțimea = F_t, lățimea = drumul dintr-o secundă; mătură aria în timp real (1 s) | Actele II și III (verificarea) |
| **conul de frecare** | două linii din punctul rezultantei, la atan(µ_a) de o parte și de alta a reacțiunii normale | Actul III |
| **banda de putere** | o bandă de lățime ∝ P de la arborele motorului la roată, cu o ramificație subțire spre o pată `caldura` | Actul II, reluată în III |
| **triunghiul vitezelor** | v a butucului și viteza petei față de butuc, cu raza r între ele | Actul III (Ω_r = V_a/r) |

- Motion blur doar pentru ce curge sub cameră: marcajele benzii și ticurile riglei se întind pe direcția
  mișcării cu drumul parcurs într-o jumătate de cadru (obturator 180°). Mașina, săgețile și textul rămân
  ascuțite (camera le urmărește).
- **Liniile de curgere** sunt desenate în sistemul mașinii, cu un model fix (forma curgerii nu depinde de
  viteză la aceste numere Reynolds); cu v se schimbă doar viteza cu care curg liniuțele și opacitatea,
  ∝ ½ρv², între 0,12 și 0,6. Nu se îndesesc.

### 7.6 Reguli de mișcare verificate automat (`scripts/verifica_miscare.mjs`)

- |a| al mașinii și al fantomei ≤ accelerația din date pentru regimul lor (`aderenta.a`, `aderenta.a_doc`);
  timpul până la stâlpul de 100 km/h egal cu `aderenta.ta` / `aderenta.ta_doc` la ±1 cadru.
- Unghiul roții = ∫ v/r dt (abatere < 0,5°), cu excepția declarată a patinării din Actul III.
- Lungimea fiecărei săgeți = forța × scara activă (abatere < 1 px) în fiecare cadru în afara negrului.
- **Rânduri închise**: fiecare rând de substituție se construiește cu `rand()` (`scene/comun.tsx`) din
  operanzii rotunjiți exact cum se scriu; rezultatul recalculat din ei, scris cu aceleași zecimale, trebuie să
  fie identic cu cel din date (registrul `RANDURI`; verificarea raportează `randuriInchise`).
- Niciun obiect nu sare: deplasarea pe un cadru ≤ 4× mediana vecinilor (în afara tăieturilor).
- Cel mult 4 elemente de text pe cadru; cel mult un jeton în mișcare.

---

## 8. Scena și camera

- Fundal `fundal` cu stele rare; sol plan, plat (§2), orizontul la 0,64–0,68H, adâncimea 0,15H (nu mai e un
  bloc gri greu). Diagramele (v–F, F·x, banda de putere, roata) stau pe negru, fără sol.
- **Spațiu negativ mare**: în cadrul larg mașina ocupă 18–25 % din lățime, în cel mediu 35–45 %; în prim-plan
  roata are 0,45H. În fața mașinii rămâne loc pentru săgeata aerului.
- Camera 2D virtuală (o transformare pe containerul lumii):
  - **urmărire**: camera ține mașina la 0,42W (în urmă față de centru, ca să rămână loc în față), cu un filtru
    critic amortizat (ζ = 1, ω_n = 2,5 rad/s); drumul, rigla și marcajele curg;
  - **cadru fix**: pentru rularea liberă și pornire (vedem mașina deplasându-se față de riglă);
  - push-in de cel mult 1,6×, panoramări de 2–4 s, curba `cubic-bezier(0.45, 0, 0.55, 1)`; fără rotație,
    fără tremur, fără zoom rapid.
- **Tăieturi pe negru** (8–10 cadre de `fundal`) în trei situații: spre o diagramă, înapoi din ea, și peste
  un interval de mișcare care nu se poate arăta onest în timp real.
- Negrul de intrare/ieșire acoperă toate straturile (lume, HTML, fir); doar titlul actului stă deasupra.
- Trecerea între acte: 12 cadre de negru, titlul actului 1,5 s, apoi scena cu firul deja populat.

## 9. Desenul (line art)

- Intrarea unui desen: trasare (stroke-dashoffset) în 12–24 cadre; ieșirea: opacitate în 10 cadre.
- Graficele: axe subțiri, ticuri mici, etichetele axelor în versalete 0,013H, o singură curbă desenată de
  acțiune; punctele măsurate (de pe drum) se pun înaintea curbei.
- Cutiile mecanice (motor, transmisie) sunt dreptunghiuri cu colțuri de 0,004H și un ax; nicio piesă
  decorativă. Proporțiile după randările Blender, nu inventate.

## 10. Ritm (30 fps)

| Situație | Durată |
|---|---|
| un termen nou de formulă | intră în 10 cadre (opacitate + urcare 0,002H), apoi **pauză 30–45 cadre** |
| un număr nou | apare în 10 cadre (fără numărătoare animată); pauză 45–60 cadre |
| o săgeată nouă | crește în 15–20 cadre, ease-out; pauză 30 cadre |
| naștere de jeton + coborâre pe fir | 18 + 30 + 22 cadre ≈ 2,3 s |
| ridicare de jeton în formulă | 8 + 22 + 6 cadre ≈ 1,2 s |
| o bătaie de acțiune (rulare liberă, pornire) | durata fizică reală (2–9 s) |
| ritm general | o informație nouă la 4–7 s în medie |

Curbe: obiecte și jetoane `cubic-bezier(0.33, 0, 0.2, 1)`; camera `cubic-bezier(0.45, 0, 0.55, 1)`; text
ease-out simplu. **Fără** spring cu overshoot nicăieri (nu mai există membre care să-l justifice).

## 11. Sunet (opțional)

Foley discret: rularea pneurilor (zgomot de bandă joasă ∝ v), vântul ca zgomot alb filtrat ∝ v²,
scârțâitul scurt al patinării, un clic moale la andocarea unui jeton. Fără muzică epică, fără „whoosh” la text.

## 12. Web (varianta interactivă)

- Aceleași reguli de culoare, font, grosime și limită de text. Fondul paginii = `fundal`.
- **Un singur parametru trăgibil pe scenă**, iar mânerul este un obiect din scenă (mașina pe rigla de
  viteză, vârful săgeții de tracțiune), nu un slider de interfață. Pe tastatură: săgeți, `Home`/`End`;
  `aria-valuetext` în română („viteza 100 kilometri pe oră, forța aerului 308 newtoni”).
- Valorile din fișierele de rezultate sunt **puncte de fixare** (snap ±2 %): mânerul se lipește și apare un
  tic mic. Între ele, pagina calculează aceeași formulă cu coeficienții din `date.json`; scriptul de
  extragere verifică paritatea (k·v_max² = `aer.Fra_vmax` cu abatere < 0,1 %).
- Formula are două rânduri: simbolică și cu valori substituite; termenul care depinde de parametrul tras e
  subliniat subțire (nu colorat). La hover pe o valoare substituită se aprinde jetonul ei de pe fir.
- **Firul este navigația paginii**: o bandă fixă jos, cu aceleași teancuri ca în film. Click pe un jeton
  derulează la scena unde s-a născut și arată „de unde vine” (formula, fișierul și linia de cod din
  `lant.json`). Când o scenă ajunge la un punct de fixare care e rezultatul pasului, jetonul se naște în
  scenă și coboară pe fir (View Transitions API, element comun); `prefers-reduced-motion`: fără zbor, doar
  opacitate.
- Tranziții între secțiuni: 400 ms, opacitate și translație ≤ 16 px. Fără tooltip-uri cu chenar, fără
  panouri, fără legende.
- Playerul filmului: un buton text („pornește”/„pauză”), o linie de timp de 1 px și ora; săgețile sar 5 s.
- Text secundar cu contrast ≥ 4,5:1 (`#8f8f8f` pe fundal); `linie-3` rămâne doar pentru linii.
- Pe telefon (< 640 px) etichetele mici din SVG se ascund; valorile sunt în rândul HTML de sub scenă.
- O relație afișată trebuie să fie adevărată pentru orice poziție a mânerului (`≤` sau `>` + „patinează”);
  logica stă într-o funcție pură testată pe tot domeniul (`scripts/test_aderenta_web.mjs`).

---

## 13. Ce facem / ce nu facem

| Înainte (clipuri respinse, apoi pilotul cu omuleț) | Acum |
|---|---|
| paletă neon multicoloră; apoi un omuleț cyan | monocrom alb–gri pe negru; culoare doar pentru fenomene cu culoare (căldura) |
| omulețul împinge, se apleacă în vânt, trage de chei | mașina rulează, se oprește, merge constant, pornește; aparatele măsoară |
| aplecarea în vânt „atan(F_ra / 700 N)” (forță inventată) | o săgeată e corectă sau lipsește |
| jetoane cărate în mâini, puse pe sol | jetoane născute la măsurătoare, coborâte pe fir, ridicate de pe fir în formulă |
| un bloc de sol gri care ocupă o treime din cadru | sol care se stinge în 0,20H; spațiu negativ |
| roți cu spițe care par să meargă înapoi | spițe ascuțite doar sub pragul de aliasing, apoi disc mișcat |
| accelerări de „decor”, fără legătură cu datele | v(t) din date; ce nu se poate arăta onest în timp real se taie pe negru |
| ceasuri, gauge-uri, HUD, panouri cu chenar | cotă, riglă, stâlp, grafic, con de frecare, bandă de putere |
| 12–15 elemente de text deodată | cel mult 4 |
| formula ca titlu de la primul cadru | formula ultima, după acțiune și măsură, verificată pe rândul de substituție |
| subtitrări-propoziție | fără propoziții; întrebarea actului doar pe web |
| Inter | EB Garamond + KaTeX |

### Lista de verificare pentru fiecare cadru

1. Pot spune într-o propoziție ce idee arată cadrul?
2. Sunt ≤ 4 elemente de text? Se mișcă cel mult un jeton?
3. Există altă culoare decât griurile? Dacă da, are fenomenul acea culoare?
4. Formula a apărut după mișcare și după aparatul de măsură? Rândul de substituție dă numărul măsurat?
5. Fiecare număr are cheie în `date.json` sau `lant.json`?
6. Fiecare săgeată are punctul de aplicație fizic și lungimea la scara afișată?
7. Viteza roților, accelerația și timpii sunt cei din date?
8. După ultima informație nouă există cel puțin 1 s de liniște?
9. Se vede de unde vine fiecare intrare (jetonul ridicat de pe fir) și unde pleacă rezultatul?


---

## 14. Revizia 4 (după a doua critică) — ce s-a fixat în gramatică

- **Ancora formulelor** (`tema.ts`): rândul formulei la `FORM_Y = 0,15H`, rândurile de substituție sub el la
  pasul `RAND_PAS = 0,068H`; pe orizontală formula stă lângă obiectul măsurat (≤ 0,25W de el), niciodată
  peste mașină. În push-in, formulele sunt fixe pe ecran (`dinEcran`).
- **Mărimi minime**: `T.jetonCompact` 0,019H, `T.jetonNota` 0,014H, bara de scară și ticurile 0,017H,
  etichetele graficelor 0,017H: lizibile și la 50 %.
- **Tăieturile** (`negruAct`): negrul intră în 10 cadre, stă 6, iese în 12; tot textul de dinaintea unei
  tăieturi iese în 12 cadre și s-a stins când începe negrul (`panaLa(k)` = [k − 24, 12]). Nicio ieșire de
  4–6 cadre („pop”).
- **Planul F · x are o singură scară** în actele II și III (`FX`: 10 kN = 0,13H, 10 m = 0,07W), cu axe,
  ticuri la 10 kN și 10 m, fără cifre, doar literele F și x (`AxeFx`). În Actul III dreptunghiul actului II
  stă punctat, stins, la aceeași scară, ca ariile să se compare direct.
- **Banda de putere**: cutiile poartă etichete în versalete („motor”, „transmisie”); căldura e o ramificație
  de 0,08H și trei unde subțiri `caldura` care urcă încet, nu o pată.
- **η_tr = 1 − 0,01**: în Actul II jetonul η_tr se deschide în formulă ca `(1 − 0,01)` (pierderea din date),
  nu ca 0,99 apărut din nimic.
- **F_t(a_doc)** e jeton propriu pe F01 (născut din cota tracțiunii cerute în C4); îl ridică µ necesar (C6) și
  dreptunghiul punctat (C14).
- **Actul I**: tracțiunea care ar ține mașina (M·a + k·v² + F_f) apare ca săgeată-fantomă (contur întrerupt)
  lângă rezistențe, ca să se vadă ce lipsește când mașina rulează liber.
- **Greutatea se aplică în centrul de masă static** (`pilot.f_static` = 0,5, din `ipoteze_masina.json`),
  reacțiunea normală în punctul rezultantei la pornire (`pilot.f_fata`); paritatea
  `f_static − (a/g)·(h/L) = f_fata` e verificată de `extrage_date.mjs`. Mașina se retrage la un contur stins
  cât durează diagrama de forțe.
- **Cursa (Actul III, C1–C3 și C9)**: camera urmărește mașina (arc critic amortizat, ω = 6 rad/s) la 60 px/m
  (mașina ≈ 300 px) și se oprește lin cu stâlpul la 0,75W.
