[Acasă](../README.md)

# Arhivă

**Decizia:** proiectul modelează mașina electrică **numai ca PMSM** (mașină sincronă cu magneți permanenți, ecuațiile
d-q și blocul `PMSM` din Simscape). Motorul ales, YASA YM720, este un PMSM; un model de curent continuu nu poate arăta
curentul de axă d, slăbirea câmpului cu i_d < 0, pierderile în fier care depind de fluxul statoric și nici invertorul
trifazat real.

La început mașina a fost descrisă și cu echivalentul de mașină de curent continuu (MCC) din cursul C3: R_a, k, Φ,
I_max = 463,9 A, alimentat de un chopper în punte H, cu simulările A–D, harta de randament MCC, caracteristicile
mecanice și rezerva bateriei calculată pe harta MCC. Acel material este păstrat aici, ca istoric și ca exemplu de
rezolvare a exercițiilor C3 pe echivalentul MCC.

**Niciun rezultat al proiectului nu vine din acest folder.** Nicio etapă, niciun model Simulink și nici raportul nu
citesc fișiere de aici. Fișierele arhivate pot avea legături și căi vechi și nu mai rulează din locul lor.

| Folder | Ce este | Ce îl înlocuiește |
|---|---|---|
| [`mcc-c3/etapa3`](mcc-c3/etapa3/README.md) | etapa 3 veche: identificarea echivalentului MCC, punctele de funcționare, harta MCC, caracteristicile mecanice, simulările A–D, încălzirea și rezerva pe harta MCC | [`etapa3-tema-motor`](../etapa3-tema-motor/README.md): modelul PMSM d-q, calibrarea pierderilor, simulările A (bucla de curent), B, C |
| [`mcc-c3/etapa4`](mcc-c3/etapa4/README.md) | etapa 4 veche: chopperul în punte H care alimenta echivalentul MCC (10 kHz) și dimensionarea DC-DC-ului cu randamentul MCC | [`etapa4-convertoare`](../etapa4-convertoare/README.md): invertorul trifazat SiC (20 kHz) și DC-DC-ul dimensionat cu modelul PMSM |
| [`mcc-c3/simulink-exemple-curs`](mcc-c3/simulink-exemple-curs/README.md) | fostul `simulink/exemple_curs`: exemplele de curs Simulink cu MCC (C3 ex. 2) și convertoarele din biblioteca de curs (P5–P6), plus simulatorul Octave folosit pentru verificarea lor structurală. Nu au fost rulate niciodată în MATLAB. | [`simulink`](../simulink/README.md): modelele Simscape cu PMSM și modelul de vehicul |
| [`mcc-c3/raport`](mcc-c3/raport/README.md) | generatorul raportului în varianta cu echivalentul MCC | [`raport/genereaza_raport.js`](../raport/README.md) |

Tot cu această ocazie au fost scoase din depozit `PREZENTARE_PROIECT.md` și generatorul lui
(`scripts/prezentare_proiect.py`): erau o prezentare generată, cu valori MCC învechite. Le înlocuiesc
[`README.md`](../README.md) (drumul pas cu pas și rezultatele principale) și paginile etapelor. Ambele rămân în
istoricul git.
