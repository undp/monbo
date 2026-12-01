## Context

Stage 1 (`POST /polygons_validation/validate`) reports per-farm geometry problems as
inconsistencies of a discriminated union (`apps/api/app/modules/polygons_validation/models.py:39-43`):
`overlap`, `invalid_geometry` and `empty_polygon`. Geometry problems are found in
`get_geometry_inconsistencies` (`polygons_validation/helpers.py:140-178`); a farm in any
inconsistency becomes `NOT_VALID` (`polygons_validation/router.py:91-100`).

Holes are valid today: `test_farm_with_a_hole_and_two_parts_is_valid`
(`apps/api/tests/modules/test_polygons_validation.py:466-473`) pins it. Holes travel in
`details.parts[].holes` and the analysis subtracts them (farm-geometry spec).

Open rings, checked on 2026-11-26 with `uv run python` against `parse_farm_coordinates_string`:
- WKT `POLYGON ((0 0, 1 0, 1 1, 0 1))` raises "Points of LinearRing do not form a closed
  linestring" → `/farms/parse` 400 (`apps/api/app/modules/farms/validations.py:179-196`).
- GeoJSON array `[[[0,0],[1,0],[1,1],[0,1]]]` is closed silently: `_geojson_polygon` builds
  `Polygon(exterior, holes)` (`apps/api/app/utils/farms.py:177-186`), and Shapely closes rings.
- A `.geojson` file with an open ring sent to `/farms/import` fails to read as a whole
  (`unreadable_file`, `apps/api/app/modules/farms/geo_import.py:222-229`): not silent, left as is.

The web classifies any inconsistency other than `overlap` as a geometry error
(`apps/web/src/utils/validationResults.ts:53-75`), and blocks restoring a manual validation on a
farm with one (`validationResults.ts:194-213`, `hasGeometryError`). The status words come from
`geometryErrorText` (`apps/web/src/utils/geometryErrors.ts:52-67`); the error's place comes from
`geometryErrorPoint` (`geometryErrors.ts:19-30`), which reads `data.reason` of every member but
`empty_polygon`. The geometry modal names the type with
`polygonValidation:inconsistenciesTypes:<type>` and reads `data.reason` for the place and the
"Mensaje del sistema" (`GeometryInconsistencyModal.tsx:213`, `:339-354`); the Excel export uses
the same type key (`apps/web/src/utils/resultsExport.ts:129`).

## Goals / Non-Goals

**Goals:**
- Flag every polygon farm with holes as `polygon_with_holes` (D5), `NOT_VALID`, as a geometry
  error in the web (decision 1a, 2026-11-26).
- Reject an open GeoJSON ring at parse time, like an open WKT ring (decision 5a).

**Non-Goals:**
- Excluding the flagged farms from the analysis and listing them in the report: changes
  `exclude-invalid-geometries-from-analysis` and `list-excluded-farms-in-report`.
- Removing holes or splitting the farm: the geometry stays as uploaded.
- Changing the area, the ratio or the overlap math.
- Better messages for an open ring inside a `.geojson`/KML/Shapefile upload (it already fails).

## Decisions

1. **One inconsistency per farm, with `data.holes: int`.** Counting holes gives the user
   something to check against their file and keeps the shape parallel to the other members
   (each has `data`). Rejected: `data: None` like `empty_polygon` (loses the count); one
   inconsistency per hole (noise, and the web shows one status per farm anyway).
