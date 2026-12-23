Groups 1–2 write disjoint files. Group 3 writes test files only. Run web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`.

## 1. Card 1

Files: apps/web/src/components/page/landing/LandingSteps.tsx, apps/web/src/components/page/landing/StepCard.tsx, apps/web/src/locales/es/home.json, apps/web/src/locales/en/home.json

- [x] 1.1 Make `StepCard`'s `link` optional and remove the `"template"` kind (design D1). Remove card 1's `link` in `LandingSteps`.
- [x] 1.2 Remove `landing.steps.validation.link` from both `home.json`.

## 2. The prompt and the button

Files: apps/web/src/context/DataContext.tsx, apps/web/src/components/page/landing/CountryPromptModal.tsx, apps/web/src/components/reusable/CountryFileDownloadButton.tsx

- [x] 2.1 Narrow `CountryPromptResume` to `navigate` and update its comment (D2).
- [x] 2.2 Remove the pending download from `CountryPromptModal` and update its doc comment (D2).
- [x] 2.3 Change `CountryFileDownloadButton` per D2, writing the disabled rule exactly as given.

## 3. Tests

Files: apps/web/src/components/page/landing/LandingPageContent.test.tsx, apps/web/src/components/page/landing/CountryPromptModal.test.tsx, apps/web/src/components/reusable/CountryFileDownloadButton.test.tsx, apps/web/src/context/DataContext.test.tsx

- [x] 3.1 `LandingPageContent.test.tsx`: remove the template download tests (`:239-300` area) and the `/^Descargar plantilla/` case of the "opens the country prompt" table (`:156-160`). Add a **fix tripwire**: card 1 has no link named "Descargar plantilla" and no other `a` or `button` besides the card itself, and pressing it still opens stage 1. Mutant: `--file src/components/page/landing/LandingSteps.tsx --find 'onOpen={() => onOpenStage(1)}' --replace 'link={{ label: "Descargar plantilla", href: "/x", kind: "page" }} onOpen={() => onOpenStage(1)}' --test src/components/page/landing/LandingPageContent.test.tsx`. The existing tests of cards 2 and 3, the prompt from cards 1 and 2 and the layout stay **regression guards**.
- [x] 3.2 `CountryPromptModal.test.tsx`: remove the "resuming a download" block (`:182-225`) and the `download` resume constant. The navigate tests stay **regression guards** of D2.
- [x] 3.3 `CountryFileDownloadButton.test.tsx`, **fix tripwire**: with no country selected after the tab was read, the button is disabled and clicking it neither opens the prompt nor saves a file. Mutant: `--file src/components/reusable/CountryFileDownloadButton.tsx --find 'disabled={status !== "ready"}' --replace 'disabled={false}' --test src/components/reusable/CountryFileDownloadButton.test.tsx`.
- [x] 3.4 `DataContext.test.tsx`: switch the `setCountryPrompt` test (`:172-173`) to a `navigate` resume.
- [ ] 3.5 Done when `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` pass.
