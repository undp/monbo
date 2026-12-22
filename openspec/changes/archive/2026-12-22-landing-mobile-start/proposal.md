## Why

On the start page the country pills and "Empezar" come after the three step cards. On a 375 px phone "Empezar" sits at y = 1458 of a 1578 px page, and on a 768×1024 tablet at y = 1100, below the first screen, because the cards stack in one column up to 900 px and leave half of each card empty (design review of 10 Dec 2026, items H3 and H4; measured on `dev`, 22 Dec 2026). The text links "Cómo funciona", the card links and "¿Tu país no está? Escríbenos" are 18 to 21 px tall, under WCAG 2.2's 24 px target (item H10).

## What Changes

- Below 900 px the start bar (country pills and "Empezar") is shown right after the hero, before the step cards. From 900 px up nothing moves.
- From 600 px the step cards sit in three columns with the arrows between them; below 600 px they stay stacked.
- The start page's text links get a touch target at least 24 px tall, with their text size unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-page`: the phone and tablet layout puts the start bar first and the cards in columns from 600 px; text links have a 24 px target.

## Impact

- `apps/web/src/components/page/landing/LandingPageContent.tsx`, `LandingSteps.tsx`, `StepArrow.tsx`, `StepCard.tsx`, `LandingHero.tsx`, `LandingStart.tsx` and tests.
- The start page stays server-rendered: CSS only.
- No API, contract or environment change.
