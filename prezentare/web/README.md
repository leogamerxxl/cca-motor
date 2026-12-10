# Prezentarea web (cinematică)

Prezentarea de susținere a proiectului, ca pagină web: 43 de diapozitive în cele 8 secțiuni cerute de P12. Durata fiecărei secțiuni nu este fixată de mână: generatorul o estimează din notele prezentatorului (130 de cuvinte pe minut, iar pe diapozitivele cu clip cel puțin durata clipului), o scrie pe diapozitivul 3 și o afișează la construire (la ultima construire: între 4,2 și 6,8 minute pe secțiune, ≈ 39 de minute în total). O secțiune sub 4 minute apare ca avertisment. Imaginile Blender, clipurile cu formule și figurile interactive formează un singur drum al camerei: mașina vopsită, scanarea X-ray, scheletul, vederea explodată, componentele, apoi din nou mașina.

| Fișier | Rol |
|---|---|
| `build.mjs` | generatorul: citește datele proiectului și scrie `index.html` și `vendor/fonturi.css` |
| `index.html` | **generat**, nu se editează de mână |
| `deck.css`, `deck.js` | stilul și motorul prezentării (tranziții, navigare, note, prezentare generală) |
| `posters/*.jpg` | cadrele-afiș ale clipurilor cu formule și, pentru clipurile Blender la 1920 × 1080, `blender_<nume>.jpg` (regenerate cu ffmpeg când clipul este mai nou) |
| `vendor/fonts/` | Inter și KaTeX, locale (licențe în `vendor/fonts/LICENTE.txt`); `vendor/fonturi.css` le încorporează |

## Construire

```bash
cd prezentare/web
node build.mjs
```

Este nevoie doar de Node ≥ 18. `ffmpeg`/`ffprobe` sunt opționale: dacă lipsesc, rămân afișele existente, iar clipurile Blender stau în cadru. Generatorul afișează numărul de diapozitive pe secțiune, paritatea MATLAB = Python și avertismentele (de exemplu un video Blender care nu este încă randat).

## Deschidere

