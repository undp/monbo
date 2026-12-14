## Why

The design review measured the start page's step cards appearing 3.4 to 4.2 s after load
(still invisible at 6 s on a tablet, item H1), and the flow's stepper showing an empty glass box
for about a second when a stage page opens (item A1). Part of it is the entrance itself: the cards
start at `opacity: 0` in their base style and rise for 0.5 s after delays of up to 0.6 s
(`components/page/landing/entrance.ts:12-16`, `LandingSteps.tsx:122-125`), and the stepper's stages
rise for 0.45 s after delays of up to 0.65 s, with bars filling for 0.5 s
(`components/page/flow/FlowStepper.tsx:21-22, 85, 189`). Total: about 1.1 s each, on top of the
hydration wait that `render-landing-and-flow-header-on-server` removes.

## What Changes

- The start page's step cards and arrows rise in CSS only, with no `opacity: 0` in their base
  style, and every one of them ends within 400 ms of the page's first paint (0.25 s rise, delays
  0 to 0.12 s).
- The stepper's stages and bars do the same: 0.25 s each, delays 0 to 0.12 s, every one done under
  400 ms.
- Reduced motion keeps skipping both animations.
- The timings live in named constants (`ENTRANCE_SECONDS`, `ENTRANCE_DELAYS`,
  `STEPPER_ENTRANCE`) that the tests pin.

## Non-goals

- Rendering the start page and the flow header on the server: that is
  `render-landing-and-flow-header-on-server`.
- Any other animation (the drawing modal's, the report's progress).
- Changing what the cards or the stepper show.
- `docs/` (the documenter updates it over the batch).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `landing-page`: the step cards' entrance is CSS only, never hidden in its base style, and done
  under 400 ms.
- `analysis-flow-stages`: the stepper's entrance is done under 400 ms.

## Impact

- Web only: `src/components/page/landing/{entrance.ts,LandingSteps.tsx,StepArrow.tsx}`,
  `src/components/page/flow/{FlowStepper.tsx,flowStyles.ts}` and their tests.
- No API, contract, i18n or numeric change.
