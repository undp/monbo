## Context

CAMPOS-1 (PR #248) defined `<CC>/fields.json` and its reader:

- `app/modules/layers/fields.py:55-103`: the stored entry models (`_StoredCore`,
  `_StoredBuiltin`, `_StoredCustom`), strict and `extra="ignore"`, with `in_report` in
  snake_case.
- `app/modules/layers/fields.py:36-52`: `CUSTOM_KEY_PATTERN` (`^[a-z][a-z0-9_]{0,9}$`),
  `RESERVED_CUSTOM_KEYS`, `CUSTOM_FIELDS_MAX = 10`, `EXAMPLE_MAX_LENGTH = 100`; labels reuse
  `LABEL_MAX_LENGTH` (60, `app/modules/layers/categories.py:43`).
- `app/modules/layers/fields.py:197-204`: `_ordered` appends the core and builtin fields the
  file doesn't list after the listed ones, in default order.
- `app/modules/layers/fields.py:226-259`: `parse_fields`, all-or-nothing: any problem gives
  the whole default with `errors`.
- `app/modules/layers/store.py:262-297`: `LayerStore.read_fields`, cached by
  `(mtime_ns, size)` under the store lock; I/O errors are not cached.
- `app/models/fields.py:21-55`: the public `UploadField` discriminated union (`kind`).

The category admin is the pattern: `app/modules/admin/categories.py:62-86` (`_slug`,
`new_category_id`), `:127-152` (409 when the file can't be read, before and during the
write) and `LayerStore.put_category` (`app/modules/layers/store.py:400-443`), which writes
one entry back and every other entry exactly as stored, then refreshes the cache. Admin
routes get the session's country store through `country_store(session)`
(`app/modules/admin/helpers.py:22-23`) and are mounted in `app/modules/admin/__init__.py:11-21`
behind `check_origin`. Admin input models are `_Strict` (`extra="forbid"`,
`str_strip_whitespace=True`, `app/modules/admin/models.py:47-50`).

## Goals / Non-Goals

**Goals:** the five routes of the proposal, scoped to the token's country; a store write
that `read_fields` always accepts; readable refusals.

**Non-Goals:** see the proposal. In particular no change to `parse_fields`' rules or to
`GET /fields`.

## Decisions

### D-a. Routes and module

New `app/modules/admin/fields.py` (`router = APIRouter()`), mounted at `/admin/fields` in
`app/modules/admin/__init__.py`. Thin handlers; the rules live in helper functions of the
same file (like `categories.py`), the file I/O in the store.

| Route | Body | Response | Errors |
|---|---|---|---|
| `GET /admin/fields` | — | `AdminUploadFields` | — |
| `POST /admin/fields` | `FieldCreate` | 201 `CustomUploadField` | 400 cap / repeated label; 409 file; 422 shape |
| `PUT /admin/fields` | `FieldsOrderInput` | `AdminUploadFields` | 400 not a permutation; 409; 422 |
| `PUT /admin/fields/{key}` | `FieldUpdate` | `UploadField` | 400 core / type / label rules; 404; 409; 422 |
| `PATCH /admin/fields/{key}` | `EnabledInput` (existing) | `UploadField` | 400 core; 404; 409; 422 |

The path `key` accepts `^[A-Za-z][A-Za-z0-9_]{0,29}$` so a core id (`productionDate`)
reaches the handler and gets the readable 400 instead of a 422 from the path pattern.

The order lives on the collection (`PUT /admin/fields`) rather than on
`/admin/fields/order`, because `order` is a valid custom key and would shadow a field.

### D-b. Contract models (`app/modules/admin/models.py`)

- `FieldLabelInput(_Strict)`: `es`, `en`, 1 to `LABEL_MAX_LENGTH`.
- `FieldExampleInput(_Strict)`: `es`, `en`, 1 to `EXAMPLE_MAX_LENGTH`.
- `FieldCreate(_Strict)`: `label: FieldLabelInput`, `type: CustomFieldType`,
  `example: FieldExampleInput | None = None`.
- `FieldUpdate(_Strict)`: `label: FieldLabelInput | None = None`,
  `example: FieldExampleInput | None = None`, `required: bool`, `inReport: bool`,
  `type: CustomFieldType | None = None` (only to refuse a change with 400, D11).
- `FieldsOrderInput(_Strict)`: `order: list[str]` (max 64 items, each at most 30 chars).
- `AdminUploadFields`: `fields: list[UploadField]`, `isDefault`, `readable`, `errors`,
  `customFieldsMax`, with `json_schema_serialization_defaults_required=True`.

Responses reuse the public `UploadField` models (`app/models/fields.py`), so the admin and
`GET /fields` read one shape; `required`/`inReport` are the effective flags.

Shape errors stay 422, as for categories (`POST /admin/categories` documents 422 for
invalid fields; the web shows 422 details through `apiRefusalReason`,
`apps/web/src/components/page/admin/adminErrors.ts:18-23`). Domain rules are 400.
*(Decided by the user at Puerta 1, 2026-12-09.)*

### D-c. One store write path: `LayerStore.update_fields(mutate)`

In `app/modules/layers/store.py`, beside `put_category`:

```python
def update_fields(self, mutate: Callable[[list[dict]], list[dict]]) -> FieldsFile:
```

Under `self._lock`:

1. Read the raw entries (`_read_fields_entries`): missing file → `[]`; `OSError`, not
   JSON or not a list → raise `FieldsUnreadable` (new, like `CategoriesUnreadable`).
2. `parse_fields(raw)`; if it has errors → raise `FieldsInvalid(errors)`. The admin can't
   see the stored entries of an invalid file (it reads the default), so editing on top of
   them would be blind. *(Decided by the user at Puerta 1, 2026-12-09.)*
3. Materialise: append `{"id": <id>}` for every core and builtin id the raw list doesn't
   name, in `DEFAULT_ORDER`. That is exactly what `_ordered` does at read time, so the
   effective order doesn't change, but a field appended afterwards lands after them.
4. `entries = mutate(raw)`. Mutators replace only the entry they touch, merging into its raw
   dict (`{**raw_entry, **changes}`), so unknown keys survive on every entry.
5. `parse_fields(entries)`; any error → `ValueError` (a guard: the routes check the rules
   first, so this is a bug if reached). Never write what readers would reject.
6. `_atomic_write(self.fields_path, …)` then set `self._fields_cache` from the written
   bytes' stat, like `put_category` (`store.py:435-442`), and clear `_fields_read_error`.
7. Return the parsed `FieldsFile`.

The route catches `FieldsUnreadable`/`FieldsInvalid` → 409 with the file's errors and "it
must be fixed on the share", and runs its own checks inside `mutate` (raising
`HTTPException` from inside is fine: nothing is written).

