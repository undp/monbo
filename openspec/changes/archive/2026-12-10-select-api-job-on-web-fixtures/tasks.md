> **Per-task exception:** `.github/workflows/ci.yml` has no automated test in this repository; task 1.2 is its manual verification, and this PR's own CI run is the end-to-end check.

## 1. Change detection

Files: .github/workflows/ci.yml

- [x] 1.1 Apply the design's decision to `ci.yml`.
- [x] 1.2 Copy the `case` block into a scratch script outside the repo and run it over these paths, one at a time: `apps/web/src/test/fixtures/defaultUploadFields.json`, `apps/web/src/test/fixtures/upload-examples/es/a.xlsx`, `apps/web/src/utils/excel.ts`, `apps/api/app/main.py`. Expected: both jobs, both, web only, api only. Record the output in the coder report.

## 2. Archive

Files: openspec/specs/continuous-integration/spec.md, openspec/changes/select-api-job-on-web-fixtures/**

- [x] 2.1 `openspec validate select-api-job-on-web-fixtures --strict`; `openspec archive select-api-job-on-web-fixtures --yes`; the main requirement names `apps/web/src/test/fixtures/` and has the new scenario.
