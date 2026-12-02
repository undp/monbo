## Context

- `GET /admin/usage` lives in `apps/api/app/modules/admin/usage.py:27-63`. It
  validates the range inline (`usage.py:49-62`: 503 without `USAGE_DIR`, defaults,
  422 for `from > to` and for more than `MAX_RANGE_DAYS = 366`) and returns
  `usage_report(range_summaries(env.USAGE_DIR, from_, to, today), from_, to)`
  (`usage.py:63`).
- `range_summaries` (`app/modules/usage/rollup.py:113-120`) returns `Summaries`, a
  dict keyed by `(UTC day, country code or "unknown")` (`aggregate.py:75`), read
  from each month's rollup or event files.
- `usage_report` (`aggregate.py:223-264`) filters the keys by day (`:225`), derives
  the countries from the keys (`:227-230`, `unknown` last), and builds the totals,
  one row per country and one block per ISO week with `_block_fields`, which ORs the
  session masks so distinct sessions stay exact (`aggregate.py:164-175`, the OR at `:170`).
- `UsageReport` (`aggregate.py:155-161`) has no field with a default, so
  `tests/test_openapi.py::test_response_fields_are_all_required` (`:86-113`) is
  satisfied as long as new fields have no default either.
- Events are read with `event_files(usage_dir, month)` (`store.py:25-32`, only
  `*.jsonl` of a `YYYY-MM` folder) and `read_events(paths)` (`store.py:35-47`,
  skipping lines that don't validate). `UsageEvent.to_line` (`models.py:63-75`)
  formats `at` as `YYYY-MM-DDTHH:MM:SSZ`.
- The country pattern is `COUNTRY_CODE_PATTERN = r"^[A-Z]{2}$"` (`app/models/maps.py:6`).
- The existing tests (`apps/api/tests/modules/admin/test_usage.py`) write event files
  with `write_events` (`:44-56`) and freeze today with a fixture (`:20-28`).

## Goals / Non-Goals

**Goals:** a server-side country filter that keeps distinct sessions and weekly
blocks exact; a CSV export of the raw events with the same access rules.

**Non-Goals:** see proposal.md.

## Decisions

### D1. Filter the summaries by key, before building any block

`usage_report(summaries, start, end, country: str | None = None)`:

1. `in_range` as today.
2. `countries` from `in_range` (unchanged sort: `unknown` last).
3. If `country` is not `None`: `in_range = {key: s for key, s in in_range.items() if key[1] == country}`.
4. Totals, `byCountry` and `weekly` from the filtered `in_range`.

The day summaries are already per country, so a filtered block is the OR of that
country's masks: a session with events in two countries counts once under either.
`UsageReport` gains `country: str | None` and `countries: list[str]`, both without
defaults (the response always sends them). `country` is described as
`'The country filter: a code, "unknown", or null for every country'`.

- *Rejected: filter in the browser.* The weekly blocks and the totals are not per
  country in today's response, and per-country distinct sessions can't be summed.
- *Rejected: list `countries` from `countries.json`.* The registry lists countries
  that may have no events, and misses `unknown`; the selector only needs countries
  with data (decided in the exploration). A country absent from the list can still
  be asked for and answers zeros.

### D2. One query parameter, validated by pattern

`country: str | None = Query(None, pattern=r"^([A-Z]{2}|unknown)$", description=…)`.
FastAPI answers 422 for anything else, consistent with this route's other input
errors (`usage.py:56-62`). The value never reaches a path: it is compared to keys
and event fields only.

### D3. Shared range resolution

Extract `_resolve_range(from_, to) -> tuple[date, date]` from `usage.py:49-62`
(503, defaults, both 422s) and use it in both routes, so the export can't drift from
the aggregates.

### D4. The CSV export: `app/modules/usage/export.py`

```python
EVENT_CSV_COLUMNS = ("at", "type", "outcome", "source", "session", "country",
                     "module", "farms", "polygons", "points", "invalidFarms",
                     "maps", "format")

def event_rows(usage_dir, start, end, country) -> Iterator[list[str]]
def events_csv(usage_dir, start, end, country) -> Iterator[str]
```

- For each month of `months_between(start, end)` (`rollup.py:104`), read
  `read_events(event_files(usage_dir, month))`, keep the events with
  `start <= event.at.astimezone(timezone.utc).date() <= end` and, with `country`,
  `(event.country or UNKNOWN_COUNTRY) == country`; sort them by `at` (stable) and
  yield them. Months are disjoint and in order, so the output is globally ordered
  while only one month is held in memory.
- Values: `at` as in `to_line`; `session` as the UUID string; numbers as integers;
  `None` as `""`.
- `events_csv` writes the header row and then each row with `csv.writer` into an
  `io.StringIO`, yielding one line at a time (`lineterminator="\n"`).
- Never reads rollups (the rollups don't keep events).

CSV-injection: every cell is an enum value, an integer, a UUID, a two-letter code,
`unknown`, or an ISO time, all validated by `UsageEvent` (`models.py:34-61`), so no
cell can start with `=`, `+`, `-` or `@` from user input. No escaping is needed
beyond what `csv.writer` does.

### D5. The route

In `app/modules/admin/usage.py`:

```python
@router.get(
    "/usage/events",
    response_class=StreamingResponse,
    dependencies=[Depends(require_admin)],
    responses={
        200: {"content": {"text/csv": {"schema": {"type": "string"}}},
              "description": "The events, one CSV row each"},
        503: {"model": NotConfiguredResponse},
    },
)
def get_usage_events(from_, to, country) -> StreamingResponse
```

It returns `StreamingResponse(events_csv(...), media_type="text/csv; charset=utf-8",
headers={"Content-Disposition": f'attachment; filename="{name}"'})`, `name` built
from the resolved dates and the validated country. It is the first non-JSON admin
route; CLAUDE.md's "every JSON route declares `response_model`" doesn't apply, and
the OpenAPI document must list only `text/csv` for its 200 (the coder checks the
generated `openapi.json`, and removes an `application/json` entry if FastAPI adds
one).

The web will name the downloaded file itself (next change), so the CORS layer does
not need to expose `Content-Disposition`.

## API contract

| Route | Request | 200 | Errors |
|---|---|---|---|
| `GET /admin/usage` | `from?`, `to?`, `country?` (`^([A-Z]{2}\|unknown)$`) | `UsageReport` + `country: string \| null`, `countries: string[]` | 401, 422 (range, country), 503 |
| `GET /admin/usage/events` | same | `text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="monbo-usage-events_<from>_<to>[_<country>].csv"` | 401, 422, 503 |

Cross-stack wiring: `pnpm contracts` regenerates `apps/api/openapi.json` and
`apps/web/src/api/schema.d.ts` in the same commit (CLAUDE.md, "The Pydantic models
are the contract"). The web compiles unchanged: `UsageReport` only gains fields, and
`AdminUsagePageContent.test.tsx` builds its fixture with a helper the next change
updates.

## Data shape

No change to events, rollups (`ROLLUP_VERSION` stays 1, `rollup.py:21`) or files.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `app/modules/admin/usage.py` | The only admin route allowed to see every country; a new route copied from a country-scoped one would wrongly limit to the session's country, and one without `require_admin` would leak usage publicly. | `usage.py:27-47`; CLAUDE.md, Security; #105 |
| `app/modules/usage/aggregate.py` | Filtering after building blocks (or summing per-country rows) would double-count sessions present in two countries. | `aggregate.py:164-175` (mask OR at `:170`), spec scenario "A session in two countries" |
| `app/modules/usage/export.py` (new) | Reading rollups or loading a whole year in memory; leaking anything an event doesn't hold. | `rollup.py:83-101`; spec `usage-tracking` "Events never carry farm data" |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | Stale generated files fail both CI jobs. | CLAUDE.md, "A contract change commits the model, openapi.json and schema.d.ts together" |
| `apps/api/tests/modules/admin/test_usage.py` | Today is frozen through `usage_route.today_utc`; a test for the new route must use the same fixture or its default range drifts. | `test_usage.py:20-28` |

## Signal tracing

N/A: no new signal between stages; `country` and `countries` are response fields.

## Risks / Trade-offs

- [A year of events in one CSV is large] → Events are one per step, streamed month
  by month; 366 days is the ceiling the aggregates already accept.
- [Session IDs in the export] → Anonymous, random per browser tab, already stored;
  the export is behind the admin token. Kept because without them sessions can't be
  counted from the raw data.
