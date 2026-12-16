## Why

With no country preselected (`explicit-country-on-start-page`), two ways in still skip the explanation. "Análisis" in the header leads to a module page that sends the user back to the start page without a word (`apps/web/src/components/reusable/RequireCountry.tsx:20-24`), and so does a direct link. The header's country selector on the start page also duplicates the "¿Dónde produces?" pills (`apps/web/src/components/reusable/Header/index.tsx:51-53`), so the page has two places for the same choice.

## What Changes

- The header hides the country selector on the start page, with or without a country. Every other page keeps it.
- On the start page without a country, "Análisis" opens the country explanation instead of leaving, in the bar and in the narrow-screen menu.
- A module page opened without a country still redirects to the start page, which now shows the explanation.

## Non-goals

- The modal itself, its texts and the start bar: `explicit-country-on-start-page`.
- Returning to the module page the user asked for after they choose a country.
- The admin's header, which already shows no selector.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `landing-page`: the start page's header has no country selector.
- `country-selection`: where the header selector shows; the module pages' redirect explains itself.
- `site-navigation`: "Análisis" without a country on the start page; the narrow header of the start page.

## Impact

- Web only: `MainNavigation`, `HeaderNavigation`, `RequireCountry`, a comment in `CountryMenu`, and their tests.
- No API, contract, environment variable, dependency or infrastructure change.
- `docs/onboarding.md` says the header shows the country on the start page too: the `documenter` updates it once the batch is closed.
