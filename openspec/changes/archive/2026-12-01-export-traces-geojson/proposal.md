## Why

The operator attaches Monbo's GeoJSON to the due-diligence statement (DDS), and TRACES validates it
against its [GeoJSON File Description](https://eudr.webcloud.ec.europa.eu/tracesnt/help/eudr-documentation/operator/geojson-description.html)
(updated 2026-08-17). Today the export has no `ProductionPlace`
(`apps/web/src/utils/download.ts:35-61`), writes coordinates at full precision
(`apps/web/src/utils/geojson.ts:14`), which TRACES truncates to 6 decimals on import and can then
reject for duplicate vertices (its error 7), and gives no warning when the file passes the 25 MB
DDS limit (its error 16). Adjustment A9 of the EUDR report review (undp/monbo#201).

## What Changes

- Every GeoJSON export feature carries `ProductionPlace`, the farm's ID (always present: the API
  assigns one when the file has none, `apps/api/app/modules/farms/validations.py:67-104`).
- The GeoJSON exports write coordinates rounded to 6 decimals and drop the consecutive vertices
  that become equal, keeping every ring closed. The geometry sent to the image endpoint and the
  Excel coordinates keep full precision.
- The GeoJSON file is written without indentation, and the `coordinates` text property, which
  repeats the geometry as text, is no longer exported, so the file is smaller.
- After saving a GeoJSON larger than 25 MB, the user sees a warning that TRACES accepts up to
  25 MB per DDS.
- Unchanged: `Area` keeps the rule of EUDR-10 (#206): a declared area is a number in hectares; a
  point whose area was assumed has no `Area`, and TRACES assigns its own 4 ha.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `results-export`: a new requirement for the TRACES file format of the GeoJSON export
  (`ProductionPlace`, 6 decimals without duplicate vertices, compact file, size warning).

## Impact

- Web only: `apps/web/src/utils/download.ts`, `apps/web/src/utils/geojson.ts`,
  `apps/web/src/hooks/useGeoJsonDownload.tsx`, `locales/{es,en}/common.json` and their tests.
- All three GeoJSON downloads (stage 1 `step1-results.geojson`, stage 2 `step2-results.geojson`,
  report `report.geojson`) and the per-farm GeoJSON link of the PDF report
  (`apps/web/src/utils/report/sections.tsx:401-409`) get the new format.
- No API, contract, env var or infra change. Re-uploading an export keeps working: the import
  reads the geometry, not the `coordinates` property.

## Non-goals

- Generating the DDS or its data sheet (follow-up D3 of the source document).
- Validating the export against TRACES itself or checking geometries for the other TRACES errors
  (self-intersection, holes): module 1 owns that (EUDR-8, #212).
- Rounding the Excel export's coordinates or the geometry used for the layer images.
- Splitting a large export into several files.
- Reading `ProductionPlace` back on upload.
