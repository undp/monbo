## Context

- The README's procedure (`apps/web/public/files/examples/README.md`, "Regenerating the
  sample report"): API without the Maps key, web with
  `NEXT_PUBLIC_MAX_REQUESTS_FOR_SATELLITE_BACKGROUND_AT_DEFORESTATION_IMAGE_GENERATION=1` and
  `NEXT_PUBLIC_DOWNLOAD_GEOJSON_URL` from `gh variable get SAMPLE_REPORTS_API_URL`; Costa
  Rica, the Excel example, every layer (GFW, TMF, MOCUPP), "Un PDF con todo"; then check no
  satellite background and run `sampleReports.test.ts` with the variable.
- The report sets its PDF properties since EUDR-7: title, subject "ID del análisis: <id>",
  keywords `<id>`, creator and producer `Monbo <monboVersion>`
  (`apps/web/src/utils/report.tsx:128-136`). The current sample's Info dictionary has only
  `/Producer`, `/Creator` and `/CreationDate` (object 181 of `es/ejemplo-reporte.pdf`).
- `sampleReports.test.ts` already inflates every stream and reads link targets
  (`apps/web/src/components/page/landing/sampleReports.test.ts:24-48`).
- `monboVersion` comes from `GET /config` (`apps/web/src/utils/report.tsx:134`), so the
  samples print the version of the branch that generates them (today 2.0.1, the version
  files are bumped by the release).

## Goals / Non-Goals

**Goals:** samples that show today's report; a test that catches a pre-EUDR sample.

**Non-Goals:** #170 part B; changing the example farms or the README procedure; the
version printed (a sample is a past run, and it prints the version that ran it).

## Decisions

1. **Regenerate in this PR, last in the batch**, after the code changes of
   `eudr-review-leftovers`, so the samples show the final report. Rejected: deferring to the
   release PR, which would leave the integration branch reaching `dev` with pre-EUDR samples
   and depend on someone remembering a binary step.
2. **The test reads the Info dictionary**, not the page text: react-pdf writes the page text
   as glyph ids of embedded subset fonts, which the existing test does not decode, while the
   Info strings are plain PDF strings (or UTF-16BE hex). Check that `/Keywords` holds a UUID
   and `/Producer` starts with "Monbo ".
3. **If the browser download cannot be captured from this session**, the PDFs become a
   manual step for the user before the merge (README procedure), declared in the PR's
   "Pasos manuales", and the test stays red until they are committed.

## Hazards (per file touched)

- `apps/web/public/files/examples/{es,en}/*.pdf`: a satellite background would publish
  Google imagery (README); the GeoJSON links must point at production, never `localhost`
  (`sampleReports.test.ts:81-85`). EUDR-9 changed the exported GeoJSON (#216): if the
  sheet's link no longer carries `properties.id`, the test "carries one sample farm per
  link" (`:87-97`) must read the farm id where the new format puts it; check before
  changing the test.
- `apps/web/src/components/page/landing/sampleReports.test.ts`: runs in CI with the
  repository variable; the new assertions must not depend on it.

## Signal tracing

N/A: no new signal.

## Data shape / API contract / cross-stack wiring

N/A.

## Risks / Trade-offs

- [The samples print a pre-release version] → accepted (non-goal); the release can
  regenerate them if the team wants the release number printed.
