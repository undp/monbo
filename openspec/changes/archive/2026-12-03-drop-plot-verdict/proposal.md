## Why

EUDR-5 (undp/monbo#197) added a "Veredicto de la parcela" card to each farm sheet. It combines the
results of the layers of temporal categories with the same rule each category card already applies
(`classifyFarmInCategory`), and the only built-in temporal category is Deforestación, whose labels
are the verdict's. So the card repeats the Deforestación card on every sheet. The user asked to
remove it (undp/monbo#192, module 3), keeping what only the verdict said.

## What Changes

- The farm sheet no longer has the "Veredicto de la parcela" / "Plot verdict" card.
- The methodology no longer has the "Veredicto de la parcela" section and its rule (it repeats the
  categories' rule). Its operator paragraph ("Este reporte entrega un hallazgo técnico… esa conclusión
  le corresponde al operador en su diligencia debida") moves to the methodology's "Hallazgo y umbral"
  section, in every report.
- A category card's chip reads "No evaluable" / "Not assessable" when no layer of the category is
  flagged and every layer of it without data is not assessable (the farm is smaller than its pixel),
  instead of "Sin dato". This keeps F07's acceptance case ("No evaluable" with GFW and TMF).
- `utils/plotVerdict.ts` goes, with the verdict's translation keys and the "inline" form of the
  coverage period that only the verdict's sentence used.
- The sample reports (`public/files/examples/{es,en}/`) are regenerated, closing the batch.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `category-report`: "The farm sheet shows the farm's verdict" is removed; "The report leaves the
  risk conclusion to the operator" keeps only the operator paragraph; "The report marks a farm
  smaller than a pixel as not assessable" moves the "No evaluable" reading to the category chip.
- `result-classification`: "One verdict per farm across temporal categories" is removed; "A farm
  smaller than one pixel is not assessable" no longer names the verdict.
- `eudr-acceptance`: each case reads the Deforestación category's chip instead of the verdict.

## Impact

- Web only: `apps/web/src/utils/report/sections.tsx`, `utils/plotVerdict.ts` (deleted),
  `utils/layerCatalog.ts`, the `reportGeneration.json` and `common.json` locales, their tests, and
  the two sample PDFs.
- No API, contract or infrastructure change.
