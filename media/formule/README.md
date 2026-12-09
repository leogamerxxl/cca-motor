# Formule animate — „Volt” explică tracțiunea

Clipuri scurte (Remotion, 1920×1080, 30 fps) în care **Volt**, un omuleț electric (cyan, cu o scânteie-fulger
deasupra capului), se luptă fizic cu formulele proiectului: împinge mașina în vânt, calcă pedala, trage de funie,
urcă celulele până la 800 V, aleargă pe soarele reductorului. Fiecare scenă arată ce înseamnă simbolurile, cifrele
proiectului și consecința de proiectare.

| id | Scenă | Formula |
|---|---|---|
| `Aer` | Rezistența aerului | F_ra = ½·ρ·S·C_x·v² |
| `Aderenta` | Limita de aderență | F_a = µ_a·M·g, a, t₀₋₁₀₀ = v/a |
| `Tractiune` | Bilanțul de tracțiune | F_t = F_ra + F_f + M·a + M·g·sin α, P = F_t·v/η |
| `Baterie` | Dimensionarea bateriei | N_s = ⌊U_max/U_cel,max⌋, N_p, W, P_J = I²R |
| `Reductor` | Reductorul planetar | i = 1 + Z_inel/Z_soare, n_m, T_roată |
| `Toate` | toate scenele, cu tăieturi scurte | |

## Cifrele

Toate numerele afișate vin din `src/date.json`, generat de `scripts/extrage_date.mjs` din fișierele de rezultate
(`etapa2-calcule`, `etapa3-tema-motor`, `etapa4-convertoare`, `simulink/rezultate`). După ce se schimbă calculele:

```bash
npm run date          # regenerează src/date.json
npx remotion render Aer out/Aer.mp4
```

## Structură

- `src/kit/` — rig-ul omulețului (`Omulet.tsx`: articulații posabile, IK pentru mâini/picioare, cicluri de mers și
  împingere), efecte (linii de viteză, fantome/smear, cadre de impact, flash, fum, căldură), formula cinetică
  (`Formula.tsx`: fiecare simbol e un element animat separat), mașina (`Masina.tsx`), instrumente (`Instrumente.tsx`),
  tremurul camerei și pistele de keyframe-uri (`anim.ts`), formatare românească (`fmt.ts`).
- `src/scene/` — câte o scenă pe fișier; `src/Toate.tsx` le înlănțuie.
- `out/` — clipurile finale (H.264, CRF 20).

Fără GPU: `remotion.config.ts` folosește Chromium-ul Playwright din `/opt/pw-browsers` dacă există.
Verificare cadre: `npx remotion still Aer stills/aer.png --frame=240`.
