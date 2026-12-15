Groups 1, 2 and 3 write disjoint files; group 4 writes only test files, disjoint from all three. All paths under `apps/web/`. Run commands from `apps/web`.

## 1. The dialog

Files: apps/web/src/components/reusable/Modals/DropAnalysisModal.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 1.1 `common.json` (both): the `dropAnalysis` keys of design Decision 1, with exactly those texts.
- [x] 1.2 New `DropAnalysisModal.tsx` (design Decision 1), modelled on `RestartAnalysisModal.tsx:15-53`.

## 2. Stage 1

Files: apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx

- [x] 2.1 Read `territorialAnalysisResults` from `DataContext` (`:34-46`); add `pendingRows` state; in `onUpload` (`:217-223`) start with the line `if (territorialAnalysisResults) {` (exactly), holding the rows and returning; render `DropAnalysisModal` with `common:dropAnalysis:revalidate`; confirm runs what `onUpload` does today, cancel clears `pendingRows`.

## 3. Stage 2

Files: apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx

- [x] 3.1 Read `territorialAnalysisResults` and `polygonsValidationResults`; add `pendingRows`; in `onContinue` (`:125-135`) keep the unchanged-list check first (`if (farmsData && farmsSourcesRevision === uploadSourcesRevision) {`), then the line `if (territorialAnalysisResults) {` (exactly), holding the rows; render `DropAnalysisModal` with the one-line ternary of design Decision 2; confirm calls `void parseFarms(rows)`, cancel clears `pendingRows`.

## 4. Tests

Files: apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.test.tsx, apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx

- [x] 4.1 **Fix tripwire** (`TerritorialAnalysisUploadDataPageContent.test.tsx`, extend `:81-104`): with a validation, an analysis and a changed list, pressing "Elegir capas" opens a dialog with "La lista cambió: si continúas, se borran la validación y el análisis. ¿Continuar?" and doesn't call `generateFarmsData`; "Continuar" then runs today's expectations (`setPolygonsValidationResults(null)` … `setReportGenerationParams`). Red before 3.1.
  Mutant: `falsify.mjs --file apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx --find 'if (territorialAnalysisResults) {' --replace 'if (false) {' --test apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.test.tsx`
- [x] 4.2 **Fix tripwire** (same file, "keeps everything when the user cancels"): after "Cancelar", the dialog is gone and no setter nor `generateFarmsData` nor `router.push` was called. Red before 3.1 (today it parses at once).
  Mutant: same as 4.1.
- [x] 4.3 **Fix tripwire** (same file): with an analysis, no validation and a changed list, the dialog says "La lista cambió: si continúas, se borra el análisis. ¿Continuar?". Red before 1.1/3.1.
  Mutant: `--file apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx --find 'polygonsValidationResults ? "common:dropAnalysis:listChanged"' --replace 'true ? "common:dropAnalysis:listChanged"'`
- [x] 4.4 **Regression guard** (same file, extend `:106-123`): an unchanged list with an analysis opens no dialog (`queryByRole("dialog")` is null) and goes to the layers.
  Mutant: `--file apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx --find 'if (farmsData && farmsSourcesRevision === uploadSourcesRevision) {' --replace 'if (false) {'`
- [x] 4.5 **Regression guard** (same file): a changed list with a validation and no analysis opens no dialog and parses.
  Mutant: `--file apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx --find 'if (territorialAnalysisResults) {' --replace 'if (true) {'`
- [x] 4.6 **Fix tripwire** (`PolygonsValidationUploadDataPageContent.test.tsx`; give the `Harness` an optional `territorialAnalysisResults` and a `setTerritorialAnalysisResults` spy): with an analysis, pressing "upload" opens a dialog with "Si validas de nuevo, se borra el análisis. ¿Continuar?" and doesn't call `generateFarmsData`; "Cancelar" closes it with nothing called; "Continuar" parses, validates and calls `setTerritorialAnalysisResults(null)`. Red before 2.1.
  Mutant: `--file apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx --find 'if (territorialAnalysisResults) {' --replace 'if (false) {'`
- [x] 4.7 **Regression guard** (same file): without an analysis, "upload" validates with no dialog (existing tests keep passing; add `expect(screen.queryByRole("dialog")).toBeNull()` to one).
  Mutant: `--file apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx --find 'if (territorialAnalysisResults) {' --replace 'if (true) {'`
- [x] 4.8 Run `pnpm exec vitest run src/components/page/polygonsValidation src/components/page/territorialAnalysis src/locales`, then `pnpm exec tsc --noEmit` and `pnpm run lint`.

## Must not

- Ask when no analysis exists, or when stage 2's list didn't change.
- Store any farm data in `sessionStorage` or `localStorage`.
- Bypass the generation and country checks of the parse and validation calls.
- Touch `docs/`.
