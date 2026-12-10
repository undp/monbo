## Context

- `new_field_key` (`apps/api/app/modules/admin/fields.py:93-104`) slugs the Spanish label and bumps to `_2`, `_3`… while the candidate is in `taken | RESERVED_CUSTOM_KEYS | _FIXED_IDS`. `create_field` passes as `taken` the stored ids and every field's normalized labels (`fields.py:259-266`).
- `_check_label_free` (`fields.py:145-167`) runs on create (`:258`), on label edits (`:346-347`) and on restoring a builtin's default label (`:369`). It rejects line breaks, a fixed Excel header of another field (`READER_HEADER_NAMES` + `_FIELD_OF_COLUMN`, `:56-80`, `:117-142`), another field's label and another custom field's key. `_normalized` (`:111-114`) is the readers' rule.
- `RESERVED_CUSTOM_KEYS` (`apps/api/app/modules/layers/fields.py:39-50`) is also enforced by the stored-file validator (`layers/fields.py:99-103`): adding names there would invalidate saved files, which the unit forbids.
- The geo import reads each column by `geoAttributeAcceptedNames` (`apps/web/src/utils/geoAttributes.ts:130-138`): `geoFile`, `shapefile`, `aliases` of `geoAttributeMappings` (`:60-127`) plus the Excel headers (`headerKeywordsMappings`, already reserved through `READER_HEADER_NAMES`), normalized by `normalizeHeader` (`apps/web/src/utils/templateHeaders.ts:35-36`: lowercase, trim, collapse whitespace). Fixed columns claim their names first and a custom field only gets the free ones (`geoAttributes.ts:190-247`).
- The GeoJSON export writes `getRowCommonDataAsObject` (`apps/web/src/utils/download.ts:21-55`: `id`, `ProducerName`, `ProducerCountry`, `ProductionPlace`, `Area`, `productionDate`, `productionDateEnd`, `production`, `productionQuantityUnit`, `region`, `cropType`, `association`, then each custom field in the report by key) and the stage-1 export adds `status` after them (`geojson.ts:103-109`), which wins over a custom field of the same name (`openspec/specs/results-export/spec.md:261`).
- Since #249 (merged into `feat/upload-fields` by #259, `a7abd9d9`), a farm's results comment is a last column of the Excel exports (`apps/web/src/utils/resultsExport.ts:229-276`) and a property of the analysis GeoJSON (`apps/web/src/utils/geojson.ts:158-160`), named by `common:layerResults:commentHeader`: «Comentario» / «Comment» (`apps/web/src/locales/es/common.json:302`, `apps/web/src/locales/en/common.json:302`). The Excel reader recognizes a custom field by its key and labels, and the geo reader normalizes property names into one map, so a custom field keyed `comentario` (the key «Comentarios…» gets today) or labelled «Comentario» takes the comment when an export is uploaded again (review of #259, https://github.com/undp/monbo/pull/259#discussion_r4863038492; the user put it in this unit on 2026-12-09).
- Parity pattern already in place: `readerHeaderNames.json` is checked by `test_the_list_equals_the_web_readers` (`apps/api/tests/modules/admin/test_fields.py:664-668`, skipped without `apps/web`) and by `templateHeaders.test.ts:76-78`.

## Goals / Non-Goals

**Goals:** no new key and no label set through the admin can be shadowed by a fixed geo import name or overwritten by a property or column the exports write (the stage-1 `status`, the results comment); the API's list can't silently fall behind the web's.

**Non-Goals:** see `proposal.md` (saved configs, existing keys, layer result properties, CAMPOS-11).

## Decisions

1. **Constants in the admin module, not in `RESERVED_CUSTOM_KEYS`.** In `apps/api/app/modules/admin/fields.py`, next to `READER_HEADER_NAMES`:
   - `GEO_ATTRIBUTE_NAMES: dict[str, tuple[str, ...]]`: geo column → `(geoFile, shapefile, *aliases)`, exact strings, in `geoAttributeMappings` order (17 columns: `id`, `producerName`, `productionDate`, `productionDateEnd`, `productionQuantity`, `productionQuantityUnit`, `cropType`, `area`, `region`, `association`, `country`, `documentName1`…`documentUrl3`).
   - `GEOJSON_EXPORT_PROPERTIES: tuple[str, ...]`: the property names the export writes on its own, sorted: `Area`, `ProducerCountry`, `ProducerName`, `ProductionPlace`, `association`, `cropType`, `id`, `production`, `productionDate`, `productionDateEnd`, `productionQuantityUnit`, `region`, `status`.
   - `RESULT_COMMENT_HEADERS: tuple[str, str]`: `("Comentario", "Comment")`, the es and en `commentHeader`.
   - Derived `_GEO_NAME_OWNERS: dict[str, tuple[str | None, str]]`: normalized name → (owning field id, original name). Geo names take their owner from `_FIELD_OF_COLUMN` (every geo column is a key there; `country` → `country`, documents → `documents`). An export property whose normalized name is not already a geo name has owner `None` (`status`, `ProductionPlace`), and so do both comment headers.
   Rejected: adding the names to `RESERVED_CUSTOM_KEYS` — it would make saved files with such a key invalid (Context), against the unit's scope.
