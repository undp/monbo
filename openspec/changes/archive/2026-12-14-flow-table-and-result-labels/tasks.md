Groups 1 and 2 write disjoint files. Group 3 writes only test files, disjoint from both. All paths under `apps/web/`. Run commands from `apps/web`.

## 1. Opaque sticky footer (AT1)

Files: apps/web/src/components/page/flow/FlowDataTable.tsx

- [x] 1.1 `FlowDataTable.tsx:160`: the rule becomes, on one line, `"& tfoot td": { borderBottom: 0, backgroundColor: FLOW_COLORS.white, boxShadow: \`inset 0 1px 0 ${FLOW_COLORS.line}\` },` with a short comment (opaque so rows don't read through; a shadow, since collapsed borders don't stick).
- [x] 1.2 `FlowDataTable.tsx:276`: drop `backgroundColor: "rgba(255, 255, 255, 0.7)"` from `TableFooter`; keep `position` and both `bottom` offsets unchanged.

## 2. Result labels for points and polygons (AT2)

Files: apps/web/src/utils/resultLabels.ts, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx, apps/web/src/components/page/territorialAnalysis/FarmDetails.tsx, apps/web/src/components/page/territorialAnalysis/FarmsList.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 `common.json` `layerResults`: es `"findingOfArea": "{{finding}} del área"`, en `"findingOfArea": "{{finding}} of the area"`.
- [x] 2.2 `resultLabels.ts`: add the required last parameter `isPoint: boolean`; replace the return with `if (resultClass !== "flagged" || isPoint) return label;` and `` return `${t("common:layerResults:findingOfArea", { finding: findingText, ...AS_TEXT })} · ${label}`; `` (import `AS_TEXT` from `./asText`). Update the doc comment (a point's percentage means nothing; a polygon's is a share of its area).
- [x] 2.3 `LayerResultsTable.tsx:211` and `FarmDetails.tsx:80`: add the line `const isPoint = farm.polygon.type === "point";` (exactly; in `FarmDetails` near `scale`, `:45`) and pass `isPoint` as the last argument.
- [x] 2.4 `FarmsList.tsx:136`: pass `farm.polygon.type === "point"` (no visible change: that branch is only for not-assessable results).

## 3. Tests

Files: apps/web/src/components/page/flow/FlowDataTable.test.tsx, apps/web/src/utils/resultLabels.test.ts, apps/web/src/components/page/territorialAnalysis/LayerResultsTable.test.tsx, apps/web/src/components/page/territorialAnalysis/FarmDetails.test.tsx

- [x] 3.1 **Fix tripwire** (`FlowDataTable.test.tsx`, "paints the sticky footer white so rows don't read through it"): with `footer: { id: "Total" }`, `getComputedStyle(within(foot).getByText("Total").closest("td")!).backgroundColor` is `"rgb(255, 255, 255)"`. Red before 1.1.
  Mutant: `falsify.mjs --file apps/web/src/components/page/flow/FlowDataTable.tsx --find 'backgroundColor: FLOW_COLORS.white, boxShadow' --replace 'backgroundColor: "transparent", boxShadow' --test apps/web/src/components/page/flow/FlowDataTable.test.tsx`
- [x] 3.2 **Fix tripwire** (same test): the frame's injected rules (read as in `:163-171`) match `/tfoot td\{[^}]*box-shadow:inset 0 1px 0 #e2ecf5/`. Red before 1.1.
  Mutant: `--file apps/web/src/components/page/flow/FlowDataTable.tsx --find 'boxShadow: `inset 0 1px 0 ${FLOW_COLORS.line}`' --replace 'boxShadow: "none"'`
- [x] 3.3 `resultLabels.test.ts`: pass `false` as the new argument in every existing call and update the flagged expectations to the new wording ("< 0,1% del área · Con deforestación", "1,2% del área · …", English "of the area").
- [x] 3.4 **Fix tripwire** (`resultLabels.test.ts`, "a flagged point shows only its label"): `layerResultText(0.0004, strict, t, "es", null, true)` is `"Con deforestación"`, and the frontier case `layerResultText(0.0004, strictFrontier…, true)` is its flagged label alone. Red before 2.2.
  Mutant: `--file apps/web/src/utils/resultLabels.ts --find 'resultClass !== "flagged" || isPoint' --replace 'resultClass !== "flagged"'`
- [x] 3.5 **Fix tripwire** (`resultLabels.test.ts`, "a flagged polygon says the share of its area"): `layerResultText(0.0123, strict, t, "es", null, false)` is `"1,2% del área · Con deforestación"`; in English `"… of the area · …"`. Red before 2.1/2.2.
  Mutant: `--file apps/web/src/locales/es/common.json --find '"findingOfArea": "{{finding}} del área"' --replace '"findingOfArea": "{{finding}}"'`
- [x] 3.6 **Regression guard** (`resultLabels.test.ts`): ok, "Sin dato" and "No evaluable a N m" read the same for a point and a polygon (`isPoint` true and false).
  Mutant: `--file apps/web/src/utils/resultLabels.ts --find 'resultClass !== "flagged" || isPoint' --replace 'isPoint'`
- [x] 3.7 **Fix tripwire** (`LayerResultsTable.test.tsx`): a flagged point's pill reads only the flagged label; a flagged polygon's reads "<n>% del área · <label>". Red before 2.3.
  Mutant: `--file apps/web/src/components/page/territorialAnalysis/LayerResultsTable.tsx --find 'const isPoint = farm.polygon.type === "point";' --replace 'const isPoint = false;'`
- [x] 3.8 **Fix tripwire** (`FarmDetails.test.tsx`): the detail of a flagged point reads only the flagged label. Red before 2.3.
  Mutant: `--file apps/web/src/components/page/territorialAnalysis/FarmDetails.tsx --find 'const isPoint = farm.polygon.type === "point";' --replace 'const isPoint = false;'`
- [x] 3.9 Run `pnpm exec vitest run src/components/page/flow src/utils/resultLabels.test.ts src/components/page/territorialAnalysis src/locales`, then `pnpm exec tsc --noEmit` and `pnpm run lint`.

## Must not

- Change `layerResult`, `classifyResult`, `formatResultPercentage` or any number.
- Change `FarmsList`'s visible text or the PDF.
- Move the totals row or change its sticky offsets.
- Touch `docs/`.
