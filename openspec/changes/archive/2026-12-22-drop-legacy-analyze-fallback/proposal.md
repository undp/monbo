## Why

`tests/regression/pipeline.py` keeps a fallback to `/deforestation_analysis/analize` for
`tests.regression.parity` against a deployed API that predates the rename to `/layer_analysis`.
Its own comment says to remove it once production serves `/layer_analysis`. Production now runs
2.1.2 (`GET /health` → `"version": "2.1.2"`, and `POST /layer_analysis/analyze` answers 422 to an
empty body, not 404; checked 2026-12-22), so the fallback is dead code that keeps a removed route
alive in the project's own tooling. This is part B of MB-10 (#170).

## What Changes

- Remove `LEGACY_ANALYZE_PATH` and the 404 fallback from `post_analysis`; it posts only to
  `/layer_analysis/analyze` and raises on any error status, in process or against a deployed API.
- Drop the `in_process` parameter of `post_analysis` (it only gated the fallback); `run_pipeline`
  keeps `in_process` for the pinned overlap threshold.
- Replace the tests that pinned the fallback with one that pins its absence.

## Capabilities

### New Capabilities

### Modified Capabilities
- `deforestation-analysis`: the requirement "The analysis routes live under `/layer_analysis`"
  gains a scenario stating that the project's regression tooling doesn't call the old route either.

## Impact

- `apps/api/tests/regression/pipeline.py`, `apps/api/tests/regression/test_parity.py`.
- No runtime code of the API or the web changes; no contract change.

## Non-goals

- Running `tests.regression.parity` against production as part of CI.
- Changing `expected_results.json` or regenerating the regression suite.
- The tests that check the old routes answer 404 (`test_router.py`, `test_server_events.py`): they
  stay.
