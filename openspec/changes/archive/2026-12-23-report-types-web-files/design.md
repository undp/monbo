## Context

Change 8 of the variant B batch (order in `report-types-api-read`, design "Context"). After changes 5 and 7, the step's templates and examples are built from the chosen report's fields, because `useCountryFileDownload` reads `useUploadFields()`.

**Today:**
- `uploadTemplateFileName(country, language, variant)` (`apps/web/src/utils/uploadTemplate.ts:182-187`) and `exampleFileName(file, country, language)` (`apps/web/src/config/uploadExamples.ts:63-69`) build the names.
- `buildCountryFile(file, {fields, country, t, language})` calls them (`apps/web/src/utils/countryFiles.ts:226-266`).
- `useCountryFileDownload(file)` is the only caller outside tests (`apps/web/src/hooks/useCountryFileDownload.ts:17-48`).

## Goals / Non-Goals

**Goals:**
- Distinct names per report, without renaming the built-in report's files.

**Non-Goals:**
- The start page's card 1 (`report-types-landing`).
- Translating the id: the id is a stable slug, the name can change.

## Decisions

### D1. The id after the country code, only for a non-built-in report

Both name helpers take a last parameter `report: string | null`:
- `null` keeps today's name;
- otherwise `-<report>` follows the country code.

Each writes the part exactly as `const reportPart = report ? `-${report}` : "";`.

`BuildContext` gains `report: string | null` and passes it through.

`useCountryFileDownload` computes `const report = chosen && !chosen.builtin ? chosen.id : null;` from `useUploadReports()`, and passes it. No `eudr` literal in the web (change 5).

- *Rejected:* the report's name in the file name. Names change, have accents and spaces, and differ by language.
- *Rejected:* the id for the built-in report too. Every existing name, fixture and sample would change for no gain.

## Data shape, API contract, cross-stack wiring

None: file names only.

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `apps/web/src/utils/uploadTemplate.ts` | Changing the built-in name breaks the template fixtures' and the landing's expected names. | `uploadTemplate.test.ts:302-310`; `LandingPageContent.test.tsx:239-240` |
| `apps/web/src/config/uploadExamples.ts` | The same for the example names. | `config/uploadExamples.test.ts` |
| `apps/web/src/utils/countryFiles.ts` | Forgetting `report` on one branch (GeoJSON, template, Excel example) names one file without it. | `countryFiles.ts:236-264` (three `name:` branches) |
| `apps/web/src/hooks/useCountryFileDownload.ts` | Reading `selectedReportId` directly instead of the chosen report would suffix a stale id after a country change. `chosen` already falls back to the built-in. | change 5, D1 |

## Risks / Trade-offs

- [A long id makes a long name] → Ids are at most 50 characters (change 2).

## Migration Plan

None.

## Signal tracing

N/A.
