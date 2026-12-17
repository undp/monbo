## Context

Stage 2's map view (`/territorial-analysis?view=map`) is `MapView`: a side panel with the result
filters and `FarmsList`, and `SelectedPolygonsMap` with the layer's legend over it. Citations are
at HEAD 55532e5; earlier changes of this batch (ux2-01..15) may have moved lines, so the coder
finds each spot by its symbol.

- `components/reusable/Map.tsx:58-75`: `Map` passes `zoom`/`center` as `defaultZoom`/`defaultCenter`;
  `:80` mounts `AutoZoomMap` when `autoZoom`. `:113-133` `centerMap` fits the objects' bounds.
  `:242-256` `AutoZoomMap` fits once per new id set (`isEqual(previousObjectsRef.current, objsIds)`),
  whatever size the map's container has at that moment.
- `territorialAnalysis/SelectedPolygonsMap.tsx:113-120`: `<Map mapType="satellite" … autoZoom
  zoom={10} center={{ lat: -27.5, lng: -58.5 }}>` (a hard-coded point in Paraguay/Argentina);
  `:59-84` farm objects in `"yellow"` with `fill: isDetailsOpen && selectedFarmData?.id === d.id`;
  `:123-181` the detail card, a `Slide`/`Paper` at the map's top-left corner.
- `territorialAnalysis/LayerTilesOverlay.tsx:18-28`: `new google.maps.ImageMapType({...})` with no
  `opacity`, pushed to `map.overlayMapTypes`; `:31-39` removal guarded for a disabled Maps API.
- `territorialAnalysis/MapView.tsx:33` result filter `group` (default `"flagged"`); `:65-84` group
  labels from the category; `:188-192` `FarmsList` gets the group's farms; `:205-210` the map;
  `:211-269` the legend: `role="note"`, `aria-label` `territorialAnalysis:mapLegend`, absolute at the
  top right, `pointerEvents: "none"`.
- `territorialAnalysis/FarmsList.tsx:99-113`: the first row is `t("common:all")` with the count of
  the farms it was given, which are only the active group's.
- `utils/countryBounds.ts:9-16` `getCountryBounds(code)` returns a `LatLngBoundsLiteral` or null.
  `uploadData/manualFarm/DrawingMap.tsx:62-64` already opens a Google map with `defaultBounds`.

The likeliest cause of the "continent scale" report (MB-38): the map mounts inside a flex box whose
height is still 0 on wide screens (`MapView.tsx:200-201`, `height: { md: "auto" }` +
`minHeight: { md: 0 }`), `fitBounds` runs against a 0×0 div and lands on a world zoom, and it never
runs again because the id set doesn't change. jsdom can't prove the layout; the fix covers it by
construction and the manual check confirms it.

## Goals / Non-Goals

**Goals:** the farms are in view when the map opens; the layer never hides the farm or the image
under it; nothing floats over the farm without a way to put it away; the list says which farms it
lists.

**Non-Goals:** colours and outline style (ux2-17); the summary cards' "sin dato" tooltip (ux2-24);
changing the API's tiles.

## Decisions

### 1. Fit only a map that has a size, and fit again when it first gets one

`AutoZoomMap` gains a size check and a `ResizeObserver` on `map.getDiv()`:

```ts
const hasSize = (map: google.maps.Map) => {
  const div = map.getDiv();
  return div.clientWidth > 0 && div.clientHeight > 0;
};
```

- The existing effect keeps its id-set rule but starts with `if (!hasSize(map)) return;` before it
  records the ids, so a fit against a 0×0 div doesn't count as done; when it fits it also sets
  `sizedRef.current = true`.
- A second effect observes `map.getDiv()` with `observer.observe(map.getDiv());` (only when
  `typeof ResizeObserver !== "undefined"`); its callback returns while `sizedRef.current ||
  !hasSize(map)` and otherwise sets `sizedRef.current = true` and calls `centerMap(map, objects)` with the latest
  objects (kept in a ref) and records their ids. Later resizes of an already-sized div do nothing,
  so the user's own zoom is never undone.
- `AutoZoomMap` is exported (named) for its test.

Rejected: refitting on the map's `idle` event (fires after every pan and zoom: it would fight the
user); a timeout after mount (a guess that fails on slow layouts).

### 2. Open on the country, not on a fixed point

`Map` gets an optional `defaultBounds?: google.maps.LatLngBoundsLiteral | null`. When set, the
Google map gets `defaultBounds` instead of `defaultCenter`/`defaultZoom` (as `DrawingMap` does).
`SelectedPolygonsMap` passes `defaultBounds={getCountryBounds(selectedCountry)}` (from
`DataContext`) and drops `zoom` and `center`; without a known box the map falls back to
`center={{ lat: 0, lng: 0 }}` with `zoom={2}`. `BasePolygonModal` keeps passing its `center`
unchanged.

### 3. A see-through layer with a slider

- `LayerTilesOverlay` takes `opacity?: number`, destructured as `opacity = LAYER_TILE_OPACITY`,
  with `export const LAYER_TILE_OPACITY = 0.5;`. The `ImageMapType` is built with `opacity` and
  kept in a ref (`overlayRef`). A second effect, on `[opacity]`, runs
  `overlayRef.current?.setOpacity?.(opacity);` so a change of opacity never rebuilds the overlay
  nor requests the tiles again. The optional call keeps a disabled Maps API (methods that are
  no-ops, `8450d4b`) harmless.
- `MapView` owns `const [opacity, setOpacity] = useState(LAYER_TILE_OPACITY)`, passes it to
  `SelectedPolygonsMap` as `layerOpacity={opacity}`, which passes it to `LayerTilesOverlay`.
- The legend shows an MUI `Slider` (`min 0`, `max 1`, `step 0.1`, `aria-label`
  `territorialAnalysis:layerOpacity`, value label in percent) under the swatch row.

