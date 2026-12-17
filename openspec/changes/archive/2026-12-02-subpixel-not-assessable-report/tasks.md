Run the web tests from `apps/web` (`pnpm exec vitest run <path>`). After this change
`pnpm exec tsc --noEmit` and `pnpm run lint` must pass for the whole batch.

## 1. The verdict knows its not-assessable layers

Files: apps/web/src/utils/plotVerdict.ts, apps/web/src/utils/plotVerdict.test.ts

Disjoint from groups 3 and 4; group 2 imports it.

- [x] 1.1 `PlotVerdictLayer` gains `notAssessableAt: number | null`; add `notAssessableGroups(layers)` (design decision 1).
- [x] 1.2 Tests (fix tripwires): GFW and TMF at 30 m, both not assessable → one group `{ size: 30, names: ["GFW", "TMF"] }`; a 30 m and a 10 m layer, both not assessable → two groups, 10 first; no not-assessable layer → `[]`. Mutant: `--find "notAssessableAt !== null" --replace "false"` on `apps/web/src/utils/plotVerdict.ts` (the coder filters with that exact condition).

## 2. The farm sheet, the map page and the methodology

Files: apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report.test.tsx

- [x] 2.1 Farm sheet (`:497-515`) and map page (`:712`): `layerResult(valueOf(layer, farm), category, t, language, resultScale(farm, layer.map))`; pass `notAssessableAt` into each `PlotVerdictLayer`.
- [x] 2.2 `LayerResultRow`: the `subPixel:rowNote` note when `result.notAssessableAt !== null` (design decision 2).
- [x] 2.3 `PlotVerdictCard` / `verdictSentence`: chip and sentence as in design decision 1.
- [x] 2.4 `farmArea`: `parsePolygonArea` for a known area (design decision 3).
- [x] 2.5 Methodology page: `subPixel:methodText` after `noDataText`.
- [x] 2.6 Tests (fix tripwires), `report.test.tsx`, threshold 0, two 30 m temporal layers GFW/TMF:
  - F07 (40 m², `0`/`0`): both rows "NO EVALUABLE A 30 M", area "40 m²", verdict chip "NO EVALUABLE", the sentence "No evaluable a 30 m en GFW, TMF." and the verify text; the sheet contains neither "SIN PÉRDIDA DETECTADA" nor "Sin pérdida detectada". Mutant: `--find "resultScale(farm, layer.map)" --replace "null"` on `apps/web/src/utils/report/sections.tsx` (the coder writes the scale in one shared place for the sheet, so the string occurs where the sheet's results are built).
  - 400 m² with GFW `0` (30 m) and a 10 m temporal layer at `0.2`: chip "REQUIERE VERIFICACIÓN", and "No evaluable a 30 m en GFW." in the sentence.
  - 40 m² with TMF `null` and GFW `0`: chip "SIN DATO", the unknown sentence names TMF and not GFW, plus "No evaluable a 30 m en GFW." Mutant: `--find "&& notAssessableAt === null" --replace ""` on `sections.tsx` (the coder writes the unknown-names filter with that text).
  - English F07: "NOT ASSESSABLE AT 30 M" and "NOT ASSESSABLE".
  - methodology page contains the `methodText` in both languages.
- [x] 2.7 Regression guards, same file: 900 m² with `0`/`0` → "SIN PÉRDIDA DETECTADA" and no "No evaluable" (mutant: the one of task 1.5 of the first change, `area <= scale.pixelSize ** 2`, applied to `layerResults.ts`); a 67 074 m² farm still prints "6,71 ha" (mutant: `--find "parsePolygonArea(" --replace "parseAreaToHectares("` on `sections.tsx`, which drops the unit).

## 3. Texts

Files: apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 3.1 Add the `subPixel` block (design decision 4) to both locales, after `traceability`; touch no other key.

## 4. `/documentation`

Files: apps/web/src/content/documentation/es/calculation.md, apps/web/src/content/documentation/en/calculation.md, apps/web/src/utils/documentation.test.ts

- [x] 4.1 Add the sentence of design decision 5 at the end of the N/D section, in both languages.
- [x] 4.2 Test (fix tripwire), `documentation.test.ts`: the calculation section contains "No evaluable" and "900 m²" in `es`, "Not assessable" and "900 m²" in `en`. Mutant: `--find "No evaluable" --replace "Sin dato"` on `apps/web/src/content/documentation/es/calculation.md`. The 1 400-word test stays green (regression guard, its own).
- [x] 4.3 Run every test file of this change, `src/locales/locales.test.ts`, `pnpm exec tsc --noEmit` and `pnpm run lint`; green.
