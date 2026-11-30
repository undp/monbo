Group 1 (the guard) and group 2 (the sweep) are disjoint in files. Run mutants from the
repository root with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`. Each
`--find` literal is the code after this change. The guard's names are `ux2-01`'s. If they differ,
use the equivalent single-site edit and record it. Sizes come from design.md's table. No other line
changes.

## 1. The guard covers the start page and the shared components

Files: apps/web/src/config/typeScale.test.ts

- [x] 1.1 Fix tripwire, written first and observed red before group 2. Append
  `"components/reusable"` and `"components/page/landing"` to `SWEPT_PATHS`. Red pre-sweep: its
  failure lists, among others, `LandingHero.tsx:152 34`, `LandingHero.tsx:158 56` and
  `LandingStart.tsx:72 11`. Mutant (post-change):
  `--file apps/web/src/components/page/landing/StepArrow.tsx --find 'fontSize: 28' --replace 'fontSize: 26' --test apps/web/src/config/typeScale.test.ts`.

## 2. Sweep the start page and the shared components

Files: apps/web/src/components/reusable/DropZone.tsx, apps/web/src/components/reusable/CategoryChip.tsx, apps/web/src/components/reusable/LoadingScreen.tsx, apps/web/src/components/page/landing/StepArrow.tsx, apps/web/src/components/page/landing/LandingStart.tsx, apps/web/src/components/page/landing/LandingHero.tsx, apps/web/src/components/page/landing/LandingSteps.tsx, apps/web/src/components/page/landing/LandingTrust.tsx, apps/web/src/components/page/landing/StepCard.tsx

- [x] 2.1 `DropZone.tsx:131` 13 → 14. `CategoryChip.tsx:27` 12.5 → 12 and `:47` 13 → 14.
  `LoadingScreen.tsx:43` 15 → 14.
- [x] 2.2 `StepArrow.tsx:23` 26 → 28.
- [x] 2.3 `LandingStart.tsx:72` `font: "700 11px/1 …"` → `"700 12px/1 …"`, and `:123` 13 → 14.
- [x] 2.4 `LandingHero.tsx`:
  - `:114` 13 → 14;
  - `:152` `{ xs: 34, md: 42 }` → `{ xs: 28, md: 42 }`;
  - `:158` `[ROOMY_SCREEN]: { fontSize: 56, …` → `fontSize: 42`;
  - `:170` 18 → 16 (Decision 1; `:174` stays 20).
- [x] 2.5 `LandingSteps.tsx:66` 17 → 16, `:73` 13 → 14, `:136` 12.5 → 12, and `:155` 13 → 14.
- [x] 2.6 `LandingTrust.tsx:24` 13 → 14. `StepCard.tsx:48` 13 → 14 and `:117` 18 → 16
  (Decision 1).
- [x] 2.7 Regression guard, observed green: `LandingPageContent.test.tsx`, `LandingStart.test.tsx`,
  `ResultChip.test.tsx`, `CountryMenu.test.tsx` and the other `components/reusable/*.test.tsx` stay
  green unchanged. None asserts a size. Mutant (it proves the guard, not those tests, catches the
  roomy headline):
  `--file apps/web/src/components/page/landing/LandingHero.tsx --find '[ROOMY_SCREEN]: { fontSize: 42' --replace '[ROOMY_SCREEN]: { fontSize: 56' --test apps/web/src/config/typeScale.test.ts`.

## 3. Manual check (handed to the orchestrator)

Files: (none expected)

- [ ] 3.1 jsdom has no layout. After the commit, the orchestrator opens the start page with
  `pnpm dev`:
  - at 1366×768: the hero, the three step cards and "Empezar en …" are visible without scrolling;
  - at 1920×1080: the hero fills the height, with no blank band under the trust row;
  - at 390×844: the headline wraps cleanly and there is no horizontal scroll.

  It records the result in the PR. The coder ticks this once the hand-off is in its report. A
  failure comes back as a review-round fix.

## 4. Check

Files: (none expected)

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass.
- [x] 4.2 `openspec validate ux2-07-type-scale-reusable-landing --strict` passes.
