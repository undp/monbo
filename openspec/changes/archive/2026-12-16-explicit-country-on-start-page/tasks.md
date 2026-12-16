Paths are relative to `apps/web/src/`. Run one test file with `pnpm exec vitest run <path>` from `apps/web` (first `pnpm install --frozen-lockfile`).
Groups 1, 2 and 3 write disjoint files.

Mutants run from the repository root with
`node "$HOME/.inventures-pipeline/current/runtime/falsify.mjs" --file <path> --find <literal> --replace <literal> --test <test path>`.
If formatting changed a literal, use the literal as it is in the file, on one line.

## 1. Prompt state and stage entry

Files: apps/web/src/context/DataContext.tsx, apps/web/src/context/DataContext.test.tsx, apps/web/src/test/renderWithData.tsx, apps/web/src/test/renderLanding.tsx, apps/web/src/hooks/useStageEntry.ts, apps/web/src/hooks/useStageEntry.test.tsx

- [x] 1.1 Add `countryPromptOpen` and `setCountryPromptOpen` to `DataContextValue`, the context's default value, the provider (`useState(false)`), `currentState` and its dependency list. Do not add it to `KeptKey`. Done when `pnpm exec tsc --noEmit` asks for it only in `renderWithData.tsx`.
- [x] 1.2 Add both to `makeDataContext` (`false`, a spy). In `renderLanding.tsx`, hold the prompt in real state like the country, starting from `context.countryPromptOpen ?? false`.
- [x] 1.3 Test in `DataContext.test.tsx`: the prompt starts closed, and setting it to `true` reaches a consumer. Fix tripwire. Mutant in `DataContext.tsx`: `--find "useState(false); // country prompt"` `--replace "useState(true); // country prompt"` (keep that trailing comment on the line).
- [x] 1.4 Guard `enter` in `useStageEntry.ts` as in design decision 2, and update the hook's comment.
- [x] 1.5 Update `useStageEntry.test.tsx`: give a country to the contexts of the existing tests. Add, for stages 1 and 2, with and without farms: without a country it calls `setCountryPromptOpen(true)`, opens no same-data modal and does not navigate. Fix tripwire. Mutant in `useStageEntry.ts`: `--find "if (!selectedCountry)"` `--replace "if (false)"`.

## 2. Template download without a country

Files: apps/web/src/hooks/useCountryFileDownload.ts, apps/web/src/hooks/useCountryFileDownload.test.tsx, apps/web/src/components/reusable/CountryFileDownloadButton.tsx, apps/web/src/components/reusable/CountryFileDownloadButton.test.tsx

- [x] 2.1 Add the status `"noCountry"` (design decision 3). Update the hook's comment.
- [x] 2.2 Update `useCountryFileDownload.test.tsx`: "is loading without a country" becomes `noCountry` once hydrated, plus a case with `countryHydrated: false` that is still `loading`. Fix tripwire (hydrated case) and regression guard (not hydrated). Mutant for the guard in `useCountryFileDownload.ts`: `--find "&& countryHydrated"` `--replace "&& true"`.
- [x] 2.3 In `CountryFileDownloadButton`, enable the button for `ready` and `noCountry`; with `noCountry` a click opens the prompt instead of downloading. Update its comment.
- [x] 2.4 Update `CountryFileDownloadButton.test.tsx`: without a country the button is enabled and not busy, a click calls for the prompt and `saveAs` is not called. Fix tripwire. Mutant in `CountryFileDownloadButton.tsx`: `--find "setCountryPromptOpen(true)"` `--replace "setCountryPromptOpen(false)"`. The existing tests (loading, failed, ready) stay as regression guards, unchanged.

## 3. Start bar and explanation

Files: apps/web/src/components/page/landing/LandingStart.tsx, apps/web/src/components/page/landing/LandingStart.test.tsx, apps/web/src/components/page/landing/LandingPageContent.test.tsx, apps/web/src/components/reusable/Modals/ActionModal.tsx, apps/web/src/locales/es/home.json, apps/web/src/locales/en/home.json

- [x] 3.1 Add the three `landing.countryPrompt` keys of design decision 6 to both `home.json` files.
- [x] 3.2 Add `"onAfterClose"` to the props `ActionModal` picks from `BaseModalProps`.
- [x] 3.3 In `LandingStart`: remove `DEFAULT_COUNTRY` and its effect, set the button's `disabled` (decision 5), and render the modal with its close behaviour (decision 4). Update the component's comment.
- [x] 3.4 In `LandingStart.test.tsx`, replace the two tests of the default with: no pill pressed and an enabled "Empezar" without a country; the same when only one country is available. Fix tripwire: run them against the tree before 3.3 and see them fail. Mutant in `LandingStart.tsx`: `--find "countries.length === 0}"` `--replace "true}"`.
- [x] 3.5 Test the modal in `LandingStart.test.tsx`, starting with `countryPromptOpen: true`: title, text naming "¿Dónde produces?", one "Entendido" button and no country inside the dialog; the same title and button in English; not shown when a country is selected. Mutant: `--find "countryPromptOpen && !selectedCountry"` `--replace "countryPromptOpen"`.
- [x] 3.6 Test the closing: with "Entendido" and with Escape, the modal goes away, `scrollIntoView` ran on the start bar (stub it on `Element.prototype`, as `MethodologyDocument.test.tsx:178-179` does, and restore it) and the first pill has the focus. With no countries it closes without an error. Fix tripwire. Mutant in `LandingStart.tsx`: `--find "revealElement(bar)"` `--replace "void bar"`.
- [x] 3.7 Test in `LandingPageContent.test.tsx`, without a country: "Empezar", both cards and "Descargar plantilla" each open the modal, with no `router.push` and no `saveAs`; opening it does not render the steps again (`stepRenders`); and the full path: press card 2, close, choose Ecuador, press card 2 again, and `router.push` gets `/territorial-analysis/upload-data`. The existing tests stay unchanged: they already select CO.

## 4. Checks

Files: apps/web/src/components/page/landing/LandingStart.tsx

- [ ] 4.1 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint` and `pnpm test` pass. Done when the three exit 0.
