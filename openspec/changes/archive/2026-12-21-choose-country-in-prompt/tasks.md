Paths are relative to `apps/web/src/`. Run one test file with `pnpm exec vitest run <path>` from `apps/web` (first `pnpm install --frozen-lockfile`).
Groups 1, 2, 3 and 4 write disjoint files. Group 5 writes only files of group 4.

Mutants run from the repository root with
`node "$HOME/.inventures-pipeline/current/runtime/falsify.mjs" --file <path> --find <literal> --replace <literal> --test <test path>`.
If formatting changed a literal, use the literal as it is in the file, on one line. A fix tripwire must be seen red against the tree before its implementation task.

## 1. Prompt state with its resume

Files: apps/web/src/context/DataContext.tsx, apps/web/src/context/DataContext.test.tsx, apps/web/src/test/renderWithData.tsx, apps/web/src/test/renderLanding.tsx

- [x] 1.1 In `DataContext.tsx`, export `CountryPromptResume` and replace `countryPromptOpen`/`setCountryPromptOpen` with `countryPrompt`/`setCountryPrompt` in the type, the default value, the provider (`useState<CountryPromptResume | null>(null)`), `currentState` and its dependency list (design decision 1). Not in `KeptKey`. Update the field's comment. Done when `pnpm exec tsc --noEmit` reports errors only in the openers, tests and helpers of groups 1–4.
- [x] 1.2 In `renderWithData.tsx` `makeDataContext`: `countryPrompt: null` and a `setCountryPrompt` spy. In `renderLanding.tsx`, hold `countryPrompt` in real state like the country, starting from `context.countryPrompt ?? null`, and update the helper's comment.
- [x] 1.3 Update the test in `DataContext.test.tsx`: the prompt starts `null`, setting `{ type: "download", file: "template" }` reaches a consumer as that object, and `null` closes it. Regression guard. Mutant in `DataContext.tsx`: `--find "useState<CountryPromptResume | null>(null)"` `--replace "useState<CountryPromptResume | null>({ type: \"navigate\", path: \"/\" })"`.

## 2. The openers pass what to resume

Files: apps/web/src/hooks/useStageEntry.ts, apps/web/src/hooks/useStageEntry.test.tsx, apps/web/src/components/reusable/CountryFileDownloadButton.tsx, apps/web/src/components/reusable/CountryFileDownloadButton.test.tsx, apps/web/src/components/reusable/Header/MainNavigation.tsx, apps/web/src/components/reusable/Header/MainNavigation.test.tsx, apps/web/src/components/reusable/RequireCountry.tsx, apps/web/src/components/reusable/HomeRedirects.test.tsx

- [x] 2.1 `useStageEntry.enter`: without a country, `setCountryPrompt({ type: "navigate", path: \`${path}/upload-data\` })` (design decision 2). Update the hook's comment.
- [x] 2.2 `useStageEntry.test.tsx`: the existing "asks for a country first" test expects, for stage 1 `/polygons-validation/upload-data` and for stage 2 `/territorial-analysis/upload-data`, with and without farms, still with no same-data modal and no `router.push`. Fix tripwire. Mutant in `useStageEntry.ts`: `--find "path: \`${path}/upload-data\`"` `--replace "path"`.
- [x] 2.3 `CountryFileDownloadButton`: on `noCountry`, `setCountryPrompt({ type: "download", file })`. Update its comment.
- [x] 2.4 `CountryFileDownloadButton.test.tsx`: the probe shows `JSON.stringify(countryPrompt)`. The existing no-country test expects `{"type":"download","file":"template"}` after the click, and a second case with `file="exampleGeo"` expects that file. Still no `saveAs`. Fix tripwire. Mutant in `CountryFileDownloadButton.tsx`: `--find "{ type: \"download\", file }"` `--replace "{ type: \"download\", file: \"template\" }"`.
- [x] 2.5 `MainNavigation.explainCountryFirst`: `setCountryPrompt({ type: "navigate", path: analysisPath })`. It covers both call sites (bar and narrow menu).
- [x] 2.6 `MainNavigation.test.tsx`: the two tests that expect the prompt (bar and menu) expect `{ type: "navigate", path: "/polygons-validation/upload-data" }`, the analysis path without flow state (`utils/flowStages.ts:144-153`). The `not.toHaveBeenCalled` tests are renamed to `setCountryPrompt` and stay unchanged otherwise. Fix tripwire. Mutant in `MainNavigation.tsx`: `--find "path: analysisPath }"` `--replace "path: \"/\" }"`.
- [x] 2.7 `RequireCountry`: read `usePathname()` and call `setCountryPrompt({ type: "navigate", path: withoutLocale(pathname) })` next to the redirect. Add `pathname` to the effect's dependencies, and update the component's comment.
- [x] 2.8 `HomeRedirects.test.tsx`: set the pathname with `setPathname` from `@/test/navigation`, the shared mock of `next/navigation`. Rendered at `/en/territorial-analysis/upload-data` it expects `{ type: "navigate", path: "/territorial-analysis/upload-data" }`; at `/polygons-validation` (Spanish, no prefix) it expects `path: "/polygons-validation"`. The not-hydrated and with-country tests keep expecting no call. Fix tripwire. Mutant in `RequireCountry.tsx`: `--find "path: withoutLocale(pathname)"` `--replace "path: pathname"`.

## 3. Texts

Files: apps/web/src/locales/es/home.json, apps/web/src/locales/en/home.json

