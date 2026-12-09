# Vehicle, reducer and wheel inputs: AMG GT 63 4-Door Coupé electric (AMG.EA) and the 10-car average

Research date: 2026-12-09. Method note: in this session, WebFetch could not reach media.mercedes-benz.com or electrive.com (the hosts were outside the session's network allowlist). The Mercedes figures below therefore come from search-engine excerpts of the Mercedes press release and of secondary outlets (electrive, evkx, Yahoo Autos, Wards). They were not read directly from the full press kit. Before final submission, check every Mercedes figure against the press kit: https://media.mercedes-benz.com/en/article/c8b7109f-2287-4070-b776-9204da1513ef . The arithmetic in the Inferences sections was done locally in Python.

## Q1. Official tyre sizes and rolling radius of the GT 63, and whether 0.35 m suits the 10-car average

### Takeaway
None of the sources found give official tyre sizes for the electric GT 63 4-Door, so the project's assumed 295/30 R21 is still **unverified**. Its 295/30 R21 sizes come from the petrol GT 63. Even so, any plausible 20–21″ performance fitment gives a dynamic rolling radius of about 0.345–0.353 m. That makes r = 0.35 m a sound value for the average car (it is about 0.5–1.5 % above a typical dynamic radius), and r_w = 0.3445 m a sound value for the GT 63.

### Cited Findings
- Searches of the Mercedes press release, Mercedes UK model pages and launch coverage returned **no tyre or wheel-size data for the electric GT 4-Door**. — [Mercedes press release](https://media.mercedes-benz.com/en/article/c8b7109f-2287-4070-b776-9204da1513ef); [Mercedes UK](https://www.mercedes-benz.co.uk/passengercars/models/coupe/amg-gt-4-door/overview.html); [Yahoo Autos](https://autos.yahoo.com/ev-and-future-tech/articles/mercedes-reveals-electric-amg-gt-160036961.html)
- The **petrol** GT 63 4MATIC+ (585 hp, 2023–) is listed with 295/30 R21 and 295/35 R20. A Michelin Pilot Sport EV 295/30 ZR21 102Y also appears in that listing, so the project's 295/30 R21 probably came from the ICE car. — [Tyreleader](https://cars.tyreleader.co.uk/tyres/mercedes/gt/sls-amg-gt-4718/39790)
- Michelin's AMG GT 63 page (petrol) lists front 295/30 ZR21 102Y XL and rear 305/30 ZR21 107Y XL on the Pilot Sport S 5 MO1. — [Michelin](https://www.michelinman.com/auto/manufacturers/mercedes-benz/amg-gt-63)
- The previous petrol GT 63 4-Door (2020) used 265/40 R20 front with 295/35 R20 rear, or 275/35 R21 front with 315/30 R21 rear. — [tiresize.com](https://tiresize.com/tires/Mercedes-Benz/AMG-GT/2020/63-4-Door-Coupe/)
- Tyre sizes for the comparison cars:
  - Porsche Taycan Turbo GT: 265/35 ZR21 101Y XL front, 305/30 ZR21 104Y XL rear. — [automobile-catalog](https://www.automobile-catalog.com/tire/2025/3311600/porsche_taycan_turbo_gt.html); [Mavis](https://www.mavis.com/vehicle/porsche/taycan/2026/turbo-gt/)
  - Xiaomi SU7 Ultra: 265/35 R21 front, 305/30 R21 rear (Pirelli P Zero, 21″). An option lists 265/35 R21 front with 325/30 R21 rear. A 2027 registration filing shows 295/30 ZR21 front with 325/30 ZR21 rear (single report; treat as provisional). — [Gasgoo](https://autonews.gasgoo.com/new_energy/70035343.html); [makstton fitment guide](https://makstton.com/blogs/xiaomi-wheel-fitment-guides/xiaomi-su7-ultra-fitment); [xiaomi.autoclub.eu](https://en.xiaomi.autoclub.eu/article/xiaomi-su7-ultra-2027-wider-tires-and-new-aerodynamics-for-the-nordschleife-75)
  - Tesla Model S Plaid: 265/35 R21 front confirmed in a lap-database listing. The rear size was not confirmed. — [LapMeta](https://lapmeta.com/en/vehicle/20/1492)
  - Audi RS e-tron GT, Lucid Air Sapphire, Rimac Nevera, Lotus Emeya R, Maserati GranTurismo Folgore, Yangwang U9: **not found in this session** (see Gaps).
- Tyre-radius method: the overall diameter is D = rim·25.4 + 2·W·AR/100 (mm), which follows from the ISO/ETRTO size designation. The ETRTO/DIN 70020 rolling-circumference convention for passenger radial tyres is C_dyn ≈ 3.05·D, so r_dyn = 3.05·D/(2π) = 0.9708·(D/2). The project's factor of 0.97 is therefore equivalent. *This is a standard engineering convention quoted from domain knowledge; no ETRTO document was fetched in this session.*

### Inferences
- Computed radii (local calculation):

| Size | D (mm) | r_free (mm) | r_dyn = 0.97·r_free (mm) |
|---|---|---|---|
| 295/30 R21 | 710.4 | 355.2 | **344.5** (matches the project's 0.3445 m) |
| 265/35 R21 | 718.9 | 359.4 | 348.7 |
| 305/30 R21 | 716.4 | 358.2 | 347.5 |
| 315/30 R21 | 722.4 | 361.2 | 350.4 |
| 325/30 R21 | 728.4 | 364.2 | 353.3 |
| 295/35 R20 | 714.5 | 357.2 | 346.5 |
| 295/30 R22 | 735.8 | 367.9 | 356.9 |

- Every 20–21″ performance fitment found for the set has r_dyn between 0.345 and 0.353 m. The course default r = 0.35 m is a defensible average. Strictly, it is closer to the *unloaded* radius minus about 2 %.
- For the GT 63, rear-axle sizes of 295/30 R21 and 305/30 R21 differ by only 3 mm in r_dyn (344.5 vs 347.5 mm, about 0.9 %). The error from the unverified tyre premise is therefore small, but the premise should be labelled "assumed, by analogy to the petrol GT 63".

### Gaps
- Official tyre and wheel sizes for the electric AMG GT 63 and GT 55 4-Door (standard and optional 20/21/22″) were unpublished in the sources reached. The press kit and configurator could not be fetched (network block).
- Tyre sizes for the RS e-tron GT, Lucid Air Sapphire, Model S Plaid rear, Nevera, Emeya R, GranTurismo Folgore and Yangwang U9 were not verified.

## Q2. Published reducer ratios and motor speeds, and whether a 4:1 ratio with a 10 000 rpm motor is realistic

### Takeaway
Real high-performance EVs use single-speed ratios of roughly **6.8–9:1** (Taycan rear 1st gear about 15–16:1), paired with motors that run at **about 13 000–27 000 rpm**. A 4:1 ratio is consistent with a motor limited to 10 000 rpm, but it is not representative of the reference cars. The ratio should follow from the motor's maximum speed through i = n_max·2π·r/(60·v_max).

### Cited Findings
- **AMG.EA (GT 4-Door / GT XX):**
  - Rear unit: two axial-flux motors, each with a compact planetary gearset and an inverter, in one housing. — [Mercedes press information (Concept AMG GT XX PDF)](https://media.mbusa.com/storage/media/api/1/releases/e86ffcf084d04ae69c1101a2a700bdeb-press-release-concept-amg-gt-xx-a-new-dimension-of-performance.pdf)
  - Front unit: one axial-flux motor with a spur-gear transmission and inverter. A Disconnect Unit (DCU) decouples the front motor when it is not needed. — [AutoConnectedCar](https://www.autoconnectedcar.com/2026/10/mercedes-amg-gt-full-size-electric-suv-3-motors-800-volt-battery-fast-charging/); [EVO India](https://www.evoindia.com/news/car-news/mercedes-concept-amg-gt-xx-587004)
  - Motor speeds: rear motors above 13 000 rpm, front motor above 15 000 rpm. — [Electrified Future](https://www.electrified-future.com/news/inside-mercedes-amgs-axial-flux-motor-architecture)
  - One analysis says Mercedes-AMG has not disclosed whether the front gearbox is planetary or spur. — [Electrified Future](https://www.electrified-future.com/news/inside-mercedes-amgs-axial-flux-motor-architecture)
  - **No numeric AMG.EA gear ratio was found (unpublished).**
- **Porsche Taycan:**
  - Front axle: single-speed, 8.05:1.
  - Rear axle: 2-speed, 1st gear about 15:1 (Porsche: "one wheel revolution corresponds to fifteen revolutions of the electric motor"). Wikipedia and Jalopnik give 16:1. 2nd gear is 8.05:1.
  - The motor reaches its 16 000 rpm maximum at about 81 mph in 1st gear (Jalopnik).
  - — [Porsche Newsroom](https://newsroom.porsche.com/christophorus/en/2019/392/taycan-components.html); [Porsche technology press kit PDF](https://newsroom.porsche.com/dam/jcr:93483663-c12b-43ca-98f5-b1b8b845e321/PAG_Taycan_Technology_PM_EN.pdf.PDF); [Wikipedia](https://en.wikipedia.org/wiki/Porsche_Taycan); [Jalopnik](https://www.jalopnik.com/an-extremely-detailed-look-at-the-porsche-taycans-engin-1837802533/)
- **Tesla Model S Plaid:**
  - Official owner's manual: front and rear drive units are both **7.56:1**. The non-Plaid Model S rear unit is 9.04:1. The rear rotors are carbon-fibre-wrapped. — [Tesla Owner's Manual (specs)](https://www.tesla.com/ownersmanual/models/en_us/GUID-E414862C-CFA1-4A0B-9548-BE21C32CAA58.html)
  - A maximum of about 20 000 rpm is quoted only by secondary sources (unofficial). — [Electric Future](https://www.electricfuture.com/tesla-model-s-plaid/)
- **Lucid Air Sapphire:**
  - Official spec sheet: single-speed, **7:1 front, 6.8:1 rear**, 908 kW (1234 hp), 1940 N·m. — [Lucid Air Sapphire tech specs 2024 PDF](https://lucidmotors.com/media/document/lucid-air-sapphire-technical-specs-2024.pdf)
  - A motor speed of up to 20 000 rpm is reported from a 2022 Lucid announcement (secondary). — [EVSpecifications](https://www.evspecifications.com/en/news/73b7340)
- **Rimac Nevera:**
  - Four motors, each driving through its own single-speed gearbox. The two rear gearboxes share one housing.
  - Front motors: 2 × 220 kW and 280 N·m. Rear motors: 2 × 480 kW and 900 N·m.
  - **No Nevera ratio is published.**
  - Rimac's gearbox-development page cites 18 000 rpm on the input shafts. Rimac Technology's generic powertrain platform lists a "gear ratio 5.5–15.5" range, which is not Nevera-specific.
  - — [Rimac engineering](https://www.rimac-automobili.com/nevera/engineering/); [Rimac gearbox development](https://rimac-automobili.com/development/gearbox-development/); [Rimac Technology powertrain](https://www.rimac-technology.com/powertrain)
- **Xiaomi SU7 Ultra:**
  - HyperEngine V8s motor: 425 kW, **27 200 rpm** maximum. The transmission is single-speed reduction, and the **ratio is unpublished** (Carfolio's ratio fields are blank). — [encyCARpedia](https://www.encycarpedia.com/xiaomi/25-su7-ultra-saloon); [Wikipedia](https://en.wikipedia.org/wiki/Xiaomi_SU7); [Carfolio](https://www.carfolio.com/xiaomi-su7-ultra-830885)
- **YASA axial-flux motors (catalogue products, not the AMG in-house units):**
  - P400 R: maximum speed 8 000 rpm, 160 kW peak at 700 V DC, 96 % peak efficiency, from 24 kg. An older YASA 400 sheet gives 0–7 500 rpm. — [YASA P400 R datasheet PDF](https://yasa.com/media/2021/05/yasa-p400rdatasheet-rev-14.pdf); [YASA 400 sheet](https://www.e-kart.fr/images/stories/technique/yasa/YASA-400-Product-Sheet.pdf)

### Inferences
- Relation: n_motor = i · v / (2π·r) · 60, with v in m/s and r in m.
  - Average car (v_max = 315.9 km/h, r = 0.35 m): the wheel turns at 2 394 rpm, so i = 4 gives 9 577 rpm. This reproduces the project's calculation.
  - Ratio needed to reach v_max for a given motor speed limit:

| n_max (rpm) | i needed |
|---|---|
| 8 000 (YASA P400) | 3.34 |
| 10 000 | 4.18 |
| 13 000 | 5.43 |
| 16 000 (Taycan) | 6.68 |
| 20 000 (Plaid/Lucid, secondary) | 8.35 |
| 27 200 (SU7 Ultra) | 11.36 |

  - GT 63 at 300 km/h with r = 0.3445 m: the wheel turns at 2 310 rpm. "Rear above 13 000 rpm" implies i_rear ≥ 5.63. "Front above 15 000 rpm" implies i_front ≥ 6.49. The project's estimates (i_rear ≈ 5.6–5.9, i_front ≈ 6.4–6.8) are consistent with these lower bounds. They remain **estimates, not published values**.
- 4:1 with 10 000 rpm is internally consistent, since v_max is reached at 96 % of n_max. However, it matches an older or low-speed motor class (YASA catalogue motors at 8 000 rpm), not the reference cars, which use high-speed motors with i ≈ 7–9.
- If the project wants to represent the class, choose n_max first (for example 15 000–20 000 rpm), then derive i ≈ 6.3–8.4. Motor torque falls by the same factor for the same wheel torque, which reduces motor size and mass. This is the reason the industry uses high ratios.
- If the project keeps a 10 000 rpm axial-flux motor (YASA-like), i ≈ 4 is correct and should be justified explicitly as a consequence of the chosen motor.

### Gaps
- AMG.EA planetary and spur ratios, DCU details, and the exact maximum motor speeds were unpublished (only "above 13 000 / above 15 000 rpm" was available).
- Ratios for the Nevera, SU7 Ultra, RS e-tron GT, Emeya R, Folgore and U9 were not found or not searched (tool-call budget).
- The maximum motor speed for the Plaid and Lucid has no primary source.

## Q3. Real reducer hardware for high-speed and axial-flux motors: ratio range, efficiency, datasheets

### Takeaway
Published e-axle planetary products accept input speeds up to about 20 000 rpm and use single-speed ratios of about **5.5–15.5**, with 7–12 typical for coaxial planetary units. A datasheet efficiency figure was not found in this session, so the 0.99 assumption is **unverified**. The reducer for the AMG axial-flux motors is in-house (Mercedes-AMG) and undocumented.

### Cited Findings
- **Schaeffler E-Axle Planetary Transmission – Coaxial:** single-speed ratio **7 to 12**, input speed up to **20 000 rpm**, input torque up to 500 N·m, output torque variants of 3 240–5 000 N·m, power density above 300 N·m/kg. No numeric efficiency is given on the page. — [Schaeffler product page](https://www.schaeffler.de/en/products-and-solutions/e-mobility/e-axle-planetary-transmission-coaxial/)
- **JATCO 1-axis e-axle:** stepped planetary gear set with a **ratio of 9.692**, and efficiency named as a design goal (the numeric value was not extracted). — [JATCO Technical Review 2021 PDF](https://www.jatco.co.jp/wp-jatco/wp-content/themes/JATCO/assets/document/review/english/2021/JTR21_01_EN.pdf)
- **Rimac Technology powertrain platform:** gear ratio range 5.5–15.5. **Rimac gearbox development:** input shafts at 18 000 rpm. — [Rimac Technology](https://www.rimac-technology.com/powertrain); [Rimac gearbox development](https://rimac-automobili.com/development/gearbox-development/)
- **AMG.EA:** rear uses one compact planetary gearset per motor, front uses spur gears plus a DCU. The design is in-house, with no supplier datasheet. — [Mercedes press information PDF](https://media.mbusa.com/storage/media/api/1/releases/e86ffcf084d04ae69c1101a2a700bdeb-press-release-concept-amg-gt-xx-a-new-dimension-of-performance.pdf)
- **Axial-flux motor with planetary gearset integrated in the motor assembly:** a patent exists (US 12294280, "Integrated axial flux motor assemblies including planetary gearsets"). Its assignee and figures were not read. — [USPTO PDF](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12294280)
- Higher motor speeds need greater total reduction, which can lower driveline efficiency. — [arXiv e-axle concepts paper](https://arxiv.org/pdf/2605.07657)

### Inferences
- A simple planetary stage (sun input, ring fixed, carrier output) has i = 1 + Z_ring/Z_sun. Geometry and planet size typically limit it to about 3–10 per stage. Products at 7–12 (Schaeffler) or 9.7 (JATCO) use stepped planets or two stages. *This is a textbook relation, not fetched.* i = 4 is easily achieved with one simple planetary stage. i ≈ 6–8 is still single-stage territory.
- η = 0.99 is plausible for a **single mesh stage at high load**. A full reducer (meshes plus bearings, seals, churning and, on the front, a DCU) is more realistically 0.97–0.98, especially at high speed and part load. *This is domain knowledge with no datasheet confirmation found; flag it as an assumption or run a sensitivity case at 0.97.*

### Gaps
- No GKN, ZF, Magna, Getrag or Ricardo e-axle datasheets with ratio and efficiency were found within the tool budget.
- No published efficiency map for any single-speed EV reducer was found.

## Q4. Values and sources for f, µ, air density, h/L and δ

### Takeaway
f = 0.013 is high for modern performance-EV tyres: it lies above the worst EU label class (E ≥ 10.6 N/kN, i.e. f ≥ 0.0106). Air density 1.293 kg/m³ corresponds to 0 °C. At 20 °C the value is 1.204 kg/m³, so 1.293 overstates aerodynamic drag by 7.4 %. µ = 0.8 cannot explain the cars' acceleration: the official 2.1 s 0–100 km/h implies an average of about 1.35 g, so it needs µ ≳ 1.3 on the driven axles.

### Cited Findings
- **EU tyre label, C1 passenger tyres (Reg. (EU) 2020/740, measured under UNECE R117 Annex 6):** class A has RRC ≤ 6.5 N/kN, and class E is ≥ 10.6 N/kN. — [legislation.gov.uk Reg 2020/740 annex](https://www.legislation.gov.uk/eur/2020/740/annexes/data.xht?view=snippet&wrap=true); [EUR-Lex](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX:42016X0812(01)); [Wikipedia Tyre label](https://en.wikipedia.org/wiki/Tyre_label)
- **Rotating-mass factor:** passenger-car relation δ = 1.04 + 0.0025·i². The 1.04 term covers wheel inertia, and the second term covers components at motor speed times the overall ratio. For single-speed EVs, i is the fixed overall ratio. — [MDPI Applied Sciences 11(23):11474](https://www.mdpi.com/2076-3417/11/23/11474); [Virginia Tech thesis on rotating inertia in EVs](https://vtechworks.lib.vt.edu/server/api/core/bitstreams/42728a07-b0a2-49e8-8968-311179eb0f5c/content)
- **Demonstrated adhesion:** the Rimac Nevera reached 1.5 g longitudinal acceleration. — [InsideEVs](https://insideevs.com/news/526316/rimac-nevera-acceleration-1_5g/)
- **Air density:** 1.293 kg/m³ at 0 °C and 101.325 kPa (dry); 1.204 kg/m³ at 20 °C; 1.225 kg/m³ for the ISA at 15 °C. *These are standard reference values from domain knowledge; the page was not fetched in this session.* — [Wikipedia Density of air](https://en.wikipedia.org/wiki/Density_of_air)

### Inferences
- **f:** about 0.008–0.011 is realistic for UHP and EV tyres (label classes B–E), rising with speed. Keeping 0.013 is conservative. If the project keeps it, justify it as the course value covering speed dependence. Otherwise use about 0.010 together with a speed term.
- **ρ:** use 1.204 (20 °C) or 1.225 (ISA) for performance calculations. 1.293 overstates aerodynamic drag at v_max by 7.4 %, and it changes the v_max power balance by the same proportion in the aerodynamic term.
- **µ:**
  - 0.8 is a generic dry-asphalt peak value for ordinary tyres. *Textbook tables (Wong, Gillespie) give peak values of about 0.8–0.9 for dry asphalt; this was not verified this session.*
  - The GT 63's official 0–100 km/h in 2.1 s means 27.78/2.1 = 13.2 m/s² = **1.35 g average**. The project's 2.4 s gives 1.18 g. With AWD and some dynamic load transfer, µ ≈ 1.2 (project) is not enough for 2.1 s. About 1.35–1.5 is needed, consistent with the Nevera's 1.5 g.
  - For a dimensioning calculation, keep µ = 0.8 for the "normal road" case and use 1.2–1.4 only for the launch-control performance case.
- **δ:** with i = 4, δ ≈ 1.08. With i ≈ 7, δ ≈ 1.16. The formula comes from ICE practice and overestimates for EVs with low-inertia rotors (axial-flux rotors are light but large in diameter), so treat δ ≈ 1.05–1.10 as a range assumption.
- **h/L:** with L = 3.040 m (GT 4-Door), h/L = 0.17 gives h ≈ 0.52 m. Low floor-battery sports sedans are likely below this, but no published value was found.

### Gaps
- No published CG height was found for the GT 4-Door electric or any comparison car, and no study source gave h/L for low EV sedans. The 0.17 ratio remains a course assumption.
- No primary Wong or Gillespie adhesion table was retrieved.
- No measured rolling-resistance coefficient was found for specific OE EV performance tyres (for example the Michelin Pilot Sport EV).

## Q5. Official performance, consumption, battery and charging data for the Mercedes-AMG GT 4-Door electric

### Takeaway
The world premiere was on 20 May 2026. The GT 63 4MATIC+ delivers 860 kW and about 2 000 N·m. Mercedes gives 0–100 km/h in **2.1 s** and 0–200 km/h in **6.4 s**, with v_max **300 km/h** only with the AMG Driver's Package. The battery is 106 kWh net at above 800 V, DC charging peaks above 600 kW, and WLTP consumption is 21.0–17.9 kWh/100 km. The project's 0–100 km/h value of 2.4 s conflicts with the press-based 2.1 s and should be corrected or sourced.

### Cited Findings
- **Launch and platform:** the car was revealed on 20 May 2026 as the first model on AMG.EA. It has three axial-flux motors and an 800 V AMG High Performance Electric Battery. — [Mercedes press release](https://media.mercedes-benz.com/en/article/c8b7109f-2287-4070-b776-9204da1513ef); [electrive](https://www.electrive.com/2026/05/20/electric-powerhouse-mercedes-amg-unveils-gt-4-door-coupe/); [Wards](https://www.wardsauto.com/news/mercedes-amg-unveils-new-electric-gt-4-door-coupe/820505/)
- **Output and torque:**
  - GT 63: 860 kW (1 169 PS / 1 153 hp) and 1 475 lb-ft (≈ 2 000 N·m).
  - GT 55: 805 hp and 1 328 lb-ft.
  - — [Yahoo Autos](https://autos.yahoo.com/ev-and-future-tech/articles/mercedes-reveals-electric-amg-gt-160036961.html); [automobile-catalog](https://www.automobile-catalog.com/car/2026/3653165/mercedes-amg_gt_63_4-door_coupe_ev.html)
  - The 530 kW continuous figure in the project was **not found in any source**.
- **Acceleration and top speed:**
  - 0–100 km/h in **2.1 s** and 0–200 km/h in **6.4 s**. — [electrive](https://www.electrive.com/2026/05/20/electric-powerhouse-mercedes-amg-unveils-gt-4-door-coupe/); [evkx](https://evkx.net/articles/mercedes/amg-gt-4-door-world-premiere/)
  - One catalogue page shows 2.4 s, which conflicts with the 2.1 s figure. — [automobile-catalog](https://www.automobile-catalog.com/car/2026/3653165/mercedes-amg_gt_63_4-door_coupe_ev.html)
  - v_max is 300 km/h (186 mph) with the optional AMG Driver's Package. — [Yahoo Autos](https://autos.yahoo.com/ev-and-future-tech/articles/mercedes-reveals-electric-amg-gt-160036961.html); [electrive](https://www.electrive.com/2026/05/20/electric-powerhouse-mercedes-amg-unveils-gt-4-door-coupe/)
  - The standard (non-package) v_max for the GT 63 **was not confirmed**.
  - Mercedes UK lists lower variants: 816 hp with 2.8 s to 62 mph and 162 mph, and 544 hp with 3.9 s and 143 mph. — [Mercedes UK](https://www.mercedes-benz.co.uk/passengercars/models/coupe/amg-gt-4-door/overview.html)
- **WLTP:**
  - GT 63: combined 21.0–17.9 kWh/100 km, range 596–696 km. GT 55: 21.0–17.8 kWh/100 km. — [evkx](https://evkx.net/articles/mercedes/amg-gt-4-door-world-premiere/); [electrive](https://www.electrive.com/2026/05/20/electric-powerhouse-mercedes-amg-unveils-gt-4-door-coupe/)
  - Headline range "up to about 700 km WLTP" (best variant). — [evkx](https://evkx.net/articles/mercedes/amg-gt-4-door-world-premiere/)
  - The UK pages list 426 mi for the 816 hp variant and 483 mi for the 544 hp variant. — [Mercedes UK](https://www.mercedes-benz.co.uk/passengercars/models/coupe/amg-gt-4-door/overview.html)
- **Battery:** **106 kWh net (usable)** for both the GT 63 and GT 55, with the system at above 800 V. **Gross capacity was not found (unpublished in the sources reached).** — [evkx](https://evkx.net/articles/mercedes/amg-gt-4-door-world-premiere/); [Yahoo Autos](https://autos.yahoo.com/ev-and-future-tech/articles/mercedes-reveals-electric-amg-gt-160036961.html)
- **DC charging:**
  - Above 800 A charging current, giving a peak above **600 kW**.
  - 10–80 % in 11 min, and up to 460 km WLTP (≈ 70 kWh) in 10 min.
  - Mercedes UK lists 10–80 % in 16 min for the 544 hp variant.
  - — [Mercedes press release](https://media.mercedes-benz.com/en/article/c8b7109f-2287-4070-b776-9204da1513ef); [evkx](https://evkx.net/articles/mercedes/amg-gt-4-door-world-premiere/); [Mercedes UK](https://www.mercedes-benz.co.uk/passengercars/models/coupe/amg-gt-4-door/overview.html)
- **AC charging (22 kW?):** **not confirmed by any source found.**
- **12 V and auxiliary system:** **no data found.**
- **Mass, aerodynamics and dimensions:**
  - DIN kerb weight 2 460 kg (Yahoo gives ≈ 5 423 lb).
  - Cd 0.22.
  - Wheelbase 3 040 mm.
  - One UK listing gives length 5 093 mm and height 1 417 mm. These differ between listings.
  - — [Mercedes press release (via search excerpt)](https://media.mercedes-benz.com/en/article/c8b7109f-2287-4070-b776-9204da1513ef); [electrive](https://www.electrive.com/2026/05/20/electric-powerhouse-mercedes-amg-unveils-gt-4-door-coupe/); [Yahoo Autos](https://autos.yahoo.com/ev-and-future-tech/articles/mercedes-reveals-electric-amg-gt-160036961.html); [Mercedes UK](https://www.mercedes-benz.co.uk/passengercars/models/coupe/amg-gt-4-door/overview.html)
  - Frontal area 2.44 m² was **not found** (it is probably an estimate).
  - The GT 53 variant (2 375 kg, Cd 0.21) is a different model and should not be mixed in. — [Zigwheels UAE](https://www.zigwheels.ae/car-news/mercedes-amg-gt-53-4-door-coupe-unveiled-the-entry-point-into-amgs-new-gt-family)
- **Concept AMG GT XX (2025, the predecessor of AMG.EA):** 1 360 hp, 360 km/h. These are concept figures and should not be used for the production car. — [EVO India](https://www.evoindia.com/news/car-news/mercedes-concept-amg-gt-xx-587004); [electrive 2025](https://www.electrive.com/2025/06/26/mercedes-amg-unveils-electric-concept-amg-gt-xx-with-axial-flux-motors/)

### Inferences
- Replace 2.4 s with 2.1 s (the official expected value). This raises the required average acceleration from 1.18 g to 1.35 g. The required µ (Q4) and the wheel torque or launch power check must then be recomputed.
- Using v_max = 300 km/h for the GT 63 implicitly assumes the Driver's Package. State this explicitly.
- Average consumption is about 19.5 kWh/100 km, and 106 kWh / 0.195 ≈ 545 km. That is below 596 km, which suggests the 596–696 km range relates to the lower end of the consumption band (106 / 0.179 ≈ 592 km). Recheck the official value pairings.

### Gaps
- Not found or unconfirmed: official tyre sizes, gross battery capacity, AC on-board charger power, 12 V system, continuous (30-min) power, frontal area, standard v_max without the Driver's Package, and motor-by-motor power split.
- All Mercedes figures were obtained via search excerpts because the press-kit host was blocked. Verify them against the press kit before final submission.
