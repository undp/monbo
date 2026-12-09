Third change of the batch, after `generate-upload-templates` and `download-country-template` (no code may still call the removed functions). Groups 1, 2 and 3 write disjoint files.

## 1. Move the templates

Files: apps/web/public/files/m1-upload-file-template-es.xlsx, apps/web/public/files/m1-upload-file-template-en.xlsx, apps/web/public/files/m1-upload-file-template-geo-es.xlsx, apps/web/public/files/m1-upload-file-template-geo-en.xlsx, apps/web/src/test/fixtures/upload-templates/**, apps/web/src/test/files.ts, apps/web/src/utils/excel.ts

- [x] 1.1 `git mv` the four files to `apps/web/src/test/fixtures/upload-templates/`.
- [x] 1.2 `readTemplateFixture(locale, variant)` in `src/test/files.ts`.
- [x] 1.3 Remove `getUploadFileTemplatePath`, `getGeoUploadTemplatePath` and `loadTemplateHeaders` from `excel.ts` (`rg` shows no caller left outside tests).

## 2. Web tests

Files: apps/web/src/utils/excelTemplates.test.ts, apps/web/src/utils/uploadSources.test.ts, apps/web/src/components/page/uploadData/useUploadSources.test.tsx, apps/web/src/utils/uploadExamples.test.ts, apps/web/src/utils/resultsExport.test.ts, apps/web/src/utils/uploadTemplate.test.ts, apps/web/src/utils/publicFiles.test.ts

- [x] 2.1 Repoint every template read to `readTemplateFixture`, without changing what the tests assert.
- [x] 2.2 Test (`publicFiles.test.ts`, regression guard): `public/files/` holds no `m1-upload-file-template` file. Mutant: `git mv` one fixture back to `public/files/`, see the test red, and move it again.
- [x] 2.3 Run `pnpm test` from `apps/web`.

## 3. API, script, CI and docs

Files: apps/api/tests/regression/test_regression.py, apps/web/scripts/generate-upload-examples.py, .github/workflows/ci.yml, CLAUDE.md, apps/web/README.md

- [x] 3.1 `_TEMPLATE` path (design decision 2); run `uv run pytest tests/regression/test_regression.py -rs` from `apps/api` and check the two template tests run, not skipped.
- [x] 3.2 Script constant and header comment (design decision 2).
- [x] 3.3 `ci.yml` case line (design decision 2).
- [x] 3.4 `CLAUDE.md:112`: "The upload templates are generated in the browser from the selected country's fields (`utils/uploadTemplate.ts`); their fixed headers and examples are i18n keys, and the default ones are test fixtures in `src/test/fixtures/upload-templates/`." `apps/web/README.md:237`: the same idea in its list.