2. **Reported for any polygon with interiors, valid or not.** `helpers.py` appends it after the
   `empty_polygon` and `invalid_geometry` checks of the same farm, so an invalid farm with holes
   gets both, and the web, which takes the first geometry inconsistency
   (`validationResults.ts:61-66`), shows the `invalid_geometry` reason first. The holes are
   counted with `len(part.interiors)` over `geometry_to_parts`-equivalent parts (a `Polygon`'s
   own interiors, or each `MultiPolygon` part's).
3. **The farm still takes part in the overlap check.** `detect_overlaps` skips only invalid
   polygons (`helpers.py:38-39`). A holed farm is valid geometry, so overlaps with it are still
   reported: the user sees both problems in "Revisar".
4. **Open GeoJSON ring → `ValueError` in `_geojson_polygon`.** Before building the `Polygon`,
   each parsed ring is checked: `ring[0] != ring[-1]` raises
   `ValueError("A GeoJSON linear ring must be closed: its last position must equal its first")`.
   `parse_farm_coordinates_string` already wraps it into "Error parsing coordinates: …", and
   `validate_farm_coordinates` into the 400. Rejected: closing it and flagging it in stage 1, which
   needs a new field in `FarmData` that survives the round trip (the ring is already closed when
   the web sends it back).
5. **Web: `utils/geometryErrors.ts` learns the new member.** `geometryErrorText` gets a
   `polygon_with_holes` branch (`polygonValidation:results:status:hasHoles`), and any member whose
   `data` has no `reason` (this one, or EUDR-10's `point_area_over_limit` later) never reads it:
   `geometryErrorPoint` returns `null` and `geometryErrorText` falls back to `invalidGeometry`. The
   report change (`list-excluded-farms-in-report`) reuses `geometryErrorText` for the exclusion
   reason, so there is one wording. The `inconsistenciesTypes.polygon_with_holes` key covers the
   modal and the Excel export.

### Contract

- `PolygonWithHolesInconsistencyData { holes: int }` and
  `PolygonWithHolesInconsistency { type: Literal["polygon_with_holes"], farmIds: list[str], data }`
  in `polygons_validation/models.py`, added to the `PolygonInconsistency` union.
- Route, request and status codes of `/polygons_validation/validate` unchanged (200).
- `/farms/parse`: a new 400 cause, same message prefix.
- `pnpm contracts` regenerates `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts`; they go
  in the same commit as the model.

### Data shape

N/A beyond the contract above: no storage, no farm data kept.

### Signal tracing — `polygon_with_holes`

- **Emitter:** `get_geometry_inconsistencies` in `polygons_validation/helpers.py`.
- **Consumer:** the web's `farmValidationViews` (status `geometryError`), the summary cards, the
  geometry modal, the Excel export, `reconcileManualValidations`; in the next changes, the stage 2
  exclusion and the report's excluded section.
- **State change:** the farm becomes `NOT_VALID`; it can't be validated manually.
- **External record:** the status text in the results table and the inconsistency type in the
  exported Excel; the usage event's `invalidFarms` count goes up (`router.py:102-106`).

## Hazards (Step 2b)

- `apps/api/app/modules/polygons_validation/helpers.py`: edge cases of #72 and #86 (shared edges,
  holes in overlaps) are pinned by tests; the new check must not touch `detect_overlaps`.
  Evidence: `git log` 441913b1 (#72), 91796ca1 (#86).
- `apps/api/app/modules/polygons_validation/models.py`: EUDR-10 (#202) and EUDR-11 (#203) add
  union members in parallel → rebase conflict, resolved by keeping all members.
- `apps/api/app/utils/farms.py`: `_geojson_polygon` is also used for each MultiPolygon part
  (`farms.py:154`); the check must cover holes and every part. #86 introduced it.
- `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts`: generated; CI fails when stale
  (`CLAUDE.md`, Code conventions). Never edited by hand.
- `apps/api/tests/modules/test_polygons_validation.py`: `test_farm_with_a_hole_and_two_parts_is_valid`
  (`:466-473`) encodes the old rule and must change with the spec, not be deleted silently.
- `apps/web/src/utils/validationResults.ts`: not edited; `reconcileManualValidations` already
  treats any non-overlap as a geometry error, which is the desired behaviour (pinned by a test).
- `apps/web/src/utils/geometryErrors.ts`: rewritten by #208 (2026-11-30, `0723bce`); both
  functions read `data.reason` without a type guard beyond `empty_polygon`, so a member without
  `reason` throws at runtime unless guarded.
- `apps/web/src/components/page/polygonsValidation/GeometryInconsistencyModal.tsx`: reads
  `row?.data?.data?.reason` on the union (`:346-354`); with a member whose `data` has no `reason`
  the type-check must stay green and no empty disclosure may show.
- `apps/web/src/locales/{es,en}/polygonValidation.json`: translation parity test fails on a key in
  one locale only.
- Numeric baseline and regression suite: no hazard, no math changes.

## Risks / Trade-offs

- [Users with legitimate holes now see a geometry error and can't analyse those farms] → It is the
  decision (1a): TRACES rejects them; the status says why, and the report lists them as excluded.
- [An upload that used to pass now fails with 400 for an open GeoJSON ring] → The message names the
  problem; RFC 7946 requires closed rings, and WKT already behaved this way.
- [Rebase conflict with EUDR-10/11] → Union order is irrelevant; keep every member.

## Migration Plan

None: no stored state. Deploys with the rest of train 1 (release 2.1.0).
