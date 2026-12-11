Group 1 writes the sources and the renamed files; group 2 writes only tests. They are disjoint.

## 1. Rename the Spanish examples

Files: apps/web/scripts/generate-upload-examples.py, apps/web/src/config/uploadExamples.ts, apps/web/src/test/files.ts, apps/web/public/files/examples/README.md, apps/web/public/files/examples/es/*, apps/web/src/test/fixtures/upload-examples/es/*

- [x] 1.1 `git mv` the four Spanish files:
  - `src/test/fixtures/upload-examples/es/ejemplo-fincas-con-coordenadas.xlsx` → `ejemplo-parcelas-con-coordenadas.xlsx`
  - `src/test/fixtures/upload-examples/es/ejemplo-fincas-con-datos.geojson` → `ejemplo-parcelas-con-datos.geojson`
  - `public/files/examples/es/ejemplo-fincas-con-datos-shapefile.zip` → `ejemplo-parcelas-con-datos-shapefile.zip`
  - `public/files/examples/es/ejemplo-fincas-por-id.kml` → `ejemplo-parcelas-por-id.kml`
- [x] 1.2 In the generator's `NAMES["es"]`: the four names above, `shapefile_polygons` → `parcelas_poligonos`, `shapefile_points` → `parcelas_puntos`, `kml_document` → "Parcelas de ejemplo (unidas por ID al Excel)". Update any comment of the script that names the old files. **Do not run the generator**: it is stale on `dev` (coordinate columns, `:60-62`) and rewrites unrelated fixtures.
- [x] 1.3 Edit the two static files by hand instead:
  - KML: replace `<name>Fincas de ejemplo (unidas por ID al Excel)</name>` with `<name>Parcelas de ejemplo (unidas por ID al Excel)</name>`; nothing else.
  - Shapefile zip: rewrite it with the same members, contents and order, renaming `fincas_poligonos.*` → `parcelas_poligonos.*` and `fincas_puntos.*` → `parcelas_puntos.*`, the way the generator's `write_zip` writes (`:176-183`: `ZIP_DEFLATED`, `date_time=(2026, 11, 1, 0, 0, 0)`, `external_attr = 0o644 << 16`). The members' bytes don't contain their names, so only the names change.
  Done: `git status` shows the four renames (the KML and the zip also modified), no name with "fincas" under `public/files/examples/` or `src/test/fixtures/upload-examples/` or inside the zip (`unzip -l`), and no change under `en/`.
- [x] 1.4 `uploadExamples.ts`: `FILES.es` and `EXAMPLE_NAMES.example.es` / `exampleGeojson.es` to the new names.
- [x] 1.5 `src/test/files.ts`: `EXAMPLE_FIXTURES.es.excel` / `.geojson` to the new names.
- [x] 1.6 `public/files/examples/README.md`: the table's Spanish names.

## 2. Tests

Files: apps/web/src/utils/uploadExamples.test.ts, apps/web/src/utils/countryFiles.test.ts, apps/web/src/components/page/uploadData/FarmsUploadStep.test.tsx, apps/web/src/components/reusable/CountryFileDownloadButton.test.tsx, apps/web/src/hooks/useCountryFileDownload.test.tsx, apps/web/src/config/uploadExamples.test.ts, apps/api/tests/modules/farms/test_upload_examples.py

- [x] 2.1 Update the Spanish names asserted in `uploadExamples.test.ts:90`, `countryFiles.test.ts:172, 325`, `FarmsUploadStep.test.tsx:188, 205, 249, 259`, `CountryFileDownloadButton.test.tsx:65`, `useCountryFileDownload.test.tsx:60`. Leave the "fincas.xlsx" / "fincas.geojson" test inputs alone.
- [x] 2.2 `test_upload_examples.py`: `FILES["es"]` to the new names. Done: `uv run pytest tests/modules/farms/test_upload_examples.py` from `apps/api` passes, none skipped.
- [x] 2.3 **Fix tripwire** (new `src/config/uploadExamples.test.ts`, or the existing file if one exists): `getUploadExamples("es")` returns `/files/examples/es/ejemplo-parcelas-con-datos-shapefile.zip` and `/files/examples/es/ejemplo-parcelas-por-id.kml`, and each path exists under `public/` (`fs.existsSync`). `exampleFileName("example", "CO", "es")` is `ejemplo-parcelas-con-coordenadas-co.xlsx` and `exampleFileName("exampleGeojson", "CO", "es")` is `ejemplo-parcelas-con-datos-co.geojson`. Red before 1.4.
  Mutant: `falsify.mjs --file apps/web/src/config/uploadExamples.ts --find 'kml: "ejemplo-parcelas-por-id.kml"' --replace 'kml: "ejemplo-fincas-por-id.kml"'`
- [x] 2.4 **Fix tripwire** (same file): no Spanish served example or fixture has "fincas" in its name: `readdirSync` of `public/files/examples/es` and `src/test/fixtures/upload-examples/es` has no name matching `/fincas/`. Red before 1.1.
  Mutant: none applies to the source tree; falsify by `git mv` of one renamed file back to its old name, confirm red, and move it back (state it in the report).
- [x] 2.5 **Regression guard**: the KML's document name and the Shapefile's layers. In the same test file, read `public/files/examples/es/ejemplo-parcelas-por-id.kml` and assert it contains `<name>Parcelas de ejemplo (unidas por ID al Excel)</name>`.
  Also assert that the Spanish Shapefile zip's member names start with `parcelas_poligonos.` or `parcelas_puntos.` (read the zip's central directory, or with the zip library the web tests already use).
  Mutant: `--file apps/web/public/files/examples/es/ejemplo-parcelas-por-id.kml --find '<name>Parcelas de ejemplo' --replace '<name>Fincas de ejemplo'`
- [x] 2.6 Run the touched web tests with `pnpm exec vitest run <files>` and `src/utils/publicFiles.test.ts`. Done: green.

## Must not

- Rename English files, `ejemplo-datos-produccion-por-id`, or the templates.
- Change test inputs named "fincas.*" that stand for a user's upload.
