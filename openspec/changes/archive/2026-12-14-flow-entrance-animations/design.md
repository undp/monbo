## Context

Start page (`src/components/page/landing/`):

- `entrance.ts:12-16`: `entrance(delay)` returns `opacity: 0`, `animation: ${rise} .5s ease ${delay}s
  forwards` and, under `prefers-reduced-motion: reduce`, `opacity: 1; animation: none`. The base
  `opacity: 0` is what keeps a card invisible whenever the animation hasn't started.
- `LandingSteps.tsx:122-125`: the grid applies `"& > article": entrance(0)` and overrides
  `animationDelay` per card (`.1s`, `.35s`, `.6s`).
- `LandingSteps.tsx:141, 204`: `<StepArrow delay={0.28} />` and `<StepArrow delay={0.53} />`;
  `StepArrow.tsx:20` spreads `entrance(delay)`.
- `LandingPageContent.test.tsx:76-88` pins that changing the country keeps the same card DOM node
  ("the entrance animation doesn't replay").

Flow stepper (`src/components/page/flow/`):

- `FlowStepper.tsx:21-22`: `STAGE_DELAYS = [0.05, 0.35, 0.65]`, `BAR_DELAYS = [0.25, 0.55]`.
- `FlowStepper.tsx:85-86`: each bar `animation: ${fill} 0.5s ease ${delay}s both`, none under
  `REDUCED_MOTION`.
- `FlowStepper.tsx:189-190`: each stage `<li>` `animation: ${rise} 0.45s ease
  ${STAGE_DELAYS[index]}s both`, none under `REDUCED_MOTION`.
- `flowStyles.ts:89-100`: the `rise` and `fill` keyframes and `REDUCED_MOTION`.

Tests read emotion's injected CSS when jsdom can't compute it: `FlowDataTable.test.tsx:156-181`
collects the rules of an element's `css-*` class from the `<style>` tags.

## Goals / Non-Goals

**Goals:** both entrances run on CSS alone, never hide content in the base style, and end within
400 ms of first paint; reduced motion still disables them.

**Non-Goals:** server rendering (next change), new animations, layout changes.

## Decisions

### 1. Keyframes with `both` fill, no base opacity

`entrance(delay)` returns only `animation: ${rise} ${ENTRANCE_SECONDS}s ease-out ${delay}s both`
and `"@media (prefers-reduced-motion: reduce)": { animation: "none" }`. With `both`, the `from`
keyframe (opacity 0) applies only while the animation is pending (at most 0.12 s); if animations
don't run at all, the card is fully visible. **Rejected:** keeping `forwards` plus base
`opacity: 0` (the reviewer's H1 cause); a JS-driven entrance (needs hydration, the problem itself).

### 2. Timings as named constants

`entrance.ts` exports `ENTRANCE_SECONDS = 0.25` and
`ENTRANCE_DELAYS = { cards: [0, 0.06, 0.12], arrows: [0.03, 0.09] } as const`. `LandingSteps`
applies `entrance(ENTRANCE_DELAYS.cards[n])` per `nth-of-type` instead of `entrance(0)` plus
`animationDelay` overrides, and passes `ENTRANCE_DELAYS.arrows[0|1]` to the arrows. Last card:
0.12 + 0.25 = 0.37 s.

`flowStyles.ts` exports `STEPPER_ENTRANCE = { seconds: 0.25, stageDelays: [0, 0.06, 0.12],
barDelays: [0.03, 0.09] } as const`; `FlowStepper` drops `STAGE_DELAYS`/`BAR_DELAYS` and uses it
for both the `rise` of each stage and the `fill` of each bar, `ease-out`. Last stage: 0.37 s.
**Rejected:** a shared helper for both surfaces: their keyframes differ (14 px vs 6 px rise, plus
the bar's `scaleX`), so only the budget is common, and each test pins its own.

### 3. Tests read the constants and the injected CSS

Pure tests pin the constants (no base opacity, every element done under 0.4 s); a rendered test
per surface parses the `animation` declarations emotion injected for the cards' grid and the
stepper's items, so a hard-coded delay that bypasses the constants is caught. A small shared helper
`src/test/injectedRules.ts` (`rulesOf(element)`, the same logic as `FlowDataTable.test.tsx:163-171`)
serves both.

## Data shape / API contract / cross-stack wiring

N/A: CSS timings in two web components; no route, model or env var.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `src/components/page/landing/entrance.ts` | Removing the base opacity without `both` makes the cards flash visible, vanish, then rise | `entrance.ts:12-16` |
| `src/components/page/landing/LandingSteps.tsx` | The steps are memoized and must not re-render (or replay the entrance) on a country change | `LandingPageContent.test.tsx:76-88`; spec `landing-page` "Changing the country leaves the steps alone" |
| `src/components/page/landing/StepArrow.tsx` | No known hazard (presentational, `aria-hidden`) | `StepArrow.tsx:11-24` |
| `src/components/page/flow/FlowStepper.tsx` | Last restyled in #208 (0723bce3); its states and labels are pinned by `FlowHeader.test.tsx` | `FlowHeader.test.tsx:44-70` |
| `src/components/page/flow/flowStyles.ts` | Shared by every flow surface; only additions here | `flowStyles.ts:89-100` |
| `src/test/injectedRules.ts` (new) | jsdom skips media rules in `getComputedStyle`; the helper must read raw `<style>` text | `FlowDataTable.test.tsx:160-171` |

## Risks / Trade-offs

- [A 0.25 s rise is subtler than today's] → it's the reviewer's budget (< 400 ms in total).

## Signal tracing

N/A: no signal is introduced.
