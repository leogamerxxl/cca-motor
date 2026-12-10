# Prezentarea de susținere

`CCA_Prezentare_Proiect.pptx` este prezentarea proiectului: propulsia electrică cu trei motoare PMSM YASA YM720 (unul față,
două spate), reductoare planetare 1:4, invertoare SiC la 20 kHz, DC-DC cu 4 faze la 800 V și baterie Molicel P50B 190s31p.
Are 42 de slide-uri pe cele 8 secțiuni P12, cu note pentru prezentator pe fiecare slide, gândite pentru ~5 minute pe
student. Numele studenților, coordonatorul, facultatea și anul sunt câmpuri `[...]` de completat.

## Regenerare

```
cd prezentare
npm install
node genereaza_prezentare.js
```

Node.js 18+, `ffprobe`/`ffmpeg` (afișele clipurilor și tăierea clipului Baterie) și `python3` cu Pillow și numpy (figurile
în variantă întunecată). Dacă lipsesc, clipurile se înglobează fără afiș, iar figurile apar pe fond alb. Generatorul nu
rulează Blender, MATLAB sau Remotion: citește doar fișierele pe care acestea le-au produs.

Fonturi: prezentarea folosește Calibri (existent în orice instalare Office). LibreOffice îl înlocuiește cu Carlito, care
are aceleași dimensiuni, deci așezarea rămâne aceeași.

## De unde vin cifrele

Nicio valoare nu este scrisă de mână în generator: toate sunt citite la generare. Subsolul fiecărui slide arată fișierele
din care s-au citit datele lui („Date: …”). Dacă o valoare lipsește, slide-ul arată „—”, iar subsolul spune, cu roșu,
cheia și fișierul din care trebuia să vină.

| Sursa | Folosită pentru |
|---|---|
| `etapa2-calcule/rezultate/rezultate_python.json`, `etapa2-calcule/date/date_documentare.csv` | vehiculul mediu, P2, P3, bateria |
| `etapa3-tema-motor/rezultate/rezultate_python.json`, `etapa3-tema-motor/date/*.json` | tema P4, modelul PMSM d-q, harta de randament, palierul P3 |
| `etapa4-convertoare/rezultate/rezultate_python.json` | DC-DC, invertor, încărcător |
| `etapa*/rezultate/rezultate_matlab.json` | paritatea MATLAB ↔ Python, recalculată la generare (aceeași regulă ca `tools/rezumat_rezultate.py`) |
| `simulink/rezultate/*.json`, `*.png` | rezultatele modelelor Simulink (GitHub Actions) |
| `simulink/README.md` | criteriile testelor CI (toleranța accelerării, intervalul distanței P3, criteriul oscilației U_dc) |
| `simulink/stare_ci.py stare`, `simulink/rezultate/stare_ci.json` | pașii CI și dacă rezultatele corespund fișierelor actuale |
| `media/formule/src/date.json`, `media/formule/out/*.mp4` | cifrele și clipurile cu formule (Remotion) |
| `media/formule/src/scene/Baterie.tsx`, `media/formule/src/Root.tsx` | cadrul la care se taie clipul Baterie și FPS |
| `media/blender/previews/*.png`, `media/blender/video/*.mp4`, `media/blender/README.md` | randările, animațiile și scara pachetului |
| `design/*/model.mjs`, `design/*/shots/*.png` | ampatamentul mașinii electrice, capturile figurilor interactive |

## Media și dimensiunea fișierului

- Înglobate ca video: `xray_reveal.mp4`, `celula.mp4`, `masina_turnanta.mp4`, `scheletul.mp4` și cele 10 clipuri cu formule
  (`media/formule/out/<Nume>.mp4`), fiecare pe slide-ul unde se folosește fizica respectivă.
- `motor_explodat.mp4` și `pachet_explodat.mp4` se înglobează numai dacă există la generare și au o durată validă
  (`ffprobe` > 0,5 s, ca să nu se ia un fișier încă în randare). Altfel slide-ul folosește randarea statică
  (`motor_explodat_it3.png`, `pachet_explodat_it3.png`). După terminarea randării, rulați din nou generatorul.
- Bugetul este de ~80 MB. Dacă se depășește, cele mai mari clipuri Blender sunt înlocuite cu imaginea statică; generatorul
  afișează care clipuri au fost înglobate și care au fost înlocuite.
- Caroseria 3D este modelul X290 (cu motor termic, ampatament 2 951 mm, ~1,87 m de podea între punți), nu mașina electrică
  (3 040 mm). De aceea pachetul de 2,34 m este scalat cu 0,79 numai în scenele cu caroseria. Slide-urile de separare 7 și
  13 spun asta explicit; pe platforma proiectului (slide-ul 32) pachetul este la scara 1:1.
- Clipul `Baterie.mp4` se înglobează tăiat (ffmpeg) înainte de comparația cu un pachet de 400 V: scena afirmă că la 400 V
  pierderile din celule ar fi de 4 ori mai mari, ceea ce nu este corect (un pachet de 400 V cu aceeași energie are
  rezistența internă de 4 ori mai mică și aceleași pierderi în celule; numai pierderile în conductoarele cu secțiune fixă
  scad de 4 ori). Tăierea se face cât timp scena conține `P_J_400V`; după corectarea ei în `media/formule`, generatorul
  înglobează clipul întreg.
- Randările statice sunt 1280×720, iar clipurile 960×540. Pentru proiectoare Full HD merită randate din nou la 1920×1080;
  generatorul le preia automat de la aceleași căi.
- Figurile cu grafice (Python/Simulink) sunt convertite la generare într-o variantă întunecată (inversare cu rotirea
  nuanței cu 180°), iar unde slide-ul discută numai unele panouri, acestea sunt decupate automat.

## Tranziții și redarea clipurilor

pptxgenjs nu scrie tranziții și nici pornirea automată a clipurilor, așa că generatorul le adaugă direct în XML-ul
slide-urilor după scriere:

- **Fade** (Estompare) lent pe slide-urile de separare, rapid pe celelalte.
- **Morph** între slide-urile consecutive cu aceeași așezare (eticheta, titlul, coloana de cifre mari și caseta media sunt
  în aceleași poziții și au aceleași nume de obiect). Versiunile de PowerPoint fără Morph folosesc Fade.
- Clipurile pornesc automat la afișarea slide-ului (nod de temporizare „după efectul anterior”).

Pentru a verifica sau schimba manual: fila Tranziții, respectiv clipul → Redare → Pornire.

## Credite

Slide-ul 42 listează creditele. Caroseria: Mercedes-AMG GT 4-Door Coupé (X290), model 3D de ZapupaNekra, Sketchfab,
licență CC BY 4.0 (proveniența modelului nu poate fi verificată independent, vezi `media/blender/README.md`). Grupul de propulsie a fost modelat în acest proiect. Randări: Blender; animații cu formule: Remotion;
figurile interactive: anatomy kit (MIT, `design/LICENSE-anatomy-kit`). Numele Mercedes/AMG, YASA, Molicel și Wolfspeed sunt
folosite doar descriptiv; nu am adăugat sigle.

Prezentarea web (`prezentare/web/index.html`) se construiește separat; slide-ul 41 trimite la ea și la cele cinci figuri
interactive din `design/`.
