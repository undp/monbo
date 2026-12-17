## Context

- **The flow state.** It lives in `DataContext` (`context/DataContext.tsx:51-120`): `farmsData`,
  `polygonsValidationResults`, `uploadSources`, `uploadSourcesRevision`, `farmsSourcesRevision`,
  `territorialAnalysisResults` and `invalidateAnalysis`. There is no per-farm removal: only
  `setFarmsData` (`:52`) and `resetAnalysis` (`:120-121`).
- **The upload list's revision.** `setUploadSources` bumps `uploadSourcesRevision` by one on every
  change (`DataContext.tsx:314-322`). `farmsSourcesRevision` records the revision the farms were
  parsed from: equal means "the list didn't change since" (`:116-118`).
- **`invalidateAnalysis`.** It clears the territorial results, resets the report's params and sets
  `analysisOutdated` (`DataContext.tsx:328-334`). The layers page re-runs an outdated analysis when
  it opens (`TerritorialAnalysisLayersPageContent.tsx:122-126`).
- **The upload list's rows.**
  - A source's listed rows come with their position among the rows it read: `sourceListedRows`
    (`utils/uploadSources.ts:326-331`).
  - `withoutRow(source, index)` removes one, or returns `null` when the source has none left
    (`:365-376`).
  - `collectUpload` sends every uploadable source's listed rows in list order (`:547-600`).
  - `/farms/parse` answers one farm per row, in order (`apps/api/app/modules/farms/helpers.py:6`:
    a list comprehension over the preprocessed farms).
- **Overlaps.** The API detects them pair by pair (`apps/api/app/modules/polygons_validation/helpers.py:14-51`),
  and each overlap inconsistency names its two farms. A farm is `NOT_VALID` only through
  inconsistencies. A manual validation flips `NOT_VALID` to `VALID_MANUALLY` with `withFarmStatus`
  (`utils/validationResults.ts:79-89`).
- **The modals.**
  - `FarmOverlapsModal` gets its `view` by ID from `ValidationResultsTable`
    (`ValidationResultsTable.tsx:258-263`), so a removed farm's view becomes `null` and the modal
    unmounts (`FarmOverlapsModal.tsx:72`).
  - `GeometryInconsistencyModal` is driven by `review.kind === "geometry"` with the inconsistency
    itself (`ValidationResultsTable.tsx:495-503`), so it must be closed explicitly.
  - Both render inside `BasePolygonModal`, whose table wrapper applies `FLOW_TABLE_COMPACT_SX`
    (`BasePolygonModal.tsx:104-115`). Its `th` is `whiteSpace: "nowrap"` and uppercase
    (`flowTable.ts:18-30`, `:60-64`).
- **The confirmation.** `ActionModal` (`reusable/Modals/ActionModal.tsx:22-47`) is the app's
  question-with-buttons dialog.

This change assumes `ux2-13-validation-feedback` has landed: the modals' new texts, "Corregir y volver
a subir" and the per-status actions.

## Goals / Non-Goals

**Goals:** remove one farm in place, exactly, with a confirmation (MB-26, MB-32), and keep the review
modals' headers whole (MB-32).

**Non-Goals:** see the proposal.

## Decisions

### 1. `withoutFarm` (utils/validationResults.ts)

```ts
/**
 * The results without a farm: its result and every inconsistency it is part of are dropped,
 * and a farm left with none is valid (overlaps are detected pair by pair, so this is what a new
 * validation would say). Every other status is kept, manual validations included.
 */
export const withoutFarm = (results: ValidateFarmsResponse, farmId: string): ValidateFarmsResponse => {
  const inconsistencies = results.inconsistencies.filter(({ farmIds }) => !farmIds.includes(farmId));
  const flagged = new Set(inconsistencies.flatMap(({ farmIds }) => farmIds));
  return {
    farmResults: results.farmResults
      .filter((result) => result.farmId !== farmId)
      .map((result) =>
        flagged.has(result.farmId) || result.status === FarmValidationStatus.VALID
          ? result
          : { ...result, status: FarmValidationStatus.VALID }
      ),
    inconsistencies,
  };
};
```

