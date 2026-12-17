Groups 1, 2 and 3 are mutually disjoint in files (group 2 imports what group 1 adds; group 3 only
reads the CSS variable by name). Tests are written first in each group. Mutant commands run from
the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`; each
`--find` literal is the code design.md prescribes. If the final code spells it differently, use the
equivalent single-site edit and record it in your report. Text sizes use the scale of `ux2-01`.

## 1. The StepFooter component (MB-01)

Files: apps/web/src/components/page/flow/StepFooter.tsx, apps/web/src/components/page/flow/StepFooter.test.tsx, apps/web/src/components/page/flow/flowLayoutSizes.ts, apps/web/src/locales/es/flow.json, apps/web/src/locales/en/flow.json

- [x] 1.1 Fix tripwire, written first and observed red (the component doesn't exist): in the new
      `StepFooter.test.tsx`, render `<StepFooter label="Avance" counters={<span>3 polígonos</span>}
      reason="Elige al menos una capa." primary={{ label: "Analizar", onClick, disabled: true }} />`.
      Assert: a `region` named "Avance" holds "3 polígonos" and the reason; the button "Analizar"
      is disabled and `toHaveAccessibleDescription("Elige al menos una capa.")`. Mutant
      (post-change):
      `--file apps/web/src/components/page/flow/StepFooter.tsx --find 'aria-describedby={action.disabled && reason ? REASON_ID : undefined}' --replace 'aria-describedby={undefined}' --test apps/web/src/components/page/flow/StepFooter.test.tsx`
      (adapt to the single site where actions get the description).
- [x] 1.2 Fix tripwire (same file): with `back`, `secondary` and `primary`, there are three
      buttons; exactly one has the class `MuiButton-contained` (the primary) and the secondary has
      `MuiButton-outlined`; pressing "Volver" calls `back.onClick`; with no `reason` no element has
      the id `step-footer-reason`. Mutant:
      `--file apps/web/src/components/page/flow/StepFooter.tsx --find 'variant="outlined"' --replace 'variant="contained"' --test apps/web/src/components/page/flow/StepFooter.test.tsx`.
- [x] 1.3 Fix tripwire (same file): the footer's computed `position` is `fixed` and `bottom` is
      `0px`; while mounted, `document.documentElement.style.getPropertyValue("--monbo-step-footer-height")`
      is `"72px"` (`STEP_FOOTER_HEIGHT`, jsdom measures 0); after `unmount()` it is `""`. Mutants:
      `--file apps/web/src/components/page/flow/StepFooter.tsx --find 'position: "fixed",' --replace 'position: "static",' --test apps/web/src/components/page/flow/StepFooter.test.tsx`
      and
      `--file apps/web/src/components/page/flow/StepFooter.tsx --find 'removeProperty(FOOTER_HEIGHT_VAR)' --replace 'getPropertyValue(FOOTER_HEIGHT_VAR)' --test apps/web/src/components/page/flow/StepFooter.test.tsx`.
- [x] 1.4 Add `STEP_FOOTER_HEIGHT = 72` to `flowLayoutSizes.ts` (the other constants stay).
- [x] 1.5 Create `StepFooter.tsx` as in design.md Decisions 1 and 2 (`REASON_ID =
      "step-footer-reason"`, `FOOTER_HEIGHT_VAR = "--monbo-step-footer-height"`, the measured height
      only when `ResizeObserver` exists and the measure is > 0).
- [x] 1.6 Add `stepFooter.label` and `stepFooter.back` to both `flow.json` files (Decision 4).

## 2. The page reserves the footer's height (MB-17)

Files: apps/web/src/components/page/flow/FlowPage.tsx, apps/web/src/components/page/flow/FlowPage.test.tsx

- [x] 2.1 Fix tripwire, written first and observed red: in `FlowPage.test.tsx`, the page's root
      bottom padding (base rule, jsdom applies no media query) contains
      `var(--monbo-step-footer-height, 0px)` (if jsdom drops the computed value, read the rule
      Emotion injected into `document.head`; design.md Risks). Red pre-change (12px). Mutant:
      `--file apps/web/src/components/page/flow/FlowPage.tsx --find 'xs: "calc(var(--monbo-step-footer-height, 0px) + 12px)"' --replace 'xs: 1.5' --test apps/web/src/components/page/flow/FlowPage.test.tsx`.
- [x] 2.2 Regression guard: the two existing width cases (`FlowPage.test.tsx:10-20`) stay
      unchanged and green. Mutant:
      `--file apps/web/src/components/page/flow/FlowPage.tsx --find 'maxWidth: wide ? "none" : FLOW_CONTENT_MAX_WIDTH,' --replace 'maxWidth: FLOW_CONTENT_MAX_WIDTH,' --test apps/web/src/components/page/flow/FlowPage.test.tsx`.
- [x] 2.3 Change `FlowPage`'s `paddingBottom` as in Decision 2; nothing else in the file moves.

## 3. Notices close, sit above the footer and are announced (MB-08, MB-56)

Files: apps/web/src/context/SnackbarContext.tsx, apps/web/src/context/SnackbarContext.test.tsx

- [x] 3.1 Fix tripwire, written first and observed red: with `vi.useFakeTimers()`, a success
      notice is `getByRole("status")`, and after `vi.advanceTimersByTime(6000)` (inside `act`) it is
      gone; an info notice behaves the same. Red pre-change (role `alert`, 15 s). Mutant:
      `--file apps/web/src/context/SnackbarContext.tsx --find 'export const NOTICE_AUTO_CLOSE_MS = 6000;' --replace 'export const NOTICE_AUTO_CLOSE_MS = 15000;' --test apps/web/src/context/SnackbarContext.test.tsx`.
- [x] 3.2 Fix tripwire (same file): a warning and an error are `role="alert"` and are still open
      after `vi.advanceTimersByTime(60000)`. Red pre-change (closed at 15 s). Mutant:
      `--file apps/web/src/context/SnackbarContext.tsx --find 'if (type !== "success" && type !== "info") return;' --replace '' --test apps/web/src/context/SnackbarContext.test.tsx`
      (adapt to the single site that skips the timer for alerts).
- [x] 3.3 Fix tripwire (same file): before any notice opens there is an element with
      `aria-live="polite"`, and the success notice renders inside it. Red pre-change. Mutant:
      `--file apps/web/src/context/SnackbarContext.tsx --find 'aria-live="polite"' --replace '' --test apps/web/src/context/SnackbarContext.test.tsx`.
- [x] 3.4 Fix tripwire (same file): the snackbar root's bottom (base rule) contains
      `var(--monbo-step-footer-height, 0px)` (same reading fallback as 2.1). Red pre-change. Mutant:
      `--file apps/web/src/context/SnackbarContext.tsx --find 'xs: "calc(var(--monbo-step-footer-height, 0px) + 8px)"' --replace 'xs: "8px"' --test apps/web/src/context/SnackbarContext.test.tsx`.
- [x] 3.5 Regression guard: the existing close-button case keeps passing once it looks for the
      notice by `getByRole("status")`. Mutant:
      `--file apps/web/src/context/SnackbarContext.tsx --find 'closeText={closeLabel}' --replace '' --test apps/web/src/context/SnackbarContext.test.tsx`.
- [x] 3.6 Implement design.md Decision 3 (roles, `NOTICE_AUTO_CLOSE_MS`, the cleared timer, the
      live region, the bottom offset). The notices' look stays as is.

## 4. Check

Files: (none)

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass
      (`src/locales/locales.test.ts` included).
- [x] 4.2 `openspec validate ux2-02-step-footer --strict` passes.
