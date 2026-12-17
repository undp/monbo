## Context

Unit CAMPOS-1 of undp/monbo#236 (sub-issue #237). Layer categories already solve the
same problem, so this change copies their pattern:

- `<CC>/categories.json` is read by `LayerStore.read_categories`
  (`apps/api/app/modules/layers/store.py:200`), which caches on mtime and size, takes the
  process lock, logs each problem once and does not cache I/O errors (`:238-248`).
- It is validated by strict Pydantic models (`apps/api/app/modules/layers/categories.py:54`
  `_Stored`: `strict=True`, `extra="ignore"`).
- It is served by `GET /categories?country=` (`apps/api/app/modules/maps/categories.py:13`),
  mounted in `apps/api/app/modules/maps/__init__.py:14`.

Today's fields live only in the web:

- `TEMPLATE_COLUMNS` (`apps/web/src/utils/excel.ts:620`, 19 columns);
- `EXCEL_MANDATORY_HEADERS` (`:757`);
- es/en headers in `headerKeywordsMappings` (`:577`, lowercased);
- the template files' row 2 (`apps/web/public/files/m1-upload-file-template-{es,en}.xlsx`,
  read on 2026-12-07).

Decisions in force (orchestration #236, all by @BlancaMunizaga):

- D1, D4, D5, D7–D9, D11–D13;
- **D14** (2026-12-09), which replaces D2, D3, D6 and D10:
  - producer, crop type and production join the fixed core;
  - the only configurable builtins are region, association and documents;
  - there is no visible-in-tables flag.
- The CAMPOS-1 decisions of 2026-12-07:
  - all-or-nothing validation;
  - at most 10 custom fields;
  - an unknown or disabled country gets the default;
  - a label override only on single-column builtins;
  - core flags are fixed;
  - the web loads the config on country selection, without polling.

## Goals / Non-Goals

**Goals:**

- Define the stored shape of `<CC>/fields.json` and the public shape of a field.
- Define a default configuration equal to today's template.
- Read the file in `LayerStore`.
- Serve `GET /fields?country=CC`.
- Commit a fixture of the default that the web can check its constants against.

**Non-Goals:** writing the file (CAMPOS-3), validating farms (CAMPOS-2), any consumer,
and the web loading (`load-upload-fields-in-web`, the next change of this batch).

## Decisions

### D-a. Field identity and kinds

Every field has an `id`, and the kind follows from it:

- **core** (`CORE_FIELD_IDS`): `id`, `producer`, `productionDate`, `productionDateEnd`,
  `production`, `coordinates`, `area`, `cropType`.
  - `producer` stands for the template's `producerName`.
  - `production` stands for `productionQuantity` and `productionQuantityUnit`.
  - `coordinates` stands for `coordinatesFormat`, `geometryType` and `farmCoordinates`.
- **builtin** (`BUILTIN_FIELD_IDS`): `region`, `association`, `documents`.
  `documents` stands for the 3 name/link pairs.
- **custom**: any other `id`, which is its `key`.

An entry is dispatched by its `id`: one of the core ids → core model, one of the builtin
ids → builtin model, anything else → custom model. On disk there is no `kind` field: the
`id` decides.

Custom keys must match `CUSTOM_KEY_PATTERN = r"^[a-z][a-z0-9_]{0,9}$"`: 10 characters, the
Shapefile field-name limit. They must also not be one of `RESERVED_CUSTOM_KEYS`, the
lowercased core and builtin ids of up to 10 characters plus `country`:
`id, area, country, croptype, documents, producer, production, region`. Header matching in
the web is case-insensitive (`excel.ts:608-611`), so `croptype` would collide with
`cropType` (CAMPOS-4).

*Rejected:* a `kind` field on disk. It would be redundant with the reserved ids, and it
would open a second way to be invalid.

### D-b. Stored shape (`fields.json`, snake_case)

The file is a JSON list. Every model is strict, with `extra="ignore"`, like `_Stored`
(`categories.py:54-56`).

```json
[
  {"id": "producer"},
  {"id": "id"},
  {"id": "region", "enabled": true, "required": true, "in_report": true,
   "label": {"es": "Departamento", "en": "Department"}},
  {"id": "lote", "type": "text", "label": {"es": "N° de lote", "en": "Lot number"},
   "example": {"es": "L-204", "en": "L-204"},
   "enabled": true, "required": false, "in_report": true}
]
```

- **Core entry:** only `id` is read. Other keys (flags, `label`) are ignored, so a core
  field can never be disabled, made optional, relabelled or left out of the report
  (D14).
- **Builtin entry:**
  - `enabled`, `required` and `in_report` are optional booleans. A missing one takes the
    builtin's default.
  - `label` is optional: `{es, en}`, each 1 to 60 characters (`LABEL_MAX_LENGTH`,
    `categories.py:43`). It is accepted only on `SINGLE_COLUMN_BUILTINS =
    frozenset({"region", "association"})`. A `label` on `documents` is a validation error.
- **Custom entry:**
  - `type` is required: `text`, `number`, `date` or `link`.
  - `label` is required: `{es, en}`, 1 to 60 characters each.
  - `example` is optional: `{es, en}`, 1 to 100 characters each
    (`EXAMPLE_MAX_LENGTH = 100`).
  - Flags default to `enabled: true`, `required: false` and `in_report: true`.
- **Fields missing from the file:** core and builtin fields that are missing are appended
  after the listed ones, in default order, with their default flags. This is not an
  error.
  - Why: a later release that adds a builtin must not invalidate every country's file.
    CAMPOS-3 always writes the full list.
  - *Rejected:* requiring every core and builtin entry. Under all-or-nothing, a new
    builtin would reset every country to the default.

### D-c. Order, and fixing the core's position later

The effective order is the file order, followed by the missing core and builtin fields
in default order. All ordering lives in one function, `_ordered(entries)` in
`app/modules/layers/fields.py`.

D14 leaves open whether an admin may move a core field: the orchestrator's working
assumption is yes, pending the user's confirmation. If the answer becomes no, the change
is confined to `_ordered`: core fields go to their default slots and the others fill the
gaps in file order. The stored shape stays the same, because core entries only carry
`id`.

### D-d. File-level rules and all-or-nothing

The file is invalid, and the country gets the **whole default** with `is_default=True`,
when any of these holds:

- it is not valid JSON or UTF-8, or it is not a list;
- an entry fails its model;
- an `id` appears more than once;
- more than `CUSTOM_FIELDS_MAX = 10` custom entries are present, disabled ones included
  (keys are never reused, D11).

All problems found are collected, not only the first one, so the admin sees them all.
They are logged once per version of the file, and their messages never include the
share path (`store.py:243-244`).

*Rejected:* per-entry fallback like categories. Dropping one entry silently changes the
template, and the config is one whole (order, required). *Rejected:* keeping the last
valid file in memory like the registry (`store.py:592-616`). Each replica and each
restart would answer differently.

### D-e. Effective flags

A disabled builtin or custom field keeps its stored flags on disk, so CAMPOS-3 can
re-enable it as it was, but the effective `required` and `inReport` are `false`. The
route returns effective values.

Core fields are effectively `enabled: true` and `inReport: true`. Their `required` is
today's rule:

- `true` for `producer`, `productionDate`, `production`, `coordinates` and `cropType`;
- `false` for `id`, `productionDateEnd` and `area`.

The method-3 exception (ID required, coordinates from the geo file) stays in the web
reader (CAMPOS-4).

### D-f. Default configuration (`DEFAULT_FIELDS`)

In `TEMPLATE_COLUMNS` order with the blocks collapsed:

| id | kind | required | label es / en |
|---|---|---|---|
| `id` | core | no | ID / ID |
| `producer` | core | yes | Nombre productor / Producer name |
| `productionDate` | core | yes | Fecha producción / Production date |
| `productionDateEnd` | core | no | Fecha fin producción / Production end date |
| `production` | core | yes | Producción / Production |
| `region` | builtin | no | Región / Region |
| `coordinates` | core | yes | Coordenadas / Coordinates |
| `area` | core | no | Superficie [hectáreas] / Area [hectares] |
| `cropType` | core | yes | Tipo de cultivo / Crop type |
| `association` | builtin | no | Asociación / Cooperative |
| `documents` | builtin | no | Documentos / Documents |

- Every field is enabled and in the report.
- The labels of the single-column fields are the template's row-2 headers.
- `production`, `coordinates` and `documents` carry field names that no template column
  carries; CAMPOS-4 keeps their columns' headers.
- Labels are written as `LocalizedText(es=..., en=...)` calls, one per field.

### D-g. Reading (`LayerStore.read_fields`)

- `FIELDS_FILENAME = "fields.json"` and a `fields_path` property.
- `read_fields() -> FieldsFile` under `self._lock`:
  - a missing file gives the default with `readable=True`, `is_default=True` and no
    errors;
  - the parsed result is cached on `(st_mtime_ns, st_size)` like `_categories_cache`;
  - an `OSError` is not cached, is logged once per distinct message (a
    `_fields_read_error` like `_categories_read_error`), and gives the default with
    `readable=False` and a path-free error.
- `FieldsFile` is a frozen dataclass:
  - `readable: bool`;
  - `is_default: bool`;
  - `fields: list[dict]`, the effective fields in order, snake_case, each with `kind`;
  - `errors: list[str]`.
- `LayersRoot.country_fields(code) -> list[dict]` returns the default in the flat layout
  and for a country that isn't in `enabled_countries()`, and otherwise
  `country_store(code).read_fields().fields`.

### D-h. API contract

`GET /fields?country=CC`:

- `country` uses `Query(pattern=COUNTRY_CODE_PATTERN)`, so a malformed code answers 422,
  like `/categories` (`maps/categories.py:15`).
- `response_model=list[UploadField]`, status 200 always for a well-formed code. Never 500
  because of the file. `LayoutError` (both layouts at once) behaves like every other
  route, but the API refuses to start in that state anyway.
- Public models live in `apps/api/app/models/fields.py`. `LocalizedText` is imported from
  `app.models.categories` (`:46`).
- `UploadField` is a discriminated union on `kind`, because the custom shape adds `type`
  and `example` (CLAUDE.md, "discriminated union"):
  - `CoreUploadField`: `kind: "core"`, `id: CoreFieldId`;
  - `BuiltinUploadField`: `kind: "builtin"`, `id: BuiltinFieldId`;
  - `CustomUploadField`: `kind: "custom"`, `id: str`, `type: CustomFieldType`,
    `example: LocalizedText | None`.
- Every variant also has `label: LocalizedText`, `enabled`, `required` and `inReport`,
  and sets `json_schema_serialization_defaults_required=True`
  (`tests/test_openapi.py:92`).
- `to_public_field(field: dict)` goes in `apps/api/app/modules/maps/helpers.py`, next to
  `to_public_category` (`:86`). It maps snake_case to camelCase.
- The route returns disabled fields too, with `enabled: false`. Consumers filter.

### D-i. Default fixture shared with the web

`apps/web/src/test/fixtures/defaultUploadFields.json` holds the JSON body of
`GET /fields` for the default (indent 2, trailing newline, `ensure_ascii=False`).

- `apps/api/tests/modules/layers/fields_fixture.py` has `render() -> str` and a `main()`
  that writes the file (`uv run python -m tests.modules.layers.fields_fixture`).
- It finds the file like `WEB_FIXTURE_PATH` in `tests/regression/pipeline.py:31-41`,
  and a test compares the two.
- The test skips when `apps/web` is absent, as in the API container.

*Rejected:* parsing `excel.ts` from Python (brittle), or a web copy of the default (no
copy in the web).

### Signal tracing

`FieldsFile.errors` / `is_default` is a product signal, not a pipeline one:

- **Emitter:** `LayerStore.read_fields`.
- **Consumer:** the CAMPOS-3 admin route (future), which shows the problems to the
  country's admin. In this change only the log and the tests read it.
- **State change:** the country's effective config switches to the default.
- **External record:** an `ERROR` line in the API log naming the country's file and the
  problem.

## Hazards (per touched file)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/modules/layers/store.py` | On an Azure Files mount, a read must hold the process lock while another handle replaces the file, or the replace fails and leaves the target deleted | module docstring `store.py:18-28` |
| `apps/api/app/modules/layers/store.py` | Caching an I/O error makes a transient SMB failure permanent until the file changes; an error message with the path leaks the share layout to the admin | `store.py:200-248` (`_categories_io_error`) |
| `apps/api/app/modules/layers/fields.py` (new) | Lax parsing accepts `"true"` or `1` as flags | `categories.py:54-56` (`strict=True` rationale) |
| `apps/api/app/models/fields.py` (new) | A field with a default that isn't marked required in OpenAPI fails `test_response_fields_are_all_required` | `tests/test_openapi.py:92-95` |
| `apps/api/app/modules/maps/fields.py`, `__init__.py` | None known beyond the shared `LayoutError` path | `store.py:574-583` |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | A stale generated file fails CI in both jobs | CLAUDE.md "A contract change commits the model, `openapi.json` and `schema.d.ts` together" |
| `apps/web/src/test/fixtures/defaultUploadFields.json` (new) | Absent in the API container | `tests/regression/pipeline.py:31-41` |
| `apps/api/app/modules/maps/helpers.py` | None known | — |

## Risks / Trade-offs

- [A hand edit with one typo resets the whole country to the default] → This is intended
  (decision 1). It is logged and will be shown by CAMPOS-3, and the writer validates
  before saving. The core fields behave the same either way.
- [A file written by a later release with a new `type` value resets an older API to the
  default] → Only on rollback. Unknown keys are ignored, so only new enum values trigger
  it.
- [The user may decide the core's position is fixed] → It is confined to `_ordered`
  (D-c), and a test pins the current behaviour, so the change is visible.

## Migration Plan

Additive. No `fields.json` exists anywhere, so every country gets the default, which
matches today. Rollback means removing the route; nothing reads it yet.

## Open Questions

- Whether core fields may change position (D-c). The working assumption is yes, pending
  the user's confirmation.
