Run API commands from `apps/api` and the contract from the repo root. Keep the numeric
baseline, regression and EUDR acceptance green without regenerating anything. Groups
1–3 are disjoint; group 4 writes only generated files; group 5 only tests.

## 1. Limits

Files: apps/api/app/config/constants.py

- [x] 1.1 Add `MAX_OVERLAP_CANDIDATE_PAIRS = 50_000` and `MAX_LAYERS_PER_REQUEST = 100`
  to `RequestLimits` (design D2, D4).

## 2. Overlap check

Files: apps/api/app/modules/polygons_validation/helpers.py, apps/api/app/modules/polygons_validation/models.py, apps/api/app/modules/polygons_validation/router.py

- [x] 2.1 `detect_overlaps`: skip `idx <= i` and drop the list (design D1).
- [x] 2.2 Count the candidate pairs first and raise `TooManyOverlapsError` with the
  literal condition `candidates > RequestLimits.MAX_OVERLAP_CANDIDATE_PAIRS` (design D2).
- [x] 2.3 Add `ValidationRefusalCode`, `ValidationRefusal` and
  `ValidationRefusalResponse` (design D3).
- [x] 2.4 In the router, turn `TooManyOverlapsError` into the coded 400 `from exc` and
  declare `responses={400: {"model": ValidationRefusalResponse}}`.

## 3. Layers per request

Files: apps/api/app/modules/layer_analysis/models.py, apps/api/app/modules/layer_analysis/router.py

- [x] 3.1 `AnalyzeBody.maps`: `Field(max_length=RequestLimits.MAX_LAYERS_PER_REQUEST)`.
- [x] 3.2 `/analyze`: `requested_ids = set(body.maps)` for the filter and the `unknown`
  difference (design D4).

## 4. Contract

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 4.1 `pnpm contracts` from the repo root; both files in this change's commit.

## 5. Tests

Files: apps/api/tests/modules/test_polygons_validation.py, apps/api/tests/modules/layer_analysis/test_router.py

Every mutant runs through
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <s> --replace <s> --test <t>`.
Patch `RequestLimits.MAX_OVERLAP_CANDIDATE_PAIRS` small (for example 10) instead of
building 50,000 pairs.

- [x] 5.1 **Fix tripwire**: with the limit patched to 10, six stacked farms (15 pairs)
  → `/validate` 400 with `detail.code == "too_many_overlaps"` and `params.max == 10`.
  Red pre-change (200). Mutant: `--file app/modules/polygons_validation/helpers.py --find
  "candidates > RequestLimits.MAX_OVERLAP_CANDIDATE_PAIRS" --replace
  "candidates > RequestLimits.MAX_OVERLAP_CANDIDATE_PAIRS * 10"`.
- [x] 5.2 Regression guard: with the limit patched to 15, the same six farms are
  validated (200): exactly 15 is not refused. Mutant: `--find
  "candidates > RequestLimits.MAX_OVERLAP_CANDIDATE_PAIRS" --replace
  "candidates >= RequestLimits.MAX_OVERLAP_CANDIDATE_PAIRS"` in the same file.
- [x] 5.3 Regression guard: for a fixed set of farms with three overlaps, the overlap
  inconsistencies (farm ids, order, percentage, area) are identical to what the
  pre-change code returns (assert the literal expected list). Mutant: `--find
  "idx <= i" --replace "idx < i"` (each pair would be reported twice).
- [x] 5.4 **Fix tripwire**: `/analyze` with 101 map ids → 422. Mutant: `--file
  app/modules/layer_analysis/models.py --find
  "max_length=RequestLimits.MAX_LAYERS_PER_REQUEST" --replace
  "max_length=RequestLimits.MAX_LAYERS_PER_REQUEST + 1"`.
- [x] 5.5 Run `tests/test_numeric_baseline.py`, `tests/regression/` and
  `tests/test_openapi.py`: green and unchanged.

## 6. Checks

- [x] 6.1 From `apps/api`: `uv run ruff check .`, `uv run black --check .`,
  `uv run mypy app`, `uv run python -m app.openapi --check`.
