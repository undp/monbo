## 1. Test first

Files: apps/web/src/components/page/landing/sampleReports.test.ts

- [x] 1.1 Fix tripwire: in `sampleReports.test.ts`, per sample, parse the trailer's `/Info` object (follow indirect references; decode `(…)` literal or `<FEFF…>` hex strings) and assert `/Keywords` matches a UUID and `/Producer` matches `/^Monbo \d+\.\d+\.\d+/`. The failure message points to `apps/web/public/files/examples/README.md`. Run it: red on the current samples.

## 2. Regenerate the samples

Files: apps/web/public/files/examples/es/ejemplo-reporte.pdf, apps/web/public/files/examples/en/example-report.pdf

- [x] 2.1 Follow the README procedure exactly (both languages), from this branch with `eudr-review-leftovers` already applied. If the PDF download cannot be saved from this session, stop and report it as a manual step (design decision 3); do not fake the file.
- [x] 2.2 Check by eye each PDF: no satellite photo, a "Veredicto de la parcela" / "Plot verdict" card per farm, coverage periods on GFW/TMF, the analysis ID in the footers.
- [x] 2.3 From `apps/web`: `SAMPLE_REPORTS_API_URL="$(gh variable get SAMPLE_REPORTS_API_URL -R undp/monbo)" pnpm exec vitest run src/components/page/landing/sampleReports.test.ts` passes (1.1 green; it was red on the old samples, which is its fix evidence).
