# Battery cell (Molicel INR-21700-P50B) and pack hardware for the 190s31p / 800 V traction battery

Scope: verify the P50B values the project uses, then find datasheet-backed parts for the pack: BMS ICs, contactors, precharge, pyro switch, fuses, current sensor, module architecture and cell-to-pack overhead.
Research date: 2026-12-09.

Network note: molicel.com, analog.com, littelfuse.com, eaton.com, lucidmotors.com and carexpert.com.au could not be reached from the research sandbox (DNS/proxy block). Where a primary page could not be opened, the value is marked **[secondary]** or **[search snippet only]**. Values marked **[PDF read]** were read directly from the downloaded manufacturer PDF.

Project numbers used below: 190s × 31p = 5 890 cells; 190 × 4.2 V = 798 V; 190 × 2.5 V = 475 V; 190 × 3.6 V = 684 V nominal.

## 1. Molicel INR-21700-P50B: confirm or correct every project value

### Takeaway
Every value the project uses (3.6 / 4.2 / 2.5 V, 5.0 Ah, 60 A, 12.8 mΩ, 71 g, 25 A, Ø21.55 × 70.15 mm) matches Molicel Product Data Sheet INR-21700-P50B, document 80122, **Version 1.1**, word for word. Four details need correcting in the write-up: 71 g, 21.55 mm and 70.15 mm are **maximum** values, not nominal ones. 12.8 mΩ is **DC at 50 % SOC**; the separate AC impedance is 6.5 mΩ at 30 % SOC. The 25 A and 60 A ratings carry **70 °C and 80 °C cell-temperature cut-offs**. The sheet gives **no pulse-current rating and no numeric cycle-life figure**.

### Cited findings (all [PDF read] from the v1.1 sheet, unless marked otherwise)
Source PDF: "Product Data Sheet of INR-21700-P50B (80122)", Version 1.1, 1 page, A4. Read from a byte-identical mirror at https://www.fsaeonline.com/content/Molicel-TDS--INR-21700-P50B-80122.pdf. The official URL the project cites, https://www.molicel.com/wp-content/uploads/4.TR%E7%B0%A1%E6%98%93%E8%A6%8F%E6%A0%BC_INR21700P50B_1.1_Product-Data-Sheet-of-INR-21700-P50B-80122.pdf, carries the same document number (80122) and version (1.1) in its filename, but it could not be opened from the sandbox (molicel.com blocked). The sheet prints no issue date. PDF metadata gives a creation date of 2024-11-14 and a modification date of 2025-09-24 (this is mirror metadata, not an official date).

| Parameter | Datasheet v1.1 value | Project value | Status |
|---|---|---|---|
| Capacity, typical | 5000 mAh / 18.0 Wh | 5.0 Ah | ✔ |
| Capacity, minimum | 4850 mAh / 17.5 Wh | – | add |
| Nominal voltage | 3.6 V | 3.6 V | ✔ |
| Charge voltage | 4.2 V | 4.2 V | ✔ |
| Discharge cut-off | 2.5 V | 2.5 V | ✔ |
| Standard charge current | 5.0 A (charge time 1.5 h) | – | add |
| Max charge current | 25 A (70 °C cut-off) | 25 A | ✔ (note cut-off) |
| Max continuous discharge | 60 A (80 °C cut-off) | 60 A | ✔ (note cut-off) |
| Pulse discharge | **not specified** | – | gap |
| AC impedance | 6.5 mΩ (30 % SOC), "typical" | – | add |
| DC impedance | 12.8 mΩ (50 % SOC), "typical" | 12.8 mΩ | ✔ (typical, 50 % SOC) |
| Charge temperature (ambient) | −20 °C to 60 °C | – | add |
| Discharge temperature (ambient) | −40 °C to 60 °C | – | add |
| Volumetric energy density | 714 Wh/l | – | add |
| Gravimetric energy density | 260 Wh/kg | – | add |
| Diameter | 21.55 mm (**Max**) | 21.55 mm | ✔ (max) |
| Height | 70.15 mm (**Max**) | 70.15 mm | ✔ (max) |
| Weight | 71 g (**Max**) | 71 g | ✔ (max) |
| Shape / can | Cylindrical / steel | – | add |
| Cycle life | **no number**; only a 0–500-cycle chart | – | see below |

