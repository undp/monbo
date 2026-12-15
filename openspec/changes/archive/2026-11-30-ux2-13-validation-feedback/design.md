## Context

- **The toasts.** `PolygonsValidationUploadDataPageContent.performValidationAnalysis`
  (`PolygonsValidationUploadDataPageContent.tsx:55-107`):
  - reconciles the earlier manual validations (`:62-66`);
  - stores the results and goes to `/polygons-validation` (`:67-68`);
  - then opens up to three toasts:
    - success, "Datos analizados correctamente" (`:69-72`);
    - a warning, when manual validations were dropped (`:73-79`);
    - a warning, "Se encontraron N polígonos inconsistentes" (`:81-94`).

  The last count is `sum(response.inconsistencies.map(({ farmIds }) => farmIds.length))`
  (`:81-83`). It counts entries: a pair overlap adds 2, a farm overlapping three others adds 3, and a
  farm validated manually again by the reconciliation still counts. The page's tabs count farms with
  `validationTabOf` (`ValidationResultsTable.tsx:240-244`, `utils/validationResults.ts:232-234`).
- **The status cell.** `StatusCell` (`ValidationResultsTable.tsx:117-179`) shows "Revisar"
  (`polygonValidation:results:review`, aria-label `reviewFarm`) for every kind but `ready`. The
  column decides what it opens: the geometry modal for `geometryError`, the overlaps modal otherwise
  (`:364-378`).
- **The geometry error text.** `geometryErrorText` (`ValidationResultsTable.tsx:50-65`) turns GEOS's
  reason into words by prefix:
  - `self-intersection`, `too few points` and `hole lies outside shell`;
  - else "La geometría no es válida";
  - plus `empty_polygon`.

  It is file-private.
- **The geometry modal.** `GeometryInconsistencyModal` (`GeometryInconsistencyModal.tsx:220-314`):
  - prints the raw reason after "Mensaje del sistema:" (`:305-310`);
  - draws the farm with `multipleObjectsMapColors` and `showPoints` (`generateMapObjects`, `:184-212`);
  - has only "Cerrar" in its footer (`:284-288`).
- **The reason's origin.** The API builds it with shapely's `explain_validity`
  (`apps/api/app/modules/polygons_validation/helpers.py:170-173`; model field `reason: str`). GEOS
  appends the location as `[x y]`, longitude first, as the audit's "Self-intersection[-76.35 -0.25]"
  shows.
- **Map objects.** `reusable/Map` draws circle and polygon objects (`Map.tsx:29-46`). A circle's fill is
  0.2 opaque when `fill` is set (`Map.tsx:279`, via `generateCircle`).
- **The way back to the upload.** "Agregar más polígonos" goes to the upload list only when the farms
  came from the flow's list: `uploadSources.length > 0 || farmsSourcesRevision !== null`
  (`ValidationResultsTable.tsx:391-405`).

## Goals / Non-Goals

**Goals:** MB-24, MB-25, MB-26 (text, place, way out) and MB-28.

**Non-Goals:** see the proposal. "Quitar" is wired in `ux2-14`.

## Decisions

### 1. One count for the page and the toast

`utils/validationResults.ts` gets:

```ts
/** How many farms each tab holds: what the tabs and the validation's notice say. */
export const countByTab = (views: FarmValidationView[]): Record<ValidationTab, number> => {
  const counts: Record<ValidationTab, number> = { valid: 0, inconsistent: 0 };
  views.forEach((view) => {
    counts[validationTabOf(view)] += 1;
  });
  return counts;
};
```

Two callers use it:
- `ValidationResultsTable` replaces its inline `counts` (`:240-244`) with
  `countByTab(views)`.
- `performValidationAnalysis` calls `countByTab(farmValidationViews(data, response))` on the
  reconciled `response`. It opens **one** notice, then the dropped-validations warning when
  `dropped > 0`:

```ts
const ready = t("polygonValidation:validationDone.readyCount", { count: counts.valid });
openSnackbar(
  counts.inconsistent === 0
    ? { message: t("polygonValidation:validationDone.allReady", { ready }), type: "success" }
    : {
        message: t("polygonValidation:validationDone.someToReview", {
          ready,
          review: t("polygonValidation:validationDone.reviewCount", { count: counts.inconsistent }),
        }),
        type: "warning",
      }
);
```

The keys, es / en:

| Key | es | en |
|---|---|---|
| `validationDone.allReady` | "Validación lista: {{ready}}" | "Validation done: {{ready}}" |
| `validationDone.someToReview` | "Validación lista: {{ready}}, {{review}}" | "Validation done: {{ready}}, {{review}}" |
| `validationDone.readyCount_one` / `_other` | "{{count}} listo" / "{{count}} listos" | "{{count}} ready" |
| `validationDone.reviewCount_one` / `_other` | "{{count}} por revisar" | "{{count}} to review" |

The `inconsistentPolygonsFound` keys and the `sum` import leave the code. Stage 1 stops using
`common:snackbarAlerts:dataAnalyzedSuccessfully`, but the key stays: stage 2 uses it.

- *Rejected: count `NOT_VALID` farm results.* That equals the tab, but a second definition is exactly
  what drifted. The audit asks for one function.
- *Rejected: two toasts with corrected counts.* MB-25 asks for one.

### 2. `utils/geometryErrors.ts`

```ts
export interface GeometryErrorPoint { lat: number; lng: number }

/** GEOS ends its reason with the error's place, "[x y]": longitude, then latitude. */
export const geometryErrorPoint = (inconsistency: GeometryInconsistency): GeometryErrorPoint | null

/** The error in a few words, for the table's status (moved from ValidationResultsTable). */
export const geometryErrorText = (inconsistency: GeometryInconsistency, t: TFunction): string

/** The error with its place, for the modal: "Los bordes se cruzan en lat. -0,25; long. -76,35." */
export const geometryErrorDetail = (inconsistency: GeometryInconsistency, t: TFunction, language: string): string
```

- **`geometryErrorPoint`.** Its prescribed body:
  - it starts with `if (inconsistency.type === "empty_polygon") return null;`;
  - it parses `x` and `y` from the match;
  - it returns `null` when `Math.abs(y) > 90 || Math.abs(x) > 180`;
  - otherwise it ends with `return { lat: y, lng: x };`.

  It matches
  `/\[\s*(-?\d+(?:\.\d+)?(?:e[-+]?\d+)?)\s+(-?\d+(?:\.\d+)?(?:e[-+]?\d+)?)\s*\]\s*$/i` on
  `data.reason`. It returns `null` for `empty_polygon`, for a reason without a place, and for
  numbers outside ±90 latitude / ±180 longitude.
