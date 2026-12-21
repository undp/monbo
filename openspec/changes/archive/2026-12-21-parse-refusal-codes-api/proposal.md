## Why

When `POST /farms/parse` refuses a batch, the web can only show "No se pudieron procesar los datos de las parcelas" (`apps/web/src/api/farms.ts:23-25`): the reason is an English string in `detail`, different for every check, and some don't even name the farm. A team uploading the Colombian template hit `Invalid farm coordinates: Error parsing coordinates: A GeoJSON linear ring must be closed: its last position must equal its first` (`apps/api/app/modules/farms/validations.py:228-231`, `apps/api/app/utils/farms.py:185-189`) without being told which farm or why. The repo already answers coded refusals that the web translates for the geo import (`ImportIssue`, `apps/api/app/models/farms.py:151-161`) and the field admin (`FieldRefusal`, `apps/api/app/modules/admin/models.py:442-466`). The parse route needs the same.

## What Changes

- Every 400 of `POST /farms/parse` answers `detail` as an object `{ "code", "message", "params" }`: `code` names the rule, `message` is the English sentence (naming the farm), `params` carries the farm's ID and what the user needs to fix it.
- Invalid coordinates are split by reason: `open_ring`, `coordinates_out_of_range`, `geometry_type_mismatch`, and `invalid_coordinates` for anything else (WKT and GeoJSON alike).
- The polygon-generation 400, today a `{id, error, message}` object (`apps/api/app/utils/farms.py:240-247`), becomes `polygon_generation_error`; its `print` becomes a logger call.
- The route declares the 400 in the OpenAPI (`ParseRefusalResponse`); `openapi.json` and `schema.d.ts` regenerated.
- **BREAKING** for a client reading `detail` as a string. The only client is the web, whose next change reads the object.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `upload-fields`: a new requirement for the coded refusals of the parse route.
- `polygon-validation`: an open ring is refused with the `open_ring` code.

## Non-goals

- Reporting more than the first problem of a batch (the route stops at the first, as today).
- Changing what is accepted or refused: only the shape of the refusal changes.
- The 422 of the request model (wrong JSON types) keeps FastAPI's shape.
- Showing the refusal in the web: change `parse-refusal-messages-web`.

## Impact

- `apps/api/app/models/farms.py`, new `apps/api/app/modules/farms/refusals.py`, `apps/api/app/modules/farms/validations.py`, `apps/api/app/modules/farms/fields.py`, `apps/api/app/modules/farms/router.py`, `apps/api/app/utils/farms.py`.
- Generated contract: `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts`.
- Tests that read `detail` as a string (`tests/modules/farms/test_production_period.py`, `test_parse_fields.py`, `test_number_format.py`, `tests/regression/test_acceptance_fields.py`).
