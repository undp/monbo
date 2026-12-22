## Context

Every refusal of `POST /farms/parse` (`apps/api/app/modules/farms/router.py`, `parse_farms` → `parse_farms_validation` → `parse_base_information`) today:

| Where | Current `detail` |
| --- | --- |
| `validations.py:44-47` `validate_locale` | `Invalid locale: …` |
| `validations.py:62-65` `validate_unique_ids` | `Duplicate farm IDs found: [...]` |
| `validations.py:115-121` `ensure_farm_ids` | the 10,000 random-IDs cap |
| `validations.py:148-171` `validate_production_period` | `Farm X: invalid production date '…'…`, `…invalid production end date…`, `…end date … is before the start date …` |
| `validations.py:176-189` `validate_production_quantity` | `Production quantity must be a valid number: …` (no farm) |
| `validations.py:194-210` `validate_country_code` | `'XX' is not a valid ISO 3166-1 alpha-2 country code` (no farm) |
| `validations.py:214-231` `validate_farm_coordinates` | `Invalid farm coordinates: Error parsing coordinates: …` (no farm) |
| `validations.py:236-258` `validate_area` | `Area must be a valid number: …` (no farm) |
| `validations.py:261-272` `validate_documents` | `Invalid document URL: …` (no farm) |
| `fields.py:50-56` `fail(...)` and `fields.py:59-73` | `Farm X: the field 'label' (key) is required / is longer than N characters / must be a valid number / must be a finite number / must be text / must be a date… / must be an http or https link`, `…attributes has N entries…`, `…unknown attribute 'k'.` |
| `utils/farms.py:240-247` `parse_base_information` | `{"id", "error": "polygon-generation-error", "message"}` after a `print(e)` |

Coordinates errors are `ValueError`s raised in `apps/api/app/utils/farms.py`: empty (`:87`), unsupported format (`:96`), all wrapped as `Error parsing coordinates: …` (`:100-101`); type mismatch (`:110-113`); out of range (`:129-132`); GeoJSON shape errors (`:146`, `:155`, `:164`, `:172`, `:179`, `:183`); open GeoJSON ring (`:186-189`). An open WKT ring fails inside `wkt.loads` (GEOS: "Points of LinearRing do not form a closed linestring").

Precedents: `FieldRefusal` with a `Literal` code, `message`, `params`, and `json_schema_serialization_defaults_required` (`apps/api/app/modules/admin/models.py:442-466`), declared with `responses={400: {"model": FieldRefusalResponse}}` (`apps/api/app/modules/admin/fields.py:381`).

## Decisions

1. **Model** in `apps/api/app/models/farms.py`, beside `ImportIssue`:
   - `ParseRefusal(BaseModel)` with `model_config = ConfigDict(json_schema_serialization_defaults_required=True)`, `code: ParseRefusalCode`, `message: str`, `params: dict[str, str | int | float] = {}`;
   - `ParseRefusalCode = Literal[...]` with the codes of Decision 3;
   - `ParseRefusalResponse(BaseModel)` with `detail: ParseRefusal`.
   `parse_farms` declares `responses={400: {"model": ParseRefusalResponse}}`.
