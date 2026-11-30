## Why

The UX audit of 2026-11-29 (items MB-38 to MB-41) found the stage 2 results map hard to read: it
can open at continent scale with no farm in view, the layer's red tiles cover the satellite image
and the farm at 100 % opacity, the floating detail card and the legend cover the farm, and the
list above the farms says "Todos" while it only lists the farms of the active result filter.
These are two of the audit's four "start with this" items.

## What Changes

- The results map frames the farms whenever its container gets a size, not only once when the
  farm set changes, and opens on the selected country's box instead of a hard-coded point in
  Paraguay (MB-38).
- The layer tiles draw at 50 % opacity by default; the legend gets an opacity slider; the farms
  are drawn as outlines only (MB-39).
- The legend can be collapsed and expanded; the farm's detail (producer, ID, area, crop, the
  layer's result) moves from the floating card over the map into the side panel (MB-40).
- The list's first row is named after the active result filter ("Con deforestación (2)"), not
  "Todos" (MB-41).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `territorial-analysis`: adds how the results map frames the farms, shows the layer and its
  legend, where a farm's detail appears, and how the list's first row is named.

## Impact

- Web only: `components/reusable/Map.tsx`, `components/page/territorialAnalysis/`
  (`SelectedPolygonsMap.tsx`, `LayerTilesOverlay.tsx`, `MapView.tsx`, `FarmsList.tsx`, new
  `FarmDetails.tsx`), their tests, and `locales/{es,en}/territorialAnalysis.json`.
- No API, contract or dependency change.

## Non-goals

- The map's colours and outline style (MB-06/MB-51): `ux2-17-map-style-unification`.
- The "sin dato" tooltip on the summary cards (MB-44): `ux2-24-no-data-rule-and-report-country`.
- A per-farm opacity, or remembering the opacity across visits.
- Changing the tiles the API draws (still red, from zoom 12).
