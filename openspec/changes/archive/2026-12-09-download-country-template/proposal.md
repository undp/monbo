## Why

The upload step (methods 1 and 3) and the start page link the static templates (`apps/web/src/components/page/uploadData/FarmsUploadStep.tsx:196` and `:204`, `apps/web/src/components/page/landing/LandingSteps.tsx:136`), which ignore the selected country's fields. The user decided on 2026-12-09 that every template download must be the one generated from the country's saved configuration, the start page's included, and that a template must not be offered when the country's fields can't be loaded. CAMPOS-4 of undp/monbo#236 (undp/monbo#240), second change; it uses the generator of `generate-upload-templates`.

## What Changes

- Methods 1 and 3 and the start page's card 1 download the selected country's generated template (method 3: the variant without coordinates).
- The start page uses the country already selected with its pills (Colombia preselected, `apps/web/src/components/page/landing/LandingStart.tsx:38-44`).
- While the country's fields load, the download is disabled. If they can't be loaded, it stays disabled with a message (es/en). No download falls back to a static file.
- Only the download control follows the country: the start page's step cards still don't re-render on a country change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: the step's template downloads follow the selected country and its fields' state.
- `landing-page`: card 1's "Descargar plantilla" downloads the selected country's template; only that control follows the country.

## Non-goals

- Moving the static files out of `public/`: change `retire-static-templates`.
- The reader: change `read-excel-by-country-fields`.
- A retry button for `GET /fields`: reloading the page fetches them again.
- The example files of each method (`public/files/examples/`): they stay the default configuration's examples.

## Impact

- New `apps/web/src/hooks/useUploadTemplateDownload.ts` and `apps/web/src/components/reusable/TemplateDownloadButton.tsx`, with tests.
- `FarmsUploadStep.tsx`, `HowToSteps.tsx`, `uploadStepStyles.ts`, `LandingSteps.tsx`, `StepCard.tsx` and their tests.
- `apps/web/src/locales/{es,en}/common.json`: the unavailable message.
