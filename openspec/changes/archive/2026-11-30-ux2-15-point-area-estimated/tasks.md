Groups 1 and 2 are disjoint in files. Group 2 regenerates from group 1's models. Mutant commands run
from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`. It
resolves `apps/api/tests/**` to the API's pytest. Each `--find` literal is the code design.md
prescribes. If the final code spells it differently, use the equivalent single-site edit and record it
in your report. If `falsify.mjs` can't resolve a pytest file, apply the mutant by hand, run
`uv run pytest <path>` from `apps/api`, restore, and report it.

Tests are written first. A **fix tripwire** must be observed red against the pre-change tree. A
**regression guard** is green before the change and goes red under its mutant after it.

This change leaves the web's `tsc` red: the test fixtures that build a point need the new field.
`ux2-15b-point-area-estimated-web` fixes them. Don't touch web files here, except the generated
`schema.d.ts`.

## 1. The flag in the API

Files: apps/api/app/models/farms.py, apps/api/app/modules/farms/validations.py, apps/api/app/utils/farms.py, apps/api/tests/modules/farms/test_point_area.py, apps/api/tests/regression/test_regression.py

- [x] 1.1 Fix tripwire (red pre-change: the key is absent), new `tests/modules/farms/test_point_area.py`,
      in the style of `test_parse_origin.py` (`TestClient(app)`, `POST /farms/parse?locale=en`). A point
      farm (`geometryType` "Point", `farmCoordinates` "POINT (-75 4)"):
      - with no `area`: `polygon.areaEstimated` is `True` and `polygon.area` is `10000.0`;
      - with `area: ""`: `True`;
      - with `area: "2"`: `False` and `area` `20000.0`.

      Mutants (each alone):
      `--file apps/api/app/utils/farms.py --find 'areaEstimated=farm.areaEstimated,' --replace 'areaEstimated=False,' --test apps/api/tests/modules/farms/test_point_area.py`;
      `--file apps/api/app/modules/farms/validations.py --find 'return not area' --replace 'return area is None' --test apps/api/tests/modules/farms/test_point_area.py`.
- [x] 1.2 Fix tripwire (same file): a polygon farm's `polygon` has no `areaEstimated` key, and
      `openapi.render()`'s `PointSummary` schema lists `areaEstimated` in `required` with type
      `boolean`. Mutant (the line is unique: `PreProcessedFarmData`'s field has no default):
      `--file apps/api/app/models/farms.py --find 'areaEstimated: bool = False' --replace 'areaEstimated: bool | None = None' --test apps/api/tests/modules/farms/test_point_area.py`.
- [x] 1.3 Regression guard: `tests/test_openapi.py::test_response_fields_are_all_required` (`:86-114`)
      stays green with the new field. Mutant (the comment makes the two lines single-site):
      `--file apps/api/app/models/farms.py --find '    # `areaEstimated` has a default but is always sent: required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)' --replace '' --test apps/api/tests/test_openapi.py`.
- [x] 1.4 Regression guard: the numeric baseline (`tests/test_numeric_baseline.py`) and
      `tests/regression/test_regression.py` stay green. In `test_parse_response_keeps_the_full_farm_shape`
      (`:72-100`), add `"areaEstimated": False` to F04's `polygon`. F04 is a point with its area.
      **Do not regenerate** `expected_results.json` or the numeric baseline. Mutant:
      `--file apps/api/app/utils/farms.py --find 'area, radius = get_point_area_and_radius(float(farm.area))' --replace 'area, radius = get_point_area_and_radius(float(farm.area) + 1)' --test apps/api/tests/regression/test_regression.py`.
- [x] 1.5 Implement design.md Decisions 1–3 (`is_area_missing`, both models, `parse_base_information`).

## 2. The contract

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 2.1 Run `pnpm contracts` at the repository root. Check by reading:
      - `openapi.json`'s `PointSummary` gains `areaEstimated` (required, boolean);
      - `schema.d.ts`'s `PointSummary` gains `areaEstimated: boolean`;
      - nothing else changes in either file.
- [x] 2.2 From `apps/api`, `uv run python -m app.openapi --check` passes.

## 3. Checks

Files: (none expected)

- [x] 3.1 From `apps/api`, these pass:
      - `uv sync --frozen`
      - `uv run pytest`
      - `uv run ruff check .`
      - `uv run black --check .`
      - `uv run mypy app`
      - `uv run python -m app.openapi --check`

      The web's checks run after `ux2-15b`. Then `openspec validate ux2-15-point-area-estimated --strict`
      passes.
