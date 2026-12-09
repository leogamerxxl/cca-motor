# YASA axial-flux motor catalog and Mercedes-AMG AMG.EA drive units: verification of the motor chosen in the project

Research date: 2026-12-09. Method note: in this session, direct page fetches to yasa.com, media.mercedes-benz.com, media.mbusa.com, emrax.com, en.wikipedia.org, electrichybridvehicletechnology.com, evkx.net and electronicspecifier.com were blocked by the session network ("host not resolvable"). Only github.com could be fetched. Most values below therefore come from **search-engine extracts of those pages**, not from a full read of each page or PDF. Every value names the page it came from. Before the project cites a value as final, someone should open the URL and check it (or the network allowlist should be widened and the pages fetched again).

Legend: **[OFICIAL]** = manufacturer page or datasheet; **[PRESĂ]** = secondary press or aggregator; **[NEPUBLICAT]** = not found in any public source; **[CALCUL]** = my own arithmetic from cited values.

## Q1: Do "YASA YM720" and "YASA YM360" exist, and what are YASA's real current models with their datasheet values?

### Takeaway
Yes. **YM720 and YM360 are real YASA products**, listed on YASA's own "Series Motors" page (https://yasa.com/yasa-series-motors/). The project's YM720 values for P_peak, P_cont, M_peak, M_cont, n_max, U_dc and mass **match what that page states**. The project file has no dimensions, and the page gives 345 × 123 mm. YASA's other current catalog motors are the **P400 R** (and P400 S) and the **750 R**. The important correction is different: **the YM720 is NOT the motor in the Mercedes-AMG AMG.EA cars.** Those use a separate, bespoke Mercedes/YASA axial-flux motor whose per-motor data Mercedes has not published (see Q3).

### Cited Findings

