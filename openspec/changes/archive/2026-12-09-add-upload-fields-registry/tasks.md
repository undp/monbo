Groups 1 to 3 write disjoint files. Group 4 writes the generated contracts and depends on
groups 1 to 3. Every test lives in `apps/api/tests/modules/layers/test_fields.py`, except
group 5's openapi assertion.

The tripwires below are **regression guards** for new behaviour: green on the
post-change tree, red under their named mutant (run with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`).
If black or the implementation forces a slightly different literal, adjust the
`--find` string to the actual line and keep the same minimal edit.

## 1. Models and parsing

Globs: apps/api/app/models/fields.py, apps/api/app/modules/layers/fields.py

- [x] 1.1 `app/models/fields.py`:
  - add the `CoreFieldId` literal (8 ids), the `BuiltinFieldId` literal (`region`,
    `association`, `documents`) and the `CustomFieldType` literal;
  - add `CoreUploadField`, `BuiltinUploadField` and `CustomUploadField` with `label`,
    `enabled`, `required`, `inReport` and `json_schema_serialization_defaults_required=True`;
  - add the `UploadField` discriminated union on `kind` (design D-h);
  - reuse `LocalizedText` from `app.models.categories`;
  - add no `visibleInTable`.
- [x] 1.2 `app/modules/layers/fields.py` constants, each on its own line:
  - `FIELDS_FILENAME`, `CORE_FIELD_IDS` and `BUILTIN_FIELD_IDS`;
  - `SINGLE_COLUMN_BUILTINS = frozenset({"region", "association"})`;
  - `CUSTOM_KEY_PATTERN` and `RESERVED_CUSTOM_KEYS`;
  - `CUSTOM_FIELDS_MAX = 10` and `EXAMPLE_MAX_LENGTH = 100`;
  - `LABEL_MAX_LENGTH`, imported from `categories.py`.
- [x] 1.3 Add the strict stored models (`extra="ignore"`) for core, builtin and custom
  entries (design D-b):
  - the core model reads only `id`;
  - the builtin model accepts a label only on `SINGLE_COLUMN_BUILTINS`;
  - the custom model applies the key pattern and rejects reserved keys.
- [x] 1.4 Add `DEFAULT_FIELDS` (design D-f), with one `LocalizedText(es=..., en=...)` per
  label and the core required flags of design D-e.
- [x] 1.5 Add `FieldsFile` (frozen dataclass: `readable`, `is_default`, `fields`, `errors`).
  Add `parse_fields(content) -> FieldsFile`:
  - it dispatches each entry by `id` and collects every problem;
  - it applies the repeated-id rule and the custom cap;
  - it orders the fields through a single `_ordered(entries)` function (design D-c);
  - it computes effective flags (design D-e).
  - On any problem, it returns the default with `is_default=True` and all the errors.
  - Also add `default_fields_file()` for the missing-file case.

## 2. Reading in the store

Globs: apps/api/app/modules/layers/store.py

- [x] 2.1 Add `LayerStore.fields_path`, `_fields_cache`, `_fields_read_error`, and
  `read_fields() -> FieldsFile`, built on the `read_categories` model:
  - it takes the lock and caches on mtime and size;
  - a missing file gives the default;
  - an `OSError` is not cached, is logged once, and its error carries no path;
  - a `ValueError` (not JSON or not UTF-8) gives the default plus an error;
  - every problem is logged once per file version.
- [x] 2.2 Add `LayersRoot.country_fields(code) -> list[dict]`: the default in the flat
  layout and for a country not in `enabled_countries()`, otherwise the store's effective
  fields (design D-g).

## 3. Route

Globs: apps/api/app/modules/maps/fields.py, apps/api/app/modules/maps/__init__.py, apps/api/app/modules/maps/helpers.py

- [x] 3.1 `helpers.py`: add `to_public_field(field: dict) -> UploadField`, mapping
  snake_case to camelCase.
- [x] 3.2 `maps/fields.py`: add `GET ""` with
  `country: Query(pattern=COUNTRY_CODE_PATTERN)` and `response_model=list[UploadField]`,
  with a docstring like `get_categories`. Mount it at `/fields` with tag `Maps Module` in
  `maps/__init__.py`.

## 4. Contracts and the shared fixture

Globs: apps/api/openapi.json, apps/web/src/api/schema.d.ts, apps/api/tests/modules/layers/fields_fixture.py, apps/web/src/test/fixtures/defaultUploadFields.json

- [x] 4.1 Run `pnpm contracts` from the repository root, and commit `openapi.json` and
  `schema.d.ts` with the code.
- [x] 4.2 `tests/modules/layers/fields_fixture.py`:
  - `WEB_FIELDS_FIXTURE_PATH`, located like `tests/regression/pipeline.py:31-41`;
  - `render() -> str`: the default `GET /fields` body as
    `json.dumps(..., indent=2, ensure_ascii=False) + "\n"`;
  - a `main()` that writes it.
  - Generate the fixture with `uv run python -m tests.modules.layers.fields_fixture`.

## 5. Tests (pytest, `apps/api/tests/modules/layers/test_fields.py`)

Globs: apps/api/tests/modules/layers/test_fields.py, apps/api/tests/test_openapi.py

- [x] 5.1 **Default and layouts:**
  - with no `fields.json`, `GET /fields?country=CO` returns the default with the exact id
    order of design D-f, the kinds of design D-a, required = {producer, productionDate,
    production, coordinates, cropType}, and no `visibleInTable` key in any field;
  - the flat layout (`maps_root` fixture) returns the default;
  - an unregistered `ZZ`, and a registered but disabled country that has a valid file,
    get the default;
  - `country=co` answers 422.
- [x] 5.2 **File respected:**
  - a file that moves `region` first, adds a custom `lote` (`text`, labels, example) and
    disables `association` comes back in that order, with `lote` as `kind: "custom"` and
    `association` with `required` and `inReport` false;
  - a partial file appends the missing fields in default order;
  - a core entry for `producer` with `enabled: false`, `required: false`,
    `in_report: false` and a `label` keeps its fixed flags and default labels, at the
    entry's position. This test pins the movable core of design D-c;
  - a `label` override on `region` is returned.
- [x] 5.3 **All-or-nothing:** each of these returns the default, with an entry in
  `read_fields().errors` and a logged error (caplog), and none answers 500:
  - not JSON;
  - not a list;
  - unknown type;
  - an 11-character key;
  - a reserved key (`country`, `croptype`);
  - a repeated id;
  - a `label` on `documents`;
  - a label of 61 characters;
  - `"true"` as a flag;
  - 11 custom fields.
  - Also assert that no error message contains the tmp path.
- [x] 5.4 **Cache and I/O:**
  - a rewrite of the file (different size) is picked up;
  - an `OSError` on open (monkeypatched once) returns the default with
    `readable=False`, and the next read returns the file's config (not cached).
- [x] 5.5 **Fixture parity:** `render()` equals the committed
  `apps/web/src/test/fixtures/defaultUploadFields.json`. The test skips when
  `WEB_FIELDS_FIXTURE_PATH` is None.
- [x] 5.6 `tests/test_openapi.py`: assert that `/fields` returns an array whose `items` is
  a `oneOf`/discriminator on `kind` with the three variants. The existing all-required
  test covers the new schemas.
- [x] 5.7 **Tripwires (regression guards).** Run each mutant with `falsify.mjs`: it must
  turn the named test red.
  - `--find 'CUSTOM_FIELDS_MAX = 10' --replace 'CUSTOM_FIELDS_MAX = 11'` → the
    11-custom-fields test of 5.3.
  - `--find '{0,9}$"' --replace '{0,10}$"'` in `fields.py` → the 11-character key test.
  - `--find 'frozenset({"region", "association"})' --replace 'frozenset({"region",
    "association", "documents"})'` → the label-on-`documents` test.
  - `--find 'en="Cooperative"' --replace 'en="Association"'` in `fields.py` → the fixture
    parity test 5.5.
- [ ] 5.8 From `apps/api`, run `uv run pytest`, `uv run ruff check .`,
  `uv run black --check .`, `uv run mypy app` and `uv run python -m app.openapi --check`.
  All are green, and the regression, acceptance and numeric-baseline tests are unchanged.
