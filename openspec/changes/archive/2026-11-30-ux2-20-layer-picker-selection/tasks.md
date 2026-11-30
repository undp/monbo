Groups 1 to 3 are mutually disjoint in files; group 2 imports `shortResolution` from group 1 and
group 3 adopts the `onChange` signature group 2 defines. Mutant commands run from the repository
root with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`;
each `--find` literal is the code design.md prescribes. If the final code spells it differently,
use the equivalent single-site edit and record it in your report. Tests are written first; a fix
tripwire is observed red against the tree before its fix. New text sizes use only `FONT_SIZE`
values (`config/typeScale.ts`).

## 1. Short resolution

Files: apps/web/src/utils/layerLabel.ts, apps/web/src/utils/layerLabel.test.ts

- [x] 1.1 `layerLabel.test.ts`, fix tripwires (red pre-change: no function): `shortResolution`
      maps "30 x 30 metros (correspondiente a la resolución de Landsat)" → "30 × 30 m",
      "10×10 m" → "10 × 10 m", "1 x 1 km" → "1 × 1 km", "0,5 x 0,5 kilómetros" → "0,5 × 0,5 km";
      "Variable" stays; a 40-character text without the pattern is cut to 24 characters ending in
      "…". The existing `layerLabel` cases stay green. Mutants:
      `--file apps/web/src/utils/layerLabel.ts --find '/^k/i.test(match[3]) ? "km" : "m"' --replace '"m"' --test apps/web/src/utils/layerLabel.test.ts`;
      `--file apps/web/src/utils/layerLabel.ts --find 'text.length > MAX_TAG' --replace 'false' --test apps/web/src/utils/layerLabel.test.ts`.
- [x] 1.2 `layerLabel.ts`: Decision 4's helper.

## 2. The picker: blue selection, select all, short badges

Files: apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.tsx, apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.test.tsx, apps/web/src/locales/es/territorialAnalysis.json, apps/web/src/locales/en/territorialAnalysis.json

- [x] 2.1 Add `layerPicker.selectAll` "Seleccionar todas" / "Select all", `clearAll` "Quitar todas"
      / "Clear all", `selectAllIn` "Seleccionar todas las capas de {{category}}" / "Select all
      {{category}} layers", `clearAllIn` "Quitar todas las capas de {{category}}" / "Clear all
      {{category}} layers".
- [x] 2.2 `LayerCategoryPicker.test.tsx` (new): three deforestation layers (one with resolution
      "30 x 30 metros (correspondiente a la resolución de Landsat)"), one ticked; `onChange` a spy.
      a) fix tripwire (red pre-change: category colour): the ticked card's computed
         `border-color` is `rgb(13, 100, 160)` and the unticked one's `rgb(226, 236, 245)`; no
         `:hover` rule that matches the unticked card sets the category's colour. Mutant:
         `--file apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.tsx --find 'borderColor: checked ? FLOW_COLORS.blue : FLOW_COLORS.line,' --replace 'borderColor: checked ? tints.color : FLOW_COLORS.line,' --test apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.test.tsx`.
      b) fix tripwire (red pre-change: no button): the button "Seleccionar todas las capas de
         Deforestación" reads "Seleccionar todas"; pressing it calls `onChange` once with the
         three layers and `true`; with all three ticked it reads "Quitar todas" and calls
         `onChange(threeLayers, false)`. Mutant:
         `--file apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.tsx --find 'onChange(layers, ticked < layers.length)' --replace 'onChange(layers.slice(0, 1), ticked < layers.length)' --test apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.test.tsx`.
      c) fix tripwire (red pre-change: uppercase, long text): the badge reads "30 × 30 m", its
         computed `text-transform` is `none`, and hovering it shows a `tooltip` with the full
         text. Mutant:
         `--file apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.tsx --find 'shortResolution(layer.resolution)' --replace 'layer.resolution' --test apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.test.tsx`.
      d) regression guard: ticking a single checkbox calls `onChange([layer], true)`. Mutant:
         `--file apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.tsx --find 'onChange([layer], event.target.checked)' --replace 'onChange([], event.target.checked)' --test apps/web/src/components/page/territorialAnalysis/LayerCategoryPicker.test.tsx`.
- [x] 2.3 `LayerCategoryPicker.tsx`: Decisions 1, 2 (signature), 3 and 4.

## 3. The two consumers apply many layers at once

Files: apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx, apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx, apps/web/src/components/page/reportGeneration/ReportLayerPicker.tsx

- [x] 3.1 `TerritorialAnalysisLayersPageContent.test.tsx`: fix tripwire (red pre-change: no
      button): with only GFW analysed, pressing "Seleccionar todas las capas de Deforestación"
      calls `setAnalysisDraft` once more with every deforestation layer id of the country and the
      other categories' ids unchanged, and no analysis starts. The existing one-layer case
      (`:106-123`) stays green. Mutant:
      `--file apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.tsx --find 'selectedMapIds: checked ? [...others, ...layers.map(({ id }) => id)] : others,' --replace 'selectedMapIds: checked ? [...others, layers[0].id] : others,' --test apps/web/src/components/page/territorialAnalysis/TerritorialAnalysisLayersPageContent.test.tsx`.
- [x] 3.2 Decision 2 in both consumers. `ReportLayerPicker` keeps the analysis's order. The
      `ReportPageContent.test.tsx` cases that tick report layers stay green (regression guard by
      the existing suite; no separate mutant).

## 4. Manual check (handed to the orchestrator)

Files: (none expected)

- [ ] 4.1 With `pnpm dev`, the orchestrator opens the layers page for Colombia and the report's
      layer picker: blue selection, neutral hover, "Seleccionar todas" per category, short badges
      with tooltips. It records the result in the PR. The coder ticks this once the hand-off is in
      its report.

## 5. Check

- [ ] 5.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass.
- [x] 5.2 `openspec validate ux2-20-layer-picker-selection --strict` passes.
