## Context

At HEAD 55532e5 (earlier changes of the batch may have moved lines; find each spot by its symbol):

- `uploadData/FarmRowsTable.tsx:195-197` the ID in `<Box component="span" sx={FLOW_TABLE_ID}>`;
  `flow/flowTable.ts:42-47` `FLOW_TABLE_ID` is blue and bold, and is also used by the results
  tables (`ValidationResultsTable.tsx:288`, `LayerResultsTable.tsx:130`), the report's list
  (`ReportFarmList.tsx:147`) and the admin (`AdminLayersPageContent.tsx:237`).
- `manualFarm/ManualFarmModal.tsx:128-133`: the map opens on the edited farm
  (`drawingBounds(initial.drawing, radius)`) or `getCountryBounds(country)`; the modal gets no
  other farms. `uploadData/FarmsUploadStep.tsx:416-428` renders it with `country` and
  `initialRow`.
- `manualFarm/DrawingMap.tsx:36-52` props (`initialBounds`, the drawing, callbacks); `:54-75` the
  Google map with `defaultBounds` or the world; it draws only the current drawing.
- `utils/drawing.ts:632-634` `RowDrawing`; `:671-714` `farmRowToDrawing` (GeoJSON point, polygon
  or multipolygon; WKT is `{ editable: false, reason: "format" }`); `:716-736` `drawingBounds`;
  `:222-223` `areaToRadius`. `utils/uploadSources.ts:320-332` `sourceListedRows`.
- `manualFarm/CoordinatesInput.tsx` (used at `ManualFarmModal.tsx:232-241`): latitude and
  longitude with "Ir" and "Agregar punto" — the coordinate search MB-20 asks for.
- `uploadData/DrawArea.tsx:20-39` the area's background: a white veil over `FOREST_IMAGE`;
  `:59-76` the fake button (`padding: "5px 12px"`).
- `territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx:141-144` the subtitle
  `uploadDataPage:uploadSubtitle` whether or not farms are loaded.

## Goals / Non-Goals

**Goals:** nothing looks like a link that isn't; the drawing map starts where the user's farms
are; the drawing area looks like the other method panels; stage 2's empty upload says what it is
for.

**Non-Goals:** a place search; ID details; WKT references.

## Decisions

### 1. A plain ID in the upload table only

`FarmRowsTable` uses `sx={{ ...FLOW_TABLE_ID, color: FLOW_COLORS.ink }}`. `FLOW_TABLE_ID` stays
blue for the tables where the ID sits next to actions. Rejected: changing the shared token (the
audit names the upload table only, settled as "plain text colour in the upload table").

### 2. The drawing map starts on the listed farms

- `utils/drawing.ts` adds:

```ts
/** The box that holds every box given, or null for none. */
export const unionBounds = (
  boxes: (google.maps.LatLngBoundsLiteral | null)[]
): google.maps.LatLngBoundsLiteral | null => {
  const real = boxes.filter((box): box is google.maps.LatLngBoundsLiteral => !!box);
  if (!real.length) return null;
  return {
    south: Math.min(...real.map((b) => b.south)), north: Math.max(...real.map((b) => b.north)),
    west: Math.min(...real.map((b) => b.west)), east: Math.max(...real.map((b) => b.east)),
  };
};
```

  A box across the antimeridian is not merged specially; the country fallback already handles it
  (`countryBounds.ts:3-5`), and farm lists spanning it are not a case here.
- `ManualFarmModal` takes `referenceRows?: FarmRow[]` (default `[]`) and builds, once on open,
  `references`: for each row, `farmRowToDrawing(row)`; an editable one becomes
  `{ drawing, radius }`, with `radius = areaToRadius(area > 0 ? area : 1)` for a point. Its
  opening view: `initial.drawing ? drawingBounds(...) : unionBounds(references.map(...)) ?? getCountryBounds(country)`.
- `FarmsUploadStep` passes `referenceRows={referenceRowsFor(sources, manualFarm.editing?.key)}`, every
  listed row (`sourceListedRows`) of every source but the manual source being edited.
- `DrawingMap` takes `references: { drawing: Drawing; radius: number }[]` and draws each with
  `google.maps.Polygon` / `Circle`: white stroke, `strokeOpacity: 0.85`, `strokeWeight: 1.5`,
  `fillOpacity: 0`, `clickable: false`, `zIndex: 0`, under the drawing being edited. Not
  clickable, so clicks reach the map and keep adding vertices.

Rejected: framing without drawing them (the map would zoom on farms the user can't see); making
them clickable to edit (editing happens from the list's row).

### 3. A plain drawing area

`DrawArea`'s background becomes `FLOW_COLORS.blue25` (no image, no veil); its dashed border stays.
The fake button gets the contained button's size: `padding: "8px 16px"`, `minHeight: 36`,
`fontSize: FONT_SIZE.sm`, `borderRadius: "10px"`. The whole area is still the one control.

### 4. Stage 2's empty upload subtitle

`subtitle={t(farmsData ? "territorialAnalysis:uploadDataPage:uploadSubtitle" : "territorialAnalysis:uploadDataPage:uploadSubtitleEmpty")}`
with `uploadSubtitleEmpty` "Sube polígonos ya validados para cruzarlos con capas." / "Upload
already validated polygons to cross them with layers.".

## Data shape

N/A: the modal's references are computed from the existing upload list.

## API contract

N/A: web only.

## Cross-stack wiring

N/A.

## Signal tracing

N/A: no signal.

## Failure modes

- A list of WKT rows only: no references, the map opens on the country.
- A listed row whose GeoJSON is invalid: skipped, as `farmRowToDrawing` returns it not editable.
- Hundreds of listed farms: each is one overlay; the modal builds them once on open.

## Risks / Trade-offs

- [Farms far apart frame a large area] → the same as the country view at worst; the coordinate
  input and zoom remain.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `uploadData/FarmRowsTable.tsx`, `FarmRowsTable.test.tsx` | virtualized above 100 rows; the row mark tooltip sits next to the ID | `8cf336d`; `FarmRowsTable.tsx:185-197` |
| `uploadData/FarmsUploadStep.tsx`, `FarmsUploadStep.test.tsx` | the test mocks `ManualFarmModal` as a div; it must record props now; ux2-03 and ux2-21 also edit this component | `FarmsUploadStep.test.tsx:17-19` |
| `manualFarm/ManualFarmModal.tsx`, `ManualFarmModal.test.tsx` | ux2-22 changes the footer and fields here; "opens the map on the selected country" (`:114-117`) must stay green with no references | `ManualFarmModal.test.tsx:114-117` |
| `manualFarm/DrawingMap.tsx` | the drawing layer's listeners are added once per overlay; references must not take clicks | `DrawingMap.tsx:96-120`; `32ff5fbb` |
| `utils/drawing.ts`, `utils/drawing.test.ts` | `drawingBounds` is shared with edit mode; the new helper must not change it | `drawing.ts:716-736` |
| `uploadData/DrawArea.tsx` | the spec requires the whole area to stay one control | `manual-farm-entry` "A farm can be added manually"; `07b912f0` |
| `territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx` and its test | ux2-03 changes its submit label here | ux2-03 |
| `locales/{es,en}/territorialAnalysis.json` | parity | `src/locales/locales.test.ts` |
