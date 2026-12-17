## Why

The "Formato" dialog mixes two decisions in one screen: how to split the PDF ("Un PDF con todo" /
"Un PDF por polígono") as radio cards, and the file type as two buttons ("Descargar GeoJSON"
outlined, "Descargar PDF" filled). The 10 Dec 2026 design review (R2) asked for the file type to
be chosen first, the PDF's split only when PDF is chosen, and one "Descargar" button. This is the
last change of the `report-summary` batch, so it also refreshes the sample reports, which must
show every change of the batch.

## What Changes

- The dialog first offers the file type as a radio group: "PDF" (chosen when it opens) and
  "GeoJSON".
- Only with PDF chosen, it shows the PDF's options as today: "Un PDF con todo" / "Un PDF por
  polígono" for several polygons, the fixed one-PDF card for one polygon, the fixed ZIP card with
  its reason for a large report.
- One filled "Descargar" button downloads the choice: the PDF as today (the large report's ZIP
  closes the dialog and shows its progress), or the GeoJSON, which then closes the dialog. The
  "Descargar PDF", "Descargar GeoJSON" and "Descargar ZIP (N PDFs)" buttons go away.
- `apps/web/public/files/examples/README.md`: the regeneration steps follow the new page (the
  preview renders on entry; "Descargar reporte" → PDF → "Un PDF con todo" → "Descargar").
- The sample reports `es/ejemplo-reporte.pdf` and `en/example-report.pdf` are regenerated with
  the whole batch (a manual step of the orchestrator, with the app running).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `report-generation`: "The download asks for the format" — file type first, PDF options only
  for PDF, one "Descargar" button.

## Impact

- `apps/web/src/components/page/reportGeneration/DownloadFormatModal.tsx` and its test.
- `apps/web/src/locales/{es,en}/reportGeneration.json`.
- `apps/web/public/files/examples/README.md`, `apps/web/public/files/examples/es/ejemplo-reporte.pdf`,
  `apps/web/public/files/examples/en/example-report.pdf`.
- No change to what is downloaded, its file names or its usage events.
