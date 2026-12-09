## Why

A country's admin can now configure its upload fields (`GET /fields`, CAMPOS-1) and farms carry
their custom values in `attributes` (CAMPOS-2), but the PDF report still prints a fixed farm sheet
and a fixed cover: a country's own field never reaches the due-diligence evidence, and a field the
country disabled or kept out of the report still prints. This is CAMPOS-7 of undp/monbo#236.

## What Changes

- The report receives the selected country's upload fields, from the flow state through the report
  worker (complete PDF, large-report preview and per-farm ZIP alike).
- **Farm sheet:**
  - The core data (ID, producer with its ID, crop, production, production date, country, area)
    keeps today's cells, order, labels and formats.
  - Region keeps its "País / Región" cell when it is in the report. Otherwise the cell is
    "País" with the country only.
  - The Documentation block shows only when `documents` is in the report, and keeps
    "No disponible" when the farm has none (an exception to D7, so the default report is unchanged).
  - The country's custom fields that are in the report follow the core cells, in the
    configuration's order. A field the farm left empty is left out (D7).
  - A custom value prints by its type:
    - number with `formatDeclaredNumber`;
    - date as every date of the report ("d MMM yyyy");
    - link as its URL, clickable only when the report shows links;
    - text as written.
- **Cover:** the association line shows only when `association` is in the report and a farm
  has one (D9). Custom fields never go on the cover.
- **Labels:** a builtin field prints the country's own label in the report's language. When its
  label is still the template's header, it prints the report's name of today. A custom field
  prints its label.
- Without fields (none loaded), the report is today's report.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `category-report`: the cover's association and the farm sheet's region, documents and custom
  fields follow the country's upload fields.
- `report-generation`: every PDF of a report (preview, complete, ZIP) is rendered with the selected
  country's upload fields, and a change of fields renders it again.

## Impact

- Web only. `apps/web/src/utils/report/` (sections and a new `farmFields.ts`), `utils/report.tsx`,
  `workers/reportPdfProtocol.ts`, `workers/reportPdf.worker.tsx`, `context/ReportContext.tsx`, and
  their tests.
- No API, contract, i18n key, environment variable or dependency change.
- `src/utils/reportAcceptance.test.tsx` and its fixture stay unchanged and green.

## Non-goals

- The Excel and GeoJSON exports (CAMPOS-8) and the farm detail in the app (CAMPOS-6).
- Custom fields on the cover (D9).
- Association on the farm sheet: it stays on the cover only, as today.
- Moving core cells by the configuration's order: the sheet's core grid keeps today's order.
