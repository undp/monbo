## Why

The design review of 10 Dec 2026 (items C1 and C8) found two ways a geo file changes or loses a farm's data on upload, both reproduced against `dev` with the review's test files:

- **C1.** A GeoJSON attribute that holds numbers in some features and text in others (`"productionQuantity": 1500` and `"productionQuantity": "1.200"`) comes back from `POST /farms/import` with the text parsed as JSON: `"1.200"` becomes the number `1.2`. The web's ambiguous-number check never sees the text, so the farm is uploaded with 1.2 kg and nothing warns. That number reaches the due-diligence report: a silently wrong value, which this project ranks worse than a crash.
- **C8.** When a file names the same attribute in different case across features (`certificac` in one, `CERTIFICAC` in another), the web keeps only the value of the last spelling it meets, which is empty for some features. A farm with a certification reads as missing it and a valid file is rejected. The message then says "1 feature" without saying which one.

## What Changes

- `POST /farms/import` returns every attribute value of a column with mixed JSON types as the text written in the file, instead of parsing it as JSON. A column of one type is read as today.
- The web's geo file reader, when two attribute names of a feature differ only in case or spacing, keeps the one with a value instead of the last one it meets.
- The "missing data" notice of a geo file names the features that miss data by their ID (or their position, without an ID) when there are at most 3 of them; with more, it keeps the count.
- No rule of what is accepted or rejected changes: the ambiguous-number and mandatory-field rules stay as specified.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `geo-file-import`: the requirement "The API reads geo files" states that a text value comes back as the file's text, never converted to a number, also in a column that mixes numbers and text.
- `farm-upload`: "A geo file's farms read their data from fixed attribute names" adds the case where one name is written in different case across features; "Ambiguous text numbers are rejected" adds the GeoJSON column that mixes numbers and text; "Messages say what to do" names the features missing data when they are at most 3.

## Impact

- API: `apps/api/app/modules/farms/geo_import.py` (`_read_layer`) and its tests in `apps/api/tests/modules/farms/test_geo_import.py`. No contract change: `ImportedFeature.properties` already carries text or numbers, so `openapi.json` and `schema.d.ts` stay as they are.
- Web: `apps/web/src/utils/geoFile.ts` (`cleanProperties`), `apps/web/src/utils/uploadSources.ts` (`sourceProblem`, `sourceMissing`), the `missingData` keys in `locales/es/common.json` and `locales/en/common.json`, and their tests.
- No change to the regression farms or the numeric baseline: they are Excel uploads and analysis results, not geo file attributes.

## Non-goals

- Item C2 (a panel of errors instead of notifications) and C3 (per-row status): they belong to the planned `upload-error-panel` change.
- Accepting the valid rows of a file that has a rejected row.
- Changing how a Shapefile or a KML is typed: a Shapefile's numeric column can't hold text, and the KML drivers don't produce mixed JSON columns.
- Changing how dates in a geo file are read.