2. **One helper**: `apps/api/app/modules/farms/refusals.py` with `def refuse(code: ParseRefusalCode, message: str, **params: str | int | float) -> HTTPException`, which returns `HTTPException(status_code=400, detail=ParseRefusal(code=code, message=message, params=params).model_dump())`. Every site above raises `refuse(...)` (chained `from exc` where there is one). No string `detail` stays in the parse path.
3. **Codes and params** (`farmId` is always `str(farm.id)`; echoed values are cut to 40 characters, as `MAX_ECHOED`/`MAX_ECHOED_DATE` do today):
   - `invalid_locale` {`locale`}; `duplicate_ids` {`ids`: the IDs joined with ", "}; `too_many_farms_without_id` {`max`: 10000};
   - `invalid_production_date` {`farmId`, `value`}; `invalid_production_date_end` {`farmId`, `value`}; `production_end_before_start` {`farmId`, `start`, `end`} (ISO dates);
   - `invalid_production_quantity` {`farmId`, `value`}; `invalid_area` {`farmId`, `value`}; `invalid_country` {`farmId`, `value`};
   - `open_ring` {`farmId`}; `coordinates_out_of_range` {`farmId`, `lng`, `lat`}; `geometry_type_mismatch` {`farmId`, `declared`, `actual`}; `invalid_coordinates` {`farmId`};
   - `invalid_document_url` {`farmId`, `url`};
   - `field_required`, `field_invalid_number`, `field_invalid_date`, `field_invalid_link`, `field_invalid_text` {`farmId`, `key`, `field` (the label in the request's locale)}; `field_too_long` {same + `max`}; `too_many_attributes` {`farmId`, `count`, `max`}; `unknown_attribute` {`farmId`, `key`};
   - `polygon_generation_error` {`farmId`}.
4. **Messages.** `message` is the English sentence the route answered before, prefixed `Farm <id>: ` where it didn't name the farm. It stays the fallback for logs and unknown clients.
5. **Coordinate reasons.** `apps/api/app/utils/farms.py` gets `class CoordinatesError(ValueError)` with `reason: Literal["open_ring", "coordinates_out_of_range", "geometry_type_mismatch", "invalid_coordinates"]` and `params: dict[str, str | float]`. The open GeoJSON ring, the out-of-range and the type-mismatch checks raise it with their reason; the catch-all wrapper at `:100-101` re-raises a `CoordinatesError` unchanged and turns a GEOS error whose text contains `closed linestring` into `open_ring`, anything else into `invalid_coordinates`. Its message keeps today's text. `validate_farm_coordinates(farm_id, ...)` maps `reason` to the code.
6. **Signature changes carry the farm ID** where it is missing: `validate_production_quantity`, `validate_area`, `validate_country_code`, `validate_farm_coordinates`, `validate_documents` take `farm_id: str` first; `parse_farms_validation` passes `str(farm.id)`. `validate_production_quantity` and `validate_area` keep the `locale` parameter that `locale-decimal-numbers-api` gives back (`validate_area(farm_id, area, locale)`), and their message keeps the locale's hint from `parse_float_string`.
7. **`fields.py`.** `fail(code, problem, field, **params)`; `_read_value` / `_read_number` pass the matching `field_invalid_*` or `field_too_long` code.
8. **Logging.** The `print(e)` in `parse_base_information` becomes `logger.warning(...)` from `app/config/logger.py`, without farm data beyond the ID.

### Rejected alternatives

- **Keep string details and have the web show them**: English in a Spanish page (CLAUDE.md, i18n rule), rejected by the user.
- **Report every problem of the batch**: a larger contract change; the readers already catch most problems per row before the API.
- **A `farmId` top-level field**: the repo's coded refusals carry everything in `params`.

## API contract

`POST /farms/parse`: request and 200 response unchanged. 400 response: `{"detail": {"code": <ParseRefusalCode>, "message": str, "params": {…}}}`, declared as `ParseRefusalResponse`. 422 unchanged. A contract change: commit the model, `openapi.json` and `schema.d.ts` together (`pnpm contracts`).

Data shape: no stored data. Cross-stack wiring: the web reads it in `parse-refusal-messages-web`.

## Hazards (per touched file)

- `apps/api/app/models/farms.py`: a defaulted field the response always sends must be required in the OpenAPI (`tests/test_openapi.py`); hence `json_schema_serialization_defaults_required`.
- `apps/api/app/modules/farms/validations.py`: every 400 must stay a 400 chained with `from exc`, never a 500 (CLAUDE.md); invalid input order matters for which refusal comes first: keep the current order.
- `apps/api/app/modules/farms/fields.py`: a huge number must stay a 400 (`fields.py:126-129`, upload-fields "A number too large").
- `apps/api/app/utils/farms.py`: `parse_farm_coordinates_string` is called only by `validate_farm_coordinates` (`validations.py:224`) and by `tests/modules/test_polygons_validation.py` (lines 208-811), which expect `ValueError` with today's texts (e.g. `pytest.raises(ValueError, match=...)` around lines 762-805): `CoordinatesError` subclasses `ValueError` and keeps the message, so they keep passing.
- `apps/api/app/modules/farms/router.py`: docstring and `responses` change `openapi.json`.
- `apps/api/tests/regression/test_acceptance_fields.py`: EUDR acceptance; the meaning of its cases doesn't change, only how `detail` is read (CLAUDE.md, Testing).
- Usage events (`apps/api/app/modules/usage/tracking.py:68-81`) record only the status: no farm data reaches an event.

## Risks / Trade-offs

- The refusal echoes user values (ID, date, URL) back to the same browser that sent them; nothing is stored or logged beyond the ID.
- The GEOS message match for WKT open rings depends on GEOS wording; a test pins it.

## Signal tracing

- **Emitter:** `refuse(...)` in the parse path (API).
- **Consumer:** the web's `generateFarmsData` (change `parse-refusal-messages-web`) reads `code`/`params` and shows a translated message.
- **State change:** none server-side; the upload stops as today.
- **External record:** the user-visible message in the web; the OpenAPI documents the codes.
