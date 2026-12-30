## Context

Change 7 of the variant B batch (order in `report-types-api-read`, design "Context").

**Already in place:**
- `useUploadReports()` returns `{ reports, chosen, choose, loading, error }`, and `setFarmsReportId` is in `DataContext` (change 5).
- Choosing a report bumps `uploadSourcesRevision`, so stage 2 re-parses with its confirmation (change 5, D2).
- Drawn farms are checked again when the fields change (change 6).
- `POST /farms/parse` takes `report` and refuses an unknown one with `unknown_report`, which the web already translates (change 4).

**Today:**
- `generateFarmsData(data, locale, usage)` builds the URL as `${FARMS_PARSER_URL}${locale ? `?locale=${locale}` : ""}` (`apps/web/src/api/farms.ts:29-35`).
- Stage 2's `parseFarms` captures the revision before the request and records it on success (`apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx:67-93`). It drops the response when the page unmounted or the flow restarted (`:81-85`).
- Stage 1's `performFarmsGeneration` does the same (`apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx:151-179`).
- `FarmsUploadStep` builds its method `picker` once and places it in both variants (`apps/web/src/components/page/uploadData/FarmsUploadStep.tsx:467-523`, `:674`, `:718`).

## Goals / Non-Goals

**Goals:**
- Let the user choose among the country's reports where there is a choice, with no extra control where there isn't.
- Validate every upload against the report shown.

**Non-Goals:**
- File names per report and the start page (`report-types-web-files`).
- Results, PDF and exports following the farms' report (`report-types-web-results`).
- Recording the report in usage events (`report-types-usage-events`).

## Decisions

### D1. `ReportTypeSelect`, inside the picker

`src/components/page/uploadData/ReportTypeSelect.tsx` takes `disabled` and reads `useUploadReports()`.
- It renders nothing unless `reports !== null && reports.length > 1`.
- Otherwise: an MUI `TextField` with `select`, `label` `t("common:farmsUpload:reportType:label")`, one `MenuItem` per report (its `name` in the page language, `es` unless the language is `en`), `value` the chosen id, and `helperText` the chosen description when non-empty.
- `onChange` calls `choose(id)`.
- Its look comes from the theme (fields are blue operating controls; no own outline: CLAUDE.md, Web conventions). Text sizes are the theme's.

`FarmsUploadStep` renders `<ReportTypeSelect disabled={disabled} />` as the first child of `picker`, so both variants get it.

- *Rejected:* a radio group of cards like the methods. Ten reports would crowd the step, and the report is a setting of the upload, not a way to upload.
- *Rejected:* a select in the header next to the country. The report is the upload's concern and the user decided it lives in the upload step.

### D2. The report travels as a query parameter

`generateFarmsData(data, locale, usage, report: string | null)` builds its query with `URLSearchParams`:
- `locale` when set;
- `report` when set, written exactly as `params.set("report", report)`.

The URL is `FARMS_PARSER_URL` plus `?` and the query when the query is non-empty.

### D3. Captured at the start, recorded with the farms

In both pages:
- before the `await`, `const report = chosen?.id ?? null;` next to the revision;
- pass it to `generateFarmsData`;
- on success, `setFarmsReportId(report);` right after `setFarmsSourcesRevision(revision);`, on the same guarded path, so a dropped response records nothing.

Capturing before the request mirrors the revision: a choice made during the request makes the list "changed" (change 5, D2), so stage 2 re-parses on the next "Elegir capas".

## Data shape, API contract, cross-stack wiring

- **Data shape:** browser state only (`farmsReportId`).
- **API contract:** consumed: `POST /farms/parse?report=` (change 4).
- **Cross-stack wiring:** the query name `report` matches the API's `Query` parameter (change 4); `schema.d.ts` lists it.

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/api/farms.ts` | Concatenating the id by hand would break if an id ever needed escaping. Ids are slugs, but `URLSearchParams` escapes anyway. | `farms.ts:34` |
| `apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx`, `apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx` | Reading the chosen report after the `await` would record a report the farms weren't parsed with. Recording it outside the guarded path would record a report for farms that were dropped. | `TerritorialAnalysisUploadDataPageContent.tsx:71`, `:81-85`; `PolygonsValidationUploadDataPageContent.tsx:155`, `:172` |
| `apps/web/src/components/page/uploadData/FarmsUploadStep.tsx` | A select that sets its own `fontSize` or `outline` fails `typeScale.test.ts` or `focusRing.test.tsx`. | CLAUDE.md, Web conventions |
| `apps/web/src/components/page/uploadData/ReportTypeSelect.tsx` (new) | Showing a report's name without the language fallback would show an empty option in a third language. Only `es` and `en` exist. | `apps/web/src/locales/` |
| `apps/web/src/locales/es/common.json`, `apps/web/src/locales/en/common.json` | A key in one locale only fails `locales.test.ts`. | CLAUDE.md, "Translation parity" |

## Risks / Trade-offs

- [The user changes the report on stage 2 after the analysis] → The existing confirmation asks before dropping the analysis (change 5, D2). The choice alone drops nothing until "Elegir capas".
- [A published report disappears while the page is open] → The parse answers `unknown_report` and the page shows it (change 4). The selector shows the stale list until a reload; the message says to reload.

## Migration Plan

None. **Rollback:** an older web sends no `report`; the API validates against EUDR, as before.

## Signal tracing

N/A: the report id is passed explicitly in the request and kept in browser state.