A `VALID_MANUALLY` farm that still overlaps another keeps its manual validation: the user saw that
overlap too.

### 2. `withoutFarmRow` (utils/uploadSources.ts)

```ts
/**
 * The list without the row a loaded farm came from, found by its position: the farms are the
 * listed rows in list order. Null when the list and the farms don't line up (the row's own ID,
 * when it has one, must be the farm's).
 */
export const withoutFarmRow = (sources: UploadSource[], farms: FarmData[], farmId: string): UploadSource[] | null => {
  const listed = sources.flatMap((source) =>
    sourceListedRows(source).map(({ row, index }) => ({ source, row, index }))
  );
  if (listed.length !== farms.length) return null;
  const position = farms.findIndex(({ id }) => id === farmId);
  const target = listed[position];
  if (!target) return null;
  const rowId = normalizeFarmId(target.row.id);
  if (rowId !== null && rowId !== farmId) return null;
  return sources.flatMap((item) =>
    item.key !== target.source.key ? [item] : (() => { const left = withoutRow(item, target.index); return left ? [left] : []; })()
  );
};
```

The coder may restructure the last expression. Its prescribed call is
`withoutRow(item, target.index)`. A farm without an ID in its file gets one from the API by position
or at random, which is why the position decides and the ID only checks.

### 3. `useRemoveFarm` (hooks/useRemoveFarm.ts)

```ts
export const useRemoveFarm = () => {
  const {
    farmsData, setFarmsData, setPolygonsValidationResults, uploadSources, setUploadSources,
    uploadSourcesRevision, farmsSourcesRevision, setFarmsSourcesRevision,
    territorialAnalysisResults, invalidateAnalysis,
  } = useContext(DataContext);
  return useCallback((farmId: string) => {
    if (farmsSourcesRevision === uploadSourcesRevision) {
      const left = withoutFarmRow(uploadSources, farmsData ?? [], farmId);
      if (left) {
        setUploadSources(left);
        setFarmsSourcesRevision(uploadSourcesRevision + 1);
      }
    }
    setFarmsData((prev) => prev?.filter(({ id }) => id !== farmId) ?? prev);
    setPolygonsValidationResults((prev) => (prev ? withoutFarm(prev, farmId) : prev));
    if (territorialAnalysisResults) invalidateAnalysis();
  }, [/* the values read */]);
};
```

`setUploadSources` adds exactly one to the revision, so `uploadSourcesRevision + 1` is the new one, and
the farms keep matching the list. Without that, "Editar carga" would treat the list as changed and
re-validate it.

- *Rejected: drop `analysisDraft` too.* It holds layer IDs and a subset choice, not farms.
- *Rejected: re-run `/polygons_validation`.* The user chose to remove in place, and pair-by-pair
  detection makes it exact.

### 4. `RemoveFarmButton` (components/page/polygonsValidation/RemoveFarmButton.tsx)

It takes `{ farmId: string; onRemoved: () => void }` and renders:
- an outlined button "Quitar", `color="error"`, named "Quitar {{id}}";
- an `ActionModal` with `tone="bad"`, title "¿Quitar {{id}}?" and description "Se quita de la lista
  y de los resultados. Sus superposiciones con otros polígonos dejan de contar."
- the modal's actions: "Cancelar" (`variant: "text"`) and "Quitar" (`variant: "contained"`,
  `color: "error"`, never the flow's blue, as MB-07 asks for destructive confirmations).

On confirm it calls `removeFarm(farmId)`, then
`openSnackbar({ message: "<id> se quitó de la lista", type: "info" })`, then `onRemoved()`.

The modals place it in their footer, left of their other buttons:
- `FarmOverlapsModal`: `<RemoveFarmButton farmId={farm.id} onRemoved={onClose} />`;
- `GeometryInconsistencyModal`: `farmId={row.data.farmIds[0]}` with `onRemoved={handleModalClose}`.

