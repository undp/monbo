## Context

- The step's links are `HowToLink`s (`apps/web/src/components/page/uploadData/uploadStepStyles.ts:3-8`) rendered as `<a href download>` by `HowToSteps` (`HowToSteps.tsx:83-95`); the fields help is already a `<button>` with the same `HOW_TO_LINK` style (`:96-104`).
- The start page: `LandingSteps` is memoized so a country change doesn't re-render the step cards (`LandingSteps.tsx:74-81`, spec "Changing the country leaves the steps alone"; the test counts its renders, `LandingPageContent.test.tsx:8` and `:55-61`). Card 1's link is a `StepLink` of kind `download` (`StepCard.tsx:8-14`, rendered at `:166-169`). The pills set the `DataContext` country and Colombia is preselected (`LandingStart.tsx:32-44`), so `DataContext` loads the selected country's fields on the start page too (`apps/web/src/context/DataContext.tsx:405-418`).
- `useUploadFields()` returns `{fields, loading, error}` (`apps/web/src/hooks/useUploadFields.ts:10-23`).
- `file-saver`'s `saveAs` already saves generated files (`apps/web/src/components/page/admin/UsageDownloads.tsx:7`, `:52`).

## Goals / Non-Goals

**Goals:** one control downloads the selected country's template in both places, with the same three states; the step cards keep not re-rendering.

**Non-Goals:** see the proposal.

## Decisions

### 1. One hook, one control

`useUploadTemplateDownload(variant)` reads the selected country, `useUploadFields()` and the language, and returns:

- `status`: `"loading"` without a country or while the fields load; `"unavailable"` when they failed; `"ready"` otherwise;
- `download()`: builds `templateColumns` and `buildUploadTemplate` (change `generate-upload-templates`) and saves the blob with `saveAs` under `uploadTemplateFileName`.

`TemplateDownloadButton` (`components/reusable/`) takes `variant`, `label`, `sx` and an optional icon, renders a `<button type="button">` (disabled unless `ready`, `aria-busy` while loading) and, when `unavailable`, a caption under it: `common:uploadTemplate:unavailable` ("No pudimos cargar los campos de {{country}}. Recarga la página para descargar la plantilla." / en). Text uses `FONT_SIZE` (`config/typeScale.ts`).

Alternative rejected: passing `onClick`/`disabled` down as props. On the start page that would make `LandingSteps` follow the country and re-render the cards; a self-subscribed child keeps the cards still.

### 2. The step

`HowToLink` gets `template?: TemplateVariant` and `href` becomes optional: `HowToSteps` renders a template link as `TemplateDownloadButton` with `HOW_TO_LINK` and the download icon. `FarmsUploadStep` passes `template: "coordinates"` for method 1 and `"geo"` for method 3 instead of the static paths.

### 3. The start page

`StepLink` gets a `kind: "template"` without `href`, rendered by `StepCard` as `TemplateDownloadButton` with the card's `linkSx` and its "↓". `LandingSteps` uses it for card 1. The card's other links are unchanged.

## API contract

N/A: uses `GET /fields`, already loaded by `DataContext`.

## Data shape

N/A.

## Cross-stack wiring

N/A: web only.

## Signal tracing

N/A.

## Hazards (Step 2b)

- `apps/web/src/components/page/landing/LandingSteps.tsx` and `StepCard.tsx`: re-rendering the cards on a country change replays their entrance animation (spec "Changing the country leaves the steps alone", guarded by `LandingPageContent.test.tsx:55-61`).
- `apps/web/src/components/page/uploadData/FarmsUploadStep.tsx`: shared by both stages' upload pages; the test helper renders with `uploadFields: null` (`apps/web/src/test/renderWithData.tsx:45`), which now means "loading" when a country is set. History #97, #147, #148: no other known hazard.
- `HowToSteps.tsx`, `uploadStepStyles.ts`: none known.
- `apps/web/src/locales/{es,en}/common.json`: parity test; tú.
- New files: none.

## Risks / Trade-offs

- [The fields fail and the user can't get a template] → the message says to reload; the decision (2026-12-09) prefers no template to a wrong one.
- [A slow `GET /fields` delays the start page's download] → the button is disabled only until the response; the cards don't wait for it.

## Migration Plan

None.
