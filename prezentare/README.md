# Prezentarea de susținere

`CCA_Prezentare_Proiect.pptx` – prezentarea întregului proiect, de la documentare la modelele Simulink, cu corelarea
fiecărui calcul cu blocul din model și cu rezultatele măsurate în simulare. Fiecare slide are note pentru prezentator.

Se regenerează (Node.js 18+) din aceleași fișiere de rezultate ca restul depozitului:

```
cd prezentare
npm install
node genereaza_prezentare.js
```

| Sursa datelor | Folosită pentru |
|---|---|
| `etapa2-calcule/rezultate`, `etapa3-tema-motor/rezultate`, `etapa4-convertoare/rezultate`, `etapa*/date` | toate valorile calculate (P2–P6, C3) |
| `etapa*/figuri`, `etapa-calcul-1/*.png` | figurile calculelor și simulărilor MATLAB |
| `simulink/rezultate/parametri_tractiune.json` | parametrii exacți ai modelelor Simulink |
| `simulink/rezultate/*.json`, `*.png` | rezultatele și schemele exportate din MATLAB R2023b de GitHub Actions |

Dacă un rezultat Simulink lipsește (de exemplu înainte de prima rulare a GitHub Actions), slide-ul arată „—” și calea
fișierului care trebuie generat.
