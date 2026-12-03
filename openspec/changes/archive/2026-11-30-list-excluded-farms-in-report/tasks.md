Web only. Depends on `flag-farms-with-holes` (`geometryErrorText` in `utils/geometryErrors.ts`, safe for `polygon_with_holes`) and
`exclude-invalid-geometries-from-analysis` (`excludedFarms`, `ExclusionReason`). Groups 1, 2 and 3
write disjoint files.

Tripwires run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`
using the `--find`/`--replace` pairs below. Fix tripwires must be seen red before the fix.

## 1. The section in the document

Globs: apps/web/src/utils/report.tsx, apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report.test.tsx, apps/web/src/utils/analysisExclusions.ts, apps/web/src/utils/analysisExclusions.test.ts, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 1.1 Fix tripwire tests first in `utils/report.test.tsx` (printed lines), and see them red: with F10 excluded for an `invalid_geometry` "Self-intersection" inconsistency, the page after the cover reads the section title, the "no results per layer" sentence and a row "F10 · <producer> · El polígono se cruza consigo mismo", and no farm sheet for F10; with F03 excluded for an overlap and F07 for `polygon_with_holes`, both rows appear in that order with their reasons; the cover's index lists the section and links to `REPORT_ANCHORS.excludedFarms`; in English the title and reason read in English.
- [x] 1.2 Regression guard: with `excludedFarms` empty, no section title is printed and the index has exactly its three entries of today.
- [x] 1.3 In `utils/analysisExclusions.ts`, add `ReportExcludedFarm` and `exclusionReasonText(reason, t)` (design decision 2), with a unit test per reason kind in `analysisExclusions.test.ts`.
- [x] 1.4 In `sections.tsx`, add `REPORT_ANCHORS.excludedFarms`, an `ExcludedFarmsPage` component (title, sentence, ID/producer/reason table, "—" for an empty producer, shared `Footer`), and a `hasExcludedFarms` prop on `CoverPage` that adds the index entry only when true.
- [x] 1.5 In `report.tsx`, add `excludedFarms: ReportExcludedFarm[] = []` to `ReportDocument`, render `{excludedFarms.length > 0 && <ExcludedFarmsPage … />}` right after `CoverPage`, and pass `hasExcludedFarms`.
- [x] 1.6 Keys in both locales, in a new `excludedFarms` block of `reportGeneration.json`: `title`, `intro`, `headers.id`, `headers.producer`, `headers.reason`, `overlapNotValidated`, and `coverPage.index.excludedFarms`.
- [x] 1.7 Falsify: `--find 'excludedFarms.length > 0 &&' --replace 'excludedFarms.length > 99 &&'` turns 1.1 red; `--find 'excludedFarms.length > 0 &&' --replace 'excludedFarms.length >= 0 &&'` turns 1.2 red.

## 2. Worker and protocol

Globs: apps/web/src/workers/reportPdfProtocol.ts, apps/web/src/workers/reportPdf.worker.tsx, apps/web/src/workers/reportPdf.worker.test.tsx, apps/web/src/workers/reportPdfClient.ts

- [x] 2.1 Fix tripwire tests first in `reportPdf.worker.test.tsx`, and see them red: a `complete` request with `excludedFarms` renders `ReportDocument` with them; a ZIP job started with `excludedFarms` passes them to every farm it adds (two `add` commands, both documents receive them).
- [x] 2.2 Add `excludedFarms: ReportExcludedFarm[]` to `ReportPdfRequest` and to the `start` `ZipCommand`; keep it in `ZipJob`; pass it in `renderDocument` for the complete, `perFarm` and ZIP paths. Add `"polygonValidation"` to the worker's `NAMESPACES`.
- [x] 2.3 Falsify: `--find 'excludedFarms: state.excludedFarms' --replace 'excludedFarms: []'` turns the ZIP test of 2.1 red.

## 3. ReportContext sends them

Globs: apps/web/src/context/ReportContext.tsx, apps/web/src/context/ReportContext.test.tsx

- [x] 3.1 Fix tripwire test first in `ReportContext.test.tsx`, and see it red: with `territorialAnalysisParams.excludedFarms` holding F10, the worker render request and the ZIP `start` carry `excludedFarms` with F10's ID, producer and reason; a new analysis that changes `excludedFarms` changes the selection key.
- [x] 3.2 Build `excludedFarms` in the selection from `territorialAnalysisParams.excludedFarms` and `farmsData` (producer as the farm sheet shows it, `sections.tsx:353-356`), add it to the render request and to `startZip`, and include the excluded IDs and reason kinds in the selection's `key` (not in `imagesKey`).
- [x] 3.3 Falsify: `--find 'excludedFarms: s.excludedFarms' --replace 'excludedFarms: []'` turns 3.1 red (use that exact property line in both the render request and `startZip`).

## 4. Checks

Files: openspec/changes/list-excluded-farms-in-report/tasks.md

- [x] 4.1 From `apps/web`: `pnpm exec vitest run src/utils src/workers src/context src/locales`, `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm run build`.
- [ ] 4.2 Manual check, not automatable here: with the 10 cases of the EUDR review document loaded in dev, generate the report and confirm F10 appears in the excluded section with "El polígono se cruza consigo mismo" and has no layer results (the unit's acceptance criterion). Record the result in the PR.