**YASA Series Motors page (YM360 / YM720) [OFICIAL]**
- The page describes "two motor ranges: YM360 and YM720", "suited to hybrid and electric propulsion applications in the 400V – 800V range", built on "proven rotor and stator subassemblies", intended for production volumes of 1,000+ motors per year — [YASA Series Motors](https://yasa.com/yasa-series-motors/) (via search extract).
- **YM720:** peak torque 700 N·m (30 s); peak power 350 kW (30 s); continuous torque 350 N·m; continuous power 180 kW; max speed 10,000 rpm; mass 33 kg; size 345 × 123 mm; cooling medium "dielectric oil"; target applications: high-performance automotive and marine electric drive, heavier-duty hybrid and export power — [YASA Series Motors](https://yasa.com/yasa-series-motors/) (via search extract).
- **YM360:** peak torque 360 N·m and peak power 125 kW (30 s); continuous 108 N·m and 58 kW; max speed 9,000 rpm; mass 24 kg; size 305 × 107 mm; dielectric oil cooling; positioned for high-performance automotive hybrids — [YASA Series Motors](https://yasa.com/yasa-series-motors/) (via search extract).
- Independent confirmation that the page exists: a pull request to an open motor database adds "YM360" (24 kg) and "YM720" (33 kg) with the source "YASA YM-series page". The YM360 entry's image is a photo captioned "mclaren-v6-hybrid" — [GitHub marc-frank/motor-database PR #106](https://github.com/marc-frank/motor-database/pull/106).
- The same PR notes that YASA publishes **no** KV, resistance, winding, pole/slot count, magnet or bearing data for any of the four motors (P400 R, 750 R, YM360, YM720). Price is "on request" — [GitHub PR #106](https://github.com/marc-frank/motor-database/pull/106).
- Motorneo, a secondary site, repeats 345 × 123 mm and dielectric-oil cooling for the YM720 — [Motorneo](https://motorneo.com/yasa-axial-flux-motor/) [PRESĂ].

**YASA P400 R / P400 S [OFICIAL page + secondary values]**
- Product page: the P400 R is "designed for simplified integration across applications including traction, generation, hydraulic replacement and P2 Hybrid". The datasheet is behind a "Request the P400R Data Sheet" form — [YASA P400 R](https://yasa.com/yasa-p400-r/).
- Mass **28.2 kg** ("excludes phase cable and connector"), 8 mounting holes on a 294 mm PCD, hollow splined shaft. Source: **P400 R datasheet rev 14**, as quoted in [GitHub PR #106](https://github.com/marc-frank/motor-database/pull/106).
- Peak power **160 kW at 700 V**, peak torque **370 N·m at 450 A**, peak power density 6.67 kW/kg, continuous power up to 100 kW — [Wikiwand / Wikipedia "YASA Motors"](https://www.wikiwand.com/en/articles/YASA_Motors) [PRESĂ]. Note that 160 kW / 6.67 kW/kg ≈ 24 kg, which does not match the 28.2 kg in datasheet rev 14. The density figure probably uses an older or different mass basis.
- The original 2015 P400 Series launch gave "up to 390 Nm peak torque (300 Nm continuous)" and "up to 180 kW peak (100 kW continuous)" — [YASA P400 Series Launch](https://yasa.com/news/yasa-p400-series-launch/) [OFICIAL, older]. These values may differ from the current P400 R.
- The P400 S is sold through distributor New Eagle — [New Eagle P400S](https://store.neweagle.net/?p=15848). Its values were not extracted.
- Max speed of the P400 R: **[NEPUBLICAT in the sources I could reach]**.

**YASA 750 R [OFICIAL]**
- Datasheet: torque **790 / 400 N·m** (peak/continuous), power **200 / 75 kW** (peak/continuous) — [YASA 750 datasheet (hosted by Electronic Specifier)](https://www.electronicspecifier.com/wp-content/uploads/2025/07/YASA-Motors-YASA-750-datasheet.pdf) (via search extract).
- Product page: "790Nm of peak torque, 200kW of peak power, and a speed range of 0-3250rpm all within an axial length of just 98mm" — [YASA 750 R](https://yasa.com/yasa-750-r/). Another YASA page states 700 N·m peak, which is inconsistent with the datasheet — [yasa.com/yasa-750](https://www.yasa.com/yasa-750).
- Mass **37 kg** (datasheet rev 11), 8 holes on a 350 mm PCD, hollow shaft with a Ø52 mm splined bore — [GitHub PR #106](https://github.com/marc-frank/motor-database/pull/106).
- Wikipedia gives continuous power "up to 70 kW", which differs from the datasheet's 75 kW — [Wikiwand YASA Motors](https://www.wikiwand.com/en/articles/YASA_Motors) [PRESĂ].
- The old YASA-400 product sheet is still online — [YASA 400 Product Sheet (e-kart.fr)](https://www.e-kart.fr/images/stories/technique/yasa/YASA-400-Product-Sheet.pdf) (not read).

**YASA prototypes (not catalog products) [OFICIAL press statements, PROTOTYPE]**
- 2025 prototype: 550 kW peak at 13.1 kg (≈42 kW/kg) — [Electrek, 17 Jul 2025](https://electrek.co/2025/07/17/yasas-axial-flux-motor-achieved-an-unofficial-world-record-doubling-industry-benchmarks/).
- Oct 2025 prototype: 12.7 kg, 750 kW short-term peak (≈59 kW/kg). YASA estimates continuous power "in the region of 350kW-400kW" — [Electrek, 22 Oct 2025](https://electrek.co/2025/10/22/yasa-record-power-density-axial-flux-motor/); [Carscoops](https://www.carscoops.com/2025/10/mercedes-axial-flux-motor-weighs-less-than-a-toddler-and-makes-over-1000-hp/).
- Dec 2025: YASA is developing an axial-flux in-wheel (hub) motor — [electrive.net, 3 Dec 2025](https://www.electrive.net/2025/12/03/yasa-entwickelt-axialfluss-radnabenmotor/).

**Comparison table (catalog products only)**

| Model | P_peak | P_cont | M_peak | M_cont | n_max | U_dc | Mass | Size Ø × L | Cooling | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| YM720 | 350 kW (30 s) | 180 kW | 700 N·m (30 s) | 350 N·m | 10 000 rpm | 400–800 V (range) | 33 kg | 345 × 123 mm | dielectric oil | [OFICIAL] yasa.com series page |
| YM360 | 125 kW (30 s) | 58 kW | 360 N·m | 108 N·m | 9 000 rpm | 400–800 V | 24 kg | 305 × 107 mm | dielectric oil | [OFICIAL] |
| P400 R | 160 kW @700 V | ≤100 kW | 370 N·m @450 A | n/p | n/p | (700 V quoted) | 28.2 kg (rev 14) | PCD 294 mm | oil (type n/p) | mass [OFICIAL via PR], rest [PRESĂ] |
| 750 R | 200 kW | 75 kW | 790 N·m | 400 N·m | 3 250 rpm | n/p | 37 kg (rev 11) | L = 98 mm; PCD 350 mm | oil | [OFICIAL] |

n/p = not published or not found.

### Inferences
- The project's premise "YASA YM720 exists with these data" is **correct** for every value it lists (P_cont 180, P_peak 350 for 30 s, M_cont 350, M_peak 700, n_max 10 000, 400–800 V, 33 kg) and for the source URL. The YM360 values (125/58 kW, 360/108 N·m, 9 000 rpm, 24 kg) also match. The project should add dimensions (345 × 123 mm and 305 × 107 mm) and the cooling medium (dielectric oil).
- Consistency check [CALCUL]: 350 N·m × 10 000 rpm × 2π/60 ≈ 366 kW. The continuous torque therefore cannot be held up to n_max. The 180 kW continuous rating implies a continuous base speed of about 180 000 / 350 / (2π/60) ≈ 4 910 rpm. For the peak rating, 350 kW / 700 N·m gives a base speed of about 4 775 rpm. These corner speeds are inferred, not published.
- "400 V – 800 V range" is YASA's description of the application voltage class, not a guaranteed U_dc_min–U_dc_max operating window from a datasheet. The project should cite it as "suitable for 400–800 V systems".
- Because the YASA page values were seen through search extracts only (fetch blocked), the project should save a PDF or archive copy of https://yasa.com/yasa-series-motors/ (for example at web.archive.org) as evidence.

### Gaps
- No downloadable YM720 or YM360 datasheet was found. Whether "30 s" applies to both torque and power, at what U_dc and coolant temperature, and at what speed the 350 kW is reached are all unknown.
- P400 R max speed, continuous torque and official peak power at the datasheet's reference voltage: datasheet gated, not obtained.
- I could not establish whether the Series Motors page is still live in December 2026 (fetch blocked).

## Q2: Are any electrical parameters published for YASA motors (pole pairs, Ke, R_s, L_d/L_q, ψ, efficiency, inertia), and what is the YASA topology?

### Takeaway
**No.** YASA publishes no pole count, back-EMF constant, phase resistance, inductances, flux linkage or rotor inertia for any catalog motor, P400 R, 750 R, YM360 or YM720 alike. The project's values p = 10, L_d = L_q = 65 µH, ψ = 0.070 Wb, R_s = 22.5 mΩ and J = 0.20 kg·m² are **assumptions** and must be labeled as such. "YASA" stands for **Yokeless And Segmented Armature**: a dual-rotor, single-stator axial-flux PM machine with no stator yoke and segmented concentrated-wound stator teeth. Academic YASA designs use slot/pole combinations such as 12-slot/10-pole.

### Cited Findings
- YASA publishes no KV, resistance, winding, pole/slot count, materials or magnets for the P400 R, 750 R, YM360 or YM720 — [GitHub PR #106 (lists the fields left blank as "not published")](https://github.com/marc-frank/motor-database/pull/106).
- Academic YASA designs: a UT Dallas "ASCEND" YASA motor uses **12 slots / 5 pole pairs** (12s/10p), and an unrolled 2D example uses 30 slots / 14 pole pairs — [ASCEND IEMDC 2021 (UT Dallas)](https://labs.utdallas.edu/epl/files/2021/09/ASCEND-IEMDC-2021.pdf); [ASCEND TIA 2022](https://labs.utdallas.edu/epl/files/2022/07/ASCEND-EM-TIA-2022.pdf).
- A dual three-phase YASA aerospace actuator uses 12-slot/10-pole. Its measured line-to-line back-EMF differed by up to 20% from prediction, attributed to the SMC stator material — (search extract; paper among [UK SPARK Lab YASA papers](https://sparklab.engr.uky.edu/sites/spark/files/2025-01/2022%20UK%20SPARK%20Transactions%20Yokeless%20Segmented%20Armature%20Axial%20Flux%20PM%20Machine.pdf) / [Newcastle eprint](https://apps-eprint4-l.ncl.ac.uk/309474)).
- The YASA layout has two air gaps, which lowers stator inductance relative to other topologies — (search extract of the same academic set; [UK SPARK 2022 Transactions](https://sparklab.engr.uky.edu/sites/spark/files/2025-01/2022%20UK%20SPARK%20Transactions%20Yokeless%20Segmented%20Armature%20Axial%20Flux%20PM%20Machine.pdf)).
- YASA's own technology page explains the axial-flux concept — [YASA Technology](https://www.yasa.com/technology/) (not read in full); see also [IEEE Spectrum on YASA](https://spectrum.ieee.org/axial-flux-motor-yasa).
- For comparison, **EMRAX 348** (also axial flux, single stator / dual rotor) **does** publish electrical data: **10 pole pairs**, star winding. Datasheet v1.7 (2026 upload) gives L_d/L_q per phase of 57/64, 113/124 and 935/1027 µH and phase resistance (25 °C) of 4.62, 7.64 and 63.15 mΩ for its different winding variants. v1.5 gives rotor inertia 0.22042 kg·m² — [EMRAX 348 datasheet v1.7 (2026)](https://emrax.com/wp-content/uploads/2026/08/EMRAX_348_datasheet_v1.7.pdf); [v1.5](https://emrax.com/wp-content/uploads/2024/02/EMRAX_348_datasheet_v1.5.pdf) (via search extracts).

### Inferences
- The project's p = 10 and J = 0.20 kg·m² look like EMRAX-348-class numbers (EMRAX 348: p = 10, J ≈ 0.22 kg·m²). They are plausible for a ~350 mm axial-flux machine, but they are not YASA data.
- Plausibility check of the assumed parameters against the YM720 [CALCUL]:
  - K_t = 1.5·p·ψ = 1.5·10·0.070 = 1.05 N·m/A (peak phase current, non-salient). That gives i_q ≈ 333 A for 350 N·m and ≈ 667 A for 700 N·m. These are plausible magnitudes for an 800 V-class machine of this size.
  - At 10 000 rpm with p = 10: f_e ≈ 1 667 Hz and ω_e ≈ 10 472 rad/s. The no-load back-EMF peak is ω_e·ψ ≈ 733 V phase-peak, far above the linear-modulation limit of U_dc/√3 ≈ 462 V at 800 V. Reaching n_max would need deep field weakening. With L_d = 65 µH, the characteristic current ψ/L_d ≈ 1 077 A exceeds the ~667 A peak current. Under this parameter set the machine **cannot** be field-weakened to 10 000 rpm at full speed range. Either ψ is too high, L_d is too low, or p is too high for the stated n_max. The project should re-derive ψ from a back-EMF target. For example, choosing the corner speed of ~4 800 rpm at U_dc = 800 V gives ψ ≈ 462 / (4 800·2π/60·10) ≈ 0.092 Wb for p = 10, which is higher still. That points to needing a larger L_d, or to accepting that its own parameter set is internally inconsistent. In any case this must be presented as a design assumption, not a datasheet value.
  - The f_e of ~1.67 kHz at n_max implies the inverter switching frequency should be ≥ 15–20 kHz. This is a design remark only.
- If the project needs citable electrical parameters, EMRAX 348 is the only motor in this set with a public, versioned datasheet that includes p, R_s, L_d/L_q and J.

### Gaps
- YASA's pole/slot count for the YM720, P400 R or 750 R: not published.
- YASA efficiency maps and peak efficiency: not found in reachable sources. YASA marketing commonly cites ">95%", but I did not see that in a source in this session, so it is not used here.

## Q3: What are the real data of the Mercedes-AMG AMG.EA drive units (Concept AMG GT XX, June 2025; AMG GT 4-Door Coupé, May 2026)?

### Takeaway
Both cars use **three YASA-design axial-flux motors**: two at the rear, each with its own input planetary gearset and inverter in one housing, and one at the front with a spur-gear transmission. They are packaged as "HP.EDU" (High-Performance Electric Drive Units). Mercedes publishes **only system-level figures**. The GT 63 gives 860 kW peak (Launch Control, 80% SoC), 530 kW continuous and 2,000 N·m. The GT 55 gives 600 kW peak. Battery: 106 kWh net, 800 V class, **2,660 cylindrical 26 × 105 mm NCMA cells with silicon-containing anode**, 18 laser-welded plastic modules, cells **directly immersed in non-conductive oil**. **Per-motor power/torque, motor mass, motor max speed, gear ratios, inverter semiconductor type and tyre sizes were NOT found in any reachable source.** The motor is a bespoke Mercedes/YASA unit built in Berlin-Marienfelde, not the catalog YM720.

### Cited Findings

**Concept AMG GT XX (June 2025, CONCEPT car) [OFICIAL press release]**
- Three axial-flux motors; peak output "more than 1,000 kW" (≈1,360 PS / 1,341 hp) — [Mercedes-Benz USA press release](https://media.mbusa.com/releases/concept-amg-gt-xx-a-new-dimension-of-performance); [Automotive World (same release)](https://www.automotiveworld.com/news/concept-amg-gt-xx-a-new-dimension-of-performance/); [Mercedes-Benz UK media](https://mercedes-benz-media.co.uk/releases/1636).
- Rear HP.EDU: **two axial-flux motors, each with a compact planetary gearset and one inverter, in a single casing**. Front HP.EDU: **one axial-flux motor, a spur-gear transmission and an inverter** — [Mercedes-Benz USA release (search extract)](https://media.mbusa.com/releases/concept-amg-gt-xx-a-new-dimension-of-performance); [Driven Car Guide](https://www.drivencarguide.co.nz/news/mercedes-amgs-concept-amg-gt-xx-packs-serious-tech-under-throwback-looks/) [PRESĂ].
- Mercedes claims axial-flux motors have roughly three times the power density of conventional motors (qualitative; no kW/kg value) — (search extract of the [MBUSA release](https://media.mbusa.com/releases/concept-amg-gt-xx-a-new-dimension-of-performance)).
- Battery (concept): "more than 3,000" tall, slim cylindrical **NCMA** cells; silicon-containing anode; direct cooling with non-conductive oil flowing around each cell inside laser-welded plastic modules; average DC charging above 850 kW — [MBUSA release](https://media.mbusa.com/releases/concept-amg-gt-xx-a-new-dimension-of-performance); [GreenCarGuide](https://www.greencarguide.co.uk/2025/06/mercedes-amg-concept-amg-gt-xx-1360-hp-223-mph-850-kw-charging/) [PRESĂ].
- Concept top speed: 360 km/h (223 mph) — [GreenCarGuide](https://www.greencarguide.co.uk/2025/06/mercedes-amg-concept-amg-gt-xx-1360-hp-223-mph-850-kw-charging/); [evo India](https://www.evoindia.com/news/car-news/mercedes-concept-amg-gt-xx-587004) [PRESĂ].
- SlashGear says the GT XX likely uses the earlier YASA design rather than the 12.7 kg / 750 kW record prototype — [SlashGear](https://www.slashgear.com/2065428/mercedes-benz-yasa-light-weight-ev-engine-motor/) [PRESĂ, opinion].
- The Mercedes/YASA compact axial-flux motor enters production in 2026 at the Mercedes Berlin-Marienfelde plant — (search extract citing [Wikipedia Axial flux motor](https://en.wikipedia.org/wiki/Axial_flux_motor) / [Wikipedia Concept GT XX](https://en.wikipedia.org/wiki/Mercedes-AMG_Concept_GT_XX)) [PRESĂ].

**Mercedes-AMG GT 4-Door Coupé (world premiere 20 May 2026, production model) [OFICIAL + PRESĂ]**
- Official press release: [The new Mercedes-AMG GT 4-Door Coupé: Revolutionary performance. Maximum intensity.](https://media.mercedes-benz.com/en/article/c8b7109f-2287-4070-b776-9204da1513ef) (fetch blocked; values below come from extracts and press coverage of that release). Model page: [mercedes-amg.com GT 4-Door Coupé](https://www.mercedes-amg.com/en/gt-4-door-coupe).
- Three axial-flux motors, one front and two rear, integrated in an HP.EDU at each axle. At the rear, the unit "houses two axial flux motors, each combined with a compact input planetary gearbox in a single housing" — [electrive.com, 20 May 2026](https://www.electrive.com/2026/05/20/electric-powerhouse-mercedes-amg-unveils-gt-4-door-coupe/); [mercedes-amg.com](https://www.mercedes-amg.com/en/gt-4-door-coupe).
- **GT 63 4MATIC+:** peak **860 kW (1,169 PS)**, available in Launch Control at 80% SoC; **continuous 530 kW (721 PS)**; **2,000 N·m** — [Electric & Hybrid Vehicle Technology International](https://www.electrichybridvehicletechnology.com/news/three-axial-flux-motors-deliver-860-kw-in-mercedes-amg-gt-4-door-coupe.html); [evkx.net](https://evkx.net/articles/mercedes/amg-gt-4-door-world-premiere/); [Top Gear PH](https://www.topgear.com.ph/news/car-news/all-electric-mercedes-amg-gt-4-door-coupe-a2607-20260520-lfrm); [Auto Express review](https://www.autoexpress.co.uk/mercedes/amg-gt-4-door/369523/new-mercedes-amg-gt-63-4-door-premium-coupe-review-ev-controversial) [PRESĂ].
- **GT 55 4MATIC+:** peak **600 kW (816 PS)**. One source gives continuous **375 kW (510 PS)** and **1,800 N·m** — [The EV Report](https://theevreport.com/mercedes-amg-gt-4-door-coupe-goes-electric-with-1169-hp); [EV Database GT 55](https://ev-database.org/car/3627/Mercedes-Benz-AMG-GT-4-Door-Coupe-55-4MATICplus) [PRESĂ].
- **GT 53** (added later): a different drivetrain with "dual synchronous motors (front boost motor w/ Disconnect Unit + 2-speed rear drive)". The **Disconnect Unit (DCU) is documented for the GT 53, not for the triple axial-flux GT 55/63** — [Battery Design summary](https://www.batterydesign.net/2026-mercedes-amg-gt-4-door-coupe/); [AutoGuide on GT 53](https://cdn-fastly.autoguide.com/auto/manufacturers/mercedes-benz/mercedes-expands-amg-gt-4-door-lineup-with-new-gt-53-44636224) [PRESĂ].
- Performance (GT 63): 0–100 km/h 2.4 s and top speed 300 km/h per [EV Database GT 63](https://ev-database.org/car/3626/Mercedes-Benz-AMG-GT-4-Door-Coupe-63-4MATICplus). Mercedes Hong Kong lists 260 km/h, likely the standard limiter versus an optional higher one — [Mercedes-Benz HK](https://www.mercedes-benz.com.hk/en/passengercars/models/coupe/amg-gt-4-door/overview.html). 0–60 mph 2.3 s per [encyCARpedia](https://www.encycarpedia.com/us/mercedes/27-amg-gt-63-4-door-coupe) [PRESĂ]. Kerb weight 2,460 kg — [The Citizen (ZA)](https://www.citizen.co.za/network-news/motoring/2026/05/21/new-mercedes-amg-gt-4-door-coupe-unveiled-with-860kw/) [PRESĂ].
- **Battery (production):** 106 kWh net (EV Database: 111 kWh gross); 800 V class; **2,660 cylindrical cells, 26 mm × 105 mm ("26105")**; **18 laser-welded plastic modules**; cells "bathed directly in an electrically non-conductive cooling oil"; battery cooling capacity ≥ 20 kW, versus 5–8 kW for conventional systems; DC charging up to 600 kW, 10–80% in 11 min — [Battery Design](https://www.batterydesign.net/2026-mercedes-amg-gt-4-door-coupe/); [Design News](https://www.designnews.com/automotive-engineering/mercedes-amg-unveils-record-breaking-electric-gt-coupe-with-1153-hp-and-435-mile-range); [Autotrader NZ](https://autotrader.co.nz/news/mercedes-amg-goes-electric-with-860kw-gt-4-door-coupe); [electrive.com](https://www.electrive.com/2026/05/20/electric-powerhouse-mercedes-amg-unveils-gt-4-door-coupe/) [PRESĂ, consistent with each other].
- Cell chemistry: **NCMA cathode (Ni, Co, Mn, Al) and silicon-containing anode** — [ecomento.de, 28 Aug 2026](https://ecomento.de/2026/08/28/webasto-batterien-fuer-das-mercedes-amg-gt-4-tuerer-coupe/); [Autotrader NZ](https://autotrader.co.nz/news/mercedes-amg-goes-electric-with-860kw-gt-4-door-coupe) [PRESĂ]. Webasto builds the batteries — [Webasto press release](https://www.webasto.com/en-int/newsroom/press-releases/battery-amg.html) (not read).
- Range: about 700 km WLTP (headline of [evkx.net](https://evkx.net/articles/mercedes/amg-gt-4-door-world-premiere/); Design News: 435 miles) [PRESĂ].

**Values requested but NOT found [NEPUBLICAT in reachable sources]**
- Per-motor peak/continuous power and torque (front vs. each rear motor), and the front/rear axle kW split.
- Motor max speed, mass per motor, power density of the production motor. No source gave "24 kg" or any production per-motor mass. The only masses published are for YASA *prototypes* (13.1 kg/550 kW; 12.7 kg/750 kW).
- Whether the windings are directly oil-cooled (YASA catalog motors use dielectric oil, but no AMG-specific statement was found).
- Inverter semiconductor (SiC or not) and inverter voltage rating.
- Rear planetary and front spur-gear ratios.
- Tyre sizes.

### Inferences
- Averaging over three motors [CALCUL]: GT 63 peak 860 / 3 ≈ 287 kW, continuous 530 / 3 ≈ 177 kW, torque 2,000 / 3 ≈ 667 N·m (wheel- or motor-level unclear; Mercedes system torque is normally at the wheels-equivalent system level). The **continuous** average (~177 kW) is close to the YM720's 180 kW continuous. The average **peak** (~287 kW) is below the YM720's 350 kW. This similarity is coincidental. It does **not** show that AMG uses the YM720, and the motors probably are not equally rated front and rear.
- The project should **not** write "AMG GT uses 3 × YASA YM720". It may write: "3 × YASA-technology axial-flux motors (Mercedes-AMG/YASA in-house design, produced in Berlin-Marienfelde); in this project modeled with the catalog YASA YM720 as a public stand-in."
- If the project models a front disconnect unit (DCU) on a triple-motor car, that is not supported by the sources found. The DCU is documented for the GT 53 front boost motor.
- Discrepancies to be aware of: "1,360" for the GT XX is PS/hp, not kW (≈1,000 kW). The concept had ">3,000 cells", while the production car has 2,660.

### Gaps
- The full Mercedes press kit (media.mercedes-benz.com) and the MBUSA GT XX release could not be fetched. They may contain gear ratios, tyre sizes and inverter details. Opening them directly is the next step.
- Tyre sizes for the GT 55/GT 63: not found.

## Q4: Which real, publicly specified motor is the best-documented substitute for a student project?

### Takeaway
No substitute is needed for existence: the **YASA YM720 exists**, and its mechanical/power data are citable from YASA's official Series Motors page. Its **electrical** parameters are unpublished, as for every YASA motor. For a model that needs citable p, R_s, L_d/L_q, ψ and J, the best-documented real alternative is the **EMRAX 348**, whose versioned public datasheet includes all of them. The trade-off is lower max speed (≈4,000–5,500 rpm) and different power ratings.

### Cited Findings
- YM720: 350/180 kW, 700/350 N·m, 10,000 rpm, 33 kg, 345 × 123 mm, dielectric oil, 400–800 V class — [YASA Series Motors](https://yasa.com/yasa-series-motors/).
- EMRAX 348: 10 pole pairs; peak torque 1,000 N·m; v1.5: peak/continuous power 400/210 kW, continuous torque 500 N·m, rotor inertia 0.22042 kg·m². An earlier v1.7 (2025): 400/180 kW, max speed 5,500 rpm, L_d/L_q 468/514, 204/223 and 31/35 µH with R_s 30.21, 13.06 and 2.23 mΩ (HV/MV/LV windings). The latest v1.7 (2026 upload) lists different variant tables: R_s 4.62 / 7.64 / 63.15 mΩ, L_d/L_q 57/64, 113/124 and 935/1027 µH. The product page states peak power 340 kW at 4,000 rpm and continuous up to 176 kW / 396 N·m — [EMRAX 348 product page](https://emrax.com/e-motors/emrax-348/); [datasheet v1.5](https://emrax.com/wp-content/uploads/2024/02/EMRAX_348_datasheet_v1.5.pdf); [datasheet v1.7 (2025)](https://emrax.com/wp-content/uploads/2025/06/EMRAX-348_datasheet_v1.7.pdf); [datasheet v1.7 (2026)](https://emrax.com/wp-content/uploads/2026/08/EMRAX_348_datasheet_v1.7.pdf) (all via search extracts; versions conflict).
- YASA P400 R: 160 kW / 370 N·m peak, ≤100 kW continuous, 28.2 kg — see Q1 sources. It is smaller than the YM720 and its datasheet is gated.
- Turntide publishes an axial-flux motor range datasheet — [Turntide datasheet](https://turntide.com/documents/datasheet/axial-flux-motor-range-datasheet). Values were not extracted in this session.

### Inferences
- Recommended citation strategy for the project:
  1. Keep **YASA YM720** as the chosen motor. Cite https://yasa.com/yasa-series-motors/ for P, M, n, mass, dimensions and cooling, and add the access date.
  2. State explicitly that p, R_s, L_d, L_q, ψ and J are **assumed design values**, because YASA does not publish them. Either justify them by analogy with the EMRAX 348 (p = 10, J ≈ 0.22 kg·m²) and the academic YASA 12-slot/10-pole literature, or re-derive ψ and L_d so that the YM720 envelope (700 N·m at ≤ ~670 A, 10,000 rpm at 800 V) is internally consistent. The current set (ψ = 0.070 Wb, L_d = 65 µH, p = 10) does not allow field weakening to 10,000 rpm (see Q2).
  3. Describe the AMG GT link as "inspired by" the AMG.EA architecture, not as using the YM720.
- Also cite the EMRAX 348 datasheet **version** used, because values change between v1.5, v1.6 and v1.7.

### Gaps
- Turntide AF300D and Helix SPM177-91 values were not verified in this session; they are out of scope or no reachable source was found.
- All EMRAX values come from search extracts of PDFs. Check the exact winding variant before using its R_s and L_d/L_q.
