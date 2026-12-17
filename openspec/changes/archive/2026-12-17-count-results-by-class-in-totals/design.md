## Context

Paths are under `apps/web/src/`.

- `hooks/useNoObservationsCountByMap.tsx` groups the farms of each layer with `groupFarmsByResult` (`utils/layerResults.ts:145`), which already gives `ok`, `flagged` and `unknown`, and returns only `ok`'s count, or `null` when every farm is `unknown`.
- `components/page/territorialAnalysis/NoObservationsCounterChip.tsx` draws it: the theme's success green with the category's icon, or a gray "Sin dato" chip for `null`.
- Two screens use both: the table's footer (`LayerResultsTable.tsx:282-314`) and the map's layer selector (`ResultsMapSelector.tsx:84`).

## Goals / Non-Goals

**Goals:** each layer's total says how many farms have each result, and no farm is missing from it.

**Non-Goals:** those of proposal.md.

## Decisions

### D1. The hook returns the three counts

`useNoObservationsCountByMap` becomes `useResultCountsByMap` (`hooks/useResultCountsByMap.tsx`). Each item is `{ mapId, attr, category, counts }`, with `counts: Record<ResultClass, number> | null`. It is `null` in the same case as today: every farm `unknown`, which includes a layer without a category. It keeps reading `groupFarmsByResult`, so the totals, the cells and the filter's counts can't disagree.

### D2. One component draws a layer's counters

`NoObservationsCounterChip` becomes `ResultCounterChips` (`components/page/territorialAnalysis/ResultCounterChips.tsx`), with props `counts`, `category` and `sx`:

- `counts` null or no category: today's "Sin dato" chip, with the theme's `result.unknownBackground` and `result.unknown` (`interface-style`, "Result colors come from the theme").
- Otherwise, a row of chips 4 px apart that can wrap: `ok` and `flagged` always, `unknown` only when it is above 0.
- `ok` and `flagged` take `FLOW_RESULT_PILL[class]` (`components/page/flow/flowTable.ts`), the colors of the cells above them, with a 14 px `CheckRoundedIcon` or `PriorityHighRoundedIcon`. The number goes through `formatNumber(count, 0)`.
- `unknown` takes the colors of the "Sin dato" chip and reads `results.noDataCount`.

The category's icon leaves the counter: the column is already under its category, and two chips with the same icon would differ by color alone.

Rejected: solid green and red chips. Solid red in every column, also with a 0, weighs more than the results themselves. Rejected: hiding a 0, because a missing red counter reads as a missing figure.

### D3. The tooltip is also the name

The tooltip's text is `results.countLabel`, `"{{label}}: {{value}}"`, with the category's label in the interface's language through `localizedText` and `AS_TEXT`, so an `&` in a label isn't escaped. A MUI `Tooltip` with a text title names its child with it, so a screen reader reads "Libre de deforestación: 9". The gray counter already reads "2 sin dato" and has no tooltip.

### D4. Copy

`territorialAnalysis.json`, under `results`; `totalNoObservations` is removed:

| Key | es | en |
|---|---|---|
| `total` | Total | Total |
| `noDataCount` | {{value}} sin dato | {{value}} no data |
| `countLabel` | {{label}}: {{value}} | {{label}}: {{value}} |

The number is named `value`, not `count`: it is already formatted text, and `count` would make i18next look for plural forms that neither language needs here.

## Hazards

| File | Known failure |
|---|---|
| `NoObservationsCounterChip.tsx` | The icon lost its color when the chip was styled in another order (`NoObservationsCounterChip.test.tsx`, "keeps the icon white whichever chip was styled first"). The new chips set the icon's color with `inherit`, and the test moves to them. |
| `LayerResultsTable.tsx` | The footer is sticky and opaque (`results-data-table`); nothing here changes its height beyond a chip that wraps. |
| `ResultsMapSelector.tsx` | The same element draws the option and the closed selector, at least 210 px wide. Three chips and a long alias must fit or wrap without covering the arrow: checked at 390 px (task 3.2). |

API contract, data shape: N/A, web only. Signals: none.

## Risks / Trade-offs

- With many layers the columns are narrow (150 px) → the chips wrap inside the cell.
- The gray counter joins "Sin dato" and "No evaluable a 30 m". The table's filter joins them the same way, so the numbers match.
