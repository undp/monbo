## Why

The two sample reports the start page opens (`apps/web/public/files/examples/{es,en}`) were
generated before the EUDR report work: they have no plot verdict, no coverage periods, no
analysis ID and the old "Libre de deforestación" wording. The README of that folder says to
regenerate them whenever the report changes, and #205 asks for it. Their other open item,
#170, no longer touches them: its part A (production links) merged in #182 on 2026-11-26,
and its part B only removes a fallback from the regression pipeline.

## What Changes

- Regenerate `es/ejemplo-reporte.pdf` and `en/example-report.pdf` with this branch, following
  the README (no satellite background, GeoJSON links to `SAMPLE_REPORTS_API_URL`).
- A test that fails when a sample lacks the report's traceability in its PDF properties,
  so a sample from before the EUDR work cannot ship again unnoticed.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-page`: the sample reports carry the analysis ID and the Monbo version in their
  PDF properties, and a test checks it.

## Impact

Two binary PDFs under `apps/web/public/files/examples/` (served as static files; CI's
`changes` job runs both API and web jobs for `apps/web/public/files/*`) and
`apps/web/src/components/page/landing/sampleReports.test.ts`.
