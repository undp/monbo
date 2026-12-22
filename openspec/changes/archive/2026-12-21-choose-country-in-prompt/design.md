## Context

Paths are relative to `apps/web/src/`.

The prompt is one boolean in `DataContext`: `countryPromptOpen` and `setCountryPromptOpen` (`context/DataContext.tsx:129-131`, default at `:243-244`, `useState(false)` at `:438`, exposed at `:828-829`, memo dependency at `:873`). It is opened from five places, and none says why:

| Opener | Where | Today |
|---|---|---|
| "Empezar", step cards 1 and 2 | `hooks/useStageEntry.ts:44-45` (`enter`); "Empezar" is card 1's `enter` (`components/page/landing/LandingPageContent.tsx:32`) | `setCountryPromptOpen(true)` |
| "Descargar plantilla" (card 1) | `components/reusable/CountryFileDownloadButton.tsx:47-48` | `setCountryPromptOpen(true)` on `noCountry` |
| "Análisis", header bar and narrow menu | `components/reusable/Header/MainNavigation.tsx:118-129`, called at `:144` and `:193` | `setCountryPromptOpen(true)` |
| A flow page without a country | `components/reusable/RequireCountry.tsx:21-26` | `setCountryPromptOpen(true)` + `router.replace("/")` |

The modal is an `ActionModal` rendered by `LandingStart` (`components/page/landing/LandingStart.tsx:157-174`): open while `countryPromptOpen && !selectedCountry`, one "Entendido" button, and `onAfterClose={showCountryChoice}`, which scrolls the bar into view and focuses the pressed pill (`:42-49`). `ActionModal` only takes a `description: string` (`components/reusable/Modals/ActionModal.tsx:11-16`); `BaseModal` takes `children` and `actions` (`components/reusable/BaseModal.tsx:6-21`).

Choosing a pill in the bar goes through `useCountryChange().requestCountryChange(code, { navigateTo })` (`hooks/useCountryChange.ts:47-108`). Without an analysis it applies at once and then pushes `navigateTo` (`:84-89`). With an analysis it parks the code in `pendingCountry` for `RestartAnalysisModal` and drops `navigateTo` (`:53-56`).

Without a country there are no farms. Flow pages, where farms are uploaded, require a country (`RequireCountry.tsx:28`), and a stored country that is dropped also resets the analysis (`context/DataContext.tsx:763-766`). So `useStageEntry.enter` without a country would take its no-farms branch: `useModuleRouter` pushes `${path}/upload-data` when `farmsData` is null (`hooks/useModuleRouter.tsx:24-26`).

The upload fields are keyed by country in the context. Another country's fields are never returned (`context/DataContext.tsx:419-432`), so `useCountryFileDownload` is `loading` until the new country's fields arrive and `ready` only with them (`hooks/useCountryFileDownload.ts:27-34`).

## Goals / Non-Goals

**Goals:**

- Choose the country inside the modal, with a confirmation step.
- Resume the action that opened it, for each of the openers.
- Closing without choosing changes nothing and moves nothing.

**Non-Goals:**

- See `proposal.md`. In short: the start bar, the header selector, the restart confirmation, and keeping the resume across a reload or a language change.

## Decisions

### 1. The context holds why the prompt is open

`countryPromptOpen: boolean` and `setCountryPromptOpen` are replaced by:

```ts
export type CountryPromptResume =
  | { type: "navigate"; path: string } // a path without the locale prefix
  | { type: "download"; file: CountryFile };

countryPrompt: CountryPromptResume | null; // null: closed
setCountryPrompt: (resume: CountryPromptResume | null) => void;
```

`CountryPromptResume` is exported from `context/DataContext.tsx`; `CountryFile` is a type-only import from `utils/countryFiles.ts:25`. The state is a `useState<CountryPromptResume | null>(null)` in the provider, and it stays out of `KeptKey` as today. Its comment says that `null` means closed.

Rejected: keeping the boolean and adding a separate `countryPromptResume`. Two fields that must change together, and a modal open without a resume would be a valid state for nothing.
Rejected: a callback (`() => void`) as the resume. It would close over the opener's stale `selectedCountry` and `farmsData`, and the redirect's opener unmounts before the user chooses.

### 2. Each opener says what to resume

