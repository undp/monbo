## Why

Since EUDR-11 (#203, PR #224), changing the country before a territorial analysis drops the
polygon validation results, because their country alerts were computed for the previous
country (`apps/web/src/hooks/useCountryChange.ts:48`). The hook only navigates when its caller
passes `navigateTo` (`useCountryChange.ts:59`), and neither caller does
(`components/reusable/CountryMenu.tsx:70`, `components/page/landing/LandingStart.tsx:97`). A
user who changes the country from the header while on the stage 1 results page
(`/polygons-validation`) stays there with every count at 0 and nothing to act on. They should
land on stage 1's upload page, with their farms still listed, ready to press "Validar
polígonos" again, and be told why.

## What Changes

- Changing the country before an analysis, while on the validation results page with
  validation results loaded, navigates to `/polygons-validation/upload-data` in the current
  language. The farms and the upload list stay, as today.
- Whenever a country change before an analysis drops existing validation results, on any page,
  an `info` notice says the validation was cleared because it checked the previous country,
  and asks the user to validate again.
- Every other page stays where it is: stage 1's upload page, stage 2's upload and layers pages
  (which already work without a validation, as a direct entry), the start page and the
  methodology page.
- New i18n key `common:countrySelection:validationCleared` in `es` and `en`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `country-selection`: the requirement "Changing the country before an analysis" adds where
  the user lands and the notice shown when the validation results are dropped.

## Impact

- `apps/web/src/hooks/useCountryChange.ts` (navigation and notice), its test
  `useCountryChange.test.tsx`, and the `common` locale files in `es` and `en`.
- No API, contract, environment variable or dependency change.
- `docs/onboarding.md` §2.2 describes the country change (line 56); the `documenter` stage
  updates it in this PR. `/documentation` does not describe it.

## Non-goals

- Keeping the manual validations (validated overlaps) across a country change: the user
  already accepted losing them in PR #224.
- Re-running the validation automatically after the change: the user presses "Validar
  polígonos" themselves.
- Changing the behaviour after an analysis (restart modal) or the stage 2 pages.
- Removing the unused `navigateTo` option of `requestCountryChange`.
