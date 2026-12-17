## Why

CAMPOS-10 of undp/monbo#236 (decision D17, 2026-12-09). The field admin makes a new field's key from its Spanish label and checks keys and labels against the core and builtin ids and the Excel reader's fixed headers (`apps/api/app/modules/admin/fields.py:93-104`, `:145-167`), but not against the names that only the geo file import reads (`geoAttributeMappings` in `apps/web/src/utils/geoAttributes.ts:60-127`: Shapefile names such as `CULTIVO` or `CANTIDAD`, aliases such as `ProducerName`, the camelCase GeoJSON names) nor against the properties the GeoJSON export writes on its own (`status`, `apps/web/src/utils/geojson.ts:103-109`; `ProductionPlace`, `apps/web/src/utils/download.ts:33`). In the geo import a fixed name always wins over a custom field (`geoAttributes.ts:183-185`), so a custom field keyed or labelled like one is never read from a geo file, and a required one makes every geo file fail. In the stage-1 GeoJSON, `status` overwrites a custom field keyed `status`. And since #249 the exports add a results comment named «Comentario» / «Comment», which a custom field keyed `comentario` (the key «Comentarios…» gets today) or labelled «Comentario» takes when the export is uploaded again (review of #259; the user added it to this unit on 2026-12-09).

## What Changes

- The field admin rejects, with 400, a label (create or edit, either language) equal to a name the geo file import reads, unless it is a name of the field's own column (`region` may be labelled "REGION"), or equal to a property the GeoJSON export writes on its own (`status`, `ProductionPlace`) or to the exports' results comment header («Comentario», «Comment»). Labels are compared as the readers compare names.
- The key made from the Spanish label skips to `_2`, `_3`… when it equals one of those names, as it already does for reserved and taken keys.
- Round-trip tests: an Excel and a GeoJSON export with a comment, for a field «Comentarios» with the key the API now makes, upload again with the field's value.
- A shared fixture holds the geo import's names, the export's own properties and the comment headers; an API test and web tests check both sides against it, so a name added on the web fails the API's test until the API reserves it.
- Two outdated comments in `apps/web/src/utils/geoAttributes.ts` are corrected.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `upload-fields`: the key made for a new field and the admin's label rules.

## Non-goals

- Revalidating saved configurations: a `fields.json` that already has such a key or label stays valid (`parse_fields` and `RESERVED_CUSTOM_KEYS` don't change), as in CAMPOS-4.
- Changing the key of an existing field (D11).
- The per-layer result properties of the analysis GeoJSON: their names come from the category and layer names in the user's language (`apps/web/src/utils/layerCategories.ts:150-151`), so no fixed list exists; a key (lowercase ASCII, at most 10 characters) can't plausibly equal one.
- Reading numbers in geo files and the per-method examples (CAMPOS-11, undp/monbo#261).
- Changing the geo reader or the export.

## Impact

- `apps/api/app/modules/admin/fields.py` and its tests; a new fixture `apps/web/src/test/fixtures/geoReservedNames.json`; web parity tests in `geoAttributes.test.ts` and `geojson.test.ts`; round-trip tests in `resultsExport.test.ts` and `geoFile.test.ts`; `docs/maps.md` «In the exports» (by the documenter); two comments in `geoAttributes.ts`. No contract change: one more 400 reason on `POST /admin/fields` and `PUT /admin/fields/{key}`.