### 4. Farms as outlines

`SelectedPolygonsMap`'s objects no longer set `fill`; the farm chosen in the list is already shown
alone on the map, and its detail moves to the panel (Decision 6).

### 5. A legend that folds

The legend keeps its `role="note"` and name and stays a direct child of the map's box (the
height test of `44ad8c5` reads `parentElement`). Its first row holds the layer's name and an
`IconButton` named `territorialAnalysis:mapLegendHide` / `mapLegendShow` with
`aria-expanded={legendOpen}` and `aria-controls` to the body. The body (period, swatch and
category, slider, satellite disclaimer) renders inside `{legendOpen && (…)}`. `legendOpen` starts
`true`. The legend's `pointerEvents` becomes `"auto"`: it now holds controls.

### 6. The farm's detail in the side panel

New `territorialAnalysis/FarmDetails.tsx`, a `section` named `territorialAnalysis:farmDetails.title`,
with the rows the card had (producer, polygon ID, area with `formatArea`, crop type, the selected
layer's result with `layerResultText` and `getResultChipColor`) and a close button named
`territorialAnalysis:farmDetails.close`. `MapView` computes `selectedFarm` from
`selectedPolygonIdAtMap` and renders `{selectedFarm && (<FarmDetails … />)}` in the side panel,
between the filters and the list. Closing it, or clicking the map's background, calls
`onPolygonListClick("all")` (the list back on its first row, the map showing every farm, no detail).
`SelectedPolygonsMap` drops `isDetailsOpen`, the `Slide`/`Paper` and its effect; a click on a farm
still calls `setSelectedPolygonIdAtMap(id)`, and `onMapClick` calls a new `onBackgroundClick` prop.

An area of `-1` keeps showing "—" (`formatArea` already handles the sentinel, pinned by
`SelectedPolygonsMap.test.tsx:57-61`, whose two cases move to `FarmDetails.test.tsx`).

### 7. The list's first row is the filter

`FarmsList` gets a required `allLabel: string`; its first row reads and is named
`` `${allLabel} (${count})` `` instead of `common:all`. `MapView` passes the shown group's label
(`groups.find(({ id }) => id === shownGroup)?.label`) as `allLabel={shownLabel}`.

## Data shape

Component state only: `MapView` adds `opacity: number` and `legendOpen: boolean`. Nothing reaches
`DataContext`, the URL or storage.

## API contract

N/A: the tiles, their URL and their colour are unchanged; this change only reads them.

## Cross-stack wiring

N/A: web only.

## Signal tracing

N/A: the change emits no marker, verdict or state for another stage.

## Failure modes

- No `ResizeObserver` (old browser): the size-triggered fit doesn't run; the id-set fit still
  runs once the div has a size on a later id change, and the "center" control still fits.
- A map whose div never gets a size (a hidden view): no fit, as there is nothing to show.
- Google rejected the key: `setOpacity` is a no-op; nothing throws (`LayerTilesOverlay.test.tsx`
  keeps its two disabled-API cases).
- An unknown country code: the map opens on the world and fits the farms once sized.

## Risks / Trade-offs

- [The legend now takes clicks] → it sits in the top-right corner, away from the map controls at
  the bottom right; it folds to one row.
- [The detail panel pushes the list down on a phone] → the side panel already scrolls (`MapView`
  list box `overflowY: "auto"`), and closing the detail gives the room back.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `components/reusable/Map.tsx` | `BasePolygonModal` also renders `Map` with `autoZoom`; the size guard must not stop its fit once the dialog is laid out, and ux2-13 may have added a marker object type here | `polygonsValidation/BasePolygonModal.tsx:94`; `3974f4e` (map controls) |
| `components/reusable/Map.test.tsx` (new) | `google.maps` and `ResizeObserver` don't exist in jsdom: both are stubbed per test with `vi.stubGlobal` | `LayerTilesOverlay.test.tsx:60-63` pattern |
| `territorialAnalysis/SelectedPolygonsMap.tsx` | the detail card's area sentinel `-1` must keep reading "—" after the move | `SelectedPolygonsMap.test.tsx:57-61`; CLAUDE.md invariant on `-1` |
| `territorialAnalysis/SelectedPolygonsMap.test.tsx` | mocks `Map` and `LayerTilesOverlay`; its two cases move to `FarmDetails.test.tsx` | `SelectedPolygonsMap.test.tsx:14-17` |
| `territorialAnalysis/LayerTilesOverlay.tsx` | a disabled Maps API turns methods into no-ops returning undefined | `8450d4b`, `98b8d26`; `LayerTilesOverlay.tsx:31-39` |
| `territorialAnalysis/LayerTilesOverlay.test.tsx` | `FakeImageMapType` has no `setOpacity`; add it as a spy | `LayerTilesOverlay.test.tsx:10-15` |
| `territorialAnalysis/MapView.tsx` | the map box's base height below md (`44ad8c5`) is asserted through the legend's `parentElement` | `MapView.test.tsx:197-213` |
| `territorialAnalysis/MapView.test.tsx` | mocks `SelectedPolygonsMap` to null; the new cases need it to record its props | `MapView.test.tsx:22-24` |
| `territorialAnalysis/FarmsList.tsx` | a radio group with one Tab stop; the first row's id stays `"all"` so the keyboard test keeps working | `FarmsList.tsx:72-90`; `MapView.test.tsx:159-179` |
| `territorialAnalysis/FarmDetails.tsx` (new) | none known | — |
| `territorialAnalysis/FarmDetails.test.tsx` (new) | none known | — |
| `locales/{es,en}/territorialAnalysis.json` | a key in one locale only fails the parity test | `src/locales/locales.test.ts` |