Graphs on the sheet [PDF read, values read off the chart, approximate]:
- **Charge characteristics:** 5 A CC-CV reaches 100 % in about 1.25 h. At 25 A, CC lasts about 0.15 h and charging completes in about 0.4 h.
- **Discharge-rate curves:** 0.2C, 0.5C, 1C, 10 A, 20 A, 30 A, 50 A and 60 A. The 0.2C curve (black) starts at about 4.15 V and reaches 2.5 V at about 4.9 Ah. At 1C, about 4.8 Ah is delivered. **The 50 A curve stops at about 2.55 Ah (about 3.2 V) and the 60 A curve at about 2.15 Ah (about 3.2 V).** The voltage is still well above 2.5 V at that point, so these curves are terminated by the 80 °C temperature cut-off, not by voltage. Inference: 60 A cannot be sustained for a full discharge without very strong cooling.
- **Discharge-temperature curves:** 23, 45, 60, 10, 0, −10, −20, −30 and −40 °C. The 45–60 °C curves deliver about 5.0 Ah, 23 °C about 4.85 Ah, 0 °C about 4.5 Ah and −20 °C about 4.15 Ah. The −20 °C curve shows a voltage dip to about 2.65 V at the start.
- **Cycle characteristics (0–500 cycles):** the remaining capacity after 500 cycles is about 90 % at +1C/−1C, about 89 % at +3C/−1C, about 86–87 % at +5C/−1C, about 83 % at +1C/−100 W, about 80 % at +1C/−150 W and about 75 % at +1C/−200 W.

