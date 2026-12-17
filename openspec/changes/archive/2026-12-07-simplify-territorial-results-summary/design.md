## Context

The stage 2 results page renders, in order, `PageTitle`, `CategorySummaryCards`,
`LayerResultsSection` and `PageFooter` (`apps/web/src/app/[locale]/territorial-analysis/page.tsx:38-48`).

- `CategorySummaryCards` (`components/page/territorialAnalysis/CategorySummaryCards.tsx:30-50`)
  draws one card per category from `summarizeCategories` (`utils/layerResults.ts:254-274`).
- `PageFooter` (`components/page/territorialAnalysis/PageFooter.tsx:33-77`) puts three
  `SummaryStat` counters from `summarizeFarmResults` (`utils/layerResults.ts:281-294`) into
  `StepFooter`'s optional `counters` slot (`components/page/flow/StepFooter.tsx:28`).
- The results table already has a sticky footer row, "Total sin observaciones", with one
  `NoObservationsCounterChip` per layer (`components/page/territorialAnalysis/LayerResultsTable.tsx:216-245`).
  It stays as is.

The rule that combines a farm's layer classes into its class in a category is
`classifyFarmInCategory` (`utils/layerResults.ts:165-169`). It is written in the spec only inside
"Results summarised per category" (`openspec/specs/territorial-analysis/spec.md:217-224`). Besides
the two summaries being removed, its callers are:

- the PDF farm sheet (`utils/report/sections.tsx:413-416`);
- `farmCategoryResults` (`utils/farmCategoryResults.ts:64-68`), which feeds the report page's farm
  list (`components/page/reportGeneration/ReportFarmList.tsx:36-47`).

Notices: `SnackbarContext` closes only `success` and `info` after `NOTICE_AUTO_CLOSE_MS`
(`context/SnackbarContext.tsx:158-163`). Its provider sits in the root layout, so an open notice
outlives navigation. The stage 1 upload page opens the "Validación lista" notice as `warning`
whenever a farm is `NOT_VALID`
(`components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx:99-113`). That is
why it stays open over the stage 2 table's footer row.

## Goals / Non-Goals

**Goals:**

- The stage 2 results page shows no summary other than the table's footer row.
- The stage 2 step footer shows only its two buttons.
- Code, texts and theme keys that only the removed summaries used are deleted, not left dead.
- The category-combination rule stays specified, unchanged, in `result-classification`.
- The validation notice closes on its own.

**Non-Goals:**

- Changing the category-combination rule. That is the next change, `category-ok-over-no-data`.
- Changing the table's "Total sin observaciones" row, its counters, or when it hides (search or an
  active filter, `LayerResultsTable.tsx:217-218`).
- Changing `StepFooter`, `SummaryStat` or the stage 1 footer's counters. Those stay in use by the
  validation results footer.
- Changing `SnackbarContext` or the global rule that warnings stay open
  (`openspec/specs/interface-style/spec.md:137-150`).
- The PDF report, the exports, the API.

## Decisions

1. **Remove the cards, don't redesign them.** A mock-up with a per-layer breakdown under a combined
   headline was reviewed and rejected as too dense. Rejected alternatives:
   - rewording the headline only ("en las 3 capas"): it keeps the combined figure that confused the
     client;
   - moving per-layer counts into the table header: it duplicates the footer row.
2. **Footer without counters.** With the cards gone, the footer's combined "0 sin observaciones"
   sits under the table row's per-layer "1". The same words with two meanings is the original
   confusion. Rejected alternatives:
   - relabelling it "en todas las categorías": it keeps two levels of summary on one screen;
   - keeping it as is.
   `StepFooter`'s `counters` prop is optional, so `PageFooter` simply stops passing it.
3. **Delete what becomes dead.** Remove `summarizeCategories`, `summarizeFarmResults`,
   `CategorySummary`, the private `classifyFarmsByCategory` and `countClasses`
   (`utils/layerResults.ts:199-294`) and their tests. Remove these i18n keys from both locales:
   - `results.summaryLabel`, `okOfTotal`, `flaggedCount`, `noDataCount`, `noDataRule`,
     `noDataFarms`, `noDataMore`, each used only by `CategorySummaryCards.tsx`;
   - `footer.ok`, `footer.flagged`, `footer.unknown`, used only by `PageFooter.tsx`.

   `results.layerCount` stays: `PageTitle.tsx` uses it. `locales.test.ts` checks parity, and
   `usedKeys.test.ts` only checks that used keys exist, so removing keys from both locales is safe.

   Also remove `meterFlagged` and `meterUnknown` from `ResultPalette` and `RESULT_COLORS`
   (`config/theme.ts:46-47,63-64`). Only the cards and `config/theme.test.tsx:48-49` use them.
