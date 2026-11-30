## Context

At HEAD 55532e5 (earlier changes of the batch may have moved lines; the coder finds each spot by
its symbol):

- `config/theme.ts:177-189`: `baseMapColor = "#FFFF33"`, `issueMapColor = "#E2231A"` and
  `multipleObjectsMapColors` (`baseMapColor`, then `#FF33CC`, `#00FFFF`, …).
- `components/reusable/Map.tsx:61`: `mapType = "roadmap"` by default; `:311-326` a polygon part is
  one `google.maps.Polygon` with `strokeWeight: 2` and `fillOpacity: fill ? 0.2 : 0`; `:222-237`
  circles the same.
- `polygonsValidation/BasePolygonModal.tsx:94`: `<Map center={mapCenter} objects={mapObjects}
  autoZoom />` (no `mapType`: road map) for the three validation modals.
- `polygonsValidation/PolygonDetailModal.tsx:55-77`: the farm in `baseMapColor`.
- `polygonsValidation/FarmOverlapsModal.tsx:22-23` `colorAt`; `:113` and `:159` legend dots
  (`FiberManualRecordIcon`) in `colorAt(...)`; `:134-149` farm `colorAt(0)`, neighbours
  `colorAt(index + 1)`, overlap areas `issueMapColor` with `fill: true`.
- `polygonsValidation/GeometryInconsistencyModal.tsx:143` legend dot `multipleObjectsMapColors[idx % 2]`;
  `:197`, `:205` map objects `multipleObjectsMapColors[i % length]`.
- `territorialAnalysis/SelectedPolygonsMap.tsx:69`, `:79`: farms in `"yellow"`; `:114`
  `mapType="satellite"`.

## Goals / Non-Goals

**Goals:** one imagery, one farm style and one palette on every result map; the farm readable on
dark forest and on light fields; legend dots that match the map and show on white.

**Non-Goals:** the drawing editor's colours; the PDF's images; the API's tiles.

## Decisions

### 1. One module for map colours

New `config/mapStyles.ts` (plain values, no theme context, like `RESULT_COLORS`):

```ts
export const MAP_HALO_COLOR = "#0b2545"; // FLOW_COLORS.ink
export const MAP_HALO_WEIGHT = 6;
export const MAP_STROKE_WEIGHT = 3;
export const MAP_FILL_OPACITY = 0.2;
export const MAP_FARM_COLOR = "#ffffff";
export const MAP_NEIGHBOUR_COLORS = ["#4dd0e1", "#ffb74d", "#aed581", "#90caf9", "#ce93d8"] as const;
export const MAP_ISSUE_COLOR = "#e2231a";
/** 0 is the farm under review; 1… its neighbours, cycling. */
export const mapColorAt = (index: number): string =>
  index === 0 ? MAP_FARM_COLOR : MAP_NEIGHBOUR_COLORS[(index - 1) % MAP_NEIGHBOUR_COLORS.length];
export const haloOptions = () => ({
  strokeColor: MAP_HALO_COLOR, strokeOpacity: 0.85, strokeWeight: MAP_HALO_WEIGHT,
  fillOpacity: 0, clickable: false, zIndex: 1,
});
export const shapeOptions = (color: string, fill?: boolean) => ({
  strokeColor: color, strokeWeight: MAP_STROKE_WEIGHT, fillColor: color,
  fillOpacity: fill ? MAP_FILL_OPACITY : 0, zIndex: 2,
});
```

`baseMapColor`, `issueMapColor` and `multipleObjectsMapColors` are removed from `theme.ts`.

