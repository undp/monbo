## Context

`UsageMiddleware` (`app/modules/usage/tracking.py:113-175`) is a pure ASGI middleware.
For a POST it sends `/events` to `_capped` (`:119-120`) and the three tracked routes to
`_tracked` (`:121-122`). `_capped` answers 413 from `Content-Length` before the route
runs (`:152-157`), and counts a body sent without one as it is read, raising
`HTTPException(413)` from `receive` (`:162-173`). `_tracked` records the usage event of
every outcome, a 4xx included, through `outcome_for` (`:68-73`, `:126-148`).

`/farms/import` (`app/modules/farms/router.py:117-155`) reads up to
`MAX_UPLOAD_BYTES + 1` (`:145`) from an `UploadFile`. Starlette has already received
and spooled the whole multipart body by then. Its 413 carries the `ImportIssue`
`file_too_large` with `maxMb` (`app/modules/farms/geo_import.py:102-108`), which the
web translates by code (`apps/web/src/locales/{es,en}/common.json:170`).

`app/modules/farms/router.py:12` imports `note_usage` from `tracking`, so `tracking`
can't import `app.modules.farms` at module load without an import cycle.

## Decisions

### D1. One table of caps

Add to `RequestLimits` (`app/config/constants.py`, created by `limit-farm-size`):

```python
    # About 5,000 farms of ~100 vertices; parsing takes 6-10x the body in memory.
    MAX_JSON_BODY_BYTES = 32 * 1024 * 1024
    # Room for the multipart headers around a file at the import's own limit.
    IMPORT_MULTIPART_ALLOWANCE_BYTES = 1024 * 1024
```

In `tracking.py`, replace the `/events`-only check with a module-level table, written
exactly like this (the mutants in `tasks.md` look for these lines):

```python
IMPORT_PATH = "/farms/import"
BODY_CAPS: dict[str, int] = {
    EVENTS_PATH: MAX_EVENT_BODY_BYTES,
    "/farms/parse": RequestLimits.MAX_JSON_BODY_BYTES,
    "/layer_analysis/analyze": RequestLimits.MAX_JSON_BODY_BYTES,
    "/polygons_validation/validate": RequestLimits.MAX_JSON_BODY_BYTES,
    IMPORT_PATH: MAX_IMPORT_BODY_BYTES,
}
```

`MAX_IMPORT_BODY_BYTES` = 20 MB + `IMPORT_MULTIPART_ALLOWANCE_BYTES`. The 20 MB is
read from `geo_import.MAX_UPLOAD_BYTES` without an import cycle: either move
`MAX_UPLOAD_MB` to `RequestLimits` and have `geo_import` read it there, or import it
inside a function. The coder picks one; the value must stay single-sourced.

### D2. Caps run inside the usage tracking

`__call__` looks up `BODY_CAPS[path]` for every POST. A tracked route gets the cap
**inside** `_tracked`, so a 413 is recorded as `invalid_input` like any other 4xx.
`/events` and `/farms/import` are capped without tracking, as `/events` is today.
`_capped` takes the cap and the 413 body as arguments instead of the module constants.

### D3. The 413 body per route

- `/events` and the JSON routes: `{"detail": "Body over <cap> bytes"}`, as `/events`
  answers today.
- `/farms/import`: `{"detail": <ImportIssue file_too_large, maxMb 20>}`, the same body
  the route answers, built from `geo_import.file_too_large().as_issue()`, so the web
  keeps its translated text.

### Alternatives rejected

- **A separate middleware.** It would duplicate the Content-Length and chunked logic
  `_capped` already has and tests.
- **Starlette's request size options.** Starlette caps multipart fields, not files or
  JSON bodies.
- **64 MB or 16 MB.** Chosen with the user: 32 MB keeps the worst case near 300–550 MB
  of the 2 GiB replica and admits a full 5,000-farm upload.

## API contract

No schema change. New 413 answers on `/farms/parse`, `/layer_analysis/analyze` and
`/polygons_validation/validate`; an earlier 413 with the same body on `/farms/import`.

## Data shape / cross-stack wiring

N/A: no stored data, no web change (the web never sends a body near 32 MB for a real
upload; an import over 20 MB already shows `file_too_large`).

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `app/modules/usage/tracking.py` | A cap placed outside `_tracked` drops the usage event of an over-cap upload. | `tracking.py:121-148` |
| `app/modules/usage/tracking.py` | A 413 for `/farms/import` without the `ImportIssue` shape shows the generic error instead of the translated `file_too_large`. | `geo_import.py:102-108`, `common.json:170` |
| `app/modules/usage/tracking.py` | Importing `app.modules.farms` at module load cycles through `farms/router.py:12`. | `farms/router.py:12` |
| `app/config/constants.py` | None known. | — |
| `tests/modules/usage/test_body_caps.py` | A test that posts a real 32 MB body is slow; patch `BODY_CAPS` small instead. | — |
| `CLAUDE.md` | A rule left stale; CLAUDE.md says a change that alters it updates it in the same PR. | CLAUDE.md "Workflow" |

## Signal tracing

The 413 is a signal:

- **Emitter**: `UsageMiddleware` (`tracking.py`).
- **Consumer**: the callers of the web's `generateFarmsData`, `validatePolygons` and `analyzeLayers`
  (`apps/web/src/api/`)
  show their generic error; the import shows `file_too_large`.
- **State change**: the request ends before the route runs; nothing is parsed.
- **External record**: the upload, validation or analysis usage event, as
  `invalid_input`.

## Risks / Trade-offs

- **A real upload over 32 MB** is refused. That is 5,000 farms averaging over ~100
  vertices. One constant raises it.

## Migration

None.
