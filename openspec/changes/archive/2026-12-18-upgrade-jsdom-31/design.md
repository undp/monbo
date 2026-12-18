## Context

jsdom 31 ships a newer CSS engine. The 17 failures of #114, reproduced on top of `dev` (4f5c1d35) with jsdom 31.3.0, have three causes:

- `getComputedStyle().outline` substitutes CSS variables. The ring is defined as ``3px solid var(--monbo-focus-ring, #0d64a0)`` (`apps/web/src/config/focusRing.ts:4`); jsdom 31 returns `3px solid rgb(13, 100, 160)`. The test pins the unresolved text (`apps/web/src/config/focusRing.test.tsx:31`).
- `clip: "rect(0 0 0 0)"` (`apps/web/src/components/page/documentation/LayerLimitsSection.tsx:33`) computes to `rect(0px 0px 0px 0px)`, not `rect(0px)` (`MethodologyDocument.test.tsx:533`).
- `CSSMediaRule.conditionText` is `(min-width: 0px)`, with a space; the test filters on `"(min-width:0px)"` (`MapView.test.tsx:423`), finds no rule and gets `[]`.

`ManualFarmModal.test.tsx` failed once in a full run and passed on its own: it is a slow test (4.8 s), not a jsdom 31 failure.

## Goals / Non-Goals

**Goals:** jsdom 31 with a green suite, and tests that keep checking the same behaviour.

**Non-Goals:** changing a style or component; making the tests pass on both jsdom 30 and 31.

## Decisions

- **Assert the resolved value.** The ring tests compare against `3px solid rgb(13, 100, 160)`, what a browser reports. Alternative rejected: reading the CSS text of the rule, which already has its own test (`focusRing.test.tsx:161`, the global styles) and wouldn't check what the control actually draws.
- **Keep the variable covered.** Losing the `var(` text from the computed style would leave the dark-surface colour unchecked in this file. A new test renders a `Button` inside a box with `FOCUS_RING_ON_DARK` (`focusRing.ts:11`) and expects `3px solid rgb(255, 255, 255)`. The rings of the real dark surfaces stay covered by their own tests (`FlowHeader.test.tsx:104`, `HeaderBar.test.tsx:17`), which read the variable.
- **Normalize `conditionText`** by removing whitespace before comparing, instead of pinning the new spacing, so the filter doesn't depend on the serializer.
- **`clip`**: compare with `rect(0px 0px 0px 0px)`.

## Hazards

- `apps/web/package.json`, `apps/web/pnpm-lock.yaml`: local pnpm 10.26.1 drops the lockfile's `libc:` lines when it re-resolves (seen in #296). Restore them so the diff is only jsdom's.
- `apps/web/src/config/focusRing.test.tsx`: it also guards that no component defines its own outline (`focusRing.test.tsx:228`); don't touch those tests.
- `apps/web/src/components/page/territorialAnalysis/MapView.test.tsx`: the comment at line 418 explains why it reads the base rule; keep it.
- `apps/web/src/components/page/documentation/MethodologyDocument.test.tsx`: no known hazard.
- `CHANGELOG.md`: entries go under `[Unreleased]`, which holds only a `### Security` section today.

## Signal tracing

N/A: the change introduces no signal.

## Data shape, API contract, cross-stack wiring

N/A: tests and a dev dependency only.

## Risks / Trade-offs

- [jsdom doesn't inherit a custom property set on an ancestor] → the dark-surface test can't pass; the coder reports `PLAN CONFLICT:` instead of weakening it.
