## Why

The start page's card 1 offers «Descargar plantilla», which saves the country's template for the built-in report. With report types, the template depends on the report, and the report is chosen in the upload step. A template from the start page would silently be the EUDR one. The user decided to remove the link.

That link was the only control that could ask for a country before a download: every other template or example button lives in the upload step, where a country is always selected. The country prompt's "resume a download" path and the download button's "no country" branch become unreachable, so they go too.

## What Changes

- Card 1 loses «Descargar plantilla» and has no link. Cards 2 and 3 keep theirs, aligned at the bottom.
- The country prompt resumes only page openings (`CountryPromptResume` keeps only `navigate`).
- `CountryFileDownloadButton` is disabled without a country instead of opening the prompt.
- The `home.landing.steps.validation.link` texts are removed.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `landing-page`: card 1 has no template link, and the country explanation no longer resumes a template download.

## Impact

- Web: `src/components/page/landing/LandingSteps.tsx`, `StepCard.tsx`, `CountryPromptModal.tsx`, `src/components/reusable/CountryFileDownloadButton.tsx`, `src/context/DataContext.tsx` (one type), `src/locales/{es,en}/home.json`, and their tests.
- The sample reports ("Ver ejemplo de reporte") don't change.