- `useStageEntry` (`enter`): `{ type: "navigate", path: \`${path}/upload-data\` }`, where `path` is `STAGES[stage].path`. Without a country there are no farms (Context), so this is the page `goToStage` would open.
- `CountryFileDownloadButton`: `{ type: "download", file }`, its own `file` prop.
- `MainNavigation.explainCountryFirst`: `{ type: "navigate", path: analysisPath }`. `analysisPath` is already unlocalized: it is passed through `localizedPath` at `:106`.
- `RequireCountry`: `{ type: "navigate", path: withoutLocale(pathname) }` from `usePathname()`, with `withoutLocale` from `utils/flowStages.ts:48-49`. The query string is not kept: flow pages read none.

### 3. A new `CountryPromptModal` replaces the `ActionModal`

`components/page/landing/CountryPromptModal.tsx`, rendered by `LandingStart` in place of the `ActionModal`, receives `countries`, `loading` and `error` from `LandingStart`'s `useAvailableCountries()` and `requestCountryChange` from `LandingStart`'s `useCountryChange()`. It does not call `useCountryChange` itself: a second instance would have its own `pendingCountry` that no `RestartAnalysisModal` shows.

It is a `BaseModal` (`maxWidth="xs"`):

- **Content:** the description (`describedById`), then the label "¿Dónde produces?" (`home:landing:where`) labelling a `role="group"` of `CountryPill`s. While `loading`, three rounded `Skeleton`s, as `LandingStart.tsx:93-96` does. With `error` or no countries, a `role="status"` paragraph with `home:landing:loadError` or `home:landing:noCountries`.
- **Draft:** `marked: string | null` in local state, starting at `null`. A pill's `onSelect` sets it, and `selected` is `code === marked`. Every close (decision 5) and the confirmation reset it to `null`, so the modal always opens with nothing marked.
- **Actions:** "Cancelar" (`variant="outlined"`) and the primary button (`variant="contained"`). The primary reads `t("home:landing:countryPrompt:continueIn", { country: name })` with a marked pill and `t("home:landing:countryPrompt:continue")`, disabled, without one. The name is the marked country's `name` from `countries`.
- **Open:** `countryPrompt !== null && !selectedCountry`, as today.

`CountryPill` is reused unchanged. Its `landing` palette is right because the modal only renders on the start page.

Rejected: extending `ActionModal` with `children`. It is "a question with its answers as buttons" and has more users; `BaseModal` already takes content and actions.
Rejected: radio semantics for the pills. The start bar uses `aria-pressed` buttons in a labelled group; the same control in both places reads the same to a screen reader.

### 4. "Continuar en {país}" resumes

With `marked` and the current `countryPrompt`:

1. `setCountryPrompt(null)` and reset `marked`.
2. `navigate`: `requestCountryChange(marked, { navigateTo: localizedPath(path, i18n.language) })` (`utils/languageChange.ts:59-62`).
3. `download`: `requestCountryChange(marked)`, then `setPendingDownload({ file, country: marked })`.

The pending download is local state in `CountryPromptModal`, which stays mounted while the modal is closed. It calls `useCountryFileDownload(pendingDownload?.file ?? "template")`, and an effect over `[pendingDownload, selectedCountry, status, download]` does this:

- `selectedCountry !== pendingDownload.country`: drop it. The user changed the country before the fields arrived.
- `status === "ready"`: `void download()`, then drop it.
- `status === "unavailable"`: drop it. The card's `CountryFileDownloadButton` already shows its message (`CountryFileDownloadButton.tsx:64`).
- `loading`: wait.

Dropping happens before `download()` resolves, so a re-render can't save the file twice.

Rejected: resuming by calling the opener's `enter` again after the country is set. It would need an effect that waits for the context to change. It would also skip the redirect, whose opener has unmounted.

### 5. Closing without choosing only closes

`handleClose` (Cancelar, the close button, Escape, a click outside) calls `setCountryPrompt(null)` and resets `marked`. `onAfterClose`, `showCountryChoice` and `barRef` are removed from `LandingStart`, along with the `revealElement` import, which `LandingStart` alone uses outside tests. MUI gives the focus back to the control that opened the modal.

### 6. Texts

`home.landing.countryPrompt`, in both `locales/es/home.json` and `locales/en/home.json`:

