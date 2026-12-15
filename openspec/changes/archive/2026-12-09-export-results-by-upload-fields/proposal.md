## Why

A country can now configure its upload fields (order, labels, enabled builtins and custom
fields), and the upload template and the Excel reader already follow that configuration
(CAMPOS-4). The Excel and GeoJSON exports still write the fixed 19 template columns and the
fixed GeoJSON properties (`apps/web/src/utils/resultsExport.ts:57-105`,
`apps/web/src/utils/download.ts:19-46`): a farm's custom values never leave the browser in a
download, an exported Excel of a country with a required custom field cannot be uploaded again
(the reader reports the column as missing), and a field the admin keeps out of the report still
goes to the GeoJSON that is handed to TRACES.

## What Changes

- The Excel exports of "Polygon validation" and "Deforestation analysis" write the farm columns
  of the selected country's generated upload template (`templateColumns(fields, "coordinates")`):
  the same columns, order, headers, mandatory marks and examples, with **every enabled field**,
  in the report or not (D8), including each custom field's value from `attributes`. The columns
  that only the export has (validation result, inconsistency type and overlap, layer results)
  come after them, as today. An exported file uploads again with the same farms and attributes.
- Every GeoJSON export (the downloads of "Polygon validation", "Deforestation analysis" and the
  report, and the report's per-farm GeoJSON link) writes, besides the unchanged TRACES and core
  properties, `region` and `association` only when the field is enabled and in the report, and
  each enabled custom field in the report under its `key`. Documents stay out of the GeoJSON, as
  today.
- Without the country's fields (`GET /fields` failed), both exports write what they write today.
- With the default configuration, both exports are identical to today's.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `results-export`: the Excel exports follow the country's generated template instead of the
  fixed one and carry the custom fields; the upload-again guarantee covers the custom fields; the
  GeoJSON exports carry the configurable fields that are in the report.

## Non-goals

- The PDF report (CAMPOS-7) and the farm details (CAMPOS-6).
- The geo file reader and the manual form (CAMPOS-5): this change only writes names that reader
  reads (`region`, `association`, a custom field's `key`).
- Result comments (`resultComments`, #249 on `dev`): not on `feat/upload-fields` yet; this change
  neither adds nor moves them. The integration PR keeps them after the template's columns.
- Any API change: no route, model or generated contract changes.
- Writing documents to the GeoJSON, or a configurable GeoJSON property name.

## Impact

- Web only: `apps/web/src/utils/resultsExport.ts`, `apps/web/src/utils/download.ts`,
  `apps/web/src/utils/geojson.ts`, `apps/web/src/utils/report/sections.tsx`, and the three
  download components (`components/page/polygonsValidation/DownloadPageData.tsx`,
  `components/page/territorialAnalysis/DownloadPageData.tsx`,
  `components/page/reportGeneration/DownloadFormatModal.tsx`), with their tests.
- No new dependency, no new i18n key, no contract change.
