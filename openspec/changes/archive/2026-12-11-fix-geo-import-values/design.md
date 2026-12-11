## Context

Design review items C1 and C8 (10 Dec 2026), reproduced with the review's files `06_metodo2_geojson_valido.geojson` and `07_metodo2_geojson_con_errores.geojson`.

**C1, in the API.** `_read_layer` reads every layer with `gpd.read_file(layer.dataset, layer=layer.name, engine="pyogrio")` (`apps/api/app/modules/farms/geo_import.py:226`). When a GeoJSON attribute has values of more than one JSON type across features, GDAL 3.12 types the column as a string with the `OFSTJSON` subtype and stores each value's text unquoted: file 07's `productionQuantity` comes back from `pyogrio.raw.read` as `['1500', '1.200', '1500', '1500', '1500']`. pyogrio then maps every value of an `OFSTJSON` column through `json.loads` (`pyogrio/geopandas.py:453-459`, pyogrio 0.13.0), so the text `"1.200"` becomes the number `1.2`. When one value fails to parse, pyogrio leaves the whole column as text: file 07's `altitud` (`1700` and `"abc"`) comes back as `'1700'` and `'abc'`. So the type a value gets depends on the other features' values.

The web's ambiguity check only runs on text: `isAmbiguousNumber` tests `typeof raw === "string"` (`apps/web/src/utils/fieldValues.ts:58-59`), and the core columns are checked in `geoFeaturesToFarmRows` (`apps/web/src/utils/geoFile.ts:338-340`). The existing test feeds `"1.200"` straight to the web reader (`apps/web/src/utils/geoFile.test.ts:707-714`), which skips the API, so it stays green while the full path is wrong.

KML is not affected: a KML whose ExtendedData has `1500` and `1.200` comes back from `import_geo_file` as `'1500'` and `'1.200'` (checked with a two-placemark KML in this run). A Shapefile's DBF column has one fixed type.

**C8, in the web.** The API returns every column for every feature, with `None` where a feature lacks it: file 06's QA-G-103 comes back as `{…, 'CERTIFICAC': 'RFA-G-103', …, 'certificac': None, …}`. `cleanProperties` builds a `Map` keyed by `normalizeHeader(name)` (`apps/web/src/utils/geoFile.ts:176-184`, declared at line 178), so both spellings land on the key `certificac` and the last entry, `None`, overwrites the value. `readAttribute` then finds no value (`geoFile.ts:187-193`) and the feature misses the required field.

**The missing-data notice** is built by `sourceProblem` from `sourceMissing`, which only returns the missing columns and a count (`apps/web/src/utils/uploadSources.ts:492-500`, `584-601`). The source keeps the rows read from the features in `attributeRows` and their problems in `attributeProblems`, in the same order (`uploadSources.ts:73-79`), and `geoFile.features` in file order (`uploadSources.ts:71-72`); the rows come from `geoFile.features.map` (`geoFile.ts:261`). Each feature error already names a feature with `featureLabel`: "elemento 3 (ID QA-G-103)" (`geoFile.ts:91-102`; keys `featureLabel` and `featureLabelWithId` in `locales/es/common.json:111-112` and `locales/en/common.json:111-112`).

## Goals / Non-Goals

**Goals:**
- A geo file's text value reaches the web as the text written in the file, so the ambiguity check sees it.
- A required attribute written in two spellings is found in every feature that has it.
- A user can find which feature misses data when there are few of them.

**Non-Goals:**
- Changing which values are accepted or rejected.
- The error panel and per-row status (C2, C3): planned in the `upload-error-panel` change.
- Changing how dates or lists in a geo file are read.

## Decisions

### 1. The API overlays the raw text of `OFSTJSON` columns

In `_read_layer`, after `gpd.read_file`, the importer reads the layer's `ogr_subtypes` with `pyogrio.read_info(layer.dataset, layer=layer.name)` (it returns `fields` and `ogr_subtypes`, checked in this run). For the fields whose subtype is `OFSTJSON`, it reads their raw text with `pyogrio.raw.read(layer.dataset, layer=layer.name, columns=[…], read_geometry=False)` and puts it in the frame in place of the parsed values, before `to_dict("records")` (`geo_import.py:254`). A raw value that `json.loads` turns into a list or an object keeps today's handling: the parsed value, which `_json_safe` joins with ", " (`geo_import.py:277-278`). Every other raw value stays text: numbers in a mixed column then come back as text (`"1500"`), which the web already reads as a number when it is plain decimals (`toNumberIfMachineFormatted`, `geoFile.ts:164-172`, used at `geoFile.ts:277` and `317-318`).

