Groups 1–2 (API) and 4 (web) write disjoint files; group 3 (contracts) writes only generated
files and runs after groups 1–2. Run commands from `apps/api` or `apps/web` as noted.

## 1. API contract and validation

Globs: apps/api/app/models/farms.py, apps/api/app/modules/farms/fields.py, apps/api/app/modules/farms/validations.py, apps/api/app/utils/farms.py

- [x] 1.1 In `app/models/farms.py`, add `attributes: Optional[dict[str, StrictStr | StrictInt | StrictFloat | None]] = None` to `InputFarmData`, `attributes: dict[str, str | float]` to `PreProcessedFarmData`, and `attributes: dict[str, str | float] = Field(default_factory=dict)` to `FarmData` (with a one-line comment: custom fields by key, only non-empty values of enabled fields). Core fields unchanged. Done: `uv run mypy app` passes.
- [x] 1.2 Create `app/modules/farms/fields.py` with the constants (`ATTRIBUTES_MAX = CUSTOM_FIELDS_MAX`, `TEXT_MAX_LENGTH = 500`, `VALUE_MAX_LENGTH = 2048`, `MAX_ECHOED = 40`), a frozen `FarmFields` dataclass (`region`, `association`, `documents`, `attributes`) and `validate_farm_fields(farm, fields, locale) -> FarmFields` following design decisions 2–6: count cap, unknown keys, then each builtin and custom field in config order (required, length, type). Disabled fields are dropped. Messages `Farm {id}: … '{label}' ({key}).` with the label in `locale`; every raise is `HTTPException(400)`, `from exc` when catching `ValueError`/`OverflowError`; non-finite numbers rejected. Done: mypy, ruff and black pass.
- [x] 1.3 In `parse_farms_validation` (`app/modules/farms/validations.py`), cache `get_layers_root().country_fields(country)` per country for the request, call `validate_farm_fields` after `validate_country_code`, run `validate_documents` only on the filtered documents, and fill `region`, `association`, `documents` and `attributes` of `PreProcessedFarmData` from its result. Update the docstring's list of 400s.
- [x] 1.4 In `parse_base_information` (`app/utils/farms.py`), pass `attributes=farm.attributes` to `FarmData`.

## 2. API tests

Globs: apps/api/tests/modules/farms/test_parse_fields.py, apps/api/tests/regression/test_regression.py

- [x] 2.1 Create `tests/modules/farms/test_parse_fields.py` (uses `country_root`, registers CO and EC, writes `CO/fields.json` like `tests/modules/layers/test_fields.py:66-71`, posts to `/farms/parse`). Cover every scenario of `specs/upload-fields/spec.md`:
  - builtin `region` required and missing → 400 naming the farm and `region`; blank `"  "` also 400; same body for EC (no file) → 200; `association` required and missing → 400; `documents` required with `[]` → 400;
  - required custom missing / `""` / `null` → 400 naming farm and key;
  - unknown key → 400; 11 entries → 400 naming the limit; a hostile 5000-character key is echoed at most `MAX_ECHOED` characters;
  - number: `"1.234,5"` with `es` → `1234.5`; `"1,234.5"` with `en` → `1234.5`; `"1.234,5"` with `en` → 400; JSON `7` → `7.0`; 400-digit JSON integer → 400; 400-digit string → 400; `"abc"` → 400;
  - date: `"15/03/2024"` → `"2024-03-15"`; `"31/02/2024"` → 400; a number for a date → 400;
  - link: `"javascript:alert(1)"` → 400; `" https://example.org/c.pdf "` → trimmed;
  - text: `" L-204 "` → `"L-204"`; 501 characters → 400; a number for a text field → 400; a string over 2048 characters for a link → 400;
  - JSON `true` as a value → 422 (contract);
  - disabled `documents` with an `ftp://` URL → 200 and `documents: []`; disabled `region` sent → `region: null`; disabled custom key → 200 and not in `attributes`;
  - empty optional values left out; no `attributes` → `{}`; `attributes` follows the config order;
  - default configuration (no `fields.json`): a body without `region`/`association`/documents → 200 with `attributes: {}`; an invalid document URL → still 400; missing `producerName` → still 422.
- [x] 2.2 Add `"attributes": {}` to the expected body of `test_parse_response_keeps_the_full_farm_shape` in `tests/regression/test_regression.py` (a hand edit; do not run `tests.regression.generate`).
- [x] 2.3 Tripwires (run with `falsify.mjs` on the post-change tree; all regression guards except where noted):
  - fix tripwire, `region` required → 400: observe red on the pre-change tree (it answers 200 today). Minimal mutant: `--find 'elif field["required"] and _is_blank(builtin[key])'` `--replace 'elif False and _is_blank(builtin[key])'` in `app/modules/farms/fields.py` (adapt to the exact line the coder writes; the mutant must disable only the required check).
  - regression guard, default configuration gives 200 without builtins: mutant `--find 'elif field["required"] and _is_blank(builtin[key])'` `--replace 'elif True and _is_blank(builtin[key])'` on the builtin required check.
  - regression guard, disabled custom key dropped: mutant that removes the `enabled` skip (`--find 'elif field["kind"] == "custom" and field["enabled"]:'` `--replace 'elif field["kind"] == "custom":'`).
  - regression guard, non-finite number rejected: mutant `--find "math.isfinite("` `--replace "bool("`.
  - regression guard, echo truncated: mutant `--find "[:MAX_ECHOED]"` `--replace ""`.
  Record the exact `--find`/`--replace` used for each in the commit body or the coder's report.
- [x] 2.4 From `apps/api`: `uv run pytest`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app` pass. `tests/regression/test_acceptance.py` and `tests/test_numeric_baseline.py` pass without regenerating anything.

## 3. Contracts

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 3.1 From the repo root, `pnpm contracts`. Done: `uv run python -m app.openapi --check` passes and `schema.d.ts` shows `attributes` required in `FarmData` and optional in `InputFarmData`. If `origin/feat/upload-fields` moved (CAMPOS-3), merge it first and re-run `pnpm contracts`; never hand-merge these files.

## 4. Web compiling

Globs: apps/web/src/interfaces/FarmRow.ts, apps/web/src/test/factories.ts, apps/web/src/**/*.test.ts, apps/web/src/**/*.test.tsx

- [x] 4.1 `src/interfaces/FarmRow.ts`: add `attributes?: Record<string, string | number | null> | null;` with a comment (custom fields by key, as `GET /fields` names them; CAMPOS-4 fills it).
- [x] 4.2 Add `attributes: {}` to `makeFarm` in `src/test/factories.ts` and to every literal typed `FarmData` that `tsc` flags (e.g. `src/utils/resultsExport.test.ts`).
- [x] 4.3 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass, including `src/utils/reportAcceptance.test.tsx` without touching `src/test/fixtures/regressionResults.json`. No new web test: the web renders nothing new, and the type is covered by `tsc`.
