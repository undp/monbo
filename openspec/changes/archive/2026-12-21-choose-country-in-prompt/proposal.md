## Why

Without a selected country, the start page's modal "Primero elige el país de producción" only explains: its one button, "Entendido", closes it and sends the user to the "¿Dónde produces?" bar, where they choose a pill and press the step again (`apps/web/src/components/page/landing/LandingStart.tsx:157-174`). That is two extra actions to do what they already asked for, and the action that opened the modal is forgotten. A direct link to a flow page is forgotten too: the redirect only opens the modal (`apps/web/src/components/reusable/RequireCountry.tsx:21-26`). The user now wants the modal to let them choose the country and carry on. This reverses a decision recorded in `openspec/changes/archive/2026-12-16-explicit-country-on-start-page/proposal.md` ("The user decided the modal only explains").

## What Changes

- The modal lists the countries as the start bar's pills, under "¿Dónde produces?". Choosing a pill only marks it.
- Its actions become "Cancelar" and "Continuar en {país}". The latter is "Continuar", and disabled, until a pill is marked. "Entendido" goes away.
- "Continuar en {país}" sets the country, the same way the start bar does, and resumes what opened the modal:
  - "Empezar", step card 1 and step card 2 open their stage's upload page;
  - "Análisis" in the header opens the page that link points to;
  - "Descargar plantilla" downloads the chosen country's template once its upload fields arrive;
  - a flow page opened without a country (the redirect) opens that page.
- Closing without choosing (Cancelar, Escape, a click outside, the close button) only closes. The start bar no longer scrolls into view and the first pill no longer gets the focus.
- The description drops "Elígelo en «¿Dónde produces?», en esta página".

## Non-goals

- The start bar, its pills and "Empezar en {país}": unchanged.
- Changing a country that is already selected, and the restart confirmation after an analysis.
- The header's country selector on the other pages.
- Showing the modal anywhere other than the start page.
- Remembering the resumed action across a reload or a language change: the modal's state stays out of `KeptKey`, as today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-page`: the requirement "Country explanation before starting" becomes a choice of country that resumes the action that opened it.
- `country-selection`: after the redirect from a flow page, choosing the country in the modal opens the page that was asked for.

## Impact

- Web only: `DataContext`, `LandingStart` and a new `CountryPromptModal`, `useStageEntry`, `CountryFileDownloadButton`, `MainNavigation`, `RequireCountry`, the `home` texts in both languages, and their tests.
- No API, contract, environment variable, dependency or infrastructure change.
