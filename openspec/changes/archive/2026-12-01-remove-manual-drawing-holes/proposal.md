## Why

Since EUDR-8 (#212) a farm with holes is a geometry error (`polygon_with_holes`, because TRACES rejects polygons with holes) and is never analysed. The manual drawing modal still offers "Add hole" and its help recommends it, so the app builds, with its own tool, a farm it rejects one step later (undp/monbo#214, review thread of #212).

## What Changes

- The drawing toolbar no longer offers "Add hole" nor "Delete hole". "Add part", "Delete part", "Delete vertex" and "Start over" stay.
- The open ring being drawn is always a new part: the "hole" kind of the open ring and its placement and closing rules are removed from `utils/drawing.ts`. The drawing model keeps `Part.holes`, because a listed (uploaded) farm can still bring holes and is shown on the map as a reference.
- The drawing texts (`manualFarm.json`, `es` and `en`) stop mentioning holes: the closed-polygon instructions, the new-part instructions, the "How to draw" alt text and steps (6 steps become 5), the border errors that a drawn farm can still hit, and the keys left unused are deleted in both languages.
- The "How to draw" animation (`public/images/manual-farm-drawing-{es,en}.gif`) is re-recorded without the hole, with the existing recorder `apps/web/scripts/record-drawing-gif.mjs`, whose hole step is removed.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `manual-farm-entry`: a drawn farm can have several parts but no holes; the toolbar, the open-ring rule and the "How to draw" animation stop mentioning holes.

## Impact

- `apps/web` only. No API change, no contract change, no new dependency, no environment variable.
- Files: `utils/drawing.ts` and its test, `components/page/uploadData/manualFarm/{DrawingToolbar,useFarmDrawing,DrawingCoordinates,ManualFarmModal,HowToDraw}.tsx|ts`, `ManualFarmModal.test.tsx`, `locales/{es,en}/manualFarm.json`, `scripts/record-drawing-gif.mjs`, the two GIFs.
- Out of scope (Non-goals): the holes validation and the exclusion of invalid farms (EUDR-8); how the farm geometry represents holes (`farm-geometry`), since uploaded files can still bring them; the in-app documentation (next change, `document-holes-as-geometry-error`); `docs/architecture.md` (written by the documenter stage).
