## Why

Three of the UX audit's high-priority items (2026-11-29) are about stage 1's feedback, which "afecta
la confianza en el reporte":
- **MB-24:** the toast counted 5 inconsistent polygons while the summary said 4. It sums the entries
  of `inconsistencies`, not farms.
- **MB-25:** two toasts show at once, "Datos analizados correctamente" and the inconsistency warning.
- **MB-26:** the geometry error modal prints GEOS's English text, "Self-intersection[-76.35 -0.25]",
  without saying where the problem is or what to do.

MB-28 adds that the same "Revisar" serves an overlap, a geometry error and a manual validation.

## What Changes

- **One toast per validation (MB-24, MB-25).**
  - It is computed from the same farm views and tab split as the page (`countByTab`).
  - With nothing to review it is a success: "Validación lista: 10 listos".
  - Otherwise it is a warning: "Validación lista: 6 listos, 4 por revisar".
  - It replaces "Datos analizados correctamente" and "Se encontraron N polígonos inconsistentes" on
    stage 1.
  - The warning about manual validations that were dropped stays a separate toast.
- **Geometry errors in words, with their place (MB-26).**
  - `geometryErrorText` moves to `utils/geometryErrors.ts`, next to a parser of GEOS's `[x y]`
    location.
  - The geometry error modal says the problem with its location, for example "Los bordes se cruzan
    en lat. -0,25; long. -76,35.".
  - It marks that point on the map with a red disc (a circle object sized to the farm, so it shows at
    the zoom the modal fits).
  - It keeps GEOS's text only inside a closed "Mensaje del sistema" disclosure.
  - It offers "Corregir y volver a subir", which goes back to the stage 1 upload list.
- **One action per status (MB-28).**
  - "Validar manualmente" on an overlap opens its overlaps.
  - "Ver error" on a geometry error opens its explanation.
  - "Deshacer" on a farm validated manually undoes the validation from the row, with the existing
    "volvió a Polígonos inconsistentes" notice.
  - "Listo" offers nothing.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `validation-results`: the status's action depends on the status; the geometry error modal locates
  the error and links back to the upload; one notice sums up a validation.

## Non-goals

- "Quitar" in the modals (`ux2-14-validation-remove-farm`) and "Validarlos ahora" on stage 2
  (`ux2-14b-validate-left-out-link`).
- Out-of-coverage or border-crossing warnings (MB-27): out of PR #208, a follow-up.
- Translating every GEOS message: unknown reasons keep the generic "La geometría no es válida".
- The summary cards' double count of a farm with both an overlap and a geometry error. It is
  documented in "The summary cards inform" and unchanged.
- Stage 2's "Datos analizados correctamente" (`TerritorialAnalysisLayersPageContent.tsx`).
- The map's base and colors (MB-06/51, a later change).

## Impact

- Web only: `utils/validationResults.ts`, a new `utils/geometryErrors.ts`,
  `polygonsValidation/{PolygonsValidationUploadDataPageContent,ValidationResultsTable,GeometryInconsistencyModal}.tsx`,
  their tests and `locales/{es,en}/polygonValidation.json`.
- No API change: the reason stays `InvalidGeometryInconsistencyData.reason: str`.
