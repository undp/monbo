## 1. Start page copy

Files: apps/web/src/locales/es/home.json, apps/web/src/locales/en/home.json, apps/web/src/components/page/landing/LandingPageContent.test.tsx

- [x] 1.1 Fix tripwire first (red before the change): in `LandingPageContent.test.tsx`, the badge
  list expects "No guardamos tus datos", and a new assertion expects the third step card to read
  "Para presentar en tu proceso de debida diligencia." and no "EUDR" in that card.
  Mutant: `falsify.mjs --file apps/web/src/locales/es/home.json --find '"No guardamos tus datos"' --replace '"No guardamos tus polígonos"' --expect red`
  and `--find 'debida diligencia."' --replace 'debida diligencia (EUDR)."' --expect red`.
- [x] 1.2 Update `noStorage` and the third card `description` in `locales/es/home.json` and
  `locales/en/home.json` ("We don't keep your data", "Ready for your due diligence process.").

## 2. Glass stepper

Files: apps/web/src/components/page/flow/FlowStepper.tsx, apps/web/src/components/page/flow/FlowHeader.test.tsx

Groups 1 and 2 are disjoint.

- [x] 2.1 Fix tripwire first (red before the change): replace the "solid veil" case in
  `FlowHeader.test.tsx` with "draws the stepper as a glass panel over the forest image": the list's
  background is `rgba(255, 255, 255, 0.08)` with `backdrop-filter: blur(6px)` (read the injected
  rules if `getComputedStyle` doesn't expose it), "Reporte" (locked) has opacity 0.55 and "Con los
  resultados de la etapa 2" has opacity 0.7.
  Mutant: `--find 'backdropFilter: "blur(6px)",' --replace '' --expect red`, and
  `--find 'opacity: state === "locked" ? 0.55 : 1' --replace 'opacity: 1' --expect red`.
- [x] 2.2 In `FlowStepper.tsx`, restore the pre-ux2-18 glass: background, blur, opacity on the
  locked stage name and on the state line; remove `STEPPER_VEIL` and the solid text colours. Keep
  font sizes, bars and animations.
- [x] 2.3 Regression guard: the existing bar-fill tests in `FlowHeader.test.tsx` and
  `utils/flowStages.test.ts` stay green unchanged.

## 3. Checks

- [ ] 3.1 Manual (jsdom has no backdrop rendering): with `pnpm dev`, the stepper on stage 1, 2 and
  3 looks like the earlier glass panel over the forest image; the start page shows the new badge
  and card text. Reported as pending for the user.
- [x] 3.2 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass
  (`src/locales/locales.test.ts` included).
- [x] 3.3 `openspec validate ux2-25-landing-copy-and-glass-stepper --strict` passes.
