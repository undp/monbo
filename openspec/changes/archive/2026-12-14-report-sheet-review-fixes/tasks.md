Groups 1, 2 and 3 write disjoint files; group 4 only edits tests and is disjoint from 1–3.
Fix tripwires (FT) must be observed red on the pre-change tree before their fix; regression
guards (RG) are green pre-change and are falsified on the post-change tree with their mutant
(`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <a> --replace <b> --test <t>`).
Run web tests from `apps/web` with `pnpm exec vitest run <path>`.

## 1. Per-category coverage notice

Files: apps/web/src/utils/productionCoverage.ts, apps/web/src/utils/productionCoverage.test.ts, apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report.test.tsx, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 1.1 FT, test first in `utils/report.test.tsx` ("a layer's coverage against the production date", `report.test.tsx:874-952`): rewrite "says the coverage is incomplete on GFW and TMF" to expect exactly **one** "Cobertura incompleta" (es) / "Incomplete coverage" (en) on the sheet, containing "las 2 capas" / "all 2 layers", "31 dic 2023", "15 jun 2025", "18 meses" / "18 months". Rewrite "shows the same line on the layer's map page" as "prints no coverage line on the map page" (`not.toContain("Cobertura incompleta")`, `not.toContain("18 meses")`). Run: both red on the pre-change tree (today the sheet has 2 lines and the map page has 1).
- [x] 1.2 Add `CoverageGroup`, `CategoryCoverage`, `categoryCoverage` and `categoryCoverageLines` to `utils/productionCoverage.ts` as design D1 states, with the grouping lookup written exactly `const group = incomplete.find((g) => g.coverageEnd === coverage.coverageEnd);`. Remove `productionCoverageText`.
- [x] 1.3 Unit tests in `utils/productionCoverage.test.ts`, replacing the `productionCoverageText` block: two layers with one end → one group of 2 layers; two ends → two groups in layer order; a null `periodEnd` → `unknown`; production within coverage → `null`; non-temporal or unknown category → `null`; lines in es and en with "las 2 capas" / "all 2 layers" vs named layers joined by "y" / "and", and months plural (1 → "1 mes" / "1 month"). Mutant (RG for the grouping): `--file apps/web/src/utils/productionCoverage.ts --find "(g) => g.coverageEnd === coverage.coverageEnd" --replace "(g) => false" --test apps/web/src/utils/productionCoverage.test.ts` → red.
- [x] 1.4 In `sections.tsx`: drop `coverage` from `LayerResultRow` and from both call sites; add `CoverageNotes` after the rows of each farm-sheet category card (design D2); the map page gets none. Locale keys (es and en): add `categoryCoverage.incomplete_one/_other`, `categoryCoverage.unknown`, `categoryCoverage.allLayers` with the texts of design D1; remove `productionCoverage.*`. Run 1.1: green.
- [x] 1.5 Falsify 1.1 on the post-change tree: (a) the grouping mutant of 1.3 with `--test apps/web/src/utils/report.test.tsx` → the sheet test red (2 lines); (b) `--file apps/web/src/utils/report/sections.tsx --find "      {!!imageBlobUrl && (" --replace "      <CoverageNotes coverage={categoryCoverage([layer.map], farm.productionPeriod.end, layer.category)} t={t} language={language} />\n      {!!imageBlobUrl && (" --test apps/web/src/utils/report.test.tsx` → the map-page test red. (If `CoverageNotes` takes other props, use its real call from the sheet; the find string stays.)
- [x] 1.6 Add to `report.test.tsx`: GFW and TMF ending 2023-12-31 and IDEAM with `periodEnd` null → one incomplete line naming "GFW 2021–2023 y TMF 2021–2023" plus one "no informada por la fuente" line naming IDEAM; GFW 2023-12-31 and TMF 2024-12-31 with production 2025-06-15 → two lines, "18 meses" and "6 meses". Keep "leaves the category chips and their count as they were" (`report.test.tsx:920-941`) green unchanged (RG; its existing assertions are the guard).

