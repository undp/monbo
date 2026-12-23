## Context

Upload fields have three kinds (`openspec/specs/upload-fields/spec.md`, "Field kinds"). Today the kinds are fixed in two `Literal`s: `CoreFieldId` (`apps/api/app/models/fields.py:7-16`, eight ids including `productionDate`, `productionDateEnd`, `production`, `cropType`) and `BuiltinFieldId` (`apps/api/app/models/fields.py:17`, `region`, `association`, `documents`). Storage turns them into sets (`CORE_FIELD_IDS`, `BUILTIN_FIELD_IDS`, `apps/api/app/modules/layers/fields.py:37-38`):

- A stored core entry only places the field: `_StoredCore` (`layers/fields.py:76-77`) is `extra="ignore"` (`layers/fields.py:63`), and `_core_field` (`layers/fields.py:160-168`) fixes `required` from `_CORE_REQUIRED` (`layers/fields.py:138-140`).
- A builtin entry carries flags with one default for every id: `_StoredBuiltin.required = False` (`layers/fields.py:80-85`). `_builtin_field` derives the effective flags (`layers/fields.py:171-180`).

The parse route builds `PreProcessedFarmData` with the four production fields unconditionally (`apps/api/app/modules/farms/validations.py:380-405`): `validate_production_period` and `validate_production_quantity` always run (`validations.py:384-389`). `validate_farm_fields` (`apps/api/app/modules/farms/fields.py:35-107`) only handles builtin `region`/`association`/`documents` and custom fields: it drops a disabled builtin's value (`farms/fields.py:90-95`) and checks a required one with `_is_blank` (`farms/fields.py:29-32`).

The admin locks a core field with `_refuse_core` (`apps/api/app/modules/admin/fields.py:321-325`). `update_field` only takes a label for `SINGLE_COLUMN_BUILTINS` (`admin/fields.py:520-527`). `set_field_enabled` only refuses core fields (`admin/fields.py:535-553`).

Every admin write goes through `LayerStore.update_fields`, which appends a bare `{"id": field_id}` for each core and builtin field the file doesn't list (`apps/api/app/modules/layers/store.py:617-625`). So existing `fields.json` files on the share hold bare `{"id": "productionDate"}`, `{"id": "production"}` and `{"id": "cropType"}` entries.

## Goals / Non-Goals

**Goals:**
- Make `productionDate`, `productionDateEnd`, `production` and `cropType` builtin, with per-id defaults that keep today's behaviour for every existing file.
- Make `documents` core (always enabled, optional, in the report) without invalidating any existing file.
- Make the farm contract nullable for the four fields, validate and drop them by the country's flags, and regenerate every generated artefact in the same change.

**Non-Goals:**
- Any web behaviour (later changes of the batch).
- New refusal codes: every new refusal reuses `field_required`.
- Label overrides for the four fields.

## Decisions

### D1. The four ids move to `BuiltinFieldId`; `documents` moves to `CoreFieldId`

`CoreFieldId = Literal["id", "producer", "coordinates", "area", "documents"]` and `BuiltinFieldId = Literal["productionDate", "productionDateEnd", "production", "cropType", "region", "association"]`. `DEFAULT_ORDER` (`layers/fields.py:142-157`) is unchanged, so the default list keeps its order. `_CORE_REQUIRED` becomes `{"producer", "coordinates"}`.

- *Rejected:* a fourth kind (for example `standard`). It adds a discriminator branch to the contract and to every web `switch`, and the semantics are exactly the builtin's.

### D2. Per-id default for `required`, injected before strict validation

`_StoredBuiltin` gets a `model_validator(mode="before")` that sets `required` to `id in _BUILTIN_REQUIRED_BY_DEFAULT` (`{"productionDate", "production", "cropType"}`) when the key is missing. `required` stays `bool`, so `null` is still invalid. `_default_field` (`layers/fields.py:196-199`) already builds builtins through `_StoredBuiltin.model_validate({"id": field_id})`, so the default list picks up the same defaults.

- *Rejected:* `required: bool | None = None` resolved in `_builtin_field`. It would make a stored `"required": null` valid, which today makes the file invalid.

