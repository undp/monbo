## 1. Comment on the farm sheet

Files: apps/web/src/utils/report.tsx, apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report.test.tsx, apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

- [x] 1.1 Add `reportGeneration:farmSheet.comment` to both locales (design D4).
- [x] 1.2 `FarmSheetPage` takes `comment` and prints the card (design D3).
- [x] 1.3 `ReportDocument` takes `comments` and passes
  `comment={comments[farm.id] ?? null}` (design D3).
- [x] 1.4 Tests in `utils/report.test.tsx`, through its `renderReport` / `pagesText` helpers (as
  the country-alert tests at `:382` do): a farm with a two-line comment prints "Comentario" and
  both lines on its sheet, after its categories; in English the title is "Comment" and the text
  unchanged; a farm without a comment prints no "Comentario"; a 500-character comment prints whole
  (`printedLines`). Tripwires (fix):
  - `falsify.mjs --file apps/web/src/utils/report/sections.tsx --find "{!!comment && (" --replace "{false && (" --test apps/web/src/utils/report.test.tsx`
  - `falsify.mjs --file apps/web/src/utils/report.tsx --find "comment={comments[farm.id] ?? null}" --replace "comment={null}" --test apps/web/src/utils/report.test.tsx`
- [x] 1.5 Regression guard: the "no comment prints no card" case of 1.4 pins that a report without
  comments reads as before. Its mutant:
  - `falsify.mjs --file apps/web/src/utils/report/sections.tsx --find "{!!comment && (" --replace "{true && (" --test apps/web/src/utils/report.test.tsx`

  `src/utils/reportAcceptance.test.tsx` and its fixtures are not edited and stay green.

## 2. Comments through the report page and the worker

Files: apps/web/src/context/ReportContext.tsx, apps/web/src/context/ReportContext.test.tsx, apps/web/src/workers/reportPdfProtocol.ts, apps/web/src/workers/reportPdf.worker.tsx, apps/web/src/workers/reportPdf.worker.test.tsx

Disjoint from group 1 except that it passes `comments` to the `ReportDocument` group 1 changes.

- [x] 2.1 `Selection.comments`, the ticked farms' comments, in `key` (not `imagesKey`), in both
  worker requests and the ZIP start (design D1).
- [x] 2.2 `comments` in `ReportPdfRequest` and the ZIP `start` command, and through both worker
  render paths (design D2).
- [x] 2.3 Tests in `ReportContext.test.tsx`, a "ReportProvider with result comments" block beside
  the country-alert one (`:220-271`): the complete report's request carries the ticked farms'
  comments; the ZIP start carries them; a comment added to a ticked farm after the preview makes it
  stale without fetching images again; a comment on an unticked farm is not sent and leaves the
  preview current. Tripwires (fix):
  - `falsify.mjs --file apps/web/src/context/ReportContext.tsx --find "comments, // a comment prints on its farm's sheet" --replace "" --test apps/web/src/context/ReportContext.test.tsx`
  - `falsify.mjs --file apps/web/src/context/ReportContext.tsx --find "comments: s.comments" --replace "comments: {}" --test apps/web/src/context/ReportContext.test.tsx`
- [x] 2.4 Test in `reportPdf.worker.test.tsx`, as "gives the country alerts to the document of
  every report shape" (`:137`) does: every report shape's document receives the comments.
  Tripwire (fix):
  - `falsify.mjs --file apps/web/src/workers/reportPdf.worker.tsx --find "comments={params.comments}" --replace "comments={{}}" --test apps/web/src/workers/reportPdf.worker.test.tsx`

## 3. Close

Files: openspec/changes/result-comments-in-report/**

- [x] 3.1 `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm exec vitest run` on the touched test
  files plus `src/utils/reportAcceptance.test.tsx` and `src/locales/locales.test.ts`, from
  `apps/web`.
- [x] 3.2 Archive the change and commit it in one commit.
