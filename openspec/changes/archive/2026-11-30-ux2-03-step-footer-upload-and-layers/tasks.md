Groups 1 and 2 are mutually disjoint in files. Tests are written first in each group. Mutant
commands run from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`; each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use the
equivalent single-site edit and record it in your report. Requires `ux2-02` (`StepFooter`).

## 1. Upload pages on the footer (MB-16)

Files: apps/web/src/components/page/uploadData/FarmsUploadStep.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx, apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.tsx, apps/web/src/components/page/polygonsValidation/PolygonsValidationUploadDataPageContent.test.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.test.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json, apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

- [x] 1.1 Fix tripwire, written first and observed red: in `FarmsUploadStep.test.tsx`, replace the
      case "starts with an empty list and no submit bar" (`:151-158`) with "shows the footer on an
      empty list": the `region` "Avance de la etapa" holds "Sube o dibuja al menos una finca.", and
      "Validar polígonos" is disabled with that text as its accessible description. Red pre-change
      (no bar). Mutant:
      `--file apps/web/src/components/page/uploadData/FarmsUploadStep.tsx --find 'emptyReason' --replace 'emptyList' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`
      (adapt to the single site that picks the empty reason).
- [x] 1.2 Remove the `keepBar` case (`:160-170`): with no `keepBar` its behaviour is the case of
      1.1. Regression guard: the existing case that submits (`:172-195`, the click at `:187`) stays green, finding the
      button inside the footer region. Mutant:
      `--file apps/web/src/components/page/uploadData/FarmsUploadStep.tsx --find 'onClick: submit,' --replace 'onClick: () => {},' --test apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx`.
- [x] 1.3 Fix tripwire, written first and observed red: in
      `TerritorialAnalysisUploadDataPageContent.test.tsx`, the mocked step's button is found as
      "Elegir capas" (`:47`, `:57`, `:122`); delete the two `data-keep-bar` cases (`:128-137`) and
      the prop from the mock. Red pre-change ("Continuar"). Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.tsx --find 'uploadDataPage:chooseLayers' --replace 'uploadDataPage:analyze' --test apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisUploadDataPageContent.test.tsx`.
- [x] 1.4 Implement design.md Decision 1 in `FarmsUploadStep.tsx`; drop `keepBar` from both page
      contents and from `PolygonsValidationUploadDataPageContent.test.tsx`'s mock; swap the keys in
      both locales (`summary.emptyReason`, `uploadDataPage.chooseLayers`; remove `emptyList` and
      `continue`).

## 2. Layers page on the footer

Files: apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx

- [x] 2.1 Rewrite the test helper `summary()` (`:71-78`) to read the text of the `region`
      "Avance de la etapa" minus its buttons; every existing case using it stays green
      (regression guard). Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx --find 'count={draftLayers.length}' --replace 'count={draftLayers.length + 1}' --test apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx`
      (the layers `SummaryStat`'s `count` prop, one site today).
- [x] 2.2 Fix tripwire, written first and observed red: with no layer ticked, "Analizar" is
      disabled and described by "Elige al menos una capa.". Red pre-change (no reason). Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx --find 'reason={canAnalyze ? null : t("territorialAnalysis:uploadDataPage:noLayerReason")}' --replace 'reason={null}' --test apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx`.
- [x] 2.3 Fix tripwire (same file): with validation results in the context, pressing "Volver"
      pushes `/polygons-validation`; without them, `/territorial-analysis/upload-data`. Red
      pre-change (no "Volver"). Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx --find 'back={{ label: t("flow:stepFooter.back"), onClick: onSeePolygons }}' --replace '' --test apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx`.
- [x] 2.4 Implement design.md Decision 2; add `uploadDataPage.noLayerReason` to both
      `territorialAnalysis.json` files (they are in group 1's file list; add the key there).

## 3. Manual check (handed to the orchestrator)

Files: (none expected)

- [ ] 3.1 jsdom has no layout. After this change's commit, the orchestrator opens `pnpm dev` at
      1366×768 and 390×844: the empty stage 1 upload (footer with the reason), a long upload list
      (its last row scrolls fully above the footer, MB-17), and the layers page (reason, "Volver").
      It records the result in the PR; a failure comes back as a review-round fix.

## 4. Check

Files: (none)

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass
      (`src/locales/locales.test.ts` and `src/locales/usedKeys.test.ts` included).
- [x] 4.2 `grep -rn "keepBar\|emptyList\|uploadDataPage:continue" apps/web/src` returns nothing.
- [x] 4.3 `openspec validate ux2-03-step-footer-upload-and-layers --strict` passes.
