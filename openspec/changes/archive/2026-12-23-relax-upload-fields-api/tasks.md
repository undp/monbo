Groups 1–3 write disjoint files from each other. Group 4 writes generated files only. Groups 5–6 write test files only. Run every API command from `apps/api`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`.

## 1. Field kinds and storage

Files: apps/api/app/models/fields.py, apps/api/app/modules/layers/fields.py

- [x] 1.1 In `app/models/fields.py`, set `CoreFieldId = Literal["id", "producer", "coordinates", "area", "documents"]` and `BuiltinFieldId = Literal["productionDate", "productionDateEnd", "production", "cropType", "region", "association"]`. Done when `CORE_FIELD_IDS | BUILTIN_FIELD_IDS` still has the same 11 ids (design D1).
- [x] 1.2 In `app/modules/layers/fields.py`:
  - set `_CORE_REQUIRED = frozenset({"producer", "coordinates"})`;
  - add, written exactly, `_BUILTIN_REQUIRED_BY_DEFAULT = frozenset({"productionDate", "production", "cropType"})`;
  - give `_StoredBuiltin` a `model_validator(mode="before")` that fills a missing `required` with `id in _BUILTIN_REQUIRED_BY_DEFAULT`. A present `null` stays invalid (design D2).
  - Update the module docstring (core = the fields the app needs: id, producer, coordinates, area, documents).
- [x] 1.3 In `parse_fields`, after `_ordered(entries)`, force the effective `productionDateEnd` to `enabled`, `required` and `in_report` false when the effective `productionDate` is disabled, without touching stored entries (design D4). Write the condition exactly as `end_follows_start = not by_id["productionDate"]["enabled"]`, where `by_id` maps each effective field's id to it (the mutant in 5.2 targets this line). Done when the default list (`DEFAULT_FIELDS`) is unchanged except for the kinds of the five moved ids.

## 2. Admin routes

Files: apps/api/app/modules/admin/fields.py

- [x] 2.1 In `set_field_enabled`, write the check exactly as `if key == "productionDateEnd" and body.enabled and not _find(parse_fields(raw).fields, "productionDate")["enabled"]:`, i.e. when the end date is enabled while the effective `productionDate` is disabled, and the effective `productionDate` is disabled, raise `_bad_request("'productionDateEnd' can't be enabled while 'productionDate' is disabled")` before `_replace`.
- [x] 2.2 Update the docstrings of `update_field`, `set_field_enabled` and `delete_field` and the module docstring to the new kinds (the four production fields are builtin without a label; `documents` is core). No other logic change: `_refuse_core` now covers `documents`, and the `label` branch (`admin/fields.py:520-527`) already refuses a label outside `SINGLE_COLUMN_BUILTINS`.

## 3. Farm contract and parse

Files: apps/api/app/models/farms.py, apps/api/app/modules/farms/fields.py, apps/api/app/modules/farms/validations.py

- [x] 3.1 In `app/models/farms.py`:
  - `FarmData`: `cropType: str | None`, `productionPeriod: ProductionPeriod | None`, `production: float | None` and `productionQuantityUnit: str | None`, all without a default;
  - `InputFarmData`: `productionDate: Optional[str] = None`, `productionQuantity: int | float | str | None = None`, `productionQuantityUnit: Optional[str] = None` and `cropType: Optional[str] = None`;
  - `PreProcessedFarmData`: nullable like `FarmData`.
  - Done when `uv run mypy app` passes (design D6).
- [x] 3.2 In `app/modules/farms/fields.py`, extend `FarmFields` and `validate_farm_fields` (design D5):
  - each builtin id maps to its raw values (`production` → quantity and unit);
  - a disabled builtin's values become `None`;
  - a required one with any half blank raises `field_required` (`fail(...)`, label in the locale);
  - `documents` is no longer a builtin: always kept.
- [x] 3.3 In the same function, after the loop, apply the pairing rules for enabled fields:
  - quantity present and unit blank → `field_required` on `production`;
  - unit present and quantity blank → both `None`;
  - end date present and start date blank → `field_required` on `productionDate`.
  - Write the unit check exactly as `if not _is_blank(quantity) and _is_blank(unit):` (the mutant in 6.3 targets it).
- [x] 3.4 In `app/modules/farms/validations.py`, build `PreProcessedFarmData` from `farm_fields`:
  - `productionPeriod=None` when no start date is left, otherwise `validate_production_period(...)`;
  - `productionQuantity=None` when no quantity is left, otherwise `validate_production_quantity(...)`;
  - unit and crop type from `farm_fields`, blank text normalized to `None`.
  - Keep the refusal order: coordinates, area, country, fields, period, quantity, documents. Update the docstring.

## 4. Generated contract artefacts

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts, apps/web/src/test/fixtures/defaultUploadFields.json, apps/web/src/test/fixtures/acceptanceUploadFields.json

- [x] 4.1 From the repo root, run `pnpm contracts`. Done when `uv run python -m app.openapi --check` passes and `schema.d.ts` shows `FarmData.cropType: string | null` and the new `CoreUploadField.id` / `BuiltinUploadField.id` enums. Don't edit either file by hand.
- [x] 4.2 From `apps/api`, run `uv run python -m tests.modules.layers.fields_fixture` and `uv run python -m tests.regression.acceptance_fields`. Done when the only diff in both fixtures is the `kind` of `productionDate`, `productionDateEnd`, `production`, `cropType` (now `builtin`) and `documents` (now `core`), and every flag and label is unchanged.

## 5. Tests: storage and admin

Files: apps/api/tests/modules/layers/test_fields.py, apps/api/tests/modules/admin/test_fields.py

- [x] 5.1 `tests/modules/layers/test_fields.py`: update `CORE_IDS`/`REQUIRED_IDS` (`:29-39`) to the new kinds.
  - Add **regression guard** `test_a_bare_production_entry_keeps_its_default_flags`: `parse_fields([{"id": "productionDate"}, {"id": "production"}, {"id": "cropType"}, {"id": "productionDateEnd"}])` gives the first three required, enabled and in the report, and the end date optional. Green before the change (they were core). Mutant: `--file app/modules/layers/fields.py --find 'frozenset({"productionDate", "production", "cropType"})' --replace 'frozenset({"productionDate", "production"})'`, red on this test.
  - Add `test_documents_flags_are_ignored` (scenario "Stored flags of documents are ignored"), **fix tripwire**, red before the change.
  - Add `test_production_fields_take_flags` (scenario "A production field turned off"), **fix tripwire**, red before.
  - Add `test_label_on_crop_type_invalidates_the_file`, **regression guard**.
- [x] 5.2 Same file: add **fix tripwire** `test_end_date_follows_a_disabled_start_date` (scenario "The start date disabled"): the effective end date is disabled, the file is valid, and `is_default` is false. Red before. Mutant: `--file app/modules/layers/fields.py --find 'end_follows_start = not by_id["productionDate"]["enabled"]' --replace 'end_follows_start = False'`.
- [x] 5.3 `tests/modules/admin/test_fields.py`:
  - move `cropType`/`production` out of `test_core_field_is_locked` (`:456-470`) and add `documents` to it;
  - make `test_label_on_a_field_that_has_none` (`:383-395`) use `cropType` and check that a flag-only PUT on `cropType` stores no `label`;
  - make `test_a_builtin_field_is_refused` (`:1041`) cover `cropType` instead of `documents`, and `test_a_core_field_is_refused` cover `documents`;
  - add **fix tripwire** `test_end_date_cant_be_enabled_while_start_is_disabled` (400, file bytes unchanged). Red before. Mutant: `--file app/modules/admin/fields.py --find 'key == "productionDateEnd" and body.enabled' --replace 'key == "__never__" and body.enabled'`.
  - add `test_disabling_production_keeps_other_flags` (PATCH `production` `enabled: false` and back; stored `required` unchanged).

## 6. Tests: parse route

Files: apps/api/tests/modules/farms/test_parse_fields.py, apps/api/tests/modules/farms/test_production_period.py

- [x] 6.1 `tests/modules/farms/test_parse_fields.py`: replace `test_required_documents_cannot_be_empty` (`:88-93`) and `test_disabled_documents_are_dropped_without_checking_them` (`:116-123`) with `test_stored_documents_flags_neither_require_nor_drop` (scenario "Stored flags can't disable documents": `ftp://` URL → 400 `invalid_document_url`; no document → 200).
- [x] 6.2 Same file, new class `TestProductionFields`, one test per scenario of "The parse route validates each farm against its country's fields" and "Disabled fields are dropped from the farm" about production:
  - required date blank → `field_required` with `key` `productionDate` (**fix tripwire**);
  - optional fields left out → 200 with four nulls (**fix tripwire**);
  - disabled date with `soon`/`later` → 200, `productionPeriod` null;
  - disabled end date → single date;
  - disabled production with `abc` → 200, nulls;
  - unit without quantity → nulls;
  - end without start → `field_required` on `productionDate`;
  - a country without `fields.json` returns the same `FarmData` as before for a full farm (**regression guard**).
- [x] 6.3 Same class: **fix tripwire** `test_quantity_without_unit_is_refused`: CO with `{"id": "production", "required": false}`, a farm with `productionQuantity` `12` and no unit → 400 `field_required` on `production` (the required check can't catch it, so only the pairing rule does). Red before (the old model answered 422). Mutant: `--file app/modules/farms/fields.py --find 'if not _is_blank(quantity) and _is_blank(unit):' --replace 'if False:'`.
- [x] 6.4 `tests/modules/farms/test_production_period.py`: add the scenario "No production date in an optional field" (200, `productionPeriod` null, **fix tripwire**). Add a contract test through `create_app().openapi()` that `FarmData` lists `productionPeriod`, `production`, `productionQuantityUnit` and `cropType` as required, each allowing `null` (**fix tripwire**; scenario "The contract"). Done when `uv run pytest`, `ruff`, `black --check`, `mypy app` and `python -m app.openapi --check` pass in `apps/api`.
