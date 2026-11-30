## Why

The UX audit of 2026-11-29 asks to offer "Quitar" for a farm in stage 1's two review modals:
- the geometry error modal (MB-26: "ofrecer Quitar o Corregir y volver a subir");
- the overlap modal (MB-32: "Agregar botón Quitar").

Today the only way to drop a farm after a validation is to go back to the upload list, delete its row
and validate everything again: the validation page has no remove action, and `DataContext` has no
per-farm removal. MB-32 also found the overlap modal's "Superficie superpuesta" header cut. The user
chose to remove in place: with a confirmation, without calling the API again.

## What Changes

- **"Quitar".** Both modals get "Quitar", with a confirmation dialog ("¿Quitar <ID>?"). Confirming:
  - drops the farm from the loaded farms and from the upload list, in the same position, so "Editar
    carga" still shows the list the farms came from;
  - drops its result and every inconsistency it is part of;
  - sets every other farm left with no inconsistency to `VALID`: a farm whose only problem was
    overlapping the removed one becomes "Listo", and a manual validation over that overlap only is no
    longer needed;
  - keeps every other farm's status;
  - when a territorial analysis exists, marks it outdated through `invalidateAnalysis`, as a changed
    layer does: its results are dropped and the layers page re-runs it with the remaining farms;
  - closes the modal and says "<ID> se quitó de la lista".
- **The pieces:** new pure helpers `withoutFarm` (validation results) and `withoutFarmRow` (upload
  sources), a hook `useRemoveFarm`, and a shared `RemoveFarmButton` with its confirmation.
- **Whole headers.** The review modals' table headers wrap instead of being cut.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `validation-results`: new requirements, so a farm can be removed from the results, and the review
  modals show their headers whole.

## Non-goals

- Calling `/polygons_validation` again after a removal. Overlaps are detected pair by pair, so
  dropping the removed farm's pairs leaves exactly what a new validation would return for the others.
- Undoing a removal. The confirmation is the safeguard, and the farm can be uploaded again.
- Removing several farms at once, or from the table's rows.
- "Validarlos ahora" on stage 2 (`ux2-14b-validate-left-out-link`).

## Impact

- Web only:
  - `utils/validationResults.ts` and `utils/uploadSources.ts`;
  - a new `hooks/useRemoveFarm.ts`;
  - a new `polygonsValidation/RemoveFarmButton.tsx`;
  - `GeometryInconsistencyModal.tsx`, `FarmOverlapsModal.tsx` and `BasePolygonModal.tsx`;
  - tests, and `locales/{es,en}/polygonValidation.json`.
- No API call, contract or stored-data change. The flow state still lives only in the browser's
  `DataContext`.
