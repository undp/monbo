## ADDED Requirements

### Requirement: Delete a hidden layer

`DELETE /admin/layers/{id}` SHALL delete a hidden layer of the country of the admin's session and SHALL answer 200 with that country's layers, as `GET /admin/layers` lists them after the deletion. The request SHALL be rejected, and nothing SHALL be written or removed:

- with 404 when the id is unknown in the session's country, already deleted, or only exists in another country;
- with 409 when the layer is published (`enabled: true`): it has to be hidden first;
- with 409 while an upload of a raster for that layer is in progress, from the moment the upload is accepted until its job ends; an upload for another layer SHALL NOT block it.

The deletion SHALL first replace the layer's index entry, in place, by the tombstone `{"id": <id>, "deleted": true}` (see «Deleted layers are tombstones in the index» in `layer-storage`), and only then remove the layer's files from the country's folder:

- its raster: every `<stem>-v<N>.tif` file of the layer's raster stem (the stem of its `raster_filename` without `-v<N>`, or `layer-<id>` when it has none) and its `raster_filename` itself; when another layer of the country has the same raster stem, only the layer's own `raster_filename`; never a file another layer of the country names;
- its attributes (`.json`) and considerations (`.md`) in `es` and `en`, unless another layer of the country names the same file.

A file that is already missing SHALL be skipped. A file that can't be removed SHALL be left on the share and logged as an error naming it; the deletion SHALL still answer 200, because the layer is deleted and its id reserved. A file name in the entry that isn't a bare file name SHALL never be removed. An index entry with fields of an invalid type SHALL still be deletable; only its valid file names are removed.

Deleting a layer SHALL NOT change any other layer, category or file. A result or report produced before the deletion SHALL keep what it showed; afterwards the layer SHALL behave as an id the country never had (see «Layers resolvable by id regardless of enabled state» in `layer-storage`).

#### Scenario: Delete a hidden layer

- **WHEN** CO's layer 4 is hidden, has the rasters `layer-4-v1.tif` and `layer-4-v2.tif` (current) and the metadata `layer-4.json` and `layer-4.md` in `es` and `en`, and a CO admin deletes it
- **THEN** the response is 200 without layer 4, CO's `index.json` has `{"id": 4, "deleted": true}` where layer 4 was, and the two rasters and the four metadata files are gone

#### Scenario: A published layer

- **WHEN** CO's layer 2 is published and a CO admin deletes it
- **THEN** the response is 409, and the index and the files are unchanged

#### Scenario: An upload in progress

- **WHEN** a raster upload for CO's hidden layer 4 is queued or running and a CO admin deletes layer 4
- **THEN** the response is 409 and layer 4 is unchanged; deleting CO's hidden layer 5 at the same time succeeds

#### Scenario: Another country's layer

- **WHEN** a CR admin deletes layer 3 and only EC has a layer 3
- **THEN** the response is 404 and EC's layer 3 is unchanged

#### Scenario: Already deleted

- **WHEN** CO deleted layer 4 and a CO admin deletes layer 4 again
- **THEN** the response is 404

#### Scenario: Shared raster stem

- **WHEN** CO's hidden layer 3 points at `layer-7-v1.tif`, CO's layer 7 points at `layer-7-v2.tif`, and a CO admin deletes layer 3
- **THEN** `layer-7-v1.tif` is removed and `layer-7-v2.tif` is kept

#### Scenario: A file that can't be removed

- **WHEN** CO's hidden layer 4's raster can't be removed from the share and a CO admin deletes layer 4
- **THEN** the response is 200 without layer 4, the tombstone is written, and an error names the file left behind

#### Scenario: The category's last layer

- **WHEN** CO's category `protected_areas` has only the hidden layer 6 and a CO admin deletes layer 6
- **THEN** `GET /admin/categories` gives `protected_areas` a layer count of 0

## MODIFIED Requirements

### Requirement: Create a layer