The two reads walk the same layer with no filter, so their rows line up. If their lengths differ, the importer raises `_unreadable()` instead of guessing.

**Rejected alternatives:**
- *Parsing the GeoJSON's properties with `json` and keeping GDAL only for the geometry.* It is GeoJSON-only, duplicates feature ordering by hand, and still needs GDAL for the CRS. The overlay works for any driver that produces `OFSTJSON`.
- *A GDAL open option (`OGR_SCHEMA`) that forces the column to text.* Tried in this run on file 07: the values still came back as `1.2`, because the JSON parse happens in pyogrio, after GDAL.
- *Detecting `1.2` on the web.* The web can't tell `1.2` from `1.200`: the information is lost before the answer leaves the API.

### 2. The web keeps the spelling with a value

`cleanProperties` writes an entry only when the key is new or its current value is `null`/`undefined`. When two spellings both have a value, the first one in the feature's order wins, as `readAttribute` already does for several accepted names (spec "A geo file's farms read their data from fixed attribute names").

**Rejected alternative:** normalizing names in the API. The web decides which names are accepted for each country (`geoAttributeColumns`, `apps/web/src/utils/geoAttributes.ts:189-251`); doing half of it in the API would split that rule.

### 3. The notice names up to 3 features

`sourceMissing` also returns the indexes, in `attributeRows`, of the listed rows that miss data. `sourceProblem` names them with `featureLabel(t, feature, row.id)` when there are at most 3, joined with "; ", and passes them as `features` to new keys `missingDataNamed_one` / `missingDataNamed_other` in both locales:
- es: "Faltan datos en 1 elemento ({{fields}}): {{features}}. Adjunta el Excel de producción con su ID, o agrega esos atributos al archivo." / "Faltan datos en {{count}} elementos ({{fields}}): {{features}}. Adjunta el Excel de producción con sus IDs, o agrega esos atributos al archivo."
- en: the same sentences as today's `missingData` keys (`locales/en/common.json`), with ": {{features}}" after the fields.

With more than 3, the current `missingData` keys stay as they are. The count stays in the sentence, so the existing scenario "the file says that certificación rfa is missing in 1 feature" still holds.

Removed rows are left out as today: the indexes come from the same filtered list (`listedProblems`, `uploadSources.ts:488-489`), mapped back to their original index.

### API contract

N/A. `ImportedFeature.properties` already admits text or numbers, and no route, model or status code changes. `openapi.json` and `schema.d.ts` stay as they are.

### Data shape

N/A. Nothing is stored. The only change in an answer is that a value of a mixed-type GeoJSON column comes back as text.

### Signal tracing

N/A. The plan adds no marker, label or state that another stage reads.

## Risks / Trade-offs

- **pyogrio's JSON parsing is an internal behaviour.** A pyogrio upgrade could change it. The API test with a mixed column pins it: it fails if `"1.200"` ever comes back as a number. pyogrio isn't pinned in `pyproject.toml`: it comes with `geopandas==1.2.0` (`apps/api/pyproject.toml:12`), locked by `uv.lock`.
- **A second read of the layer.** Only for layers with an `OFSTJSON` column, only those columns, without geometry, on files capped at 20 MB (`geo_import.py:30`). Negligible.
- **Numbers of a mixed column now come back as text.** The web converts plain decimals back to numbers for the production quantity, the area and custom `number` fields. For an `id`, `normalizeFarmId` already takes text or numbers (`geoFile.ts:63-67`).

## Hazards (Step 2b)

| File | Known failure mode | Evidence |
|---|---|---|
| `apps/api/app/modules/farms/geo_import.py` | KML adds noise columns and an XML `id` that must not reach the farm. The overlay must run before `_kml_id` and keep `KML_NOISE_COLUMNS` out. | `geo_import.py:47-57`, `199-214`; #97 |
| `apps/api/tests/modules/farms/test_geo_import.py` | `_write` writes through geopandas, which can't write a column of mixed types: the new test writes the GeoJSON text by hand. | `test_geo_import.py:24` |
| `apps/web/src/utils/geoFile.ts` | Changes to the readers broke re-uploading Monbo's own GeoJSON export before; that test must stay green. | `geoFile.test.ts` "uploads a GeoJSON exported by Monbo again with no edits"; #258, #263 |
| `apps/web/src/utils/uploadSources.ts` | Removed rows must not count as missing data. | spec farm-upload "The count SHALL leave out deleted rows"; `5a36d99b` |
| `apps/web/src/locales/{es,en}/common.json` | A key in only one locale fails `locales.test.ts`. | CLAUDE.md, Testing |
