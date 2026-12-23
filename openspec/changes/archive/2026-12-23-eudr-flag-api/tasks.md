Groups 1–2 write disjoint files. Group 3 writes generated files only. Group 4 writes test files only. Run API commands from `apps/api` and `pnpm contracts` from the repository root. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>` (paths relative to `apps/api`).

## 1. Model and storage

Files: apps/api/app/models/fields.py, apps/api/app/modules/layers/fields.py, apps/api/app/modules/maps/helpers.py

- [x] 1.1 In `app/models/fields.py`, add `eudr: bool` to `_UploadFieldBase`, after `inReport`, with the description of design D1. Done when `uv run python -m app.openapi` lists `eudr` among the required properties of the three field schemas.
- [x] 1.2 In `app/modules/layers/fields.py` (design D1):
  - add, written exactly, `_CORE_EUDR = frozenset({"producer", "coordinates"})` next to `_CORE_REQUIRED`, and `"eudr": field_id in _CORE_EUDR` in `_core_field`;
  - add, written exactly, `_BUILTIN_EUDR_BY_DEFAULT = frozenset({"productionDate", "production", "cropType"})` next to `_BUILTIN_REQUIRED_BY_DEFAULT`;
  - give `_StoredBuiltin` and `_StoredCustom` `eudr: bool = False`;
  - extend the `mode="before"` validator of `_StoredBuiltin` so a missing `eudr` becomes `data.get("id") in _BUILTIN_EUDR_BY_DEFAULT` (a present `null` stays invalid);
  - write `"eudr": entry.enabled and entry.eudr` in both `_builtin_field` and `_custom_field`;
  - in `parse_fields`, write the end-date update exactly as `by_id["productionDateEnd"].update(enabled=False, required=False, in_report=False, eudr=False)` (black may wrap it; keep `eudr=False` as the last keyword);
  - mention `eudr` in the module docstring.
- [x] 1.3 In `app/modules/maps/helpers.py`, add `"eudr": field["eudr"]` to `common` in `to_public_field`. Done when `uv run mypy app` passes.

## 2. Admin update

Files: apps/api/app/modules/admin/models.py, apps/api/app/modules/admin/fields.py

- [x] 2.1 In `app/modules/admin/models.py`, add `eudr: bool | None = Field(default=None, description="Omitted keeps it.")` to `FieldUpdate` and write the null check exactly as `for name in ("required", "inReport", "eudr"):` (design D2).
- [x] 2.2 In `app/modules/admin/fields.py`'s `update_field`, after the `inReport` copy, add `if body.eudr is not None:` followed by, written exactly, `changes["eudr"] = body.eudr`. Mention `eudr` in the route's docstring. `create_field` writes no `eudr` key.

## 3. Generated artefacts

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts, apps/web/src/test/fixtures/defaultUploadFields.json, apps/web/src/test/fixtures/acceptanceUploadFields.json

- [x] 3.1 From the root, run `pnpm contracts`. Then, from `apps/api`, run `uv run python -m tests.modules.layers.fields_fixture` and `uv run python -m tests.regression.acceptance_fields`. Commit the four files with the change. Done when `uv run python -m app.openapi --check` passes and the two fixtures differ from before only by the `eudr` keys (true on `producer`, `coordinates`, `productionDate`, `production`, `cropType` in the default; CO's acceptance fixture keeps its meaning).

## 4. Tests

Files: apps/api/tests/modules/layers/test_fields.py, apps/api/tests/modules/admin/test_fields.py, apps/api/tests/modules/farms/test_parse_fields.py

- [x] 4.1 `tests/modules/layers/test_fields.py`:
  - add `EUDR_IDS = {"producer", "coordinates", "productionDate", "production", "cropType"}` and assert in `assert_default` that the ids with `eudr` true are exactly `EUDR_IDS` ("The default configuration");
  - **fix tripwire** (new behaviour, red before) "a bare stored entry keeps its EUDR default": `{"id": "cropType"}` and `{"id": "region"}` give `True` and `False`. Mutant: `--file app/modules/layers/fields.py --find '_BUILTIN_EUDR_BY_DEFAULT = frozenset({"productionDate", "production", "cropType"})' --replace '_BUILTIN_EUDR_BY_DEFAULT = frozenset({"productionDate", "production"})' --test tests/modules/layers/test_fields.py`;
  - **fix tripwire** "a stored flag": `region` and a custom `lote` with `"eudr": true` give `True`;
  - **fix tripwire** "a disabled field is not marked": `{"id": "cropType", "enabled": false}` gives `False`. Mutant: `--find '"eudr": entry.enabled and entry.eudr' --replace '"eudr": entry.eudr'` on the same file and test (the first occurrence, in `_builtin_field`);
  - **fix tripwire** "the end date follows the start date": `productionDate` disabled and `{"id": "productionDateEnd", "eudr": true}` give `False`. Mutant: `--find 'in_report=False, eudr=False' --replace 'in_report=False'` (adjust `--find` to the exact text black left on that line);
  - **fix tripwire** "a core entry can't change its flag": `{"id": "producer", "eudr": false}` and `{"id": "area", "eudr": true}` load valid with `True` and `False`. Mutant: `--find '_CORE_EUDR = frozenset({"producer", "coordinates"})' --replace '_CORE_EUDR = frozenset({"producer"})'`;
  - "a non-boolean flag": `{"id": "region", "eudr": "true"}` gives the default configuration with one problem naming `entry 0 ('region')`.
- [x] 4.2 `tests/modules/admin/test_fields.py`:
  - add `"eudr": False` to the expected body of the create test (`TestCreate`, the equality at `:103-112`);
  - in `TestUpdate`, **fix tripwire** "marking a field": `PUT /admin/fields/region` with `{"eudr": true}` returns `eudr: true`, and `stored(...)` shows the `region` entry with `"eudr": True` and its other keys unchanged. Mutant: `--file app/modules/admin/fields.py --find 'changes["eudr"] = body.eudr' --replace 'pass' --test tests/modules/admin/test_fields.py`;
  - "unmarking a default": `PUT /admin/fields/cropType` with `{"eudr": false}`, then `public_fields(client)` shows `cropType` with `eudr: False`;
  - **fix tripwire** "a null flag": `{"eudr": null}` answers 422 and the file's bytes don't change (`raw_bytes`). Mutant: `--file app/modules/admin/models.py --find 'for name in ("required", "inReport", "eudr"):' --replace 'for name in ("required", "inReport"):'`;
  - "a core field": `PUT /admin/fields/producer` with `{"eudr": false}` answers 400 and writes nothing.
- [x] 4.3 Fix any other equality in these two files that pins a whole field and now lacks `eudr`, by adding the expected value. Never loosen an assertion.
- [x] 4.4 `tests/modules/farms/test_parse_fields.py`: **regression guard** "the EUDR flag doesn't require the data": with `configure(co, {"id": "region", "eudr": True})`, a farm sent without `region` answers 200 with `region` `None`. Mutant (post-change tree): `--file app/modules/farms/fields.py --find 'elif field["required"] and any(' --replace 'elif (field["required"] or field["eudr"]) and any(' --test tests/modules/farms/test_parse_fields.py`.
- [x] 4.5 Done when, from `apps/api`, `uv run pytest`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app` and `uv run python -m app.openapi --check` pass. The web type-check goes green only once `eudr-flag-web-types` lands.
