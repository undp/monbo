# Layer Storage

## Purpose

Define where and how the API stores layers under `MAPS_ROOT`: the per-country layout (a country
registry and one folder per country) and the legacy flat one, layer ids numbered within each
country, the `enabled` and `version` fields, versioned raster filenames and safe concurrent
writes.
## Requirements
### Requirement: Configurable layer storage root

The API SHALL resolve the country registry, the layer indexes, the category files, the per-language metadata, and the rasters under a single root directory configured by the `MAPS_ROOT` environment variable. When `MAPS_ROOT` is unset it defaults to `app/maps`. In the per-country layout, the root SHALL contain `countries.json` and one folder per country named after its ISO 3166-1 alpha-2 code. Each country folder SHALL contain `index.json`, `metadata/attributes/<lang>/`, `metadata/considerations/<lang>/`, and `layers/rasters/`, and MAY contain `categories.json` and `fields.json`. All reads and writes of layer data SHALL go through a single storage module. No other module SHALL build layer paths itself.

#### Scenario: Default root preserves current behavior

- **WHEN** the API starts without `MAPS_ROOT`
- **THEN** `GET /maps`, analysis, tiles, and image generation read from `app/maps` exactly as before this change

#### Scenario: Custom root

- **WHEN** the API starts with `MAPS_ROOT=/mnt/maps`
- **THEN** every layer read and write uses files under `/mnt/maps`, and files under `app/maps` are ignored

#### Scenario: Country folder layout

- **WHEN** the root uses the per-country layout and CO has a layer with raster `ideam-v1.tif`
- **THEN** the raster is read from `CO/layers/rasters/ideam-v1.tif`, its Spanish attributes from `CO/metadata/attributes/es/`, and CO's categories from `CO/categories.json`

#### Scenario: Health reports the storage root

- **WHEN** a client calls `GET /health`
- **THEN** the response includes the resolved maps root and whether it is writable by the API process

### Requirement: Backward-compatible index entries