**Failure mode it prevents:** with the plain `required: bool = False` default, every bare `{"id": "productionDate"}` already on the share would silently turn the date optional. A test must pin that a bare entry stays required.

### D3. `documents` as core: stored flags are ignored, not invalid

`_StoredCore` already ignores extra keys (`layers/fields.py:63`, `:76-77`). So an old `{"id": "documents", "enabled": false, "required": true, "in_report": false}` loads as core and keeps its position. An old `{"id": "documents", "label": ...}`, which the `_label_only_on_single_columns` validator made invalid (`layers/fields.py:87-91`), becomes valid.

- *Rejected:* refusing a `documents` entry with flags. Under all-or-nothing validation (`layers/fields.py:14-15`, `:284-285`) it would throw the whole country back to the default configuration.

### D4. The end date's dependency is computed when the effective list is built

After `_ordered(entries)` (`layers/fields.py:216-223`), `parse_fields` forces `productionDateEnd` to `enabled`, `required` and `in_report` false when `productionDate` is disabled. The stored entry is untouched. `set_field_enabled` refuses `enabled: true` for `productionDateEnd` while the effective `productionDate` is disabled, with a plain `_bad_request` (400 string `detail`), like `_refuse_core`. The admin UI prevents it (`relax-upload-fields-admin-ui`), so it needs no coded refusal.

- *Rejected:* making the combination an invalid file. It would reset the country to the default configuration on a hand edit.
- *Rejected:* auto-disabling the end date's stored entry when the start date is disabled. It loses the admin's stored choice.

### D5. Parse: `validate_farm_fields` owns the required checks and the drop; `validations.py` parses only what remains

`FarmFields` (`farms/fields.py:21-26`) gains `production_date`, `production_date_end`, `production_quantity`, `production_quantity_unit` and `crop_type`, already dropped or nulled by the flags. The builtin loop (`farms/fields.py:89-95`) generalizes: each builtin id maps to the raw values it owns, a disabled one is nulled, and a required one is checked with `_is_blank`. For `production`, either half blank counts as blank. Then the pairing rules apply:

- a quantity without a unit is `field_required` on `production`;
- a unit without a quantity nulls both;
- an end date without a start date is `field_required` on `productionDate`.

`documents` leaves the loop (core): its value is always kept and `validate_documents` always checks it (`validations.py:312-326`, `:402`). `parse_farms_validation` calls `validate_production_period` only when a start date is left, and `validate_production_quantity` only when a quantity is left. The refusal order stays: coordinates, area, country, fields, then period and quantity (`validations.py:366-405`).

- *Rejected:* checking required-ness in `validations.py`. The disabled drop must happen before parsing, or a disabled field's invalid value is refused, which breaks "Disabled fields are dropped from the farm".

### D6. Contract shape

`FarmData`: `cropType: str | None`, `productionPeriod: ProductionPeriod | None`, `production: float | None` and `productionQuantityUnit: str | None`, with **no default**. They stay required and nullable in the OpenAPI (`json_schema_serialization_defaults_required`, `models/farms.py:70-72`, checked by `tests/test_openapi.py`).

`InputFarmData`: `productionDate: Optional[str] = None`, `productionQuantity: int | float | str | None = None`, `productionQuantityUnit: Optional[str] = None` and `cropType: Optional[str] = None`. `PreProcessedFarmData` mirrors `FarmData`'s nullability. `apps/api/app/utils/farms.py:291-298` copies the values through unchanged and needs no edit.

- **API contract:** `POST /farms/parse`. The request is `list[InputFarmData]` with the four properties now optional; the response is `list[FarmData]` with the four nullable. The 400 `ParseRefusal` codes are unchanged, and the new refusals use `field_required`. `GET /fields` and `GET /admin/fields` keep their shape, with the `CoreUploadField.id` / `BuiltinUploadField.id` enums changed. `PATCH /admin/fields/{key}` gains one 400.
- **Cross-stack wiring:** `pnpm contracts` regenerates `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts`. Then `uv run python -m tests.modules.layers.fields_fixture` and `uv run python -m tests.regression.acceptance_fields` regenerate the two web field fixtures. The web consumes the new types in the later changes.

