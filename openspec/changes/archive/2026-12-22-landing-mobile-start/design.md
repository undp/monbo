## Context

All paths below are under `apps/web/src/`.

- `components/page/landing/LandingPageContent.tsx:47-59` renders `LandingSteps` and then `LandingStart` inside a block box that overlaps the hero from `md` (`margin: { xs: "0 auto", md: "-92px auto 0" }`, `LandingPageContent.tsx:53`).
- `components/page/landing/LandingSteps.tsx:117-126` lays the cards out with `gridTemplateColumns: { xs: "1fr", md: "1fr auto 1fr auto 1fr" }`; `StepArrow.tsx:16-19` turns the arrow down below `md`.
- The step title is a button whose `::after` covers the whole card (`StepCard.tsx:129-145`), so its target is the card and needs no change. The small targets are the card link (`linkSx`, `StepCard.tsx:47-58`), "Cómo funciona" (`LandingHero.tsx:180-190`) and the contact link (`LandingStart.tsx:107-116`).
- The page is server-rendered and its cards rise in CSS within 400 ms (spec `landing-page`, "The step cards rise in under 400 ms, in CSS only" and "The start page comes from the server").

## Goals / Non-Goals

**Goals:**
- "Empezar" within the first screen on a 768×1024 tablet and within about one screen of scrolling on a 375×812 phone.
- 24 px targets for the start page's text links.

**Non-Goals:**
- No change from 900 px up.
- No change to the hero's pills or texts (item H7 is out of scope), nor to "Áreas protegidas" on the card (item AT6).

## Decisions

1. **CSS `order`.** The wrapper becomes `display: flex; flexDirection: column` and `LandingStart` gets `order: { xs: -1, md: 0 }` with a bottom margin below `md`. The DOM order (steps, then start) stays, so desktop keyboard and screen-reader order is unchanged. Alternative rejected: moving `LandingStart` first in the DOM; it changes the desktop reading order, where the visual order would stay steps-first.
2. **Three columns from `sm`.** `LandingSteps` uses `sm: "1fr auto 1fr auto 1fr"` instead of `md`; `StepArrow` switches its sizes and rotation at `sm`.
3. **Targets.** Each of the three links gets `display: "inline-flex"`, `alignItems: "center"` and `minHeight: 24`, without changing `fontSize`.

API contract: N/A, web only. Data shape: N/A. Cross-stack wiring: N/A.

## Risks / Trade-offs

- [Visual order differs from DOM order on phones and tablets] → A keyboard or screen-reader user meets the steps before the start bar, the order the page had before this change; sighted touch users get "Empezar" first. Accepted.
- [Three columns at 600 px are about 170 px wide] → The cards' chips wrap; the 1366×768 check is unaffected.

## Hazards (Step 2b)

- `components/page/landing/LandingPageContent.tsx`: the 100svh column with the hero taking the spare height (#158) and the country prompt modals (#290, #307).
- `components/page/landing/LandingSteps.tsx`: entrance delays per card via `nth-of-type` (`LandingSteps.tsx:121-123`, #280); the grid change must keep the `article` order.
- `components/page/landing/StepArrow.tsx`: no known hazard beyond the breakpoint.
- `components/page/landing/StepCard.tsx`: the card-wide `::after` target and the visually-hidden step number (`StepCard.tsx:126`); only `linkSx` changes. Also touched by `mobile-flow-chrome` (visually-hidden helper moved).
- `components/page/landing/LandingHero.tsx`, `LandingStart.tsx`: only the link styles change.

## Signal tracing

N/A: the change introduces no signal between stages.
