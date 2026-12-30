## Context

This is change 5 of the variant B batch (order in `report-types-api-read`, design "Context"). The API side is complete:
- `GET /reports?country=` returns `UploadReport[]`: `id`, `builtin`, `name`, `description`, `fields` (change 1);
- `POST /farms/parse` takes `report` (change 4).

**Today, in the web:**
- `DataContext` fetches `GET /fields` once per country (`apps/web/src/context/DataContext.tsx:704-731`). It keeps the result per country in `uploadFieldsResult` and in the module-level `keptUploadFields` (`:290`, so a language remount doesn't refetch), and derives `uploadFields` / `uploadFieldsError` for the selected country only (`:428-439`).
- `useUploadFields()` (`apps/web/src/hooks/useUploadFields.ts:10-23`) is how every reader, the template and the manual form read them. The results consumers (report, exports, farm details) read the same value.
- Flow state survives remounts through `useKeptState` and `KeptKey` (`DataContext.tsx:269-282`, `:308-319`). `resetAnalysis` (`:455-470`) clears it. `resetDataStoreForTests` (`:299-306`) forgets it.
- Every change to the upload list bumps `uploadSourcesRevision` (`:365-378`). Stage 2's "Elegir capas" keeps the loaded farms only when `farmsSourcesRevision === uploadSourcesRevision` (`apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx:130-136`). Stage 1 always parses (`apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx:151-169`).
- `generateFarmsData(data, locale, usage)` builds the parse URL with `locale` only (`apps/web/src/api/farms.ts:29-42`).
- The fields URL is `GET_FIELDS_URL` (`apps/web/src/config/env.ts:21-24`), with a build-time override listed in `apps/web/.env.template:5`.

## Goals / Non-Goals

**Goals:**
- Load reports instead of fields, with the same fetch rules.
- Keep the chosen report and the loaded farms' report in the flow state, without hard-coding `eudr`.
- Make every existing reader follow the chosen report with no change of its own.

**Non-Goals:**
- Re-checking drawn farms (`report-types-web-recheck`); the selector and sending `report` (`report-types-web-upload`); file names and the start page (`report-types-web-files`).
- Making results, the PDF and the exports read the farms' report (`report-types-web-results`). This change only provides `useFarmsReport()`.
- Usage events (`report-types-usage-events`).

## Decisions

### D1. Reports replace fields in `DataContext`; `uploadFields` becomes derived

**New fetch.** `getUploadReports(country)` in `src/api/uploadReports.ts` fetches `${GET_REPORTS_URL}?country=` and throws on `!ok`. The fetch effect keeps its shape:
- `uploadReportsResult = {country, reports: UploadReport[] | null}`;
- the module-level `keptUploadReports` replaces `keptUploadFields`;
- the same request counter drops a late response.

**New context values:**
- `uploadReports: UploadReport[] | null` and `uploadReportsError: boolean`;
- `selectedReportId: string | null` and `setSelectedReportId(id)`;
- `farmsReportId: string | null` and `setFarmsReportId`.

**The chosen report (derived):** `uploadReports.find(r => r.id === selectedReportId) ?? uploadReports.find(r => r.builtin) ?? null`.

**Kept and derived values:**
- `uploadFields` = the chosen report's `fields`, or `null`;
- `uploadFieldsError` = `uploadReportsError`;
- both keep their names and types, so `useUploadFields()` and the roughly 20 places that read it don't change.

**Identity.** The array identity of `uploadFields` is the chosen report's `fields` array from one response. `isReadForCountry` compares by identity (`apps/web/src/utils/uploadSources.ts:603-615`), so a different report means a re-read. The same report from the kept response means no re-read.

- *Rejected:* adding a `report` argument to every reader. About 20 call sites would change for no behaviour gain.
- *Rejected:* keeping `GET /fields` for the default and adding `GET /reports` only when the selector is shown. That means two sources of truth for EUDR's fields.

### D2. `selectedReportId` and `farmsReportId` are kept flow state

Both join `KeptKey`, through `useKeptState`, so a language remount keeps them. `resetAnalysis` sets both to `null`.

`setSelectedReportId(id)` is a `useCallback`:
- it does nothing when `id` equals the chosen report's id;
- otherwise it sets the id and bumps `uploadSourcesRevision` (`setUploadSourcesRevision(r => r + 1)`).

Stage 2's existing check (`TerritorialAnalysisUploadDataPageContent.tsx:133`) therefore sees a changed list and re-parses with the confirmation it already has. Nothing in that check changes.

- *Rejected:* a separate `farmsReportId !== chosen` comparison in stage 2. It duplicates the revision mechanism, and stage 1 doesn't need it.

### D3. Sending and recording the report is the next change

`setFarmsReportId` exists from this change, but the upload pages start sending `report` and calling it in `report-types-web-upload`, together with the selector. Until then `farmsReportId` stays `null`, which `useFarmsReport()` reads as the built-in report: exactly what the API validates without `report`.

### D4. Hooks

- `useUploadReports()` returns `{ reports, chosen, choose, loading, error }`. `loading` uses the rule of `useUploadFields` (`useUploadFields.ts:19-20`).
- `useFarmsReport()` returns `{ report: UploadReport | null, fields: UploadField[] | null }` for the loaded farms:
  - the report whose id is `farmsReportId`;
  - else, when `farmsReportId` is `null`, the built-in one (D3: no `report` sent means EUDR);
  - else `null`, the report is gone. Its `fields` are then `null`, which every consumer already treats as "fall back to the default".

  It is unused until `report-types-web-results`.

### D5. URL and interfaces

- `GET_REPORTS_URL = process.env.NEXT_PUBLIC_GET_REPORTS_URL || `${NEXT_PUBLIC_API_URL}/reports``.
- `GET_FIELDS_URL` and `src/api/uploadFields.ts` are removed, and `.env.template` lists `NEXT_PUBLIC_GET_REPORTS_URL=` instead of `NEXT_PUBLIC_GET_FIELDS_URL=`.
- This is a per-endpoint build-time override that falls back to `NEXT_PUBLIC_API_URL`, so it needs none of the four runtime edits (CLAUDE.md, Web conventions).
- `src/interfaces/UploadReport.ts` re-exports `components["schemas"]["UploadReport"]`.

## Data shape, API contract, cross-stack wiring

- **Data shape:** browser state only (D1, D2). Nothing is stored on the server.
- **API contract:** consumed: `GET /reports` (change 1).
- **Cross-stack wiring:** `schema.d.ts` already has `UploadReport`, from change 1.

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/context/DataContext.tsx` | A country change must clear the previous country's reports at once and ignore a late response, or the template is built from another country's fields. | `DataContext.tsx:428-439`, `:704-731`; spec `upload-fields` "Country changed while a request is pending" |
| `apps/web/src/context/DataContext.tsx` | A new `uploadFields` array on every render (e.g. `.map`) makes every listed file re-read forever. Identity must come from the response. | `uploadSources.ts:603-615` ("`fields` must be the same array the source was read with") |
| `apps/web/src/context/DataContext.tsx` | Forgetting the new keys in `resetDataStoreForTests` leaks the chosen report between tests. | `DataContext.tsx:299-306` |
| `apps/web/src/config/env.ts`, `apps/web/.env.template` | A runtime `NEXT_PUBLIC_*` without the four edits breaks in production. This one is build-time per-endpoint, so it is exempt. | CLAUDE.md, "A new `NEXT_PUBLIC_*` variable…" |
| `apps/web/src/api/uploadReports.ts`, `apps/web/src/hooks/useUploadReports.ts`, `apps/web/src/hooks/useFarmsReport.ts`, `apps/web/src/interfaces/UploadReport.ts` (new) | None known. | — |
| `apps/web/src/test/renderWithData.tsx` | `DataContextValue` gains keys: the default context must list them or `tsc` fails in every test. | `renderWithData.tsx:30-60` |

## Risks / Trade-offs

- [A tab open across the deploy] → It keeps calling `GET /fields`, which the API keeps (change 1, D7).
- [The chosen report is lost on reload] → By design: the flow is lost too (CLAUDE.md, "a refresh drops the flow").

## Migration Plan

None. **Rollback:** an older web calls `GET /fields`, which still answers with the EUDR report.

## Signal tracing

N/A: the chosen report is UI state, not a signal between stages.
