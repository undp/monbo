## Context

Browser usage events reach the API through `POST /events` (`apps/api/app/modules/usage/router.py:9-26`). The body is `BrowserEventBody` (`apps/api/app/modules/usage/models.py:78-100`), whose `type` is the closed `BrowserEventType = Literal["report_requested", "report_downloaded"]` (`models.py:19`). A validator requires `format` on `report_downloaded` and forbids it otherwise (`models.py:94-100`). The stored line is a `UsageEvent` (`models.py:34-74`), whose `type` is `ServerEventType | BrowserEventType` and whose validator only checks source and outcome (`models.py:53-61`).

`DaySummary.add` (`apps/api/app/modules/usage/aggregate.py:41-61`) branches on the type: server steps, then `report_requested`, then an `elif event.outcome == "ok"` / `else` pair that counts **any other** browser event as `reports.downloaded.<format>` or `reports.downloadErrors` (`aggregate.py:54-58`). `_block_fields` reads the counters into `ReportsUsage` (`aggregate.py:126-131`, `212-221`). Day summaries are stored in monthly rollups as `{"counters": …, "sessions": …}` and read back with `Counter` (`aggregate.py:63-72`, `rollup.py:47`), so a missing counter reads as 0. The rollup is rebuilt when `ROLLUP_VERSION` (`rollup.py:21`) changes.

The web shows the downloads in a tile (`apps/web/src/components/page/admin/AdminUsagePageContent.tsx:442-452`) whose detail is `admin:usage:tiles:downloadedFormats` ("{{pdf}} en un PDF · {{zip}} en un ZIP", `locales/es/admin.json:605`). The usage PDF repeats it (`apps/web/src/utils/report/usage/usageReportPdf.tsx:148-155`).

## Goals / Non-Goals

**Goals:**
- `report_shared` is an accepted, stored and aggregated browser event, never mistaken for a download.
- The admin sees how many reports were shared, labelled like the other report figures as reported by the browser.

**Non-Goals:**
- The web's share button and the sending of the event (`share-report-pdf`).
- New charts or funnel steps for shares.

## Decisions

### D1. `report_shared` carries `farms` and no `format`

Only the complete report (one PDF) can be shared, so `format` would always be `pdf`. Making it absent keeps the contract honest: the validator becomes "`format` is required on `report_downloaded` and absent on every other type". The existing check (`models.py:96-99`) already rejects `format` on any type other than `report_downloaded`, so the validator's code needs no change. Only its error message and the field's description name the new type.
*Alternative rejected:* `format: "pdf"` required on shares. It would let the dashboard reuse `downloaded.pdf` by mistake and adds a field with one possible value.

### D2. An explicit branch in `DaySummary.add`

```python
elif event.type == "report_shared":
    counters["reports.shared" if event.outcome == "ok" else "reports.shareErrors"] += 1
elif event.outcome == "ok":   # report_downloaded
    ...
```

The share branch goes **before** the download branches, so the trailing `else` keeps meaning "a failed download". A share step bit for sessions is not added: the funnel doesn't show shares.
*Alternative rejected:* turning the download branch into `elif event.type == "report_downloaded"` and failing loudly on unknown types. That is stricter, but an unknown type can't reach `add`, because `UsageEvent` validation drops invalid lines before folding. The explicit share branch is enough. The tripwire in tasks 2.4 pins it.

### D3. `ReportsUsage.shared` and `ReportsUsage.shareErrors`, required ints

They are added to `ReportsUsage` (`aggregate.py:126-131`) with descriptions. `tests/test_openapi.py` enforces that a field the response always sends is required in the schema. As plain ints without defaults, they already are.

### D4. No rollup version bump

A rollup is written only for a closed month, from that month's event files. A month closed before the deploy has no `report_shared` line, so its missing counters reading as 0 is exact. A rollup written after the deploy includes them. Bumping `ROLLUP_VERSION` would rebuild every month for nothing.

### D5. Shares in the downloads tile's detail line, not a new tile

The tile row is the page's overview. A sixth tile for a figure expected to be small would crowd it on phones. A share is another way of taking the report away, so it belongs beside the PDF/ZIP split. The tile's **value** stays the downloads, so shares aren't counted twice and the tile's sparkline (`trend("reportsDownloaded")`) keeps meaning downloads. The key `admin:usage:tiles:downloadedFormats` becomes plural by the share count (`downloadedFormats_one` / `downloadedFormats_other`, `count: shared`), in `es` and `en`:
- es: "{{pdf}} en un PDF · {{zip}} en un ZIP · {{shared}} compartido" / "… {{shared}} compartidos"
- en: "{{pdf}} as one PDF · {{zip}} as a ZIP · {{shared}} shared" (both forms)

Both the page and the usage PDF use the same key.

### API contract

