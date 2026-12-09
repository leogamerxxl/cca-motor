# 800 V power electronics: real components and datasheets (traction inverter, bidirectional DC-DC, DC link, sensing, gate drivers, 22 kW OBC, HV-to-12 V LDC)

> **How this was researched (read first).** In this session every direct PDF/web fetch failed with a DNS/egress block: assets.wolfspeed.com, www.wolfspeed.com, www.farnell.com, docs.rs-online.com and datasheet.octopart.com were all unreachable. To fetch them, those hosts have to be allowed in the session's network settings. All values below therefore come from web-search extracts of the primary pages and PDFs, and the URLs given are those primary pages. Values marked **[UNCONFIRMED]** could not be read from a primary-source extract. Before final submission, re-check every number against the PDF itself, especially table values that came through as unlabelled snippets.

---

## Q1. Wolfspeed CAB760M12HM3: are the project's values right, and what is a realistic traction-module alternative?

### Takeaway
The headline data hold up: 1200 V, 760 A class, 62 mm HM half-bridge, R_DS(on) = 1.33 mΩ typ at 25 °C, 765 A at T_C = 90 °C, E_on = 23.7 mJ and E_off = 17.8 mJ. The switching energies need one correction: they are given at **T_VJ = 175 °C** (600 V, 760 A, R_G = 1 Ω), not at room temperature, and the report must say so. The 2.34 mΩ at 175 °C value could not be confirmed from an extract. Three half-bridge modules per inverter at ≈ 667 A peak is electrically realistic, but it is an industrial-format solution. Series EV traction inverters use automotive six-pack modules such as Infineon HybridPACK Drive G2 FS01MR12A8MA2B (1200 V / 500 A) or Wolfspeed YM3/YM4 ECB…M12YM… (1200 V, 460–700 A).