### D-d. Key of a new field (`new_field_key`)

`_slug`-like: NFD, drop combining marks, lowercase, non-`[a-z0-9]` runs → `_`, strip a
non-letter prefix, cut to 10, `rstrip("_")`; empty → `field`. Unavailable =
`RESERVED_CUSTOM_KEYS` ∪ {core and builtin ids lowercased} ∪ {every string id in the raw
file, lowercased}. Suffix `_2`, `_3`… with the base shortened to `10 - len(suffix)` and
`rstrip("_")`. Result always matches `CUSTOM_KEY_PATTERN`. The cap check (10 custom
entries, disabled included) runs before.

### D-e. Rules per kind

- **core**: `PUT`/`PATCH` → 400 "'producer' is a core field: only its position can change".
  It can move (D14, confirmed 2026-12-09).
- **builtin**: `type` or `example` present → 400; `label` on `documents` → 400; `label: null`
  on `region`/`association` pops the stored `label` (default label).
- **custom**: `label` required (400 when null); `type` present and different → 400;
  `example: null` pops it.
- **labels**: trimmed, case-insensitive comparison with every other field's `es` and `en`
  effective labels (core and builtin defaults included, disabled fields included) → 400
  naming the other field. *(Decided by the user at Puerta 1, 2026-12-09.)*
