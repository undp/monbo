## Context

The ten EUDR acceptance cases run on both sides with the default upload configuration only:

- API: `apps/api/tests/regression/test_acceptance.py:50-54` posts `read_farm_rows()` to `POST /farms/parse` with the flat layers root of `tests/regression/fixtures/maps` (`pipeline.py:29`), which has no `fields.json`, so Colombia gets `DEFAULT_FIELDS` (`app/modules/layers/fields.py:183`).
- Web: `apps/web/src/utils/reportAcceptance.test.tsx:87-106` renders `ReportDocument` without `uploadFields`, which prints the default report (`utils/report.tsx:120-121`).

Each unit tested its own part with a configuration (`tests/modules/farms/test_parse_fields.py`, `src/utils/reportFields.test.tsx`), but never with the ten farms. CAMPOS-9 (undp/monbo#245) asks for one acceptance run with a non-default configuration on each side, without touching the meaning of the ten cases.

Facts this design rests on (opened in this run):

- A stored `fields.json` entry is snake_case (`in_report`), validated strictly, and **any** invalid entry makes the whole file fall back to the default configuration (`fields.py:55-104`, `:226-260`). A broken fixture would therefore make an acceptance test pass silently against the default.
- `GET /fields` answers `to_public_field(field)` for each effective field (`app/modules/maps/helpers.py:115-130`); `tests/modules/layers/fields_fixture.py` already keeps `apps/web/src/test/fixtures/defaultUploadFields.json` equal to that answer for the default, checked by `tests/modules/layers/test_fields.py:306-309`.
- `validate_farm_fields` raises a 400 at the first problem, naming the farm and the field (`app/modules/farms/fields.py:34-95`); a disabled builtin comes back null (`:80-81`).
- The per-country layout in tests is `country_root` / `CountryMapsRoot.register` (`tests/conftest.py:61-112`), and `write_fields` writes a country's file (`tests/modules/layers/test_fields.py`).
- Every regression farm has a region in the Excel (`read_farm_rows()`, e.g. F01 "Orellana (Amazonía)"), so disabling `region` is observable.
- The report drops the region from the sheet's place when the plan says so (`utils/report/sections.tsx:481-487`, `:519-526`) and prints each enabled, in-report custom field (`utils/report/farmFields.ts:58-78`).

## Goals / Non-Goals

**Goals:**

- One non-default configuration, stored once, used by both suites.
- API: the configuration is in force (no silent fallback), the required new field is enforced on the ten farms, and it changes only the configurable values.
- Web: the report of the ten farms under that configuration keeps every case's meaning and prints the configured fields.

**Non-Goals:**

- Changing or regenerating `expected_results.json`, `regressionResults.json`, `regression_farms.xlsx` or the numeric baseline.
- Running `POST /layer_analysis/analyze` under the configuration: the analysis body carries geometries only, and the upload fields never reach it.
- Production code changes.

## Decisions

1. **The configuration.** `apps/api/tests/regression/fixtures/acceptance_fields.json`, the content of `CO/fields.json`:

   ```json
   [
     {
       "id": "cert_rfa",
       "type": "text",
       "label": { "es": "Certificación RFA", "en": "RFA certification" },
       "example": { "es": "RFA-0001", "en": "RFA-0001" },
       "required": true,
       "in_report": true
     },
     { "id": "region", "enabled": false }
   ]
   ```

   «Certificación RFA» is the field the units' `dev` acceptance criteria use (#239–#244), so the automated run and the manual run on `dev` speak of the same thing. Alternative rejected: a number or date field, which would test value parsing that `test_parse_fields.py` already covers; a text field keeps the acceptance about meaning, not formats.

2. **The web copy is generated, not hand-written.** A module `apps/api/tests/regression/acceptance_fields.py` (pattern of `tests/modules/layers/fields_fixture.py`) exposes `ACCEPTANCE_FIELDS_PATH`, `acceptance_fields()` (the parsed stored list), `render()` (the `GET /fields` body for it: `parse_fields(...)` then `to_public_field(...).model_dump(mode="json")`, `indent=2`, `ensure_ascii=False`, trailing newline) and `main()`, which writes `apps/web/src/test/fixtures/acceptanceUploadFields.json`. Regenerate with `uv run python -m tests.regression.acceptance_fields`. `render()` asserts the parse is not the default (`is_default is False` and no `errors`), so a broken fixture cannot be rendered into a default copy. Alternative rejected: a hand-written web JSON, which could drift from what the API answers.

3. **API test** `apps/api/tests/regression/test_acceptance_fields.py`, using `country_root.register("CO")` and writing the fixture as `CO/fields.json`:

   - `GET /fields?country=CO` lists `cert_rfa` as required and `region` as disabled — the tripwire against a silent fallback to the default.
   - The rows of `read_farm_rows()` without `attributes` → 400 whose detail names `F01` and `cert_rfa`.
   - The same rows with F05 alone lacking `cert_rfa` → 400 naming `F05` (each farm is checked, not only the first).
   - Default parse (same root, before writing `fields.json`) vs configured parse (after, with `attributes={"cert_rfa": f"RFA-{id}"}`): for every farm, `attributes == {"cert_rfa": f"RFA-{id}"}`, `region is None`, and the two dicts are equal once `region` and `attributes` are removed. F04's and F05's `polygon` `(type, area, areaEstimated)` are asserted explicitly, as in `test_acceptance.py:77-92`.
   - The web copy equals `render()`, skipped when `apps/web` is absent, with a message naming the regenerate command (pattern of `test_acceptance.py:117-126`).

4. **Web test** in `apps/web/src/utils/reportAcceptance.test.tsx`, a new `describe` block, so the ten farms keep a single setup. Its local `render(selection, locale)` gains an optional third argument `{ uploadFields?: UploadField[]; attributes?: (id: string) => FarmData["attributes"] }`, passed through to `ReportDocument` and merged into each farm; without it, the existing blocks render exactly what they render today. The block, with selection A in Spanish:

   - guards the fixture: `cert_rfa` is enabled, required and in the report, and `region` is disabled;
   - for each analysed farm, the Deforestación card (`deforestationCardOf`) is equal to the one rendered with the default configuration;
   - the country alert table and F04/F05 area lines of the existing "what every sheet says" block hold (reusing its expected values, not re-deriving them);
   - each sheet contains `Certificación RFA RFA-<id>`, and no sheet contains `Alajuela` (the factory's region, `src/test/factories.ts:40`) or `País / Región`;
   - F10 is on no page.

   The farms keep the factory's region on purpose: the report must hide a disabled field by configuration, not because the data happens to be empty. Alternative rejected: a separate test file, which would duplicate about 100 lines of setup (`reportAcceptance.test.tsx:19-133`) or force moving them into `src/test/`.

5. **Spec.** An ADDED requirement in `eudr-acceptance`; the existing requirement is unchanged.

## Hazards (Step 2b)

- `apps/api/tests/regression/fixtures/acceptance_fields.json` (new): an invalid entry falls back to the default without failing (`fields.py:226-260`). Mitigated by the `GET /fields` tripwire and by `render()` refusing a default parse.
- `apps/api/tests/regression/acceptance_fields.py` (new): no known hazard; it mirrors `fields_fixture.py`.
- `apps/api/tests/regression/test_acceptance_fields.py` (new): the layers root is process-wide (`set_layers_root`); the module-scoped `results`/`parsed` fixtures of `test_acceptance.py` set and reset their own root, so this file must use the function-scoped `country_root` fixture, which resets it on teardown (`conftest.py:107-112`). The `fields.json` cache keys on (mtime, size): writing through `write_fields` bumps the mtime (`test_fields.py`, `write_fields`).
- `apps/web/src/utils/reportAcceptance.test.tsx`: the EUDR acceptance test; `CLAUDE.md` ("EUDR acceptance") says to update it only when a case's meaning changes. The change adds a block and an optional argument; no existing assertion may change (checked by the diff touching no existing `expect`).
- `apps/web/src/test/fixtures/acceptanceUploadFields.json` (new): generated; editing it by hand fails the API equality test.
- `openspec/specs/eudr-acceptance/spec.md`: no known hazard; written only through the archive.

## Data shape / API contract / cross-stack wiring

- Data shape: N/A — no model or stored shape changes; the fixture uses the existing `fields.json` shape.
- API contract: N/A — no route or model changes.
- Cross-stack wiring: the web fixture is generated from the API's answer; that is the only link, and it is test-only.

## Signal tracing

N/A — the change introduces no signal between stages; it adds tests.

## Risks / Trade-offs

- [The report test compares cards across two renders] → a change that alters the card in both renders equally would pass this block; the existing blocks still pin the card text itself.
- [The web fixture is a third generated copy] → the API test names the regenerate command, like the two existing copies.
