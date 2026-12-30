Run API commands from `apps/api`. This change comes after `limit-farm-size`, which
creates `RequestLimits`. Groups 1, 2 and 3 are disjoint.

## 1. Caps

Files: apps/api/app/config/constants.py, apps/api/app/modules/usage/tracking.py

- [x] 1.1 Add `MAX_JSON_BODY_BYTES` and `IMPORT_MULTIPART_ALLOWANCE_BYTES` to
  `RequestLimits` (design D1).
- [x] 1.2 Add `IMPORT_PATH`, `MAX_IMPORT_BODY_BYTES` and `BODY_CAPS` to `tracking.py`
  exactly as design D1 writes them, keeping the 20 MB single-sourced without an import
  cycle.
- [x] 1.3 Cap every path in `BODY_CAPS`, the tracked ones inside `_tracked`, with
  `_capped` taking the cap and the 413 body as arguments (design D2, D3). Update the
  module docstring.

## 2. Tests

Files: apps/api/tests/modules/usage/test_body_caps.py

Fix tripwires must be observed red on the pre-change tree (no 413 comes back) before
the fix. Every mutant runs through
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file app/modules/usage/tracking.py --find <s> --replace "" --test tests/modules/usage/test_body_caps.py`.
Patch `BODY_CAPS` entries to small values (for example 1,000 bytes) instead of posting
real 32 MB bodies.

- [x] 2.1 **Fix tripwire**: `/farms/parse` with a `Content-Length` over its cap → 413
  `{"detail": "Body over … bytes"}`, the route never runs, and one `upload` event is
  recorded as `invalid_input`. Mutant: find
  `    "/farms/parse": RequestLimits.MAX_JSON_BODY_BYTES,`.
- [x] 2.2 **Fix tripwire**: `/layer_analysis/analyze` with a chunked body (no
  `Content-Length`) over its cap → 413. Mutant: find
  `    "/layer_analysis/analyze": RequestLimits.MAX_JSON_BODY_BYTES,`.
- [x] 2.3 **Fix tripwire**: `/polygons_validation/validate` over its cap → 413. Mutant:
  find `    "/polygons_validation/validate": RequestLimits.MAX_JSON_BODY_BYTES,`.
- [x] 2.4 **Fix tripwire**: `/farms/import` with a `Content-Length` over its cap → 413
  whose `detail` is `code: "file_too_large"` with `params.maxMb == 20`, and
  `geo_import.import_geo_file` is never called. Mutant: find
  `    IMPORT_PATH: MAX_IMPORT_BODY_BYTES,`.
- [x] 2.5 Regression guard: a body under the cap on each JSON route reaches the route
  (a normal parse answers 200). Mutant: find
  `    "/farms/parse": RequestLimits.MAX_JSON_BODY_BYTES,` replaced with
  `    "/farms/parse": 1,` (the guard turns red).
- [x] 2.6 Regression guard: `MAX_IMPORT_BODY_BYTES` is the import's own limit plus the
  allowance, so a 20 MB file is never refused by the cap. Assert
  `MAX_IMPORT_BODY_BYTES == geo_import.MAX_UPLOAD_BYTES + RequestLimits.IMPORT_MULTIPART_ALLOWANCE_BYTES`.
- [x] 2.7 The existing `/events` tests (`tests/modules/usage/test_events_endpoint.py`)
  stay green unchanged.

## 3. Repository rules

Files: CLAUDE.md

- [x] 3.1 In `## Security`, next to the `POST /events` sentence, state the request
  limits: 5,000 farms per request, 10,000 ha and 50,000 vertices per farm (refused at
  `/farms/parse`, and again on `/analyze`, `/validate` and `/generate-image`), a 32 MB
  JSON body and a 20 MB import file, answered with 413 before the body is read in full.

## 4. Checks

- [ ] 4.1 From `apps/api`: `uv run pytest`, `uv run ruff check .`,
  `uv run black --check .`, `uv run mypy app`, `uv run python -m app.openapi --check`
  (the OpenAPI must not change).
