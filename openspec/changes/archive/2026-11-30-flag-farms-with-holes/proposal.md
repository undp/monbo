## Why

TRACES rejects polygons with holes and open rings (EUDR GeoJSON File Description, errors 3 and
15, updated 2026-08-17), but Monbo accepts both without a word: a hole is valid by design
(`openspec/specs/polygon-validation/spec.md`, "Valid farm with a hole and two parts"), and a
GeoJSON coordinate array whose ring is not closed is closed silently by Shapely
(`apps/api/app/utils/farms.py:177-186`). A report built on such a geometry is evidence about a
polygon the operator cannot declare. Decision D5 of the EUDR report orchestration (undp/monbo#192)
makes a farm with holes an inconsistency; EUDR-8 (undp/monbo#200) applies it.

## What Changes

- `POST /polygons_validation/validate` reports a new inconsistency, `polygon_with_holes`, for each
  farm with at least one hole, with the number of holes. The farm becomes `NOT_VALID`. The holes
  are still parsed, kept, drawn and subtracted from the area as today: the farm is only flagged.
- The web treats `polygon_with_holes` as a geometry error (decision 1a of 2026-11-26): its status
  says "El polígono tiene huecos", and it can't be validated manually.
- A GeoJSON coordinate array with a ring whose first and last positions differ is rejected by
  `/farms/parse` with 400 "Invalid farm coordinates: …", as an open WKT ring already is
  (decision 5a).
- **Contract:** the inconsistency union in `PolygonInconsistenciesResponse` gains a member;
  `openapi.json` and `schema.d.ts` are regenerated.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `polygon-validation`: a farm with holes is reported as `polygon_with_holes` and is `NOT_VALID`;
  every ring of a polygon must be closed in both input formats.
- `validation-results`: `polygon_with_holes` is a geometry error in the status order, the summary
  cards and the manual validation rule.

`farm-geometry` is not modified: a farm keeps carrying its holes in `parts[].holes`, and the round
trip keeps them, exactly as it says today.

## Impact

- API: `apps/api/app/modules/polygons_validation/{helpers,models}.py`,
  `apps/api/app/utils/farms.py`, `apps/api/openapi.json`.
- Web: `apps/web/src/api/schema.d.ts` (generated), `utils/geometryErrors.ts`, the
  `polygonValidation` locales, and the stage 1 tests.
- Users: uploads that used to pass with holes now show those farms as geometry errors; an upload
  with an open GeoJSON ring now fails with a 400 naming the problem. No numbers change: the ratio
  and the areas are untouched.
- Parallel work: EUDR-10 (#202) adds `point_area_over_limit` to the same union; whichever merges
  second rebases `models.py`, `helpers.py`, `openapi.json` and `schema.d.ts`.
