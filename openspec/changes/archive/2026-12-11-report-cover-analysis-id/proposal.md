## Why

The report's cover prints the analysis ID at its top right, in white 8 pt over the aerial
photo, where the bright forest makes it hard to read (see the sample report,
`public/files/examples/es/ejemplo-reporte.pdf`). It is also labelled differently from
every other page: "Análisis N°" on the cover and "ID del análisis" in the footer, though
the value is a UUID, not a number.

## What Changes

- The cover's analysis ID moves to the navy block, top left, as the first line above the
  title, on the navy background where it reads clearly.
- The cover labels it like the footer, upper-cased: "ID DE ANÁLISIS <ID>" / "ANALYSIS ID <ID>".
  The cover-only label `coverPage.analysisNumber` ("Análisis N°" / "Analysis No.") is
  removed.
- The Spanish label becomes "ID de análisis" everywhere: the cover, every page's footer
  ("ID de análisis: <ID>"), the PDF's subject, and the in-app documentation's limits section.
  English stays "Analysis ID".
- The top bar keeps only the Monbo and UNDP logos.
- The two sample reports linked from the start page are regenerated.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `report-generation`: where the cover shows the analysis ID and how every page labels it,
  and the PDF subject's Spanish label.

## Impact

- Web: `src/utils/report/sections.tsx`, `src/utils/report/styles.ts`, both
  `reportGeneration.json`, `src/content/documentation/es/limits.md`, `report.test.tsx`,
  `reportAcceptance.test.tsx`, and `public/files/examples/{es,en}/` sample PDFs.
- No API, contract or numeric change.
