## Context

`apps/api/tests/regression/pipeline.py:43-47` defines `ANALYZE_PATH` and `LEGACY_ANALYZE_PATH`
with the note "remove it once production serves /layer_analysis". `post_analysis`
(`pipeline.py:132-139`) retries on the legacy route when the new one answers 404 and the client is
not in process. `run_pipeline` (`pipeline.py:142-200`) computes `in_process = client is None`
(`pipeline.py:156`), passes it to `post_analysis` (`pipeline.py:185`) and also uses it to pin the
overlap threshold (`pipeline.py:187-195`). `test_parity.py:47-93` has a `_RouteClient` stub and
three tests on the fallback: legacy used for an old API, only the new route for a new one, and no
fallback in process.

Production serves the new route: `GET /health` on the production API answered
`{"version":"2.1.2",...}` and `POST /layer_analysis/analyze` with `{}` answered 422 (2026-12-22).

## Goals / Non-Goals

**Goals:** no code path of the project posts to `/deforestation_analysis/analize`; a deployed API
without `/layer_analysis/analyze` makes the parity run fail loudly.

**Non-Goals:** CI against production; changing the regression results.

## Decisions

1. **`post_analysis(client, body)`** posts to `ANALYZE_PATH`, calls `raise_for_status()` and returns
   the JSON. Its docstring says the old route was removed without an alias and production serves
   the new one since 2.0.0. The `in_process` argument goes away; `run_pipeline` keeps its local
   `in_process` for the threshold. *Rejected:* inlining the call into `run_pipeline` — the tests
   exercise `post_analysis` directly with a stub client, which is the cheapest way to pin "no
   fallback".
2. **Tests:** keep `_RouteClient` and `test_a_deployed_api_after_the_rename_gets_only_the_new_route`
   (with the new signature); replace `test_a_deployed_api_before_the_rename_gets_the_legacy_route`
   and `test_in_process_there_is_no_fallback` with one test,
   `test_a_deployed_api_without_the_route_fails_without_a_fallback`, whose stub serves only
   `"/deforestation_analysis/analize"` (a literal, since the constant is gone) and which asserts
   that `post_analysis` raises and that the only call was to `ANALYZE_PATH`.

## Risks / Trade-offs

- [Someone runs `parity` against an old self-hosted 1.x API] → it now fails with the 404 instead
  of comparing; that API can't be compared with the current contract anyway.

## Hazards (per touched file)

- `apps/api/tests/regression/pipeline.py` — `generate` and `test_regression.py` call
  `run_pipeline` in process; the threshold pin depends on `in_process` (`pipeline.py:187-195`),
  so the local variable must stay. Evidence: `pipeline.py:156`, `pipeline.py:187`. History:
  added in #128 (GC-12) per #170.
- `apps/api/tests/regression/test_parity.py` — `test_same_layers_give_no_differences` sets a
  global layers root and resets it in `finally` (`test_parity.py:15-21`); leave it untouched.
  No other known hazard.

## Data shape / API contract

N/A — test tooling only; no route, model or generated file changes.

## Signal tracing

N/A — no signal introduced.
