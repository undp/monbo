## Context

- **Where the default is decided.** `validate_area` returns `FarmDefaults.DEFAULT_POINT_AREA_HECTARES`
  (1.0, `app/config/constants.py:1-6`) when `not area` (`app/modules/farms/validations.py:199-223`),
  so empty, `None` and `0` all default. `validate_farms` builds `PreProcessedFarmData(…,
  area=validate_area(farm.area, locale), …)` (`validations.py:275-293`). From there on, only the
  hectares travel: `PreProcessedFarmData.area: float` (`app/models/farms.py:89-106`).
- **Where the summary is built.** `parse_base_information` turns those hectares into m² and a radius,
  and builds `PointSummary(type="point", details=…, area=area)` (`app/utils/farms.py:206-217`).
  `PointSummary` is used only there (`app/models/farms.py:9-14`) and appears only in responses:
  `FarmData.polygon` (`app/models/farms.py:65`), the `response_model` of `/farms/parse`
  (`app/modules/farms/router.py:14`).
- **Contract rules.**
  - A response field with a default must be required in the document (`apps/api/README.md:309-312`).
  - `tests/test_openapi.py:86-114` fails when a response schema has an optional field.
  - `tests/test_openapi.py:22-28` already names `PointSummary`.
  - `pnpm contracts` regenerates `openapi.json` and `schema.d.ts` (`apps/api/README.md:298-307`).
- **Tests that pin the response.**
  - `tests/regression/test_regression.py:72-100` compares `/farms/parse`'s whole answer for F04 (a
    point with its area) to a dict.
  - `tests/regression/expected_results.json` keeps only `type` and `area_m2` per farm, and is not
    regenerated.

## Goals / Non-Goals

**Goals:** the flag, end to end through the contract, decided by the same check that applies the
default.

**Non-Goals:** see the proposal. The web display is `ux2-15b`.

## Decisions

### 1. One check, two uses

In `validations.py`:

```python
def is_area_missing(area: str | int | float | None) -> bool:
    """No area in the row: the point gets the default one."""
    return not area
```

`validate_area` uses `if is_area_missing(area): return FarmDefaults.DEFAULT_POINT_AREA_HECTARES`, and
`validate_farms` passes `areaEstimated=is_area_missing(farm.area),` to `PreProcessedFarmData`.

### 2. The models

- `PreProcessedFarmData` gains `areaEstimated: bool`, without a default: `validate_farms` is its only
  constructor and always passes it. Its comment says it is true when `area` is the default.
- `PointSummary` gains:

```python
    # `areaEstimated` has a default but is always sent: required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)
    ...
    # True when the row had no area and `area` is the default point area
    areaEstimated: bool = False
```

- *Rejected: a required field with no default.* The repository declares always-sent response fields
  as a default plus `json_schema_serialization_defaults_required`, for example `FarmOrigin.fileName`
  (`app/models/farms.py:42-47`). The document still marks the field required.
- *Rejected: the web guessing from `area == 10000`.* A row that gives exactly 1 ha would read as
  estimated, and the web would hard-code the API's default.

### 3. The summary

`parse_base_information` passes `areaEstimated=farm.areaEstimated,` to `PointSummary`. The polygon
branch is unchanged.

### 4. Regeneration

`pnpm contracts` at the repository root rewrites `apps/api/openapi.json` and
`apps/web/src/api/schema.d.ts`. Both files go into this change's commit with the model.
`uv run python -m app.openapi --check` must pass.

## API contract

| | |
|---|---|
| Route | `POST /farms/parse?locale=<es\|en>` (unchanged) |
| Request | `list[InputFarmData]` (unchanged; `area` stays optional) |
| Response | `200`, `list[FarmData]`. For a point, `polygon` is `{ "type": "point", "details": {…}, "area": <m²>, "areaEstimated": <bool> }`. For a polygon, unchanged. |
| Errors | Unchanged: `400` for an invalid area, coordinates or date, as `validate_area` and `validate_farm_coordinates` raise today. |
| Compatibility | Additive. An older web ignores the field. The web regenerates its types in this change. |

## Data shape

- `PointSummary` gets `areaEstimated: bool` (response; required in the schema, defaults to `False` in
  the model).
- `PreProcessedFarmData` gets `areaEstimated: bool` (internal).

Nothing is stored: the API keeps no farm data.

## Cross-stack wiring

The generated `components["schemas"]["PointSummary"]` gains `areaEstimated: boolean`. The web reads it
in `ux2-15b`, through `FarmData["polygon"]` (`interfaces/Farm.ts` re-exports the generated types).

## Signal tracing

- **Emitter:** the API's `/farms/parse` (`parse_base_information`) sets `areaEstimated`.
- **Consumer:** the web's stage 1 results table (`ux2-15b`) shows "<area> (estimado)" with a tooltip
  when it is `true`.
- **State change:** none. It is a display flag: no verdict, counter or gate reads it.
- **External record:** the user sees the mark in the results table. Nothing is logged or stored.

## Failure modes

- **An area of `"0"` as text.** `not "0"` is `False`, so the area is parsed as 0, as today, and the
  flag is `false`. This is unchanged behaviour. The flag follows exactly the check that applies the
  default, so it never says "estimated" for a number the user gave.
- **A stale `openapi.json`.** CI's `python -m app.openapi --check` and the web's schema check fail.

## Risks / Trade-offs

- [Web `tsc` breaks between `ux2-15` and `ux2-15b`] → Accepted: only the batch's final tree must
  compile. `ux2-15b` comes right after.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/models/farms.py` | A response field with a default left optional in the document; the discriminated union of summaries. | `tests/test_openapi.py:59-64`, `:86-114`; 07b912f, 95f868e. |
| `apps/api/app/modules/farms/validations.py` | The area parsing is locale-aware and raises 400 on bad input; the default must not change. | `validations.py:199-223`; 32ff5fb. |
| `apps/api/app/utils/farms.py` | Point area and radius feed the analysis circle: the numeric baseline and regression suite pin them. | `tests/test_numeric_baseline.py`, `tests/regression/`; 95f868e, 91796ca. |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | Must be regenerated together, or both CI jobs fail. | `apps/api/README.md:298-307`; `CLAUDE.md` "A contract change commits the model, openapi.json and schema.d.ts together". |
| `apps/api/tests/regression/test_regression.py` | Its F04 dict compares the whole answer. Only the dict changes; `expected_results.json` is not regenerated. | `test_regression.py:72-100`. |
| `apps/api/tests/modules/farms/test_point_area.py` (new) | — | No known hazard. |
