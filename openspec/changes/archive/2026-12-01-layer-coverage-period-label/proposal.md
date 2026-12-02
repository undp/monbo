## Why

The EUDR counts deforestation after 31 December 2020 (Reg. 2023/1115, art. 2(13)(a)), and GFW and TMF
already keep only loss from 2021 (`tools/update-gfw-tmf/run.py:233` keeps `lossyear > 20` and `:253`
keeps years `> 2020`). Yet the report and the screens label a layer with its analysis years,
`baseline–comparedAgainst` ("2020–2023"), which reads as if 2020 loss were counted. EUDR-1 (#210) put
the period each raster really measures in the contract (`periodStart`, `periodEnd`,
`apps/api/app/models/maps.py:30-41`). This change labels every layer with that period. Unit EUDR-2 of
the EUDR report orchestration (undp/monbo#192, sub-issue #194).

## What Changes

- One web helper builds a layer's coverage period from `periodStart` / `periodEnd`: the years of the
  start and the end ("2021–2023"), "Desde 2021" or "Hasta 2023" when only one is known, and one year
  when both fall in the same year.
- A layer with years (a temporal layer) but no coverage dates is labelled "no informado por la
  fuente", never with its `baseline–comparedAgainst` years (decision recorded in EUDR-1's design).
  A layer without years (a non-temporal category) keeps its `contentDate`, as today.
- The report uses it in the farm sheet's layer rows, the methodology's layers table and a new
  "Período de cobertura" row on each layer's scope page.
- The screens use it: the layer cards of the stage 2 picker, the map legend (replacing "Línea base de
  2020 comparada con datos de 2023") and the methodology page's layers table.
- New i18n keys in their own `coveragePeriod` block of `locales/{es,en}/common.json`; the
  `territorialAnalysis:mapFooter` key is removed.

## Non-goals

- Changing any raster, the ratio or `baseline` / `compared_against` (GFW and TMF already cut in 2021).
- Inventing dates for the national layers (MAATE, IDEAM, MOCUPP): their coverage stays unknown until
  Q2 of #192 is answered and their admin fills it in.
- The admin's layer list (`components/page/admin/layerPeriod.ts`), which shows the index years the
  admin edits.
- The layer details modal of stage 3 (`MapsDetailsModal.tsx`).
- Comparing the coverage with the production date (EUDR-4) and the dataset version and release date
  in the report (EUDR-7).
- Layer aliases: they keep their years ("GFW 2020-2023"), by the user's decision of 2026-12-01 at
  this unit's plan approval. The period shown apart may differ from the alias's years.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `report-generation`: the report labels each layer with its coverage period (new requirement).
- `territorial-analysis`: the layer cards and the map legend show the coverage period instead of
  `baseline → comparedAgainst`.
- `methodology-documentation`: the layers table's period is the coverage period, not the analysis
  window.

## Impact

- Web only: `apps/web/src/utils/layerCatalog.ts`, `utils/report/sections.tsx`,
  `components/page/territorialAnalysis/{LayerCategoryPicker,MapView}.tsx`,
  `hooks/useSelectedMapName.tsx`, `components/page/documentation/LayerTable.tsx`, and the `common` and
  `territorialAnalysis` locales in `es` and `en`.
- No API, contract, environment variable or infrastructure change.
- What dev shows depends on the dev share: GFW and TMF read "2021–2023" only once their
  `period_start` / `period_end` are filled there (EUDR-1's manual step). Until then they read "no
  informado por la fuente", which is the honest label.
