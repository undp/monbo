Groups 1 to 4 are mutually disjoint in files; group 3 imports `withoutLocale` from group 1 and
the `DataContext` field from group 2, group 4 imports `resumePath`. Mutant commands run from the
repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`; each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use
the equivalent single-site edit and record it in your report. Tests are written first; a fix
tripwire is observed red against the tree before its fix. New text sizes use only `FONT_SIZE`
values (`config/typeScale.ts`).

## 1. Stage helpers: the bars, "Disponible", the resume path

Files: apps/web/src/utils/flowStages.ts, apps/web/src/utils/flowStages.test.ts

- [x] 1.1 `flowStages.test.ts`:
      a) fix tripwire (red pre-change: 0.35): the `flowProgress` table becomes
         `[1, NOTHING, [0, 0]]`, `[1, VALIDATED, [1, 0]]`, `[2, NOTHING, [1, 0]]`,
         `[2, VALIDATED, [1, 0]]`, `[2, BOTH, [1, 1]]`, `[3, BOTH, [1, 1]]`. Mutants:
         `--file apps/web/src/utils/flowStages.ts --find 'const first = at > 1 || validationDone ? 1 : 0;' --replace 'const first = at > 1 || validationDone ? 1 : 0.35;' --test apps/web/src/utils/flowStages.test.ts`;
         `--file apps/web/src/utils/flowStages.ts --find 'const second = at > 2 || analysisDone ? 1 : 0;' --replace 'const second = at > 2 || analysisDone ? 1 : at === 2 ? 0.35 : 0;' --test apps/web/src/utils/flowStages.test.ts`.
      b) regression guard: for every current stage (`null`, 1, 2, 3) and the four flag sets, a stage
         whose label is `available` or `direct` is not the current one and, for stage 3, has
         `analysisDone`. Mutant:
         `--file apps/web/src/utils/flowStages.ts --find 'return analysisDone ? "available" : "locked";' --replace 'return "available";' --test apps/web/src/utils/flowStages.test.ts`.
      c) fix tripwire (red pre-change: no function): `withoutLocale` maps `/en/report-generation`
         to `/report-generation`, `/polygons-validation` to itself and `/en` to `/`; `resumePath`
         returns: `null` → today's fallback for each flag set; `/report-generation` with
         `hasAnalysis` → itself, without → the fallback; `/territorial-analysis/layers` without
         `farmsLoaded` → the fallback; `/territorial-analysis/upload-data` → itself with no flag.
         Mutants:
         `--file apps/web/src/utils/flowStages.ts --find '"/report-generation": flags.hasAnalysis,' --replace '"/report-generation": true,' --test apps/web/src/utils/flowStages.test.ts`;
         `--file apps/web/src/utils/flowStages.ts --find 'if (!lastPath) return fallbackPath(flags);' --replace 'if (!lastPath) return "/polygons-validation/upload-data";' --test apps/web/src/utils/flowStages.test.ts`.
- [x] 1.2 `flowStages.ts`: Decisions 1 and 4's helpers; the doc comment of `flowProgress` updated.

## 2. The remembered path in the flow state

Files: apps/web/src/context/DataContext.tsx, apps/web/src/test/renderWithData.tsx

- [x] 2.1 `DataContext.tsx`: `lastFlowPath` and `setLastFlowPath` (design.md "Data shape"), kept
      (`KeptKey`), cleared by `resetAnalysis`, in the provider's value and its `useMemo` deps.
- [x] 2.2 `renderWithData.tsx`: `lastFlowPath: null, setLastFlowPath: vi.fn()` in
      `makeDataContext`.
- [ ] 2.3 Regression guard by type-check: `pnpm exec tsc --noEmit` passes with the new required
      fields (a missing one in `makeDataContext` fails it). No runtime mutant: the guard is the
      compiler.

## 3. Flow pages open at the top and record themselves; the stepper's veil

Files: apps/web/src/components/page/flow/FlowRouteEffects.tsx, apps/web/src/components/page/flow/FlowRouteEffects.test.tsx, apps/web/src/components/page/flow/FlowLayout.tsx, apps/web/src/components/page/flow/FlowStepper.tsx, apps/web/src/components/page/flow/FlowHeader.test.tsx, apps/web/src/locales/es/flow.json, apps/web/src/locales/en/flow.json

- [x] 3.1 `FlowRouteEffects.test.tsx` (new): spy `window.scrollTo`; render inside a
      `DataContext.Provider` whose `setLastFlowPath` is a spy, with `setPathname("/en/territorial-analysis/layers")`.
      Fix tripwires (red pre-change: the component doesn't exist): `setLastFlowPath` is called with
      `/territorial-analysis/layers` and `scrollTo` with `{ top: 0, left: 0 }`; after
      `setPathname("/en/report-generation")` and a rerender, both are called again with the new
      page. Mutants:
      `--file apps/web/src/components/page/flow/FlowRouteEffects.tsx --find 'window.scrollTo({ top: 0, left: 0 });' --replace '' --test apps/web/src/components/page/flow/FlowRouteEffects.test.tsx`;
      `--file apps/web/src/components/page/flow/FlowRouteEffects.tsx --find 'setLastFlowPath(withoutLocale(pathname));' --replace '' --test apps/web/src/components/page/flow/FlowRouteEffects.test.tsx`.
- [x] 3.2 `FlowRouteEffects.tsx` (new, `"use client"`) and its mount in `FlowLayout.tsx` next to
      `FlowHeader`. Not unit-testable (async server component): check by reading that
      `FlowLayout` renders `<FlowRouteEffects />` and say so in your report.
- [x] 3.3 `FlowHeader.test.tsx`:
      a) fix tripwire (red pre-change: "opcional"): the direct-entry case (`:70-76`) expects
         "1ValidaciónSin realizar · recomendado". Mutant:
         `--file apps/web/src/locales/es/flow.json --find '"skipped": "Sin realizar · recomendado",' --replace '"skipped": "Sin realizar · opcional",' --test apps/web/src/components/page/flow/FlowHeader.test.tsx`.
      b) fix tripwire (red pre-change: translucent veil, opacity 0.55): on stage 1 with nothing
         done, the stepper's list has computed `background-color` `rgb(11, 37, 69)`; the name
         "Reporte" has no `opacity` below 1 and its computed `color` is `rgb(138, 163, 187)`.
         Mutants:
         `--file apps/web/src/components/page/flow/FlowStepper.tsx --find 'backgroundColor: STEPPER_VEIL,' --replace 'backgroundColor: "rgba(255, 255, 255, 0.08)",' --test apps/web/src/components/page/flow/FlowHeader.test.tsx`;
         `--file apps/web/src/components/page/flow/FlowStepper.tsx --find 'color: state === "locked" ? FLOW_COLORS.fieldLineHover : FLOW_COLORS.white,' --replace 'opacity: state === "locked" ? 0.55 : 1,' --test apps/web/src/components/page/flow/FlowHeader.test.tsx`.
- [x] 3.4 `FlowStepper.tsx`: Decision 3. `flow.json` (es, en): Decision 6.

## 4. "Análisis" resumes the last page

Files: apps/web/src/components/reusable/Header/MainNavigation.tsx, apps/web/src/components/reusable/Header/MainNavigation.test.tsx

- [x] 4.1 `MainNavigation.test.tsx`:
      a) fix tripwire (red pre-change: `/territorial-analysis`): with analysis results and
         `lastFlowPath: "/report-generation"`, "Análisis" links to `/report-generation`. Mutant:
         `--file apps/web/src/components/reusable/Header/MainNavigation.tsx --find 'resumePath(lastFlowPath, {' --replace 'resumePath(null, {' --test apps/web/src/components/reusable/Header/MainNavigation.test.tsx`.
      b) regression guard: with `lastFlowPath: "/report-generation"` and no results, "Análisis"
         links to `/polygons-validation/upload-data`; the existing resume cases (`:56-75`) stay
         green. Mutant: the `'"/report-generation": flags.hasAnalysis,'` mutant of task 1.1 c,
         run with `--test apps/web/src/components/reusable/Header/MainNavigation.test.tsx`.
- [x] 4.2 `MainNavigation.tsx`: `useAnalysisPath` per Decision 4.

## 5. Manual check (handed to the orchestrator)

Files: (none expected)

- [x] 5.1 With `pnpm dev`, the orchestrator scrolls the validation results to the bottom and
      presses the footer's button: the layers page opens with the stepper in full. On the report
      it opens Metodología and presses "Análisis": the report opens. It records the result in the
      PR. The coder ticks this once the hand-off is in its report.

## 6. Check

- [ ] 6.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass.
- [x] 6.2 `openspec validate ux2-18-stepper-and-navigation --strict` passes.
