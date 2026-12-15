## Why

Monbo's Spanish vocabulary moves from "finca" to "parcela". The Spanish upload examples
are named with "fincas" (`ejemplo-fincas-con-coordenadas-cr.xlsx`,
`ejemplo-fincas-por-id.kml`, …), and the user sees those names when downloading them, so
they move too.

## What Changes

- The Spanish example names change from "fincas" to "parcelas":
  - `ejemplo-fincas-con-coordenadas` → `ejemplo-parcelas-con-coordenadas` (card 1's
    generated Excel, `-<cc>.xlsx`);
  - `ejemplo-fincas-con-datos` → `ejemplo-parcelas-con-datos` (card 2's generated
    GeoJSON, `-<cc>.geojson`);
  - `ejemplo-fincas-con-datos-shapefile.zip` → `ejemplo-parcelas-con-datos-shapefile.zip`
    (static);
  - `ejemplo-fincas-por-id.kml` → `ejemplo-parcelas-por-id.kml` (static).
- Inside them: the Shapefile layers become `parcelas_poligonos` and `parcelas_puntos`, and
  the KML document's name "Parcelas de ejemplo (unidas por ID al Excel)".
- The default-field fixtures of the generated examples are renamed the same way.
- The static files' old URLs stop serving a file. **BREAKING** only for a link someone
  saved to `/files/examples/es/ejemplo-fincas-por-id.kml` or
  `/files/examples/es/ejemplo-fincas-con-datos-shapefile.zip`; the app itself links the
  new names.
- `ejemplo-datos-produccion-por-id` and every English name stay as they are.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `farm-upload`: the generated examples' Spanish file names.

## Impact

- Web: `scripts/generate-upload-examples.py`, `src/config/uploadExamples.ts`,
  `src/test/files.ts`, `public/files/examples/es/` and its `README.md`,
  `src/test/fixtures/upload-examples/es/`, and the tests that name the files.
- API: `tests/modules/farms/test_upload_examples.py` (reads the web's examples).
- No route, model or contract change.