## Hazards (Step 2b), one entry per touched file

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/models/fields.py` | The two `Literal`s feed `CORE_FIELD_IDS`/`BUILTIN_FIELD_IDS` (`layers/fields.py:37-38`) and `_FIXED_IDS` (`admin/fields.py:55`). Their union must stay the same 11 ids, or key generation and reserved keys drift. | `admin/fields.py:55`, `:160-166` |
| `apps/api/app/models/farms.py` | `ParseRefusalCode` is a closed list that drifted from the spec once; adding a code without the web's `satisfies Record<code, true>` breaks the web. This plan adds no code. A nullable field given a default would drop out of the OpenAPI's required list. | PR #304 (fixed in 7f58f345); `tests/test_openapi.py`; `models/farms.py:70-72` |
| `apps/api/app/modules/layers/fields.py` | Bare stored entries would flip to optional with a single default. Validation is all-or-nothing, so one over-strict rule resets a country. A non-hashable `id` once 500ed `GET /fields`, so keep the `isinstance(field_id, str)` guards. | `store.py:617-625`; `layers/fields.py:233-242`; PR #248 review |
| `apps/api/app/modules/admin/fields.py` | A partial PUT once wiped stored flags by echoing effective ones. `_replace` must keep sending only the changed keys. A mistyped `_refusal` code becomes a 500. | PR #253 (e16861c2, 9df2b732); PR #274 |
| `apps/api/app/modules/farms/fields.py` | A lowercase country once fell through to the default config and kept a disabled field's values. The drop must happen before any value is parsed. | PR #252; `farms/fields.py:90-95` |
| `apps/api/app/modules/farms/validations.py` | The period and quantity validators run unconditionally (`validations.py:384-389`), so they would refuse a dropped value. A farm ID was once logged: don't log farm data. | `validations.py:384-389`; PR #304 (c00493d5) |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | A stale generated file fails both CI jobs. | `CLAUDE.md`, "A contract change commits the model, `openapi.json` and `schema.d.ts` together" |
| `apps/web/src/test/fixtures/defaultUploadFields.json` | It is compared byte for byte with the API's default. | `apps/api/tests/modules/layers/test_fields.py:396-399`; generator `tests/modules/layers/fields_fixture.py:1-3` |
| `apps/web/src/test/fixtures/acceptanceUploadFields.json` | It is compared byte for byte. Its meaning (CO with `cert_rfa` required, `region` off) doesn't change, only the kinds. | `apps/api/tests/regression/test_acceptance_fields.py:113-120`; `tests/regression/acceptance_fields.py:1-6` |
| `apps/api/tests/modules/layers/test_fields.py`, `tests/modules/admin/test_fields.py`, `tests/modules/farms/test_parse_fields.py` | They pin today's kinds: `CORE_IDS`/`REQUIRED_IDS` (`test_fields.py:29-39`), core-locked `cropType`/`production` (`admin/test_fields.py:456-470`), `documents` as builtin (`admin/test_fields.py:383-395`, `:1041`), disabled/required documents (`test_parse_fields.py:88-93`, `:116-123`). They change with the behaviour, never to make CI pass. | cited lines |

## Risks / Trade-offs

- [A hand-edited file with flags on `productionDate`/`production`/`cropType` entries (ignored until now) starts applying them.] → The admin never writes flags on a core entry (`_refuse_core`), so only hand edits are affected. Accepted and stated in the proposal.
- [A country that disabled or excluded `documents` gets them back, and their links are checked again.] → This is the user's decision ("always present, optional"). It is stated in the proposal as a visible effect.
- [A blank required production value now answers `field_required` instead of `invalid_production_date` / `invalid_production_quantity`.] → The web checks required data before sending. No test pins the old code for a blank value (`tests/modules/farms/test_parse_refusals.py:86-90`, `:288-292` use non-blank values).
- [The web doesn't type-check until the later changes land.] → Only the final tree must be green.

## Migration Plan

No data migration. Existing `fields.json` files keep their meaning through D2 and D3. The web and the API deploy together. A browser tab loaded before the deploy keeps sending every value, which the new API accepts.

## Open Questions

None.

## Signal tracing

N/A: the change introduces no signal between pipeline stages. It is a contract and validation change.
