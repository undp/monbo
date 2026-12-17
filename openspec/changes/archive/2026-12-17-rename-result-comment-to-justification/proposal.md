## Why

The text a user writes on a polygon's results is there to justify them, for example a flag explained by a crop renewal the layers can't see. The interface, the report and the downloads call it "Comentario", which doesn't say what it is for. The team asked to call it "Justificación" everywhere.

## What Changes

- Every text a user reads says "Justificación" in Spanish and "Justification" in English instead of "Comentario" / "Comment": the results table's column, its buttons, icon and filter, the modal, the warning before a new analysis, the sentence when a farm is removed, and the card on the polygon's sheet of the PDF report.
- The last column of the analysis Excel and the property of the GeoJSON downloads take the new name.
- The field admin reserves "Justificación" / "Justification" instead of "Comentario" / "Comment". The old names are no longer reserved: an admin can create a field called "Comentario".

## Non-goals

- Keeping the old name anywhere. The user decided it is as if it had never existed. No deployed country has a custom field (checked on production on 2026-12-17), so there is none to migrate.
- Renaming code identifiers and i18n keys (`resultComments`, `commentOf`, `results.comment.*`, `commentHeader`). Nobody but a developer reads them.
- Any change of behaviour: the 500-character limit, when a justification is dropped, and where it never goes (the API, the usage events, the sheet's GeoJSON link).
- The sample reports the start page opens: their farms carry no such text.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `territorial-analysis`: the column, its filter, the modal and the warning say "Justificación".
- `category-report`: the sheet's card is titled "Justificación".
- `report-generation`: wording of the requirement on what identifies a rendered PDF.
- `results-export`: the Excel column and the GeoJSON property are named "Justificación" / "Justification".
- `validation-results`: the sentence when removing a farm.
- `upload-fields`: the names the field admin reserves.

## Impact

- Web: `locales/{es,en}/{common,polygonValidation,reportGeneration,territorialAnalysis}.json`, `test/fixtures/geoReservedNames.json` and the tests that assert the old texts.
- API: `modules/admin/fields.py` and its tests. No route, model or `openapi.json` change.
- Anyone reading the downloads by column name finds a new name.
