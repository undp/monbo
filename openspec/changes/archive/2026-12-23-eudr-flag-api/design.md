## Context

Upload fields have three kinds (`apps/api/app/models/fields.py:7-15`) and one response base with the effective flags `enabled`, `required` and `inReport` (`_UploadFieldBase`, `apps/api/app/models/fields.py:19-30`), whose model config marks defaulted fields required in the OpenAPI (`models/fields.py:21`).

Storage (`apps/api/app/modules/layers/fields.py`):

- A core entry only places the field. `_StoredCore` (`layers/fields.py:80-81`) ignores extra keys (`layers/fields.py:61-64`), and `_core_field` fixes its flags (`layers/fields.py:169-177`), with `required` from `_CORE_REQUIRED` (`layers/fields.py:149`).
- A builtin entry's `required` gets a per-id default before strict validation: `_BUILTIN_REQUIRED_BY_DEFAULT` (`layers/fields.py:77`) and the `mode="before"` validator `_default_required` (`layers/fields.py:91-96`). `_builtin_field` derives the effective flags with `entry.enabled and ...` (`layers/fields.py:180-189`).
- A custom entry has plain defaults (`_StoredCustom`, `layers/fields.py:105-112`) and `_custom_field` derives its effective flags (`layers/fields.py:192-202`).
- After ordering, the end date follows the start date (`layers/fields.py:296-301`).
- `DEFAULT_FIELDS` is built from the same functions (`layers/fields.py:205-211`).

`to_public_field` maps an effective snake_case field to the contract (`apps/api/app/modules/maps/helpers.py:115-133`). Both `GET /fields` (`apps/api/app/modules/maps/fields.py:28`) and the admin routes (`apps/api/app/modules/admin/fields.py:354-365`) use it.

`PUT /admin/fields/{key}` is a partial update. `FieldUpdate` holds `required` and `inReport` as `bool | None` and refuses an explicit `null` (`apps/api/app/modules/admin/models.py:410-433`). `update_field` copies them into `changes` and writes only those keys through `_replace` (`apps/api/app/modules/admin/fields.py:513-517`, `:328-338`). A core field is refused first (`admin/fields.py:510-511`, `_refuse_core` at `:321-325`).

## Goals / Non-Goals

**Goals:** an effective `eudr` on every field, stored per builtin and custom field with defaults that need no file change, served in the contract, and editable by the admin's partial update.

**Non-Goals:** any web behaviour (later changes of the batch); any effect on `POST /farms/parse`; an admin-editable flag on core fields.

## Decisions

### D1. `eudr` follows the pattern of `required`

- `_UploadFieldBase` gains `eudr: bool = Field(description="Needed for the EUDR due diligence. Informative: never makes the field required. Effective: false whenever the field is disabled")`. It is required in the OpenAPI through the existing model config.
- Core: `_CORE_EUDR = frozenset({"producer", "coordinates"})`, and `_core_field` sets `"eudr": field_id in _CORE_EUDR`.
- Builtin: `_StoredBuiltin.eudr: bool = False`, plus `_BUILTIN_EUDR_BY_DEFAULT = frozenset({"productionDate", "production", "cropType"})`. The existing `mode="before"` validator also fills a missing `eudr` with `id in _BUILTIN_EUDR_BY_DEFAULT`. `_builtin_field` sets `"eudr": entry.enabled and entry.eudr`.
- Custom: `_StoredCustom.eudr: bool = False`, and `_custom_field` sets `"eudr": entry.enabled and entry.eudr`.
- End date: the `end_follows_start` update also sets `eudr=False`.
- `to_public_field` passes `"eudr": field["eudr"]`.

Alternatives rejected:

- *A separate list of EUDR ids per country* (for example `eudr_fields: [...]` in another file). It breaks the "one entry per field" shape and needs its own validation and tombstone rules.
- *`eudr: bool | None` resolved at build time.* It would make a stored `null` valid. Today a `null` flag makes the file invalid (D2 of `relax-upload-fields-api`).
- *Deriving `eudr` in the web from the ids.* The admin could not change it, which is the point of the variant.

**Failure mode prevented:** with a plain `eudr: bool = False` default, every bare `{"id": "cropType"}` already on the share (the admin writes one per field on its first write, `apps/api/app/modules/layers/store.py:617-625`) would silently lose the mark. A test pins that a bare entry keeps it.

### D2. The admin edits it through `PUT /admin/fields/{key}`

`FieldUpdate` gains `eudr: bool | None = Field(default=None, description="Omitted keeps it.")`, and `_flags_are_not_null` covers it (`for name in ("required", "inReport", "eudr"):`). `update_field` adds `if body.eudr is not None: changes["eudr"] = body.eudr`. The core refusal and the `_replace` merge are unchanged, so only the `eudr` key is written. `create_field` writes no `eudr` key: the default `False` applies.

