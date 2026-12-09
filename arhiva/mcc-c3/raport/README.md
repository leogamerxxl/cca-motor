# Arhivă – generatorul raportului cu echivalentul MCC

`genereaza_raport_mcc.js` este copia înghețată a generatorului de raport dinainte de trecerea la modelul PMSM.
Raportul de atunci descria mașina prin echivalentul de curent continuu din cursul C3 (R_a, k, I_max = 463,9 A),
chopperul în punte H la 10 kHz, harta de randament MCC și simulările MCC A–D.

Fișierul nu mai rulează: el citește chei de rezultate care nu mai există (`motor`, `chopper`, `harta_pmsm`,
`puncte_pmsm`) și figuri mutate în `../etapa3/figuri/`. Raportul actual, numai cu PMSM, este generat de
[`../../../raport/genereaza_raport.js`](../../../raport/README.md).
