Group 1 (the guard) and group 2 (the sweep) are disjoint in files. Group 2's edits are what turn
group 1's new cases green. Run mutants from the repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`. Each
`--find` literal is the code after this change. `ux2-01` wrote the guard, so its names
(`SWEPT_PATHS`, the scanner) are what that change actually wrote. If they differ from the ones
here, use the equivalent single-site edit and record it in your report. Every size comes from
design.md's table and Decision 1. No other line changes.

## 1. The guard covers the flow's shell and reads `font:` shorthands

Files: apps/web/src/config/typeScale.test.ts, apps/web/src/test/typeScaleScan.ts, apps/web/src/test/typeScaleScan.test.ts

- [x] 1.1 Fix tripwire, written first and observed red before group 2. In `typeScale.test.ts`:
  - append `"components/page/flow"`, `"components/reusable/Header"`, `"components/reusable/Modals"`
    and `"context"` to `SWEPT_PATHS`;
  - extend the scanner (`offendingFontSizes` in `apps/web/src/test/typeScaleScan.ts`, written by
    `ux2-01`) so the `<N>px` inside every `font:` string literal counts as a size (design.md,
    Decision 3).

  It is red pre-sweep, and its failure lists the lines of design.md's table, including
  `HeaderBrand.tsx:46 10`. Mutant (post-change, it re-introduces one off-scale size):
  `--file apps/web/src/components/page/flow/FlowPageHead.tsx --find 'fontSize: 28,' --replace 'fontSize: 32,' --test apps/web/src/config/typeScale.test.ts`.
- [x] 1.2 Fix tripwire for the shorthand reading. A unit case in
  `apps/web/src/test/typeScaleScan.test.ts` feeds `offendingFontSizes` the string
  `font: "800 10px/1.05 var(--font-heading)"` and expects one off-scale size, 10. Mutant
  (post-change, through the guard):
  `--file apps/web/src/components/reusable/Header/HeaderBrand.tsx --find 'font: "800 12px/1.05' --replace 'font: "800 10px/1.05' --test apps/web/src/config/typeScale.test.ts`.

## 2. Sweep the flow's shell onto the scale

Files: apps/web/src/components/page/flow/FlowHeader.tsx, apps/web/src/components/page/flow/flowTable.ts, apps/web/src/components/page/flow/FlowSection.tsx, apps/web/src/components/page/flow/FarmTypeLabel.tsx, apps/web/src/components/page/flow/FlowDataTable.tsx, apps/web/src/components/page/flow/FlowStepper.tsx, apps/web/src/components/page/flow/FlowPageHead.tsx, apps/web/src/components/reusable/Header/HeaderBrand.tsx, apps/web/src/components/reusable/Modals/ActionModal.tsx, apps/web/src/components/reusable/Modals/ModalHeader.tsx

- [x] 2.1 `FlowHeader.tsx:52` 13 → 14.
- [x] 2.2 `flowTable.ts:21` 11.5 → 12, and `:63` 13.5 → 14.
- [x] 2.3 `FlowSection.tsx:50` 18 → 20, and `:62` 13.5 → 14.
- [x] 2.4 `FarmTypeLabel.tsx:24` 17 → 16.
- [x] 2.5 `FlowDataTable.tsx:210` and `:213` 18 → 20.
- [x] 2.6 `FlowStepper.tsx:40` and `:151` 15 → 14.
- [x] 2.7 `FlowPageHead.tsx:39` `{ xs: 26, md: 32 }` → `28`, and `:55` 15 → 14.
- [x] 2.8 `HeaderBrand.tsx:46` `font: "800 10px/1.05 …"` → `font: "800 12px/1.05 …"`.
- [x] 2.9 `ActionModal.tsx:41` 15 → 14, and `ModalHeader.tsx:92` 13.5 → 14.
- [x] 2.10 If `components/page/flow/StepFooter.tsx` (from `ux2-02`) or any other file under the
  four paths still fails the guard, move its values with Decision 1's rule and list each one in your
  report.
- [x] 2.11 Regression guard: every existing test under `components/page/flow/`,
  `components/reusable/` and `context/` stays green unchanged. None of them asserts a size: a
  `grep -rnE "font-?[sS]ize|fontSize|font:"` over `*.test.ts(x)` returns nothing. Mutant (it
  proves the guard, not those tests, catches a size):
  `--file apps/web/src/components/reusable/Modals/ModalHeader.tsx --find 'fontSize: 14, lineHeight: 1.45' --replace 'fontSize: 13.5, lineHeight: 1.45' --test apps/web/src/config/typeScale.test.ts`.

## 3. Manual check (handed to the orchestrator)

Files: (none expected)

- [x] 3.1 jsdom has no layout. After this change's commit, the orchestrator opens `pnpm dev` at
  1366×768 and at 390×844. It checks:
  - the flow header and stepper on stages 1–3 (no new wrap in the band row);
  - a stage page title (`FlowPageHead`) on the phone, at most two lines;
  - a results table's headers and funnels;
  - the app header's brand mark (no overflow of the 64 px header);
  - a confirmation modal ("Cambiar país").

  It records the result in the PR. The coder ticks this once the hand-off is in its report. A
  failure comes back as a review-round fix.

## 4. Check

Files: (none expected)

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass.
- [x] 4.2 `openspec validate ux2-06-type-scale-flow-shell --strict` passes.
