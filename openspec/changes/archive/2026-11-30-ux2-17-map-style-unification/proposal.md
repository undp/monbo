## Why

The audit (MB-06, MB-51) found three map styles: the validation modals use a plain road map with
the farm in yellow (`#FFFF33`) and neighbours in magenta, which barely shows on the mint
background, while the drawing and the results maps use satellite imagery with their own yellows.
A user moving between stages sees the same farm drawn three ways, and on the validation modals
the farm is hard to find.

## What Changes

- Every map built on `components/reusable/Map.tsx` (the validation modals and the stage 2 results
  map) uses satellite imagery.
- A farm is drawn with a thick dark outline (a dark halo under a lighter stroke) and, where it is
  the subject, a translucent fill. Neighbours use one shared palette chosen to read on satellite
  imagery, without the yellow and the magenta; overlap areas keep the issue red.
- The colours move out of `config/theme.ts` into one module, `config/mapStyles.ts`; the modal
  legends' colour dots get the same dark edge so a light colour stays visible on white.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interface-style`: adds one requirement for how maps draw farms.

## Impact

- Web only: `config/mapStyles.ts` (new), `config/theme.ts`, `components/reusable/Map.tsx`,
  `components/reusable/MapSwatch.tsx` (new), the validation modals
  (`BasePolygonModal`, `PolygonDetailModal`, `FarmOverlapsModal`, `GeometryInconsistencyModal`)
  and `SelectedPolygonsMap`, with tests.

## Non-goals

- The drawing modal's own editing colours (`DrawingMap.tsx` `COLOR`): it is an editor with vertex
  handles, not a result map. Its reference outlines are ux2-23.
- The PDF report's map images (drawn by the API; `report-generation` "The farm is drawn above the
  deforestation" keeps its yellow outline).
- The layer tiles' red, which the API paints.
