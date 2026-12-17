## Context

- Readers of the static templates (2026-12-09), after `generate-upload-templates` and `download-country-template`:
  - web tests through `readPublicFile` (`apps/web/src/test/files.ts:8`) with `getUploadFileTemplatePath`/`getGeoUploadTemplatePath`: `excelTemplates.test.ts`, `uploadSources.test.ts:61`, `useUploadSources.test.tsx:107` and `:120`, `uploadExamples.test.ts:56`, `resultsExport.test.ts:264`, `uploadTemplate.test.ts` (new);
  - the API: `_TEMPLATE` in `apps/api/tests/regression/test_regression.py:39-43`, skipped when `apps/web` is absent;
  - `apps/web/scripts/generate-upload-examples.py`: `main_template` reads `FILES / m1-upload-file-template-<lang>.xlsx` (`:194-195`, `FILES` at `:44`) and `write_geo_template` writes option 3's next to it (`:300-304`); examples go to `public/files/examples/`;
  - CI: `apps/web/public/files/*` selects both jobs (`.github/workflows/ci.yml:71-72`).
- `CLAUDE.md:112` says "The upload templates in `public/files/` exist per locale"; `apps/web/README.md:237` lists "the real upload templates in `public/files/`".

## Goals / Non-Goals

**Goals:** no template under `public/`; every reader still works; the default template stays pinned by the fixtures.

**Non-Goals:** see the proposal.

## Decisions

### 1. Fixtures, not deletion

The files move to `apps/web/src/test/fixtures/upload-templates/` with their names. `src/test/files.ts` gets `readTemplateFixture(locale, variant)`. The parity test of `generate-upload-templates` then compares the generated default against them: the fixtures are the frozen record of the template before per-country fields.

Alternative rejected: deleting them. The API's regression suite would lose the reference it checks `regression_farms.xlsx` against, and the parity test its expected value; rebuilding them in Python from i18n would duplicate the generator.

### 2. Paths

- API: `_TEMPLATE = Path("apps/web/src/test/fixtures/upload-templates/m1-upload-file-template-es.xlsx")`, same skip rule.
- Script: a `TEMPLATES = WEB / "src" / "test" / "fixtures" / "upload-templates"` constant for reading the main template and writing option 3's; examples unchanged. Its header comment says the templates are fixtures and the downloadable ones are generated in the browser. The script isn't run in this change: moving files doesn't change its output.
- CI: `apps/web/src/test/fixtures/upload-templates/*) api=true; web=true ;;` before `apps/web/*`.

### 3. A guard

A web test lists `public/files/` and fails on any `m1-upload-file-template` file, so a template can't be served again by accident.

## API contract / Data shape / Cross-stack wiring

N/A: no route, data or contract change. The API test reads the same file from its new path.

## Signal tracing

N/A.

## Hazards (Step 2b)

- `apps/api/tests/regression/test_regression.py`: the path is resolved from the repo root and skipped when `apps/web` is missing (`:36-43`); a wrong path silently skips the test instead of failing. The task checks it runs (not skipped) locally.
- `.github/workflows/ci.yml`: change detection must fail open (spec "Change detection decides which package jobs run"); the new case line goes before `apps/web/*`, or it never matches.
- `apps/web/scripts/generate-upload-examples.py`: deterministic output; the moved path must not change what it writes.
- Test files: none known.
- `CLAUDE.md`, `apps/web/README.md`: no runtime.

## Risks / Trade-offs

- [Someone edits the fixtures expecting to change the downloaded template] → `CLAUDE.md` and the folder's place under `src/test/` say they are fixtures; the parity test fails if they and the generator disagree.

## Migration Plan

None. A user with a template downloaded before keeps uploading it: the reader accepts the fixed names (`read-excel-by-country-fields`).
