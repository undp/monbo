## Context

- `InputFarmData` (`apps/api/app/models/farms.py:83-100`) has the core fields mandatory
  (`producerName`, `productionQuantity`, `productionQuantityUnit`, `cropType`) and `region`,
  `association` optional; `documents: list[Document]` is a required key that may be empty. It has
  no `model_config`, so unknown keys are ignored (Pydantic's default).
- `FarmData` (`:63-80`) sets `json_schema_serialization_defaults_required`, so a defaulted field
  is required in the OpenAPI. `PreProcessedFarmData` (`:103-123`) is the internal shape between
  validation and the response.
- `parse_farms_validation` (`apps/api/app/modules/farms/validations.py:292-355`) loops over the
  farms and builds `PreProcessedFarmData`; each validator raises the first error as a 400.
  `parse_base_information` builds `FarmData` in `apps/api/app/utils/farms.py:250-264`.
- Number parsing is `parse_float_string(value, locale)` (`apps/api/app/utils/numbers.py`): it
  returns `float(value)` for an `int`/`float`, so a huge JSON integer raises `OverflowError`, and a
  string of 400 digits passes the regex and becomes `inf`. Dates are `parse_production_day`
  (`validations.py:136-148`), links `is_valid_url` (`apps/api/app/utils/url.py`: `http`/`https`
  and a host).
- CAMPOS-1: `LayersRoot.country_fields(code)` (`apps/api/app/modules/layers/store.py:870-875`)
  returns the effective fields as snake_case dicts with `id`, `kind`, `label`, `enabled`,
  `required` and `in_report` (plus `type`, `example` for custom), in order. It never raises: the
  default configuration covers the flat layout, an unregistered or disabled country, a missing,
  invalid or unreadable file (`app/modules/layers/fields.py:186-194`, `store.py:262-306`).
  `required` is already false for a disabled field (`fields.py:152-174`). `CUSTOM_FIELDS_MAX = 10`
  (`fields.py:51`).
- `POST /farms/parse` (`apps/api/app/modules/farms/router.py:14-76`) validates the locale
  (`en`/`es`) before the farms. `note_usage` only gets counts.
- The web sends the rows untyped (`apps/web/src/api/farms.ts:9-27`, `FarmRow` is
  `Record<string, unknown> & {...}` in `apps/web/src/interfaces/FarmRow.ts:9`) and shows a generic
  error on any non-2xx.

## Goals / Non-Goals

**Goals:**

- The contract carries custom values (`attributes`) and the parse route enforces each country's
  required builtin and custom fields and the custom types.
- With the default configuration, the same bodies give the same answers as today, plus
  `attributes: {}` in each `FarmData`.

**Non-Goals:**

- Core fields stay as they are (D14), validated by Pydantic (a missing key is a 422, as today).
- No web rendering, no reading custom columns (CAMPOS-4 to CAMPOS-8).
- No request-size or farm-count cap.

## Decisions

### 1. Contract shape

- `InputFarmData.attributes: Optional[dict[str, StrictStr | StrictInt | StrictFloat | None]] = None`.
  Strict members so a JSON `true` is not read as `1` (Pydantic's lax `int` accepts booleans);
  a boolean, list or object is a contract error (422), like any other wrongly typed field.
- `PreProcessedFarmData.attributes: dict[str, str | float]` and
  `FarmData.attributes: dict[str, str | float] = Field(default_factory=dict)`, required in the
  OpenAPI through the model's existing config. Only non-empty values of enabled custom fields, in
  the country's field order.
- Alternative rejected: one property per custom field, impossible with per-country keys; a list of
  `{key, value}` pairs, heavier for every consumer with no gain (keys are unique).
- Alternative rejected: keeping empty values as `null` in the response. Leaving them out means
  "absent = empty" for CAMPOS-6/7/8 (D7: an empty optional field is not shown).

### 2. Where the logic lives

A new `apps/api/app/modules/farms/fields.py` (a named file, as `CLAUDE.md` allows for logic) with:

- `validate_farm_fields(farm: InputFarmData, fields: list[dict], locale: str) -> FarmFields`,
  where `FarmFields` is a small frozen dataclass with `region`, `association`, `documents` and
  `attributes` already filtered and normalized;
- the caps as module constants: `ATTRIBUTES_MAX = CUSTOM_FIELDS_MAX` (imported from
  `app.modules.layers.fields`), `TEXT_MAX_LENGTH = 500`, `VALUE_MAX_LENGTH = 2048`,
  `MAX_ECHOED = 40` (how much of a key or value a message repeats).

`parse_farms_validation` keeps a `dict[str, list[dict]]` of fields per country for the request
(one `country_fields` call per country, not per farm), calls `validate_farm_fields` after
`validate_country_code`, and builds `PreProcessedFarmData` from its result. The existing
`validate_documents` runs only when documents are enabled (on the filtered list).

Order inside one farm: count cap, unknown keys, then the fields in the country's order (required
check, then length, then type). The first problem raises.

### 3. Messages

`Farm {id}: {problem} '{label}' ({key}).`, with `label` in the request's `locale` (`en`/`es`,
already validated) and the key, e.g. `Farm F01: the field 'Región' (region) is required.` An
unknown key is repeated with `repr()` truncated to `MAX_ECHOED`, never the full value. All raises
are `HTTPException(status_code=400, ...)`, chained with `from exc` when they come from a caught
exception (`ValueError`, `OverflowError`).

