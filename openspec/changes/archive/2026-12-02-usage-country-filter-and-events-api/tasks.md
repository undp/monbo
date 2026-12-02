Every tripwire names its mutant for `falsify.mjs` (`--find` / `--replace`, on the
post-change tree). A **fix tripwire** must be seen red on the pre-change tree before its
fix is applied; a **regression guard** is green pre-change and is falsified by its mutant.
Run the API commands from `apps/api`. Groups 1 and 2 both edit `app/modules/admin/usage.py`
(group 2 after group 1); group 3 writes only generated files and one web fixture.

## 1. Country filter on GET /admin/usage

Files: apps/api/app/modules/usage/aggregate.py, apps/api/app/modules/admin/usage.py, apps/api/tests/modules/admin/test_usage.py

- [x] 1.1 Tripwires first in `tests/modules/admin/test_usage.py` (new tests; observe them red on the pre-change tree), using the existing `usage_dir`, `event`, `write_events` and `get_usage` helpers:
  - "One country": 1 CR analysis and 2 PE analyses in November, `country=PE` → `totals.analysis.ok == 2`, every weekly block's `analysis.ok` sums to 2, `byCountry` is only PE, `country == "PE"`, `countries == ["CR", "PE"]`. Mutants: `--find "if key[1] == country}" --replace "if True}"` and `--find '"countries": countries,' --replace '"countries": [country] if country else countries,'`.
  - "A session in two countries, filtered": one session with an upload in CR and an analysis in PE, `country=CR` → `totals.sessions == 1`, `totals.analysis.ok == 0`.
  - "Events without a country": events with `country=None` and with CR, `country=unknown` → only the null-country ones counted; `countries[-1] == "unknown"`.
  - "Country without events": `country=MX` → 200, `totals.sessions == 0`, `byCountry == []`, `"MX" not in countries`.
  - "Bad country": parametrize `cr`, `CRI`, `../x`, `` (empty) → 422. Mutant: `--find 'pattern=r"^([A-Z]{2}|unknown)$"' --replace 'pattern=r"^.*$"'`.
  - Without `country`: `country is None` and `countries` lists every country (extend `test_any_country_sees_every_country`).
- [x] 1.2 Implement design D1 in `aggregate.py`: `usage_report(..., country: str | None = None)`; keep the literal `in_range = {key: s for key, s in in_range.items() if key[1] == country}` inside `if country is not None:`, compute `countries` before it, and pass `"country": country,` and `"countries": countries,` (literal) to `UsageReport.model_validate`. Add `country: str | None = Field(description=…)` and `countries: list[str] = Field(description=…)` to `UsageReport`, without defaults.
- [x] 1.3 Implement D2–D3 in `admin/usage.py`: `_resolve_range(from_, to)` holding the 503/defaults/422 logic now inline at `usage.py:49-62`; `country` query parameter with the literal `pattern=r"^([A-Z]{2}|unknown)$"`; pass it to `usage_report`. Update the route's docstring (the filter, `countries`).

## 2. CSV export of the raw events

Files: apps/api/app/modules/usage/export.py, apps/api/app/modules/admin/usage.py, apps/api/tests/modules/admin/test_usage_events.py

- [x] 2.1 Tripwires first in a new `tests/modules/admin/test_usage_events.py` (import the helpers and fixtures from `test_usage.py`, or move `usage_dir`/`event`/`write_events` to `tests/modules/admin/conftest.py` / `support.py` if importing a test module is awkward; say which in the commit). Parse the body with `csv.reader`. Observe red pre-change (404):
  - "Export a month": 3 November events written out of order across two files (`r1-1.jsonl`, `r2-1.jsonl`) → 200, `content-type` starts with `text/csv`, `content-disposition` is `attachment; filename="monbo-usage-events_2026-11-01_2026-11-30.csv"`, header row equals the 13 columns of design D4 in order, 3 rows ordered by `at`, `at` like `2026-11-02T12:00:00Z`, empty cells for absent fields. Mutant: `--find "events.sort(key=lambda event: event.at)" --replace "events.reverse()"`.
  - Range bounds: events on 2026-10-31, 2026-11-01, 2026-11-30 and 2026-12-01 with `from=2026-11-01&to=2026-11-30` → only the two inside. Mutant: `--find "if not start <= day <= end:" --replace "if False:"`.
  - "Filtered by country": CR, PE and null-country events, `country=CR` → only CR rows and file name ending `_CR.csv`; `country=unknown` → only the null-country rows with an empty `country` cell. Mutant: `--find "if country is not None and (event.country or UNKNOWN_COUNTRY) != country:" --replace "if False:"`.
  - "Empty range": no events → 200, body is the header row alone.
  - "Torn line": a file ending with half a JSON line → that line is not a row.
  - Rollups ignored: a closed month whose event files are deleted after its rollup was built (call `GET /admin/usage` first) → no rows for it.
  - Same range errors as the aggregates: `from > to` and > 366 days → 422; bad `country` → 422; without `USAGE_DIR` → 503.
  - "Without a token" → 401. Mutant: `--find "dependencies=[Depends(require_admin)],  # every country, like /usage" --replace "dependencies=[],"`.
- [x] 2.2 Create `app/modules/usage/export.py` (design D4) with `EVENT_CSV_COLUMNS`, `event_rows` and `events_csv`, using `months_between`, `event_files`, `read_events` and `UNKNOWN_COUNTRY`; keep the literals `if not start <= day <= end:`, `if country is not None and (event.country or UNKNOWN_COUNTRY) != country:` and `events.sort(key=lambda event: event.at)` (the mutants target them). Docstring: what it reads and that events never carry farm data.
- [x] 2.3 Add `GET /admin/usage/events` to `admin/usage.py` (design D5), with the dependency written literally as `dependencies=[Depends(require_admin)],  # every country, like /usage` and the same `_resolve_range` and `country` parameter as `/usage`.

## 3. Contracts and checks

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts, apps/web/src/components/page/admin/AdminUsagePageContent.test.tsx

- [x] 3.1 Run `pnpm contracts` from the repository root; check in `openapi.json` that `/admin/usage/events` 200 lists only `text/csv`, and that `UsageReport.required` includes `country` and `countries`.
- [x] 3.2 Keep the web compiling: if `pnpm exec tsc --noEmit` (from `apps/web`) fails because the `report()` fixture in `AdminUsagePageContent.test.tsx` lacks `country`/`countries`, add `country: null, countries: ["CR", "PE"]` (or the codes the fixture uses) to it — nothing else in the web changes here.
- [x] 3.3 From `apps/api`: `uv run pytest tests/modules/admin tests/test_openapi.py`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app`, `uv run python -m app.openapi --check`. Run every mutant above with `falsify.mjs` and record that each turns its test red and the tree is restored.
