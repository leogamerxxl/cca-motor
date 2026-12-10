# Prezentarea de susținere

Prezentarea proiectului: propulsia electrică cu trei motoare PMSM YASA YM720 (unul față, două spate), reductoare planetare
1:4, invertoare SiC la 20 kHz, DC-DC cu 4 faze la 800 V și baterie Molicel P50B 190s31p. Are 42 de slide-uri pe cele 8
secțiuni P12, cu note pentru prezentator pe fiecare slide, gândite pentru ~5 minute pe student. Numele studenților,
coordonatorul, facultatea și anul sunt câmpuri `[...]` de completat.

## Cele două fișiere

| Fișier | Ce conține | În git |
|---|---|---|
| `CCA_Prezentare_Proiect.pptx` | **varianta ușoară** (sub 15 MB): niciun video înglobat; pe fiecare slide cu animație apare imaginea-afiș la rezoluția întreagă (cadrul final al clipului cu formulă, respectiv randarea statică Blender). Notele prezentatorului spun „▶ video în varianta completă / prezentarea web” și calea clipului; pe slide nu apare nicio mențiune. | da |
| `CCA_Prezentare_Proiect_video.pptx` | **varianta completă** (~65 MB sau mai mult, după rezoluția clipurilor): aceleași slide-uri, cu toate clipurile înglobate (6 animații Blender și 10 clipuri cu formule), pornite automat la intrarea pe slide. | nu (`prezentare/.gitignore`) |

Varianta completă nu se păstrează în git (fiecare regenerare ar adăuga ~60 MB în istoric): se generează local cu comanda de
mai jos sau se primește separat (stick USB, link). Pentru susținere se folosește varianta completă sau prezentarea web
(`web/index.html`), care redă aceleași clipuri direct din `media/`.

## Regenerare

```
cd prezentare
npm install
node genereaza_prezentare.js                       # ambele variante
node genereaza_prezentare.js --varianta=usoara     # numai CCA_Prezentare_Proiect.pptx
node genereaza_prezentare.js --varianta=video      # numai CCA_Prezentare_Proiect_video.pptx
```

Ambele variante ies din același cod (`genereaza_prezentare.js`); singura diferență este dacă clipurile se înglobează sau
se pune afișul lor. Node.js 18+, `ffprobe`/`ffmpeg` (afișele, durata și rezoluția clipurilor) și `python3` cu Pillow și
numpy (figurile în variantă întunecată). Dacă lipsesc, clipurile se înglobează fără afiș, iar figurile apar pe fond alb.
Generatorul nu rulează Blender, MATLAB sau Remotion: citește doar fișierele pe care acestea le-au produs.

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
| `media/blender/previews/*.png`, `media/blender/video/*.mp4`, `media/blender/README.md` | randările, animațiile și scara pachetului |
| `design/*/model.mjs`, `design/*/shots/*.png` | ampatamentul mașinii electrice, capturile figurilor interactive |

## Media

- Clipuri: `xray_reveal.mp4`, `scheletul.mp4`, `masina_turnanta.mp4`, `motor_explodat.mp4`, `pachet_explodat.mp4`,
  `celula.mp4` (`media/blender/video/`) și cele 10 clipuri cu formule (`media/formule/out/<Nume>.mp4`), fiecare pe slide-ul
  unde se folosește fizica respectivă. Un clip Blender se folosește numai dacă are o durată validă la generare (`ffprobe`
  > 0,5 s, ca să nu se ia un fișier încă în randare); altfel slide-ul are randarea statică din `media/blender/previews/`.
- Clipurile Blender pot fi la 960×540 sau la 1920×1080: se înlocuiesc pe loc când se termină o nouă randare, iar
  generatorul le citește rezoluția cu `ffprobe`. Imaginea fixă a unui shot (afișul în varianta completă, imaginea de pe
  slide în cea ușoară) este randarea statică din `previews/`; dacă clipul are rezoluție mai mare decât ea, se folosește
  ultimul cadru al clipului, la rezoluția lui. După terminarea randărilor, rulați din nou generatorul.
- Afișul unui clip cu formulă este cadrul cu concluzia, cu 1,2 s înainte de final, la rezoluția clipului (același cadru
  ca în prezentarea web).
- Varianta completă are o plasă de siguranță de 250 MB: peste ea, cele mai mari clipuri Blender devin imagini statice
  (generatorul afișează ce a înglobat). Varianta ușoară avertizează dacă trece de 15 MB.
- Caroseria 3D este modelul X290 (cu motor termic, ampatament 2 951 mm, ~1,87 m de podea între punți), nu mașina electrică
  (3 040 mm). De aceea pachetul de 2,34 m este scalat cu 0,79 numai în scenele cu caroseria. Slide-urile de separare 7 și
  13 spun asta explicit; pe platforma proiectului (slide-ul 32) pachetul este la scara 1:1.
- Figurile cu grafice (Python/Simulink) sunt convertite la generare într-o variantă întunecată (inversare cu rotirea
  nuanței cu 180°), iar unde slide-ul discută numai unele panouri, acestea sunt decupate automat.

## Tranziții și redarea clipurilor

pptxgenjs nu scrie tranziții și nici pornirea automată a clipurilor, așa că generatorul le adaugă direct în XML-ul
slide-urilor după scriere:

- **Fade** (Estompare) lent pe slide-urile de separare, rapid pe celelalte.
- **Morph** între slide-urile consecutive cu aceeași așezare (eticheta, titlul, coloana de cifre mari și caseta media sunt
  în aceleași poziții și au aceleași nume de obiect). Versiunile de PowerPoint fără Morph folosesc Fade.
- Clipurile pornesc automat la afișarea slide-ului (nod de temporizare „după efectul anterior”).

Pornirea automată există numai în varianta completă. Pentru a verifica sau schimba manual: fila Tranziții, respectiv
clipul → Redare → Pornire.

## Credite

Slide-ul 42 listează creditele. Caroseria: Mercedes-AMG GT 4-Door Coupé (X290), model 3D de ZapupaNekra, Sketchfab,
licență CC BY 4.0 (proveniența modelului nu poate fi verificată independent, vezi `media/blender/README.md`). Grupul de propulsie a fost modelat în acest proiect. Randări: Blender; animații cu formule: Remotion;
figurile interactive: anatomy kit (MIT, `design/LICENSE-anatomy-kit`). Numele Mercedes/AMG, YASA, Molicel și Wolfspeed sunt
folosite doar descriptiv; nu am adăugat sigle (sigla vizibilă pe caroserie face parte din modelul 3D).

Prezentarea web (`prezentare/web/index.html`) se construiește separat; slide-ul 41 trimite la ea și la cele cinci figuri
interactive din `design/`.
