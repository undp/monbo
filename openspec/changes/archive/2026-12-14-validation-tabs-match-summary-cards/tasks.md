Groups 1, 2 and 3 write disjoint files; group 4 writes only test files, disjoint from all three. All paths under `apps/web/`. Run commands from `apps/web`.

## 1. Tabs from the cards' rule

Files: apps/web/src/utils/validationResults.ts, apps/web/src/hooks/useValidationTab.ts

- [x] 1.1 `validationResults.ts:264-293`: `export type ValidationTab = ValidationKpi;` and the line `const VALIDATION_TABS: ValidationTab[] = ["ready", "overlap", "error"];` (exactly). Delete `validationTabOf`. `parseValidationTab` keeps its shape over the new list.
- [x] 1.2 `countByTab` returns `{ ready, overlap, error }`, each `views.filter((view) => countsInKpi(view, "<tab>")).length`, one property per line; the `error` line reads exactly `error: views.filter((view) => countsInKpi(view, "error")).length,`.
- [x] 1.3 `defaultValidationTab`: `VALIDATION_TABS.find((tab) => tab !== "ready" && views.some((view) => countsInKpi(view, tab))) ?? "ready"`. Update the doc comments (the tabs repeat the cards; a farm can be in two), and `useValidationTab.ts`'s (default: overlap, else error, else ready; its code needs no other change).
- [x] 1.4 `countByKind` (`:309`): `countsInKpi(view, "ready")` instead of `validationTabOf(view) === "valid"`.

## 2. Texts

Files: apps/web/src/locales/es/polygonValidation.json, apps/web/src/locales/en/polygonValidation.json

- [x] 2.1 Both locales: add `results.tabs.{ready,overlap,error}`, `results.empty.{ready,overlap,error}` and `manualValidation.{movedToReady,movedToOverlap}` with the texts of design Decision 3; delete `results.tabs.{valid,inconsistent}`, `results.emptyValid`, `results.emptyInconsistent`, `manualValidation.{movedToValid,movedToInconsistent}`. Keep `export.*`.

## 3. Components

Files: apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx, apps/web/src/components/page/polygonsValidation/FarmOverlapsModal.tsx, apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx, apps/web/src/components/page/territorialAnalysis/SubsetBanner.tsx

- [x] 3.1 `ValidationResultsTable.tsx`: `TABS` from the three values (`:57`); the tab's rows with the line `() => views.filter((view) => countsInKpi(view, tab)),` (`:262`); the empty text `t(\`polygonValidation:results:empty:${tab}\`)` (`:490-494`); the row's "Deshacer" notice key `movedToOverlap` (`:409`). The tab labels keep `polygonValidation:results:tabs:${value}`.
- [x] 3.2 `FarmOverlapsModal.tsx:87-91`: keys `movedToOverlap` (unchecking) and `movedToReady` (checking).
- [x] 3.3 `PolygonsValidationUploadDataPageContent.tsx:96-115`: `const counts = countByKind(farmValidationViews(data, response));`, the line `const toReview = counts.review + counts.error;` (exactly), `count: counts.ready` for the ready text, and `toReview` for the condition and the review count. Import `countByKind` instead of `countByTab`.
- [x] 3.4 `SubsetBanner.tsx:100`: `localizedPath("/polygons-validation", i18n.language)` (exactly).

## 4. Tests

Files: apps/web/src/utils/validationResults.test.ts, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx, apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx, apps/web/src/components/page/territorialAnalysis/SubsetBanner.test.tsx

- [x] 4.1 `validationResults.test.ts`: drop the `validationTabOf` expectations (`:91, 139, 439-445`); rewrite `parseValidationTab`, `defaultValidationTab` and `countByTab` tests (`:447-502`) for the three tabs.
- [x] 4.2 **Fix tripwire** (`validationResults.test.ts`, "counts each tab like its card"): with 2 ready farms, 1 overlap-only, 1 error-only and 1 with both, `countByTab` is `{ ready: 2, overlap: 2, error: 2 }` and equals the three `countsInKpi` counts. Red before 1.2.
  Mutant: `falsify.mjs --file apps/web/src/utils/validationResults.ts --find 'error: views.filter((view) => countsInKpi(view, "error")).length,' --replace 'error: 0,' --test apps/web/src/utils/validationResults.test.ts`
