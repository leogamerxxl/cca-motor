# Raportul tehnic al proiectului CCA

`CCA_Raport_Tehnic.docx` – raportul tehnic (Word, A4), cu structura cerută în suportul P10–P11:
date de identificare, documentare, prelucrarea datelor (P2, P3, C1), tema de proiect și componentele reale,
schema bloc și convertoarele (P4–P6), simularea, rezultatele, optimizările și concluziile; cuprins, figuri și
tabele numerotate, bibliografie, numere de pagină.

## Regenerare

Din rădăcina depozitului (Node.js 18+, pachetul npm `docx`; `python3` cu `openpyxl`; LibreOffice opțional):

```
(cd raport && npm install)      # o singură dată: pachetul docx din package.json
node raport/genereaza_raport.js
```

Generatorul citește toate valorile din fișierele proiectului; nu există numere copiate de mână:

| Sursa | Folosită în |
|---|---|
| `etapa2-calcule/date/date_documentare.csv`, `etapa2-calcule/rezultate/rezultate_python.json` | cap. 2, 3, 8 (documentare, P2, P3, bateria, sensibilitatea) |
| `etapa-calcul-1/CCA_Calcul1_Dinamica_GT63.xlsx` (valorile memorate, citite cu openpyxl) | cap. 3.6 (dinamica GT 63, C1) |
| `etapa3-tema-motor/rezultate/rezultate_python.json`, `etapa3-tema-motor/date/motor_ales.json` | cap. 4, 5.4, 7.5, 8 (tema, pierderi, simulările C3) |
| `etapa4-convertoare/rezultate/rezultate_python.json`, `etapa4-convertoare/date/convertoare.json` | cap. 4.4, 5.3 (convertoare, componente) |
| `simulink/rezultate/parametri_tractiune.json`, `simulink/parametri_vehicul.m` | cap. 6 (parametrii modelelor) |
| `simulink/rezultate/*.json`, `*.png` (GitHub Actions, MATLAB R2023b) | cap. 7 (rezultatele simulărilor) |
| `etapa*/figuri/*.png`, `etapa-calcul-1/*.png` | figurile capitolelor 3–7 |
| `research_notes/Componente reale și fișe tehnice/*.md` | textul și bibliografia componentelor (cap. 4.4) |

Dacă un fișier de rezultate lipsește, valorile lui apar ca „—”, figura este înlocuită cu un mesaj, iar fișierul este
listat în secțiunea 7.6 și în consolă (la generarea actuală lipsește `simulink/rezultate/pmsm_slabire_camp.json`).

Cuprinsul este un câmp TOC Word: numerele de pagină sunt calculate la generare cu LibreOffice (python3 + UNO);
fără LibreOffice, Word cere actualizarea câmpurilor la deschidere. După editări în Word: clic dreapta pe cuprins →
„Actualizare câmp”.

Datele personale (nume, grupă, facultate, coordonator) sunt marcate între paranteze drepte în
`genereaza_raport.js` (constantele `STUDENT`, `GRUPA`, `FACULTATE`, `COORD`) și se completează acolo.
