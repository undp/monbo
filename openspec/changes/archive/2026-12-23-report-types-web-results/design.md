## Context

Change 10 of the variant B batch (order in `report-types-api-read`, design "Context").

`useFarmsReport()` (change 5, D4) returns `{ report, fields }` for the loaded farms: the recorded report, the built-in one when none was recorded, or `null` fields when the recorded report is gone.

**Today, these read `useUploadFields()`:**
- `FarmDetails` (`apps/web/src/components/page/territorialAnalysis/FarmDetails.tsx:44`), for its field rows (`:53-58`);
- stage 1's downloads (`apps/web/src/components/page/polygonsValidation/DownloadPageData.tsx:25`);
- stage 2's downloads (`apps/web/src/components/page/territorialAnalysis/DownloadPageData.tsx:32`);
- the report page's GeoJSON download (`apps/web/src/components/page/reportGeneration/DownloadFormatModal.tsx:97`, used at `:156`).

Their tests set `uploadFields` in `renderWithData` (`DownloadPageData.test.tsx:29` and `:40` of each stage, `DownloadFormatModal.test.tsx:64`, `FarmDetails.test.tsx:26-34`).

## Goals / Non-Goals

**Goals:**
- Every result surface prints the fields the farms were parsed with.

**Non-Goals:**
- The PDF (`report-types-pdf`).
- The results tables' columns: they don't depend on the fields.
- Export file names per report: the exports keep their names.

## Decisions

### D1. Swap the hook, keep the variable

In each of the four components, `const { fields } = useUploadFields();` becomes `const { fields } = useFarmsReport();`. Nothing else changes: the variable name, the `null` handling and the calls stay as they are.

- *Rejected:* passing the report down from the pages. The four components already read the context; a prop would cross several layers for nothing.

### D2. A test factory

`makeReport(overrides)` in `src/test/factories.ts` returns an `UploadReport` with `id: "eudr"`, `builtin: true`, Spanish and English names and descriptions, and `fields: defaultUploadFields`, overridable. The four tests set `uploadReports: [makeReport({ fields })]` instead of `uploadFields`, so the farms' report (no id recorded) is the built-in one with those fields.

## Data shape, API contract, cross-stack wiring

None.

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/components/page/territorialAnalysis/FarmDetails.tsx` | Missing one surface leaves it on the chosen report while the others follow the farms. The four are all the results users of `useUploadFields()`. | `grep useUploadFields` in `src/components/page/{polygonsValidation,territorialAnalysis,reportGeneration}` |
| `apps/web/src/components/page/polygonsValidation/DownloadPageData.tsx`, `apps/web/src/components/page/territorialAnalysis/DownloadPageData.tsx` | The exports' `null` fallback (default header rows) must still apply when the report is gone. `useFarmsReport` returns `null` fields then. | spec `results-export`, "When the country's fields could not be loaded" (`results-export/spec.md:271`) |
| `apps/web/src/components/page/reportGeneration/DownloadFormatModal.tsx` | `resultComments` must still go only into the GeoJSON file, never a request. Unchanged here. | CLAUDE.md, invariants |
| `apps/web/src/test/factories.ts` | A factory default that is not the built-in report would make every test's farms' report `null`. | change 5, D4 |

## Risks / Trade-offs

- [A tab where the reports never loaded] → `useFarmsReport` gives `null` fields and every surface uses its existing default behaviour, as today when `GET /fields` fails.

## Migration Plan

None.

## Signal tracing

N/A.
