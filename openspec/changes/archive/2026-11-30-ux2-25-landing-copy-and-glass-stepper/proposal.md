## Why

Reviewing PR #208 before closing it, the user asked for three last touches: the start page's
storage badge should promise more than polygons ("No guardamos tus datos"), the third step card
should not name the regulation ("Para presentar en tu proceso de debida diligencia."), and the
flow stepper should go back to its earlier glass look over the forest image instead of the opaque
navy veil that ux2-18 introduced for MB-53.

## What Changes

- Start page badge: "No guardamos tus polígonos" → "No guardamos tus datos" (en: "We don't keep
  your polygons" → "We don't keep your data").
- Third step card description: "Para presentar en tu proceso de debida diligencia (EUDR)." →
  "Para presentar en tu proceso de debida diligencia." (en: "Ready for your due diligence
  process (EUDR)." → "Ready for your due diligence process.").
- Flow stepper: back to the glass panel it had before ux2-18 — translucent white background
  (`rgba(255, 255, 255, 0.08)`) with `backdrop-filter: blur(6px)` and the same hairline border;
  the locked stage name dimmed with opacity 0.55 and the state lines with opacity 0.7, as before.
  This reverts the MB-53 part of ux2-18 by the user's decision.

## Non-goals

- The bars' fill rule (MB-03, ux2-18) stays: a bar fills only when the stage before it is done.
- The stepper's font sizes stay on the type scale (ux2-06); only background, blur and text
  colour/opacity go back.
- No other start page copy changes; "EUDR" stays wherever else it appears.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-page`: the hero's storage badge text.
- `analysis-flow-stages`: the stepper is a glass panel; the "solid veil" requirement is removed.

## Impact

`apps/web` only: `locales/{es,en}/home.json`, `components/page/flow/FlowStepper.tsx` and the
tests that pin those texts and styles. No API, contract or data change.
