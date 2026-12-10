## Why

Monbo's GeoJSON export writes the production quantity as text, `production: farm.production.toString()` (`apps/web/src/utils/download.ts:41`). Since `reject-ambiguous-text-numbers` (CAMPOS-11, #263), a geo file's text number with one separator followed by exactly three digits is an error (`farm-upload`, "Ambiguous text numbers are rejected"; `apps/web/src/utils/geoFile.ts:167-170`, `:332-339`). So a farm whose quantity has one to three integer digits and exactly three decimals (12.345, 123.456) is exported as `"12.345"` and rejected when the file is uploaded again, which breaks the round trip that `farm-upload` ("Monbo's GeoJSON download uploaded again") and `results-export` promise. Found by the CAMPOS-9 OpenSpec coherence audit on 2026-12-10.

## What Changes

- The GeoJSON export writes `production` as a JSON number.
- `results-export` "The GeoJSON export carries the configurable fields in the report" says so, with a round-trip scenario.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `results-export`: "The GeoJSON export carries the configurable fields in the report".

## Non-goals

- The TRACES properties (`Area` is already a number) and the Excel export (`productionQuantity` is already a numeric cell, `apps/web/src/utils/resultsExport.ts:101`).
- Reading old exports: a file exported before this change with an ambiguous `production` text still asks the user to fix it, as any ambiguous text does.

## Impact

`apps/web/src/utils/download.ts`, `apps/web/src/utils/geojson.test.ts`, `apps/web/src/utils/geoFile.test.ts`; `openspec/specs/results-export/spec.md`, through this change's archive.
