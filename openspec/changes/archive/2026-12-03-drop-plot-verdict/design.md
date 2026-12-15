## Context

- `FarmSheetPage` computes `plotVerdict(...)` over every layer (`apps/web/src/utils/report/sections.tsx:578-587`)
  and renders `PlotVerdictCard` (`sections.tsx:520-542,709`) with `verdictSentence`
  (`sections.tsx:458-512`) and `onlyNotAssessable` (`sections.tsx:514-518`).
- `plotVerdict` keeps the layers of a temporal or unknown category and applies
  `classifyFarmInCategory` (`apps/web/src/utils/plotVerdict.ts:41-50`,
  `apps/web/src/utils/layerResults.ts:165-169`); each category card already applies the same
  function to its own layers (`sections.tsx:574-576`). The only built-in temporal category is
  `deforestation`, labelled "Sin pérdida detectada" / "Requiere verificación"
  (`apps/api/app/modules/layers/categories.py:155-167`), the verdict's labels.
- The category card's chip label is the category's label for `ok`/`flagged` and "Sin dato" for
  `unknown` (`sections.tsx:723-729`); a not-assessable layer's own chip reads "No evaluable a N m"
  (`apps/web/src/utils/layerCategories.ts:61-72`).
- The methodology prints "Veredicto de la parcela" with `plotVerdict.ruleText` and
  `plotVerdict.operatorText` (`sections.tsx:946-954`).
- `plotVerdict.ts` has no other caller than `sections.tsx` (`grep -rn plotVerdict apps/web/src`).
  `coveragePeriodText`'s `"inline"` form (`apps/web/src/utils/layerCatalog.ts:66,83,91`) and the
  keys `common.coveragePeriod.fromInline`, `untilInline`, `unreportedInline`
  (`apps/web/src/locales/es/common.json:311-313`) are only used by `plotVerdict.ts:68-70`.

## Goals / Non-Goals

**Goals:**
- No verdict card or section; the operator paragraph stays in every report; F07 keeps "No evaluable".

**Non-Goals:**
- Stage 2's UI (it never showed the verdict), the category rule, the API.
- A combined reading across several temporal categories: none exists today besides Deforestación;
  each category keeps its own chip and the sheet keeps "x de n categorías sin observaciones".

## Decisions

1. **Remove the card, its sentence and `plotVerdict.ts`** (with `plotVerdict.test.ts`). No other
   reader; keeping it would be dead code. Alternative rejected: keep the module for a future view —
   the category class already answers the same question.
2. **Operator paragraph to "Hallazgo y umbral"**: rename the key to
   `reportGeneration.methodology.operatorText` (same text in both locales) and print it after
   `subPixel.methodText` in `MethodologyPage`. The heading "Veredicto de la parcela" and `ruleText`
   go (the rule is the categories' rule, already explained by `findingAvoid`, `thresholdText` and
   `noDataText`).
3. **"No evaluable" on the category chip**: a helper in `sections.tsx` (moved from
   `onlyNotAssessable`) — a category of class `unknown` whose every `unknown` layer has
   `notAssessableAt !== null` reads `reportGeneration.subPixel.category` ("No evaluable" /
   "Not assessable", renamed from `subPixel.verdict`); otherwise today's labels. Applies only to the
   farm sheet's category cards (map pages show one layer's own chip). Alternative rejected: leaving
   "Sin dato" — it would change F07's acceptance meaning and hide why the farm has no data.
4. **Translation keys removed**: `reportGeneration.plotVerdict.*`, `subPixel.verdictText`,
   `subPixel.verifyText` (only the sentence used them), and the `*Inline` keys of
   `common.coveragePeriod` with the `"inline"` form of `coveragePeriodText` and its test rows
   (`apps/web/src/utils/layerCatalog.test.ts:62-127`).
5. **Sample reports regenerated here**, once for the whole batch, following
   `apps/web/public/files/examples/README.md` (no satellite background; GeoJSON links at
   production's API from the `SAMPLE_REPORTS_API_URL` repository variable).

API contract, data shape, cross-stack wiring: N/A — web only.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `utils/report/sections.tsx` | A not-assessable result must never read as without loss. | `result-classification` spec; `report.test.tsx:584-717` |
| `utils/report/sections.tsx` | The "x de n categorías sin observaciones" count must not change: it counts classes, not labels. | `sections.tsx:574-577,716-719` |
| `utils/plotVerdict.ts` (deleted) | A leftover import fails `tsc`. | `sections.tsx:44-50` |
| `utils/layerCatalog.ts` | The other forms (`cell`, `standalone`, `labelled`) are used by the sheet, the methodology, the scope page and stage 2. | `layerCatalog.ts:66-95`; `LayerCategoryPicker.tsx`, `MapView.tsx`, `LayerTable.tsx` |
| `utils/reportAcceptance.test.tsx` | Acceptance cases change from the verdict block to the Deforestación card; same meaning (F07 keeps "No evaluable"). | `reportAcceptance.test.tsx:127-200,278-282` |
| locales | Parity test on keys in one locale. | `src/locales/locales.test.ts` |
| `public/files/examples/*/*.pdf` | No satellite imagery may be stored; GeoJSON links must reach production's API. | `public/files/examples/README.md`; `sampleReports.test.ts` |

## Signal tracing

N/A — a signal is removed (the verdict), none introduced. The "No evaluable" category label reuses
the existing class `unknown`; nothing consumes the label beyond the printed text.

## Risks / Trade-offs

- [An admin later creates a second temporal category] → the sheet shows each category's chip;
  there is no combined line. Acceptable per the user's decision.
- [The samples are regenerated by hand] → README procedure; `sampleReports.test.ts` checks the links
  when `SAMPLE_REPORTS_API_URL` is set.
