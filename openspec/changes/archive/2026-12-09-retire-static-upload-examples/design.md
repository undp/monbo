## Context

- Readers of the static examples, after `generate-excel-upload-examples` and `generate-geojson-upload-example`:
  - web: `readExampleFixture(locale, example)` in `apps/web/src/test/files.ts` (added by `generate-excel-upload-examples`, reading `public/` through `readPublicFile`, `:8-9`) and `apps/web/src/utils/uploadExamples.test.ts`, which also reads the KML and the Shapefile through the card's paths;
  - API: `apps/api/tests/modules/farms/test_upload_examples.py`, one `EXAMPLES_DIR` for every file (`:24-35`, names `:37-52`), skipped when `apps/web` is absent;
  - the generator, `apps/web/scripts/generate-upload-examples.py`: `FILES / "examples" / language` for every example (`:454-464`), the fixtures' folder `TEMPLATES` (`:47-49`);
  - CI: `apps/web/public/files/*` and `apps/web/src/test/fixtures/upload-templates/*` select both jobs (`.github/workflows/ci.yml:72-73`);
  - the guard `apps/web/src/utils/publicFiles.test.ts:5-9` (templates only);
  - `apps/web/public/files/examples/README.md`: the table of files and step 2 of the sample report ("Upload `ejemplo-fincas-con-coordenadas.xlsx`").

## Goals / Non-Goals

**Goals:** no generated example under `public/`; every reader still works; the default examples stay pinned.

**Non-Goals:** see the proposal.

## Decisions

### D1. Fixtures, not deletion

`git mv` the six files to `apps/web/src/test/fixtures/upload-examples/{es,en}/`, keeping their names. `readExampleFixture` reads from there. Same reasoning as `retire-static-templates` D1: the API test and the parity tests need the reference, and rebuilding it in Python from the web's data would duplicate the generator.

### D2. Paths

- API test: `FIXTURES_DIR` for `option1`, `option3` and `geojson`, `EXAMPLES_DIR` for `kml` and `shapefile`, both resolved like today and skipped together when `apps/web` is missing. `_path(language, example)` picks the folder by example.
- Generator: `FIXTURE_EXAMPLES = …/src/test/fixtures/upload-examples` for `write_option_1`, `write_geojson` and `write_option_3_excel`; `public/files/examples` for the Shapefile and the KML. Its header comment says which are fixtures and why.
- CI: `apps/web/src/test/fixtures/upload-examples/*) api=true; web=true ;;` before `apps/web/*`.

### D3. Guard

`publicFiles.test.ts` lists `public/files/examples/{es,en}/` and fails on any `.xlsx` or `.geojson`.

### D4. The sample report README

The table lists the KML, the Shapefile and the sample reports, and says the Excel and GeoJSON examples are generated in the browser (default ones in the fixtures). Step 2 becomes: download "Ver ejemplo" / "See example" from the Excel card, with Costa Rica selected and its default fields, and upload it.

## API contract / Data shape / Cross-stack wiring

N/A: no route or contract change; the API test reads the same files from another path.

## Signal tracing

N/A.

## Hazards (Step 2b)

- `apps/api/tests/modules/farms/test_upload_examples.py`: the paths are found from the repo root and the module is skipped when `apps/web` is missing (`:24-35`); a wrong path skips silently instead of failing. Task 2.3 checks that it runs (not skipped) locally.
- `.github/workflows/ci.yml`: change detection must fail open; the new line goes before `apps/web/*` or it never matches (as in `retire-static-templates`).
- `apps/web/scripts/generate-upload-examples.py`: deterministic output; the paths change, not the content.
- `apps/web/src/components/page/landing/sampleReports.test.ts`: reads the sample PDFs in `public/files/examples/`; they don't move.
- `apps/web/public/files/examples/README.md`: no runtime.

## Risks / Trade-offs

- Someone edits a fixture expecting to change the downloaded example → the README and the generator's comment say they are fixtures; the parity tests fail if they and the browser disagree.

## Migration Plan

None. An example downloaded before keeps uploading.
