FT = fix tripwire (observe it red before the fix). RG = regression guard (falsify it on the final
tree). Mutants run with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <a> --replace <b> --test <t>`.
Groups 1 and 2 share `layerCategories.ts`' readers: run them in order. Every path is under `apps/web/src/`.

## 1. Reading and formatting the share

Files: apps/web/src/utils/layerResults.ts, apps/web/src/utils/layerResults.test.ts, apps/web/src/utils/numbers.ts, apps/web/src/utils/numbers.test.ts, apps/web/src/utils/layerCategories.ts, apps/web/src/utils/layerCategories.test.ts

- [x] 1.1 FT in `layerResults.test.ts`: `required` with threshold 0 and value `1 − 5e-12` is `ok` with finding 0. RG: `1 − 1e-9` is `flagged`; `avoid` with value `5e-12` and threshold 0 is `flagged`; the 7% and 42% cases stay `ok`.
- [x] 1.2 Implement D3. 1.1 green. Mutant: raise the tolerance from `1e-10` to `1e-8` → red.
- [x] 1.3 FT in `numbers.test.ts` for `formatInsideShare`: `1` and `1 − 5e-12` → "100%"; `0.97` with 5 → "97%"; `0.9496` with 5 → "< 95%"; `0.9504` with 5 → "> 95%"; `0.95` with 5 → "95%"; `0.99996` with 0 → "> 99,9%"; `0` → "0%"; `0.0004` → "< 0,1%"; a 2.25 threshold gives two decimals; English separators.
- [x] 1.4 FT in `layerCategories.test.ts`: `required` 1 → `inside` "100%"; `required` 0.82 → `outside` "18%"; `avoid` 0.18 → `finding` "18%"; `null` and not assessable keep their text.
- [x] 1.5 Implement D1 and D2. 1.3 and 1.4 green. Mutant: return `outside` for an ok result → red.

## 2. Report, farm list and exports

Files: apps/web/src/utils/layerCategories.ts, apps/web/src/utils/layerCategories.test.ts, apps/web/src/utils/resultsExport.ts, apps/web/src/utils/resultsExport.test.ts, apps/web/src/utils/geojson.ts, apps/web/src/utils/geojson.test.ts, apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report/styles.ts, apps/web/src/utils/report.test.tsx, apps/web/src/components/page/territorialAnalysis/FarmsList.tsx, apps/web/src/components/page/territorialAnalysis/MapView.test.tsx, apps/web/src/locales/*/common.json, apps/web/src/locales/*/reportGeneration.json, apps/web/src/locales/*/territorialAnalysis.json

- [x] 2.1 FT in `report.test.tsx`, in `es` and `en`: a farm with value 1 on a `required` layer prints "Dentro de la capa" and "100%" in the sheet and the map page, and no "Hallazgo"; with 0.82, "Fuera de la capa" and "18%". RG: an `avoid` layer prints "Hallazgo".
- [x] 2.2 FT in `resultsExport.test.ts` and `geojson.test.ts`: the `required` header is "… — % dentro de la capa" / "… — % inside the layer"; the Excel cells are the numbers 100 and 82 and the GeoJSON texts "100%" and "82%". RG: `avoid`, "Sin categoría" and not-assessable columns don't change.
- [x] 2.3 FT in `MapView.test.tsx`: the list's pill and accessible name read "100% dentro" and "18% fuera" for a `required` layer, largest finding first. RG: bare percentage for `avoid`.
- [x] 2.4 Implement D4, D5 and D6. 2.1 to 2.3 green, `reportAcceptance.test.tsx` without edits. Mutant: use the finding for the `required` Excel cell → red.
- [x] 2.5 Update the report's methodology text (`methodology.findingRequired`) in both languages: the finding is the part outside, and a polygon without findings shows the part inside. Assert it in `report.test.tsx`.

## 3. Methodology page

Files: apps/web/src/content/documentation/es/categories.md, apps/web/src/content/documentation/en/categories.md, apps/web/src/content/documentation/es/calculation.md, apps/web/src/content/documentation/en/calculation.md, apps/web/src/components/page/documentation/MethodologyDocument.test.tsx

- [x] 3.1 FT in `MethodologyDocument.test.tsx`: in both languages the categories section says that for what is allowed the percentage shown is the part inside without findings and the part outside with findings, and that the exports always carry the part inside.
- [x] 3.2 Write it, and fit "cómo se escriben los porcentajes" to it. 3.1, the parity tests and the word cap green.

## 4. Whole-app checks

Files: apps/web/src/utils/report/styles.ts

- [ ] 4.1 `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` pass. `git diff --stat` lists nothing under `apps/api/`.
- [x] 4.2 Not automatable: render a PDF with a `required` layer and check that "Dentro de la capa" fits on one line (D6).