## 2. Titles without "n°"

Files: apps/web/src/utils/report/sections.tsx, apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json, apps/web/src/components/page/territorialAnalysis/ResultCommentModal.test.tsx, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx, apps/web/src/utils/report.test.tsx

- [x] 2.1 FT, test first in `report.test.tsx` ("the map pages" block or a new block): the F01 sheet matches `/^FICHA DEL POLÍGONO Polígono F01 /`, a map page of F01 matches `/^MAPA DE LA CAPA Polígono F01 /`, the English sheet matches `/^POLYGON SHEET Polygon F01 /`, and no page contains "n°". Red pre-change.
- [x] 2.2 Add `polygonTitle` to `sections.tsx` exactly as design D3 and use it at the sheet's and the map page's `PageTitle` (`sections.tsx:492`, `:701`). Run 2.1: green. Mutant: `--file apps/web/src/utils/report/sections.tsx --find '${t("reportGeneration:words:polygon")} ${farm.id}' --replace '${t("reportGeneration:words:polygon")} n°${farm.id}' --test apps/web/src/utils/report.test.tsx` → red.
- [x] 2.3 FT: update `ResultCommentModal.test.tsx:43`, `:50` and `LayerResultsTable.test.tsx:387` to expect "Comentario · Polígono A&B", "Comentario · Polígono CO-0002", "Comentario · Polígono F02" (red pre-change); add one English assertion "Comment · Polygon CO-0002". Then set `modalTitle` to "Comentario · Polígono {{id}}" / "Comment · Polygon {{id}}" (only that key in each file). Green. Mutant: `--file apps/web/src/locales/es/territorialAnalysis.json --find "Comentario · Polígono {{id}}" --replace "Comentario · Polígono n°{{id}}" --test apps/web/src/components/page/territorialAnalysis/ResultCommentModal.test.tsx` → red.

## 3. No empty Documentación card

Files: apps/web/src/utils/report/sections.tsx, apps/web/src/utils/reportFields.test.tsx, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 3.1 FT, test first in `reportFields.test.tsx`: with the default fields (documents in the report), a farm with no documents has no "Documentación" and no "No disponible" on its sheet, and a farm with two documents keeps "Documentación" with both names (es), and "Documentation" (en). The first assertion is red pre-change.
- [x] 3.2 Apply design D4 (condition written exactly `{plan.documents.inReport && farm.documents.length > 0 && (`); remove `phrases.noDocumentation` from es and en. Green. Mutant: `--file apps/web/src/utils/report/sections.tsx --find "{plan.documents.inReport && farm.documents.length > 0 && (" --replace "{plan.documents.inReport && (" --test apps/web/src/utils/reportFields.test.tsx` → red. Keep "leaves the documentation card out when documents are not in the report" (`reportFields.test.tsx:241-249`) green (RG).

## 4. Existing tests follow the new titles and wording

Files: apps/web/src/utils/report.test.tsx, apps/web/src/utils/reportFields.test.tsx, apps/web/src/utils/reportAcceptance.test.tsx

- [x] 4.1 Replace every `` page.includes(`n°${id}`) `` / `includes("n°F01")` locator (design D5 lists them) with the title text plus a trailing space (`` `Polígono ${id} ` `` / `` `Polygon ${id} ` ``) or the eyebrow-and-title regex. Change no other assertion.
- [x] 4.2 In `reportAcceptance.test.tsx`, "states the period of GFW and TMF, which end before the production" (`:261-274`): expect, per sheet, exactly one "Cobertura incompleta" containing "hasta el 31 dic 2023, 13 meses antes del fin de la producción (15 ene 2025)"; for selection A also "Cobertura no informada por la fuente en IDEAM". The case's meaning (GFW and TMF stop 13 months before the production) does not change; no other acceptance assertion changes.
- [ ] 4.3 From `apps/web`: `pnpm exec vitest run src/utils src/components/page/territorialAnalysis src/locales`, `pnpm exec tsc --noEmit` and `pnpm run lint` pass.
