## Why

The 10 Dec 2026 design review of stage 3 found three problems on the PDF's farm pages. The
"Cobertura incompleta" line is repeated for every temporal layer on the farm sheet and again on
every map page, so a sheet with three deforestation layers says the same thing three times.
The pages are titled "Polígono n°QA-G-101", and "n°" adds nothing in front of an ID that is
not a number. A farm without documents prints a "Documentación · No disponible" card that
carries no information. Stage 2's comment modal uses the same "n°" title.

This is the first change of the `report-summary` batch: the summary page
(`report-summary-page`) reuses the per-category coverage this change introduces.

## What Changes

- The farm sheet prints the coverage notice **once per category**, at the end of the category
  card: one "Cobertura incompleta" line per coverage end shared by its incomplete layers
  ("Cobertura incompleta en las 2 capas: hasta el 31 dic 2023, 13 meses antes del fin de la
  producción (15 ene 2025).", or naming the layers when only some of them are incomplete), and
  one "Cobertura no informada por la fuente" line naming the layers without `periodEnd`.
- The layer rows of the farm sheet and the map pages no longer print a coverage line.
- The farm sheet and the map pages are titled "Polígono <ID>" / "Polygon <ID>", without "n°".
- Stage 2's comment modal is titled "Comentario · Polígono <ID>" / "Comment · Polygon <ID>".
- A farm with no document gets no Documentación card (the "No disponible" / "Not available"
  text is removed); a farm with documents keeps the card as today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `category-report`: the coverage comparison prints once per category on the sheet and not on
  map pages; the Documentación card shows only for a farm with documents; the farm's pages are
  titled "Polígono <ID>".
- `territorial-analysis`: the comment modal's title drops "n°".

## Impact

- `apps/web/src/utils/report/sections.tsx` (farm sheet, map page, layer row).
- `apps/web/src/utils/productionCoverage.ts` (per-category coverage and its text).
- `apps/web/src/locales/{es,en}/reportGeneration.json`, `apps/web/src/locales/{es,en}/territorialAnalysis.json`.
- Tests: `utils/productionCoverage.test.ts`, `utils/report.test.tsx`, `utils/reportFields.test.tsx`,
  `utils/reportAcceptance.test.tsx` (wording and page locator only; every case keeps its meaning),
  `components/page/territorialAnalysis/ResultCommentModal.test.tsx`, `LayerResultsTable.test.tsx`.
- No API, contract, environment variable or dependency change. No result, class or count changes.
