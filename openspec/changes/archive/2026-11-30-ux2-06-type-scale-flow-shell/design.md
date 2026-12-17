## Context

`ux2-01-design-tokens` lands first and adds:
- `apps/web/src/config/typeScale.ts`, with `TYPE_SCALE = [12, 14, 16, 20, 28, 42]` and
  `FONT_SIZE`;
- the theme's typography variants pinned to the scale;
- the guard test `apps/web/src/config/typeScale.test.ts`. It scans the `*.ts`/`*.tsx` files (not
  `*.test.*`) under the src-relative paths of `SWEPT_PATHS`, which starts as `["config"]`. It
  fails listing `file:line value` for every `fontSize:` value off the scale, whether that value is
  a number, an `"Npx"` string, or any number inside a responsive `{ xs, md }` object.

The six sweep changes (`ux2-06` … `ux2-11`) each move one area onto the scale and append its paths
to `SWEPT_PATHS`. `ux2-11` then makes the guard cover all of `src` except the PDF report.

The sizes this change touches today (opened in this run):

| File | Line | Today | After |
|---|---|---|---|
| `components/page/flow/FlowHeader.tsx` | 52 | 13 | 14 |
| `components/page/flow/flowTable.ts` | 21 (th) | 11.5 | 12 |
| `components/page/flow/flowTable.ts` | 63 (compact td) | 13.5 | 14 |
| `components/page/flow/FlowSection.tsx` | 50 (h2) | 18 | 20 |
| `components/page/flow/FlowSection.tsx` | 62 (subtitle) | 13.5 | 14 |
| `components/page/flow/FarmTypeLabel.tsx` | 24 (icon) | 17 | 16 |
| `components/page/flow/FlowDataTable.tsx` | 210, 213 (filter icons) | 18 | 20 |
| `components/page/flow/FlowStepper.tsx` | 40 (stage dot), 151 (stage name) | 15 | 14 |
| `components/page/flow/FlowPageHead.tsx` | 39 (h1) | `{ xs: 26, md: 32 }` | 28 |
| `components/page/flow/FlowPageHead.tsx` | 55 (subtitle) | 15 | 14 |
| `components/reusable/Header/HeaderBrand.tsx` | 46 (`font:` shorthand) | `800 10px/1.05` | `800 12px/1.05` |
| `components/reusable/Modals/ActionModal.tsx` | 41 | 15 | 14 |
| `components/reusable/Modals/ModalHeader.tsx` | 92 | 13.5 | 14 |

These are already on the scale and need no edit:
- `flow/PageEyebrow.tsx:10` (12);
- `flow/SummaryStat.tsx:16,22` (14, 16);
- `flow/FlowHeader.tsx:57,84` (16);
- `flow/flowTable.ts:33` (14);
- `flow/FlowStepper.tsx:62,160` (20, 12);
- `reusable/Header/MainNavigation.tsx:120` (14);
- `reusable/Modals/ModalHeader.tsx:79` (20);
- `context/SnackbarContext.tsx:170` (14).

`flow/NextStageBar.tsx` and `flow/FlowBottomBar.tsx` are not swept: `ux2-04` and `ux2-05` delete
them before this change runs. `flow/StepFooter.tsx` (added by `ux2-02`) falls under the guard from
here on.

## Goals / Non-Goals

**Goals:**
- Every size literal in the four paths is on the scale, and the guard keeps it there.
- The guard also reads `font:` shorthand sizes, which `fontSize:` scanning misses.

**Non-Goals:**
- The PDF report (`utils/report/**`). It uses react-pdf's own A4 point scale, and its pagination is
  audit evidence.
- Other areas (`ux2-07` … `ux2-11`).
- Line heights, weights, letter spacing and uppercase.

## Decisions

