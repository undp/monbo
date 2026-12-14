Groups 1 and 2 write disjoint files; group 3 writes only test files (disjoint from both). All paths under `apps/web/`. Run commands from `apps/web`.

## 1. Start page entrance

Files: apps/web/src/components/page/landing/entrance.ts, apps/web/src/components/page/landing/LandingSteps.tsx, apps/web/src/components/page/landing/StepArrow.tsx

- [x] 1.1 `entrance.ts`: add `export const ENTRANCE_SECONDS = 0.25;` and `export const ENTRANCE_DELAYS = { cards: [0, 0.06, 0.12], arrows: [0.03, 0.09] } as const;` (each on its own line, exactly). Make `entrance` return only `animation: \`${rise} ${ENTRANCE_SECONDS}s ease-out ${delay}s both\`` and `"@media (prefers-reduced-motion: reduce)": { animation: "none" },` (that line exactly, one line). Keep the opening line `export const entrance = (delay: number) => ({` as is. No `opacity` key. Update the doc comment (CSS only, under 0.4 s, nothing hidden in the base style).
- [x] 1.2 `LandingSteps.tsx:122-125`: replace `"& > article": entrance(0)` and the three `animationDelay` overrides with `"& > article:nth-of-type(1)": entrance(ENTRANCE_DELAYS.cards[0]),`, `(2)` with `cards[1]`, `(3)` with `entrance(ENTRANCE_DELAYS.cards[2]),` (one line each). Pass `ENTRANCE_DELAYS.arrows[0]` and `ENTRANCE_DELAYS.arrows[1]` to the two `StepArrow`s (`:141`, `:204`).
- [x] 1.3 `StepArrow.tsx`: no change beyond what 1.1 implies (it keeps spreading `entrance(delay)`); confirm it compiles.

## 2. Stepper entrance

Files: apps/web/src/components/page/flow/flowStyles.ts, apps/web/src/components/page/flow/FlowStepper.tsx

- [x] 2.1 `flowStyles.ts`: export, next to `rise`/`fill`, a multi-line constant `STEPPER_ENTRANCE` with the line `  seconds: 0.25,` (unique in the file), `stageDelays: [0, 0.06, 0.12]` and `barDelays: [0.03, 0.09]`, `as const`, with a one-line comment (every stage and bar done under 0.4 s).
- [x] 2.2 `FlowStepper.tsx`: delete `STAGE_DELAYS`/`BAR_DELAYS` (`:19-22`). The bar: `animation: \`${fill} ${STEPPER_ENTRANCE.seconds}s ease-out ${delay}s both\``, fed `STEPPER_ENTRANCE.barDelays[index - 1]`. The stage `<li>`: `animation: \`${rise} ${STEPPER_ENTRANCE.seconds}s ease-out ${STEPPER_ENTRANCE.stageDelays[index]}s both\``. Keep both `[REDUCED_MOTION]: { animation: "none" }`.

## 3. Tests

Files: apps/web/src/test/injectedRules.ts, apps/web/src/components/page/landing/entrance.test.ts, apps/web/src/components/page/landing/LandingPageContent.test.tsx, apps/web/src/components/page/flow/flowStyles.test.ts, apps/web/src/components/page/flow/FlowHeader.test.tsx

- [x] 3.1 New `src/test/injectedRules.ts`: `rulesOf(element)` returns the text of every injected rule that names the element's `css-*` class (same logic as `FlowDataTable.test.tsx:163-171`), and `animationTimings(rules)` returns `[duration, delay]` pairs parsed with `/animation:[\w-]+ ([\d.]+)s [\w-]+ ([\d.]+)s/g`. Don't refactor `FlowDataTable.test.tsx`.
- [x] 3.2 **Fix tripwire** (`entrance.test.ts`, new): `expect(entrance(0)).not.toHaveProperty("opacity")`. Red before 1.1.
  Mutant: `falsify.mjs --file apps/web/src/components/page/landing/entrance.ts --find 'export const entrance = (delay: number) => ({' --replace 'export const entrance = (delay: number) => ({ opacity: 0,' --test apps/web/src/components/page/landing/entrance.test.ts`
- [x] 3.3 **Fix tripwire** (`entrance.test.ts`): `Math.max(...ENTRANCE_DELAYS.cards, ...ENTRANCE_DELAYS.arrows) + ENTRANCE_SECONDS` is `< 0.4`. Red before 1.1 (the constants don't exist).
  Mutant: `--file apps/web/src/components/page/landing/entrance.ts --find 'export const ENTRANCE_SECONDS = 0.25;' --replace 'export const ENTRANCE_SECONDS = 0.3;'`
- [x] 3.4 **Fix tripwire** (`LandingPageContent.test.tsx`, "the step cards finish rising within 400 ms"): `rulesOf(screen.getByTestId("step-1").parentElement!)`; `animationTimings` finds at least three pairs and each `duration + delay < 0.4`. Red before 1.2 (`.5s ease 0s`).
  Mutant: `--file apps/web/src/components/page/landing/LandingSteps.tsx --find 'entrance(ENTRANCE_DELAYS.cards[2])' --replace 'entrance(0.6)'`
- [x] 3.5 **Regression guard** (`LandingPageContent.test.tsx`, "skips the entrance under reduced motion"): the same rules match `/prefers-reduced-motion: ?reduce\)\{[^@]*animation:none/`. Green before and after.
  Mutant: `--file apps/web/src/components/page/landing/entrance.ts --find '"@media (prefers-reduced-motion: reduce)": { animation: "none" },' --replace '"@media (prefers-reduced-motion: reduce)": {},'`
- [x] 3.6 **Fix tripwire** (`flowStyles.test.ts`): `Math.max(...STEPPER_ENTRANCE.stageDelays, ...STEPPER_ENTRANCE.barDelays) + STEPPER_ENTRANCE.seconds < 0.4`. Red before 2.1.
  Mutant: `--file apps/web/src/components/page/flow/flowStyles.ts --find '  seconds: 0.25,' --replace '  seconds: 0.3,'`
- [x] 3.7 **Fix tripwire** (`FlowHeader.test.tsx`, "brings the stages in within 400 ms"): for each `listitem` of the stepper that has a `css-*` class, `animationTimings(rulesOf(item))` sums are `< 0.4`, and at least three are found. Red before 2.2 (`0.45s … 0.65s`).
  Mutant: `--file apps/web/src/components/page/flow/FlowStepper.tsx --find '${STEPPER_ENTRANCE.stageDelays[index]}s both' --replace '${STEPPER_ENTRANCE.stageDelays[index] + 0.3}s both'`
- [ ] 3.8 Run `pnpm exec vitest run src/components/page/landing src/components/page/flow`, then `pnpm exec tsc --noEmit` and `pnpm run lint`. All green; `config/typeScale.test.ts` unaffected.

## Must not

- Put `opacity: 0` (or `visibility: hidden`) in any base style of the cards, arrows or stages.
- Re-render the steps on a country change (`LandingPageContent.test.tsx:76-88` must stay green).
- Touch `docs/`.