- **PATCH**: stores `enabled` only; the stored `required`/`in_report` stay (the spec's
  "effective flags of a disabled field").
- **order**: the set of `order` must equal the set of effective ids, with no repeats;
  otherwise 400 listing missing, unknown and repeated ids. Raw entries are then sorted by
  that order.

### D-f. Logging

`logger.info("Admin <action> field %s in %s", key, session.country)`; no labels or values in
the logs beyond the key.

## API contract

As D-a/D-b. `pnpm contracts` regenerates `apps/api/openapi.json` and
`apps/web/src/api/schema.d.ts`.

## Data shape

`fields.json` keeps CAMPOS-1's format. A first write turns "no file" into an explicit list of
the eleven core and builtin entries (`{"id": ...}`) plus the change. Builtin flags are stored
as `enabled`, `required`, `in_report`; custom entries as `id`, `type`, `label`, `example`
(when set), `enabled`, `required`, `in_report`.

## Cross-stack wiring

Only the generated `schema.d.ts`; the web client and page are change
`add-upload-fields-admin-page`.

## Signal tracing

- New signal: `FieldsInvalid` / `FieldsUnreadable` → 409. Emitter: `LayerStore.update_fields`.
  Consumer: the route maps it to 409; the admin page shows the errors and stops offering
  edits. State change: none (nothing written). External record: the API log (the file's
  problems are already logged by `read_fields`).
- `isDefault` / `readable` / `errors` in `AdminUploadFields`. Emitter: `GET /admin/fields`.
  Consumer: the admin page (banner and locked controls). State change: N/A, read-only.
  External record: N/A, shown in the admin only.

## Hazards (Step 2b)

- `app/modules/layers/store.py`: on the SMB mount a replace while another handle is open
  fails and can delete the target (module docstring, `store.py:18-26`); every read and
  write must hold `self._lock`, and the cache must be refreshed after the write or a
  rewrite in the same mtime tick with the same size reads stale (`store.py:390-398`).
- `app/modules/layers/fields.py`: `_ordered` appends unlisted core/builtin fields after the
  listed ones (`fields.py:197-204`); writing only the new custom entry to a missing file
  would put it first in the template. D-c step 3 prevents it.
- `app/modules/admin/categories.py`: no known hazard for this change; it is only the
  pattern copied (history: #138, #151, #187).
- `app/modules/admin/__init__.py`: a router mounted outside `module_router` would skip
  `check_origin` (`__init__.py:10-11`).
- `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts`: CAMPOS-2 regenerates them in
  parallel; never resolve them by hand, re-run `pnpm contracts` after merging
  `origin/feat/upload-fields`.

## Risks / Trade-offs

- **An invalid file blocks the admin** until fixed on the share → the page shows the errors
  (same as an unreadable `categories.json`, `categories.py:127-138`). Only a hand edit or a
  later release's file can make it invalid, since the admin never writes one.
- **Stale order from another tab** → 400 naming the ids; the page reloads the list.
- **A public tab keeps the old config until it reloads** (the web caches each country's
  fields for the tab, CAMPOS-1). Covered in the page change.

## Alternatives rejected

- Writing through `parse_fields`' output (normalised entries): drops unknown keys and
  rewrites every entry; the issue asks to keep entries as stored.
- Writing on top of an invalid file: the admin would edit blind, and the result is still
  the default.
- `PUT /admin/fields/order`: shadows a custom field with key `order`.
- A separate admin field model with stored flags: one more contract to keep aligned; the
  effective flags are what the template and report use.