Each index entry SHALL support the optional fields `enabled` (boolean), `version` (non-negative integer: 0 for a layer that has never had a raster), and `category_id` (the id of a category of the layer's country). Entries without `enabled` SHALL be treated as enabled. Entries without `version` SHALL be treated as version 1. Entries without `category_id` SHALL belong to the `deforestation` category. `baseline` and `compared_against` MAY be missing or `null`, for layers of categories that are not temporal, and SHALL then be read as `null`. Existing index files SHALL load without migration.

#### Scenario: Legacy index loads

- **WHEN** `index.json` contains entries without `enabled`, `version`, or `category_id`
- **THEN** those layers are treated as enabled with version 1, in the `deforestation` category

#### Scenario: Layer without years

- **WHEN** an entry has `baseline: null` and no `compared_against` key
- **THEN** `GET /maps` lists it with `baseline: null` and `comparedAgainst: null`

### Requirement: Atomic index and metadata writes

Every write to `index.json`, to `categories.json`, to `fields.json`, or to a metadata file SHALL be atomic: the content is written to a temporary file in the same directory, flushed, and then renamed over the target. All reads and writes of the index, the category files, the fields files, and the metadata files SHALL be serialized within the API process by a single lock, so no read handle is open while a rename replaces the file. If the rename fails with a permission error, the writer SHALL retry and SHALL keep the temporary file until the target's contents match it. A reader SHALL never observe a partially written file, and a failed or retried write SHALL never leave the index or the category file missing. The storage code SHALL NOT change file permissions on the maps root, and SHALL copy files without copying permission bits.

#### Scenario: Concurrent read during write

- **WHEN** the index is being updated while `GET /maps` is served
- **THEN** the request sees either the complete previous index or the complete new one, never a truncated or invalid file

#### Scenario: Rename rejected by the file share

- **WHEN** the first rename of the temporary index over `index.json` fails with a permission error
- **THEN** the write is retried, the new index ends up in place, and at no point after the write returns is `index.json` missing

#### Scenario: Category file written

- **WHEN** a country's `categories.json` is written while `GET /categories` is served for that country
- **THEN** the request sees either the complete previous categories or the complete new ones

#### Scenario: Category file rewritten in the same instant

- **WHEN** the API writes a country's `categories.json` twice within the file system's timestamp resolution, and both versions have the same size
- **THEN** the next read in that process returns the second version

#### Scenario: Mount without chmod support

- **WHEN** the maps root is an Azure Files mount where `chmod` is not permitted
- **THEN** creating, editing, and ingesting layers succeeds

### Requirement: Versioned raster filenames

A raster SHALL never be overwritten in place. Each successful raster ingestion SHALL store the file under a new name, `<stem>-v<version>.tif`, and SHALL increment the layer's `version`. Previous raster files SHALL be kept.

#### Scenario: Raster replacement creates a new file

- **WHEN** a layer at version 2 with raster `layer-7-v2.tif` successfully ingests a new raster
- **THEN** the layer points to `layer-7-v3.tif`, its version is 3, and `layer-7-v2.tif` still exists

### Requirement: Public listing returns enabled layers with version

`GET /maps` SHALL return only the layers that are consistent enough to be analyzed: enabled (`enabled` is the boolean `true`; a missing key counts as `true`, any other value as not enabled), whose category resolves and is enabled, whose years fit that category (both `baseline` and `compared_against` for a temporal category, neither for any other; each year valid by the rules of creating a layer: an integer from 1900 to 2100, not a boolean, and the baseline not after the comparison year), whose index fields have valid types (`id` an integer; `version` an integer of at least 0; `pixel_size` a finite number greater than 0 and at most 10000; `references` missing or a list of strings; `raster_filename` missing, `null` or a string; `attributes_filename` and `considerations_filename` strings; no boolean counts as a number), and whose raster file exists. This SHALL hold whatever produced the index, including a hand edit of the share. A layer whose index fields have an invalid type SHALL be tagged `layer_issue: invalid_fields`, before any other `layer_issue`. One layer left out SHALL NOT change what the listings return for the other layers of its country or of any other country. A layer left out for its index fields, its years or its raster SHALL be logged once as an error naming the country, the layer, and the reason, SHALL be readable from the storage module (`layer_issue`), and SHALL still resolve by id for analysis, tiles, and images, like a disabled layer. It SHALL accept an optional `country` query parameter. When the parameter is given, it SHALL return only that country's layers, and it SHALL return an empty list for a country that is unknown or disabled. When the parameter is omitted, it SHALL return the enabled layers of every enabled country. Each returned layer SHALL include its `version`, `availableCountriesCodes`, and `categoryId`. In the per-country layout, `availableCountriesCodes` SHALL contain exactly the layer's country.

#### Scenario: Disabled layer hidden from listing

- **WHEN** layer 4 is disabled and a client calls `GET /maps`
- **THEN** layer 4 is not in the response

#### Scenario: Layer of a disabled category hidden from listing

- **WHEN** CO's layer 3 is enabled, its category `frontier` is disabled, and a client calls `GET /maps?country=CO`
- **THEN** layer 3 is not in the response, and it still resolves by id for analysis and tiles

#### Scenario: Hand-edited layer whose years don't fit

- **WHEN** a hand edit leaves CO's layer 3 enabled in `deforestation` with `baseline: "2020"` and `compared_against: null`, or with `baseline: "2020a"`
- **THEN** `GET /maps?country=CO` doesn't list layer 3 and answers 200, and an error names CO, layer 3, and the reason

#### Scenario: Hand-edited years that creating a layer would refuse

- **WHEN** a hand edit leaves CO's layer 3 enabled in `deforestation` with `baseline: "2023"` and `compared_against: "2020"`, with years out of range, or with `true` as years
- **THEN** `GET /maps?country=CO` doesn't list layer 3

#### Scenario: Hand-edited enabled that isn't a boolean

- **WHEN** a hand edit leaves CO's layer 3 with `enabled: "false"`
- **THEN** `GET /maps?country=CO` doesn't list layer 3, and `GET /admin/layers` shows it with `enabled: false`

#### Scenario: Hand-edited field of an invalid type

- **WHEN** a hand edit leaves CO's layer 7 enabled with `version: "abc"`, `pixel_size: "abc"`, `references: "x"`, `references: [1, 2]`, `raster_filename: 5` or `attributes_filename: 5`
- **THEN** `GET /maps?country=CO` and `GET /maps` answer 200 without layer 7 and with every other public layer of CO, EC and CR, `GET /countries` answers 200, and an error names CO, layer 7 and the field

#### Scenario: Hand-edited value that creating a layer would refuse

- **WHEN** a hand edit leaves CO's layer 7 enabled with `version: "3"`, `version: true`, `pixel_size: "30"` or `pixel_size: 0`
- **THEN** `GET /maps?country=CO` doesn't list layer 7

#### Scenario: Hand-edited layer without raster

- **WHEN** a hand edit leaves CO's only enabled layer pointing at a raster file that doesn't exist
- **THEN** `GET /maps?country=CO` returns an empty list and `GET /countries` doesn't offer CO

#### Scenario: Raster removed from the share after a listing

- **WHEN** `GET /maps?country=CO` and `GET /countries` have listed CO's only enabled layer, and its raster file is then removed from the share without any change to CO's index
- **THEN** the next `GET /maps?country=CO` returns an empty list and the next `GET /countries` doesn't offer CO

#### Scenario: Version exposed

- **WHEN** a client calls `GET /maps`
- **THEN** each layer object contains an integer `version`

#### Scenario: Category exposed

- **WHEN** a client calls `GET /maps?country=CO` and CO's layers have no `category_id`
- **THEN** each layer object contains `categoryId: "deforestation"`

#### Scenario: Filter by country

- **WHEN** a client calls `GET /maps?country=CR`
- **THEN** the response lists only CR's enabled layers (GFW, TMF, and MOCUPP, ids 0, 1, and 2), each with `availableCountriesCodes: ["CR"]`

#### Scenario: Unknown country

- **WHEN** a client calls `GET /maps?country=PE` and PE is not registered
- **THEN** the response is 200 with an empty list

### Requirement: Layers resolvable by id regardless of enabled state

Deforestation analysis, tile serving, and image generation SHALL resolve a layer by its country and its id, whether the layer or its country is enabled or disabled. A deleted layer SHALL NOT resolve: an analysis that names it SHALL answer 400 naming it as unknown, and its tiles and images SHALL answer 404, like an id the country never had. `POST /layer_analysis/analyze` and `POST /layer_analysis/generate-image` SHALL take the country as `country` in the body. Tiles SHALL be served at `/layer_analysis/tiles/{country}/{id}/dynamic/{z}/{x}/{y}.png`. In the per-country layout, a request without a country SHALL be rejected with 422. In the legacy flat layout the country SHALL be optional, and when it is given, the layer SHALL list it.

#### Scenario: Analysis on a disabled layer

- **WHEN** a client posts an analysis request with a country and the id of one of its disabled layers
- **THEN** the API computes results for that layer as it would for an enabled one

#### Scenario: Tiles of a copied layer

- **WHEN** a client requests `/layer_analysis/tiles/CO/0/dynamic/8/75/120.png` and CO's layer 0 is its copy of GFW
- **THEN** the tile is rendered from `CO/layers/rasters/`

#### Scenario: Same id in two countries

- **WHEN** a client posts an analysis for `country: "CR"` and `maps: [2]`
- **THEN** the results are those of Costa Rica's layer 2 (MOCUPP), not of Colombia's layer 2 (IDEAM)

#### Scenario: Country missing

- **WHEN** the root uses the per-country layout and a client posts an analysis without `country`
- **THEN** the response is 422

#### Scenario: Analysis of a deleted layer

- **WHEN** a CO admin deleted CO's layer 4 and a tab opened before the deletion posts an analysis for `country: "CO"` and `maps: [0, 4]`
- **THEN** the response is 400 naming layer 4 as unknown, and a tile of CO's layer 4 answers 404

### Requirement: Tile URLs carry the layer version

The frontend SHALL append the layer's `version` as a query parameter to deforestation tile URLs. The API SHALL serve the tile regardless of that parameter.

#### Scenario: New raster invalidates cached tiles

- **WHEN** a layer's version changes from 2 to 3
- **THEN** the frontend requests tiles with `?v=3`, so the browser does not reuse tiles cached for `?v=2`

### Requirement: Warning when admin writes target the repository

When the admin feature is enabled and the resolved maps root is inside the repository's tracked `app/maps` directory, the API SHALL log a warning at startup.

#### Scenario: Local admin against Git-tracked files

- **WHEN** the API starts with the admin enabled and `MAPS_ROOT` unset
- **THEN** a startup warning states that admin writes will modify Git-tracked files

### Requirement: Layer ids are numbered within each country

Each country SHALL number its layers from 0. A new layer SHALL receive `max(ids of its country, disabled and deleted layers included) + 1`, computed from that country's index only, where a deleted layer's id is its tombstone's. Ids SHALL never be reused within a country, even after the layer that had one is deleted. Two concurrent creations in a country SHALL NOT receive the same id.

#### Scenario: Id after the migration

- **WHEN** CO's highest id is 2 and Ecuador's is 3, and CO's admin creates a layer
- **THEN** the new layer gets id 3 in CO

### Requirement: Legacy flat layout served read-only

When the root contains a top-level `index.json` and no `countries.json`, the API SHALL serve it as a legacy flat layout:

- `GET /maps` SHALL filter by each entry's `available_countries_codes` when `country` is given;
- `GET /countries` SHALL return the union of the country codes of the enabled layers;
- lookup by id SHALL work as before, with the country optional;
- the admin routes SHALL NOT be registered, and a startup warning SHALL say why.

A root that contains both files SHALL make the API fail at startup with an explicit error. A root with neither SHALL be treated as a flat root whose index is missing, as before this change (`GET /maps` answers 500).

#### Scenario: Local development with the Git-tracked layers

- **WHEN** the API starts with `MAPS_ROOT` unset and `ADMIN_SESSION_SECRET` set
- **THEN** `GET /maps?country=CO` returns GFW, TMF, and IDEAM, `GET /countries` returns CO, CR, and EC, `/admin/*` answers 404, and a startup warning explains that the admin needs a per-country root

#### Scenario: Ambiguous root

- **WHEN** the root contains both `index.json` and `countries.json`
- **THEN** the API refuses to start and names both files in the error

### Requirement: API refuses to start without layers

At startup, the API SHALL check through the storage module that the layers root contains either `countries.json` (per-country layout) or `index.json` (flat layout). When it contains neither, including when the root directory does not exist, the API SHALL fail to start, with an error that names the resolved root and explains how to provide layers: mount the share or a layers folder and set `MAPS_ROOT`. The check SHALL run only at startup and SHALL NOT be part of `/health` or `/health/live`.

#### Scenario: Production image without a mounted root

- **WHEN** the API production image is started without `MAPS_ROOT` and without a mounted layers folder
- **THEN** the process exits during startup with an error naming the missing layers root
- **AND** it never answers `/health`

#### Scenario: Local development from the checkout

- **WHEN** the API is started from a checkout without `MAPS_ROOT`
- **THEN** it starts normally and serves the Git-tracked layers in `app/maps`

#### Scenario: Per-country root

- **WHEN** the API starts with `MAPS_ROOT` pointing at a root that holds `countries.json`
- **THEN** it starts normally

#### Scenario: Root emptied after startup

- **WHEN** the layers root loses its files while the API is running
- **THEN** the API keeps running and `/health` keeps its current response

### Requirement: Lookups by id skip entries without a valid id

Every lookup of a layer by its id (analysis, tiles, images, and the admin routes) SHALL skip an
index entry whose `id` is not an integer (missing, a string such as `"3"`, a list, or a
boolean), and SHALL keep resolving the other layers of its country. A boolean SHALL never match
an id (`true` is not layer 1). Such an entry SHALL stay out of the listings as MB-3 defined
("Public listing returns enabled layers with version").

#### Scenario: Entry without an id before the requested layer

- **WHEN** CO's `index.json` starts with an entry that has no `id`, and a client posts an
  analysis for `country: "CO"` and `maps: [0]`, and requests a tile of CO's layer 0
- **THEN** the analysis answers 200 with layer 0's results and the tile is rendered

#### Scenario: Boolean id

- **WHEN** CO has no layer 1 and an entry with `id: true`, and a client posts an analysis for
  `maps: [1]`
- **THEN** the analysis answers 400 naming layer 1 as unknown

### Requirement: Analysis refuses a layer whose version is invalid

`POST /layer_analysis/analyze` SHALL answer 400, naming the layer and the field `version`, when
a requested layer's `version` is not an integer of at least 0. It SHALL NOT answer 500.

#### Scenario: Hand-edited version

- **WHEN** CO's layer 0 has `version: "abc"` and a client posts an analysis for `maps: [0]`
- **THEN** the response is 400 and its detail names layer 0 and `version`

### Requirement: Layers carry their coverage period and dataset

Each index entry SHALL accept four optional, language-independent fields: `period_start` and `period_end` (the first and last day of the changes the layer counts), `dataset_version` (the source dataset's version as its provider names it) and `dataset_release_date` (the dataset's publication date). A missing key SHALL mean `null`. Dates SHALL be strings in ISO form `yyyy-mm-dd`, real calendar dates with a year from 1900 to 2100; `dataset_version` SHALL be a string of 1 to 100 characters. When both are set, `period_start` SHALL NOT be later than `period_end`. Each field SHALL be independent of the others and of the layer's category.

`GET /maps` SHALL return them as `periodStart`, `periodEnd`, `datasetVersion` and `datasetReleaseDate`, always present, `null` when unknown, and declared required in the OpenAPI. A stored value that breaks these rules SHALL count as an invalid index field: the layer SHALL be hidden from `GET /maps` and `GET /countries`, tagged `layer_issue: invalid_fields` naming that field, and logged once, like any other invalid index field; it SHALL still resolve by id for analysis, tiles and images. These fields SHALL NOT change any analysis result.

#### Scenario: GFW serves its period and version

- **WHEN** CO's GFW entry has `period_start: "2021-01-01"`, `period_end: "2023-12-31"`, `dataset_version: "GFC-2023-v1.11"` and `dataset_release_date: null`
- **THEN** `GET /maps?country=CO` returns GFW with `periodStart: "2021-01-01"`, `periodEnd: "2023-12-31"`, `datasetVersion: "GFC-2023-v1.11"` and `datasetReleaseDate: null`

#### Scenario: Layer that predates the fields

- **WHEN** CO's layer 2 has none of the four keys
- **THEN** `GET /maps?country=CO` lists it with the four fields as `null`

#### Scenario: Invalid stored date

- **WHEN** a hand edit leaves CO's layer 7 with `period_start: "2021-13-01"`, `period_start: 2021`, `dataset_release_date: "01/02/2024"` or `dataset_version: 3`
- **THEN** `GET /maps?country=CO` answers 200 without layer 7, CO's other layers are listed, and layer 7 is tagged `layer_issue: invalid_fields`

#### Scenario: Inverted stored period

- **WHEN** a hand edit leaves CO's layer 7 with `period_start: "2023-12-31"` and `period_end: "2021-01-01"`
- **THEN** `GET /maps?country=CO` doesn't list layer 7, and it is tagged `layer_issue: invalid_fields`

#### Scenario: Git-tracked public layers

- **WHEN** the API serves the Git-tracked flat layout
- **THEN** GFW (id 0) and TMF (id 1) are listed with the period `2021-01-01` to `2023-12-31`, versions `GFC-2023-v1.11` and `TMF v1_2023`, and `datasetReleaseDate: null`; the national layers are listed with the period derived from their years (id 2 `2020-01-01` to `2022-12-31`, ids 3 and 4 `2020-01-01` to `2023-12-31`, id 5 `2021-01-01` to `2022-12-31`) and `datasetVersion` and `datasetReleaseDate` `null`

### Requirement: Deleted layers are tombstones in the index

A country's `index.json` SHALL keep a deleted layer as a tombstone, following `admin-deletion`: an entry is a tombstone if and only if it has the key `deleted`. A tombstone is valid when `deleted` is the JSON boolean `true` and its `id` is a non-negative integer; its other keys SHALL be ignored. An invalid tombstone (for example `"deleted": "true"` or `"id": "4"`) SHALL be logged as an error naming its position and SHALL be treated as a tombstone all the same: it is never a layer.

The index read every route uses SHALL leave tombstones out: no tombstone SHALL be listed by `GET /maps`, `GET /countries` or `GET /admin/layers`, resolved by id (analysis, tiles, images, admin routes, raster uploads), counted in a category's layers (`layerCount`, the category rules) or counted by `tools/layers-ops countries list`. A live entry whose id is also a tombstone's SHALL be left out too, and logged as an error: a deleted id never comes back.

Every write of `index.json` SHALL start from the stored entries, tombstones included, and SHALL write every tombstone back exactly as stored, at its position. A write that would drop a stored tombstone SHALL be refused and SHALL leave the file unchanged. Every id the API assigns SHALL count the integer ids of tombstones as taken. `tools/layers-ops periods` SHALL skip tombstones and publish them unchanged.

#### Scenario: Readers don't see a tombstone

- **WHEN** CO's `index.json` has `{"id": 4, "deleted": true}`
- **THEN** `GET /maps?country=CO` and `GET /admin/layers` don't list layer 4, and an analysis of CO's layer 4 answers 400 naming it as unknown

#### Scenario: Later writes keep the tombstone

- **WHEN** CO's `index.json` has `{"id": 4, "deleted": true}` and a CO admin creates a layer, edits layer 2, hides layer 1 and uploads a raster for layer 3
- **THEN** CO's `index.json` still has `{"id": 4, "deleted": true}` at the same position, with no other key

#### Scenario: A write that would drop a tombstone

- **WHEN** CO's `index.json` has `{"id": 4, "deleted": true}` and a write of CO's index leaves it out
- **THEN** the write is refused and the file is unchanged

#### Scenario: A half-deleted entry

- **WHEN** CO's `index.json` has `{"id": 5, "deleted": "true", ...}` with every field of a layer
- **THEN** layer 5 is not listed or resolved, an error names the entry, and the next layer created in CO gets an id above 5

#### Scenario: Coverage periods

- **WHEN** `tools/layers-ops periods` runs on a country whose `index.json` has `{"id": 4, "deleted": true}`
- **THEN** the tombstone is published unchanged and no warning names it

#### Scenario: Reader of the previous release

- **WHEN** CO's `index.json` has `{"id": 4, "deleted": true}` and the release before tombstones reads it
- **THEN** layer 4 is not in `GET /maps`, its analysis gives every farm a `null` value, the admin can't edit, publish or upload a raster for it, the next layer created gets an id above 4, and no request answers 500

### Requirement: GET /maps serves each concept once

`GET /maps` SHALL return, from a layer's attributes, only `name`, `alias`, `coverage`, `source`,
`resolution` and `updateFrequency`. `alias` SHALL be the layer's short name or acronym as stored
("GFW"), without years: the web adds the coverage period's years. `resolution` SHALL be the
admin's text per language as stored ("30 x 30 metros"), or null when the file has none; the web
builds a resolution from `pixelSize` only when this text is empty. The response SHALL NOT have the
fields `contentDate` or `publishDate`, and the OpenAPI SHALL NOT declare them, even when an
attributes file still holds those keys. A layer's period SHALL come only from `periodStart` and
`periodEnd`, and its publication date only from `datasetReleaseDate`.

#### Scenario: A file that still holds the old keys

- **WHEN** GFW's Spanish attributes file holds `alias: "GFW"`, `resolution: "30 x 30 metros"`,
  `contentDate: "Datos entre 2000 y 2023"` and `publishDate: "2024"`
- **THEN** `GET /maps?language=es` returns GFW with `alias: "GFW"` and
  `resolution: "30 x 30 metros"`, and neither `contentDate` nor `publishDate`

#### Scenario: The contract

- **WHEN** a developer runs `pnpm contracts`
- **THEN** `BaseMapData` in `openapi.json` and `schema.d.ts` has `resolution` and has no
  `contentDate` or `publishDate`

### Requirement: A release command cleans the layers' texts

A command SHALL clean the attributes of every layer of a layers root, flat or per-country (every
registered country), and of every registered country of an Azure Files share. For each layer that
is not a tombstone and has a string `attributes_filename`, and for each of `es` and `en`, it
SHALL:

- strip the years at the end of `alias`: a year (1900–2099) or a range of two years joined by
  `-`, `–`, `—` or `/`, optionally in parentheses, with the spaces around them. "GFW 2020-2023"
  becomes "GFW" and "MOCUPP (2021–2022)" becomes "MOCUPP";
- delete the keys `contentDate` and `publishDate`, whatever their value;
- keep every other key, `resolution` included, and its order.

It SHALL print one line per change, naming the country, the layer id, the language, the field and
the old and new value, or "removed" for a deleted key. It SHALL leave an alias untouched, with a
warning, when stripping would leave it empty. It SHALL warn about an alias that still contains a
year after stripping ("GFW 2020 v2"), so an admin can fix it. A file shared by two layers SHALL be
handled once. A missing attributes file SHALL be a warning. An unreadable index or a file that
isn't a JSON object SHALL be an error, reported with its country, while the others go on, and the
command SHALL then exit non-zero. With `--dry-run` it SHALL write nothing. Run again, it SHALL
change nothing.

On a share, each changed file SHALL be uploaded under a lease, and only if its ETag is still the
one downloaded. A file that changed meanwhile, or that is still leased, SHALL be reported and
skipped, and the command SHALL exit non-zero. A stale lease SHALL be breakable for one file path
of the form `<CC>/metadata/attributes/<es|en>/<file>`. The command SHALL NOT read or write
`index.json` beyond reading the layers it lists, and SHALL NOT change any other text of a layer.

#### Scenario: The Git-tracked layers

- **WHEN** the command runs on `apps/api/app/maps`
- **THEN** the aliases become GFW, TMF, MAATE (ids 2 and 4), IDEAM and MOCUPP in `es` and `en`; no
  attributes file holds `contentDate` or `publishDate`; and the names, coverages, sources,
  resolutions and update frequencies are unchanged

#### Scenario: Dry run on a share

- **WHEN** an operator runs `tools/layers-ops/layers-ops.sh dev texts --dry-run`
- **THEN** it prints, for instance, "CO 0 es alias: 'GFW 2020-2023' -> 'GFW'" and "CO 3 es
  contentDate: removed (was '2026')", and uploads nothing

#### Scenario: An admin saved meanwhile

- **WHEN** `CO/metadata/attributes/es/gfw.json` changes on the share between the download and the
  upload
- **THEN** that file is not uploaded, the line names it, the other files are uploaded, and the
  command exits non-zero

#### Scenario: Idempotent

- **WHEN** the command runs a second time on the same root
- **THEN** it prints no change and writes nothing

#### Scenario: An alias that is only years

- **WHEN** a layer's alias is "2023"
- **THEN** the alias is left as it is and the command warns that it must be fixed in `/admin`

### Requirement: Tiles and images refuse a layer whose raster file name is invalid

`GET /layer_analysis/tiles/{country}/{map_id}/dynamic/{z}/{x}/{y}.png` and
`POST /layer_analysis/generate-image` SHALL answer 400, naming the layer and the field
`raster_filename`, when the requested layer's `raster_filename` is present and is neither `null`
nor a string (a hand edit of the index). They SHALL NOT answer 500. A layer without a raster
(`raster_filename` missing, `null` or empty) SHALL keep answering 404. `POST /layer_analysis/analyze`
SHALL keep reporting such a layer's farms as not computed (`value: null`).

#### Scenario: Hand-edited raster file name on a tile

- **WHEN** CO's layer 0 has `raster_filename: 5` and a client requests
  `/layer_analysis/tiles/CO/0/dynamic/12/1/1.png`
- **THEN** the response is 400 and its detail names layer 0 and `raster_filename`

#### Scenario: Hand-edited raster file name on an image

- **WHEN** CO's layer 0 has `raster_filename: ["loss.tif"]` and a client posts an image request
  for `country: "CO"` and `mapId: 0`
- **THEN** the response is 400 and its detail names layer 0 and `raster_filename`

#### Scenario: Layer without a raster

- **WHEN** CO's layer 0 has `raster_filename: null` and a client requests one of its tiles
- **THEN** the response is 404 "Map raster not found"

