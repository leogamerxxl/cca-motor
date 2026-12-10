# media/blender — randări și animații Blender

Scripturi Python pentru **Blender 4.2 LTS** (Cycles), care construiesc procedural scenele prezentării CCA:
Mercedes-AMG GT 4-Door Coupé (X290) cu grupul de propulsie electric montat (3 × YASA YM720, două reductoare
planetare 1:4 la spate, invertoare SiC, DC-DC cu 4 faze la 800 V, pachet 190s31p din celule Molicel P50B),
apoi cadrele animate ale filmului (secvențe PNG + MP4).

Totul e generat din cod: nicio descărcare la rulare, niciun add-on, niciun număr aleator (scripturile sunt
deterministe). Singurul fișier extern este **modelul 3D al mașinii**, care nu e în git (vezi mai jos).

Toate comenzile de mai jos se rulează **din rădăcina proiectului** (`cca-motor/`). Pe Linux, `blender42` este
executabilul Blender 4.2; pe Windows folosiți calea completă către `blender.exe` (secțiunea „Windows”).

---

## 1. Scripturile

| Script | Ce face | Are nevoie de modelul mașinii? |
|---|---|---|
| `masina.py` | Importă FBX-ul X290, păstrează un singur set coerent de piese (modelul e un „showroom” cu variante suprapuse), **scoate tot ce ține de motorul termic** (motor V8, cutie, cardan, diferențiale, evacuare, rezervor), reface roțile, discurile și etrierele, pune materialele (vopsea grafit / alb, sticlă, X-ray), empty-urile `POS_motor_fata`, `POS_motor_spate_st/dr`, `POS_pachet` măsurate din roți, trei studiouri (tunel ca în 3.webp / negru / platou) și camerele `CAM_erou_34`, `CAM_sus_34`, `CAM_profil`, `CAM_xray`. Salvează `build/x290_curat.blend` și `build/masina.blend`. | da (`assets/x290/x290.fbx`) |
| `masina_sl63.py` | Varianta veche, de rezervă, cu Mercedes-AMG SL 63 (roadster cu 2 uși, *stand-in*). Se apelează cu `masina.py -- --masina sl63`. | da (`assets/sl63/`) |
| `componente.py` | Componentele, la calitate „de reclamă”: motorul YM720 (explodat, secționat), unitatea spate (YM720 + planetar 1:4 + invertor SiC), celula P50B, modulul 10s31p, pachetul 190s31p cu BDU, DC-DC-ul, platforma „skateboard”. Fiecare piesă e un obiect separat, cu proprietatea `explodare` și drivere (animația cheiază doar `factor_explodare` pe ansamblu). Salvează `build/componente.blend`. | nu |
| `scena_completa.py` | Scena-erou: mașina din `masina.py` + grupul de propulsie din `componente.py`, așezat prin căutare de coliziuni (0 intersecții triunghi cu triunghi), cabluri HV rutate A*, un studio și 4 moduri (`vopsea`, `xray`, `schelet`, `explodat`) → cadrele-cheie `previews/cheie_*.png` și `build/scena_completa.blend`. | da |
| `randare_shoturi.py` | **Shot-urile animate** (secțiunea 4): secvențe PNG în `build/frames/<shot>/` și MP4 în `video/<shot>.mp4`. Folosește `scena_completa.py` și `componente.py` ca biblioteci (nu le modifică). | da, pentru cele 3 shot-uri cu mașina |
| `car_studio.py`, `powertrain.py` | Prima iterație (caroserie generică procedurală, piese în engleză). Înlocuite de `masina.py` și `componente.py`; păstrate pentru istoric. | nu |

Ieșiri:

* `previews/` — previzualizări PNG (≤ 1,5 MB fiecare, urmărite în git);
* `build/` — fișiere `.blend`, cadrele animațiilor (`build/frames/`); **ignorat de git**, se regenerează;
* `video/` — MP4-urile finale (≤ 12 MB fiecare).

Convenția de coordonate, comună tuturor scripturilor: metri, +X înainte (botul mașinii), +Y stânga, Z în sus,
solul la z = 0, originea în centrul ampatamentului. În interiorul pieselor, `componente.py` scrie în milimetri
(`S = 0.001`).

---

## 2. Modelul mașinii (nu e în git)

