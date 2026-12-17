Groups 1–4 are mutually disjoint in files. Group 3 uses group 1's helpers, and group 4 uses group 3's
hook and button. Mutant commands run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`. Each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use the
equivalent single-site edit and record it in your report.

Tests are written first. A **fix tripwire** must be observed red against the pre-change tree. A
**regression guard** is green before the change and goes red under its mutant after it. Web tests
mock `@/api/*` and `@/components/reusable/Map`, never `fetch` or Google Maps.

## 1. Pure helpers

Files: apps/web/src/utils/validationResults.ts, apps/web/src/utils/validationResults.test.ts, apps/web/src/utils/uploadSources.ts, apps/web/src/utils/uploadSources.test.ts

- [x] 1.1 Fix tripwire (red pre-change: not exported), `withoutFarm` in `validationResults.test.ts`.
      The results:
      - A overlaps B, A overlaps C, C overlaps D;
      - E has an `invalid_geometry`;
      - B is `VALID_MANUALLY`;
      - A, C, D and E are `NOT_VALID`.

      After removing A:
      - A's result is gone;
      - B is `VALID`;
      - C and D stay `NOT_VALID`;
      - E stays `NOT_VALID`;
      - the inconsistencies are `overlap(C, D)` and E's error.

      Mutant:
      `--file apps/web/src/utils/validationResults.ts --find 'flagged.has(result.farmId) ||' --replace '' --test apps/web/src/utils/validationResults.test.ts`.
- [x] 1.2 Fix tripwire (same file): a `VALID_MANUALLY` farm that still overlaps another after the
      removal keeps `VALID_MANUALLY`. Mutant:
      `--file apps/web/src/utils/validationResults.ts --find 'flagged.has(result.farmId) || result.status === FarmValidationStatus.VALID' --replace 'result.status === FarmValidationStatus.VALID' --test apps/web/src/utils/validationResults.test.ts`.
- [x] 1.3 Fix tripwire (red pre-change: not exported), `withoutFarmRow` in `uploadSources.test.ts`.
      Build the sources with the file's existing helpers or plain objects: an Excel source of rows
      F1, F2 and F3, and a manual source F4. Cases:
      - removing F2 leaves the Excel with `removedRows` `[1]`;
      - removing F4 drops the manual source;
      - farms of a different count return `null`;
      - a farm whose position holds a row with another ID returns `null`.

      Mutants (each alone):
      `--file apps/web/src/utils/uploadSources.ts --find 'if (listed.length !== farms.length) return null;' --replace '' --test apps/web/src/utils/uploadSources.test.ts`;
      `--file apps/web/src/utils/uploadSources.ts --find 'withoutRow(item, target.index)' --replace 'withoutRow(item, 0)' --test apps/web/src/utils/uploadSources.test.ts`.
- [x] 1.4 Implement `withoutFarm` and `withoutFarmRow` (design.md Decisions 1 and 2).

## 2. Texts

Files: apps/web/src/locales/es/polygonValidation.json, apps/web/src/locales/en/polygonValidation.json

- [x] 2.1 Add `removeFarm.{button,buttonFor,title,description,confirm,done}` to both locales.
      - es: "Quitar", "Quitar {{id}}", "¿Quitar {{id}}?", the description of Decision 4, "Quitar",
        "{{id}} se quitó de la lista".
      - en: "Remove", "Remove {{id}}", "Remove {{id}}?", "It leaves the list and the results. Its
        overlaps with other polygons no longer count.", "Remove", "{{id}} was removed from the list".

## 3. The hook and the button

Files: apps/web/src/hooks/useRemoveFarm.ts, apps/web/src/hooks/useRemoveFarm.test.tsx, apps/web/src/components/page/polygonsValidation/RemoveFarmButton.tsx

- [x] 3.1 Fix tripwire (red pre-change: the hook doesn't exist), new `useRemoveFarm.test.tsx`.
      - Use `renderHook` with a `DataContext.Provider` from `makeDataContext`:
        - `farmsData` F1–F3 parsed from one Excel source;
        - `uploadSourcesRevision` and `farmsSourcesRevision` both 7;
        - every setter a `vi.fn()`;
        - `territorialAnalysisResults` set.
      - Call the hook's function with "F2". Then:
        - `setUploadSources` got the list without F2's row;
        - `setFarmsSourcesRevision` got 8;
        - the updater given to `setFarmsData`, applied to the farms, leaves F1 and F3;
        - the one given to `setPolygonsValidationResults` drops F2;
        - `invalidateAnalysis` was called.

      Mutants (each alone):
      `--file apps/web/src/hooks/useRemoveFarm.ts --find 'setFarmsSourcesRevision(uploadSourcesRevision + 1)' --replace 'setFarmsSourcesRevision(uploadSourcesRevision)' --test apps/web/src/hooks/useRemoveFarm.test.tsx`;
      `--file apps/web/src/hooks/useRemoveFarm.ts --find 'if (territorialAnalysisResults) invalidateAnalysis();' --replace '' --test apps/web/src/hooks/useRemoveFarm.test.tsx`.
- [x] 3.2 Fix tripwire (same file):
      - with `farmsSourcesRevision` 6 (the list changed since), `setUploadSources` and
        `setFarmsSourcesRevision` are not called, and the farms and results updaters still are;
      - with `territorialAnalysisResults: null`, `invalidateAnalysis` is not called.

      Mutant:
      `--file apps/web/src/hooks/useRemoveFarm.ts --find 'if (farmsSourcesRevision === uploadSourcesRevision) {' --replace 'if (true) {' --test apps/web/src/hooks/useRemoveFarm.test.tsx`.
- [x] 3.3 Implement `useRemoveFarm` (Decision 3) and `RemoveFarmButton` (Decision 4). The button is
      exercised through the modals in group 4.

## 4. "Quitar" in the review modals, and whole headers

Files: apps/web/src/components/page/polygonsValidation/FarmOverlapsModal.tsx, apps/web/src/components/page/polygonsValidation/GeometryInconsistencyModal.tsx, apps/web/src/components/page/polygonsValidation/BasePolygonModal.tsx, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx

- [x] 4.1 In `ValidationResultsTable.test.tsx`, make the `Harness` keep `farmsData` in state and pass
      `setFarmsData`, as it already does for the results. Add a `territorialAnalysisResults: null`
      default. Every existing case stays green.
- [x] 4.2 Fix tripwire (red pre-change: no "Quitar"), new case "removes a farm from its overlap
      review, and its neighbour keeps its other overlap".
      1. Press "Validar manualmente CO-003", then "Quitar CO-003" in the dialog.
      2. In the confirmation "¿Quitar CO-003?", press "Quitar".
      3. The confirmation and the overlap modal are closed.
      4. `findRow("CO-003")` is undefined.
      5. CO-006 reads "Se superpone con CO-007".
      6. The inconsistent tab reads "Polígonos inconsistentes (4)".
      7. `openSnackbar` was called with `{ message: "CO-003 se quitó de la lista", type: "info" }`.

      Mutant:
      `--file apps/web/src/components/page/polygonsValidation/FarmOverlapsModal.tsx --find '<RemoveFarmButton farmId={farm.id} onRemoved={onClose} />' --replace '' --test apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx`.
- [x] 4.3 Fix tripwire (red pre-change), new case "removes a farm from its geometry error, and cancelling
      keeps it".
      1. Press "Ver el error de CO-005", then "Quitar CO-005", then "Cancelar".
      2. CO-005 is still listed.
      3. Repeat and confirm with "Quitar": CO-005 is gone, and the geometry modal is closed.

      Mutant:
      `--file apps/web/src/components/page/polygonsValidation/GeometryInconsistencyModal.tsx --find 'onRemoved={handleModalClose}' --replace 'onRemoved={() => undefined}' --test apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx`.
- [x] 4.4 Fix tripwire (red pre-change: `nowrap`), new case "shows the overlap modal's headers
      whole": in CO-006's overlap modal, the column header "Superficie superpuesta" has computed
      `white-space` `normal`. Mutant:
      `--file apps/web/src/components/page/polygonsValidation/BasePolygonModal.tsx --find '"& th.MuiTableCell-head": { whiteSpace: "normal" },' --replace '' --test apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx`.
- [x] 4.5 Regression guard: "validates a farm with two neighbours from its review, which moves it to
      the valid tab" stays green with the harness of 4.1. Mutant:
      `--file apps/web/src/components/page/polygonsValidation/FarmOverlapsModal.tsx --find 'control={<Checkbox checked={validated} onChange={toggle} />}' --replace 'control={<Checkbox checked={validated} />}' --test apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx`.
- [x] 4.6 Implement the footers of Decision 4 in both modals, and Decision 5 in `BasePolygonModal`.

## 5. Checks

Files: (none expected)

- [ ] 5.1 From `apps/web`, these pass, the locales' parity and used-keys tests included:
      - `pnpm exec tsc --noEmit`
      - `pnpm run lint`
      - `pnpm test`

      Then `openspec validate ux2-14-validation-remove-farm --strict` passes.
