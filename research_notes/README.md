[Acasă](../README.md)

# Note de cercetare: componentele reale și fișele lor tehnice

Patru note scrise la verificarea din decembrie 2026. Ele verifică valorile folosite în proiect pe fișele tehnice și
paginile producătorilor și propun piese reale pentru blocurile schemei. Notele sunt în engleză.

Fiecare notă are aceeași structură pe întrebări: **Takeaway** (concluzia), **Cited findings** (valorile, cu sursa),
**Inferences** (calcule proprii pe baza lor) și **Gaps** (ce nu s-a putut confirma). O parte din pagini nu au putut
fi deschise direct; valorile lor sunt marcate în notă (de exemplu „[secondary]”, „[UNCONFIRMED]”) și trebuie
verificate pe sursă înainte de predare.

| Nota | Ce verifică | Unde se folosește |
|---|---|---|
| [`motoare_yasa_amg.md`](Componente%20reale%20%C8%99i%20fi%C8%99e%20tehnice/motoare_yasa_amg.md) | catalogul YASA (YM720, YM360, P400, 750 R); ce parametri electrici publică YASA (nu publică p, L_d, L_q, ψ); datele motoarelor Mercedes-AMG AMG.EA. Concluzia principală: YM720 este un motor real, dar nu este motorul din GT 63. | etapa 3 (tema, ipotezele PMSM), raportul § 4.4.1 |
| [`baterie_bms_protectii.md`](Componente%20reale%20%C8%99i%20fi%C8%99e%20tehnice/baterie_bms_protectii.md) | celula Molicel P50B (fiecare valoare din proiect), circuitele BMS, contactoarele, preîncărcarea, deconectarea pirotehnică, siguranța, senzorul de curent, organizarea în module | etapa 2 (celula), raportul § 4.4.2–4.4.3, figurile `design/modul-baterie` și `design/pachet-baterie` |
| [`electronica_de_putere.md`](Componente%20reale%20%C8%99i%20fi%C8%99e%20tehnice/electronica_de_putere.md) | modulul SiC Wolfspeed CAB760M12HM3 și alternativele auto, driverele de poartă, condensatoarele circuitului intermediar, senzorii de curent, încărcătorul de 22 kW, DC-DC-ul 800 V → 12 V | etapa 4 (DC-DC, invertor, încărcător), raportul § 4.4.4 |
| [`vehicul_reductor_roti.md`](Componente%20reale%20%C8%99i%20fi%C8%99e%20tehnice/vehicul_reductor_roti.md) | anvelopele și raza de rulare a GT 63, rapoartele reductoarelor publicate, reductoare reale pentru motoare rapide, datele vehiculului de referință | etapa 2 (r = 0,35 m), etapa 3 (reductorul 1:4), raportul § 4.4.5 și § 8.5 |

Corecturile care au rezultat din aceste note sunt rezumate în
[`docs/VERIFICARE_COMPLETA.md` § 6](../docs/VERIFICARE_COMPLETA.md#6-ce-a-fost-corectat-la-această-verificare).
