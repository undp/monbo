## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Layer ids are numbered within each country

Each country SHALL number its layers from 0. A new layer SHALL receive `max(ids of its country, disabled and deleted layers included) + 1`, computed from that country's index only, where a deleted layer's id is its tombstone's. Ids SHALL never be reused within a country, even after the layer that had one is deleted. Two concurrent creations in a country SHALL NOT receive the same id.

#### Scenario: Id after the migration

- **WHEN** CO's highest id is 2 and Ecuador's is 3, and CO's admin creates a layer
- **THEN** the new layer gets id 3 in CO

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
