Groups 1–5 are mutually disjoint in files. Groups 3, 4 and 5 read the keys group 1 adds and the
helpers group 2 adds. Mutant commands run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`. Each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use the
equivalent single-site edit and record it in your report.

Tests are written first. A **fix tripwire** must be observed red against the pre-change tree. A
**regression guard** is green before the change and goes red under its mutant after it. Web tests
mock `@/api/*` and `@/components/reusable/Map`, never `fetch` or Google Maps.

## 1. Texts

Files: apps/web/src/locales/es/polygonValidation.json, apps/web/src/locales/en/polygonValidation.json

- [x] 1.1 Add, in both locales, the `validationDone.*` keys of design.md Decision 1. Also add:
      - `results.status.selfIntersectionAt` and `results.status.errorAt` (Decision 2);
      - `geometryInconsistencyModal.fixAndUpload`: "Corregir y volver a subir" / "Fix and upload
        again";
      - `results.actions.*` and `results.actionsFor.*` (Decision 4).

      Then remove `inconsistentPolygonsFound`, `results.review` and `results.reviewFarm` from both
      locales, once groups 3–5 no longer read them. `grep -rn "inconsistentPolygonsFound\|results:review"
      apps/web/src` must return nothing.

## 2. One count, and geometry errors in words

Files: apps/web/src/utils/validationResults.ts, apps/web/src/utils/validationResults.test.ts, apps/web/src/utils/geometryErrors.ts, apps/web/src/utils/geometryErrors.test.ts

- [x] 2.1 Fix tripwire (red pre-change: not exported), in `validationResults.test.ts`: `countByTab`
      over the views of 4 farms counts each farm once:
      - A overlaps B and C, and has no geometry error;
      - N is `VALID`;
      - D is `VALID_MANUALLY`.

      Expect `{ valid: 2, inconsistent: 3 }`. Mutant:
      `--file apps/web/src/utils/validationResults.ts --find 'counts[validationTabOf(view)] += 1;' --replace 'counts.valid += 1;' --test apps/web/src/utils/validationResults.test.ts`.
- [x] 2.2 Fix tripwire (red pre-change: the file doesn't exist), new `geometryErrors.test.ts`,
      `geometryErrorPoint`:
      - "Self-intersection[-76.35 -0.25]" → `{ lat: -0.25, lng: -76.35 }`;
      - "Ring Self-intersection[1e-3 2]" → `{ lat: 2, lng: 0.001 }`;
      - "Too few points" → `null`;
      - "Self-intersection[500 -0.25]" → `null`;
      - an `empty_polygon` inconsistency (`data: null`) → `null`.

      Mutants (each alone):
      `--file apps/web/src/utils/geometryErrors.ts --find 'return { lat: y, lng: x };' --replace 'return { lat: x, lng: y };' --test apps/web/src/utils/geometryErrors.test.ts`;
      `--file apps/web/src/utils/geometryErrors.ts --find 'Math.abs(x) > 180' --replace 'Math.abs(x) > 1000' --test apps/web/src/utils/geometryErrors.test.ts`;
      `--file apps/web/src/utils/geometryErrors.ts --find 'if (inconsistency.type === "empty_polygon") return null;' --replace '' --test apps/web/src/utils/geometryErrors.test.ts`.
      Also `errorPointRadius` (fix tripwire, same file):
      - a square farm from (0, 0) to (0.01, 0.01) gives about 52 m (±1);
      - a 1 m square gives 3;
      - a point farm gives 3.

      Mutant:
      `--file apps/web/src/utils/geometryErrors.ts --find 'Math.max(3,' --replace 'Math.max(0,' --test apps/web/src/utils/geometryErrors.test.ts`.
- [x] 2.3 Fix tripwire (same file), `geometryErrorDetail` with `createTestI18n("es")`:
      - "Self-intersection[-76.35 -0.25]" reads "Los bordes se cruzan en lat. -0,25; long. -76,35.";
      - "Hole lies outside shell[1 2]" reads "Un hueco queda fuera del polígono. Revisa el punto lat. 2;
        long. 1." (the short text, ". ", then `errorAt`);
      - "Too few points" reads "El polígono tiene menos de 3 vértices".

      Mutant:
      `--file apps/web/src/utils/geometryErrors.ts --find 'formatNumber(point.lat, 5, language)' --replace 'formatNumber(point.lng, 5, language)' --test apps/web/src/utils/geometryErrors.test.ts`.
      Regression guard (same file), `geometryErrorText`. It keeps today's four texts:
      - self-intersection;
      - too few points;
      - hole outside;
      - "La geometría no es válida" for "Something else[0 0]".

      Plus "El polígono no tiene vértices" for `empty_polygon`. Mutant:
      `--file apps/web/src/utils/geometryErrors.ts --find 'reason.startsWith("too few points")' --replace 'reason.startsWith("xx")' --test apps/web/src/utils/geometryErrors.test.ts`.
- [x] 2.4 Implement `countByTab` (Decision 1) and `utils/geometryErrors.ts` (Decision 2, with
      `geometryErrorText` moved out of `ValidationResultsTable.tsx`).

## 3. One notice per validation

Files: apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx, apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx

- [x] 3.1 In the test, wrap the `Harness` in `SnackbarContext.Provider` with an `openSnackbar` spy,
      reset in `beforeEach`. Then a fix tripwire (red pre-change), new case "sums up the validation in one notice, counting
      farms".
      - `generateFarmsData` resolves farms A, B, C and N.
      - `validatePolygons` resolves A, B and C `NOT_VALID`, N `VALID`, with `overlap("A","B")` and
        `overlap("A","C")`.
      - After `upload()`, `openSnackbar` was called with `{ message: "Validación lista: 1 listo,
        3 por revisar", type: "warning" }`.
      - It was never called with "Datos analizados correctamente", nor with a message matching
        `/Se encontr/`.

      Mutant:
      `--file apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx --find '{ count: counts.inconsistent }' --replace '{ count: counts.inconsistent + 1 }' --test apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx`.
- [x] 3.2 Fix tripwire (red pre-change), new case "says the validation is done when nothing needs a
      review".
      - Every farm is `VALID` with no inconsistencies.
      - `openSnackbar` was called once with `{ message: "Validación lista: 3 listos", type: "success" }`.

      Mutant:
      `--file apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx --find 'counts.inconsistent === 0' --replace 'counts.inconsistent < 0' --test apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx`.
- [x] 3.3 Regression guard (green pre-change), new case: in the upload of 3.2, A was validated
      manually over B before (the harness's `BEFORE`) and now also overlaps C. `openSnackbar` was
      called with the `manualValidationsDropped` warning ("Se quitó 1 validación manual: …"). Mutant:
      `--file apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx --find 'if (dropped > 0)' --replace 'if (dropped > 1)' --test apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx`.
- [x] 3.4 Implement Decision 1 in `performValidationAnalysis`. Every existing case of the file stays
      green.

## 4. One action per status

Files: apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx, apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx

- [x] 4.1 Fix tripwire (red pre-change), new case "names each status's action".
      - In the inconsistent tab:
        - CO-003's row holds the button "Validar manualmente CO-003", reading "Validar manualmente";
        - CO-005's row holds "Ver el error de CO-005", reading "Ver error".
      - In the valid tab, CO-001's row has no button.

      Mutant:
      `--file apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx --find '"polygonValidation:results:actions:seeError"' --replace '"polygonValidation:results:actions:validateManually"' --test apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx`.
- [x] 4.2 Fix tripwire (red pre-change), new case "undoes a manual validation from its row".
      - Start from `RESULTS` with CO-007 `VALID_MANUALLY`, and open the valid tab.
      - Press "Deshacer la validación manual de CO-007".
      - CO-007 leaves the valid tab.
      - `openSnackbar` was last called with `{ message: "CO-007 volvió a Polígonos inconsistentes",
        type: "info" }`.

      Mutant:
      `--file apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx --find 'withFarmStatus(prev, view.farm.id, FarmValidationStatus.NOT_VALID)' --replace 'withFarmStatus(prev, view.farm.id, FarmValidationStatus.VALID_MANUALLY)' --test apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx`.
- [x] 4.3 Regression guard: "opens on the inconsistent tab, with the count of each tab" stays green
      ("Polígonos válidos (2)", "Polígonos inconsistentes (5)"). Mutant:
      `--file apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx --find 'const counts = countByTab(views);' --replace 'const counts = { valid: 0, inconsistent: 0 };' --test apps/web/src/components/page/polygonsValidation/ValidationResultsTable.test.tsx`.
- [x] 4.4 Update the existing cases that name "Revisar":
      - `:238` becomes a query for no button in CO-001's row;
      - `:279` becomes "Validar manualmente CO-006";
      - `:310` becomes "Ver el error de CO-005".

      Their other assertions stay. Then implement Decision 4, `countByTab` for the tabs, and
      `geometryErrorText` from `utils/geometryErrors`.

## 5. The geometry error modal

Files: apps/web/src/components/page/polygonsValidation/GeometryInconsistencyModal.tsx, apps/web/src/components/page/polygonsValidation/GeometryInconsistencyModal.test.tsx

- [x] 5.1 New `GeometryInconsistencyModal.test.tsx`.
      - Mock `@/components/reusable/Map` as a `div` that writes `JSON.stringify(props.objects)` into
        `data-objects`.
      - Render the modal open in `es` inside `DataContext` (`makeDataContext`):
        - farm CO-009 is a polygon with parts;
        - the row is `{ cells: {}, data: { type: "invalid_geometry", farmIds: ["CO-009"], data: {
          reason: "Self-intersection[-76.35 -0.25]" } } }`;
        - `uploadSources` holds one manual source.

      First case, a fix tripwire (red pre-change), "explains the error with its place, and keeps GEOS's text
      in a closed disclosure":
      - "Los bordes se cruzan en lat. -0,25; long. -76,35." is shown;
      - `screen.getByText(/Self-intersection/).closest("details")` is not null;
      - that `details` has no `open` attribute;
      - its `summary` reads "Mensaje del sistema".

      Mutant:
      `--file apps/web/src/components/page/polygonsValidation/GeometryInconsistencyModal.tsx --find '<Box component="details">' --replace '<Box component="div">' --test apps/web/src/components/page/polygonsValidation/GeometryInconsistencyModal.test.tsx`.
- [x] 5.2 Fix tripwire (red pre-change), "marks the error's place on the map": the map's objects
      include one with `id` "error-point", `type` "circle" and `center` `{ lat: -0.25, lng: -76.35 }`.
      Mutant:
      `--file apps/web/src/components/page/polygonsValidation/GeometryInconsistencyModal.tsx --find 'center: point,' --replace 'center: { lat: point.lng, lng: point.lat },' --test apps/web/src/components/page/polygonsValidation/GeometryInconsistencyModal.test.tsx`.
- [x] 5.3 Fix tripwire (red pre-change), "goes back to the upload list to fix the file":
      - "Corregir y volver a subir" calls `router.push("/polygons-validation/upload-data")`;
      - with `uploadSources: []` and `farmsSourcesRevision: null` the button is absent.

      Mutant:
      `--file apps/web/src/components/page/polygonsValidation/GeometryInconsistencyModal.tsx --find 'localizedPath("/polygons-validation/upload-data", i18n.language)' --replace 'localizedPath("/", i18n.language)' --test apps/web/src/components/page/polygonsValidation/GeometryInconsistencyModal.test.tsx`.
- [x] 5.4 Regression guard, "explains an empty polygon without a place nor a manual validation":
      - the row is `empty_polygon`, with `data: null`, for a farm with `details: null`;
      - the modal shows "El polígono no tiene vértices";
      - it has no checkbox;
      - no map object has `id` "error-point".

      Mutant: the 2.2 `empty_polygon` mutant, with
      `--test apps/web/src/components/page/polygonsValidation/GeometryInconsistencyModal.test.tsx`.
- [x] 5.5 Implement Decision 3. Export `generateMapObjects` only if a test needs it. The tests above
      read the mocked map's props.

## 6. Manual check (handed to the orchestrator)

Files: (none expected)

- [ ] 6.1 Not automatable (Google Maps doesn't run in jsdom). After this change's commit, the
      orchestrator opens a validation of `regression_farms.xlsx` with `pnpm dev`:
      - F10's (self-crossing) "Ver error" shows the red disc where the edges cross, at the modal's
        zoom;
      - a single notice appears after the validation.

      It records the result in the PR.

## 7. Checks

Files: (none expected)

- [ ] 7.1 From `apps/web`, these pass, the locales' parity and used-keys tests included:
      - `pnpm exec tsc --noEmit`
      - `pnpm run lint`
      - `pnpm test`

      Then `openspec validate ux2-13-validation-feedback --strict` passes.
