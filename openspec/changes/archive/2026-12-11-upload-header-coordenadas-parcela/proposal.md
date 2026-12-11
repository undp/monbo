## Why

Monbo is moving its Spanish vocabulary from "finca" to "parcela": the EUDR's own Spanish
text calls the unit a "parcela", and "finca" fits only some commodities and countries. The
upload template's coordinate column is a fixed header the reader always recognizes, so it
can't just be relabelled: producers have Excel files filled from today's template, with the
header "Coordenadas finca", and those files must keep uploading.

## What Changes

- The Spanish template's coordinate column header becomes "Coordenadas parcela"
  (`common:uploadTemplate:columns:farmCoordinates`). The English header ("Land coordinates")
  does not change.
- The Excel reader recognizes "coordenadas parcela" and keeps recognizing "coordenadas
  finca" as a legacy name of the same column, so files filled from older templates upload
  as before.
- The field admin keeps refusing a label equal to either name, since both are fixed headers
  of the coordinates column.
- The default template fixture and the upload examples generated from it are regenerated
  with the new header.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `farm-upload`: option 3's template scenario names the new header; the generated template's
  default rows are the current fixtures'; the Excel reader recognizes legacy fixed names.
- `upload-fields`: the fixed headers a label can't equal include the legacy names.

## Impact

- Web: `src/utils/templateHeaders.ts`, `src/locales/es/common.json`,
  `src/test/fixtures/readerHeaderNames.json`, `src/test/fixtures/upload-templates/`,
  `src/test/fixtures/upload-examples/es/`, and the tests that read them.
- API: `app/modules/admin/fields.py` (`READER_HEADER_NAMES`), `tests/regression/pipeline.py`
  (`HEADER_KEYWORDS`, a mirror of the reader's names), and their tests.
- No route, model or contract changes; `openapi.json` and `schema.d.ts` are untouched.
