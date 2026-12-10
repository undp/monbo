All tripwires in this change are **regression guards**: the behaviour is already correct on `feat/upload-fields`, so each is green before and after, and each is falsified by its named mutant on the post-change tree with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`. No existing assertion of `test_acceptance.py` or `reportAcceptance.test.tsx` changes, and nothing is regenerated except the new web fixture.

## 1. API: the acceptance configuration and its parse

Globs: apps/api/tests/regression/fixtures/acceptance_fields.json, apps/api/tests/regression/acceptance_fields.py, apps/api/tests/regression/test_acceptance_fields.py, apps/web/src/test/fixtures/acceptanceUploadFields.json

- [x] 1.1 Add `apps/api/tests/regression/fixtures/acceptance_fields.json` with exactly the two entries of design decision 1.
- [x] 1.2 Add `apps/api/tests/regression/acceptance_fields.py` per design decision 2 (`ACCEPTANCE_FIELDS_PATH`, `acceptance_fields()`, `render()` refusing a default or erroring parse, `main()`, module docstring naming the regenerate command). Run `uv run python -m tests.regression.acceptance_fields` from `apps/api` to write `apps/web/src/test/fixtures/acceptanceUploadFields.json`.
- [x] 1.3 Add `apps/api/tests/regression/test_acceptance_fields.py` with the five tests of design decision 3, using `country_root` and `write_fields` (import it from `tests.modules.layers.test_fields`, as `test_parse_fields.py` does) and `read_farm_rows()`. Module docstring: what the configuration is and that the ten cases keep their meaning.
  - Mutant (config tripwire): in `apps/api/tests/regression/fixtures/acceptance_fields.json`, `--find '"required": true' --replace '"required": "yes"'` → the `GET /fields` test is red (the file falls back to the default).
  - Mutant (disabled builtin): in `apps/api/app/modules/farms/fields.py`, `--find 'builtin[key] = [] if key == "documents" else None' --replace 'builtin[key] = builtin[key]'` → the comparison test is red on `region`.
  - Mutant (required custom): in `apps/api/app/modules/farms/fields.py`, `--find 'if field["required"] and _is_blank(raw):' --replace 'if False and _is_blank(raw):'` → both 400 tests are red.
  - Mutant (web copy drift): in `apps/web/src/test/fixtures/acceptanceUploadFields.json`, `--find '"Certificación RFA"' --replace '"Certificacion RFA"'` → the equality test is red.
- [ ] 1.4 From `apps/api`: `uv run pytest tests/regression` passes; `uv run ruff check .`, `uv run black --check .` and `uv run mypy app` pass; `git status` shows no change under `tests/regression/expected_results.json`, `tests/numeric_baseline/` or `apps/web/src/test/fixtures/regressionResults.json`.

## 2. Web: the report of the ten farms under the acceptance configuration

Files: apps/web/src/utils/reportAcceptance.test.tsx

Disjoint from group 1, except that it reads the fixture group 1 generates.

- [x] 2.1 Give the local `render` an optional third argument `{ uploadFields, attributes }` (design decision 4): `uploadFields` goes to `ReportDocument`, `attributes(id)` is merged into each farm. Without it, the call is identical to today's.
- [x] 2.2 Add the `describe` block of design decision 4 (selection A, Spanish), importing `@/test/fixtures/acceptanceUploadFields.json` as `UploadField[]`. Reuse the expected alerts and area lines of the existing blocks by hoisting their tables to constants if needed, without changing any expected value.
  - Mutant (custom field printed): in `apps/web/src/utils/report/farmFields.ts`, `--find 'field.kind === "custom" && field.enabled && field.inReport' --replace 'false'` → the «Certificación RFA» assertion is red.
  - Mutant (region hidden): in `apps/web/src/utils/report/farmFields.ts`, `--find 'region: builtinPlan(fields, "region", language),' --replace 'region: { inReport: true, label: null },'` → the no-region assertion is red.
  - Mutant (fixture guard): in `apps/web/src/test/fixtures/acceptanceUploadFields.json`, set the `region` entry's `"enabled": false` to `true` (find/replace on that entry's exact text) → the fixture guard is red.
- [ ] 2.3 From `apps/web`: `pnpm exec vitest run src/utils/reportAcceptance.test.tsx` passes with every pre-existing test name and assertion unchanged (`git diff` shows no removed `expect(`); `pnpm exec tsc --noEmit` and `pnpm run lint` pass.

## 3. Archive

Files: openspec/specs/eudr-acceptance/spec.md, openspec/changes/accept-non-default-upload-fields/**

- [x] 3.1 `openspec validate accept-non-default-upload-fields --strict` passes; `openspec archive accept-non-default-upload-fields --yes`; `openspec/specs/eudr-acceptance/spec.md` has the new requirement and its five scenarios, and its existing requirement is unchanged.
