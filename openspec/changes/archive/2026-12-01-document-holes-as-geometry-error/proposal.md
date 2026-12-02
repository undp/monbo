## Why

Since EUDR-8 (#212) a farm with holes is a geometry error (`polygon_with_holes`) and is never analysed, but the in-app documentation (`/documentation`) still says polygons are accepted "with or without holes" and doesn't list a polygon with holes among the invalid geometries (undp/monbo#214, scope widened by the user in undp/monbo#192).

## What Changes

- Upload section (`content/documentation/{es,en}/upload.md`): polygons are accepted without holes; a farm with holes is read, but validation marks it as a geometry error and it is not analysed, because TRACES rejects polygons with holes.
- Validation section (`validation.md`): "Polygon with holes" joins the list of invalid geometries.
- Calculation section (`calculation.md`): the "More detail" line saying what a layer marks inside a hole doesn't count is replaced by: a farm with holes is not analysed (link to validation).
- Area section (`area.md`): unchanged — it explains how the area is computed (holes subtracted), which stays true for the area the app shows.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `methodology-documentation`: the validation section lists a polygon with holes as invalid; the upload section no longer accepts polygons with holes.

## Impact

- `apps/web/src/content/documentation/{es,en}/{upload,validation,calculation}.md` and `apps/web/src/utils/documentation.test.ts`.
- Non-goals: the drawing modal (change `remove-manual-drawing-holes`); `docs/architecture.md` (documenter stage); the closing documentation of the whole project (EUDR-13); the validation section's statement that an invalid farm is shown as "N/A" in the analysis, which EUDR-8 changed and EUDR-13 owns.
