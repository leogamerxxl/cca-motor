# Arhivă – etapa 4 cu chopperul echivalentului MCC (cursul C3)

Aici este versiunea veche a etapei 4. În ea invertorul fiecărui motor era înlocuit cu un **chopper în 4 cadrane
(punte H)** care alimenta **echivalentul de mașină de curent continuu (MCC)** al motorului YM720, din cursul C3:
inductivitatea L_a = τ_a·R_a, curentul echivalent I_max, modulație unipolară la 10 kHz. Tot aici, randamentul motorului
la dimensionarea DC-DC-ului venea din diagrama de puteri MCC (`punct_functionare`).

Proiectul folosește acum invertorul trifazat SiC al PMSM, cu modelul d-q din etapa 3:
[`../../../etapa4-convertoare`](../../../etapa4-convertoare/README.md), § 2. **Niciun rezultat al proiectului nu mai
vine din fișierele de aici.** Ele sunt păstrate ca istoric și ca exemplu de rezolvare a exercițiului cu chopper din
P5-P6 pe echivalentul MCC.

## Ce conține

| Fișier | Conținut |
|---|---|
| `matlab/dimensionare_chopper.m` | chopperul în punte H: ondulația ΔI = U_dc/(8·L_a·f_pwm), ondulația cuplului, factorii de modulație în trei puncte |
| `matlab/vechi/` | versiunile vechi ale fișierelor care există și în etapa 4 actuală (`dimensionare_dcdc`, `incarca_date4`, `main_p5p6`, `ruleaza_tot`). Sunt într-un subfolder separat, ca să nu le acopere pe cele noi pe calea MATLAB |
| `python/model_p5p6_mcc.py`, `python/calcule_p5p6_mcc.py` | copia înghețată a implementării Python vechi |
| `date/convertoare_mcc.json` | fișierul de ipoteze în forma veche (cu blocul `chopper`, f_pwm = 10 kHz) |
| `rezultate/` | rezultatele vechi (MATLAB și Python), cu cheia `chopper` |
| `README_etapa4_mcc.md` | README-ul vechi al etapei 4 |

Varianta veche nu avea figuri proprii pentru chopper și nici simulare cu comutație a lui; figurile convertoarelor
(DC-DC, încărcător) sunt aceleași în etapa 4 actuală.

Copiile sunt înghețate: nu se mai rulează și nu se mai actualizează. Ele cer funcțiile MCC din
[`../etapa3/matlab`](../etapa3/README.md) și cheile `tau_a_s`, `dU_p_V` din fișierul de ipoteze vechi
`../etapa3/date/ipoteze_masina_mcc.json`; aceste chei nu mai există în `etapa3-tema-motor/date/ipoteze_masina.json`.
