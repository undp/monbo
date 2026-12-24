Groups 1–3 write disjoint files. Group 4 is generated. Group 5 writes test files only. Run API commands from `apps/api` and web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`.

## 1. Event models

Files: apps/api/app/modules/usage/models.py, apps/api/app/modules/usage/export.py

- [x] 1.1 Add `ReportId` and `report` to `UsageEvent` and `BrowserEventBody` (design D1), and the report id to the module docstring's list. Write `UsageEvent`'s field exactly as `report: ReportId | None = None`.
- [x] 1.2 Append `"report"` to `EVENT_CSV_COLUMNS` (D4).

## 2. Upload event

Files: apps/api/app/modules/farms/router.py

- [x] 2.1 Note the report per D2, written exactly as `note_usage(request, report=report)`.

## 3. Browser events

Files: apps/web/src/hooks/useReportPreviewRequest.ts, apps/web/src/hooks/useReportDownload.tsx

- [x] 3.1 In both hooks, add the farms' report per D3, written exactly as `...(report ? { report: report.id } : {})`, and add `report` to the callbacks' dependencies.

## 4. Contracts

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 4.1 From the repo root, run `pnpm contracts`. Done when `uv run python -m app.openapi --check` passes and `BrowserEventBody` has an optional `report` in `schema.d.ts`. Never edit either file by hand.

## 5. Tests

Files: apps/api/tests/modules/usage/test_server_events.py, apps/api/tests/modules/usage/test_events_endpoint.py, apps/api/tests/modules/admin/test_usage_events.py, apps/web/src/hooks/useReportDownload.test.tsx, apps/web/src/components/page/reportGeneration/ReportPageContent.test.tsx

- [x] 5.1 `test_server_events.py`, **fix tripwires** for "Upload for a report type" and "Refused upload": a successful upload with `report=organico` (a CO `reports.json` with a published `organico`, through the `country_root` fixture) records `report` `organico`; one without `report` records `eudr`; one refused with `unknown_report` records no `report`. Mutant: `--file app/modules/farms/router.py --find 'note_usage(request, report=report)' --replace 'None' --test tests/modules/usage/test_server_events.py`. `test_successful_upload` and `test_rejected_upload_has_no_counts` stay **regression guards** (update the expected line of the first with `report` `eudr`).
- [x] 5.2 `test_events_endpoint.py`, **fix tripwires**: a `report_downloaded` body with `report` `organico` is recorded with it; `report` `Orgánico` and `report` of 51 characters get 422 and record nothing. Mutant: `--file app/modules/usage/models.py --find 'ReportId = Annotated[str, StringConstraints(pattern=REPORT_ID_PATTERN)]' --replace 'ReportId = str' --test tests/modules/usage/test_events_endpoint.py`. The existing extra-field 422 tests stay **regression guards** of the closed schema.
- [x] 5.3 `test_usage_events.py`, **fix tripwire** for "Report type column": the header ends in `report`, a line with `"report":"organico"` fills it, and an old line without it leaves it empty. Mutant: `--file app/modules/usage/export.py --find '"report",' --replace '' --test tests/modules/admin/test_usage_events.py`.
- [x] 5.4 `useReportDownload.test.tsx` and `ReportPageContent.test.tsx`, **fix tripwires**: with reports EUDR and `organico` and `farmsReportId: "organico"`, the download and the request events carry `report: "organico"`. The existing exact-object assertions (no reports) stay **regression guards** of D3. Mutant: `--file src/hooks/useReportDownload.tsx --find '...(report ? { report: report.id } : {})' --replace '' --test src/hooks/useReportDownload.test.tsx`, and the same on `src/hooks/useReportPreviewRequest.ts` with `src/components/page/reportGeneration/ReportPageContent.test.tsx`.
- [x] 5.5 Done when `uv run pytest`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app` and `uv run python -m app.openapi --check` pass in `apps/api`, and `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` pass in `apps/web`.
