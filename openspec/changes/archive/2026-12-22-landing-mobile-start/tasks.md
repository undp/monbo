## 1. Start bar first and cards in columns

Globs: apps/web/src/components/page/landing/LandingPageContent.tsx, apps/web/src/components/page/landing/LandingSteps.tsx, apps/web/src/components/page/landing/StepArrow.tsx, apps/web/src/components/page/landing/LandingPageContent.test.tsx

- [x] 1.1 Wrapper as a flex column; `LandingStart` with `order: { xs: -1, md: 0 }` and a bottom margin below `md`.
- [x] 1.2 `LandingSteps` grid and `StepArrow` switch at `sm` instead of `md`.
- [x] 1.3 Test `LandingPageContent.test.tsx` (regression guard): the DOM order is steps, then start bar (desktop reading order kept). Mutant: swap the two elements in `LandingPageContent.tsx` (`--find "<LandingSteps onOpenStage={openStage} />\n        <LandingStart onStart={start} />" --replace "<LandingStart onStart={start} />\n        <LandingSteps onOpenStage={openStage} />"`).
- [ ] 1.4 Manual (jsdom has no layout): at 375×812 the start bar follows the hero and "Empezar" starts within the first 1000 px; at 768×1024 "Empezar" is visible without scrolling and the cards are side by side; at 1366×768 the page looks as before. Record in the PR.

## 2. Link targets

Globs: apps/web/src/components/page/landing/StepCard.tsx, apps/web/src/components/page/landing/LandingHero.tsx, apps/web/src/components/page/landing/LandingStart.tsx, apps/web/src/components/page/landing/LandingStart.test.tsx

- [x] 2.1 `linkSx`, the "Cómo funciona" link and the contact link get `display: "inline-flex"`, `alignItems: "center"`, `minHeight: 24`.
- [x] 2.2 Test `LandingStart.test.tsx` (fix tripwire): the contact link's style has `min-height: 24px`. Mutant: `--find "minHeight: 24" --replace "minHeight: 0"` in `LandingStart.tsx`.
- [ ] 2.3 Manual: at 375 px each of the three links measures at least 24 px tall.