- [x] 3.1 In both `home.json`, under `landing.countryPrompt`: change `description`, add `cancel`, `continue` and `continueIn`, and remove `close` (design decision 6). Done when `locales/locales.test.ts` passes.

## 4. The modal chooses and resumes

Files: apps/web/src/components/page/landing/CountryPromptModal.tsx, apps/web/src/components/page/landing/CountryPromptModal.test.tsx, apps/web/src/components/page/landing/LandingStart.tsx, apps/web/src/components/page/landing/LandingStart.test.tsx, apps/web/src/components/page/landing/LandingPageContent.test.tsx

- [x] 4.1 Create `CountryPromptModal.tsx` per design decisions 3, 4 and 5: the pill group, the loading, error and empty states, the `marked` draft, "Cancelar", "Continuar"/"Continuar en {país}", the resume, and the pending download with its effect. Give the component a comment that says what it is for.
- [x] 4.2 In `LandingStart.tsx`, render `CountryPromptModal` in place of the `ActionModal`, passing `countries`, `loading`, `error` and `requestCountryChange`. Remove `showCountryChoice`, `barRef`, `revealElement`, `AS_TEXT` and the `ActionModal` import if unused. Update the component's comment ("without one, the actions that need it open the explanation shown here").
- [x] 4.3 `CountryPromptModal.test.tsx` (render through `renderLanding`, mock `@/api/*` per `CLAUDE.md`, and query inside the dialog with `within`). Each test below is a fix tripwire: red before 4.1, since the file doesn't exist.
  - It lists Colombia, Costa Rica and Ecuador with none pressed. "Continuar" is disabled. There is no "Entendido". Mutant: `--find "selected={code === marked}"` `--replace "selected={true}"`.
  - Marking Ecuador presses only that pill and enables "Continuar en Ecuador". Marking Costa Rica next moves the mark. Mutant: `--find "disabled={!marked}"` `--replace "disabled={false}"`.
  - With `{ type: "navigate", path: "/territorial-analysis/upload-data" }`, "Continuar en Ecuador" selects EC and `router.push` gets `/territorial-analysis/upload-data`. On `/en` it gets `/en/territorial-analysis/upload-data`. Mutant: `--find "navigateTo: localizedPath(resume.path, i18n.language)"` `--replace "navigateTo: resume.path"`. If the variable has another name, use the literal as written.
  - "Cancelar", Escape and the close button each close it with no country selected and no `router.push`. A pill marked before "Cancelar" isn't marked when the modal reopens. Mutant: `--find "setMarked(null)"` `--replace "void 0"` (on the close handler's line).
  - Loading shows placeholders and a disabled "Continuar". A failed list shows the load error, and an empty list shows "Todavía no hay países disponibles."
  - English: title "Choose your country of production first", buttons "Cancel" and "Continue in Ecuador".
  - Download: with `{ type: "download", file: "template" }`, choosing Colombia calls `saveAs` once, only after the context gets Colombia's `uploadFields`. Drive it with `renderLanding` state: start the fields `null`, then set them. It is not called again on a re-render. If the fields fail (`uploadFieldsError: true`) `saveAs` is never called. If the selected country changes before the fields arrive, `saveAs` is never called. Mutants: `--find "selectedCountry !== pendingDownload.country"` `--replace "false"`; and, so a re-render saves twice, the `ready` branch's drop line, `--find "setPendingDownload(null)"` `--replace "void 0"`. If that literal appears more than once, give the `ready` branch's drop a unique trailing comment (`// ready`) and include it in the literal.
  - `renderLanding` may need `uploadFields` and `uploadFieldsError` held in real state to drive the download tests. Extend it in `test/renderLanding.tsx` only if needed, and say so in the commit. That file belongs to group 1, so group 4's runs append to it.
- [x] 4.4 `LandingStart.test.tsx`: replace the "explains that the country comes first, with one button and no countries", "speaks English", Entendido/Escape-close and "closes without countries" tests. Keep "is not shown over a chosen country", opened with `countryPrompt: { type: "navigate", path: "/polygons-validation/upload-data" }`. Remove the `scrollIntoView` stub if nothing left uses it. Regression guard. Mutant in `CountryPromptModal.tsx`: `--find "countryPrompt !== null && !selectedCountry"` `--replace "countryPrompt !== null"`.
- [x] 4.5 `LandingPageContent.test.tsx`: change "lets the user choose a country and press the card again" to the spec's "Choose and continue". Press "Análisis territorial", mark Ecuador inside the dialog, press "Continuar en Ecuador", and expect `router.push` with `/territorial-analysis/upload-data` and no second press. The other no-country tests (each opener opens it; the steps are not rendered again) stay as regression guards, with "Entendido" gone. Fix tripwire: red before 4.1–4.2.

## 5. Checks

Files: apps/web/src/components/page/landing/CountryPromptModal.tsx

- [x] 5.1 Run `grep -rn "countryPromptOpen\|setCountryPromptOpen\|countryPrompt:close\|countryPrompt.close" apps/web/src` from the repository root. Done when it prints nothing.
- [x] 5.2 From `apps/web`: `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build`. Done when all four exit 0. `config/typeScale.test.ts` and `config/focusRing.test.tsx` are part of `pnpm test`: the modal uses only `FONT_SIZE` sizes and writes no `outline`.

Not automatable: that the browser saves the file when `saveAs` runs after `GET /fields` answers rather than inside the click (design, Risks). Manual check on the PR preview or `pnpm dev`, in Chrome and Safari: with no country, press "Descargar plantilla", choose Colombia, press "Continuar en Colombia", and see `plantilla` saved.
