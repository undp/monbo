FT = fix tripwire (observe it red before the fix). RG = regression guard. Every path is under
`apps/web/src/`.

## 1. One share in `layerResult` and its readers

Files: apps/web/src/utils/layerCategories.ts, apps/web/src/utils/layerCategories.test.ts, apps/web/src/utils/resultLabels.ts, apps/web/src/utils/resultLabels.test.ts, apps/web/src/utils/numbers.ts, apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report.test.tsx, apps/web/src/components/page/territorialAnalysis/FarmsList.tsx, apps/web/src/components/page/territorialAnalysis/MapView.test.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx, apps/web/src/components/page/reportGeneration/ReportFarmList.tsx, apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx, apps/web/src/components/page/admin/CategoryPreview.tsx, apps/web/src/components/page/admin/PixelGridPreview.tsx, apps/web/src/components/page/admin/CategoryForm.test.tsx, apps/web/src/locales/*/common.json, apps/web/src/locales/*/reportGeneration.json, apps/web/src/locales/*/territorialAnalysis.json

- [x] 1.1 FT in `layerCategories.test.ts`: `required` 0.82 → `flagged`, `inside`, "82%", "82% dentro"; `0.9496` with 5 → "< 95% dentro"; `0.9996` with 0 → flagged "> 99,9% dentro"; `0` → "0% dentro". RG: `avoid` 0.18 → "18%"; no-data texts.
- [x] 1.2 FT in `resultLabels.test.ts` (es and en), `LayerResultsTable.test.tsx`, `MapView.test.tsx`, `ReportPageContent.test.tsx`, `CategoryForm.test.tsx` (each chip in its language) and `report.test.tsx`: the flagged `required` farm reads the share inside. RG: a flagged point reads only its label; `avoid` texts.
- [x] 1.3 Implement D1 to D4. 1.1 and 1.2 green, the export tests and `reportAcceptance.test.tsx` without edits. Mutant: `shareText` from `formatResultPercentage` for `required` → red.

## 2. What the methodology says

Files: apps/web/src/content/documentation/es/categories.md, apps/web/src/content/documentation/en/categories.md, apps/web/src/content/documentation/es/calculation.md, apps/web/src/content/documentation/en/calculation.md, apps/web/src/components/page/documentation/MethodologyDocument.test.tsx, apps/web/src/locales/*/reportGeneration.json, apps/web/src/utils/report.test.tsx

- [x] 2.1 FT in `MethodologyDocument.test.tsx` and `report.test.tsx`, both languages: the percentage shown for what is allowed is always the part inside.
- [x] 2.2 Rewrite the categories and calculation sections and `methodology.findingRequired`. 2.1, the parity tests and the word cap green.