- [x] 4.3 **Fix tripwire** (same file): `defaultValidationTab` is `"overlap"` with an overlap and an error, `"error"` with only an error, `"ready"` with neither. Red before 1.3.
  Mutant: `--file apps/web/src/utils/validationResults.ts --find 'const VALIDATION_TABS: ValidationTab[] = ["ready", "overlap", "error"];' --replace 'const VALIDATION_TABS: ValidationTab[] = ["ready", "error", "overlap"];'`
- [x] 4.4 **Fix tripwire** (same file): `parseValidationTab` returns `null` for `"valid"`, `"inconsistent"` and `"x"`, and each of the three values for itself. Red before 1.1.
  Mutant: `--file apps/web/src/utils/validationResults.ts --find 'const VALIDATION_TABS: ValidationTab[] = ["ready", "overlap", "error"];' --replace 'const VALIDATION_TABS = ["ready", "overlap", "error", "valid"] as ValidationTab[];'`
- [x] 4.5 `ValidationResultsTable.test.tsx`: update `VALID_TAB`/`INCONSISTENT_TAB` and every old name (`:165-166, 202-204, 402-414, 433, 469, 512-522, 562`) to the new tabs and notices.
- [x] 4.6 **Fix tripwire** (`ValidationResultsTable.test.tsx`, "names and counts the tabs like the cards"): the three tabs read "Listos (n)", "Superpuestos (n)", "Con error de geometría (n)" with the cards' numbers, and a farm with both an overlap and a geometry error is a row of both "Superpuestos" and "Con error de geometría". Red before 2.1/3.1.
  Mutant (names): `--file apps/web/src/locales/es/polygonValidation.json --find '"overlap": "Superpuestos ({{amount}})"' --replace '"overlap": "Polígonos inconsistentes ({{amount}})"'`
  Mutant (both tabs): `--file apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx --find '() => views.filter((view) => countsInKpi(view, tab)),' --replace '() => views.filter((view) => countsInKpi(view, tab) && !(tab === "overlap" && view.geometryInconsistency !== null)),'`
- [x] 4.7 **Fix tripwire** (same file, replaces the `:232` expectation): with a search, pressing "Listos" replaces the URL with `status=ready` and keeps `search=Marta`. Red before 1.1.
  Mutant: `--file apps/web/src/hooks/useValidationTab.ts --find 'params.set("status", next);' --replace 'params.set("status", next === "ready" ? "valid" : next);'`
- [x] 4.8 **Fix tripwire** (same file): validating CO-006 manually says "CO-006 pasó a Listos" and undoing says "CO-006 volvió a Superpuestos"; an empty "Superpuestos" tab says "No hay polígonos superpuestos.". Red before 2.1/3.1/3.2.
  Mutant: `--file apps/web/src/locales/es/polygonValidation.json --find '"movedToReady": "{{id}} pasó a Listos"' --replace '"movedToReady": "{{id}} pasó a Polígonos válidos"'`
- [x] 4.9 **Regression guard** (`PolygonsValidationUploadDataPageContent.test.tsx`, next to "sums up the validation in one notice, counting farms" `:222`): a validation where A overlaps B and A also crosses itself, plus a valid N, says "Validación lista: 1 listo, 2 por revisar". Green before (counted by `NOT_VALID`) and after.
  Mutant: `--file apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx --find 'const toReview = counts.review + counts.error;' --replace 'const toReview = counts.review;'`
- [x] 4.10 **Fix tripwire** (`SubsetBanner.test.tsx:41, 53`): "Validarlos ahora" pushes `/polygons-validation` and `/en/polygons-validation`, with no `status`. Red before 3.4.
  Mutant: `--file apps/web/src/components/page/territorialAnalysis/SubsetBanner.tsx --find 'localizedPath("/polygons-validation", i18n.language)' --replace 'localizedPath("/polygons-validation?status=inconsistent", i18n.language)'`
- [x] 4.11 Run `pnpm exec vitest run src/utils/validationResults.test.ts src/components/page/polygonsValidation src/components/page/territorialAnalysis/SubsetBanner.test.tsx src/utils/resultsExport.test.ts src/locales`, then `pnpm exec tsc --noEmit` and `pnpm run lint`.

## Must not

- Change the Excel export's sheet names or keys (`export.validSheet`, `export.inconsistentSheet`).
- Count a farm twice in the "Validación lista" notice or in the footer.
- Touch `docs/`.
