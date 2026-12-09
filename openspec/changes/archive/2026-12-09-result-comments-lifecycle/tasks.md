## 1. Discard on a new analysis

Files: apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx, apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

- [x] 1.1 Add the `territorialAnalysis:uploadDataPage.discardComments.*` keys of design D4 to both
  locales.
- [x] 1.2 Gate `onAnalyze` on `commentCount > 0` and render the warning `ActionModal` (design D1).
- [x] 1.3 Clear the comments in the draft branch of `performAnalysis` (design D2).
- [x] 1.4 Tests in `TerritorialAnalysisLayersPageContent.test.tsx`: with 3 comments, "Analizar"
  opens the warning with "Hay 3 polígonos con comentario" and sends no request; "Cancelar" closes
  it with no request and no `setResultComments` call; "Analizar y descartar" sends the request and,
  on success, calls `setResultComments({})`; a failing request does not; without comments
  "Analizar" sends the request at once (no dialog); "recalculates an outdated analysis on opening"
  (`:343`) also asserts `setResultComments` was not called. Tripwires:
  - fix: `falsify.mjs --file apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx --find "commentCount > 0 ?" --replace "false ?" --test apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx`
  - fix: `falsify.mjs --file apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx --find "setResultComments({});" --replace "" --test apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx`
  - fix (recalculation keeps them): `falsify.mjs --file apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx --find "if (mode === \"draft\") {" --replace "if (true) {" --test apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx`

## 2. New farms

Files: apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.test.tsx, apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx, apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx

Disjoint from groups 1 and 3.

- [x] 2.1 Add `setResultComments({});` next to `setTerritorialAnalysisResults(null)` in both
  upload pages (design D3).
- [x] 2.2 Tests: "drops the results of the earlier farms when the list changed"
  (`TerritorialAnalysisUploadDataPageContent.test.tsx:81`) and "shows no earlier results on the new
  farms when the validation fails…" (`PolygonsValidationUploadDataPageContent.test.tsx:202`) also
  assert `setResultComments` was called with `{}`; "keeps the farms and their results when the
  list didn't change" (`TerritorialAnalysisUploadDataPageContent.test.tsx:105`) asserts it was
  not. Tripwires (fix):
  - `falsify.mjs --file apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx --find "setResultComments({});" --replace "" --test apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.test.tsx`
  - `falsify.mjs --file apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx --find "setResultComments({});" --replace "" --test apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx`

## 3. Removing a farm

Files: apps/web/src/hooks/useRemoveFarm.ts, apps/web/src/hooks/useRemoveFarm.test.tsx, apps/web/src/components/page/polygonsValidation/RemoveFarmButton.tsx, apps/web/src/components/page/polygonsValidation/RemoveFarmButton.test.tsx, apps/web/src/locales/es/polygonValidation.json, apps/web/src/locales/en/polygonValidation.json

Disjoint from groups 1 and 2.

- [x] 3.1 Add `polygonValidation:removeFarm.commentDiscarded` to both locales (design D4).
- [x] 3.2 `useRemoveFarm` drops the farm's comment with `withoutComment` (design D3).
- [x] 3.3 `RemoveFarmButton` appends the sentence when `resultComments[farmId]` is set (design D3).
- [x] 3.4 Test in `useRemoveFarm.test.tsx`: removing F2 calls `setResultComments` with an updater
  that turns `{ F1: "a", F2: "b" }` into `{ F1: "a" }` (use the file's `applied` helper). Tripwire
  (fix):
  - `falsify.mjs --file apps/web/src/hooks/useRemoveFarm.ts --find "setResultComments((prev) => withoutComment(prev, farmId));" --replace "" --test apps/web/src/hooks/useRemoveFarm.test.tsx`
- [x] 3.5 New test `RemoveFarmButton.test.tsx` (render under `DataContext.Provider` with
  `makeDataContext`): with a comment on the farm, the confirmation ends with "También se descarta
  su comentario."; without one it doesn't; "Cancelar" calls nothing; confirming calls
  `onRemoved`. Tripwire (fix):
  - `falsify.mjs --file apps/web/src/components/page/polygonsValidation/RemoveFarmButton.tsx --find "resultComments[farmId]" --replace "undefined" --test apps/web/src/components/page/polygonsValidation/RemoveFarmButton.test.tsx`

## 4. Close

Files: openspec/changes/result-comments-lifecycle/**

- [x] 4.1 `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm exec vitest run` on the touched test
  files plus `src/locales/locales.test.ts`, from `apps/web`.
- [x] 4.2 Archive the change and commit it in one commit.
