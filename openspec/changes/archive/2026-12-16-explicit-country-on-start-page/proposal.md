## Why

The start page preselects Colombia (`apps/web/src/components/page/landing/LandingStart.tsx:15`, effect at `:39-44`), so a producer from another country can start, upload and analyse under the wrong country without ever having chosen one. The country decides the layers, the upload fields and the country alerts, so a wrong one gives a wrong result that looks right. The December 2026 QA round reported it (finding 12).

## What Changes

- The start page selects no country by itself. The start button reads "Empezar" until the user picks a pill, then "Empezar en {país}".
- Without a country, "Empezar", step card 1, step card 2 and "Descargar plantilla" open a modal that explains that the country of production comes first. It only explains: one button, "Entendido", and no country list.
- Closing the modal brings the start bar into view and focuses the first pill.
- A country chosen earlier in the tab stays selected, as today.

## Non-goals

- The header: its country selector on the start page, its "Análisis" link, and the redirect of the module pages. They are the next change of this batch, `country-prompt-in-header-and-redirects`.
- Choosing the country inside the modal, or resuming the pressed step after the choice. The user decided the modal only explains.
- Changing how the country is stored, changed after an analysis, or sent to the API.
- The other QA findings.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-page`: no preselected country; the step cards, the template download and the start button without a country; the new country explanation.
- `country-selection`: a new tab has no country until the user chooses one; the start page has no default.

## Impact

- Web only: `DataContext`, the start page, `useStageEntry`, `useCountryFileDownload` and its button, `ActionModal`, and the `home` texts in both languages.
- No API, contract, environment variable, dependency or infrastructure change.
- `docs/onboarding.md:56` says "Colombia is preselected": the `documenter` updates it once the batch is closed.
