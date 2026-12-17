Groups 1 and 2 write disjoint files. Group 3 writes the tests, group 4 the generated
contracts and depends on groups 1 and 2.

The tripwires below are **regression guards** for new behaviour: green on the post-change
tree, red under their named mutant (run with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`).
If black or the implementation forces a slightly different literal, adjust the `--find`
string to the actual line and keep the same minimal edit.

## 1. Store write path

Files: apps/api/app/modules/layers/store.py, apps/api/app/modules/layers/fields.py

- [x] 1.1 In `fields.py`, expose what the admin needs without duplicating it: the default
  label of a core/builtin id (public accessor over `_DEFAULT_LABELS`), and
  `SINGLE_COLUMN_BUILTINS`, `CORE_FIELD_IDS`, `BUILTIN_FIELD_IDS`, `DEFAULT_ORDER` (already
  module-level). No rule of `parse_fields` changes.
- [x] 1.2 In `store.py`, add `FieldsUnreadable` and `FieldsInvalid(errors)` exceptions and
  `_read_fields_entries()` (raw list; `[]` when missing; `FieldsUnreadable` on `OSError`,
  non-JSON or non-list), like `_read_category_entries` (design D-c).
- [x] 1.3 Add `LayerStore.update_fields(mutate)` with the seven steps of design D-c: lock,
  read, refuse invalid, materialise missing core/builtin `{"id": ...}` in `DEFAULT_ORDER`,
  mutate, re-validate (ValueError on errors), atomic write and cache refresh.

## 2. Admin routes and models

Files: apps/api/app/modules/admin/fields.py, apps/api/app/modules/admin/models.py, apps/api/app/modules/admin/__init__.py

- [x] 2.1 `models.py`: `FieldLabelInput`, `FieldExampleInput`, `FieldCreate`, `FieldUpdate`,
  `FieldsOrderInput` and `AdminUploadFields` (design D-b).
- [x] 2.2 `fields.py`: `new_field_key(label_es, taken)` (design D-d) and the rule helpers of
  design D-e (core refusal, builtin label/example/type rules, custom type rule, repeated
  label, order permutation).
- [x] 2.3 `fields.py`: `GET`, `POST` (201), `PUT /{key}`, `PATCH /{key}` and `PUT ""`
  (order), each with `response_model`, mapping `FieldsUnreadable`/`FieldsInvalid` to 409
  ("must be fixed on the share") and `ValueError` from the store guard to 400; path key
  pattern `^[A-Za-z][A-Za-z0-9_]{0,29}$`; 404 for an unknown key; `logger.info` per write
  (design D-f).
- [x] 2.4 `__init__.py`: include the router at `/admin/fields` inside `module_router`.

## 3. Tests

Files: apps/api/tests/modules/admin/test_fields.py, apps/api/tests/modules/layers/test_fields.py, apps/api/tests/modules/admin/support.py

- [x] 3.1 `tests/modules/admin/test_fields.py` (fixtures `client`, `admin_headers`,
  `colombia`, `country_root` from `tests/modules/admin/conftest.py`), one test per spec
  scenario:
  - GET with no file and with an invalid file (`isDefault`, `readable`, `errors`);
  - POST "Certificación RFA" → `certificac`, enabled, last in `GET /fields?country=CO`, and
    `GET /fields?country=EC` unchanged;
  - key taken by a disabled field labelled "Lote de cosecha" → a new "Lote" gets `lote_2`;
    a reserved slug (Spanish label "Country" → `country_2`; "Documents list" →
    `document_2`, base shortened to fit 10) and a label with no letter ("123" → `field`);
  - 11th custom field → 400, file bytes unchanged;
  - PUT required on a custom; PATCH disable `association` (effective flags false);
  - **core locked**: PUT and PATCH on `producer`, `cropType`, `production`, `coordinates`
    → 400 with "only its position", file unchanged;
  - type change → 400; label on `documents` → 400; example on `region` → 400;
    `label: null` on `region` restores the default label;
  - another country: EC has `lote`, CO admin PUT/PATCH `lote` → 404, both files unchanged;
  - order: move `cropType` after `producer` → `GET /fields` order; missing / unknown /
    repeated id → 400 naming them, order unchanged;
  - repeated label ("Región", "producer name" in any case) → 400 naming the field;
  - empty and 61-character labels → 422, nothing written;
  - unknown keys survive: `{"id": "region", "hint": "x"}` kept after disabling
    `association`; and the edited entry keeps its own unknown keys;
  - invalid file (repeated id) → POST 409, file byte-for-byte unchanged; unreadable file
    (not JSON) → 409;
  - first write on a missing file stores the 11 core/builtin ids in default order before
    the new custom one;
  - `GET /fields` reflects each write immediately (cache refreshed).
- [x] 3.2 `tests/modules/layers/test_fields.py`: `update_fields` unit tests — it never
  writes a file `parse_fields` rejects (mutator producing a repeated id → `ValueError`,
  file unchanged), and it materialises missing core/builtin entries.
- [x] 3.3 Tripwires (regression guards), each red under its mutant:
  - core locked — `--find 'if field["kind"] == "core":' --replace 'if False:'` in
    `app/modules/admin/fields.py` → the core-locked test fails;
  - key never reused — in `new_field_key`'s caller, `--find 'taken = ' --replace 'taken = set() or '`
    → the `lote_2` test fails;
  - entries kept as stored — `--find '{**entry, **changes}' --replace 'changes'` in
    `app/modules/admin/fields.py` → the unknown-keys test fails;
  - invalid file not overwritten — `--find 'raise FieldsInvalid(' --replace 'print(' ` in
    `store.py` → the 409 test fails;
  - materialise — `--find 'for field_id in DEFAULT_ORDER' --replace 'for field_id in ()'`
    in `update_fields` → the first-write order test fails;
  - cache refresh — `--find 'self._fields_cache = (' --replace 'self._unused_cache = ('` in
    `update_fields` → the immediate-`GET /fields` test fails.

## 4. Contracts

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 4.1 `pnpm contracts` from the root; commit both generated files. If CAMPOS-2 merged
  into `feat/upload-fields` first, merge `origin/feat/upload-fields` and re-run
  `pnpm contracts` instead of resolving the generated files by hand.
- [x] 4.2 From `apps/api`: `uv run pytest tests/modules/admin/test_fields.py
  tests/modules/layers/test_fields.py tests/test_openapi.py`, `uv run ruff check .`,
  `uv run black --check .`, `uv run mypy app`, `uv run python -m app.openapi --check`.