**Mercedes-AMG GT 4-Door Coupé (X290)**, autor **ZapupaNekra**, publicat pe **Sketchfab** sub licența
**CC BY** (Creative Commons Attribution). După numele materialelor din fișier (`etk800*`, `bastion_engine`,
`rollcage` …), modelul pare convertit dintr-un mod pentru jocul **BeamNG.drive**. Licența CC BY de pe
Sketchfab o declară autorul încărcării; proveniența geometriei originale nu o putem verifica, de aceea
modelul **nu se publică în git** (`assets/` e în `.gitignore`), iar orice imagine sau video publicat trebuie să
poarte atribuirea, de exemplu:

> Model 3D: „Mercedes-AMG GT 4-Door Coupé” de ZapupaNekra (Sketchfab), licență CC BY 4.0.

### Cum îl obțineți

1. Pe [sketchfab.com](https://sketchfab.com) căutați „Mercedes-AMG GT 4-Door Coupe” și alegeți modelul
   autorului **ZapupaNekra** (aveți nevoie de un cont Sketchfab gratuit).
2. **Download 3D Model** → formatul **FBX** (conversia automată a Sketchfab).
3. Dezarhivați și copiați fișierul `.fbx` ca:

   ```
   media/blender/assets/x290/x290.fbx
   ```

   (creați folderele `assets/x290/` dacă nu există). Numele trebuie să fie exact `x290.fbx`.
4. Verificare: `blender42 -b -P media/blender/masina.py -- --verificare` trebuie să scrie în jurnal
   `import: 175 obiecte mesh în FBX` și apoi `dimensiuni: L=5.064 …, ampatament 2.921`, și să producă
   `previews/masina_x290_verificare.png`. Dacă numărul de obiecte diferă, fișierul descărcat e altă versiune
   a modelului, iar tabelele de piese din `masina.py` (`PIESE_STERSE`, `MUTARI`, `SUSPENSIE` …) trebuie
   revăzute.

### Rezerva: SL 63 (`masina_sl63.py`)

Dacă X290 nu e disponibil, `masina.py -- --masina sl63` rulează vechea scenă cu **Mercedes-AMG SL 63 (2022)**:
fișierele în `media/blender/assets/sl63/` (`FINAL_MODEL_22.fbx` + texturile `T_*.png`, 49 de fișiere). SL 63 e
un roadster cu 2 uși folosit doar ca înlocuitor: proporțiile, ampatamentul și ecartamentul nu sunt ale GT
4-door. Rezerva acoperă doar imaginile statice din `masina.py`; `scena_completa.py` și shot-urile cu mașina
din `randare_shoturi.py` au nevoie de X290. Shot-urile cu componente (`motor_explodat`, `pachet_explodat`,
`celula`) nu au nevoie de niciun model extern.

---

## 3. De unde vin cotele componentelor

Toate dimensiunile din `componente.py` (blocul `COTE`, la începutul fișierului) sunt luate din modelele pure
ale figurilor de proiect, `design/*/model.mjs` — aceleași numere pe care le afișează figurile și textul:

| Componentă | Sursa | Ce se ia de acolo |
|---|---|---|
| Motor YASA YM720 | `design/motor-ym720/model.mjs` | Ø345 × 123 mm (singurele cote publicate de YASA), 18 crestături / 20 de magneți, razele statorului și rotorului (figura proiectului); 350 kW / 700 N·m vârf |
| Reductor planetar 1:4 | `design/unitate-propulsie-spate/model.mjs` | soare 24 / 3 sateliți 24 / coroană 72 dinți, modul 3 → i = 1 + 72/24 = 4 |
| Celula Molicel P50B | `design/modul-baterie/model.mjs` | Ø21,55 × 70,15 mm (fișa tehnică 80122 v1.1) |
| Modulul 10s31p | `design/modul-baterie/model.mjs` | 760 × 212 × 82 mm, 10 rânduri × 31 celule, pas 22,4 mm, cotele suporturilor și barelor |
| Pachetul 190s31p | `design/pachet-baterie/model.mjs`, `design/grup-propulsie/model.mjs` | 2 340 × 1 712 × 140 mm, 19 module, BDU, canalul central |
| Vehiculul (platforma) | `design/grup-propulsie/model.mjs` | ampatament 3 040 mm, ecartamente 1 680 / 1 650 mm, anvelope 265/35 R21 și 305/30 R21 |

Observație importantă (din `scena_completa.py`): pachetul e dimensionat pentru ampatamentul de 3 040 mm din
`design/grup-propulsie`, iar X290 din model are 2 921 mm, deci ~1,87 m de podea între punți. În scena cu mașina,
pachetul e scalat uniform cu **0,79** ca să încapă (valoarea e în `PROP_Pachet["scara"]`); toate celelalte
componente sunt la scară reală. În shot-urile `pachet_explodat` și `celula` pachetul și celula sunt la 1:1.

De ce: 3 040 mm este ampatamentul noului AMG GT 4-door electric (2026, vehiculul de referință din etapa 1),
iar caroseria 3D disponibilă este X290-ul cu motor termic (2018–2025, ampatament real 2 951 mm). Scalarea
e deci o limită a modelului 3D, nu a dimensionării pachetului; pe caroseria electrică pachetul ar avea
~9–12 cm în plus de podea între punți.

---

## 4. Shot-urile animate (`randare_shoturi.py`)

| Shot | Durată | Ce se vede |
|---|---|---|
| `masina_turnanta` | 4 s | Dolly / orbită lentă și joasă în jurul X290 grafit (3/4 față → flanc), în studioul-tunel cu lămpi liniare (3.webp); lămpile fixe dau paralaxă, reflexiile alunecă pe caroserie. |
| `xray_reveal` | 4 s | Un plan de scanare cyan trece de la bot spre spate; în urma lui vopseaua devine înveliș X-ray și apar grupul de propulsie și celulele luminoase (cadrul-cheie K2); camera urcă. |
| `scheletul` | 4 s | Caroseria se ridică vertical și iese din cadru; rămân roțile, suspensia, leagănele, lonjeroanele și grupul de propulsie; la final capacul pachetului se ridică (K3, ca în 6.webp). |
| `motor_explodat` | 5 s | Un YM720 pe fundal negru se explodează de-a lungul axei (capace, rotoare, magneți, stator cu bobine, carcasă, arbore), cu orbită de cameră (5.webp). |
| `pachet_explodat` | 5 s | Pachetul închis, în studio albastru-închis; straturile urcă (cuva rămâne pe podea, capacul sus, ca în 7.png), iar celulele se aprind cyan. |
| `celula` | 3 s | Apropiere macro pe o celulă P50B în picioare pe barele de cupru ale modulului, f/2.8, 100 mm. |

Toate mișcările folosesc o curbă „smootherstep” (pornire și oprire line), cu camera cheiată cadru cu cadru.
Cum e făcută tranziția X-ray: în fiecare cadru al tranziției se randează două imagini cu aceeași cameră
(vopsea + pasul *Position*, apoi X-ray), iar masca se calculează din poziția în lume a fiecărui pixel. Cadrele
din tranziție durează deci de două ori mai mult. Dunga cyan apare doar unde planul taie suprafețele oblic
(praguri, montanți, plafon), ca să nu se aprindă ca niște pete suprafețele paralele cu el (tetierele văzute
prin geam). Straturile se păstrează în `build/frames/xray_reveal/_straturi/`, deci masca și dunga se pot
ajusta și recompune cu `--recompune`, fără randare.

Fiecare MP4 codat produce și `previews/video_<shot>.png`, cadrul din mijlocul video-ului, pentru verificare.

### Argumente

```
--shot NUME[,NUME]   sau  --toate
--res LxH            rezoluția          (CPU: 960x540   | --gpu: 1920x1080)
--spp N              eșantioane Cycles  (CPU: 24        | --gpu: 128), denoiser OpenImageDenoise
--fps N              cadre/s randate    (CPU: 12, iar ffmpeg interpolează la 24 cu minterpolate=fps=24:mi_mode=mci
                                         | --gpu: 24, fără interpolare)
--gpu                Cycles pe GPU, CUDA (GTX 1060); --optix doar dacă driverul îl suportă
--cadre prim,mijloc  test: doar aceste cadre (numere sau prim / mijloc / ultim), în build/frames/<shot>_test/,
                     fără video
--refa               randează din nou și cadrele existente (altfel reia de unde a rămas)
--recompune          xray_reveal: refă doar compunerea tranziției din straturile păstrate
                     (build/frames/xray_reveal/_straturi/), fără randare
--doar-video         doar recodează MP4-ul din cadrele existente
--fara-video         doar cadrele
--ffmpeg CALE        calea către ffmpeg, dacă nu e în PATH
--salveaza           salvează și build/shot_<nume>.blend (scena animată, de deschis în Blender)
--verifica-gpu       listează dispozitivele CUDA / OptiX văzute de Blender și iese
```

Video: H.264 (High), `yuv420p`, CRF 20, 24 cadre/s, `+faststart`. Dacă un MP4 depășește 12 MB, scriptul îl
recodează automat cu CRF 22, 24 … Fără ffmpeg, scriptul codează cu codorul din Blender (H.264, calitate
„High” = CRF 20), dar **fără interpolare**: în acest caz randați direct la 24 fps (`--fps 24`). Codorul din
Blender se poate forța cu `--ffmpeg niciunul` (verificat: aceleași culori ca PNG-urile).

Reluare: dacă randarea se oprește, aceeași comandă continuă de la primul cadru lipsă. Cadrele vechi se șterg
automat dacă se schimbă rezoluția, eșantioanele sau fps-ul (`build/frames/<shot>/setari.json`).

### Linux (aici, CPU)

```bash
# test: primul cadru și cel din mijloc ale fiecărui shot (~5 min)
blender42 -b -P media/blender/randare_shoturi.py -- --toate --cadre prim,mijloc --res 640x360 --spp 16
# un shot complet, cu valorile implicite CPU (960x540, 24 spp, 12 fps -> 24 fps interpolat)
blender42 -b -P media/blender/randare_shoturi.py -- --shot celula
# toate
blender42 -b -P media/blender/randare_shoturi.py -- --toate
```

Timpi aici (4 nuclee CPU, fără GPU, 960x540, 24 spp, 12 fps):

| Shot | Cadre randate | Timp | Observație |
|---|---|---|---|
| `celula` | 36 | ~13 min (măsurat) | ~21 s / cadru |
| `xray_reveal` | 48 | ~48 min (măsurat) | +1 min construcția scenei; cadrele din tranziție (30) au două randări, ~60 s / cadru |
| `masina_turnanta`, `scheletul` | 48 + 48 | ~15–20 min fiecare (estimat din cadrele de test) | + ~1 min construcția scenei |
| `motor_explodat`, `pachet_explodat` | 60 + 60 | ~15–25 min fiecare (estimat) | |

Codarea ffmpeg (cu interpolarea 12 → 24 fps) durează câteva secunde pe shot.

---

## 5. Windows, Blender 4.2 și GTX 1060 6 GB

### O singură dată

1. **Blender 4.2 LTS** de pe [blender.org/download/lts/4-2](https://www.blender.org/download/lts/4-2/)
   (instalatorul `.msi`). Calea implicită a executabilului este:

   ```
   C:\Program Files\Blender Foundation\Blender 4.2\blender.exe
   ```

2. **Driver NVIDIA** recent (Game Ready sau Studio). Cycles pe CUDA cere un driver 470 sau mai nou; GTX 1060
   (Pascal, compute capability 6.1) e suportat. OptiX funcționează pe Pascal doar cu drivere recente și e mai
   lent decât pe plăcile RTX, deci folosiți **CUDA** (`--gpu`).
3. **ffmpeg** (pentru MP4), în PowerShell:

   ```powershell
   winget install --id Gyan.FFmpeg -e
   ```

   Închideți și redeschideți PowerShell, apoi verificați cu `ffmpeg -version`.
4. Modelul mașinii în `media\blender\assets\x290\x290.fbx` (secțiunea 2).

### Comenzile (PowerShell, din rădăcina proiectului)

```powershell
cd C:\cale\catre\cca-motor
$blender = "C:\Program Files\Blender Foundation\Blender 4.2\blender.exe"

# 1) GPU-ul e văzut de Blender?  Trebuie să apară „CUDA: NVIDIA GeForce GTX 1060 6GB”
& $blender -b -P media\blender\randare_shoturi.py -- --verifica-gpu

# 2) test rapid pe GPU: două cadre din fiecare shot, la rezoluție mică
& $blender -b -P media\blender\randare_shoturi.py -- --toate --gpu --cadre prim,mijloc --res 960x540 --spp 32

# 3) toate shot-urile, calitate finală: 1920x1080, 128 spp, 24 fps (fără interpolare)
& $blender -b -P media\blender\randare_shoturi.py -- --toate --gpu

# un singur shot, cu jurnalul salvat într-un fișier
& $blender -b -P media\blender\randare_shoturi.py -- --shot motor_explodat --gpu *> randare_motor.log

# ffmpeg nu e în PATH?  dați calea explicit
& $blender -b -P media\blender\randare_shoturi.py -- --shot celula --gpu --ffmpeg "C:\ffmpeg\bin\ffmpeg.exe"

# cadrele-cheie statice ale scenei complete, pe GPU
& $blender -b -P media\blender\scena_completa.py -- --mod toate --gpu --res 1920 1080 --spp 256
```

Atenție la sintaxă: argumentele scriptului vin **după `--`**; `&` este necesar în PowerShell pentru o cale cu
spații. Construcția scenei cu mașina (căutarea pozițiilor, rutarea cablurilor) rulează pe procesor și durează
1–2 minute înainte de primul cadru; restul e pe GPU. Shot-urile din familii diferite pornesc câte un proces
Blender separat, unul după altul.

### Cum verificați că randează pe GPU

* În jurnal, la începutul fiecărui shot trebuie să apară
  `[componente] GPU: CUDA, ['NVIDIA GeForce GTX 1060 6GB']` și `Cycles pe GPU: 1920x1080, 128 spp, 24 cadre/s`.
  Dacă apare `GPU indisponibil (…); randez pe CPU` sau `Cycles pe CPU`, GPU-ul **nu** e folosit (driver lipsă /
  prea vechi, sau Blender pornit pe placa integrată).
* `--verifica-gpu` listează dispozitivele CUDA și OptiX; listă goală = Blender nu vede placa.
* În timpul randării, într-un al doilea PowerShell: `nvidia-smi -l 1` — `blender.exe` apare la „Processes”,
  „GPU-Util” stă aproape de 100 % și memoria folosită crește (scena cea mai grea are ~3 GB din cei 6 GB).
* În Task Manager → Performance → GPU 0, schimbați unul dintre grafice (meniul derulant de deasupra lui) pe
  **Cuda**: graficul „3D” rămâne aproape gol la randarea Cycles, „Cuda” trebuie să fie plin.
* Denoiser-ul OpenImageDenoise rulează pe procesor pe plăcile Pascal; scurtele vârfuri de CPU de la finalul
  fiecărui cadru sunt normale.

Dacă placa rămâne fără memorie („Out of memory in CUDA”), randați shot-urile pe rând (`--shot …`) și închideți
alte programe care folosesc GPU-ul (browsere, jocuri).

---

## 6. Observații și limitări cunoscute

* Pachetul e la scara 0,79 în mașină (secțiunea 3) — o constatare de proiect, nu o eroare de randare.
* Leagănele tubulare noi înlocuiesc subcadrele motorului termic; bara stabilizatoare **față** nu e modelată.
* În `masina_turnanta` și `xray_reveal`, lumina de contur de sus-spate (`V_contur_sus`) e stinsă: se reflecta ca
  o pată albă în muchia plafonului de deasupra oglinzii (observația rămasă la cadrul-cheie K1). În `xray_reveal`
  e stins și conturul spate-stânga (`V_contur_spate_st`): din camera ridicată apărea ca o pată albă pe plafonul
  de sticlă. Ambele au fost găsite stingând luminile pe rând; `scena_completa.py` rămâne neschimbat.
* În `pachet_explodat`, cheia și lateralul nu apar în reflexii (în placa de răcire din aluminiu periat lăsau o pată
  arsă la jumătatea explodării); straturile de jos (cuva, placa) ies de aceea închise la culoare, citite prin
  contur. Shot-ul a fost verificat doar pe cadre de test (640x360), nu randat complet aici.
* `masina_turnanta`, `scheletul` și `motor_explodat` au fost verificate tot pe cadre de test (primul / mijlocul /
  ultimul); complet randate și codate aici sunt `celula` și `xray_reveal` (`video/`).
* Interpolarea 12 → 24 fps (`minterpolate`, mod `mci`) poate lăsa mici artefacte pe marginile pieselor care se
  mișcă repede sau pe sticla X-ray; pentru varianta finală randați direct la 24 fps (`--gpu` o face implicit).
* În `scheletul`, cuva pachetului are aluminiu brut și sub mașina vopsită (stratul negru anti-pietriș din
  cadrul-cheie K1 nu se poate anima).
