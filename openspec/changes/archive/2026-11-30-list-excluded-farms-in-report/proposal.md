## Why

The report must not hide cases: the 2026-11-19 report left F09 and F10 out without a word, and a
report that omits farms is not verifiable evidence (Reg. (EU) 2023/1115, art. 9(1)(g)). After
`exclude-invalid-geometries-from-analysis`, every analysis knows which uploaded farms it left out
and why; the report has to say it. EUDR-8 (undp/monbo#200), decision 3a of 2026-11-26.

## What Changes

- The report gets a "Polígonos excluidos del análisis" section right after the cover: one row per
  farm the analysis left out, with its ID, producer and reason in words (the geometry error, for
  example "El polígono se cruza consigo mismo", or "Se superpone con otro polígono y no se validó
  manualmente"). It says these farms have no results per layer.
- The section is in the single PDF and in every PDF of a large report's ZIP. It lists every farm the
  analysis left out, whatever farms the user ticked for the report; farms the user unticks on the
  report page are a choice of scope and are not listed.
- With no excluded farm, there is no section and the cover's index doesn't list it.
- The cover's index lists the section when it exists.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `report-generation`: a new requirement for the excluded farms section, in the single PDF and in
  each PDF of the ZIP.

## Impact

- Web only: `utils/report.tsx`, `utils/report/sections.tsx`, `utils/analysisExclusions.ts` (the
  reason in words), `workers/reportPdfProtocol.ts`, `workers/reportPdf.worker.tsx`,
  `context/ReportContext.tsx`, the `reportGeneration` locales, and their tests.
- Conflicts: EUDR-2, 4, 5, 6, 7 and 10 also edit `sections.tsx` and `reportGeneration.json`; the
  new keys go in their own `excludedFarms` block, and the new page in its own component.
