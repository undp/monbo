## Notes for the coder

- Web only. Do not touch the static files under `public/files/examples/`, the Python script or the API test: `retire-static-upload-examples` moves them.
- Mutants run from `apps/web` with
  `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <s> --replace <s> --test <t> --expect red`.
  Keep the identifiers of design D1–D3 (`exampleRows`, `buildCountryFile`, `CountryFile`, `useCountryFileDownload`, `CountryFileDownloadButton`, `hideUnavailable`); adapt a `--find` to the equivalent line if the code must differ, and say so.
- Add to `src/test/files.ts` a `readExampleFixture(locale, example)` that reads the static example through `readPublicFile` (`retire-static-upload-examples` repoints it).
- Groups write disjoint files except the locales (groups 2 and 3) and `uploadExamples.test.ts` (group 4 only). Informative; run them in order.

## 1. Example data and rows

Files: apps/web/src/utils/uploadExampleFarms.ts, apps/web/src/utils/countryFiles.ts, apps/web/src/utils/countryFiles.test.ts, apps/web/src/utils/uploadTemplate.ts, apps/web/src/utils/uploadTemplate.test.ts, apps/web/src/config/uploadExamples.ts, apps/web/src/test/files.ts

- [x] 1.1 `uploadExampleFarms.ts` (D1): copy the E1 and E3 farms from the static `es` files (`ejemplo-fincas-con-coordenadas.xlsx`, `ejemplo-datos-produccion-por-id.xlsx`), coordinates as their cell text.
- [x] 1.2 `buildUploadTemplate(columns, t, language, rows = [])` writes `rows` from row 4. Test in `uploadTemplate.test.ts`: with rows, row 4 has them; without, the default template still equals the fixtures (**regression guard**, existing tests).
  - Mutant: `--file src/utils/uploadTemplate.ts --find "rows.forEach(" --replace "[].forEach("` → red (adapt to the loop that writes the rows).
- [x] 1.3 `exampleRows` and `buildCountryFile` (D2), and the example names in `config/uploadExamples.ts` (`exampleFileName(file, country, language)`). Tests in `countryFiles.test.ts` (**fix**: none exist):
  - default fields, `example`, `es`: 5 rows, IDs `E1-001`…`E1-005`, the date `14/02/2025` on the first, quantity the number `1850`, the document only on the first, association empty on the third and fifth;
  - `exampleGeo`: no coordinate columns, IDs `E3-…`;
  - required `association` → every row has one; required `documents` → every row has a document link;
  - custom `text` with example `{es: "RFA-1"}` → `RFA-1` in `es`, the fixed text in `en`; with a 600-character example → the fixed text; `number` → `100`; `date` → the farm's day; `link` → `https://www.example.org/E1-001`; a disabled custom field → no column;
  - names: `ejemplo-fincas-con-coordenadas-co.xlsx`, `example-production-data-by-id-co.xlsx`, `m1-upload-file-template-geo-co-es.xlsx`.
  - Write the fill of a required builtin as `const fillEveryFarm = field.enabled && field.required;` and run the mutant `--file src/utils/countryFiles.ts --find "const fillEveryFarm = field.enabled && field.required;" --replace "const fillEveryFarm = false;"` → red.

## 2. One download for templates and examples

Files: apps/web/src/hooks/useCountryFileDownload.ts, apps/web/src/hooks/useCountryFileDownload.test.tsx, apps/web/src/components/reusable/CountryFileDownloadButton.tsx, apps/web/src/components/reusable/CountryFileDownloadButton.test.tsx, apps/web/src/components/page/landing/StepCard.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 2.1 `git mv` the hook, the button and their tests to the new names; implement D3 (`file` prop, `hideUnavailable`). Keep every existing test, with `file="template"` / `"templateGeo"` (**regression guard**).
- [x] 2.2 New tests: `file="example"` saves `ejemplo-fincas-con-coordenadas-co.xlsx` once when ready; `hideUnavailable` renders no message when the fields failed (and the button is disabled).
  - Mutant: `--file src/components/reusable/CountryFileDownloadButton.tsx --find "!hideUnavailable &&" --replace ""` → red.
- [x] 2.3 The landing's `StepCard` passes `file="template"`; `LandingPageContent.test.tsx` stays green.

## 3. The upload step

Files: apps/web/src/components/page/uploadData/HowToSteps.tsx, apps/web/src/components/page/uploadData/uploadStepStyles.ts, apps/web/src/components/page/uploadData/FarmsUploadStep.tsx, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx, apps/web/src/locales/es/common.json, apps/web/src/locales/en/common.json

- [x] 3.1 `HowToLink.file`, `HowToSteps` with one `common:farmsUpload:filesUnavailable` message (both locales), card 1 = template + example, card 3 = template + static KML + Excel example.
- [x] 3.2 Tests in `FarmsUploadStep.test.tsx`:
  - **fix**: card 1's "Ver ejemplo" is a button that saves `ejemplo-fincas-con-coordenadas-co.xlsx`, and no link points to `/files/examples/…xlsx`;
  - **fix**: card 3's "Ejemplo Excel" saves `ejemplo-datos-produccion-por-id-co.xlsx`; "Ejemplo KML" is still a link to the static KML;
  - **fix**: with the fields failed, card 1 shows the message once and both its buttons are disabled.
  - Mutant: `--file src/components/page/uploadData/FarmsUploadStep.tsx --find "file: \"example\"" --replace "href: examples.excel"` → red (adapt to the final line).

## 4. The examples upload

Files: apps/web/src/utils/uploadExamples.test.ts

- [x] 4.1 **regression guard** (parity): for `es` and `en`, the generated `example` and `exampleGeo` with the default fields, read by `readExcelSource` / `readGeoFileWithExcel` (with the static KML), give exactly the rows that the static files (`readExampleFixture`) give.
  - Mutant: `--file src/utils/uploadExampleFarms.ts --find "1850" --replace "1851"` → red.
- [x] 4.2 **fix**: with fields that add required custom fields of the four types and make `association`, `region` and `documents` required, both generated examples upload without errors (`sourceErrors` empty), with 5 rows and the four values in `attributes`.
- [x] 4.3 Keep the geo cases (GeoJSON, Shapefile, KML) as they are.

## 5. Verify

- [x] 5.1 From `apps/web`: `pnpm exec vitest run` on the touched tests plus `src/locales/locales.test.ts` and `src/config/typeScale.test.ts`; `pnpm exec tsc --noEmit`; `pnpm run lint`.