- *Rejected:* a dedicated `PATCH`, as for `enabled`. `enabled` has its own route because it changes the effective value of the other flags. `eudr` is a plain flag, like `inReport`.

### D3. Parse is untouched

`validate_farm_fields` (`apps/api/app/modules/farms/fields.py:113-125`) reads `enabled` and `required` only. No code there changes. A regression guard pins it (task 4.4).

### Data shape

`fields.json` entry (snake_case like the rest; the key is `eudr` in both the file and the contract):

```json
{"id": "region", "enabled": true, "required": false, "in_report": true, "eudr": true}
```

### API contract

- `GET /fields?country=CC` → `list[UploadField]`: each item gains `eudr: boolean` (required). Status codes unchanged.
- `GET /admin/fields`, `POST /admin/fields` (201), `PUT /admin/fields` (reorder), `PUT /admin/fields/{key}`, `PATCH /admin/fields/{key}`, `DELETE /admin/fields/{key}`: every returned field gains `eudr`.
- `PUT /admin/fields/{key}` request (`FieldUpdate`) gains optional `eudr: boolean`; `null` → 422; core → 400 (unchanged string `detail`).

### Cross-stack wiring

`pnpm contracts` (root) regenerates `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts`. Then, from `apps/api`, `uv run python -m tests.modules.layers.fields_fixture` regenerates `apps/web/src/test/fixtures/defaultUploadFields.json`, and `uv run python -m tests.regression.acceptance_fields` regenerates `apps/web/src/test/fixtures/acceptanceUploadFields.json`. The web types consume `eudr` in `eudr-flag-web-types`.

## Hazards (Step 2b), one entry per touched file

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/models/fields.py` | A response field given a default drops out of the OpenAPI's required list unless the model config stays. `tests/test_openapi.py` checks it. | `models/fields.py:21`; CLAUDE.md, "A field the response always sends is required" |
| `apps/api/app/modules/layers/fields.py` | A plain default would strip the mark from every bare stored entry (D1). Validation is all-or-nothing, so an over-strict rule resets a whole country. A non-hashable `id` once made `GET /fields` answer 500: keep the `isinstance(field_id, str)` guards. | `store.py:617-625`; `layers/fields.py:244-246`; PR #248 review |
| `apps/api/app/modules/maps/helpers.py` | `to_public_field` is shared by the public and admin routes, so a missing key breaks both at once. No other known hazard. | `maps/fields.py:28`; `admin/fields.py:354-365` |
| `apps/api/app/modules/admin/models.py` | A flag sent as `null` once reached storage. `_flags_are_not_null` must cover `eudr`. | `admin/models.py:428-433`; PR #253 |
| `apps/api/app/modules/admin/fields.py` | A partial PUT once wiped stored flags by echoing the effective ones. Only the keys the body sends may be written. A mistyped `_refusal` code becomes a 500 (this change adds none). | PR #253 (e16861c2, 9df2b732); PR #274 |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | A stale generated file fails both CI jobs. | CLAUDE.md, "A contract change commits the model, `openapi.json` and `schema.d.ts` together" |
| `apps/web/src/test/fixtures/defaultUploadFields.json` | It is compared byte for byte with the API's default. | `apps/api/tests/modules/layers/test_fields.py:481-487`; generator `tests/modules/layers/fields_fixture.py` |
| `apps/web/src/test/fixtures/acceptanceUploadFields.json` | It is compared byte for byte; the EUDR acceptance cases read it. Its meaning doesn't change, only the new key. | `apps/api/tests/regression/test_acceptance_fields.py`; generator `tests/regression/acceptance_fields.py` |
| `apps/api/tests/modules/layers/test_fields.py`, `apps/api/tests/modules/admin/test_fields.py`, `apps/api/tests/modules/farms/test_parse_fields.py` | Full-dict equalities pin today's response shape (`admin/test_fields.py:103-112`). They gain `eudr` with the behaviour, never to make CI pass. | cited lines |

## Risks / Trade-offs

- [An older API reading a file this release wrote ignores `eudr`.] → Unknown keys are ignored (`layers/fields.py:62-64`), so a rollback keeps every country's configuration; only the mark disappears.
- [The web doesn't type-check until `eudr-flag-web-types`.] → Only the final tree must be green.

## Migration Plan

No data migration: a missing `eudr` takes its default. The web and the API deploy together. A tab loaded before the deploy ignores the new key.

## Open Questions

None.

## Signal tracing

N/A: the change introduces no signal between pipeline stages. `eudr` is a product field of the contract, consumed by the web in the later changes.
