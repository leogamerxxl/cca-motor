# Arhivă – exemplele de curs Simulink cu mașina de curent continuu (cursul C3, P5–P6)

Aici este fostul folder `simulink/exemple_curs`. El conținea constructori de modele care reproduc exemplele de curs:

- ecuațiile **echivalentului de mașină de curent continuu (MCC)** din cursul C3, cu blocuri Simulink (`c3_A`, `c3_D`);
- blocul **DC Machine** din Specialized Power Systems, cu parametrii echivalenți ai motorului YM720 (`masina`);
- DC-DC-ul cu 4 faze și încărcătorul în varianta din biblioteca de curs (`dcdc`, `incarcator`);
- sistemul complet baterie → DC-DC → punte H → DC Machine (`ansamblu`).

Aceste modele **nu au fost rulate niciodată în MATLAB**. Ele au fost verificate doar structural, în GNU Octave, cu
simulatorul de funcții Simulink din [`verificare_octave/`](verificare_octave). Simulatorul acoperă numai blocurile
acestor exemple (Specialized Power Systems și Simulink de bază); modelele proiectului nu îl folosesc.

Proiectul folosește acum numai acționarea cu **PMSM** din [`../../../simulink`](../../../simulink/README.md)
(Simscape Electrical, rulată în GitHub Actions pe MATLAB R2023b). **Niciun rezultat al proiectului nu vine din
fișierele de aici.**

## Ce conține

| Fișier | Conținut |
|---|---|
| `ruleaza_exemple_curs.m` | lansa toate exemplele și scria jurnalul și rezultatele în `rezultate/` |
| `model_c3_mcc.m` | C3, ex. 2: ecuațiile MCC cu blocuri Simulink |
| `model_sps_masina.m`, `model_sps_ansamblu.m` | DC Machine singură și sistemul complet cu punte H |
| `model_sps_dcdc.m`, `model_sps_incarcator.m`, `adauga_dcdc.m` | convertoarele în varianta din biblioteca de curs |
| `parametri_exemple.m`, `biblioteci.m`, `bloc.m`, `leaga.m`, `nr.m`, ... | funcțiile ajutătoare ale constructorilor |
| `verificare_octave/` | simulatorul Octave al funcțiilor Simulink și testul structural `test_constructori.m` |
| `README_exemple_curs.md` | README-ul vechi al folderului |

Folderele `modele/` și `rezultate/` (dacă există local) nu sunt urmărite de git.

Copiile sunt înghețate: nu se mai rulează și nu se mai actualizează. Ele cer funcțiile MCC din
[`../etapa3/matlab`](../etapa3/README.md) (`simulari`, `simulare_ansamblu`, `parametri_model`), câmpurile vechi
`P.H` și `P.gol` din `parametri_simulink` și cheile de simulare vechi din
`../etapa3/date/ipoteze_masina_mcc.json`. Niciuna nu mai există în proiectul actual.
