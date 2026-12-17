## Why

The report has no verdict per farm. Each category gets its own chip and the sheet says "x de n
categorías sin observaciones" (`apps/web/src/utils/report/sections.tsx:395-399,519-527`), so a farm
where GFW reads 59.1 % and TMF 37.3 % (F01 of the EUDR test set) has no single line telling the
operator what to do, and a farm with no loss has no sentence saying in which layers and period
nothing was found. Adjustments A5 and A6 of the source document of undp/monbo#192 ask for that
verdict, worded as a technical finding: the risk conclusion belongs to the operator (Reg.
2023/1115, art. 2(26) and 4(3)). This is unit EUDR-5 (undp/monbo#197).

## What Changes

- A per-farm verdict across every **temporal** category (the categories whose layers measure change
  after a baseline, such as deforestation):
  - "Requiere verificación" when any layer of any temporal category is flagged, also when the layers
    disagree (F01: 59.1 % / 37.3 %);
  - "Sin dato" when no layer is flagged and at least one could not be computed;
  - "Sin pérdida detectada" otherwise, with the sentence "Sin pérdida detectada en GFW, TMF,
    2021–2023": the layers and their coverage period (EUDR-1's `periodStart`/`periodEnd`).
- The farm sheet of the PDF shows the verdict above its results by category.
- The methodology page adds a fixed paragraph: the report gives a technical finding; the risk
  conclusion belongs to the operator. It also says how the verdict is computed.
- New `reportGeneration` keys in a block of their own (`plotVerdict`), in `es` and `en`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `result-classification`: adds the per-farm verdict across temporal categories, computed by the
  one classification module.
- `category-report`: the farm sheet shows the verdict; the methodology page adds the operator
  paragraph and the verdict rule.

## Impact

- Web only: a new `apps/web/src/utils/plotVerdict.ts` (pure, tested), `sections.tsx` (farm sheet and
  methodology page), `locales/{es,en}/reportGeneration.json`, tests.
- No API or contract change: `temporal` (`GET /categories`) and `periodStart`/`periodEnd`
  (`GET /maps`, EUDR-1) already exist in `apps/web/src/api/schema.d.ts`.
- Merge order: after EUDR-2 (undp/monbo#194), which also edits `sections.tsx` and owns the
  layer period text; before EUDR-6 (undp/monbo#198).

## Non-goals

- The verdict in stage 2 screens, the report's polygon list (`ReportFarmList`) or the Excel and
  GeoJSON exports (A4, decided by the user at Puerta 1, 2026-12-01: report only).
- Farms smaller than a pixel ("no evaluable"): EUDR-6.
- Comparing the coverage period with the production date: EUDR-4.
- Writing the operator's risk assessment.
