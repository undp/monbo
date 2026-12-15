## Why

The EUDR asks for evidence up to the declared production date (Reg. (EU) 2023/1115, art. 9(1)(d)),
but the layers stop earlier: GFW and TMF count loss up to 2023-12-31 (`apps/api/app/maps/index.json`,
`period_end`, set by EUDR-1 #210). The farm sheet prints the production date
(`apps/web/src/utils/report/sections.tsx:448-451`) and each layer's years
(`sections.tsx:355`, `layerPeriod` at `:89-92`) side by side, and leaves the reader to notice that a
2025 harvest was checked against data that ends in 2023. Unit EUDR-4 of undp/monbo#192 (sub-issue #196).

## What Changes

- For each layer of a temporal category, the report compares the layer's coverage end
  (`MapData.periodEnd`, EUDR-1) with the end of the farm's production period
  (`FarmData.productionPeriod.end`, EUDR-3 #211; equal to the start for a single date).
- When production ends after the layer's coverage, the layer's row says "Cobertura incompleta", the
  layer's last covered day, the production end and the gap in calendar months.
- When the layer has no known coverage end, the row says so explicitly ("no informada por la fuente")
  instead of computing a gap.
- When production ends within the coverage, nothing is added.
- The mark is information next to the result: it changes no result class, chip, category verdict or
  "x de n categorías sin observaciones".
- The note shows on the farm sheet and on the layer's map page, which share the same row.
- New strings in their own `productionCoverage` block of `locales/{es,en}/reportGeneration.json`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `category-report`: adds a requirement on comparing each temporal layer's coverage with the farm's
  production period on the farm sheet and map pages.

## Non-goals

- Changing any result, threshold or verdict (EUDR-5 owns the verdict; this mark stays apart).
- Showing the mark in stage 2's screens, the Excel export or the GeoJSON export.
- The layer's period label ("2021–2023", EUDR-2) and its "período no informado" text.
- A farm without a production date: `productionPeriod` is required since EUDR-3
  (`apps/api/app/models/farms.py:71`, `apps/web/src/api/schema.d.ts:1128`), so that case can't reach
  the report.
- Newer rasters (`tools/update-gfw-tmf`), or filling `period_end` in the dev and prod shares (EUDR-1's
  manual step).

## Impact

- Web only: `apps/web/src/utils/productionCoverage.ts` (new), `apps/web/src/utils/report/sections.tsx`,
  `apps/web/src/utils/report/styles.ts`, `apps/web/src/locales/{es,en}/reportGeneration.json`, and tests.
- No API, contract, dependency or infrastructure change.
- In dev and prod the mark depends on the shares' `period_end` for GFW and TMF (EUDR-1's manual step);
  without it every temporal layer reads "no informada".