2. **Keys.** `new_field_key` adds `set(_GEO_NAME_OWNERS)` to `unavailable`. Keys are lowercase, so comparing with the normalized (lowercased) names is exact; names longer than 10 characters are harmless members.
3. **Labels.** `_check_label_free`, after the fixed-Excel-header check and before the other-fields check, rejects a label whose normalized es or en is in `_GEO_NAME_OWNERS`:
   - owner is a field other than the one being saved → `400 "The label is a geo file attribute name of field '<owner>'"`;
   - owner `None` → `400 "The label is a name the exports write on their own ('<original>')"`;
   - owner is the field being saved (`region` labelled "REGION", `association` "ASOCIACION") → allowed, as for its own Excel header.
   The restore of a default label goes through the same check; defaults are owned names or free, so it keeps working.
4. **A label equal to a geo name is refused, not just bumped.** «Cultivo» and «CANTIDAD» are the same class (Shapefile names of core columns) and the acceptance criterion requires «CANTIDAD» to error; so creating «Cultivo» or «Status» answers 400 and never makes a key. The key bump matters for labels that are not reserved but slug to a reserved name: «Cultivo.» → `cultivo_2`, «Área (ha)» → `area_ha_2`, «Status:» → `status_2`, «Comentarios» → `comentar_2` (slug `comentario`), and «Comment» or «Comentario» as a label answers 400. This replaces the sub-issue's literal test "the key made for «Cultivo» is not `cultivo`" (flagged at Puerta 1).
5. **Parity fixture.** `apps/web/src/test/fixtures/geoReservedNames.json`: `{"geoAttributes": {column: [geoFile, shapefile, ...aliases]}, "geoJsonExportProperties": [sorted names], "resultCommentHeaders": {"es": "Comentario", "en": "Comment"}}`.
   - Web, `geoAttributes.test.ts`: `geoAttributeMappings` mapped to `[geoFile, shapefile, ...aliases]` equals `geoAttributes`.
   - Web, `geojson.test.ts`: the property names of a stage-1 feature (`generateGeoJsonFarmsDataWithPolygonsValidation`) for a farm with every optional piece (an end date different from the start, a known area, region and association in the report with the default fields, no custom field), sorted, equal `geoJsonExportProperties`.
   - Web, `geojson.test.ts` too: `resultCommentHeaders` equals `common:layerResults:commentHeader` of the es and en locales.
   - API, `test_fields.py`: `GEO_ATTRIBUTE_NAMES`, `GEOJSON_EXPORT_PROPERTIES` and `RESULT_COMMENT_HEADERS` equal the fixture, skipped without `apps/web` (same path lookup as `READER_NAMES_PATH`).
   A name added on the web turns a web test red until the fixture changes, and then the API test red until the API reserves it.
6. **Round trips with the comment.** With the key the API now makes (`comentar_2`, labelled «Comentarios» / «Comments»), an export with a comment uploads again with the custom value, not the comment: the Excel of stage 2 (`resultsExport.test.ts`, next to «puts the comment after the country's columns and uploads the file again») and the stage-2 GeoJSON read back by `geoFeaturesToFarmRows` (`geoFile.test.ts`, next to «uploads a GeoJSON exported by Monbo again»), in Spanish, where the comment is «Comentario». Each test's mutant sets the field key to `comentario`, the collision, and must turn it red.
7. **Comments in `geoAttributes.ts`.** `:55-58`: the GeoJSON also leaves out region and association when they are out of the report. `:99`: the export now writes `Area` only when the area is known (`download.ts:34-35`), not `Area "0"`.

## API contract

Same routes and status codes: one more 400 reason on `POST /admin/fields` and `PUT /admin/fields/{key}`. No model change, so no `openapi.json` / `schema.d.ts` change.

## Data shape / Cross-stack wiring

N/A beyond the fixture: `fields.json` is unchanged and saved files aren't revalidated.

## Signal tracing

N/A: the change adds no marker or state one stage emits for another.

## Hazards (Step 2b)

- `apps/api/app/modules/admin/fields.py`: the default-label restore (`:369`) also runs `_check_label_free`; a builtin's own geo name must stay allowed (decision 3). The PR history (#253, #256) shows the label check is reached from three call sites: all three must keep working.
- `apps/api/app/modules/layers/fields.py`: touching `RESERVED_CUSTOM_KEYS` would revalidate saved files (`:99-103`). Not touched.
- `apps/api/tests/modules/admin/test_fields.py`: no existing test sends, through the API, a label that becomes refused (labels in the file: "Lote", "Variedades", "Certificación RFA", "Departamento", "Región", "Cooperativa", "Parcela", "Sello", reader headers…); "Area" appears only in a stored file (`:415`), which isn't revalidated.
- `apps/web/src/utils/geoAttributes.ts`: comment-only change; no known hazard.
- `apps/web/src/utils/geoAttributes.test.ts`, `apps/web/src/utils/geojson.test.ts`: add-only; the export test depends on the factories giving a known area (`apps/web/src/test/factories.ts`); no known hazard.
- `apps/web/src/test/fixtures/geoReservedNames.json`: new file; no known hazard.
- `apps/web/src/utils/resultsExport.test.ts`, `apps/web/src/utils/geoFile.test.ts`: add-only; #249 just added the comment column (review of #259 found the collision), so the round trips must use the Spanish export, where the header is «Comentario».
- `docs/maps.md` «In the exports» must mention the comment column/property (user's request); that is the `documenter`'s, not a task here.
- Web admin: shows the API's `detail` verbatim (pattern of CAMPOS-4), so no web UI change.

## Risks / Trade-offs

- [A country already has a conflicting key or label] → not rejected retroactively; the admin sees the 400 only when it edits that label. `fields.json` exists only on `feat/upload-fields` so far.
- [Stricter labels] → «Cultivo» works today in the Excel reader but is refused; accepted because in geo files it can never be read (decision 4).
