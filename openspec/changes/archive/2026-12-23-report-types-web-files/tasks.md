Groups 1–2 write disjoint files. Group 3 writes test files only. Run web commands from `apps/web`. Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <file> --find <find> --replace <replace> --test <test>`.

## 1. Names

Files: apps/web/src/utils/uploadTemplate.ts, apps/web/src/config/uploadExamples.ts

- [x] 1.1 Give `uploadTemplateFileName` and `exampleFileName` the `report` parameter per design D1, and update their doc comments with an example name.

## 2. Passing the report

Files: apps/web/src/utils/countryFiles.ts, apps/web/src/hooks/useCountryFileDownload.ts

- [x] 2.1 Add `report` to `BuildContext` and pass it to every name in `buildCountryFile` (D1).
- [x] 2.2 In `useCountryFileDownload`, compute and pass `report` exactly as in D1, and add it to the callback's dependencies.

## 3. Tests

Files: apps/web/src/utils/uploadTemplate.test.ts, apps/web/src/config/uploadExamples.test.ts, apps/web/src/utils/countryFiles.test.ts, apps/web/src/hooks/useCountryFileDownload.test.tsx

- [x] 3.1 Pass `null` in the existing calls; their expected names stay as they are (**regression guards**: the built-in report's names don't change).
- [x] 3.2 `uploadTemplate.test.ts` and `config/uploadExamples.test.ts`, **fix tripwires**: `uploadTemplateFileName("CO", "es", "geo", "organico")` is `m1-upload-file-template-geo-co-organico-es.xlsx`, and the method 1 Spanish example name with `organico` is `ejemplo-parcelas-con-coordenadas-co-organico.xlsx`. Mutants: `--find 'const reportPart = report ? `-${report}` : "";' --replace 'const reportPart = "";'` on `src/utils/uploadTemplate.ts` with `src/utils/uploadTemplate.test.ts`, and on `src/config/uploadExamples.ts` with `src/config/uploadExamples.test.ts`.
- [x] 3.3 `countryFiles.test.ts`, **fix tripwire**: `buildCountryFile("exampleGeojson", {..., report: "organico"})` is named `ejemplo-parcelas-con-datos-co-organico.geojson`.
- [x] 3.4 `useCountryFileDownload.test.tsx`, **fix tripwire**: with EUDR and `organico` in the context and `organico` chosen, the saved template is `m1-upload-file-template-co-organico-es.xlsx`; with the built-in chosen, `m1-upload-file-template-co-es.xlsx`. Mutant: `--file src/hooks/useCountryFileDownload.ts --find '!chosen.builtin' --replace 'chosen.builtin' --test src/hooks/useCountryFileDownload.test.tsx`.
- [x] 3.5 Done when `pnpm exec tsc --noEmit`, `pnpm run lint`, `pnpm test` and `pnpm run build` pass.
