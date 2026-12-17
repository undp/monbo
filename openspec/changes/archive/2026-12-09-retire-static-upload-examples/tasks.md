## Notes for the coder

- Runs after `generate-excel-upload-examples` and `generate-geojson-upload-example`.
- Move with `git mv`, so the binary files keep their history; don't regenerate them.
- The API test needs the API's environment: `uv sync --frozen` in `apps/api` if `.venv` is missing (no new dependency).
- Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <s> --replace <s> --test <t> --expect red`.

## 1. Move the files and the web's readers

Files: apps/web/src/test/fixtures/upload-examples/**, apps/web/public/files/examples/es/**, apps/web/public/files/examples/en/**, apps/web/src/test/files.ts, apps/web/src/utils/publicFiles.test.ts, apps/web/src/utils/uploadExamples.test.ts, apps/web/src/config/uploadExamples.ts

- [x] 1.1 `git mv` the six files (D1). Point `readExampleFixture` at `src/test/fixtures/upload-examples/<locale>/`. Remove from `config/uploadExamples.ts` the static paths no longer linked (keep `kml` and `shapefile`).
- [x] 1.2 **fix**: in `publicFiles.test.ts`, a test that lists `public/files/examples/es` and `en` and expects no `.xlsx` nor `.geojson` (red before the move).
  - No code mutant: the guard is pinned by seeing it red on the tree before the move.
- [x] 1.3 `uploadExamples.test.ts` and the parity tests stay green with the new path (**regression guard**).

## 2. Generator, API test and CI

Files: apps/web/scripts/generate-upload-examples.py, apps/api/tests/modules/farms/test_upload_examples.py, .github/workflows/ci.yml, apps/web/public/files/examples/README.md

- [x] 2.1 Generator paths and header comment (D2). Check by reading: `write_option_1`, `write_geojson` and `write_option_3_excel` write under the fixtures; the Shapefile and the KML under `public/files/examples`.
- [x] 2.2 API test paths (D2).
- [x] 2.3 From `apps/api`: `uv run pytest tests/modules/farms/test_upload_examples.py -rs` passes with **no** skipped test (**regression guard**); `uv run ruff check .`, `uv run black --check .`.
- [x] 2.4 CI line (D2), before `apps/web/*`.
- [x] 2.5 README (D4).

## 3. Verify

- [x] 3.1 From `apps/web`: `pnpm exec vitest run src/utils/publicFiles.test.ts src/utils/uploadExamples.test.ts src/utils/countryFiles.test.ts src/components/page/landing`; `pnpm exec tsc --noEmit`; `pnpm run lint`.
- [x] 3.2 `git grep -n "files/examples/.*\\(xlsx\\|geojson\\)"` finds no link in `src/` outside tests.
