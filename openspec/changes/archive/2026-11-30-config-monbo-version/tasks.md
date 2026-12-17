Order: change 3 of 3, after `admin-layer-coverage-form`. Group 1 (API) and group 2 (web tests) are disjoint;
group 2 needs group 1's regenerated `schema.d.ts`. Mutants run with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <a> --replace <b> --test <t>`.

## 1. API and contracts

Globs: apps/api/app/modules/config/router.py, apps/api/tests/modules/config/test_config.py, apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 1.1 `ConfigData`: add `monboVersion: str` with its description and `model_config = ConfigDict(json_schema_serialization_defaults_required=True)`; `get_config(request: Request)` returns `monboVersion=request.app.version` (design D1–D2). Update the docstring.
- [x] 1.2 Tests in `test_config.py`: `GET /config`'s `monboVersion` equals `pyproject.toml`'s `project.version` (read with `tomllib`, as `tests/test_app.py` does) and equals `GET /health`'s `version`. **Fix tripwire** (red pre-change: no key). Mutant: `--file apps/api/app/modules/config/router.py --find "monboVersion=request.app.version" --replace 'monboVersion="0.0.0"'`. Update the two existing whole-body assertions to include `monboVersion` (or compare the threshold keys only); they stay **regression guards** for the thresholds.
- [x] 1.3 `pnpm contracts`; commit `openapi.json` and `schema.d.ts` with the model.

## 2. Web tests

Globs: apps/web/src/test/factories.ts, apps/web/src/**/*.test.ts, apps/web/src/**/*.test.tsx

- [x] 2.1 Add `makeRuntimeConfig` to `src/test/factories.ts` (design D3).
- [x] 2.2 Replace every `RuntimeConfig` literal that `pnpm exec tsc --noEmit` reports (in `setRuntimeConfig(...)` calls, `getConfig` mocks and `const CONFIG = ...` objects) with `makeRuntimeConfig({...})`, keeping each test's threshold values exactly. No change to `src/config/runtime.ts` or any non-test file.
- [ ] 2.3 Verify: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` (apps/web); `uv run pytest`, `uv run python -m app.openapi --check` (apps/api). Done-condition: no test's thresholds changed (`git diff` shows only the literal → factory rewrite).
