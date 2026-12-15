## 1. Excel finding cell keeps its precision

Files: apps/web/src/utils/layerCategories.ts, apps/web/src/utils/layerCategories.test.ts

- [x] 1.1 Fix tripwire first (must be red on the current tree): in `apps/web/src/utils/layerCategories.test.ts`, `describe("findingPercentCell")`, add a case "never writes a flagged finding as 0": `layerResult(0.0000004, makeCategory({ thresholdPercentage: 0 }), t, "es", null)` has a flagged `resultClass` and `findingPercentCell(...)` is `0.00004` (`toBe`), and a positive below 0.00005 % such as `0.0000001` gives `0.00001`. Run it and observe it red (the current code returns `0`).
- [x] 1.2 In `apps/web/src/utils/layerCategories.ts`, change `findingPercentCell` to `Number((finding * 100).toPrecision(12))` and rewrite its JSDoc: percent, floating-point noise dropped at 12 significant digits, never 0 for a finding above 0.
- [x] 1.3 Keep the existing regression guards green unchanged: `0.82` with the frontier category is `18`, `0.977` is `97.7`, `0.000015` is `0.0015`, and `null` is the "No data" text.
- [x] 1.4 Falsify the fix tripwire on the post-change tree: `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file apps/web/src/utils/layerCategories.ts --find "Number((finding * 100).toPrecision(12))" --replace "Math.round(finding * 1e6) / 1e4" --test apps/web/src/utils/layerCategories.test.ts --expect red`. Falsify the noise guard: `--find "toPrecision(12)" --replace "toPrecision(17)"` must turn the `18` assertion red.
- [x] 1.5 Run `pnpm exec vitest run src/utils/layerCategories.test.ts src/utils/resultsExport.test.ts` from `apps/web` (green) and `pnpm exec tsc --noEmit`.