1. **One rounding rule for the whole batch.** Each value moves by band:

   | Values | Size |
   |---|---|
   | ≤ 12.5 | 12 |
   | 13 – 15 | 14 |
   | 16 – 17 | 16 |
   | 18 – 20 | 20 |
   | 24 – 34 | 28 |
   | ≥ 36 | 42 |

   A responsive object maps each breakpoint by the same rule and collapses to a plain number when
   every breakpoint lands on the same size, as `FlowPageHead`'s h1 does (26 → 28, 32 → 28).
   - This refines the notes' "≥ 34 → 42" band: 34 is nearer 28 than 42. The only 34 in the app
     (the start page's phone headline) would otherwise grow on the smallest screens.
   - The start page has one documented exception, in `ux2-07`.
   - Rejected: "nearest value, ties up". 15 would go to 16 and the many 15 px body texts would
     grow.
2. **Literals stay literals.** The sweep writes scale values, not `FONT_SIZE.*` references. The
   guard already enforces membership, so tokens would add an import to some 80 files and churn every
   line without a further guarantee. New code may use `FONT_SIZE`.
   - Rejected: tokens everywhere (bigger diff, same check).
3. **The guard reads `font:` shorthands.** `HeaderBrand.tsx:46` (and, later, the start page and
   documentation) set their size inside a `font: "<weight> <N>px/<line-height> <family>"` string,
   which a `fontSize:` scan never sees. The guard's scanner SHALL also take the `<N>px` of every
   `font:` string literal as a size.
   - Rejected: rewriting those shorthands into `fontSize` plus `lineHeight` (a bigger, riskier
     edit for the same result).
4. **Icon glyphs follow the scale.** An `sx={{ fontSize }}` on an icon is a size like any other
   (`FarmTypeLabel` 17 → 16, `FlowDataTable`'s funnels 18 → 20). Decorative illustrations bigger
   than 42 use `width`/`height` instead; there are none in this change's paths.

API contract: N/A, web-only styling. Data shape: N/A. Cross-stack wiring: N/A.
Signal tracing: N/A. The change emits no marker, label, verdict or state for any stage to act on.
The guard's failure is an ordinary test failure.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `flow/FlowHeader.tsx` | The band row's text goes 13 → 14 and may wrap on a phone, next to "Cambiar país" and the test-environment notice. | `git log`: #147, #133; `FlowHeader.tsx:52` |
| `flow/flowTable.ts` | `FLOW_TABLE_SX` is shared by both results tables and the validation modals. A larger header (11.5 → 12) widens the `nowrap` uppercase headers, which already cut "Superficie superpuesta" in the overlap modal (MB-32, fixed in `ux2-14`). | #159, #148, #147; `flowTable.ts:18-30` |
| `flow/FlowSection.tsx` | Section titles grow 18 → 20, so long titles may wrap beside the `action` slot. | #161, #148 |
| `flow/FarmTypeLabel.tsx` | None known (icon 17 → 16). | #147 |
| `flow/FlowDataTable.tsx` | The funnel icons sit in a small `IconButton` with padding 0.25 (`:206`). 20 px makes the header row taller. Iteration 1's virtualization measures rows, so that is fine, but the header click targets change (MB-55, `ux2-12`). PR #208 review r1/r2 touched filter semantics only. | 55532e5, 0951429 |
| `flow/FlowStepper.tsx` | The stage dot's number (`:40`) and name (`:151`) shrink 15 → 14. No known hazard. `ux2-18` rewrites the bar fill later. | #149, #148, #144 |
| `flow/FlowPageHead.tsx` | The h1 shrinks on wide screens (32 → 28) and grows on phones (26 → 28). Long Spanish titles ("Resultados del análisis territorial") may take two lines on a 390 px screen. | #151, #147 |
| `reusable/Header/HeaderBrand.tsx` | The two-line brand mark (`:46-57`) grows 10 → 12 px inside a 64 px header, with padding `4px 5px`. It may widen the brand block. | #134 |
| `reusable/Modals/ActionModal.tsx` | None known (15 → 14). | #159, #54 |
| `reusable/Modals/ModalHeader.tsx` | None known (13.5 → 14). | #159 |
| `config/typeScale.test.ts` | Created by `ux2-01`. Its shape (names `SWEPT_PATHS`, the scanner) is that change's. This change only extends it, so the coder adapts the edit to the names `ux2-01` actually wrote. | `ux2-01` tasks |

## Risks / Trade-offs

- [Risk] jsdom has no layout, so no test sees a wrap or an overflow. → Mitigation: a manual check at
  1366×768 and 390×844, handed to the orchestrator (tasks.md, group 3).
- [Risk] `ux2-02`'s new `StepFooter.tsx` lands under `flow/` with an off-scale size. → Mitigation:
  the guard now covers `flow/`, so the coder moves it onto the scale in this change.