### 4. Types

- `number`: a non-bool `int`/`float`, or a string read by `parse_float_string(value, locale)`.
  `OverflowError` and `ValueError` become a 400; a non-finite result (`math.isfinite`) is a 400.
- `date`: a string read by `parse_production_day`, returned as `date.isoformat()`.
- `link`: a string; trimmed; `is_valid_url`.
- `text`: a string; trimmed; at most `TEXT_MAX_LENGTH`.
- A non-string value for `text`, `date` or `link` is a 400 (the web sends text as strings, as it
  already does for `producerName`). Any string longer than `VALUE_MAX_LENGTH` is a 400 before it
  is parsed.

### 5. Disabled fields (confirmed by the user, 2026-12-09)

A disabled builtin or custom field is dropped without error: `region`/`association` become
`None`, `documents` become `[]` without checking their URLs, a disabled custom key is left out of
`attributes`. Rationale: a template downloaded before the admin disabled the field still uploads,
and a disabled field can't reach the report whatever the client sends. Alternative: reject the key
with a 400, stricter but it breaks old templates for no gain.

### 6. Caps (confirmed by the user, 2026-12-09)

At most 10 entries in `attributes` (the custom-field limit, enabled and disabled together, so a
valid body never needs more), text at most 500 characters once trimmed, any other string at most
2048 characters (the usual URL limit). The count cap gives a clear message before per-key checks;
any extra key would be unknown anyway.

### API contract

- Route: `POST /farms/parse?locale=en|es`, unchanged.
- Request: each `InputFarmData` may add `attributes`.
- Response: each `FarmData` adds `attributes` (always present).
- Status codes: 200; 400 for the new problems above (and the existing ones); 422 for a wrongly
  typed `attributes` value or missing core keys, as today for any contract error.

### Data shape

N/A beyond the contract above: no storage, nothing in the usage events.

### Cross-stack wiring

`pnpm contracts` regenerates `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts`.
`FarmData` (`apps/web/src/interfaces/Farm.ts:6`) is generated, so it gains `attributes`; every
literal typed `FarmData` in web tests and `makeFarm` in `src/test/factories.ts:26` add
`attributes: {}`. `FarmRow` gains `attributes?: Record<string, string | number | null> | null`.

### Signal tracing

N/A: the change introduces no marker, label or verdict passed between pipeline stages.

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/models/farms.py` | A contract change without regenerating `openapi.json` and `schema.d.ts` fails both CI jobs | `CLAUDE.md` "A contract change commits the model, `openapi.json` and `schema.d.ts` together" |
| `apps/api/app/modules/farms/validations.py` | A number path that raises `OverflowError` or yields `inf` becomes a 500 or a non-finite value in the report | `apps/api/app/utils/numbers.py` (`float(value)` for ints; regex lets 400 digits through); PR #211 chained date errors `from exc` |
| `apps/api/app/modules/farms/fields.py` (new) | Echoing a hostile key or value in full in the 400 message | `CLAUDE.md` Security: every public body is hostile; `validations.py:27` `MAX_ECHOED_DATE` precedent |
| `apps/api/app/utils/farms.py` | `FarmData` built outside the try: a missing `attributes` argument would silently default to `{}` and drop values | `apps/api/app/utils/farms.py:250-264` |
| `apps/api/tests/regression/test_regression.py` | The full-shape assertion of `/farms/parse` fails once `attributes` is added; it is edited by hand, not regenerated | `tests/regression/test_regression.py:91-120` |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | CAMPOS-3 regenerates the same files in parallel: a hand-merged conflict leaves them stale | Sub-issue #238 "Conflictos"; resolve by merging `origin/feat/upload-fields` and re-running `pnpm contracts` |
| `apps/web/src/interfaces/FarmRow.ts` | None known | — |
| `apps/web/src/test/factories.ts` and `FarmData` literals in tests | `tsc` fails once `attributes` is required | `factories.ts:26`, `utils/resultsExport.test.ts:45` |
| `apps/api/tests/modules/farms/test_parse_fields.py` (new) | `country_fields` reads through the process-wide layers root; a test that doesn't reset it leaks the config | `tests/conftest.py:107-112` (`country_root` sets and clears it) |

## Risks / Trade-offs

- [The web shows a generic error for any 400 from `/farms/parse`] → Until CAMPOS-4 checks the
  config's required fields in the browser, a country-required field reaches the user as a generic
  error. All units ship together from `feat/upload-fields` (D13), so no country sees the gap.
- [A client sending `attributes` to a country without custom fields now gets a 400] → No client
  sends it today; CAMPOS-4 only sends keys from `GET /fields`.
- [One `country_fields` call per country per request] → It stats the file and uses the cache of
  CAMPOS-1; with many farms of one country it runs once.

## Migration Plan

None: no stored data. Rollback is reverting the PR.

## Open Questions

None. Decisions 5 (drop a disabled field's value) and 6 (caps 10 / 500 / 2048) were confirmed
by the user at Puerta 1 on 2026-12-09.
