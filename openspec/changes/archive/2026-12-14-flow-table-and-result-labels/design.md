## Context

**AT1.** `FlowDataTable.tsx:150-161`: the frame's `sx` sets `"& tfoot td": { borderBottom: 0,
backgroundColor: "transparent" }`. `:270-286`: `TableFooter` is `position: sticky`, `bottom: { xs: 0,
md: "var(--monbo-step-footer-height, 0px)" }`, `backgroundColor: "rgba(255, 255, 255, 0.7)"` (from
#208). A sticky `tfoot` stays in the table's flow, so its height is already reserved after the last
row: at the end of the scroll nothing is hidden; mid-scroll rows pass behind it, which is the
point of a sticky footer, as long as it is opaque. `FLOW_COLORS.white` is `#ffffff` and
`FLOW_COLORS.line` `#e2ecf5` (`flowStyles.ts:18, 28`); `FLOW_COLORS` is already imported
(`FlowDataTable.tsx:21`). Tests: `FlowDataTable.test.tsx:156-192` (sticky offsets read from the
injected rules; "has a sticky footer only when given one").

**AT2.** `utils/resultLabels.ts:14-31`: `layerResultText(value, category, t, language, scale)` takes
`{ resultClass, findingText, label }` from `layerResult` (`utils/layerCategories.ts:44-86`) and
returns `${findingText} · ${label}` when flagged, else `label`. Callers:
- `LayerResultsTable.tsx:207-226`: the pill text (`render: (farm) => …`, `farm` in scope).
- `FarmDetails.tsx:80`: the detail's result row (`farm` is a prop, `:39`).
- `FarmsList.tsx:134-139`: only for a not-assessable farm (`notAssessableAt(scale) !== null`);
  otherwise it prints `formatResultPercentage`. Not-assessable results are `unknown`, so the change
  doesn't reach it.
- A point is `farm.polygon.type === "point"` (`test/factories.ts:46-47` vs `:57-58`).
- `common.json:305-312` (es/en) holds `layerResults`; interpolated values that can hold `<` go with
  `AS_TEXT` (`utils/asText.ts:6`, `escapeValue: false`).
- The PDF prints the finding and the label in separate, labelled cells
  (`utils/report/sections.tsx:388-398`, notes run 1) and is out of scope.
- Tests: `utils/resultLabels.test.ts:29-140` (every call with five arguments).

## Goals / Non-Goals

**Goals:** no row reads through the totals row; a flagged pill never shows a percentage that
doesn't apply, and says what it measures when it does.

**Non-Goals:** `FarmsList`, the PDF, the exports, the totals row's position.

## Decisions

### 1. Opaque cells with an inset top line

The frame's rule becomes, on one line:
`"& tfoot td": { borderBottom: 0, backgroundColor: FLOW_COLORS.white, boxShadow: \`inset 0 1px 0 ${FLOW_COLORS.line}\` },`
and `TableFooter` drops its `backgroundColor`. The line is a box shadow, not a `border-top`:
MUI's table collapses borders, and collapsed borders of sticky cells don't travel with them.
**Rejected:** moving the row under the header (changes a documented layout, spec
`territorial-analysis` "The results table labels its totals…"); `padding-bottom` on the body (the
sticky `tfoot` already reserves its height).

### 2. `layerResultText` learns the geometry

New last parameter `isPoint: boolean` (required, so no caller forgets it). Body:

```ts
if (resultClass !== "flagged" || isPoint) return label;
return `${t("common:layerResults:findingOfArea", { finding: findingText, ...AS_TEXT })} · ${label}`;
```

New keys: es `"findingOfArea": "{{finding}} del área"`, en `"findingOfArea": "{{finding}} of the area"`.
Callers pass `farm.polygon.type === "point"`. **Rejected:** a separate helper for points (two
functions that must agree); changing `layerResult` (it feeds the PDF, which is out of scope).

## Data shape / API contract / cross-stack wiring

N/A: web-only presentation; `layerResult`, the classification and the ratio are untouched.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `src/components/page/flow/FlowDataTable.tsx` | The sticky offsets are pinned by reading the injected rules; the `sx` edit must keep the xs/md `bottom` values | `FlowDataTable.test.tsx:156-181`; 0.7 background from #208 (0723bce3) |
| `src/utils/resultLabels.ts` | Shared by the table and the map detail; its doc says stage 2 and the PDF can't disagree, which now holds for the class and the finding, not the wording | `resultLabels.ts:6-13`; last changed in #223 (f0e20e47) |
| `src/components/page/territorialAnalysis/LayerResultsTable.tsx` | The pill's sort and filter use `classifyResult`, not the text; only the text changes | `LayerResultsTable.tsx:207-230` |
| `src/components/page/territorialAnalysis/FarmDetails.tsx` | Its colour comes from `getResultChipColor`, untouched | `FarmDetails.tsx:77-83` |
| `src/components/page/territorialAnalysis/FarmsList.tsx` | Must keep its bare percentage (user decision); passing the flag changes nothing there | `FarmsList.tsx:134-139` |
| `src/locales/{es,en}/common.json` | Key in one locale only fails parity; "parcela", never "finca" | `locales/locales.test.ts`, `:63-65` |

## Risks / Trade-offs

- [Pills get longer by "del área"] → the pill already wraps; the column keeps its `minWidth: 55`.

## Signal tracing

N/A: no signal is introduced.
