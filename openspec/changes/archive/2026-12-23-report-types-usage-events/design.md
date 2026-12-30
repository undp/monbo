## Context

Change 12 of the variant B batch (order in `report-types-api-read`, design "Context").

**Today:**
- `UsageEvent` (`apps/api/app/modules/usage/models.py:34-75`) and `BrowserEventBody` (`:78-100`) forbid extra fields. The module docstring says what an event may hold (`:1-7`).
- `note_usage` leaves values for the request's event; they reach it only when the outcome is `ok` (`apps/api/app/modules/usage/tracking.py:44-48`, `:101`).
- `POST /farms/parse` notes the counts on success (`apps/api/app/modules/farms/router.py:86-91`). Its `report` query parameter is pattern-checked (change 4).
- `POST /events` records `{**body.model_dump(), "at": now(), "source": "browser"}` (`apps/api/app/modules/usage/router.py:21-24`).
- The CSV columns are `EVENT_CSV_COLUMNS` (`apps/api/app/modules/usage/export.py:20-34`).
- `read_events` skips lines that don't validate (`apps/api/app/modules/usage/store.py:35-47`).
- The web sends `report_requested` (`apps/web/src/hooks/useReportPreviewRequest.ts:28-31`) and `report_downloaded` (`apps/web/src/hooks/useReportDownload.tsx:29-37`). The body type comes from the schema (`apps/web/src/api/usageEvents.ts:5-8`).

## Goals / Non-Goals

**Goals:**
- Every event that is about a report type names it, by id.
- Nothing else enters an event.

**Non-Goals:**
- Aggregating by report in `GET /admin/usage`, the usage page or its PDF.
- Recording the report of a refused upload: no noted value reaches a non-`ok` event today, and the report would be the only one.

## Decisions

### D1. One optional field, pattern-checked

`ReportId = Annotated[str, StringConstraints(pattern=REPORT_ID_PATTERN)]` in `usage/models.py`, importing the pattern from change 1's module. Both models gain `report: ReportId | None = None`, with a `Field` description on `BrowserEventBody`. `to_line` leaves it out when `None`, as it does the counts. `v` stays `1`: the field is optional and additive.

An id is not farm data: it names a configuration chosen by the country's admin, like `module`. The module docstring and "Events never carry farm data" list it.

- *Rejected:* the report's name. Names are free text an admin writes, can change, and differ by language.

### D2. The upload notes it

A separate call `note_usage(request, report=report)` in `farms/router.py`, right before the counts' call (`note_usage` merges what it is given). The route's `report` already defaults to `eudr` and passed the pattern. A separate call keeps the text unique for the mutant: the route also passes `report` to the validation.

### D3. The browser sends the farms' report

In both hooks, `const { report } = useFarmsReport();` and the event gets `...(report ? { report: report.id } : {})`. Spreading keeps today's exact event when the report is unknown, so the existing assertions hold.

### D4. The CSV's last column

`"report"` is appended to `EVENT_CSV_COLUMNS`, last, so existing columns keep their positions.

## Data shape, API contract, cross-stack wiring

- **Data shape:** event lines gain an optional `"report":"<id>"`. Old lines stay valid.
- **API contract:** `BrowserEventBody.report` (optional) in `openapi.json` and `schema.d.ts`, regenerated with `pnpm contracts` in the same commit.
- **Cross-stack wiring:** the web's body type is derived from the schema, so it gains `report` with no hand-written type.

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/modules/usage/models.py` | A free-text `report` would let anyone write arbitrary text into the event files through the public endpoint. The pattern limits it to 50 slug characters. | CLAUDE.md, Security ("`POST /events` is public and has no rate limit") |
| `apps/api/app/modules/usage/models.py` | Rollback: an older `UsageEvent` rejects lines with `report`, and `read_events` skips them. | `usage/store.py:35-47` |
| `apps/api/app/modules/farms/router.py` | Noting the report before the validation would still not leak it on failure (noted values need `ok`), but it must stay after the parse for clarity. | `tracking.py:101` |
| `apps/api/app/modules/usage/export.py` | Inserting the column anywhere but last shifts existing columns for whoever reads the CSV by position. | `export.py:20-34` |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | Stale generated files fail CI. | CLAUDE.md, "Changing a contract" |
| `apps/web/src/hooks/useReportPreviewRequest.ts`, `apps/web/src/hooks/useReportDownload.tsx` | Sending `report: null` would be accepted but changes every existing assertion; spreading only when known keeps them. `resultComments` must never enter an event. | `ReportPageContent.test.tsx:348`, `useReportDownload.test.tsx:55`; CLAUDE.md, invariants |

## Risks / Trade-offs

- [A client fakes `report` values] → Already true of every browser figure; the dashboard labels them as reported by the browser.

## Migration Plan

Deploy as usual. **Rollback:** see the proposal's Impact; no data is lost, the lines are only not counted by the older release.

## Signal tracing

N/A: the id is passed explicitly.