- `POST /events` request: `type` ∈ {`report_requested`, `report_downloaded`, `report_shared`}. On `report_shared`, a `format` → 422. Response 204 unchanged. 413 and 422 rules unchanged.
- `GET /admin/usage` response: `reports.shared: int`, `reports.shareErrors: int`, both required, in `totals`, every `byCountry` row and every `weekly` block.
- Regenerate with `pnpm contracts`: `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts` go in the same commit as the models.

### Data shape

Event line: `{"v":1,"at":…,"type":"report_shared","outcome":"ok","source":"browser","session":…,"country":…,"farms":5}`. No farm data, as `UsageEvent` (`extra="forbid"`) enforces. Day-summary counters: `reports.shared`, `reports.shareErrors`.

### Cross-stack wiring

The web type `UsageEvent` (`apps/web/src/api/usageEvents.ts:8`) derives from the generated `BrowserEventBody`, so the regenerated `schema.d.ts` lets the next change send `{ type: "report_shared", outcome, farms }` without hand-written types.

## Signal trace: `report_shared`

- **Emitter:** the browser, from the share hook of change `share-report-pdf`, through `sendUsageEvent` (`apps/web/src/api/usageEvents.ts:15`). This change only makes the API accept it.
- **Consumer:** `DaySummary.add` (D2) → `ReportsUsage.shared` / `shareErrors` → `GET /admin/usage` → the admin page tile and the usage PDF (D5). Also the raw CSV through its `type` column (`apps/api/app/modules/usage/export.py:21-34`).
- **State change:** the counters `reports.shared` / `reports.shareErrors` in day summaries and rollups. Nothing gates on them.
- **External record:** the event line in `USAGE_DIR/<YYYY-MM>/<replica>-<pid>.jsonl`, and the figure on `/admin/usage`, labelled "Reportado por el navegador".

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/modules/usage/models.py` | A new browser type without the validator update would let `format` through or require it wrongly. The closed list is a security boundary (public endpoint, no rate limit). | `models.py:94-100`; CLAUDE.md "Security", `POST /events` |
| `apps/api/app/modules/usage/aggregate.py` | The trailing `else` counts any unhandled browser event as a download error, so shares would inflate `downloadErrors` or produce `reports.downloaded.None`. | `aggregate.py:54-58` |
| `apps/api/app/modules/usage/router.py` | Docstring only. It becomes the OpenAPI description, so `openapi.json` must be regenerated or the CI `--check` fails. | CLAUDE.md "Commands" (`python -m app.openapi --check`) |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | Stale generated files fail both CI jobs. | CLAUDE.md "A contract change commits the model, `openapi.json` and `schema.d.ts` together" |
| `apps/api/tests/modules/admin/test_usage.py` | `test_pdf_versus_zip` asserts the whole `reports` dict (`test_usage.py:76-80`), so it must gain `shared: 0, shareErrors: 0`. | file |
| `apps/web/src/components/page/admin/AdminUsagePageContent.tsx` | Changing the tile value instead of the detail would double count and change the sparkline's meaning. | `AdminUsagePageContent.tsx:442-452`; PR #291 defined the usage figures' meaning |
| `apps/web/src/utils/report/usage/usageReportPdf.tsx` | Must use the same key as the page, or the PDF and the page disagree. The PDF is exempt from the type-scale test, not from i18n. | `usageReportPdf.tsx:148-155`; CLAUDE.md "Text uses only the six sizes … except the PDF report" |
| `apps/web/src/locales/{es,en}/admin.json` | Renaming `downloadedFormats` to plural forms must happen in both locales, or `locales.test.ts` fails. | CLAUDE.md "Translation parity" |
| Web test fixtures (`AdminUsagePageContent.test.tsx`, `UsageCharts.test.tsx`, `usageChartData.test.ts`, `usageReportPdf.test.tsx`) | Typed `UsageReport` objects miss the two new required fields, so `tsc --noEmit` fails. | `farmsDownloaded` appears in each fixture (`AdminUsagePageContent.test.tsx:53,75`, `UsageCharts.test.tsx:33`, `usageChartData.test.ts:39,132`, `usageReportPdf.test.tsx:32,59`) |
| `apps/api/app/modules/usage/rollup.py` | Not touched. Known hazard if it were: a version bump rebuilds every closed month. | `rollup.py:21,41` |

## Risks / Trade-offs

- [Anyone can post fake `report_shared` events] → The same as the other browser figures: they are labelled "reported by the browser" (the `sources` field already lists `reports` as browser, `aggregate.py:274-276`).
- [Changing a locale key from singular to plural forms] → The coder searches for every use of `downloadedFormats` (two today, page and PDF).

## Migration Plan

Deploy order doesn't matter much: an old web never sends `report_shared`, and a new web against an old API gets a 422 that `sendUsageEvent` swallows (`usageEvents.ts:23-30`). Rollback: revert. Event lines with `report_shared` already written would then fail validation and be skipped as invalid lines, as the spec allows.

## Open Questions

None.