Every stroke colour has at least 4.5:1 against the halo, so the light core reads on the dark halo
and the halo on light imagery. Rejected: a single dark outline (the audit's literal wording):
on satellite imagery of forest a dark line disappears, and every one of these maps is satellite
after Decision 2; a dark halo under a light core reads on both.

### 2. Satellite everywhere

`Map`'s default `mapType` becomes `"satellite"`, and `BasePolygonModal` also passes
`mapType="satellite"` explicitly so its test can pin it through the mocked `Map`. The `mapId`
stays (`DrawingMap.tsx` already combines `mapId="test"` with satellite).

### 3. The halo is a second shape under the first

`Map.tsx`'s `Polygon` creates a second `google.maps.Polygon` (`halo`) with the same paths and
`haloOptions()`, and calls `halo.setMap(map);` before the main shape; cleanup removes both. The
main shape gets `shapeOptions(color, fill)`. `CircleMarker` does the same with a
`google.maps.Circle` named `haloCircle` (so `halo.setMap(map);` stays a single site). Vertex dots (`showPoints`) keep their colour. The internal `Polygon` is also
exported as `MapPolygon` for its test.

Rejected: `strokePosition` tricks or icons along the path (not available for polygons in the
Maps JS API); a CSS filter on the map (affects the imagery too).

### 4. The modals and the results map use the module

- `PolygonDetailModal`: one `const FARM_STYLE = { color: MAP_FARM_COLOR, fill: true } as const;`
  spread into both the circle and the polygon object.
- `FarmOverlapsModal`: `colorAt` → `mapColorAt`; the farm (`index 0`) with `fill: true`; overlap
  areas `MAP_ISSUE_COLOR`.
- `GeometryInconsistencyModal`: `mapColorAt(i)` for the map objects and `mapColorAt(idx)` for the
  legend dot (today `idx % 2`, which disagrees with the map from the third farm).
- `SelectedPolygonsMap`: one `const FARM_STYLE = { color: MAP_FARM_COLOR } as const;` spread into
  both objects, replacing the two `"yellow"`.
- Legend dots become `components/reusable/MapSwatch.tsx`: a 14 px circle filled with the colour,
  with a 2 px `MAP_HALO_COLOR` border, `aria-hidden`. It replaces the `FiberManualRecordIcon`
  dots, which would be invisible in white on the modal's white.

## Data shape

N/A: colours only.

## API contract

N/A: web only; the API's report images and tiles are untouched.

## Cross-stack wiring

N/A.

## Signal tracing

N/A: no signal.

## Failure modes

- A neighbour palette shorter than the neighbours: colours cycle (as today with
  `multipleObjectsMapColors`); the legend dot follows the same function, so map and list agree.
- Google rejects the key: no shapes draw at all (unchanged behaviour); `setMap` on the halo is a
  no-op like on the main shape.

## Risks / Trade-offs

- [Twice the overlays per farm] → a few hundred farms on the results map double the polygon
  count; Google Maps handles thousands of polygons, and the results map already draws one per
  farm part.
- [White farm on the light road map no longer exists] → every map is satellite now.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `config/mapStyles.ts` (new) | none known | — |
| `config/mapStyles.test.ts` (new) | none known | — |
| `config/theme.ts` | removing exports breaks every importer at type-check; the four importers change in this change | `theme.ts:177-189`; `git grep baseMapColor` |
| `components/reusable/Map.tsx` | ux2-13 may have added a marker object, and ux2-16 `AutoZoomMap` changes; both stay | `ux2-16-results-map/design.md` Decision 1 |
| `components/reusable/Map.test.tsx` | created by ux2-16; `google.maps.Polygon`/`Circle` stubs are added | ux2-16 task 1.1 |
| `components/reusable/MapSwatch.tsx` (new) | none known | — |
| `polygonsValidation/BasePolygonModal.tsx` | the map box is fixed at 463×364 (`:84-91`); satellite tiles load more bytes, no layout change | `0744cb0` |
| `polygonsValidation/PolygonDetailModal.tsx` | none known beyond the colour import | `0744cb0` |
| `polygonsValidation/PolygonDetailModal.test.tsx` (new) | needs `DataContext` and i18n; mock `@/components/reusable/Map` | `SelectedPolygonsMap.test.tsx:14-16` pattern |
| `polygonsValidation/FarmOverlapsModal.tsx` | ux2-14 adds "Quitar" here; keep it | `ux2-14-validation-remove-farm` |
| `polygonsValidation/GeometryInconsistencyModal.tsx` | ux2-13 adds the error point marker here; keep it | `ux2-13-validation-feedback` |
| `territorialAnalysis/SelectedPolygonsMap.tsx` | rewritten by ux2-16 (no fill, country box) | ux2-16 group 2 |
| `territorialAnalysis/SelectedPolygonsMap.test.tsx` | its `Map` mock records props since ux2-16 | ux2-16 task 2.2 |
