## Context

- `apps/web/src/utils/download.ts:41` writes `production: farm.production.toString()`; `farm.production` is a number (`FarmData`).
- The geo reader sends a text property as a number only when it is plain decimals and not ambiguous (`apps/web/src/utils/geoFile.ts:167-170`, `toNumberIfMachineFormatted`), and flags an ambiguous core quantity as an error of its feature (`:332-339`, regex `apps/web/src/utils/fieldValues.ts:57-59`). The reader maps the `production` property to the quantity (`apps/web/src/utils/geoAttributes.ts:85`, alias `production`).
- A number property is never ambiguous (`farm-upload`, "Ambiguous text numbers are rejected": "a number of a geo file's attributes SHALL never be ambiguous").
- `apps/web/src/utils/geoFile.test.ts:73-81` has `exported(farm, fields)`, a farm as the export writes it, read back by the importer.

## Decisions

- Write `production: farm.production`. Alternative rejected: making the reader trust a `production` text, which cannot tell Monbo's file from a user's and would read a user's `"1.200"` as 1.2.
- No change to the property's name or position, so TRACES and old readers keep finding it; a JSON number where a text was is what `Area` already does.

## Hazards (Step 2b)

- `apps/web/src/utils/download.ts`: shared by the three GeoJSON downloads and the report's per-farm link (`results-export`); the TRACES properties next to it must not change (`geojson.test.ts:91-106`).
- `apps/web/src/utils/geojson.test.ts`: no known hazard.
- `apps/web/src/utils/geoFile.test.ts`: the round-trip helper reads with the page language; test both languages.
- `openspec/specs/results-export/spec.md`: written only through the archive.

## Data shape / API contract / cross-stack wiring

- Data shape: the exported GeoJSON's `production` property changes from a JSON string to a JSON number. No API change.

## Signal tracing

N/A — no signal.

## Risks / Trade-offs

- [A consumer that expects `production` as text] → the property is Monbo's own (not a TRACES field), and Monbo's importer reads both.
