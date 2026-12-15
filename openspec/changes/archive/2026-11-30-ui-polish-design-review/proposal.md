## Why

The design team reviewed the web flow on 2026-11-27 and asked for three small fixes that don't
depend on the larger layout work: the results pages' download buttons take room with a label the
icon already says, the green "ok" counter chip of the stage 2 map shows its category icon in dark
grey instead of white, and the report page's category tooltip runs every layer's finding into one
line (`GFW 3,42 % · TMF 1,18 % · IDEAM Libre`) that is hard to compare.

## What Changes

- The "Descargar" button of the stage 1 and stage 2 results (`DownloadButton`, used only by both
  `DownloadPageData`) shows only the download icon. It keeps "Descargar" as its accessible name and
  shows it in a tooltip; its menu of formats (Excel, GeoJSON) is unchanged. The report page's
  "Descargar" keeps its text.
- The green counter of `ok` farms (`NoObservationsCounterChip`) always shows its category icon in
  white. Today the icon turns dark grey wherever another counter chip was styled first (the closed
  layer selector of "Ver mapa").
- The report page's category tooltip (`ReportFarmList`) becomes a small two-column table: the
  category name as its heading, then one row per ticked layer with the layer's short label and its
  result text. The icon's accessible name does not change.

## Non-goals

- The report page's own "Descargar" (it keeps its text; it moves into a footer in
  `flow-sticky-footer`).
- Any other icon-only control, the `ChangeLayersButton` ("Cambiar capas" keeps its text).
- The chip's colours, its "Sin dato" variant or its tooltip.
- The tooltip's content (which layers, which result texts) or the icon's colour rule.
- The sticky footers, the results tables, tabs and filters (`flow-sticky-footer`,
  `results-data-table`, `validation-results-tabs`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `interface-style`: "Icon-only controls are named" — the results' download is icon-only, named
  "Descargar", with a tooltip; the report's keeps its text.
- `territorial-analysis`: "The map uses the layer's category" — the `ok` counter's category icon
  is white on the green.
- `report-generation`: "Polygon rows summarise their results by category" — the tooltip is one row
  per layer.

## Impact

- Web only: `components/reusable/DownloadButton.tsx`,
  `components/page/territorialAnalysis/NoObservationsCounterChip.tsx`,
  `components/page/reportGeneration/ReportFarmList.tsx`, and their tests.
- No API, contract, i18n key or dependency change.