4. **Keep `classifyFarmInCategory` and specify its rule in `result-classification`.** It is still
   load-bearing for the report. Moving the requirement unchanged keeps this change free of any
   change in meaning. The next change modifies it in place.
5. **Validation notice as `info`, not a global "close on navigation".** An `info` notice closes after
   6 s, and the "por revisar" farms are already in the "Polígonos inconsistentes" tab. Rejected
   alternative: closing every notice on route change, because it would also close a real error the
   user hasn't read. The dropped-manual-validations notice
   (`PolygonsValidationUploadDataPageContent.tsx:115-121`) stays `warning`.

### Data shape, API contract, cross-stack wiring

- **Data shape:** N/A. No model or state shape changes. `DataContext` is untouched.
- **API contract:** N/A. Web only, with no route, `openapi.json` or `schema.d.ts` change.
- **Cross-stack wiring:** N/A for the same reason.

### Signal tracing

N/A. The change introduces no marker, verdict or state consumed by another stage.

### Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `app/[locale]/territorial-analysis/page.tsx` | Removing the cards could also drop the `FlowPage wide` layout or the `AnalysisOutdatedGuard` wrapper around it. | `page.tsx:36-50`; #208 (`0723bce3`) restyled this page |
| `components/page/territorialAnalysis/CategorySummaryCards.tsx` (+ test) | Deleted file left imported somewhere breaks the build. Only `page.tsx:10` imports it. | `grep` in this run: the page and its own test |
| `components/page/territorialAnalysis/PageFooter.tsx` | Dropping `summarizeFarmResults` can leave unused `DataContext` and `useVisibleDataForAnalysisPage` reads and icon imports, which ESLint flags. The doc comment `PageFooter.tsx:17-20` still says it counts farms. | `PageFooter.tsx:3-20` |
| `components/page/flow/PageFooters.test.tsx` | The analysis footer test asserts the three counts (`:132-142`). It must assert their absence and keep the "Ir al reporte" and "Cambiar capas" checks. | `PageFooters.test.tsx:129-150` |
| `utils/layerResults.ts` (+ test) | Over-deleting: `classifyFarmInCategory`, `groupLayersByCategory`, `classifyResult` and `resultScale` are used by the report and `farmCategoryResults`, and must stay. The "summaries with a farm smaller than one pixel" tests (`layerResults.test.ts:357-385`) only exercise the removed summaries. | `farmCategoryResults.ts:3-11`; `sections.tsx:36`; #223 (`f0e20e47`) |
| `config/theme.ts`, `config/theme.test.tsx` | The PDF reads `RESULT_COLORS`. Removing a key the PDF uses would break it, but no PDF file uses `meterFlagged` or `meterUnknown`. | `grep meterFlagged` in this run: theme, theme test and cards only |
| `locales/{es,en}/territorialAnalysis.json` | A key removed from one locale only fails `locales.test.ts`. A key still used by another component fails `usedKeys.test.ts`, as `results.layerCount` would. | `PageTitle.tsx` uses `layerCount`; `usedKeys.test.ts:1-8` |
| `components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx` (+ test) | Changing the wrong `openSnackbar` call turns the dropped-manual-validations warning into info. Only the `someToReview` branch changes. | `:99-121`; test `:237-238` and `:266-286` |

## Risks / Trade-offs

- [The page loses its only per-category combined view on screen] → The combined verdict per farm
  stays in the PDF report and in the report page's farm-list icons, which is where it serves as
  evidence.
- [The total row hides while a search or filter is active, so the page then shows no summary at
  all] → This is accepted. A filtered view's counts would describe the filter, not the analysis.
- [An info notice is blue, so "por revisar" no longer reads as a warning] → The count still says "por
  revisar", and the inconsistent tab is where the user acts. That was the client's choice.

## Migration Plan

None. This is a stateless UI change, and the rollback is a revert.

## Open Questions

None.