- **Direct:** dublu clic pe `index.html` (file://). Merg toate diapozitivele, clipurile și figurile interactive. Singura diferență: din file:// pagina nu poate măsura conținutul figurilor interactive, deci acestea rămân la scara 1 și partea de jos se vede derulând în figură.
- **Recomandat pentru susținere:** un server local din rădăcina depozitului:

  ```bash
  python3 -m http.server 8000
  # apoi http://localhost:8000/prezentare/web/
  ```

  Așa figurile interactive se micșorează automat ca planșa să încapă în cadru, iar textul lor descriptiv (pe care diapozitivul îl spune deja) este ascuns. Se folosește varianta luminoasă a fiecărei figuri (`*-light.html`), lizibilă pe proiector.

Media se referă relativ la rădăcina depozitului (`../../media/…`, `../../design/…`, `../../simulink/rezultate/…`), deci dosarul `prezentare/web` trebuie să rămână în depozit. Nu se folosește niciun CDN și nicio conexiune la internet.

## Comenzi

| Tastă | Acțiune |
|---|---|
| → ↓ PageDown Spațiu Enter, clic | diapozitivul următor (clic în stânga ecranului: înapoi) |
| ← ↑ PageUp Backspace | diapozitivul anterior |
| Home / End | primul / ultimul diapozitiv |
| N | notele vorbitorului, cu cronometru |
| O | toate diapozitivele (clic pe unul pentru salt) |
| F | ecran complet |
| Esc | închide notele sau prezentarea generală |

- Adresa conține diapozitivul curent: `index.html#/14`; reîncărcarea păstrează poziția.
- Bara de jos are câte un segment pe secțiune; clic pe segment = salt la începutul secțiunii.
- Clic pe un clip cu formulă îl reia. Clipurile pornesc singure, fără sunet, la intrarea pe diapozitiv.
- Pe figurile interactive, mouse-ul și săgețile comandă figura cât timp mouse-ul este pe ea; la ieșire tastatura revine la prezentare.
- `index.html?rm=1` sau setarea de sistem „reducerea mișcării” (prefers-reduced-motion): tranzițiile devin tăieturi simple, textul apare direct, iar mișcarea Ken Burns și grăunțele filmului se opresc.

## De unde vin numerele

Nicio valoare nu este scrisă de mână. `build.mjs` le citește la fiecare construire din:

- `etapa2-calcule/rezultate/*.json`, `etapa2-calcule/date/*` (documentare, P1–P3)
- `etapa3-tema-motor/rezultate/*.json`, `etapa3-tema-motor/date/motor_ales.json` (PMSM, reductor)
- `etapa4-convertoare/rezultate/*.json` (DC-DC, invertor, încărcător)
- `simulink/rezultate/*.json` și starea testelor GitHub Actions (`python3 simulink/stare_ci.py stare`, cu `simulink/rezultate/stare_ci.json` ca rezervă)
- `media/formule/src/date.json` (valorile din clipurile cu formule)

Fiecare valoare are în `title` (la trecerea mouse-ului) fișierul și cheia din care vine, iar fiecare diapozitiv are linia „sursa:”. Dacă o valoare lipsește, apare „—” urmat de fișierul din care ar trebui să vină, iar generatorul o listează la final.

## Ce trebuie completat înainte de susținere

Câmpurile portocalii între paranteze drepte:

- diapozitivul 2 (Date de identificare): facultatea, subgrupa, anul școlar, studenții, cadrul didactic, în `build.mjs`, secțiunea „1. DATE DE IDENTIFICARE”;
- „Prezintă: [Nume Prenume]” pe diapozitivele de separare (funcția `divider`) și pe diapozitivul 3 (structura).

După modificare: `node build.mjs`.

## Onestitate

- **Cerința de 30 % energie rămasă la sfârșitul ciclului P3 nu este îndeplinită**: 13,9 % cu 3 motoare cuplate și 28,5 % cu motoarele nefolosite decuplate (din `simulink/rezultate/vehicul_autonomie.json`; SOC-ul corespunzător este 17,1 % și 32,8 %). Diapozitivele 38, 39 și 42 o spun explicit. Diapozitivul 38 și clipul „Autonomie” folosesc aceeași formulă exactă, f_E = ∫₀^SOC OCV dq / ∫₀¹ OCV dq (`simulink/rezerva_energie.m`), cu energiile în kWh (de exemplu 14,65 / 105,76 kWh = 13,9 %).
- **0–100 km/h**: 3,74 s față de 3,66 s din P2 este marcat „≈ DA” cu toleranța testului automat (±0,4 s față de P2, din `simulink/README.md`), aceeași în prezentarea web și în PPTX și scrisă pe diapozitiv. Valoarea declarată de producători, 2,24 s, apare pe un rând separat cu „NU”: ar cere aderența µ = 1,29.
- **Tensiunea bus-ului în testul Simscape de slăbire a câmpului urcă la 843 V**, peste maximul de 800 V al motorului, și oscilează spre sfârșitul rampei. Diapozitivele 32, 39, 41 și 42 o arată, cu remediile (bucla de tensiune DC-DC, limitarea puterii recuperate).
- **Scara 0,79 a pachetului în scenele cu mașina**: singura caroserie 3D disponibilă este X290 cu motor termic (ampatament 2 951 mm), nu GT 4-door electric (3 040 mm). Nota apare, împreună cu creditul modelului, pe fiecare diapozitiv pe care se vede caroseria cu pachetul (inclusiv cele cu scanarea X-ray). În scenele cu componente izolate, scara este 1:1.
- Testul Simscape de slăbire a câmpului acoperă doar începutul zonei; diapozitivul 32 spune ce verifică restul.
- Schemele modelelor Simulink nu sunt exportate ca imagini (ar cere MATLAB); diapozitivul 29 spune unde sunt modelele și scripturile care le construiesc.

## Media și rezerve

- Video-urile Blender (`media/blender/video/*.mp4`, 3–5 s) apar doar după ce încep să ruleze; până atunci, sau dacă lipsesc, se vede imaginea-afiș din `media/blender/previews/`. Clipurile scurte de pe diapozitivele de separare nu rulează în buclă: se redau o dată, se topesc în imaginea statică și se reiau după 7 s.
- Clipurile Blender sunt la 960 × 540 sau, după noua randare, la 1920 × 1080 (se înlocuiesc pe loc). `build.mjs` le citește rezoluția cu `ffprobe` la fiecare construire: pe diapozitivele motorului și pachetului, un clip cu înălțimea de cel puțin 1000 px se redă pe tot ecranul (afișul este primul lui cadru, `posters/blender_<nume>.jpg`), unul mai mic stă într-un cadru la rezoluția lui. Deci după terminarea randărilor ajunge `node build.mjs`. `node build.mjs --blender-hd` arată așezarea pe tot ecranul înainte de randare (doar pentru previzualizare). Diapozitivele de separare sunt pe tot ecranul oricum; inserția cu celula rămâne în cadru (alegere de așezare).
- Clipurile cu formule: `media/formule/out/*.mp4`, cu afișele din `posters/` (cadrul cu concluzia, regenerat când clipul este mai nou). Fiecare clip are în colț eticheta temei (AER, BATERIE, …); diapozitivul scrie „Clip animat · <tema>”, fără numerotare.
- Figurile interactive: `design/*/*.html`, încărcate doar pentru diapozitivul curent și vecinii lui.

## Atribuiri

Mercedes-AMG GT 4-Door Coupé (X290) — model 3D de ZapupaNekra, Sketchfab, CC BY 4.0 (creditul apare pe fiecare diapozitiv cu mașina și pe ultimul diapozitiv). Grupul de propulsie electric (motoare, reductoare, invertoare, DC-DC, pachet) este modelat în acest proiect. Numele Mercedes-AMG și AMG GT sunt folosite doar descriptiv; sigla vizibilă pe caroserie face parte din modelul 3D (nu am adăugat alte sigle), iar proiectul nu este afiliat producătorului. Fonturi: Inter și KaTeX, SIL Open Font License 1.1.
