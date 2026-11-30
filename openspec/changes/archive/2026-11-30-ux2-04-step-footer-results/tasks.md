Groups 1 and 2 are mutually disjoint in files; group 3 writes the footers that import both and
deletes the old bar. Tests are written first in each group. Mutant commands run from the repository
root with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`;
each `--find` literal is the code design.md prescribes. If the final code spells it differently,
use the equivalent single-site edit and record it in your report. Requires `ux2-02` (`StepFooter`).

## 1. Per-farm validation counts

Files: apps/web/src/utils/validationResults.ts, apps/web/src/utils/validationResults.test.ts

- [x] 1.1 Fix tripwire, written first and observed red (no such export): `countByKind` cases in
      `validationResults.test.ts`: the 10-farm example of the `validation-results` delta spec
      (6 valid, 1 validated manually, 2 overlap only, 1 geometry error plus overlap) gives
      `{ ready: 7, review: 2, error: 1 }`; an empty list gives zeros. Mutant (post-change):
      `--file apps/web/src/utils/validationResults.ts --find 'view.kind === "geometryError"' --replace 'view.geometryInconsistency !== null && view.overlaps.length === 0' --test apps/web/src/utils/validationResults.test.ts`
      (adapt to the single site that picks the error count).
- [x] 1.2 Implement `countByKind` (design.md Decision 1).

## 2. Per-farm analysis summary

Files: apps/web/src/utils/layerResults.ts, apps/web/src/utils/layerResults.test.ts

- [x] 2.1 Fix tripwire, written first and observed red: `summarizeFarmResults` cases: a farm
      flagged in one category and ok in another is `flagged`; ok in one and unknown in another is
      `unknown`; ok in every category is `ok`; with no analysed category every farm is `unknown`.
      Mutant (post-change):
      `--file apps/web/src/utils/layerResults.ts --find 'counts[classifyFarmInCategory(perCategory)] += 1;' --replace 'counts[perCategory[0] ?? "unknown"] += 1;' --test apps/web/src/utils/layerResults.test.ts`
      (adapt to the single site that combines the categories).
- [x] 2.2 Regression guard: every existing `summarizeCategories` case stays unchanged and green
      after the shared classification is extracted. Mutant:
      `--file apps/web/src/utils/layerResults.ts --find 'if (classes.includes("flagged")) return "flagged";' --replace '' --test apps/web/src/utils/layerResults.test.ts`.
- [x] 2.3 Implement `summarizeFarmResults` sharing the per-farm, per-category classification with
      `summarizeCategories` (Decision 2).

## 3. The two footers, and the old bar deleted

Files: apps/web/src/components/page/polygonsValidation/PageFooter.tsx, apps/web/src/components/page/territorialAnalysis/PageFooter.tsx, apps/web/src/components/page/territorialAnalysis/ChangeLayersButton.tsx, apps/web/src/components/page/flow/PageFooters.test.tsx, apps/web/src/components/page/flow/NextStageCards.test.tsx, apps/web/src/components/page/flow/NextStageBar.tsx, apps/web/src/locales/es/flow.json, apps/web/src/locales/en/flow.json, apps/web/src/locales/es/polygonValidation.json, apps/web/src/locales/en/polygonValidation.json, apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

- [x] 3.1 Fix tripwire, written first and observed red: new `flow/PageFooters.test.tsx` (es i18n,
      `makeDataContext` with farms and validation results from `@/test/factories`): the validation
      footer `region` "Avance de la etapa" reads "7 listos", "2 por revisar", "1 con error" for the
      10-farm example; "Analizar 7 polígonos" pushes `/territorial-analysis/layers` and opens no
      dialog; "Editar carga" pushes `/polygons-validation/upload-data`. Red pre-change. Mutant:
      `--file apps/web/src/components/page/polygonsValidation/PageFooter.tsx --find 'count: ready' --replace 'count: ready + 1' --test apps/web/src/components/page/flow/PageFooters.test.tsx`.
- [x] 3.2 Fix tripwire (same file): with every farm overlapping, the button reads "Ir al análisis"
      and is enabled. Mutant:
      `--file apps/web/src/components/page/polygonsValidation/PageFooter.tsx --find 'ready > 0' --replace 'ready >= 0' --test apps/web/src/components/page/flow/PageFooters.test.tsx`.
- [x] 3.3 Fix tripwire (same file): the analysis footer, with results where 1 farm is ok, 4 flagged
      and 2 unknown, reads "1 sin observaciones", "4 con observaciones", "2 sin dato"; "Ir al
      reporte" pushes `/report-generation`; "Cambiar capas" calls `setAnalysisDraft(null)` and
      pushes `/territorial-analysis/layers`. Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/PageFooter.tsx --find 'localizedPath("/report-generation", i18n.language)' --replace 'localizedPath("/report-generation/x", i18n.language)' --test apps/web/src/components/page/flow/PageFooters.test.tsx`.
- [x] 3.4 Fix tripwire (same file): both footers are a `region` named "Avance de la etapa" (none
      named "Siguiente etapa") with exactly one button of class `MuiButton-contained`. Red
      pre-change. Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/PageFooter.tsx --find 'label={t("flow:stepFooter.label")}' --replace 'label="Siguiente etapa"' --test apps/web/src/components/page/flow/PageFooters.test.tsx`.
- [x] 3.5 Implement Decisions 1–3: both `PageFooter`s on `StepFooter wide`, `useChangeLayers()` in
      `ChangeLayersButton.tsx` (the button keeps working; `ChangeLayersButton.test.tsx` stays green
      unchanged), the locale keys of the decisions in es and en, `flow.json` without `nextStage`;
      delete `NextStageBar.tsx` and `NextStageCards.test.tsx`.

## 4. Manual check (handed to the orchestrator)

Files: (none expected)

- [ ] 4.1 jsdom has no layout. After this change's commit, the orchestrator opens `pnpm dev` at
      1366×768 and 390×844 on both results pages: the white footer at the bottom across the width,
      the counts at the left, the back link and the blue button at the right; on the phone the
      footer wraps and the page still scrolls its last row above it. It records the result in the
      PR.

## 5. Check

Files: (none)

- [ ] 5.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass
      (`src/locales/locales.test.ts` and `src/locales/usedKeys.test.ts` included).
- [x] 5.2 `grep -rn "NextStageBar\|flow:nextStage" apps/web/src` returns nothing.
- [x] 5.3 `openspec validate ux2-04-step-footer-results --strict` passes.
