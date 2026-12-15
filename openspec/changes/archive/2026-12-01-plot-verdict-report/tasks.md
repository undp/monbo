## 1. The verdict, in the classification module

Files: apps/web/src/utils/plotVerdict.ts, apps/web/src/utils/plotVerdict.test.ts

Disjoint from group 3; group 2 imports it.

- [x] 1.1 Create `plotVerdict.ts` with `PlotVerdictLayer`, `PlotVerdict` and `plotVerdict(layers)` as in design decision 1: keep the layers whose `category` is `null` or `temporal`, combine their `resultClass` with `classifyFarmInCategory` (import it from `./layerResults`, never re-implement the rule), return `null` when none is kept. Add a header comment pointing at `layerResults.ts` as the rule's home.
- [x] 1.2 In the same file, `verdictPeriod(layers)`: the `periodStart`–`periodEnd` years of each kept layer (`"2021–2023"`, en dash, from the first four characters of each ISO date), and whether they are all equal; a missing date yields `null` for that layer. If EUDR-2 has merged a helper that formats a layer's year range from these fields by the time this runs (check `git log origin/feat/eudr-report` and `apps/web/src/utils/`), use it instead and say so in the commit message.
- [x] 1.3 Tests (fix tripwires), `plotVerdict.test.ts`, classes built with `classifyResult` and a threshold-0 `avoid` rule so the cases read as the issue states them:
  - `0` and `0` → `ok`;
  - `0.000001` → `flagged`;
  - `0` and `0.002` → `flagged`; `0.591` and `0.373` → `flagged`;
  - `null` and `0` → `unknown`; `null` and `0.05` → `flagged`;
  - a non-temporal `flagged` layer next to temporal `ok` layers → `ok`;
  - a `category: null` layer next to an `ok` one → `unknown`;
  - only non-temporal layers → `null`.
  Minimal mutants (each must turn at least one test red):
  - `--find "category === null ||" --replace ""` on `apps/web/src/utils/plotVerdict.ts` (the coder writes the filter so this exact string exists);
  - `--find "category.temporal" --replace "true"` on `apps/web/src/utils/plotVerdict.ts`.
- [x] 1.4a In the same file, `verdictLayerName(map)`: `layerLabel(map, "short")` without a trailing year range (design decision 2); falls back to the unstripped label when nothing is left. Tests: "GFW 2020-2023" → "GFW"; "IDEAM 2020–2023" → "IDEAM"; "GFW" → "GFW"; "2020-2023" → "2020-2023". Minimal mutant: `--find "\\d{4}$" --replace "\\d{5}$"` on `apps/web/src/utils/plotVerdict.ts` (the coder writes the regex so this string exists).
- [x] 1.4 Tests for `verdictPeriod`: equal ranges → one `"2021–2023"`; different ranges → per-layer; `periodEnd: null` → `null` for that layer, never a year. Minimal mutant: `--find "slice(0, 4)" --replace "slice(0, 3)"` on `apps/web/src/utils/plotVerdict.ts`.

## 2. The verdict on the farm sheet and the operator paragraph

Files: apps/web/src/utils/report/sections.tsx, apps/web/src/utils/report/styles.ts, apps/web/src/utils/report.test.tsx

- [x] 2.1 In `FarmSheetPage`, build `PlotVerdictLayer`s from the existing `results` (`layer.map`, `category`, `result.resultClass`), call `plotVerdict`, and draw a `PlotVerdictCard` (new, local to `sections.tsx`) between the documentation card and the results header: `reportGeneration:plotVerdict:title`, a `ResultChip` with the class and its label (`plotVerdict:ok|flagged|unknown`), and the sentence of design decision 2–3 (`okText` / `okTextPerLayer` / `flaggedText` / `unknownText`). Layer names with `verdictLayerName` (task 1.4a), so the factory alias "GFW" and a real alias "GFW 2020-2023" both read "GFW". Nothing drawn when the verdict is `null`. Keep the category cards and the "categoriesWithoutFindings" line. Reuse existing styles; add one style to `styles.ts` only if none fits, with a font size from the report's own sizes (`utils/report/` is exempt from `typeScale`, but don't add a new size).
- [x] 2.2 In `MethodologyPage`, after the `noDataText` paragraph, a `sectionHeadingText` "plotVerdict:title" and two `bodyText` paragraphs: `plotVerdict:ruleText` and `plotVerdict:operatorText`, unconditional.
- [x] 2.3 Tests (fix tripwires) in `report.test.tsx`, through the existing `renderReport` / `pagesText` helpers, with the report's threshold set to 0 for these cases:
  - a farm with GFW `0` and TMF `0`, both covering 2021-01-01–2023-12-31 → sheet contains "SIN PÉRDIDA DETECTADA" and "Sin pérdida detectada en GFW, TMF, 2021–2023.";
  - GFW `0.591`, TMF `0.373` → "REQUIERE VERIFICACIÓN" in the verdict card, naming GFW and TMF;
  - GFW `null`, TMF `0` → verdict "SIN DATO" naming GFW;
  - different periods → "GFW 2021–2023, TMF 2021–2024";
  - English → "NO LOSS DETECTED" and "No loss detected in GFW, TMF, 2021–2023.";
  - layers aliased "GFW 2020-2023" and "TMF 2020-2023" covering 2021–2023 → "Sin pérdida detectada en GFW, TMF, 2021–2023.", without "2020-2023" in the sentence;
  - a farm with only non-temporal layers → no "Veredicto de la parcela" on its sheet;
  - the methodology page contains the operator paragraph in `es` and `en`.
  Adjust the existing regexes that match whole sheet text only if the new card shifts them; never loosen an assertion about a result. Minimal mutant: `--find "plotVerdict(" --replace "(() => null)("` on `apps/web/src/utils/report/sections.tsx` (the one call site).

## 3. Texts

Files: apps/web/src/locales/es/reportGeneration.json, apps/web/src/locales/en/reportGeneration.json

Disjoint from group 1.

- [x] 3.1 Add a top-level `plotVerdict` block (its own block, not inside `farmSheet` or `methodology`, so parallel units don't conflict) in both locales with: `title`, `ok`, `flagged`, `unknown`, `okText`, `okTextPerLayer`, `flaggedText`, `unknownText`, `periodNotReported` (unless EUDR-2's key is reused, task 1.2), `ruleText`, `operatorText`, with the texts of design decisions 2 and 5.
- [x] 3.2 Test: translation parity (`src/locales/locales.test.ts`) stays green; no new test needed for parity itself. Done when `pnpm test` passes in CI.

## 4. Rebase on EUDR-2 and archive

- [x] 4.1 Do not rebase: the orchestrator rebases the branch on `origin/feat/eudr-report` once EUDR-2 merges, and resolves the `sections.tsx` and `reportGeneration.json` conflicts keeping both units' changes.
- [x] 4.2 `openspec validate plot-verdict-report --strict`, then archive the change and commit everything (code, tests, archived change, synced specs) in one commit.