`POST /admin/layers` SHALL create a layer in the country of the admin's session, from the index fields, its `category_id`, and the en/es attributes and considerations. The new layer SHALL receive `id = max(ids of the session's country) + 1`, with disabled and deleted layers counted (a deleted layer's id is its tombstone's, see «Deleted layers are tombstones in the index» in `layer-storage`), and SHALL start with `enabled: false`, no raster and `version: 0`, so that its first raster is version 1. Metadata files SHALL be named `layer-<id>.json` and `layer-<id>.md` inside that country's folder. `name` and `alias` SHALL be required in both `en` and `es`. The other attribute fields and the considerations SHALL be optional. `category_id` SHALL be required and SHALL name a category of the session's country that resolves and is enabled; otherwise the request SHALL be rejected with 400 and nothing SHALL be written. `baseline` and `compared_against` SHALL be both present when the category is temporal and both absent or `null` when it is not; otherwise the request SHALL be rejected with 400. The request SHALL be rejected with 422 when only one year is given, when `baseline` > `compared_against`, or when `pixel_size` ≤ 0. The index entry SHALL always contain `category_id`, `baseline` and `compared_against`, the years as `null` when the layer has none. The request SHALL NOT accept a list of countries.

#### Scenario: Successful creation

- **WHEN** a CO admin posts valid fields with `category_id: "deforestation"` and years, and CO's highest id is 2
- **THEN** a layer with id 3, `enabled: false`, `version: 0`, no raster and `category_id: "deforestation"` is created under `CO/`, and `GET /maps` does not list it

#### Scenario: Layer of a non-temporal category

- **WHEN** a CO admin posts `category_id: "protected_areas"` (not temporal) without years
- **THEN** the layer is created and its index entry has `baseline: null` and `compared_against: null`

#### Scenario: Years for a non-temporal category

- **WHEN** a CO admin posts `category_id: "protected_areas"` (not temporal) with `baseline: 2020` and `compared_against: 2023`
- **THEN** the response is 400 and nothing is written

#### Scenario: Missing years for a temporal category

- **WHEN** a CO admin posts `category_id: "deforestation"` without years
- **THEN** the response is 400 and nothing is written

#### Scenario: Category of another country

- **WHEN** only EC has a category `protected_areas_ec` and a CO admin posts `category_id: "protected_areas_ec"`
- **THEN** the response is 400 and nothing is written

#### Scenario: Disabled category

- **WHEN** CO's `frontier` is disabled and a CO admin posts `category_id: "frontier"`
- **THEN** the response is 400 and nothing is written

#### Scenario: Missing category

- **WHEN** an admin posts a layer without `category_id`
- **THEN** the response is 422

#### Scenario: Ids are never reused

- **WHEN** CO's highest id belongs to a disabled layer 9 and a CO admin creates a layer
- **THEN** the new layer gets id 10, whatever the ids of other countries

#### Scenario: A deleted id is never reused

- **WHEN** CO's highest id was layer 9, a CO admin deleted it, and then creates a layer
- **THEN** the new layer gets id 10, and CO's `index.json` still has `{"id": 9, "deleted": true}`

#### Scenario: Invalid years

- **WHEN** an admin posts `baseline: 2023` and `compared_against: 2020`
- **THEN** the response is 422 and nothing is written

#### Scenario: Missing translation

- **WHEN** an admin posts attributes with an `en` name but no `es` name
- **THEN** the response is 422

### Requirement: Enable and disable layers

`PATCH /admin/layers/{id}` with `{ "enabled": true | false }` SHALL change the layer's visibility in the public listing. Enabling a layer that has no raster file SHALL fail with 409. Enabling a layer whose category doesn't resolve in its country, or is disabled, or whose years don't fit its category (a temporal category needs both years, any other none), or whose index fields have an invalid type (`layer_issue: invalid_fields`), SHALL fail with 400. Disabling SHALL always be allowed. Ids that are unknown, deleted or that belong to another country SHALL return 404. A hidden layer SHALL be deleted only through `DELETE /admin/layers/{id}` (see «Delete a hidden layer»).

#### Scenario: Disable a layer

- **WHEN** an EC admin disables layer 2
- **THEN** `GET /maps?country=EC` no longer lists layer 2, and an analysis of EC's layer 2 still works

#### Scenario: Enable without raster

- **WHEN** an admin enables a newly created layer that has not ingested a raster
- **THEN** the response is 409 and the layer stays disabled

#### Scenario: Enable in a disabled category

- **WHEN** CO's layer 4 has a raster, its category `frontier` is disabled, and a CO admin enables it
- **THEN** the response is 400 and the layer stays disabled

#### Scenario: Enable with a broken category

- **WHEN** CO's layer 3 has a raster and `category_issue: "unknown_category"`, and a CO admin enables it
- **THEN** the response is 400 and the layer stays disabled

#### Scenario: Enable with years that don't fit the category

- **WHEN** CO's layer 7 has a raster and no years, its category `deforestation` is temporal, and a CO admin enables it
- **THEN** the response is 400 and the layer stays disabled

#### Scenario: Enable with an index field of an invalid type

- **WHEN** CO's layer 7 has a raster and `version: "abc"`, and a CO admin enables it
- **THEN** the response is 400 and the layer stays disabled

#### Scenario: Another country's layer

- **WHEN** a CR admin calls `PATCH /admin/layers/3` and only EC has a layer 3
- **THEN** the response is 404 and EC's layer 3 is unchanged