### Cited Findings
**CAB760M12HM3: identity and revision**
- Wolfspeed describes the CAB760M12HM3 as a "1200 V, 760 A, Silicon Carbide High-Performance, Half-Bridge Module" in the **62 mm HM family** footprint, with T_J,max = 175 °C. Search extracts give the module size as 110 × 65 × 12.2 mm (dimension not verified in the PDF). — [Wolfspeed product page](https://www.wolfspeed.com/products/power/sic-power-modules/hm-power-module-family/cab760m12hm3/); [Wolfspeed HM family](https://www.wolfspeed.com/hm-power-module-family/); [Datasheet PDF](https://assets.wolfspeed.com/uploads/2024/01/Wolfspeed_CAB760M12HM3_data_sheet.pdf)
- Datasheet revisions: per the search-index extract, CAB760M12HM3 and CAB760M12HM3T share one datasheet, **Rev. 5, September 2025**, which matches the project's citation "Rev. 5 (09.2025)". The R/RT variant has a separate datasheet, Rev. 4, September 2025. An older Rev. 1 (2022-02-25) is mirrored on alldatasheet. — [CAB760M12HM3 datasheet](https://assets.wolfspeed.com/uploads/2024/01/Wolfspeed_CAB760M12HM3_data_sheet.pdf); [CAB760M12HM3R datasheet](https://assets.wolfspeed.com/uploads/2024/01/Wolfspeed_CAB760M12HM3R_data_sheet.pdf); [alldatasheet mirror](https://www.alldatasheet.com/datasheet-pdf/pdf/1673168/WOLFSPEED/CAB760M12HM3.html)

**CAB760M12HM3: electrical values**
- **R_DS(on) = 1.33 mΩ typ, 1.73 mΩ max** at V_GS = 15 V, I_D = 760 A, 25 °C (devices only). The extract also shows a second row "at 175 °C", but its numeric value was not legible. Digi-Key and Arrow list 1.73 mΩ max at 760 A, 15 V. — [CAB760M12HM3R datasheet](https://assets.wolfspeed.com/uploads/2024/01/Wolfspeed_CAB760M12HM3R_data_sheet.pdf); [Digi-Key](https://www.digikey.com/en/products/detail/wolfspeed-inc/CAB760M12HM3/12716916); [Arrow](https://www.arrow.com/en/products/cab760m12hm3/wolfspeed)
- **R_DS(on) = 2.34 mΩ at 175 °C: [UNCONFIRMED].** It is not visible in any extract. It needs a direct reading of the datasheet table or the R_DS(on)-vs-T_J figure.
- **I_D = 765 A** appears next to "V_GS = 15 V, T_C = 90 °C" in the datasheet extract. The parameter label was cut off, but the layout indicates continuous drain current at T_C = 90 °C. Distributors list **1015 A continuous at 25 °C**. — [CAB760M12HM3R datasheet](https://assets.wolfspeed.com/uploads/2024/01/Wolfspeed_CAB760M12HM3R_data_sheet.pdf); [Richardson RFPD listing](https://shop.richardsonrfpd.com/Products/Product/CAB760M12HM3)
- **Switching energies:** **E_on = 23.7 mJ at T_VJ = 175 °C**, and **E_off = 17.9 / 17.5 / 17.8 mJ at T_VJ = 25 / 125 / 175 °C**. Conditions: V_DS = 600 V, I_D = 760 A, V_GS = −4 V/+15 V, R_G(ext,on) = R_G(ext,off) = 1.0 Ω, load inductance L = 13.7 µH. The extract mentions a stray inductance of **8.4 nH** in the same block. — [CAB760M12HM3 datasheet](https://assets.wolfspeed.com/uploads/2024/01/Wolfspeed_CAB760M12HM3_data_sheet.pdf)
  - **Correction:** the project's "E_on = 23.7 mJ, E_off = 17.8 mJ at 600 V / 760 A" is correct only at **175 °C**. E_on at 25 °C and 125 °C was not visible [UNCONFIRMED].
- **Gate voltage:** the switching test uses **V_GS = −4 V / +15 V**, which is the recommended operating drive. The maximum transient gate-source range is **−8 V to +19 V**. — [CAB760M12HM3 datasheet](https://assets.wolfspeed.com/uploads/2024/01/Wolfspeed_CAB760M12HM3_data_sheet.pdf)
- **Thermal resistance R_th(j-c), MOSFET:** the extract shows **0.068 and 0.073 °C/W** without typ/max labels. The likely reading is 0.068 typ and 0.073 max per switch position, but this is **[PARTLY UNCONFIRMED]**. — [CAB760M12HM3 datasheet](https://assets.wolfspeed.com/uploads/2024/01/Wolfspeed_CAB760M12HM3_data_sheet.pdf)
- Wolfspeed application note PRD-08911 covers current balancing when SiC modules are paralleled. This is relevant if more modules per phase are considered. — [Wolfspeed PRD-08911](https://assets.wolfspeed.com/uploads/2025/01/Wolfspeed_PRD-08911_Considerations_for_Current_Balancing_in_Paralleled_SiC_Power_Modules.pdf)

**Automotive six-pack alternatives**
- **Infineon FS01MR12A8MA2B** (HybridPACK Drive G2, CoolSiC G2, B6 bridge): "Compact 1200V/500A B6-bridge power module", 175 °C operation, automotive qualified, status active. R_DS(on) at I_D = 500 A is **1.28 mΩ typ / 1.87 mΩ (max) at 25 °C and 2.95 mΩ at 175 °C** (V_GS = 18 V). At V_GS = 15 V it is 1.47 / 2.13 mΩ at 25 °C. Final datasheet Rev. 1.00, 2024-11-20. OPN FS01MR12A8MA2BHPSA1. — [Infineon part page](https://www.infineon.com/part/FS01MR12A8MA2B); [Datasheet](https://www.infineon.com/assets/row/public/documents/10/49/infineon-fs01mr12a8ma2b-datasheet-en.pdf?fileId=8ac78c8c93956f500193b4e973de349d); [Mouser](https://www.mouser.com/ProductDetail/Infineon-Technologies/FS01MR12A8MA2BHPSA1?qs=7%2F6SraaimPRBvpakkQ4kWg%3D%3D)
- **Infineon FS02MR12A8MA2B** (HybridPACK Drive G2, 1200 V): I_DN = 390 A, isolation test 4.2 kV RMS for 1 s, R_thJC max 0.121 K/W, R_DS(on) 1.90 mΩ at 25 °C (per Macnica), active, longevity to 2036. — [Infineon](https://infineon.com/cms/en/product/power/igbt/automotive-qualified-igbts/automotive-igbt-coolsic-mosfet-modules/fs02mr12a8ma2b); [Datasheet](https://www.infineon.com/assets/row/public/documents/10/49/infineon-fs02mr12a8ma2b-datasheet-en.pdf?fileId=8ac78c8c8eeb092c018f10b16f0042eb); [Macnica](https://www.macnica.co.jp/en/business/semiconductor/manufacturers/infineon/products/145456/)
- **Infineon FS03MR12A6MA1B** (HybridPACK Drive G1, 1200 V / 400 A, I_D,pulse 800 A, T_vj,op 150 °C, R_DS(on) 2.75 mΩ typ): the Infineon part page marks it **discontinued**, so do not use it. — [Infineon](https://www.infineon.com/part/FS03MR12A6MA1B); [Datasheet](https://www.infineon.com/assets/row/public/documents/10/49/infineon-fs03mr12a6ma1b-datasheet-en.pdf)
- **Wolfspeed YM six-pack family (automotive, 1200 V):**
  - ECB2R1M12YM3L: 2.1 mΩ, 600 A, active, automotive.
  - ECB2R8M12YM3L: 2.8 mΩ, 460 A, T_J −40…175 °C.
  - Gen 4 ("coming soon"): ECB1R6M12YM4 / ECB1R6M12YM4L (1.6 mΩ, 700 A), ECB2R1M12YM4L (540 A), ECB3R1M12YM4L (390 A, 3.1 mΩ).
  - Wolfspeed claims Gen 4 gives about 15 % more inverter current in the same footprint.
  - Note: the ECB4R3M12YM3L page is internally inconsistent (its title says 4.3 mΩ, its table says 2.8 mΩ / 460 A).
  - Sources: [ECB2R1M12YM3L](https://www.wolfspeed.com/products/power/sic-power-modules/ym-power-module-family/ecb2r1m12ym3l/); [ECB2R8M12YM3L](https://www.wolfspeed.com/products/power/sic-power-modules/ym-power-module-family/ecb2r8m12ym3l/); [ECB1R6M12YM4](https://www.wolfspeed.com/products/power/sic-power-modules/ym-power-module-family/ecb1r6m12ym4/); [AllAboutCircuits launch news](https://www.allaboutcircuits.com/news/wolfspeed-launches-1200-v-sic-six-pack-power-modules-targeting-e-mobility/)
- **onsemi NVXR17S90M2SPB** (VE-Trac Direct SiC, EliteSiC): a **900 V** (not 1200 V) six-pack, 1.7 mΩ, single-side direct cooling, AQG324-oriented, T_vj,max 175 °C, Si3N4 substrate, package SSDC39 154.5 × 92 × 15.8 mm. Mouser lists 620 A and 2.1 mΩ. Its 900 V rating gives little margin on an 800 V bus. — [onsemi datasheet](https://www.onsemi.com/download/data-sheet/pdf/nvxr17s90m2spb-d.pdf); [onsemi product page](https://www.onsemi.com/products/discrete-power-modules/power-modules/silicon-carbide-sic-modules/nvxr17s90m2spb); [Mouser](https://www.mouser.com/en/ProductDetail/onsemi/NVXR17S90M2SPB?qs=vvQtp7zwQdP%2FIcVwOmoQCg%3D%3D)
- **ST ACEPACK DRIVE:** no data was retrieved [GAP].
- **TI + Wolfspeed TIDM-02014:** an 800 V, 300 kW SiC traction-inverter reference design, which is a useful precedent for one inverter at the project's power class. — [TI TIDM-02014](https://www.ti.com/tool/TIDM-02014); [Wolfspeed page](https://www.wolfspeed.com/products/power/reference-designs/tidm-02014/)

### Inferences
- **Peak phase current.** Three CAB760M12HM3, one per phase, give 765 A continuous DC rating at T_C = 90 °C against 667 A peak / ≈ 472 A RMS sinusoidal (667/√2). That is adequate on paper, but the thermal design must be verified with R_th(j-c) ≈ 0.07 K/W per switch.
- **Voltage margin.** 1200 V devices on an 800 V bus are standard practice. The 8.4 nH module stray inductance plus the busbar limits overshoot.
- **Power check.** With SVPWM on an 800 V bus, the peak phase voltage is ≈ 462 V. At 667 A that gives an apparent-power capability of ≈ 1.5 × 462 × 667 ≈ 460 kVA, far above 173 kW. The voltage limit is therefore not binding.
- **Industrial vs automotive package.** The 62 mm HM is an industrial package. For an automotive argument, the report can say: "the prototype uses CAB760M12HM3; series production would use a six-pack such as FS01MR12A8MA2B (500 A) or Wolfspeed ECB2R1M12YM3L (600 A)". At 667 A peak, the 600–700 A Wolfspeed YM parts or the 500 A Infineon part (with derating) should be checked against their datasheet current curves.
- **E_on/E_off values are worst-case.** Using the 175 °C switching energies in loss calculations is conservative, especially for E_on, which typically rises with temperature in SiC.

### Gaps
- R_DS(on) at 175 °C (2.34 mΩ claimed) is not confirmed. Typ/max labels for R_th(j-c) are not confirmed. E_on at 25/125 °C is not read. The exact Rev. 5 date needs a direct PDF view. assets.wolfspeed.com was blocked.
- No information was retrieved on whether CAB760M12HM3 holds AQG324/automotive qualification. Treat it as industrial unless confirmed.
- No data on ST ACEPACK DRIVE parts. Rated currents of HybridPACK Drive G2 parts at specific T_C were not read from the max-ratings table.

---

## Q2. Isolated SiC gate drivers for 1200 V modules

### Takeaway
Two automotive single-channel drivers suit 1200 V SiC traction modules: **Infineon 1EDI3035AS** (EiceDRIVER, 20 A, 150 V/ns, reinforced isolation per VDE 0884-17) and **TI UCC5880-Q1** (20 A real-time variable drive strength, SPI, 150 V/ns per the current TI page). Each module needs one driver per switch: 6 per inverter, 8 for the 4-phase DC-DC.

### Cited Findings
- **Infineon 1EDI3035AS:**
  - Single-channel isolated SiC-MOSFET driver, automotive qualified, 1200 V class.
  - 20 A source / 20 A sink peak output.
  - CMTI up to 150 V/ns.
  - Coreless-transformer isolation, reinforced insulation 8 kV peak per DIN EN IEC 60747-17 (VDE 0884-17):2021-10; V_IORM = 1767 V peak.
  - Turn-off propagation delay 60 ns.
  - Sources: [Infineon part page](https://www.infineon.com/part/1EDI3035AS); [Datasheet](https://www.infineon.com/assets/row/public/documents/10/49/infineon-1edi3035as-datasheet-en.pdf)
- **TI UCC5880-Q1:**
  - "Isolated 20-A adjustable gate drive IGBT/SiC MOSFET gate driver".
  - Split drive outputs ±15 A and ±5 A (real-time variable drive strength).
  - Integrated 4 A active Miller clamp, SPI configuration and diagnostics, 10-bit ADC.
  - The TI product page lists **150 V/ns CMTI**, while an older datasheet revision lists 100 kV/µs.
  - Isolation per the older datasheet: 5 kV RMS for 1 min (UL1577, "planned") and reinforced 7070 V_PK (DIN VDE 0884-11, "planned"). Confirm the final certification status in the current revision.
  - Sources: [TI product page](https://www.ti.com/product/UCC5880-Q1); [Datasheet via Mouser](https://www.mouser.com/datasheet/2/405/1/ucc5880_q1-3413354.pdf)

### Inferences
- The project's −4 V / +15 V gate drive for CAB760M12HM3 is within both drivers' output capability. The supply rails come from an isolated bias supply, which is not researched here.
- Driver count per vehicle: 3 inverters × 6 + 8 DC-DC switches = **26 drivers**, if each half-bridge switch gets its own single-channel driver.

### Gaps
- TI UCC21750-Q1 and the Wolfspeed CGD12HB00D gate-driver reference board for 62 mm modules were not retrieved (call budget and fetch blocking). Their specs are not given here, so do not cite them without checking.

---

## Q3. DC-link film capacitors for 800 V inverters

### Takeaway
Use automotive metallized-polypropylene DC-link capacitors rated **1100 V DC at 70 °C**: Vishay MKP1848H (AEC-Q200 automotive grade), TDK/EPCOS B3277x 1100 V series, Eaton EFDKA-T, or Panasonic EZPV-D. Per-part ripple-current values could not be reliably read from the extracts. In a real inverter, C_dc is set by RMS ripple current (≈ 240 A RMS estimated per inverter here), not by capacitance alone.

### Cited Findings
- **Vishay MKP1848H DC-Link** (Rev. 20-Feb-2023): Automotive Grade. U_OPDC = 1100 V at 70 °C, derated to 650 V at 105 °C. The related **MKP1848C** covers 1–500 µF. — [MKP1848H datasheet](https://www.vishay.com/docs/26078/mkp1848hdcl.pdf); [MKP1848C datasheet](https://www.vishay.com/docs/26015/mkp1848cdclink.pdf)
- **TDK/EPCOS B32774/B32776/B32778 (X/Y/Z):** MKP DC-link series. 1100 V variants have V_R = 1100 V DC at 70 °C and V_op = 920 V DC at 85 °C. I_RMS is specified at 70 °C, 10 kHz, ΔT ≤ 20 °C. Datasheet dated June 2026. Per-part Arms values were not legible in the extract. — [TDK datasheet June 2026](https://www.tdk-electronics.tdk.com/inf/20/20/ds/MKP_B32774XYZ_778XYZ.pdf); [TDK datasheet May 2025](https://product.tdk.com/system/files/dam/doc/product/capacitor/film/mkp_mfp/data_sheet/20/20/ds/mkp_b32774xyz_778xyz.pdf)
- **Eaton EFDKA-T** (ELX1480, Dec 2024): automotive metallized polypropylene, 1100 V DC, AEC-Q200, −55…+125 °C, aimed at traction inverters and OBCs. Capacitance and Irms values were not extracted. — [Eaton EFDKA-T datasheet](https://www.eaton.com/content/dam/eaton/products/electronic-components/resources/data-sheet/eaton-efdka-t-film-capacitor-dc-link-data-sheet-elx1480-en.pdf)
- **Würth WCAP-FTDB:** 1100 V DC, 1–75 µF. Example ripple ratings: 3 µF at 6.5 A, 15 µF at 12.4 A, 50 µF at 19.3 A. This was the only clear I_rms data found. — [Würth WCAP-FTDB](https://www.we-online.com/en/components/products/WCAP-FTDB)
- **Panasonic EZPV-D:** 1100 V parts 3–40 µF and 800 V parts 8–65 µF, ±10 %, −40…+105 °C, derating above 85 °C. — [Passive-components.eu](https://passive-components.eu/panasonic-releases-film-capacitors-for-600-1100-v-dc-links/)
- Rule of thumb (secondary source): 800 V architectures typically use film DC-link capacitors rated ≥ 1000 V for overshoot and regeneration margin. — [Charged EVs / Peak Nano](https://chargedevs.com/newswire/peak-nano-and-advanced-conversion-partner-on-dc-link-capacitors-for-800-v-sic-ev-inverters/)
- Kemet C4AQ / C4DE and TDK B25655: **no datasheet data retrieved** [GAP].

### Inferences
- **Estimated DC-link RMS current.** The standard analytical expression for a 2-level VSI DC-link current is I_C,rms = I_ph,rms · √(2M[√3/(4π) + cos²φ(√3/π − 9M/16)]). This formula was not retrieved from a source in this session, so cite a textbook such as Kolar & Round (2006) if it is used. With M = 1, cos φ = 0.9 and I_ph,rms ≈ 472 A, it gives **≈ 0.51 × 472 ≈ 240 A RMS per inverter** at peak current.
  - Small 1100 V film parts carry roughly 0.4–0.6 A/µF (Würth: 50 µF / 19.3 A). At that ratio, several hundred µF per inverter is needed for ripple-current capacity alone.
  - Custom automotive busbar-integrated film-capacitor blocks are normally used instead of discrete parts.
  - Treat this as an engineering estimate, not a sourced figure.
- **The 1.78 mF DC-DC C_dc** should be checked the same way, for ripple current rather than capacitance alone. Interleaving 4 phases cancels much of the ripple.

### Gaps
- No source found for "typical C_dc per 800 V traction inverter" (µF/kW). Per-part Irms tables for TDK, Vishay and Eaton were not legible. Kemet C4AQ was not found.
- The WIMA brochure extract claimed DC-link MKP 4 capacitance "2 mF to 150 mF", which is implausible and probably µF; it was excluded. — [WIMA brochure](https://www.mouser.com/pdfDocs/WIMA_DC_Link_Capacitors.pdf)

---

## Q4. Current sensors (phase currents and DC current)

### Takeaway
For phase currents, the **LEM HAH3DR** family (three-phase open-loop Hall, 700–1200 A ranges, 3 % global accuracy, 50 kHz bandwidth) is designed to fit 800 V Infineon HybridPACK Drive modules; the 800 A or 900 A range covers 667 A peak. A coreless alternative is the **Infineon TLE4972-AE35D5** (AEC-Q100, ISO 26262 up to ASIL B, measures up to ≈ 2000 A with a suitable busbar).

### Cited Findings
- **LEM HAH3DR:** three-phase open-loop Hall automotive sensor, ranges 800 / 900 / 1000 / 1100 / 1200 A, **3 % global accuracy, 50 kHz bandwidth**. The newer **HAH3DR S07/SP42** variant for 800 V modules covers **700–1200 A** and fits the Infineon HybridPACK Drive. Launched Nov 2023. — [LEM HAH3 series](https://www.lem.com/en/hah3); [LEM automotive motor control](https://www.lem.com/en/automotive-motor-control); [Engineering Update news](https://engineering-update.co.uk/2023/11/27/lem-launches-800v-hah3dr-current-sensor-for-three-phase-automotive-traction-inverter-power-modules/)
- **Infineon TLE4972-AE35D5 (XENSIV):** coreless magnetic current sensor, AEC-Q100, ISO 26262 up to ASIL B. Recommended for traction inverters and the battery main switch. Full-scale ±31 mT, which corresponds to currents up to about 2000 A depending on busbar geometry. Some sources quote ±34 mT, so the value varies by variant. — [Infineon part page](https://www.infineon.com/part/TLE4972-AE35D5); [Datasheet](https://www.infineon.com/assets/row/public/documents/24/49/infineon-tle4972-ae35d5-datasheet-en.pdf?fileId=8ac78c8c7c72fb9a017c7e1109e20a17); [Product brief](https://www.infineon.com/assets/row/public/documents/24/45/infineon-xensiv-tle4972-coreless-magnetic-current-sensor-for-automotive-applications-productbrief-en.pdf)

### Inferences
- A HAH3DR 800 A or 900 A version gives ≈ 20–35 % headroom over 667 A peak, which is appropriate for overcurrent detection.
- For DC-DC phase currents (4 phases, inductor ripple at 20 kHz), the 50 kHz bandwidth of HAH3DR is marginal for ripple reconstruction. A coreless sensor such as TLE4972 per phase, or a shunt, may be preferable. This needs verification against the TLE4972 bandwidth spec, which was not retrieved.

### Gaps
- Melexis MLX91220 / MLX91377, LEM HC6H / HSDR and DC-bus current sensors (e.g. LEM CAB/DHAB) were not retrieved. The TLE4972 bandwidth and accuracy figures were not extracted.

---

## Q5. Wolfspeed CRD-22AD12N / CRD-22DD12N and production 800 V 22 kW on-board chargers

### Takeaway
**CRD-22AD12N** is confirmed as a 22 kW three-phase bidirectional AFE: 98.5 % peak efficiency in PFC and inverter mode, 45 kHz, 4.6 kW/L, C3M0032120K devices, 650–900 V DC output on 3-phase input. **CRD-22DD12N** is a 22 kW bidirectional CLLC DC-DC. Its listed nominal output (360–750 V DC) does **not** fully cover an 800 V-class battery, so check the user guide. Real production-style 800 V 22 kW OBCs exist from **BRUSA (OBC7 family)** and **REFU Drive / Stercom (OBC 22K)**.

### Cited Findings
- **CRD-22AD12N:**
  - 22 kW three-phase bidirectional AFE, 1200 V C3M SiC (C3M0032120K, 32 mΩ, TO-247-4).
  - Peak efficiency 98.5 % in both PFC and inverter mode, 4.6 kW/L, f_sw = 45 kHz.
  - DC output 650–900 V on three-phase input and 380–900 V on single-phase input.
  - The datasheet notes that no battery-charging algorithm is implemented. User guide PRD-02282 (2022 PDF).
  - Sources: [Wolfspeed CRD-22AD12N page](https://www.wolfspeed.com/products/power/reference-designs/crd-22ad12n/); [AFE PDF](https://assets.wolfspeed.com/uploads/dlm_uploads/2022/02/Wolfspeed_22kW_AFE_CRD-22AD12N.pdf); [Richardson RFPD](https://www.richardsonrfpd.com/ep-eval-tool/crd-22ad12n-reference-designs/)
- **CRD-22DD12N:**
  - "22 kW Bi-directional High Efficiency DC/DC Converter" (CLLC) for on-board and off-board charging. Listed output 360–750 V DC nominal; user guide PRD-01218.
  - A listing also shows "6.6 kW / 19 A", which is inconsistent with the 22 kW title, so verify it.
  - Variants: CRD-22DD12N-J2 (IMS board, 9.4 kW/L) and CRD-22DD12N-U2 (top-side-cooled U2 package, CLLC 135–250 kHz).
  - Efficiency was not extracted.
  - Sources: [CRD-22DD12N](https://www.wolfspeed.com/products/power/reference-designs/crd-22dd12n/); [CRD-22DD12N-J2](https://www.wolfspeed.com/products/power/reference-designs/crd-22dd12n-j2/); [CRD-22DD12N-U2](https://www.wolfspeed.com/products/power/reference-designs/crd-22dd12n-u2/); [Richardson RFPD](https://www.richardsonrfpd.com/ep-eval-tool/wolfspeed-crd-22dd12n-reference-designs/)
- **BRUSA OBC758-1p (OBC7 family):** listed as "800 V and 19.2 kW". DC 400–860 V, continuous up to 22 kW, 36 A DC max, 3-phase input 300–500 V RMS, water cooled. **BRUSA OBC7XX**: 22 kW for 400 V and 800 V batteries, DC 400–800 V. — [BRUSA OBC758-1p](https://www.brusatechnology.com/portfolio/on-board-charger-obc758-1p/); [everythingPE OBC7XX](https://www.everythingpe.com/products/on-board-chargers/brusa-hypower/1067-2108-obc7xx)
- **REFU Drive OBC 22K / Stercom OBC 22kW:** versions OBC_22kW-800-40 (420–800 V DC, 40 A max) and OBC_22kW-850-32 (550–850 V DC, 32 A), 22 kW on 3-phase input (datasheet V11, 21 Sep 2023). — [REFU Drive OBC 22K](https://www.refu-drive.com/en/products/charging-technology/on-board-charger-obc-22k.html); [REFU datasheet](https://www.refu-drive.com/fileadmin/user_upload/Downloads/Datenblaetter/EN/20230921_REFUdrive_22kW_On-Board_Charger_datasheet_EN_V11.pdf); [Stercom flyer](https://www.stercom.de/_media/PDFs/Englisch/OBC22kW_Flyer_Eng_2.0.pdf)
- Vitesco and Eltek: no 800 V 22 kW OBC data found. Delta's 22 kW products in the results are AC wallboxes, not OBCs.

### Inferences
- The project's description "CRD-22AD12N: 3 × 305–450 V AC, output 650–900 V DC, 45 kHz, 98.5 %" is consistent with the retrieved data. The AC input range was not explicitly extracted [UNCONFIRMED].
- **Battery voltage coverage.** CRD-22DD12N's listed 360–750 V output may not reach a fully charged 800 V-class battery (≈ 800–850 V). Either verify the user guide or cite the REFU OBC_22kW-850-32 (550–850 V) or BRUSA OBC758 (400–860 V) as production references.
- **Chain efficiency.** AFE 98.5 % × CLLC ≈ 97–98 % gives ≈ 96 % for the OBC chain. The CLLC efficiency is not sourced, so treat this as an assumption.

### Gaps
- CRD-22DD12N efficiency, exact power/voltage rating and AC-input range of CRD-22AD12N were not confirmed from the PDFs (Wolfspeed hosts blocked). No data on Vitesco/Eltek 800 V OBCs.

---

## Q6. Real 800 V → 12 V auxiliary DC-DC converters (LDC) and the 12 V auxiliary load

### Takeaway
Two converters are usable with sources: the **Forvia HELLA HV DC/DC** (800 V version: 340–850 V input, bidirectional, passive air cooling, efficiency > 96 % class; power rating not extracted) and the **BRUSA BSC6** (3.5 kW HV→12 V/24 V, 94.4 % typical at 12 V; an 800 V input version is not confirmed). TI's TIDA-020031 is a 3.6 kW 400 V→12 V reference design described as "scalable to 800 V". Typical average 12 V auxiliary loads are a few hundred W, roughly 300–650 W, rising above 1 kW in extreme ambient. LDCs are normally sized at 2–3.5 kW.

### Cited Findings
- **Forvia HELLA HV DC/DC:** two versions, 400 V→12 V and 800 V→12 V. The 800 V input range is **340–850 V**, with bidirectional power transfer, passive air cooling and peak efficiency stated "above 96 %" (the extract was truncated). — [HELLA brief](https://www.hella.com/resources-soe/assets/documents/2414-kurz-info-hochvolt-dc-dc-converter-forvia-hella-en.pdf)
- **BRUSA BSC6:** bidirectional auxiliary supply converter. Typical efficiency **94.4 % (12 V variant)** and 96 % (24 V variant) at nominal voltage. Continuous power is listed as 3.5 kW, but the extract also shows a "maximum power 2.8 kW", which is inconsistent, so check the datasheet (Rev. 2, 2023-07-04). An 800 V input BSC6 variant is not confirmed. BRUSA's newer **BSC7** targets 400 V/800 V HV → 14/28 V at 3–4 kW, but no datasheet values were found. — [BSC6 datasheet](https://www.brusahypower.com/wp-content/uploads/2023/08/Datasheet_BSC6xx_20230704_Rev.-2.pdf); [H2-international article](https://www.h2-international.com/technology/dc-dc-converters-high-power); [BRUSA group flyer](https://www.brusahypower.com/wp-content/uploads/2024/03/BRUSA-Group-Imageflyer-Englisch.pdf)
- **TI TIDA-020031:** 3.6 kW, 400 V battery → 12 V reference design, input 200–470 V, output regulation < ±1 %, described as "scalable to 800-V input systems". — [Electronics For You](https://www.electronicsforu.com/news/reference-design-of-an-automotive-400-v-to-12-v-unidirectional-converter)
- Low-tier example: Dilong 800 V-class DC-DC, 500–950 V input, 2 kW, ≥ 92 % efficiency. This is aftermarket/industrial and not recommended as the main reference. — [Dilong](https://www.powerdilong.com/blogs/ev-on-board-charger-news-and-technical-information-dilong-charger/dilong-800v-high-voltage-ev-car-dcdc-converter)
- The auxiliary power module (LDC) "may be in the 2 to 3 kW range with expected efficiency in the 92–95 % range". — [Skyworks application page](https://www.skyworksinc.com/Application-Pages/Automotive-EV-Main-DC-DC-Converter)
- **12 V auxiliary load (INL/DOE on-road data, conventional vehicles):** annual average auxiliary load ranged from **310 W to 640 W** across models, with ambient temperature the dominant driver. One vehicle's average rose from **425 W to 1100 W** with ambient change. Night lighting averaged ≈ 150 W. — [DOE VSS168 Carlson 2015](https://www.energy.gov/sites/prod/files/2015/07/f24/vss168_carlson_2015_o.pdf); [INL EV auxiliary systems](https://avt.inl.gov/sites/default/files/pdf/fsev/auxiliary.pdf)

### Inferences
- **Project LDC choice.** An LDC rated ≈ 3–3.5 kW with 450–850 V input (e.g. HELLA 800 V version or a BRUSA BSC7-class unit) at ≈ 94–96 % efficiency is well supported.
- **Average load for energy calculations.** A premium EV with more electronics (ADAS, infotainment, heated seats, pumps and fans powered from 12 V) can reasonably be assumed at 0.5–1 kW average. That is an extrapolation from INL conventional-vehicle data, not an EV-specific source. LDC losses at 0.7 kW and 95 % are ≈ 37 W.

### Gaps
- No primary datasheet found for Delta, Valeo or Vitesco 800 V LDCs. The HELLA brief's power rating and exact efficiency were truncated. No EV-specific (premium) measured 12 V average-load source was found.

---

## Q7. Typical efficiencies of an 800 V SiC traction inverter and SiC bidirectional DC-DC; check of the "2.6 kW loss at 559 kW (99.5 %)" assumption

### Takeaway
Credible sources put 800 V SiC traction inverters at ≈ 99 %+ peak, with full-load values somewhat lower. A BRUSA 800 V SiC bidirectional DC-DC (BDC6 family) is marketed at > 99 %. The project's 99.5 % at 559 kW is optimistic but within the plausible range for a 4-phase interleaved SiC boost. It should be backed by an explicit loss calculation, and quoting it as "≥ 99 %" would be safer.

### Cited Findings
- **BRUSA BDC6 / BDC668:** 800 V-class bidirectional DC-DC "performance booster". Full-performance high-side range **450–850 V**, efficiency stated as **> 99 %**. BDC668 rated 600 A / 800 V, **250 kW continuous**. — [BRUSA BDC668](https://www.brusahypower.com/portfolio/bdc668/); [BDC6 datasheet (S-GE mirror)](https://www.s-ge.com/system/files/downloads/BRUSA-HyPower_Datasheet_BDC6_Rev2_4S-Druck_protected%20(2)_0.pdf)
- **Wolfspeed CRD-25BDA6512N-K:** 25 kW bidirectional T-type converter (800 V), peak efficiency > 99 % in inverter and PFC mode. This is not a traction inverter. — [Wolfspeed CRD-25BDA6512N-K](https://www.wolfspeed.com/products/power/reference-designs/crd-25bda6512n-k/)
- **Fraunhofer IZM:** 500 kW 800 V SiC inverter for Mitsubishi Heavy Industries, reported peak efficiency > 99 % in ≈ 1 L. Press coverage only; no test report found. — [Charged EVs](https://chargedevs.com/newswire/fraunhofer-izms-novel-sic-inverter-hits-99-efficiency-in-a-1-liter-package-for-800v-ev-drives/)
- **Academic 800 V / 550 kVA SiC inverter:** peak efficiency 99.3 % from PLECS thermal simulation. The hardware prototype was tested at 30 kW only. — [ResearchGate paper](https://www.researchgate.net/publication/365903209_Design_and_Testing_of_an_Automotive_Compliant_800V_550_kVA_SiC_Traction_Inverter_with_Full-Ceramic_DC-Link_and_EMI_Filter)
- **TI/Wolfspeed TIDM-02014:** 800 V, 300 kW SiC traction-inverter reference, > 300 kW peak demonstrated at 800 V. No efficiency number was extracted. — [TI TIDM-02014](https://www.ti.com/tool/TIDM-02014); [Wolfspeed 800 V traction article](https://www.wolfspeed.com/knowledge-center/article/add-miles-and-years-of-performance-to-your-next-800-v-ev-traction-inverter-platform/)

### Inferences
- **Rough cross-check of the DC-DC loss figure (engineering estimate, not sourced).** The battery voltage is not given in the brief, so ≈ 700 V is assumed.
  - **Current per phase:** I_in ≈ 559 kW / 700 V ≈ 800 A, or ≈ 200 A per phase across 4 phases.
  - **Switching loss:** scaling the datasheet's 175 °C energies (E_on + E_off ≈ 41.5 mJ at 600 V / 760 A) linearly to 800 V and 200 A gives ≈ 14–15 mJ per cycle. At 20 kHz that is ≈ 0.29 kW per phase, or ≈ **1.2 kW** in total.
  - **Conduction loss:** ≈ 200² × 2.34 mΩ ≈ 94 W per phase, or ≈ **0.38 kW** in total.
  - **Semiconductor total:** ≈ 1.5–1.6 kW.
  - **Inductors:** adding 4 × 107 µH inductor losses (several hundred W) gives ≈ 2–2.6 kW.
  - **Conclusion:** the project's 2.6 kW (99.5 %) is plausible at that operating point. It would rise substantially at lower battery voltage (higher current) or with conservative (non-linear) energy scaling.
- **Inverter efficiency assumption.** A reasonable sourced assumption for the three traction inverters is "≈ 98.5–99 % at rated load, peak > 99 %", citing the Fraunhofer and academic figures with their caveats.

### Gaps
- No vendor-measured full-load efficiency curve was found for an 800 V SiC traction inverter (the TIDM-02014 design guide was not reachable). BDC6 efficiency conditions (load point, voltage ratio) were not extracted.
