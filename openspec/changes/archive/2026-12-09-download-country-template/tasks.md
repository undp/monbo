Second change of the batch; uses `templateColumns`, `buildUploadTemplate` and `uploadTemplateFileName` from `generate-upload-templates`. Groups 1, 2 and 3 write disjoint files. Run `pnpm exec vitest run <path>` from `apps/web`; mock `file-saver` in tests, never `fetch`.

## 1. The hook and the control

Files: apps/web/src/hooks/useUploadTemplateDownload.ts, apps/web/src/hooks/useUploadTemplateDownload.test.tsx, apps/web/src/components/reusable/TemplateDownloadButton.tsx, apps/web/src/components/reusable/TemplateDownloadButton.test.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 1.1 Add `common:uploadTemplate:unavailable` to both locales (tú).
- [x] 1.2 `useUploadTemplateDownload(variant)` (design decision 1).
- [x] 1.3 `TemplateDownloadButton` (design decision 1).
- [x] 1.4 Test (hook): `status` is `loading` without a country and while the fields are null without error, `unavailable` with `uploadFieldsError`, `ready` with fields; `download()` calls `saveAs` with a blob and `m1-upload-file-template-co-es.xlsx` (or `-geo-` for the `geo` variant). Mutant: return `ready` when `error` is true.
- [x] 1.5 Test (control): disabled while loading; disabled with the unavailable message naming the country when the fields failed; pressing it when ready calls `saveAs` once. Mutant: drop `disabled` for `unavailable`.

## 2. The step

Files: apps/web/src/components/page/uploadData/uploadStepStyles.ts, apps/web/src/components/page/uploadData/HowToSteps.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx

- [x] 2.1 `HowToLink.template?: TemplateVariant`, optional `href`; `HowToSteps` renders template links with `TemplateDownloadButton` (design decision 2).
- [x] 2.2 `FarmsUploadStep`: method 1 `template: "coordinates"`, method 3 `template: "geo"`; drop the static paths.
- [x] 2.3 Test: with CO's fields loaded, method 1's "Plantilla" saves `m1-upload-file-template-co-es.xlsx` and method 3's `m1-upload-file-template-geo-co-es.xlsx`; with `uploadFieldsError` both are disabled and the message shows; no link points to `/files/m1-upload-file-template`. Mutant: pass `"coordinates"` for method 3.

## 3. The start page

Files: apps/web/src/components/page/landing/StepCard.tsx, apps/web/src/components/page/landing/LandingSteps.tsx, apps/web/src/components/page/landing/LandingPageContent.test.tsx

- [x] 3.1 `StepLink` `kind: "template"` rendered with `TemplateDownloadButton` (design decision 3); card 1 uses it.
- [x] 3.2 Test: replace "downloads the %s template": with CO selected and its fields in the context, "Descargar plantilla" / "Download template" is a button that saves `m1-upload-file-template-co-es.xlsx` / `-co-en.xlsx`; with `uploadFieldsError` it is disabled with the message. Mutant: use the `geo` variant on the start page.
- [x] 3.3 Test (regression guard): the existing render-count test still passes when the fields arrive after the first render and when the country changes (the steps' render count doesn't grow). Mutant: read `useUploadFields()` in `LandingSteps`.

## 4. Checks

Files: (none: commands only)

- [x] 4.1 From `apps/web`: the test files above, `src/locales/locales.test.ts`, `src/config/typeScale.test.ts`, `pnpm exec tsc --noEmit`, `pnpm run lint`.