The new keys go under `polygonValidation:removeFarm`: `button`, `buttonFor`, `title`, `description`,
`confirm` and `done`, in es and en.

### 5. Whole headers

`BasePolygonModal`'s table wrapper adds `"& th.MuiTableCell-head": { whiteSpace: "normal" },` after
`...FLOW_TABLE_COMPACT_SX`. The class makes it win over `& th`'s `nowrap`. It applies to both review
modals. Cells keep their own `nowrap` where set, as the overlap area does
(`FarmOverlapsModal.tsx:120-123`).

## Data shape / API contract / cross-stack wiring

N/A. No request or response changes. The only data touched is the browser's flow state
(`DataContext`), which keeps its shape.

## Signal tracing

N/A. `analysisOutdated` already exists, and this change sets it through the existing
`invalidateAnalysis`, whose consumer (the layers page's re-run) is unchanged.

## Failure modes

- **The list changed since the farms were loaded.** The revisions differ, `withoutFarmRow` is not
  called, and the list keeps its own change. Tested.
- **The list and the farms don't line up** (a source re-read since, an unexpected API order).
  `withoutFarmRow` returns `null`, and only the farms and results change. Tested. "Editar carga" then
  shows the row, and re-uploading brings the farm back, which is the safe direction.
- **Removing the last farm.** `farmsData` becomes `[]` and the tabs read 0. The page's empty states
  apply.
- **A manual validation whose only overlap is removed.** The farm becomes `VALID`, so a later
  re-validation has nothing to restore. Its overlap is gone.

## Risks / Trade-offs

- [Removing can't be undone] → A confirmation names the farm, and the file still has it.
- [Two removals in a row within one render] → Each call reads the revisions from the last render.
  Mitigation: the confirmation closes the modal, so a second removal comes after a re-render.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/utils/validationResults.ts` | Manual validations are reconciled by geometry on the next validation; the tabs partition by status. | 07b912f, d2ce848; `validationResults.ts:149-209`. |
| `apps/web/src/utils/uploadSources.ts` | Deleted rows are positions among the rows read, and a deleted row's problems must leave its file's errors. | 5a36d99, 8cf336d; `uploadSources.ts:326-376`; spec `farm-upload` "Deleting a row drops its problems". |
| `apps/web/src/hooks/useRemoveFarm.ts` (new) | The revision pair decides whether "Editar carga" re-parses. | `DataContext.tsx:116-118`, `:314-326`; spec `farm-upload` "Confirming the list keeps the results that still describe it". |
| `apps/web/src/components/page/polygonsValidation/RemoveFarmButton.tsx` (new) | A destructive confirmation in blue (MB-07). | Audit MB-07; `RestartAnalysisModal.tsx` uses the theme's blue `contained`. |
| `apps/web/src/components/page/polygonsValidation/FarmOverlapsModal.tsx` | It closes itself when its view goes `null`; its snackbar texts are tested. | d2ce848; `ValidationResultsTable.test.tsx:274-306`. |
| `apps/web/src/components/page/polygonsValidation/GeometryInconsistencyModal.tsx` | Driven by a stored inconsistency: it must be closed after a removal. | `ValidationResultsTable.tsx:495-503`. |
| `apps/web/src/components/page/polygonsValidation/BasePolygonModal.tsx` | Shared by the detail, overlap and geometry modals. | 0744cb0; `BasePolygonModal.tsx:104-115`. |
| `apps/web/src/locales/{es,en}/polygonValidation.json` | Parity and used-keys tests. | `src/locales/locales.test.ts`, `src/locales/usedKeys.test.ts`. |
| `ValidationResultsTable.test.tsx` | Its harness keeps `farmsData` as a constant, so a removal there would not show. | `ValidationResultsTable.test.tsx:99-127` (the `Harness`). |
