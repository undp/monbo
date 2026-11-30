## Context

- Badge and card texts live in `apps/web/src/locales/es/home.json:18` (`noStorage`) and `:40`
  (third card `description`), with their English pair in `locales/en/home.json:18` and `:40`.
  `LandingPageContent.test.tsx:34` pins the badge text.
- The stepper's look changed in ux2-18 (commit 5293d5d): `FlowStepper.tsx` replaced
  `backgroundColor: "rgba(255, 255, 255, 0.08)"` + `backdropFilter: "blur(6px)"` with
  `STEPPER_VEIL = FLOW_COLORS.ink`, and replaced `opacity: state === "locked" ? 0.55 : 1` (stage
  name) and `opacity: 0.7` (state line) with solid colours (`FLOW_COLORS.fieldLineHover`,
  `FLOW_COLORS.line`). `FlowHeader.test.tsx:77-89` pins the solid veil.
- `openspec/specs/analysis-flow-stages/spec.md:296-307` holds "The stepper's texts sit on a solid
  veil"; `openspec/specs/landing-page/spec.md:39-52` holds "Hero stresses free access" with the
  badge text.

## Decisions

- Restore exactly the pre-ux2-18 values (from `git show 55532e5:apps/web/src/components/page/flow/FlowStepper.tsx`):
  background `rgba(255, 255, 255, 0.08)`, `backdropFilter: "blur(6px)"`, border unchanged
  (`1px solid rgba(255, 255, 255, 0.14)`), locked stage name `opacity: 0.55`, state line
  `opacity: 0.7`, text colour inherited white. Drop `STEPPER_VEIL`.
- Keep ux2-06's font sizes (14 / 12) and ux2-18's bar fill rule.
- The MB-53 contrast concern is accepted by the user: the glass is the product's look.

## Alternatives rejected

- A darker glass (e.g. `rgba(11, 37, 69, 0.5)` + blur) to keep some contrast: not what the user
  asked for (the screenshot is the earlier glass).

## API contract / data / cross-stack

N/A — copy and styles in the web only.

## Hazards (per touched file)

- `locales/es/home.json`, `locales/en/home.json`: the locale parity and used-keys tests
  (`src/locales/*.test.ts`) — keys are unchanged, only values; no hazard beyond keeping both.
- `FlowStepper.tsx`: jsdom may not expose `backdrop-filter` through `getComputedStyle`; the test
  may need to read the injected CSS rules (pattern already used in `FlowDataTable.test.tsx`).
  Reduced-motion and the staggered entrance (`rise`, `fill`) must stay untouched.
- `FlowHeader.test.tsx`: the solid-veil case is replaced, not deleted silently.
- `LandingPageContent.test.tsx`: pins the badge text.

## Signals

N/A — no marker or state read by another stage.
