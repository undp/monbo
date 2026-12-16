## Context

Paths are relative to `apps/web/src/`.

- `components/page/landing/LandingStart.tsx:39-44` sets Colombia, or the first country, when there is none. Its button is `disabled={!selected}` (`:130`) and already has a label without a country (`:146-148`, `home:landing:startWithoutCountry`).
- Both stages open through `hooks/useStageEntry.ts:41-44`, which looks only at `farmsData`. The cards and the start button share it through a ref (`components/page/landing/LandingPageContent.tsx:22-32`), so the memoized steps never get a new callback.
- "Descargar plantilla" is a `CountryFileDownloadButton` (`components/page/landing/StepCard.tsx:166-175`), disabled unless the status is `ready` (`components/reusable/CountryFileDownloadButton.tsx:41`). Without a country the status is `loading` (`hooks/useCountryFileDownload.ts:26-30`), so today it would stay disabled with no reason.
- `selectedCountry` is null until it has been read from `sessionStorage` (`context/DataContext.tsx:409-413`, `countryHydrated` at `:428-432`).

## Goals / Non-Goals

**Goals:** the user always chooses the country; every way to start from the page's content explains why it can't yet; the steps still don't re-render when the country changes.

**Non-Goals:** the header and the redirects (next change); choosing in the modal; resuming the action.

## Decisions

### 1. The open state lives in `DataContext`

`countryPromptOpen: boolean` and `setCountryPromptOpen: (open: boolean) => void`, a plain `useState(false)` added to the context type, its default value, `currentState` and its dependency list. It is not part of `KeptKey` (`context/DataContext.tsx:257-270`): a language change remounts the provider and closes the modal, which is right for a message.

The opener and the modal are far apart: a card's download button now, and the header and `RequireCountry` in the next change.

Rejected: local state in `LandingPageContent` passed down. `StepCard` would need a new prop through the memoized steps, and the header is outside that tree. Rejected: a new context, which is one more provider for one boolean.

### 2. `useStageEntry` guards first

```ts
const enter = useCallback(() => {
  if (!selectedCountry) setCountryPromptOpen(true);
  else if (farmsData) setIsOpen(true);
  else goToStage();
}, [farmsData, goToStage, selectedCountry, setCountryPromptOpen]);
```

The hook is used only by `LandingPageContent.tsx:19-20`.

### 3. `useCountryFileDownload` gets the status `noCountry`

`selectedCountry === null && countryHydrated` gives `"noCountry"`, checked before the error and the fields. Before hydration it is still `"loading"`, so a reload with a stored country never flashes an active button. `CountryFileDownloadButton` is enabled for `ready` and `noCountry`; with `noCountry` a click calls `setCountryPromptOpen(true)` and does not download. The upload pages that use the same button (`components/page/uploadData/HowToSteps.tsx`, `FileNotice.tsx`, `UploadErrorsPanel.tsx`) always have a country, because `FlowLayout` renders them inside `RequireCountry`.

### 4. `LandingStart` shows the modal

It already follows the country and sits next to the pills. It renders an `ActionModal` with `isOpen={countryPromptOpen && !selectedCountry}`, `maxWidth="xs"` and one action, "Entendido". `handleClose` and the action both call `setCountryPromptOpen(false)`. The `!selectedCountry` part keeps a leftover `true` from ever showing over a chosen country.

`ActionModal` passes `onAfterClose` through (`BaseModal` already has it, `components/reusable/BaseModal.tsx:20` and `:44`). It runs after the dialog's exit transition, when MUI has already given the focus back to the pressed control, so the pill's focus is the last one. It:

1. calls `revealElement(bar)` (`utils/scroll.ts:2`), which respects reduced motion;
2. focuses the bar's first `button[aria-pressed]` with `{ preventScroll: true }`, if there is one.

Rejected: focusing in `handleClose`. The dialog still traps the focus then.

### 5. The start button

`disabled={selectedCountry ? !selected : countries.length === 0}`. With a stored country whose list hasn't arrived it stays disabled, as today. Without a country it is enabled as soon as there are pills to choose from. While there are none, the bar's own message already says why (`LandingStart.tsx:47-51`).

### 6. Texts

Namespace `home`, under `landing.countryPrompt`:

| Key | es | en |
|---|---|---|
| `title` | Primero elige el país de producción | Choose your country of production first |
| `description` | El país define las capas del análisis y los datos que tienes que cargar. Elígelo en «{{where}}», en esta página. | The country sets the analysis layers and the data you have to upload. Choose it under “{{where}}” on this page. |
| `close` | Entendido | Got it |

`where` is `t("home:landing:where")`, with `AS_TEXT` (`utils/asText.ts:6`), so the modal always names the label on the page.

### Data shape, API contract, infrastructure

N/A: one client-side boolean. Nothing reaches the API, storage or a usage event.

### Size

16 files, one over the usual 15: 6 source files, their 6 test files, 2 locale files and 2 test helpers. Splitting them would leave the start page without a default and without an explanation in between.

## Signal tracing

Signal: `countryPromptOpen`.

- **Emitter:** `useStageEntry.enter` and `CountryFileDownloadButton`, when there is no country. The next change adds `MainNavigation` and `RequireCountry`.
- **Consumer:** `LandingStart`, which opens the modal.
- **State change:** back to `false` on close. It selects nothing and drops nothing.
- **External record:** N/A. It is a transient message; the usage events stay a closed list.

## Hazards per file

| File | Failure mode | Evidence |
|---|---|---|
| `context/DataContext.tsx` | A value left out of `currentState`'s dependency list never reaches the consumers, and lint only warns. | `:833-875`; pinned by a provider test |
| `hooks/useStageEntry.ts` | `enter` goes stale if it misses a dependency; the cards call it through a ref that is updated in an effect. | `LandingPageContent.tsx:22-26` |
| `hooks/useCountryFileDownload.ts` | Reading the country before hydration shows the wrong state on a reload. | `DataContext.tsx:428-432` |
| `components/reusable/CountryFileDownloadButton.tsx` | Also used on the upload pages, whose behaviour must not change. | #263 |
| `components/page/landing/LandingStart.tsx` | The country may only change through `useCountryChange`, which handles farms and validation results. Removing the effect leaves the pills as the only path. | `LandingStart.tsx:35-36` |
| `components/page/landing/LandingPageContent.tsx` | Not edited. The steps must not re-render when the country changes. | `LandingPageContent.test.tsx:77-89`, `:186-219` |
| `components/reusable/Modals/ActionModal.tsx` | Shared by six callers: the new prop is optional. | `ActionModal.tsx:6-10` |
| `locales/{es,en}/home.json` | A key in only one locale fails the parity test. | `locales/locales.test.ts` |
| `test/renderWithData.tsx`, `test/renderLanding.tsx` | `makeDataContext` has no country by default, so tests that open a stage now need one. | `renderWithData.tsx:52` |

## Risks / Trade-offs

- [The country list failed or is empty, and a card opens a modal that asks to choose] → Closing it reveals the start bar, where the error or "Todavía no hay países disponibles" is shown.
- [One more click for Colombian users] → Accepted: it is the point of the change.
- [The page scrolls after closing even when the bar was already visible] → `scrollIntoView` moves it by what is left of the page at most; on a 1366×768 screen the page barely scrolls.
- [Between this change and the next one, the header still shows the selector and "Análisis" redirects without a reason] → Both land in the same PR.

## Migration Plan

Deploys with the web image. Rollback is a revert. A tab that already holds a country keeps it.

## Open Questions

None.
