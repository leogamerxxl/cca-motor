# Prezentarea web (cinematică)

Prezentarea de susținere a proiectului, ca pagină web: 43 de diapozitive în cele 8 secțiuni cerute de P12, aproximativ 5 minute de student. Imaginile Blender, clipurile cu formule și figurile interactive formează un singur drum al camerei: mașina vopsită, scanarea X-ray, scheletul, vederea explodată, componentele, apoi din nou mașina.

| Fișier | Rol |
|---|---|
| `build.mjs` | generatorul: citește datele proiectului și scrie `index.html` și `vendor/fonturi.css` |
| `index.html` | **generat**, nu se editează de mână |
| `deck.css`, `deck.js` | stilul și motorul prezentării (tranziții, navigare, note, prezentare generală) |
| `posters/*.jpg` | cadrele-afiș ale clipurilor cu formule (regenerate cu ffmpeg când clipul este mai nou) |
| `vendor/fonts/` | Inter și KaTeX, locale (licențe în `vendor/fonts/LICENTE.txt`); `vendor/fonturi.css` le încorporează |

## Construire

```bash
cd prezentare/web
node build.mjs
```

Este nevoie doar de Node ≥ 18. `ffmpeg` este opțional: dacă lipsește, rămân afișele existente. Generatorul afișează numărul de diapozitive pe secțiune, paritatea MATLAB = Python și avertismentele (de exemplu un video Blender care nu este încă randat).

## Deschidere

- **Direct:** dublu clic pe `index.html` (file://). Merg toate diapozitivele, clipurile și figurile interactive. Singura diferență: din file:// pagina nu poate măsura conținutul figurilor interactive, deci acestea rămân la scara 1 și partea de jos se vede derulând în figură.
- **Recomandat pentru susținere:** un server local din rădăcina depozitului:

  ```bash
  python3 -m http.server 8000
  # apoi http://localhost:8000/prezentare/web/
  ```

  Așa figurile interactive se micșorează automat ca planșa și legenda să încapă în cadru.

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

- **Cerința de 30 % energie rămasă la sfârșitul ciclului P3 nu este îndeplinită**: 13,9 % cu 3 motoare cuplate și 28,5 % cu motoarele nefolosite decuplate (din `simulink/rezultate/vehicul_autonomie.json`). Diapozitivele 38, 39 și 42 o spun explicit; clipul „Autonomie” arată SOC-ul, iar diapozitivul precizează că cerința este pe energie.
- **Scara 0,79 a pachetului în scenele cu mașina**: singura caroserie 3D disponibilă este X290 cu motor termic (ampatament 2 951 mm), nu GT 4-door electric (3 040 mm). Nota apare pe diapozitivele de separare 04 și 05. În scenele cu componente izolate, scara este 1:1.
- Testul Simscape de slăbire a câmpului acoperă doar începutul zonei; diapozitivul 32 spune ce verifică restul.

## Media și rezerve

- Video-urile Blender (`media/blender/video/*.mp4`) apar doar după ce încep să ruleze; până atunci, sau dacă lipsesc, se vede imaginea-afiș PNG din `media/blender/previews/`. La data construirii, `pachet_explodat.mp4` nu era încă randat (diapozitivul 20 folosește afișul).
- Clipurile cu formule: `media/formule/out/*.mp4`, cu afișele din `posters/`.
- Figurile interactive: `design/*/*.html`, încărcate doar pentru diapozitivul curent și vecinii lui.

## Atribuiri

Mercedes-AMG GT 4-Door Coupé (X290) — model 3D de ZapupaNekra, Sketchfab, CC BY. Grupul de propulsie electric (motoare, reductoare, invertoare, DC-DC, pachet) este modelat în acest proiect. Numele Mercedes-AMG și AMG GT sunt folosite doar descriptiv; prezentarea nu conține sigle și proiectul nu este afiliat producătorului. Fonturi: Inter și KaTeX, SIL Open Font License 1.1.