| key | es | en |
|---|---|---|
| `title` | Primero elige el país de producción | Choose your country of production first |
| `description` | El país define las capas del análisis y los datos que tienes que cargar. | The country sets the analysis layers and the data you have to upload. |
| `cancel` | Cancelar | Cancel |
| `continue` | Continuar | Continue |
| `continueIn` | Continuar en {{country}} | Continue in {{country}} |

`close` is removed. `title` is unchanged. `description` no longer interpolates `where`, so `LandingStart` drops the `AS_TEXT` spread it used for it, and the `AS_TEXT` import if nothing else uses it.

### Data shape, API contract, cross-stack wiring

N/A. Web only: no API call, contract, environment variable or usage event is added or changed. `requestCountryChange` stays the one way to set the country.

### Signal tracing

`countryPrompt` is a signal from the openers to the modal.

- **Emitter:** `useStageEntry`, `CountryFileDownloadButton`, `MainNavigation` and `RequireCountry`, through `setCountryPrompt(resume)`.
- **Consumer:** `CountryPromptModal`. It opens while the signal is set and no country is selected, and on "Continuar en {país}" it does what the resume says.
- **State change:** `selectedCountry` (through `requestCountryChange`), a navigation or one saved file. The signal returns to `null` on every close.
- **External record:** N/A. It is client state in one tab, with no usage event and no log, as today.

### Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `context/DataContext.tsx` | A new state value missing from the memo's dependency list leaves consumers stale. | The memo lists `countryPromptOpen` at `:873`; the archived plan for #290 had a task for it (`openspec/changes/archive/2026-12-16-explicit-country-on-start-page/tasks.md` 1.1). |
| `components/page/landing/LandingStart.tsx` | The bar and the modal render the same pills. A query by name would find two, unless MUI hides the background while the dialog is open. | `LandingStart.tsx:97-105`; `LandingPageContent.test.tsx:182` queries "Ecuador" by role. |
| `components/page/landing/CountryPromptModal.tsx` (new) | The pending download runs again on a re-render and saves twice, or saves another country's template. | Decision 4 drops it first and compares the country. |
| `hooks/useCountryChange.ts` (not changed) | With an analysis loaded, `navigateTo` is dropped, so the resume is lost. Without a country no analysis exists, so this can't happen from the modal. | `useCountryChange.ts:53-56`; `DataContext.tsx:763-766`. |
| `hooks/useStageEntry.ts` | Resuming to `upload-data` assumes no farms without a country. | `RequireCountry.tsx:28`; `DataContext.tsx:763-766`; `useModuleRouter.tsx:24-26`. |
| `components/reusable/CountryFileDownloadButton.tsx` | None known beyond the `noCountry` branch added in #290. | `git log` shows #290 (`ae882055`) as the last change to it. |
| `components/reusable/Header/MainNavigation.tsx` | Two call sites of `explainCountryFirst` (bar and narrow menu): both must pass the resume. | `:144`, `:193`. |
| `components/reusable/RequireCountry.tsx` | `usePathname` carries the locale prefix on `/en`: without `withoutLocale` the resume would double it. | `utils/flowStages.ts:48-49`; `utils/languageChange.ts:59-62`. |
| `test/renderLanding.tsx`, `test/renderWithData.tsx` | Test helpers that still use the old field names type-check against `Partial<DataContextValue>` only if renamed. | `renderLanding.tsx:28-40`, `renderWithData.tsx:55`. |
| `locales/*/home.json` | A key in only one locale fails parity. | `locales/locales.test.ts` (`CLAUDE.md`, Testing). |

### Size

The change touches 19 files, over the 15 a change should fit. Splitting it would leave a first change with no observable behaviour and no spec delta: the rename from a boolean to the resume, in the context and its four openers. Eleven of the files are that rename and its tests. The behaviour and its spec deltas would all land in the second change. One change keeps the rename next to the reason for it.

## Risks / Trade-offs

- **Reverses a recorded decision.** The 2026-12-16 change made the modal explain only, on the user's call. The user reversed it on 2026-12-21. The archived proposal stays as it is; the live spec changes.
- **The download is not a direct click.** `saveAs` runs after `GET /fields` answers, not inside the click handler. `file-saver` creates a blob link and clicks it, and browsers allow that without a gesture. If a browser blocked it, the template would still be one click away on the card.
- **Two pill groups at once.** Tests must query inside the dialog (`within(dialog)`) when the modal is open.