Secondary sources:
- Retailers repeat 5000 / 4850 mAh, 4.2 V and 2.5 V, but some list 50 A (the product name) or 21.4 mm / 70 g. Reseller listings note that the Molicel sheet gives 60 A and a −20 °C charge limit — [18650batterystore](https://www.18650batterystore.com/products/molicel-21700-p50b-5000mah-50a-battery?qv=6FM96lamN), [nkon.nl](https://www.nkon.nl/en/rechargeable/molicel-inr21700-p50b-5000mah-50a.html) **[secondary, search snippet only]**. Use the datasheet values, not the retailer ones.
- One retailer (Overlander) cites a document number "INR-21700-P50B-V11-80132" **[search snippet only]**. This conflicts with 80122 and was not verified, so a newer revision may exist.

### Inferences (derived arithmetic, not datasheet values)
- **Pack energy:** 5 890 × 18.0 Wh = **106.0 kWh typical**; at the 17.5 Wh minimum, 103.1 kWh. The project's 106 kWh is the typical value.
- **Pack charge:** 31 × 5.0 Ah = 155 Ah typical (150.35 Ah minimum).
- **Pack currents (cell limits × 31):** standard charge 155 A; maximum charge 775 A; maximum continuous discharge 1 860 A (temperature-limited, see the 60 A curve).
- **Pack DC resistance (cells only, typical, 50 % SOC):** 190 × 12.8 mΩ / 31 = **78.5 mΩ**. Busbar, fuse, contactor and connector resistance comes on top.
- **Cell mass (upper bound):** 5 890 × 71 g = **418.2 kg**, because 71 g is a maximum.
- **Cell-level gravimetric density:** 18.0 Wh / 0.071 kg = 253.5 Wh/kg at the maximum mass. The sheet states 260 Wh/kg, which implies a typical mass of about 69 g. Typical mass is not printed on the sheet.

### Gaps
- No pulse-current rating, no numeric cycle-life rating (cycles to 80 %), no storage temperature and no typical (non-maximum) mass on the v1.1 sheet.
- The sheet has no date. The official molicel.com URL could not be fetched from the sandbox, so it was not re-checked whether molicel.com now hosts a revision newer than 1.1 (see the "80132" conflict above).

## 2. Automotive BMS cell-monitor ICs and IC count for 190s

### Takeaway
The TI **BQ79616-Q1** is fully confirmed from its datasheet: 16 cells per IC (6 to 16 usable), ±1.5 mV ADC headline accuracy, isolated daisy chain of up to 64 devices with an optional ring, AEC-Q100 Grade 1, and up to ASIL D. The ADI **ADBMS6830B** is similar: 16 cells, TME < 2 mV lifetime, 2 Mbps isoSPI, ASIL D on the ADBMS6830 product line; its datasheet could not be opened. With one IC per 10s module, **190s needs 19 monitor ICs plus one bridge/host interface.** The channel-count minimum would be ⌈190/16⌉ = 12, but that layout would split modules.

### Cited findings
**TI BQ79616-Q1** — "BQ7961X-Q1 Functional Safety-Compliant Automotive 16S/14S/12S Battery Monitor, Balancer and Integrated Hardware Protector", SLUSE81F, Aug 2020, rev. June 2026 — https://www.ti.com/lit/ds/symlink/bq79616-q1.pdf [PDF read]
- AEC-Q100 qualified, temperature grade 1 (−40 °C to +125 °C).
- Functional safety: "Systematic capability up to ASIL D; Hardware capability up to ASIL D"; ASIL-D compliant on voltage measurement, temperature and communication.
- Channels and timing: 16S (BQ79616-Q1); "a minimum of 6 cells to a maximum of 16 cells to be measured"; all cell channels measured within 128 µs (< 200 µs).
- Accuracy: headline "±1.5 mV ADC accuracy". Total channel accuracy of the main ADC (VCELL 2–4.5 V, −40 to 125 °C) is −3.5 / +2.6 mV; for 1 V < VCELL < 5 V it is −3.7 / +2.8 mV.
- Communication: "Isolated differential daisy chain communication with optional ring architecture"; 6-bit address, so "up to 64 devices" in a daisy chain. Host interface through the BQ79600 UART/SPI bridge.
- Other features: internal passive balancing at 240 mA with thermal auto-pause; 8 GPIOs configurable for NTC thermistors; bus-bar measurement support; HTQFP-64 package, 10 × 10 mm.
- The non-Q1 BQ79616 (SLUSF21A, rev. June 2026) has the same 16S / ±1.5 mV features but is not stated as AEC-Q100 or ASIL — https://www.ti.com/lit/ds/symlink/bq79616.pdf [PDF read]. **Use the -Q1 part number for automotive.**

**Analog Devices ADBMS6830B** — product page https://www.analog.com/en/products/adbms6830b.html; datasheet https://www.analog.com/media/en/technical-documentation/data-sheets/adbms6830b.pdf **[search snippet only; analog.com blocked]**
- Measures up to 16 series cells; "lifetime total measurement error (TME) of less than 2 mV over the full temperature range". The product page gives a maximum lifetime TME of ±1.8 mV at 3.3 V per cell (−40 °C to +125 °C).
- Built-in 2 Mbps isoSPI over a single twisted pair; redundant second ADC set for safety.
- ASIL: the ADBMS6830 page lists "ISO 26262 life cycle, ASIL D", and Mouser lists ADBMS6830WFS models as developed for ASIL D. No ADBMS6830B-specific ASIL statement was found. Confirm the exact orderable part number — [Mouser ADBMS6830 overview](https://www.mouser.in/new/analog-devices/adi-adbms6830-monitors/) **[secondary]**.

Not researched (not opened): ADBMS6833 / ADBMS6815, TI BQ79718 / BQ79731, NXP MC33775A / MC33772C, Infineon TLE9012. They remain valid alternatives but have no verified data here.

### Inferences
- **One IC per 10s31p module:** 10 cells is within the BQ79616-Q1 6–16-cell window. The 6 spare channels can stay unused, or a BQ79614-Q1 (14S) or BQ79612-Q1 (12S) from the same pin-compatible family can be used. That gives **19 monitor ICs in one daisy chain** (well under the 64-device limit), plus one BQ79600 bridge to the BMS master MCU. Use ring topology for communication redundancy.
- **One IC per 19s module (10 × 19s31p):** 19 cells exceeds 16, so each module needs 2 ICs (for example 10 + 9 cells), giving 20 ICs.
- Accuracy relevance: ±1.5 to 3.5 mV on a 3.6 V cell is about 0.04–0.1 %, adequate for SOC estimation on an NMC curve.
- Temperature sensing: 8 GPIOs per BQ79616-Q1, so up to 8 NTCs per module.

### Gaps
- The ADBMS6830B datasheet (TME table, GPIO count, balancing current) could not be read directly. The ADBMS6833 / 6815, BQ79718 / 79731, MC33775A and TLE9012 were not verified.

## 3. HV switching and protection: contactors, precharge, pyro switch, fuse, current sensor

### Takeaway
Fully confirmed from datasheets:
- **Pyro switch:** Autoliv PSS-5 1000V 2500J or PSS-4 1000V 1200J (1000 VDC, 500 A max).
- **Main fuse:** Mersen MEV100J500-4 or J600-4 (1000 VDC, 500 / 600 A, 20 kA).
- **Current sensors:** LEM CAB 500-C (±500 A, 0.5 % total error) and Isabellenhütte IVT-S 1000 A (±0.4 % + offset, three ±1000 V voltage channels).
- **Precharge sizing:** TI worked example (800 V, 1000 µF, 150 ms → 50 Ω, 16 A).

Contactors are the weak point. The TE EVC 500 is only rated 450 VDC ("limited capability to 900 VDC"). The verified 1000 A Gigavac HX460 (1500 VDC) is a 4.17 kg industrial part. A compact automotive part rated ≥800 V / ≥500 A was **not verified** from a datasheet.

### Cited findings — main contactors
- **TE Connectivity EVC 500** (e.g. 2098190-1), datasheet Rev. 0519 (05-2019) [PDF read, mirror https://www.rcscomponents.kiev.ua/datasheets/ENG_DS_EVC500-X0000-A001_0519.pdf; TE page https://www.te.com/en/products/relays-and-contactors/contactors/automotive-contactors/amp-high-voltage-contactors-evc-500-500l.html]:
  - Ratings: rated operating voltage **450 VDC (450–900 VDC)**, with footnote "Suitable for voltages up to 450VDC with limited capability to 900VDC". Continuous current 500 A at 85 °C with 214 mm² cable; short-time 1000 A for 1 min and 2000 A for 15 s.
  - Breaking: limiting break current 1 × 1560 A at 450 VDC. Contact drop < 100 mV at 200 A.
  - Insulation: dielectric 2920 VDC; insulation resistance > 1 GΩ at 500 VDC (ISO 6469-3).
  - Coil and mechanical: 12 V coil, 3.14 Ω un-economised or 9–36 V economised; close time ≤ 20 ms; weight about 430 g; ambient −40 to 85 °C.
  - **Inference: not suitable as the main 798 V breaking contactor.**
- **TE EVC 250-800:** rated load voltage 800 VDC, 250 A continuous at 85 °C, creepage per IEC 60664 up to 1000 V — https://www.te.com/en/products/relays-and-contactors/contactors/automotive-contactors/evc-250-800-main-contactor.html **[search snippet only; te.com returned 403]**. A 250 A rating would be too low for a 500 A main path.
- **Sensata Gigavac HX460** (1000 A, 1500 Vdc), Rev A 8/13/18 [PDF read, https://res.cloudinary.com/fastron-electronics/image/upload/v1565943033/Gigavac/Datasheets/hx460.pdf]:
  - Contacts: SPST-NO, bi-directional, hermetic (IP67 / IP69K); SPDT auxiliary contact.
  - Continuous current: 400 A (203 mm²), 600 A (304 mm²), 1000 A (633 mm²) at 85 °C.
  - Contact resistance: 0.15 mΩ typical, 0.3 mΩ max.
  - Make and break: 5 000 cycles at 600 A / 1000 VDC. Fault interrupt: 2 × 2 700 A at 1000 VDC; 10 × 1 500 A at 1 250 VDC.
  - Insulation: 10 kV withstand across open contacts.
  - Coil: 12 V (1.25 A, 15 W) or 24 V (0.63 A).
  - Size and mass: **4.17 kg**; about 196 × 114 mm footprint.
  - Datasheet note: "Applications with capacitors will require a pre-charge circuit".
- **Candidates not verified by datasheet:**
  - TDK HVC43: 1000 VDC, 150 / 200 / 250 A only — [TDK HVC43](https://www.tdk-electronics.tdk.com/inf/100/ds/HVC43.pdf).
  - TDK HVC27: listed in TDK's portfolio as 300–500 A / 1000 V **[search snippet only]**.
  - Littelfuse DCNHF500: 500 A, 1800 V max contact voltage **[search snippet only]** — https://www.littelfuse.com/products/relays-contactors-transformers/high-voltage-dc-contactor-relays/dcnhf500.
  - Hongfa HFZ series: no datasheet found.

### Cited findings — precharge
- TI application note "DC-Link Capacitor Pre-Charge Designs in Automotive Systems" (SDAA145) [PDF read] — https://www.ti.com/lit/pdf/sdaa145. Worked example: 800 V battery, 1000 µF DC-link, 150 ms requirement, with t = 3τ:
  - **R ≤ 50 Ω**;
  - average resistor power 1 925 W during precharge;
  - peak current V/R = **16 A**, "the resistor and 16A relay must be selected", with derating.
- TI TIDUF73 (Sep 2024) suggests sizing for a 100 ms pulse and choosing a breakdown voltage above the full-charge level. Other guides use a 5τ criterion — [TI TIDUF73](https://ti.com/lit/pdf/tiduf73) **[search snippet only]**.
- Energy absorbed is ½CV² (= 320 J for 1 mF at 800 V); also check R_min = U/I_max — [Miba precharge guide](https://www.miba.com/en/product-areas/power-electronics/precharge-resistor-calculation) **[secondary, search snippet only]**.

### Cited findings — pyrotechnic disconnect
- **Autoliv Pyro Safety Switch PSS-5 1000V 2500J**, tech sheet 01/2026 Rev. 08 [PDF read] — https://www.autoliv.com/sites/autoliv/files/2026-02/PSS-5_Tech_Sheet_2026.pdf
  - Ratings: max continuous current 500 A; up to 1000 VDC; non-reversible; peak current capability 25 000 A for 5 ms.
  - Switching capacity: typical 3 500 J, 2 500 J with Cpk. Tested at 920 V / 16 000 A / 16 µH and 900 V / 15 000 A / 25 µH.
  - Operating time < 2 ms (Cpk 1.67), typical 1.0 ms.
  - Busbar: ≤ 0.055 mΩ before operation, ≥ 50 MΩ at 500 V after.
  - Current derating with 70 mm² cable: 350 A at 105 °C, 420 A at 85 °C, 500 A at 50 °C.
  - Trigger: 1.75 A / 0.5 ms or 1.20 A / 2.0 ms, per AK-LV 16 / USCAR.
  - Weight ≤ 320 g; operating range −40 to +105 °C.
- **Autoliv PSS-4 1000V 1200J**, 01/2026 Rev. 001 [PDF read] — https://www.autoliv.com/sites/autoliv/files/2026-01/PSS-4_1000V_1200J.pdf
  - Ratings: 500 A max continuous; 1000 VDC.
  - Switching capacity: typical 1 600 J, 1 200 J with Cpk; tested at 900 V / 10 kA / 20 µH.
  - Operating time typical 0.8 ms, < 1.5 ms (Cpk 1.67).
  - Busbar ≤ 0.05 mΩ; weight ≤ 125 g.

### Cited findings — fuses
- **Mersen EVpack-fuse MEV100** — "1,000 VDC Max., L/R ≤ 1ms, 8–600A", interrupting rating 20 kA at 1 000 VDC (L/R ≤ 1 ms) [PDF read, distributor mirror https://cdn.shopify.com/s/files/1/0062/6088/3544/files/EVpack-fuse-MEV100_1000VDC.pdf; family page https://mersen.com/en/products/evpack-fuse-mev100a-1000-vdc-max-l-r-less-or-equal-1ms-8-600a-round-body-fuse/mev100a100]. Round-body J series:

  | Part | Voltage | Current | Loss at 0.5 In | Min. breaking capacity | Weight |
  |---|---|---|---|---|---|
  | MEV100J400-4 | 1000 V | 400 A | 10.4 W | 800 A | 859 g |
  | MEV100J500-4 | 1000 V | 500 A | 11.6 W | 1000 A | 1340 g |
  | MEV100J600-4 | 1000 V | 600 A | 16.4 W | 1200 A | 1340 g |

  Listed applications include battery pack protection, BDU and MSD.
- **Littelfuse 25EV1K** (rev. 10/14/2024) [PDF read, https://mm.digikey.com/Volume0/opasdata/d220001/medias/docus/7135/PdfFile_138368.pdf]:
  - 1000 VDC, 30 kA at 1000 VDC, ISO 8820-8, −40 to +125 °C.
  - Range 70–100 A (the 125 A part is rated 900 V); about 100 g each; M8 bolt-down.
  - Suited to auxiliary branches (DC/DC, heater, OBC), not the main path.
- **Eaton Bussmann EVK series:** 1000 Vdc, 15–600 A, 25 kA, τ = 2 ± 0.5 ms, −40 to 125 °C — https://www.eaton.com/content/dam/eaton/products/emobility/fuses-electric-vehicle/eaton-evk-fuse-data-sheet.pdf **[search snippet only; eaton.com blocked]**.

### Cited findings — pack current sensor
- **LEM CAB 500-C/SPx** — automotive fluxgate, public datasheet Version 4, 15 Jan 2026 [PDF read] — https://www.lem.com/sites/default/files/products_datasheets/cab_500-c_spx_public_datasheet_v4.pdf
  - Range: primary nominal ±500 A DC, clamping ±530 A.
  - Accuracy: total error 0.3 % at 25 °C and 0.5 % over −40 to 85 °C; offset < 10 mA; linearity 0.1 %.
  - Interface and supply: CAN up to 500 kbit/s; 8–16 V supply; 40 mA at 0 A, 140–160 mA at 500 A.
  - Insulation: 2.5 kV AC test; creepage 7.2 mm; IP42.
- **Isabellenhütte IVT-S**, issue February 2026 [PDF read] — https://www.isabellenhuette.com/hubfs/Files/Data-sheets/IVT-S.pdf
  - Shunt-based; ranges ±100 / 300 / 500 / 1 000 / 2 500 A; extended range ±4 000 A.
  - Current accuracy: total ±0.4 % of reading + offset over −40 to 105 °C; initial ±0.1 %. In the 1 000 A range, offset ≤ 125 mA and resolution 47 mA.
  - Voltage: three channels, nominal ±1 000 V (extended ±1 200 V), total accuracy ±0.5 %.
  - Interface and isolation: CAN 2.0a with DBC; up to 1 kHz output; 12 / 24 V supply; 1 000 V basic isolation (ISO 60664).
  - (The search-snippet "0.1 %" for some variants is the initial accuracy, not the total.)

### Inferences — suggested BDU bill of materials (to verify against vehicle peak current)
- **Main contactors (HV+ and HV−):** ≥ 1000 VDC, ≥ 500 A. The HX460 is verified but heavy. An automotive alternative such as TDK HVC27 or Littelfuse DCNHF500 has to be confirmed from its datasheet.
- **Precharge path:** relay rated ≥ 16 A / ≥ 1000 VDC (for example TDK HVC43 150 A, oversized but 1000 V rated) plus a resistor of about 50 Ω pulse-rated (≈ 2 kW average over 150 ms) for 1000 µF.
- **Pyro switch:** Autoliv PSS-5 1000V (or PSS-4 if the short-circuit energy is lower). Its 500 A continuous rating falls to 350–420 A at 85–105 °C, so check the vehicle's continuous current.
- **Main fuse:** Mersen MEV100J500-4 or J600-4. The 20 kA interrupting rating must exceed the pack short-circuit current. Using cell DC resistance only, 684 V / 78.5 mΩ ≈ 8.7 kA (derived; real busbar resistance lowers it).
- **Current sensor:** IVT-S 1000 A if peak current exceeds ±500 A, because it also provides pack and link voltage for the precharge check. The CAB 500 clamps at ±530 A.

### Gaps
- No verified datasheet for a compact automotive main contactor rated ≥ 800 V and ≥ 500 A. TDK HVC27, Littelfuse DCNHF500, Panasonic AEV and Hongfa HFZ were not opened.
- Not verified: Eaton EVK and Breaktor, Mersen and Littelfuse pyro fuses, LEM CAB 1500.
- The Mersen MEV100 datasheet was read from a distributor mirror and carries no revision date.

## 4. Module architecture and recommended split for 190s31p

### Takeaway
**Recommend 19 modules × 10s31p:**
- 42.0 V maximum per module, which keeps each module in ISO 6469-3 voltage class A (≤ 60 V DC) for safe handling;
- exactly one 16-channel monitor IC per module;
- the same electrical layout as the Lucid Air pack (22 × 10s30p 21700 cells, 220s30p).

10 × 19s31p gives 79.8 V per module, which is class B2 (> 75 V). It also needs 2 monitor ICs per module.

### Cited findings
- ISO 6469-3:2021 Table 1 (voltage classes, maximum working voltage):

  | Class | DC | AC (rms) |
  |---|---|---|
  | A | 0 < U ≤ 60 V | 0 < U ≤ 30 V |
  | B | 60 < U ≤ 1 500 V | 30 < U ≤ 1 000 V |
  | B1 | 60 < U ≤ 75 V | – |
  | B2 | 75 < U ≤ 1 500 V | – |

  "The requirements for voltage class B2 are more stringent" — [ISO 6469-3:2021 preview](https://cdn.standards.iteh.ai/samples/81746/b711cfe011e041019cc893b9e92ace4c/ISO-6469-3-2021.pdf) [PDF read].
- **Lucid Air:** 22 modules, 6 600 cylindrical 21700 cells (LG / Lucid version), structural pack — [IEEE Spectrum](https://spectrum.ieee.org/lucid-air-500-miles-ev) [secondary].
  - Configuration 220s30p, 924 V max, 550 V min, 798.6 V nominal (3.63 V cells); cell mass about 69.5 g, about 458.7 kg of cells — [batterydesign.net Lucid](https://www.batterydesign.net/lucid-motors/) [secondary, analysis]. Inference: 220s / 22 modules = **10s30p per module, 42 V max.**
  - Packaging: the cold plate sits on top of the module and cools the cell bottom ends; aluminium busbars on one end only, with Al ribbon bonds; mica sheets between parallel groups; no potting — [batterydesign.net Lucid](https://www.batterydesign.net/lucid-motors/) [secondary].
  - 19 modules on the base level plus 3 on a second level; 18-module 92 kWh and 22-module 112 / 118 kWh variants; aluminium cooling plate on top of each module — [EE Power / Munro teardown](https://eepower.com/tech-insights/teardown-unpacking-the-lucid-motors-battery-pack/) [secondary].
  - Al ribbon instead of wire bonds — [IEEE Spectrum](https://spectrum.ieee.org/lucid-air-500-miles-ev) [secondary].
- **Mercedes-AMG (AMG.EA, Concept AMG GT XX):** cylindrical NCMA cells, "tall, slim", > 300 Wh/kg, laser-welded aluminium can, direct cooling with "electrically non-conductive oil" for "more than 3,000 cells", > 800 V; going to series production in AMG.EA — [Mercedes-Benz Group](https://group.mercedes-benz.com/technology/e-mobility/charging/megawatt-charging-amg-gt-xx.html) [primary, OEM].
  - Oil flows through coolant channels in the modules; AMG in-house BMS; about 114 kWh — [batterydesign.net AMG GT XX](https://www.batterydesign.net/mercedes-amg-gt-xx/) [secondary].
  - A production-car report of about 106 kWh, 2 660 cells and 18 modules — [CarExpert](https://www.carexpert.com.au/car-news/inside-amgs-860kw-electric-gt-the-motors-and-battery-explained) **[search snippet only; conflicts with ">3,000 cells"]**.
- Tesla 4680 structural pack and Rimac: **no source opened**.

### Inferences — module-split comparison (derived from datasheet values)

| Option | Module voltage (max / nom / min) | ISO 6469-3 class | Cells per module | Module energy (typ.) | Cell mass per module (max) | Monitor ICs |
|---|---|---|---|---|---|---|
| **19 × 10s31p (recommended)** | 42.0 / 36.0 / 25.0 V | A (≤ 60 V) | 310 | 5.58 kWh | 22.0 kg | 19 (1 per module, 16-ch) |
| 10 × 19s31p | 79.8 / 68.4 / 47.5 V | B2 (> 75 V) | 589 | 10.6 kWh | 41.8 kg | 20 (2 per module) |
| 38 × 5s31p | 21.0 / 18.0 / 12.5 V | A | 155 | 2.79 kWh | 11.0 kg | 5s is below the BQ79616-Q1 6-cell minimum, so 2 modules share one IC; more inter-module busbars |

Reasons for 19 × 10s31p:
1. Class A per module means modules can be shipped, handled and assembled without HV-class tooling, with the 60 V limit kept even at 4.2 V/cell.
2. One BQ79616-Q1 (or BQ79612-Q1) or ADBMS6830B per module, with no IC split across modules.
3. Proven by Lucid (10s30p, 21700 cells, about 900 V class).
4. A module of about 22 kg of cells (about 30 kg with hardware) can be handled by two people or a simple lift.
5. 19 modules can be laid out as Lucid's 19 + 3 or, for example, 2 rows of 9 + 1. Placement of the manual service disconnect (MSD) is not covered here.

Suggested module construction, consistent with the Lucid and AMG precedents:
- **Cell holder:** injection-moulded PC/PA carrier holding the 31p groups.
- **Electrical connection:** cell-to-busbar bonds on one end only (Al wire or ribbon bonds, or laser-welded Ni/Al tabs), with aluminium busbars between parallel groups.
- **Isolation:** mica or aerogel barrier between groups.
- **Cooling:** either a bottom cold plate (water-glycol, as Lucid) or dielectric-oil direct cooling (as AMG). Direct cooling is the better fit, because the P50B 60 A curve is temperature-limited at about 2.1 Ah.

### Gaps
- No verified data on Tesla 4680 structural packs (cells per section, wire bonding), on Rimac module layouts, or on module mass and volume overhead for any of the example packs.

## 5. Pack-level gravimetric and volumetric overhead (cell-to-pack ratio)

### Takeaway
For NMC packs, start the concept with a gravimetric cell-to-pack ratio of about 65 % (batterydesign.net). Cylindrical packs cluster at high cell Wh/kg but only moderate pack efficiency. For P50B at 260 Wh/kg that gives about 169 Wh/kg at pack level and a **pack mass of about 600–700 kg** for 106 kWh. This estimate is derived, not verified.

### Cited findings
- "When starting an initial concept design it is useful to initially estimate the battery pack gravimetric energy density as 65% of the cell gravimetric density. This is a reasonable starting target for NMC." — [batterydesign.net: Cell to Pack Mass Ratio by Chemistry and Format](https://www.batterydesign.net/cell-to-pack-mass-ratio-by-chemistry-and-format/) [secondary, database-based].
- Cylindrical packs "[cluster] at the high end of cell Wh/kg (230–280 Wh/kg) but with moderate pack efficiency, consistent with the cylindrical format requiring significant module structure and thermal management". Cylindrical and prismatic packs are "broadly similar in median efficiency" — same source.
- Volumetric: a line-of-best-fit slope of 0.3309 (about 33 % packing efficiency, cell volume divided by pack volume). The site warns that pack volume is often estimated from overall dimensions — [batterydesign.net pack volumetric density / C2P volume](https://www.batterydesign.net/tag/cell-to-pack-volume-ratio/) **[search snippet only]**.
- A Tesla pack cell-to-pack ratio of 66 % (pack about 182–220 Wh/kg) appears in a comparison table at [batterydesign.net cylindrical cell comparison](https://www.batterydesign.net/cylindrical-cell-comparison-4680-vs-21700-vs-18650/) **[search snippet only; basis unverified]**.

### Inferences (derived)
- **Cell mass:** at most 418.2 kg (5 890 × 71 g max).
- **Pack mass:**
  - at 65 % C2P: 106 kWh / (0.65 × 260 Wh/kg) ≈ **627 kg**;
  - at 60 %: ≈ 680 kg;
  - at 70 %: ≈ 582 kg.
  - Using the 71 g maximum mass instead (253.5 Wh/kg cell level), 65 % gives ≈ 643 kg.
  - **Suggested design range: 600–700 kg.**
- **Pack volume:** cell volume is π × (10.775 mm)² × 70.15 mm ≈ 25.6 cm³ per cell, so 5 890 cells ≈ 150.7 l of cells (with Ø21.55 / 70.15 mm max).
  - At about 33 % volumetric efficiency, the pack is ≈ 450 l (pack ≈ 235 Wh/l).
  - At about 50 %, which is more typical of well-integrated 21700 packs but not verified here, the pack is ≈ 300 l.

### Gaps
- No primary OEM pack mass was found for Lucid, Tesla or AMG to compute an exact cylindrical C2P ratio. The paid batterydesign.net database (v1.8.01, Sept 2026) was not accessed.
