## Why

After `generate-excel-upload-examples` and `generate-geojson-upload-example`, the static Excel examples and the static GeoJSON are no longer linked, but `public/` still serves them: anyone with the old URL downloads an example made for the default fields. D16 (undp/monbo#236) did the same for the templates: the static files became test fixtures (`openspec/changes/archive/2026-12-09-retire-static-templates/`).

## What Changes

- `ejemplo-fincas-con-coordenadas.xlsx`, `ejemplo-datos-produccion-por-id.xlsx` and `ejemplo-fincas-con-datos.geojson` (and their `en` files) move from `apps/web/public/files/examples/{es,en}/` to `apps/web/src/test/fixtures/upload-examples/{es,en}/`, with their names. They stay the frozen record of the examples with the default fields.
- The KML, the Shapefile and the sample reports stay in `public/`.
- The Python generator writes the moved files to the fixtures; the API's `test_upload_examples.py` reads them there; CI runs both jobs when they change.
- A web test fails if `public/files/examples/` serves a generated example again.
- `public/files/examples/README.md` lists what is served and says how to get the Excel example for the sample report.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `farm-upload`: a new requirement, "Generated examples are not served as static files".

## Non-goals

- Changing any example's content: the files move as they are.
- Running the Python generator: moving files doesn't change its output.
- `docs/`: the documenter updates `docs/architecture.md` and `docs/suggested_deployment.md`.

## Impact

- Files moved (6). `apps/web/src/test/files.ts`, `apps/web/src/utils/publicFiles.test.ts`, `apps/web/scripts/generate-upload-examples.py`, `apps/api/tests/modules/farms/test_upload_examples.py`, `.github/workflows/ci.yml`, `apps/web/public/files/examples/README.md`.
