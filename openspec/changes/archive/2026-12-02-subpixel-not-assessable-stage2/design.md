## Context

`subpixel-not-assessable-classification` (first change of this batch) gives `classifyResult` a
required `scale: ResultScale | null`, adds `resultScale(farm, layer)` and `notAssessableAt(scale)`,
gives `layerResult` / `layerResultText` / the chip colours a `scale` parameter, and changes
`groupFarmsByResult` to take the layer and removes `countResults`. This change updates the stage 2
callers, which stop type-checking at that commit.

Stage 2 reads each layer through `useLayerRules` / `useLayerReading`
(`apps/web/src/hooks/useLayerRules.ts:10-66`), which today returns `{ category, rule }` built from
the analysis's `selectedMaps` (`:25-40`); those maps are `MapData` with `pixelSize`.

## Goals / Non-Goals

**Goals:** every stage 2 view and the report's farm list classify with the farm's scale, so they
agree with the report and the exports.

**Non-Goals:** new UI elements for "not assessable"; the PDF.

## Decisions

### 1. The layer reading carries the layer

`LayerReading` gains `layer: MapData | null` (null with `NO_READING`). Each view builds the scale
as `layer ? resultScale(farm, layer) : null`. Rejected: reading `selectedMaps` again in every view
(the hook already owns "which layer is this").

### 2. Per view

| View (file:line today) | Change |
|---|---|
| `LayerResultsTable.tsx:150-205` | Cell: `classifyResult(value, rule, scale)` and `layerResultText(value, category, t, language, scale)`. Filter value: same class. Sort value: `null` when not assessable (with the results without data). |
| `FarmsList.tsx:60-72,118-124` | Class with the scale; the text is the not-assessable label when `notAssessableAt(scale)` is not null, else as today. Sort value `null` when not assessable. |
| `MapView.tsx:64-72` | `groupFarmsByResult(farmsData, results, rule, layer)`. |
| `FarmDetails.tsx:24-45` | `layerResultText(…, scale)` and `getResultChipColor(layerValue, rule, scale)`. |
| `useNoObservationsCountByMap.tsx:10-30` | Use `groupFarmsByResult` over `farmsData` (from `useVisibleDataForAnalysisPage`, already imported) and the layer; `count` stays `null` when every farm is `unknown`. Farms without a result stay `unknown`, as `countResults` counted only the results the API sent: the count of `ok` is unchanged for every existing case. |
| `CategorySummaryCards.tsx:40-48`, `PageFooter.tsx:32-40` | No logic change: `farmsData` are `FarmData` and `selectedMaps` are `MapData`, which already carry `polygon.area` and `pixelSize`. Only types, if `tsc` asks. |
| `ReportFarmList.tsx:49-51,194-202` | Tooltip rows: `layerResult(value, category, t, i18n.language, scale)`, with the `scale` that `FarmLayerResult` now carries. |
| `components/page/admin/CategoryPreview.tsx:103-108` | `layerResult(…, language, null)`: a threshold preview has no farm. |

## Data shape / API contract / cross-stack wiring

N/A — web-only wiring; no API or stored data.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `LayerResultsTable.tsx` | Cell, filter and sort read the class separately; one left without the scale makes the filter disagree with the cell. | `LayerResultsTable.tsx:172,197`. |
| `FarmsList.tsx` | Builds its text from `formatResultPercentage` directly, not from `layerResultText`, so it would print "0%" next to an `unknown` colour. | `FarmsList.tsx:121-124`. |
| `MapView.tsx` | "No data" group shows only when non-empty; switching layer from it must not error. | `openspec/specs/result-classification/spec.md:65-82`. |
| `FarmDetails.tsx` | No known hazard beyond passing the scale twice (text and colour). | — |
| `useNoObservationsCountByMap.tsx` | The counter is "N/A" when every result is unknown; switching from results to farms must keep that. | `result-classification` spec, "A layer with no data at all". |
| `useLayerRules.ts` | `NO_READING` is shared; adding `layer: null` keeps it stable for memo identity. | `useLayerRules.ts:17`. |
| `ReportFarmList.tsx`, `CategoryPreview.tsx`, `CategorySummaryCards.tsx`, `PageFooter.tsx` | No known hazard. | — |

## Signal tracing

Consumes the signal of the first change; emits none. Consumer links: table cell, popup, farm list
(label), map group / counters / summaries (as `unknown`). External record: what the user sees on
screen.

## Risks / Trade-offs

- [The "Sin dato" filter option and map group also hold not-assessable farms] → accepted by
  decision 1 of the first change; the cell names the reason.