- **`geometryErrorDetail`.** With a point, a self-intersection reads
  `results:status:selfIntersectionAt` (es "Los bordes se cruzan en lat. {{lat}}; long. {{lng}}.",
  en "The edges cross at lat. {{lat}}, long. {{lng}}."). Any other located error reads
  `` `${geometryErrorText(…)}. ${t("…errorAt", …)}` `` (the short text, ". ", then `results:status:errorAt`) (es "Revisa el punto lat. {{lat}};
  long. {{lng}}.", en "Check the point at lat. {{lat}}, long. {{lng}}."). Without a point it is
  `geometryErrorText`. The numbers go through `formatNumber(value, 5, language)`: 5 decimals is about
  a metre, and the Spanish decimal comma is why the parts are split by a semicolon, not a comma. The
  interpolation uses `AS_TEXT` (`utils/asText.ts:6`).

`ValidationResultsTable.statusText` imports `geometryErrorText` from the new file. The table keeps the
short text, and the modal shows the detail.

### 3. The geometry error modal

- **The content box** (`:290-311`) shows:
  - `contentTitle`;
  - the type label (`inconsistenciesTypes`, as today);
  - `geometryErrorDetail(...)`.

  When `data.reason` is set, the raw reason goes inside
  `<Box component="details"><Box component="summary">{t("…systemFeedback")}</Box><code>{reason}</code></Box>`,
  closed by default. It is never printed in the body. It stays available because it is GEOS's exact
  message, which a GIS user can search for.
- **The map** (`generateMapObjects`, exported for its test) appends a circle with
  `id: "error-point"`, `center: point`, `color: issueMapColor`, `fill: true` and
  `radius: errorPointRadius(farm)`, written with `center: point,`. `errorPointRadius` returns `Math.max(3, diagonal / 30)`, where `diagonal` is
  the farm's bounding-box diagonal in metres. It uses an equirectangular approximation: Δlat·111 320
  and Δlng·111 320·cos(lat). It takes the farm (`FarmData`), lives in `utils/geometryErrors.ts` and
  returns 3 for a point or a farm without parts. The farm's area can't size the disc: a
  self-crossing polygon's area comes as -1 (the "—" in `ValidationResultsTable.test.tsx:247-248`).
- **The footer.**
  - "Corregir y volver a subir" (`geometryInconsistencyModal.fixAndUpload`, outlined): it calls
    `router.push(localizedPath("/polygons-validation/upload-data", i18n.language))`. It shows only
    when the farms came from the flow's list, the same condition as "Agregar más polígonos"
    (`ValidationResultsTable.tsx:395`).
  - "Cerrar" stays.

- *Rejected: an `AdvancedMarker`.* It needs a valid map ID, and `Map.tsx:70` sets `mapId={"test"}`,
  which no style in the repository defines. A legacy `Marker` is deprecated by Google. A circle uses
  what the map already draws.

### 4. One action per status

`StatusCell` gets `onAction` and chooses label and aria-label by `view.kind`:

| Kind | Label | aria-label | Action |
|---|---|---|---|
| `overlap` | "Validar manualmente" | "Validar manualmente {{id}}" | opens the overlaps modal |
| `geometryError` | "Ver error" | "Ver el error de {{id}}" | opens the geometry modal |
| `validatedManually` | "Deshacer" | "Deshacer la validación manual de {{id}}" | `setPolygonsValidationResults(prev => prev ? withFarmStatus(prev, id, NOT_VALID) : prev)` and the existing `manualValidation.movedToInconsistent` info notice |
| `ready` | — | — | — |

The keys are new, read in this file with colon separators like its other keys:
- `polygonValidation:results:actions:validateManually`, `…:seeError` and `…:undo`, for the labels;
- `polygonValidation:results:actionsFor:validateManually`, `…:seeError` and `…:undo`, with `{{id}}`,
  for the aria-labels.

The undo is written
`prev ? withFarmStatus(prev, view.farm.id, FarmValidationStatus.NOT_VALID) : prev`, and the tab counts
`const counts = countByTab(views);`.
`results.review` and `results.reviewFarm` leave both locales. The overlaps modal's checkbox keeps its
undo, so "Deshacer" from the row and unticking in the modal do the same thing. The status texts are
unchanged.

## Data shape / API contract / cross-stack wiring

N/A. The API keeps sending `reason: str`, and the web only reads it. No contract, stored state or
environment variable changes.

## Signal tracing

N/A. No signal between stages.

## Failure modes

- **A reason with no place, or a new GEOS wording.** `geometryErrorPoint` returns `null`, the modal
  shows the short text, and no disc is drawn. Tested.
- **A reason whose place is out of range** (projected coordinates in a broken file).
  `geometryErrorPoint` returns `null` instead of drawing a disc off the map. Tested.
- **The toast and the tabs disagree after a manual validation is restored.** Both read the
  reconciled `response`. Tested with a restored validation.
- **"Deshacer" pressed on a farm whose overlaps changed since.** `withFarmStatus` only flips the
  status, so the farm shows its current overlaps.

## Risks / Trade-offs

- [The disc hides the exact crossing at high zoom] → It has a 3 m minimum and is 0.2 opaque, so the
  edges show through. The detail sentence gives the coordinates.
- [Spanish decimal commas in coordinates] → The parts are separated by "lat."/"long." and a
  semicolon.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/utils/validationResults.ts` | The tabs' partition and manual-validation reconciliation are pinned by tests; a second count definition drifts. | d2ce848, 07b912f; `validationResults.test.ts` (`farmValidationViews`, `withFarmStatus`, `reconcileManualValidations` cases from `:50`). |
| `apps/web/src/utils/geometryErrors.ts` (new) | GEOS wording is outside the repository; matching by prefix must keep today's three cases. | `ValidationResultsTable.tsx:57-64`; API `helpers.py:170-173`, `router.py:58-63` ("Too few points"). |
| `apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx` | A late parser response is dropped; the validation retry keeps pending manual validations. The toasts must not change that. | 7d73b07, d0a975b, 07b912f; `PolygonsValidationUploadDataPageContent.test.tsx:189-204`. |
| `apps/web/src/components/page/polygonsValidation/ValidationResultsTable.tsx` | Tests find rows and modals by "Revisar …" names. | `ValidationResultsTable.test.tsx:238`, `:279`, `:310`; d2ce848. |
| `apps/web/src/components/page/polygonsValidation/GeometryInconsistencyModal.tsx` | No test of its own today; an `empty_polygon` farm has no parts. | 3974f4e, 0744cb0, 91796ca; `GeometryInconsistencyModal.tsx:190-207`. |
| `apps/web/src/locales/{es,en}/polygonValidation.json` | Parity and used-keys tests; removed keys must have no caller left. | `src/locales/locales.test.ts`, `src/locales/usedKeys.test.ts`. |
| Test files | `ValidationResultsTable.test.tsx` mocks `@/components/reusable/Map` as a plain div. | `ValidationResultsTable.test.tsx:20-23`. |
