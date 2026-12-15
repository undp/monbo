## Context

The version is declared in four package files plus `FastAPI(title="Monbo API", version="2.0.1")`
(`apps/api/app/main.py:179`); `tests/test_app.py` fails when the FastAPI version differs from `pyproject.toml`
(`tests/test_app.py:12-17`). `GET /health` returns `request.app.version` (`main.py:70`). `GET /config` returns
`ConfigData(overlapThresholdPercentage, deforestationThresholdPercentage)` from `env`
(`modules/config/router.py:10-23`). The web types `RuntimeConfig` as the generated `ConfigData`
(`apps/web/src/config/runtime.ts:7`); 29 call sites in tests pass `setRuntimeConfig({...})` or mocked
`getConfig` results as literals.

## Goals / Non-Goals

**Goals:** `GET /config` returns `monboVersion` equal to `pyproject.toml`'s version; the web contract has it.

**Non-Goals:** any UI; any change to the release checklist.

## Decisions

### D1. `request.app.version`, not a new constant
`get_config(request: Request)` returns `monboVersion=request.app.version`, as `/health` does. Alternative
rejected: an `APP_VERSION` constant in `app/config/constants.py`, which would change the release checklist
in CLAUDE.md and `docs/` for no gain. `tests/test_app.py` already ties `app.version` to `pyproject.toml`.

### D2. Name and shape
`monboVersion: str` (required, `Field(description="The deployed Monbo version, as GET /health reports it")`).
`monboVersion` and not `version`: inside `/config`, a bare `version` reads like the config's own version.
`ConfigData` gets `model_config = ConfigDict(json_schema_serialization_defaults_required=True)` for
consistency with the other response models (no field has a default today, so the OpenAPI is unchanged by it).

### D3. Web tests through a factory
Add `makeRuntimeConfig(overrides: Partial<RuntimeConfig> = {})` to `src/test/factories.ts`
(`overlapThresholdPercentage: 0`, `deforestationThresholdPercentage: 0`, `monboVersion: "0.0.0-test"`), and
replace every `RuntimeConfig` literal in tests with `makeRuntimeConfig({...the same thresholds...})`. Keep each
test's thresholds exactly as they are. `runtime.ts` is not changed: no getter until EUDR-7 needs one.

### Size
More than 15 files, but every web file is a mechanical one-line replacement in a test with no behaviour
change; splitting it would leave a red `tsc` between changes for nothing. Accepted.

### Data shape / API / cross-stack
`GET /config` 200: `{overlapThresholdPercentage: number, deforestationThresholdPercentage: number, monboVersion:
string}`. No env var, no Terraform, no `NEXT_PUBLIC_*`.

### Signal tracing
N/A: a value served for display, no stage consumes it as a signal.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/modules/config/router.py` | A hard-coded version string drifts from `pyproject.toml` at the next release. | CLAUDE.md "Repo-wide" lists where the version lives |
| `apps/api/tests/modules/config/test_config.py` | The existing tests compare the whole JSON body and fail when a key is added. | `test_config.py:20-23`, `:30-33` |
| `apps/web/src/test/factories.ts` and test call sites | A changed threshold in a test while replacing literals changes what it asserts. | `utils/layerResults.test.ts:156-159` uses 5/2 |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | Stale generated files fail CI. | CLAUDE.md |

## Risks / Trade-offs

- [`request.app.version` is only as right as the release bump] → `tests/test_app.py` already guards it.
