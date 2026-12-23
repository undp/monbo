## Why

With report types, one country has several templates and examples, one per report. Today their file names carry only the country and the language (`m1-upload-file-template-co-es.xlsx`), so two downloads for different reports would get the same name and the user couldn't tell them apart in the downloads folder.

## What Changes

- When the chosen report is not the built-in one, every generated template and example adds `-<report id>` after the country code: `m1-upload-file-template-co-organico-es.xlsx`, `ejemplo-parcelas-con-coordenadas-co-organico.xlsx`, `ejemplo-parcelas-con-datos-co-organico.geojson`.
- The built-in report's names don't change, so the default fixtures, the sample reports and every existing test name stay valid.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `farm-upload`: the template and example names carry the chosen report's id when it isn't the built-in one.

## Impact

- Web: `src/utils/uploadTemplate.ts`, `src/config/uploadExamples.ts`, `src/utils/countryFiles.ts`, `src/hooks/useCountryFileDownload.ts`, and their tests.
- No API change.
