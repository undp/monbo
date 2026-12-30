# Layer Administration

## Purpose

Define the admin API and UI for managing a country's deforestation layers: listing them,
creating and editing a layer's fields and bilingual metadata, and publishing or hiding it, always
within the country of the admin's session.
## Requirements
### Requirement: List all layers for administration

`GET /admin/layers` SHALL return every layer, enabled or disabled, of the country in the admin's session, and no layer of any other country. A layer whose `id` is not an integer SHALL be left out and logged, because no admin route can address it; one bad layer SHALL NOT make the listing fail. Each entry SHALL include:

- the index fields: `id`, `pixel_size`, `baseline`, `compared_against`, `references`, `enabled`, `version`, `raster_filename`, `category_id` (`deforestation` when the entry has none); a field whose stored value is invalid SHALL be shown empty (`null`, or `[]` for `references`), and so SHALL the attributes or considerations of an invalid file name;
- `category_issue`: `null` when the layer's category resolves in its country, otherwise `unknown_category`, `invalid_category` or `unreadable_categories`;
- `category_enabled`: whether the layer's category resolves and is enabled;
- `layer_issue`: `null`, or why the layer can't be public even with a usable category: `invalid_fields` when an index field has an invalid type (see `layer-storage`, "Public listing returns enabled layers with version"), else `years_mismatch` when its years don't fit the category's `temporal`, `missing_raster` when it has no raster;
- the attributes and considerations in every supported language (`en`, `es`);
- whether a raster file is currently present.

#### Scenario: Disabled layers included

- **WHEN** a CO admin calls `GET /admin/layers` while CO's layer 2 is disabled
- **THEN** layer 2 appears in the response with `enabled: false`

#### Scenario: Other countries' layers excluded

- **WHEN** a CR admin calls `GET /admin/layers`
- **THEN** the response contains CR's layers (GFW, TMF, and MOCUPP) and no layer of CO or EC

#### Scenario: Layer with a broken category

- **WHEN** CO's layer 3 has `category_id: "frontier"` and CO has no category `frontier`
- **THEN** layer 3 appears with `category_id: "frontier"`, `category_issue: "unknown_category"` and `category_enabled: false`

#### Scenario: Layer that can't be public

- **WHEN** CO's layer 7 is in `deforestation` with only a baseline year, and layer 8 has no raster file
- **THEN** layer 7 appears with `layer_issue: "years_mismatch"` and layer 8 with `layer_issue: "missing_raster"`

#### Scenario: Year that can't be read

- **WHEN** a hand edit leaves CO's layer 7 with `baseline: "2020a"`
- **THEN** `GET /admin/layers` answers 200 and shows layer 7 with `baseline: null` and `layer_issue: "years_mismatch"`

#### Scenario: Field of an invalid type

- **WHEN** a hand edit leaves CO's layer 7 with `version: "abc"`, `pixel_size: "abc"`, `references: "x"` or `references: [1, 2]`
- **THEN** `GET /admin/layers` answers 200 and shows layer 7 with `layer_issue: "invalid_fields"`, and that field as `null` (`version`, `pixel_size`) or `[]` (`references`)

#### Scenario: Id that isn't an integer

- **WHEN** a hand edit leaves a CO layer with `id: "abc"`
- **THEN** `GET /admin/layers` answers 200 with CO's other layers, and an error is logged

#### Scenario: Legacy layer

- **WHEN** CO's layer 0 has no `category_id` in the index
- **THEN** it appears with `category_id: "deforestation"`, `category_issue: null` and `category_enabled: true`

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

### Requirement: Edit a layer

`PUT /admin/layers/{id}` SHALL replace a layer's editable index fields, its `category_id`, and its en/es attributes and considerations, using the same validation as creation, except that the layer MAY keep its current category while that category is disabled. Changing the `category_id` of a published (enabled) layer SHALL be rejected with 400. If the layer has a raster, changing `pixel_size` SHALL be rejected with 409 when its area differs from the raster's cell area by more than 5% at any latitude of the raster. It SHALL write to the layer's existing metadata filenames in its country's folder. It SHALL NOT change `id`, `raster_filename`, `version`, `enabled`, or the layer's country. Ids that are unknown or that belong to another country SHALL return 404.

#### Scenario: Edit a copied layer

- **WHEN** a CO admin updates the `es` considerations of layer 0 (CO's copy of GFW)
- **THEN** `CO/metadata/considerations/es/gfw.md` contains the new text, `GET /maps?country=CO&language=es` returns it, and EC's and CR's GFW are unchanged

#### Scenario: Move a hidden layer to another category

- **WHEN** CO's layer 3 is disabled, has `category_id: "frontier"` that doesn't resolve, and a CO admin puts it with `category_id: "protected_areas"` and no years
- **THEN** layer 3 belongs to `protected_areas`, with no years, and its `category_issue` is `null`

#### Scenario: Move a published layer

- **WHEN** CO's layer 0 is enabled in `deforestation` and a CO admin puts it with `category_id: "protected_areas"`
- **THEN** the response is 400 and nothing is written

#### Scenario: Keep a disabled category

- **WHEN** CO's layer 4 is disabled in the disabled category `frontier` and a CO admin edits its texts keeping `category_id: "frontier"`
- **THEN** the change is saved

#### Scenario: Unknown layer

- **WHEN** an admin calls `PUT /admin/layers/999`
- **THEN** the response is 404

#### Scenario: Another country's layer

- **WHEN** a CO admin calls `PUT /admin/layers/3` and only EC has a layer 3
- **THEN** the response is 404 and nothing is written

#### Scenario: Edit pixel size to disagree with the raster

- **WHEN** an admin changes a 30 m raster's layer pixel size to 10 m
- **THEN** the response is 409 and neither the index nor metadata is changed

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

### Requirement: Admin UI

The frontend SHALL provide admin pages under `/[locale]/admin`:

- a login page that asks only for the passkey (see "The login form explains its errors" in `admin-authentication`);
- a layers list showing id, name with its alias under it, category, period, raster presence, version and enabled state, with an enable/disable control;
- a create/edit form for the index fields and the layer's category, with en/es tabs for attributes and considerations and a rendered markdown preview of the considerations, and with no countries field; each tab labels its fields in the tab's language, and an info button next to the texts section opens an example of a filled-in layer;
- a raster section on the edit page that guides the upload in steps (see "Raster upload in steps");
- a categories page (see "Category administration UI");
- a usage page (see the `usage-dashboard` capability).

A layer's period in the layers list SHALL be its coverage period as the public app shows it (the territorial-analysis requirement "Every layer is labelled with its coverage period", in its form without prefix: "2021–2023", "Desde 2021", "No informado por la fuente"), never its baseline and comparison years. A layer with no years and no coverage dates SHALL read "Current" when its category is not temporal, and "—" otherwise (a layer whose category doesn't resolve). Wherever the admin names a layer by its alias (under its name in the list, its publish switch, its messages, its trash and the delete modal), it SHALL use the layer's short name as the territorial-analysis requirement "A layer's short name carries its coverage years" defines it ("GFW 2021–2023"), from the alias in the admin's language (or else the other one).

The layer form SHALL require choosing the layer's category: a new layer SHALL start without one, and the choices SHALL be the country's enabled categories plus the layer's current category when it is disabled or doesn't resolve, shown as such. A category that doesn't resolve SHALL NOT be accepted on save. The category of a published layer SHALL NOT be editable, and the form SHALL say to hide the layer first. The baseline and comparison years SHALL be shown, required and sent only when the chosen category is temporal; otherwise the form SHALL send them as `null`. They SHALL be labelled "Año de línea base del bosque" / "Forest baseline year" and "Último año de pérdida" / "Last loss year", each with its explanation below it: "Bosque de referencia. Para la EUDR es 2020: solo cuenta la pérdida posterior." / "Reference forest. For the EUDR it is 2020: only later loss counts." and "Último año con pérdida que incluye el raster. El período que muestra la app sale de Inicio y Fin del período." / "Last year with loss in the raster. The period the app shows comes from the period start and end."

The layers list and the layer editor SHALL say why a layer that is enabled is not public, and how to fix it: its category doesn't exist, is invalid in the categories file, or the file can't be read (`category_issue`); its category is disabled; an index field has an invalid type, which the operations team fixes in the index (`layer_issue: invalid_fields`); its years don't fit the category (`layer_issue: years_mismatch`); or it has no raster (`layer_issue: missing_raster`). The layers list SHALL show "—" as the version of a layer whose version can't be read, and the layer form SHALL start with an empty, required pixel size when the stored one can't be read. When an admin tries to publish a layer that one of these reasons blocks, the UI SHALL show that reason instead of a generic error.

Every signed-in admin page SHALL show a sidebar at its left with the name of the country the session administers, under "Admin session"; a navigation with four items, "Layers", "Categories", "Reports" («Informes») and "Usage", that marks the current one; and "Log out", at the sidebar's bottom. Logging out SHALL end the session and open the admin login. The layer, category and fields pages SHALL show the administered country in their eyebrow, "Admin · {country}", above their title; the usage page covers every country, so its eyebrow SHALL be "Admin" alone. On the admin pages, the login included, the header SHALL show only the language selector and two links of the site navigation (`site-navigation`): "Back to home" ("Volver al inicio"), which opens the start page without ending the session, and "Methodology". It SHALL NOT show the public "Home" and "Analysis" links, the country selector, the admin sections or the administered country. Below 900 px wide, the sidebar SHALL be hidden and the header's menu SHALL show the administered country and the four items before "Back to home" and "Methodology", and "Log out" after them, so the admin pages fit a 390 px screen without horizontal scrolling. All UI text SHALL be translated in `en` and `es`. The admin pages SHALL NOT be linked from the public home page or header.

#### Scenario: Create and publish a layer from the UI

- **WHEN** a CO admin logs in, creates a layer in a category, uploads a valid binary raster, waits for it to be validated, and publishes the layer from the raster section
- **THEN** the layer appears in the public map selection for Colombia only, in its category, with its metadata and tiles

#### Scenario: Layer of a non-temporal category

- **WHEN** an admin edits a layer of `protected_areas`, which is not temporal, and saves
- **THEN** the form shows no years and the API receives `baseline: null` and `compared_against: null`

#### Scenario: Layer of a temporal category

- **WHEN** an admin creates a layer in `deforestation` and leaves the comparison year empty
- **THEN** the form asks for the year and doesn't save

#### Scenario: Layers' periods

- **WHEN** CO has layer 1 in `deforestation` with alias "GFW", baseline 2020, comparison year 2023 and the period 2021-01-01 to 2023-12-31, layer 2 in `deforestation` with years and no period, and layer 4 in `protected_areas`, which is not temporal, without a period
- **THEN** the layers list shows "2021–2023" as the period of layer 1 and "GFW 2021–2023" under its name, "No informado por la fuente" for layer 2 and "Current" for layer 4, and "2020 → 2023" appears nowhere

#### Scenario: Years explained

- **WHEN** a CO admin opens a layer of `deforestation` in Spanish
- **THEN** the years read "Año de línea base del bosque" and "Último año de pérdida", each with its explanation below it

#### Scenario: No category chosen

- **WHEN** an admin fills a new layer without choosing a category and saves
- **THEN** nothing is sent to the API and the category field asks for one

#### Scenario: Published layer keeps its category

- **WHEN** an admin opens the editor of a published layer
- **THEN** its category can't be changed, and the form says to hide the layer first

#### Scenario: Enabled layer hidden by a disabled category

- **WHEN** CO's layer 4 is enabled, has a raster, and its category `frontier` is disabled
- **THEN** the layers list shows `frontier` in its category column and says that the layer is not public because its category is disabled, and the layer's editor says the same

#### Scenario: Layer with an index field of an invalid type

- **WHEN** CO's layer 7 is enabled and has `layer_issue: "invalid_fields"` and `version: null`
- **THEN** the layers list shows "—" as its version and says that the layer is not public because its index entry has invalid fields and that the operations team must fix it, and the layer's editor says the same

#### Scenario: Broken category shown

- **WHEN** CO's layer 3 has `category_issue: "unknown_category"` with `category_id: "frontier"`
- **THEN** the layers list shows `frontier` as a category that doesn't exist, and the editor asks to choose a valid category before saving

#### Scenario: Country shown

- **WHEN** an admin logs in with EC's passkey
- **THEN** the sidebar shows "Ecuador" as the administered country, and the layers page's eyebrow reads "Admin · Ecuador"

#### Scenario: Language switch

- **WHEN** an admin switches the UI language to `es`
- **THEN** every admin label, message, and validation error is shown in Spanish, except the fields of the English tab, which stay in English

#### Scenario: Not discoverable from public pages

- **WHEN** a visitor browses the home page and header
- **THEN** there is no link to the admin pages

#### Scenario: Navigate between layers, categories and usage

- **WHEN** a logged-in admin on the layers list clicks "Categories" in the sidebar
- **THEN** the categories page opens and "Categories" is marked as the current item

#### Scenario: Minimal header

- **WHEN** a logged-in CO admin opens the layers page on a wide screen
- **THEN** the header shows only "Back to home", "Methodology" and the language selector, without "Analysis", the admin sections, "Colombia" or the country selector

#### Scenario: Log out from the sidebar

- **WHEN** a logged-in admin clicks "Log out" at the bottom of the sidebar
- **THEN** the session token is removed and the admin login opens

#### Scenario: Navigation on a phone

- **WHEN** a logged-in CO admin opens the categories page on a 390 px wide screen and opens the header's menu
- **THEN** there is no sidebar, the menu shows "Colombia", then "Layers", "Categories" (marked as current), "Reports", "Usage", "Back to home", "Methodology" and "Log out", and the page doesn't scroll horizontally

#### Scenario: Layer editor on a phone

- **WHEN** a CO admin opens a layer's editor, raster steps included, on a 390 px wide screen
- **THEN** the page doesn't scroll horizontally

#### Scenario: No navigation before login

- **WHEN** a visitor opens the admin login page
- **THEN** the page has no sidebar, and the header shows "Back to home" and "Methodology", and no "Layers", "Categories", "Usage" or "Log out" items

#### Scenario: Back to the start page and in again

- **WHEN** a logged-in admin on `/en/admin/layers` clicks "Back to home" and then opens `/en/admin` in the same tab
- **THEN** the start page opens in English, and the admin goes straight to the layers list, still logged in

### Requirement: Raster upload in steps

The raster section SHALL show a step indicator that is always visible, above the current state:
- 1 "Select the file";
- 2 "Upload and validate";
- 3 "Publish the layer", only when the layer was not published when the section opened or when the admin chose to replace the raster.

A layer that is already published SHALL show two steps. Each step SHALL show whether it is pending, active or done, with a subtitle that reflects the state (for example the file name, "In progress…", "Validated").

The section SHALL go through these states:
- **No file**: a drop zone that accepts `.tif`/`.tiff` by dropping or through a "Select file" button, with the accepted format described.
- **File chosen**: the file's name and size, a "Change file" action, the optional nodata field, and a single "Upload and validate" button. No disabled upload button SHALL be shown before a file is chosen.
- **Processing**:
  - the file row with the current phase and, when measurable, a percentage (the upload's, then the validation's);
  - a progress bar, indeterminate while converting;
  - a checklist of phases that ticks each one as it ends: uploading the file, validating pixels (values 0 and 1), converting to an optimized GeoTIFF;
  - a note that it can take a few minutes, and a "Cancel" button.
- **Ready to publish**, only with three steps: the raster is active and the layer is not published. A "Publish layer" button enables the layer.
- **Done**: which file the layer now uses, and a "Replace raster" action that goes back to "No file".

A failed upload or ingestion SHALL return to "File chosen", keeping the file and the nodata value and showing the error in the user's language. "Cancel" SHALL return to "No file" without changing the layer's raster: while uploading it aborts the request, and while processing it cancels the job. When the API answers that activation has already begun, the section SHALL show the outcome of the job instead. The section SHALL NOT show the raster report or the ingestion warnings.

When the section opens on a layer that has a raster but is not published, it SHALL start in "Ready to publish", with "Replace raster" also available.

#### Scenario: New layer, upload and publish

- **WHEN** an admin opens a new layer without a raster, chooses a valid `.tif` and presses "Upload and validate"
- **THEN** the indicator shows three steps, the checklist ticks uploading, validating and converting, and the section ends in "Ready to publish". After "Publish layer", all three steps are done and the layer is enabled

#### Scenario: Replacing the raster of a published layer

- **WHEN** an admin opens a published layer and uploads a valid raster
- **THEN** the indicator shows two steps, and the section ends in "Done", naming the new file, without offering to publish

#### Scenario: Invalid raster

- **WHEN** the uploaded raster contains values other than 0 and 1
- **THEN** the section returns to "File chosen" with the same file and shows the translated error listing the offending values

#### Scenario: Cancel while validating

- **WHEN** an admin presses "Cancel" while the job is validating
- **THEN** the section returns to "No file", the job ends `cancelled`, and the layer keeps its previous raster

#### Scenario: Unpublished layer with a raster

- **WHEN** an admin opens a layer that has a raster but is not published
- **THEN** the section starts in "Ready to publish", with steps 1 and 2 done and a "Replace raster" action

### Requirement: Admin contracts generated from the API

The admin request and response models SHALL be defined as Pydantic models in the API, including the ingestion job and the upload and cancel responses, and SHALL be declared as the routes' response models. The frontend's admin types SHALL be generated from the API's OpenAPI (`api-contracts`), never written by hand. The public `MapData` type SHALL expose `version` and `pixelSize`, so the frontend can invalidate analysis results when a raster or its calculation metadata changes.

#### Scenario: Contract parity

- **WHEN** a field is added to or removed from an admin Pydantic model and the contracts are regenerated
- **THEN** the frontend's admin type changes accordingly with no hand edit, and the compiler flags any code that relied on the old shape

#### Scenario: Ingestion job typed from the API

- **WHEN** the frontend polls `GET /admin/jobs/{jobId}`
- **THEN** the response's type comes from the API's `IngestionJob` model

### Requirement: List categories for administration

`GET /admin/categories` SHALL return the categories of the country in the admin's session, enabled or not, and no category of any other country. The response SHALL contain `categories`, `readable` and `errors`. `categories` SHALL hold the country's effective categories in the order `GET /categories` uses (the built-in `deforestation` first when it is not stored), each in camelCase with `id`, `name`, `description`, `icon`, `color`, `polarity`, `thresholdPercentage`, `resultLabels`, `temporal`, `enabled`, `layerCount` and `publishedLayerCount`, all always present. `thresholdPercentage` SHALL be the category's own threshold, or `null` when it uses the global one. `layerCount` SHALL count the country's layers whose `category_id` is that id, and `publishedLayerCount` those of them that are enabled. A deleted layer (a tombstone in `index.json`, the `admin-deletion` spec) SHALL NOT be counted, nor SHALL it count as a layer of any category in the other category routes. `readable` SHALL be `false` when the country's `categories.json` can't be parsed or read, and `errors` SHALL list the problems of the file (an unreadable file, rejected entries) without any path of the share. A rejected category SHALL NOT be listed.

#### Scenario: Country without stored categories

- **WHEN** a CO admin calls `GET /admin/categories` and CO has no `categories.json` and three enabled layers
- **THEN** the response lists only `deforestation`, with `thresholdPercentage: null`, `enabled: true`, `layerCount: 3` and `publishedLayerCount: 3`, `readable: true` and no errors

#### Scenario: Other countries' categories excluded

- **WHEN** EC has a category `protected_areas_ec` and a CO admin calls `GET /admin/categories`
- **THEN** `protected_areas_ec` is not in the response

#### Scenario: Rejected entry reported

- **WHEN** CO's `categories.json` has a `frontier` entry with `polarity: "inside"`
- **THEN** `frontier` is not listed, `readable` is `true`, and `errors` names the entry and the reason

#### Scenario: Unreadable file reported

- **WHEN** CO's `categories.json` is not valid JSON
- **THEN** the response is 200 with no categories, `readable: false`, and an error saying the file is not valid JSON

#### Scenario: A deleted layer isn't counted

- **WHEN** CO's `index.json` has the published layer 1 in `deforestation` and the tombstone `{"id": 4, "deleted": true}`, and a CO admin calls `GET /admin/categories`
- **THEN** `deforestation` has `layerCount: 1` and `publishedLayerCount: 1`

### Requirement: Create a category

`POST /admin/categories` SHALL create a category in the country of the admin's session from the fields `name`, `description`, `icon`, `color`, `polarity`, `thresholdPercentage` (optional, `null` for the global threshold), `resultLabels` and `temporal`, validated with the rules of the per-country category file. The request SHALL NOT accept an `id`: the API SHALL make it from the Spanish name, in lowercase ASCII letters, digits and underscores, starting with a letter and at most 50 characters ("Frontera agrícola" → `frontera_agricola`), and SHALL use `category` when the name has no letter to start one with. When that id is already used in the country, by a valid or a rejected entry or by a deleted category's tombstone, or is `deforestation` or `new` (the path of the admin's create page), the API SHALL add `_2`, `_3` and so on, so category ids are never reused. The response SHALL return the id. The new category SHALL start enabled and SHALL be added at the end of the country's `categories.json`. Invalid fields SHALL be rejected with 422. When layers of the country already point at the id (for example after a hand edit), the request SHALL be rejected with 400, naming those layers, while any of them is published or has years that don't fit the new `temporal` (a temporal category needs both years, any other none); those layers SHALL become public only by being enabled afterwards. When the country's `categories.json` can't be read, the request SHALL be rejected with 409 and the file SHALL NOT be changed. The request SHALL NOT accept a country.

#### Scenario: Create protected areas

- **WHEN** a CO admin posts the Spanish name "Protected areas", `polarity: "avoid"`, `temporal: false`, `thresholdPercentage: 0` and valid texts
- **THEN** the response is 201 with `id: "protected_areas"`, `GET /admin/categories` lists it enabled with no layers, and `GET /categories?country=CO` lists it with `thresholdPercentage: 0`

#### Scenario: Used id

- **WHEN** CO already has a disabled category `frontier` and a CO admin posts the Spanish name "Frontier"
- **THEN** the response is 201 with `id: "frontier_2"`, and `frontier` is unchanged

#### Scenario: Reserved id

- **WHEN** a CO admin posts the Spanish name "New"
- **THEN** the category is created with `id: "new_2"`, so its edit page isn't hidden by the create page

#### Scenario: An id sent by the client

- **WHEN** an admin posts `id: "frontier"`
- **THEN** the response is 422 and nothing is written

#### Scenario: Invalid polarity

- **WHEN** an admin posts `polarity: "inside"`
- **THEN** the response is 422 and nothing is written

#### Scenario: Create a category that published layers already point at

- **WHEN** CO's layer 8 is enabled with `category_id: "wetlands"`, CO has no `wetlands` category, and a CO admin posts the Spanish name "Wetlands"
- **THEN** the response is 400 naming layer 8, nothing is written, and `GET /maps?country=CO` still doesn't list layer 8

#### Scenario: Create a category over hidden layers

- **WHEN** CO's hidden layer 8 has `category_id: "wetlands"` and both years, and a CO admin posts the Spanish name "Wetlands" with `temporal: true`
- **THEN** the category `wetlands` is created, layer 8 stays hidden, and enabling it publishes it

#### Scenario: Same id in another country

- **WHEN** EC has `protected_areas` and a CO admin posts the Spanish name "Protected areas"
- **THEN** the category `protected_areas` is created in CO and EC's is unchanged

#### Scenario: A deleted category's id

- **WHEN** CO deleted its category `frontier` and a CO admin posts the Spanish name "Frontier"
- **THEN** the response is 201 with `id: "frontier_2"`, and the tombstone of `frontier` is still in CO's `categories.json`

### Requirement: Edit a category

`PUT /admin/categories/{id}` SHALL replace a category's editable fields (`name`, `description`, `icon`, `color`, `polarity`, `thresholdPercentage`, `resultLabels`, `temporal`) with the same validation as creation. It SHALL NOT change `id` or `enabled`. A change of `polarity` SHALL be rejected with 400 while the category has published layers, and a change of `temporal` SHALL be rejected with 400 while the category has any layer; the message SHALL name the layers involved. Changes to the texts, icon, color and threshold SHALL be allowed at any time. Editing the built-in `deforestation` while it is not stored SHALL store it, first in the file. Editing an id that the file holds as a rejected entry SHALL replace every entry with that id by the new valid one, and SHALL be rejected with 400 while the country has published layers in that category, because the rejected entry's polarity and years can't be read, or when the years of any of its layers don't fit the new `temporal` (a temporal category needs both years, any other none). The repaired entry SHALL keep its stored `enabled` when it is a boolean. The write SHALL keep every other entry of `categories.json` as it was stored, including rejected ones. Ids that are not in the session's country SHALL return 404. When the country's `categories.json` can't be read, the request SHALL be rejected with 409 and the file SHALL NOT be changed.

#### Scenario: Change a threshold

- **WHEN** a CO admin sets `thresholdPercentage: 5` on `deforestation`, which is built in and has published layers
- **THEN** CO's `categories.json` starts with `deforestation` with `threshold_percentage: 5`, and `GET /categories?country=CO` returns it first with `thresholdPercentage: 5`

#### Scenario: Polarity of a category with published layers

- **WHEN** CO's `frontier` has published layer 4 and a CO admin changes its polarity to `avoid`
- **THEN** the response is 400 naming layer 4, and the category is unchanged

#### Scenario: Polarity of a category with only hidden layers

- **WHEN** CO's `frontier` has only the disabled layer 4 and a CO admin changes its polarity
- **THEN** the change is saved

#### Scenario: Temporal of a category with layers

- **WHEN** CO's `protected_areas` has a layer and a CO admin sets `temporal: true`
- **THEN** the response is 400 and the category is unchanged

#### Scenario: Repair a rejected entry

- **WHEN** CO's `categories.json` holds two entries with id `frontier` and an unparseable entry without an id, and a CO admin puts a valid `frontier`
- **THEN** the file holds one valid `frontier` and still holds the entry without an id, and CO's layers in `frontier` are no longer tagged `invalid_category`

#### Scenario: Repair a rejected entry with published layers

- **WHEN** CO's `frontier` entry is rejected and CO's layer 4, in `frontier`, is published
- **THEN** a CO admin's `PUT /admin/categories/frontier` answers 400 naming layer 4, and the file is unchanged

#### Scenario: Repair that doesn't fit its layers' years

- **WHEN** CO's `protected_areas` entry is rejected, CO's hidden layer 6 in it has no years, and a CO admin puts `protected_areas` with `temporal: true`
- **THEN** the response is 400 naming layer 6, and the file is unchanged

#### Scenario: Repair a disabled entry

- **WHEN** CO's `frontier` entry is rejected and stored with `enabled: false`, and a CO admin puts a valid `frontier`
- **THEN** `frontier` is stored valid and still disabled, and `GET /categories?country=CO` doesn't list it

#### Scenario: Another country's category

- **WHEN** a CO admin calls `PUT /admin/categories/protected_areas_ec` and only EC has it
- **THEN** the response is 404 and EC's category is unchanged

### Requirement: Enable and disable categories

`PATCH /admin/categories/{id}` with `{ "enabled": true | false }` SHALL change whether the category and its layers can be public. Disabling or enabling a category that has published layers SHALL be rejected with 400, with a message naming those layers, and nothing SHALL be written: its layers become public only by being enabled with `PATCH /admin/layers/{id}` (a disabled category with published layers only exists after a hand edit). Enabling or disabling the built-in `deforestation` while it is not stored SHALL store it first in the file. A rejected entry SHALL answer 400 until it is repaired with `PUT`. Ids that are not in the session's country SHALL return 404. There SHALL be no endpoint that deletes a category.

#### Scenario: Disable a category with published layers

- **WHEN** CO's `protected_areas` has published layer 5 and a CO admin disables it
- **THEN** the response is 400 naming layer 5, and `protected_areas` stays enabled

#### Scenario: Enable a category with published layers

- **WHEN** CO's `protected_areas` is disabled and a hand edit left its layer 7 enabled, with years, and a CO admin enables `protected_areas`
- **THEN** the response is 400 naming layer 7, `protected_areas` stays disabled, and `GET /maps?country=CO` doesn't list layer 7

#### Scenario: Disable a category without published layers

- **WHEN** CO's `frontier` has only disabled layers and a CO admin disables it
- **THEN** `GET /categories?country=CO` no longer lists `frontier`, and `GET /admin/categories` lists it with `enabled: false`

#### Scenario: Another country's category

- **WHEN** an EC admin calls `PATCH /admin/categories/protected_areas` and only CO has it
- **THEN** the response is 404 and CO's category is unchanged

### Requirement: Category administration UI

The admin SHALL provide a categories page at `/[locale]/admin/categories` that lists every category of the session's country (from `GET /admin/categories`), enabled or not, in the order the API returns, one under the other. Each category SHALL show its icon on its color, its name in Spanish and English, its description, what its layers mark (its polarity in words), its threshold (its own, or the global one from `GET /config` when `thresholdPercentage` is `null`), its "no findings" and "with findings" result texts as chips, its layers, whether it is enabled, a control to enable or disable it, a pencil icon button to edit it and, except on `deforestation`, a trash icon button to delete it (the `admin-deletion` spec). `deforestation` SHALL have no delete control. On a wide screen the result texts SHALL sit beside the category's description, not under it. The card SHALL name each of its layers once, the published ones apart from the hidden ones and each group with its count («2 capas publicadas: A, B · 1 capa oculta: C» / «2 published layers: A, B · 1 hidden layer: C»), and only the counts when the layers' names couldn't be loaded. The page SHALL NOT list the country's layers outside the cards. When the country's categories file can't be read (`readable: false`), the page SHALL show the file's errors and SHALL NOT offer to create, edit, enable, disable or delete categories; when it is readable but has rejected entries, the page SHALL show those errors and keep working.

Creating and editing SHALL happen on a page of their own: `/[locale]/admin/categories/new` to create, and `/[locale]/admin/categories/{id}` to edit, with a way back to the categories page. An `{id}` that doesn't match `^[a-z][a-z0-9_]{0,49}$` SHALL get the not-found page; an `{id}` that is not a category of the country SHALL say so, with the way back. The editor SHALL have the name and description in Spanish and English, the icon (from the catalogue of `GET /categories`), the color, whether its layers compare two years (`temporal`), the threshold (the global one or its own, 0 to 100), the "no findings" and "with findings" texts in Spanish and English, and the polarity. The polarity SHALL be chosen explicitly: a new category SHALL start with no polarity, each option SHALL explain what counts as a finding (`avoid`: a polygon that overlaps the layer; `required`: a polygon that falls outside it), and the editor SHALL NOT save without one. When creating, the editor SHALL NOT ask for the id: it SHALL say that the API makes it from the Spanish name and that it is permanent. When editing, the editor SHALL show the id, not editable. Once saved, the editor SHALL go back to the categories page, which shows the saved category.

The editor SHALL show a preview of the category chip and of a "no findings" and a "with findings" result chip, each with its example polygon. On a wide screen the preview SHALL sit beside the form and stay in view while the form scrolls. The examples SHALL be classified with the same classification the analysis uses, so the preview SHALL change with the polarity and the threshold: with `avoid` the polygon with findings is one that overlaps the layer, with `required` one that falls outside it. "No findings" chips SHALL use the theme's success color and "with findings" chips red, whatever the category color.

The page and the editor SHALL explain the API's rules before the admin acts, naming the layers involved and how to proceed. A card SHALL name them only in its list of layers: its explanations SHALL say what to do without repeating the names. A card with such an explanation, and the editor beside the polarity's, SHALL offer one link «Ir a capas» / «Go to layers» to the country's layers page. When the editor has unsaved changes, that link SHALL open a modal that says they will be lost, with «Seguir editando» / «Keep editing», which keeps them, and «Salir sin guardar» / «Leave without saving», which goes to the layers page:

- a category with published layers SHALL NOT offer to be enabled or disabled, and SHALL say to hide its published layers first;
- the polarity of a category with published layers SHALL NOT be editable; the editor SHALL name those layers, say that with another polarity a farm with findings could come out without them, and the other way round, and say to hide those layers in the layers page and come back;
- `temporal` SHALL NOT be editable while the category has any layer.
- a category with any layer, published or hidden, SHALL NOT offer to be deleted: its trash icon SHALL be off-limits, and the card SHALL say, as visible text, to move its layers to another category or delete them first.

The trash icon SHALL open the shared confirmation modal, which SHALL name the category, say that its id stays reserved and that this can't be undone. Confirming SHALL call `DELETE /admin/categories/{id}`; on success the page SHALL show the list the API returns, without the category, and say that it was deleted. When the API answers 404 (deleted in another tab), the page SHALL load the categories again.

Any refusal the UI didn't prevent SHALL be shown with a translated message and the API's reason.

#### Scenario: Create the agricultural frontier

- **WHEN** a CO admin opens the categories page, chooses "New category", types "Frontera agrícola" / "Agricultural frontier" on the page that opens, chooses the polarity `required`, fills the result texts and saves
- **THEN** the API receives `POST /admin/categories` without an `id`, with `polarity: "required"` and `thresholdPercentage: null`, and the categories page shows the new category `frontera_agricola`, enabled and without layers

#### Scenario: Edit on its own page

- **WHEN** a CO admin chooses the pencil «Edit Protected areas» on the card of `protected_areas`
- **THEN** `/admin/categories/protected_areas` opens with the category's values, its id not editable, and the preview beside the form

#### Scenario: Unknown category

- **WHEN** a CO admin opens `/admin/categories/wetlands` and CO has no category `wetlands`
- **THEN** the page says the category doesn't exist and offers the way back to the categories page

#### Scenario: Malformed id

- **WHEN** an admin opens `/admin/categories/Protected-Areas`
- **THEN** the not-found page opens

#### Scenario: Cards in a list, without layers

- **WHEN** a CO admin opens the categories page on a wide screen
- **THEN** the cards are one under the other, each with its result texts beside its description, and the page has no table of layers

#### Scenario: No polarity chosen

- **WHEN** an admin fills every field of a new category except the polarity and saves
- **THEN** nothing is sent to the API and the editor asks to choose what its layers mark

#### Scenario: Preview follows the polarity

- **WHEN** an admin chooses `avoid` and then `required` in the editor
- **THEN** the preview's polygon with findings changes from one that overlaps the layer to one that falls outside it, and the "with findings" chip changes from the finding to the share inside the layer, with the "with findings" text

#### Scenario: The API makes the id

- **WHEN** CO has a category `areas_protegidas` and an admin creates a category named "Áreas protegidas"
- **THEN** the editor asks for no id and says the API makes it from the Spanish name, the `POST` carries no `id`, and the category is created as `areas_protegidas_2`

#### Scenario: Category with published layers

- **WHEN** CO's `deforestation` has the published layer "IDEAM 2020-2023" and an admin looks at its card and opens its editor
- **THEN** its enable control is locked, the card names "IDEAM 2020-2023" once, as published, and says to hide the published layers, the polarity can't be changed and the editor says to hide "IDEAM 2020-2023" and that a farm's findings could come out the other way round, and both offer «Go to layers», while the threshold, texts, icon and color can still be edited

#### Scenario: Go to layers with unsaved changes

- **WHEN** an admin changes a text of `deforestation`, which has published layers, and chooses «Go to layers» without saving
- **THEN** a modal says the changes will be lost, «Keep editing» closes it with the text as typed, and «Leave without saving» opens the layers page

#### Scenario: Temporal locked by any layer

- **WHEN** CO's `protected_areas` has a hidden layer and an admin edits it
- **THEN** whether its layers compare two years can't be changed, and the editor says why

#### Scenario: Disable an empty category

- **WHEN** CO's `frontier` has no published layers and an admin disables it from its card
- **THEN** the API receives `PATCH /admin/categories/frontier` with `enabled: false` and the card shows the category as disabled

#### Scenario: Unreadable categories file

- **WHEN** CO's `categories.json` is not valid JSON and an admin opens the categories page
- **THEN** the page shows the file's error, and there is no way to create, edit, enable, disable or delete categories

#### Scenario: Delete an empty category

- **WHEN** CO's `frontier` has no layers and a CO admin chooses «Delete Agricultural frontier» and confirms in the modal
- **THEN** the API receives `DELETE /admin/categories/frontier` once, the card of `frontier` disappears, and the page says the category was deleted

#### Scenario: Cancel doesn't delete a category

- **WHEN** a CO admin opens the delete modal of `frontier` and chooses «Cancel»
- **THEN** the modal closes, the API is not called and the card is still there

#### Scenario: A category with layers can't be deleted

- **WHEN** CO's `wetlands` has the hidden layer "Humedales 2020" and a CO admin looks at its card
- **THEN** its trash icon is off-limits, and the card names "Humedales 2020" once, as hidden, says to move its layers to another category or delete them, and offers «Go to layers»

#### Scenario: Deforestation has no trash icon

- **WHEN** a CO admin opens the categories page
- **THEN** the card of `deforestation` has the pencil but no delete button

### Requirement: Admin routes answer invalid index entries with 400

The admin routes SHALL never answer 500 because of an index entry with a field of an invalid
type (a hand edit of the share):

- Resolving a layer by id (`PUT`, `PATCH`, the raster upload) SHALL skip entries whose `id` is
  not an integer (see `layer-storage`, "Lookups by id skip entries without a valid id"); an
  unknown id SHALL still answer 404.
- `POST /admin/layers` SHALL answer 400 while any entry of the session's country has an `id`
  that is not an integer, naming the entry by its position in the index and its value (or
  "missing"), and SHALL write nothing. Another entry's file name that is not a string SHALL NOT
  make it fail.
- `PUT /admin/layers/{id}` SHALL answer 400, naming the layer and the field, when the layer's
  `attributes_filename`, `considerations_filename` or `raster_filename` is invalid, and SHALL
  write neither metadata nor the index. A missing or invalid `pixel_size` or `references` SHALL
  NOT make it fail: the request replaces them.
- `GET /admin/categories` and the category writes SHALL leave entries without a valid id out of
  `publishedLayerCount` and out of the layers they name; such an entry is not public.

#### Scenario: Create with an invalid id in the index

- **WHEN** CO's index has an entry with `id: "abc"` at position 2 and a CO admin posts a valid
  layer
- **THEN** the response is 400, its detail names position 2 and `"abc"`, and neither the index
  nor any metadata file changes

#### Scenario: Create next to an invalid file name

- **WHEN** CO's layer 7 has `attributes_filename: 5` and a CO admin posts a valid layer
- **THEN** the layer is created with the next id

#### Scenario: Edit a layer after an entry without an id

- **WHEN** CO's index starts with an entry without `id` and a CO admin edits or disables
  layer 0
- **THEN** the change is saved

#### Scenario: Edit a layer whose file name is invalid

- **WHEN** CO's layer 7 has `considerations_filename: 5` and a CO admin puts new texts for it
- **THEN** the response is 400 naming layer 7 and `considerations_filename`, and no attributes
  or considerations file is written

#### Scenario: Repair a missing pixel size

- **WHEN** CO's layer 7 has no `pixel_size` and a CO admin puts it with `pixel_size: 31`
- **THEN** the change is saved and layer 7's `pixel_size` is 31

#### Scenario: Categories with an entry without an id

- **WHEN** CO has an enabled entry without `id` in `deforestation` and a CO admin calls
  `GET /admin/categories`
- **THEN** the response is 200 and that entry is not counted in `publishedLayerCount`

### Requirement: Admin manages a layer's coverage period and dataset

`GET /admin/layers` SHALL include each layer's `period_start`, `period_end`, `dataset_version` and `dataset_release_date`, `null` when unknown or when the stored value is invalid (the layer then has `layer_issue: invalid_fields`). `POST /admin/layers` and `PUT /admin/layers/{id}` SHALL accept the same four fields, optional and `null` by default, store them in the session country's `index.json` under those names, and, as with every other editable field, a `PUT` SHALL replace them (an omitted field is cleared). A blank `dataset_version` SHALL be stored as `null`. The API SHALL answer 422 and write nothing when a date is not an ISO `yyyy-mm-dd` calendar date with a year from 1900 to 2100, when `period_start` is later than `period_end`, or when `dataset_version` is longer than 100 characters.

#### Scenario: Save and read back

- **WHEN** a CO admin edits GFW with `period_start: "2021-01-01"`, `period_end: "2023-12-31"`, `dataset_version: "GFC-2023-v1.11"` and `dataset_release_date: "2024-04-04"`
- **THEN** `CO/index.json` stores those four values, `GET /admin/layers` returns them, `GET /maps?country=CO` returns them in camelCase, and EC's and CR's GFW are unchanged

#### Scenario: Invalid date

- **WHEN** an admin posts `period_end: "2023-02-30"` or `dataset_release_date: "2024/04/04"`
- **THEN** the response is 422 and nothing is written

#### Scenario: Start after end

- **WHEN** an admin posts `period_start: "2024-01-01"` and `period_end: "2023-12-31"`
- **THEN** the response is 422 and nothing is written

#### Scenario: Unknown values

- **WHEN** an admin creates a layer without the four fields
- **THEN** the layer is created with the four fields `null`

#### Scenario: Invalid stored value in the admin listing

- **WHEN** a hand edit leaves CO's layer 7 with `period_start: 2021`
- **THEN** `GET /admin/layers` answers 200 and shows layer 7 with `period_start: null` and `layer_issue: "invalid_fields"`

### Requirement: Admin UI edits a layer's coverage period and dataset

The layer form SHALL have a section, after the layer's data and before the texts per language, with four optional fields for every category: the period start and end and the dataset release date as date inputs, and the dataset version as text of at most 100 characters. The form SHALL load the stored values, send all four on every save (`null` for an empty field) and SHALL NOT save, without calling the API, when a date is not a calendar date with a year from 1900 to 2100 or the start is later than the end. All texts SHALL be in `en` and `es`.

#### Scenario: Edit and save

- **WHEN** a CO admin opens GFW, types the period `2021-01-01` to `2023-12-31` and the version `GFC-2023-v1.11`, and saves
- **THEN** the API receives those values with `dataset_release_date: null`

#### Scenario: Existing values kept

- **WHEN** an admin opens a layer whose period is stored and changes only its pixel size
- **THEN** the save sends the stored period unchanged

#### Scenario: Start after end

- **WHEN** an admin types a period start later than the period end and saves
- **THEN** the period end field shows the error and nothing is sent to the API

### Requirement: The category editor explains the polarity through the raster's 0 and 1

The category editor SHALL explain, next to the polarity choice, that every raster of the
category's layers has 1-pixels where the layer's subject is and 0-pixels elsewhere, and that
the polarity decides whether lying on the 1s is a finding or the expected case. Each polarity
option SHALL say which pixels make the finding:

- `avoid` ("what to avoid"): the 1s mark what a farm must not touch (for example forest loss
  or a protected area); the finding is the share of the farm on 1-pixels;
- `required` ("what is allowed"): the 1s mark where production is allowed (for example the
  agricultural frontier); the finding is the share of the farm on 0-pixels, and nodata pixels
  and the part of the farm outside the raster count as 0, so they add to the finding.

The `avoid` option SHALL also say that nodata pixels and the part outside the raster count as
0, so they never add to the finding.

The threshold's help SHALL name the share compared with the threshold for the chosen polarity
(the share on 1-pixels for `avoid`, on 0-pixels for `required`) and that a farm has findings
only when that share is strictly above the threshold. With no polarity chosen it SHALL say the
share depends on the polarity.

The result texts' section SHALL say, for each of the two texts and the chosen polarity, when it
is shown: the "no findings" text when the share is at or below the threshold, the "with
findings" text when it is above. With no polarity chosen it SHALL say so without naming the
pixels.

The categories page SHALL state each card's polarity in the same terms, naming the 1-pixels for
`avoid` and the 0-pixels for `required`.

Every new text SHALL exist in Spanish and English, through i18next.

#### Scenario: What to avoid

- **WHEN** an admin chooses "what to avoid" in the category editor
- **THEN** the option says a farm on 1-pixels has a finding, and the threshold help names the
  share of the farm on 1-pixels

#### Scenario: What is allowed

- **WHEN** an admin chooses "what is allowed" in the category editor
- **THEN** the option says the finding is the share of the farm on 0-pixels, with nodata and the
  part outside the raster counted as 0, and the threshold help names the share on 0-pixels

#### Scenario: No polarity yet

- **WHEN** an admin opens a new category and has not chosen a polarity
- **THEN** the threshold help and the result texts' help don't name 1-pixels or 0-pixels

#### Scenario: Result texts follow the polarity

- **WHEN** an admin switches the polarity from "what to avoid" to "what is allowed"
- **THEN** the help of the "with findings" text changes from the share on 1-pixels to the share
  on 0-pixels being above the threshold

#### Scenario: Categories page

- **WHEN** a CO admin opens the categories page and CO has `deforestation` (`avoid`) and
  `frontier` (`required`)
- **THEN** the card of `deforestation` names the 1-pixels and the card of `frontier` names the
  0-pixels

### Requirement: The category preview draws the raster's pixels

The category editor's preview SHALL include, once a polarity is chosen, a pixel grid: a fixed
small raster of 0-pixels and 1-pixels with a fixed farm outline over it, where the part of the
farm that counts as a finding is hatched. For `avoid` it SHALL be the farm's part on 1-pixels;
for `required` its part on 0-pixels. Each pixel SHALL show its value (0 or 1), and a legend SHALL
name the 1-pixels, the 0-pixels, the farm and the hatched finding, so the grid does not rely on
color alone. The grid SHALL have a text alternative that states which pixels count as the
finding.

Under the grid the preview SHALL show the example farm's finding as a percentage, worked from the
share of the farm on 1-pixels (for `required`, 100% minus it), and the result chip of that
finding, which for `required` shows the share inside the layer ("<share> dentro" / "<share> inside"),
as the app does. The chip SHALL come from the same classification the analysis uses, with the form's
threshold (its own when valid, otherwise the global one), so it changes with the threshold. The
percentages SHALL be the true shares of the drawn farm's area, not illustrative numbers.

Without a polarity the grid SHALL NOT be shown. The existing example chips SHALL stay.

#### Scenario: Hatching follows the polarity

- **WHEN** an admin chooses "what to avoid" and then "what is allowed"
- **THEN** the hatched part of the example farm moves from its part on 1-pixels to its part on
  0-pixels, and the stated finding changes from the share on 1-pixels to 100% minus it

#### Scenario: The threshold decides the chip

- **WHEN** the polarity is "what to avoid" and the threshold is raised from 5% to a value at or
  above the example farm's share on 1-pixels
- **THEN** the grid's chip changes from the "with findings" text to the "no findings" text

#### Scenario: No polarity

- **WHEN** a new category has no polarity yet
- **THEN** the preview shows no pixel grid

#### Scenario: The percentage is the drawn area

- **WHEN** the example farm's share on 1-pixels is computed independently from the grid and the
  farm outline the preview draws
- **THEN** it matches the percentage the preview states

### Requirement: The raster section explains what to paint with 1 for the layer's category

The raster section of a saved layer SHALL explain, below its generic description, what the 1s
of this layer's raster must mark, given the polarity of the layer's saved category, naming the
category:

- `avoid`: paint with 1 what a farm must not touch, and 0 the rest; a farm on 1-pixels has a
  finding; nodata pixels and areas the raster doesn't cover count as 0, so they never produce a
  finding and a gap in the data can hide one;
- `required`: paint with 1 everywhere production is allowed, and 0 the rest; a farm on 0-pixels
  has a finding; nodata pixels and areas the raster doesn't cover also count as 0, so they
  produce findings, and the whole allowed area must be painted with 1.

When the layer's category is not among the country's categories (or they could not be loaded),
the section SHALL show only the generic description. The explanation follows the saved category,
not one chosen in the form and not yet saved.

#### Scenario: Agricultural frontier layer

- **WHEN** an admin opens the raster section of a layer whose category is `frontier`
  (`required`)
- **THEN** it says to paint with 1 the whole allowed area, that a farm on 0-pixels has a finding,
  and that nodata and areas outside the raster count as 0 and produce findings

#### Scenario: Deforestation layer

- **WHEN** an admin opens the raster section of a layer whose category is `deforestation`
  (`avoid`)
- **THEN** it says a farm on 1-pixels has a finding and that nodata and areas outside the raster
  count as 0 and never produce one

#### Scenario: Unknown category

- **WHEN** the layer's category is not among the country's categories
- **THEN** the section shows only the generic description of the raster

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

### Requirement: Delete a layer from the layers list

Each row of the admin's layers list SHALL offer the pencil and the trash of «Delete and edit actions in the admin» (`admin-deletion`), named with the layer's alias in the admin's language, as its publish switch is. The pencil SHALL open the layer's editor. The trash SHALL be off for a published layer; its tooltip SHALL then say, with the layer's alias, that the layer has to be hidden before it can be deleted («Oculta GFW 2020-2023 para poder eliminarla.»), that reason SHALL be the trash's accessible description, and the row SHALL NOT show it as visible text. While the layer's publish switch is waiting for the API, its trash SHALL be off too.

The trash SHALL open the shared confirmation modal, which SHALL name the layer by its alias and say that deleting it removes the layer, its raster and its texts, that its id won't be used again, and that it can't be undone. «Eliminar» SHALL call `DELETE /admin/layers/{id}` once. On success the list SHALL become the one the API returns and the page SHALL say the layer was deleted. On a refusal (the layer was published or got an upload meanwhile, or no longer exists) the modal SHALL close, the list SHALL stay as it was, and the page SHALL show the API's reason. All texts SHALL be in `es` and `en`.

#### Scenario: Delete a hidden layer

- **WHEN** a CO admin chooses the trash of the hidden layer «Áreas de prueba» and then «Eliminar»
- **THEN** the API is called once with that layer's id, the list no longer shows it, and the page says «Áreas de prueba» was deleted

#### Scenario: A published layer

- **WHEN** a CO admin opens the layers list and GFW 2020-2023 is published
- **THEN** GFW's «Eliminar GFW 2020-2023» button is off, its accessible description and its tooltip say «Oculta GFW 2020-2023 para poder eliminarla.», and the row doesn't show that text

#### Scenario: A hidden layer's trash

- **WHEN** a CO admin opens the layers list and «Áreas de prueba» is hidden
- **THEN** its trash is on, its tooltip says «Eliminar Áreas de prueba», and it has no accessible description

#### Scenario: Cancel

- **WHEN** a CO admin opens the trash's modal of a hidden layer and chooses «Cancelar»
- **THEN** the modal closes and the API is not called

#### Scenario: Refused by the API

- **WHEN** a CO admin confirms the deletion of a hidden layer and the API answers 409 «A raster is being uploaded for layer 4; wait for it to end»
- **THEN** the layer stays in the list and the page shows that reason

#### Scenario: The pencil opens the editor

- **WHEN** a CO admin chooses «Editar GFW»
- **THEN** the editor of GFW's layer opens, and the row has no button with the text «Editar»

### Requirement: Delete a category

`DELETE /admin/categories/{id}` SHALL delete a category of the country in the admin's session by replacing its entry in `categories.json`, in place, with the tombstone `{"id": "<id>", "deleted": true}` (the `admin-deletion` spec). The write SHALL keep every other entry of the file as it was stored, rejected entries and tombstones included. The response SHALL be 200 with the country's categories as `GET /admin/categories` returns them after the deletion. The id SHALL stay reserved: no category of the country SHALL get it again, and no route SHALL list, edit, enable or resolve it.

The request SHALL be refused, with the file unchanged:

- with 400 for `deforestation`, stored or built in, which is never deleted;
- with 409 while any layer of the country, published or hidden, has that `category_id`; the message SHALL name those layers; a deleted layer's tombstone SHALL NOT count;
- with 400 for an id the file holds only as a rejected entry, which must be repaired with `PUT` first;
- with 404 for an id that is not a category of the session's country, including one already deleted and one that only another country has;
- with 409 when the country's `categories.json` can't be read.

The request SHALL NOT accept a country. Like every admin route it SHALL require an admin session (401 without one).

#### Scenario: Delete an empty category

- **WHEN** CO has the category `frontier` with no layers and a CO admin deletes it
- **THEN** the response is 200 without `frontier`, `GET /admin/categories` and `GET /categories?country=CO` don't list it, and CO's `categories.json` has `{"id": "frontier", "deleted": true}` where `frontier` was

#### Scenario: Deforestation is never deleted

- **WHEN** a CO admin deletes `deforestation`, stored or built in
- **THEN** the response is 400 and CO's `categories.json` is unchanged

#### Scenario: A category with a hidden layer

- **WHEN** CO's hidden layer 8 has `category_id: "wetlands"` and a CO admin deletes `wetlands`
- **THEN** the response is 409, its message names layer 8, and CO's `categories.json` is unchanged

#### Scenario: Another country's category

- **WHEN** EC has the category `snap`, CO has none with that id, and a CO admin deletes `snap`
- **THEN** the response is 404 and EC's `categories.json` is unchanged

#### Scenario: Deleted twice

- **WHEN** a CO admin deletes `frontier` and then deletes, edits or enables `frontier` again
- **THEN** each later request answers 404 and the tombstone is unchanged

#### Scenario: Later writes keep the tombstone

- **WHEN** CO deleted `frontier` and a CO admin then creates a category, edits `deforestation` and disables `wetlands`
- **THEN** `{"id": "frontier", "deleted": true}` is still in CO's `categories.json`, in its position

### Requirement: The layers list keeps a category on one line

The admin's layers list SHALL show each layer's category on one line, never broken inside a word,
at any screen width; on a narrow screen the table scrolls sideways inside its frame instead. This
SHALL NOT change how the category is shown anywhere else.

#### Scenario: A wide screen

- **WHEN** a CO admin opens the layers list at 1440 px
- **THEN** every "Deforestación" pill is on one line

#### Scenario: A phone

- **WHEN** the same list is opened at 375 px
- **THEN** the pills stay on one line, and the table can be scrolled sideways

### Requirement: The layer editor is titled with the layer's name

The editor of an existing layer SHALL be titled "Editar <name>" / "Edit <name>", with the layer's
saved name in the admin's language (falling back to the other language, then to its id), and
SHALL show "ID de la capa: <id>" / "Layer ID: <id>" as its subtitle. While the layer loads, and when
it isn't found, the title SHALL be "Editar capa" / "Edit layer", with the same subtitle. A name with
`'` or `&` SHALL show as typed. The new-layer form keeps its title "Nueva capa" / "New layer".

#### Scenario: Editing layer 0

- **WHEN** a CO admin opens `/admin/layers/0`, whose Spanish name is "Global Forest Watch"
- **THEN** the page's title reads "Editar Global Forest Watch" and its subtitle "ID de la capa: 0"

#### Scenario: In English

- **WHEN** the admin is in English and layer 6 is named "IDEAM deforestation"
- **THEN** the title reads "Edit IDEAM deforestation" and the subtitle "Layer ID: 6"

#### Scenario: A layer that doesn't exist

- **WHEN** the admin opens the editor of an id the API doesn't know
- **THEN** the title reads "Editar capa", with the not-found warning

### Requirement: A layer's texts are its name, acronym, coverage, source, resolution and update frequency

`POST /admin/layers` and `PUT /admin/layers/{id}` SHALL accept, per language, only the attributes
`name` and `alias` (required) and `coverage`, `source`, `resolution` and `updateFrequency`
(optional). A body with `contentDate`, `publishDate` or any other attribute SHALL be rejected with 422 and
nothing SHALL be written. The `alias` SHALL be the acronym alone: an alias that contains a year, a
number of exactly four digits from 1900 to 2100 not touching another digit, SHALL be rejected with
422 and the message "alias must not contain a year: the years come from the period", and nothing
SHALL be written. `GET /admin/layers` SHALL return each language's attributes with only those six
keys, also when the stored file holds others. A save SHALL write only those keys, so it drops any
other key the file held.

#### Scenario: Alias with years

- **WHEN** a CO admin posts a layer whose Spanish alias is "GFW 2021-2023"
- **THEN** the response is 422 with "alias must not contain a year: the years come from the
  period", and nothing is written

#### Scenario: An acronym with digits that aren't a year

- **WHEN** a CO admin posts a layer whose alias is "Sentinel-2" in both languages
- **THEN** the layer is created

#### Scenario: A removed attribute

- **WHEN** a CO admin posts a layer whose English attributes have `contentDate: "2026"` or
  `publishDate: "2024"`
- **THEN** the response is 422 and nothing is written

#### Scenario: The resolution text

- **WHEN** a CO admin posts a layer whose English attributes have `resolution: "30 x 30 meters"`
  and whose Spanish ones have `resolution: "30 x 30 metros"`
- **THEN** the layer is created, each language's file stores its text, and `GET /admin/layers`
  returns it

#### Scenario: Old keys on disk

- **WHEN** layer 3's Spanish attributes file holds `contentDate: "2026"` and a CO admin lists the
  layers
- **THEN** layer 3's Spanish attributes have no `contentDate`, and saving the layer from the form
  writes a file without it

### Requirement: The layer form asks for each datum once

The layer form's texts per language SHALL be the name, the alias, the coverage, the source, the
resolution and the update frequency, plus the considerations. The resolution SHALL be the admin's
own text ("30 x 30 metros"), optional; when it is empty the app builds one from the pixel size. The
form SHALL NOT ask for a content date (the coverage period gives it) or a free-text publication
date (the dataset release date gives it). The considerations editor and its preview SHALL share a
row of their own, the editor on the left and the preview on the right (stacked on narrow screens),
whatever the number of short fields above them, in the create and the edit pages. The alias field
SHALL carry no help text under it. An alias that contains a year
(four digits from 1900 to 2100 not touching another digit) SHALL show "Escribe solo la sigla: los
años salen del período" / "Write only the acronym: the years come from the period" and SHALL NOT be
saved, without calling the API. The texts example SHALL show only these fields, with the alias
"IDEAM" and the resolution "30 x 30 meters".

#### Scenario: The fields of a tab

- **WHEN** a CO admin opens the Spanish tab of a layer's texts
- **THEN** it shows Nombre, Alias, Cobertura, Fuente, Resolución, Frecuencia de actualización and
  Consideraciones, and no Fecha del contenido or Fecha de publicación

#### Scenario: Considerations and preview

- **WHEN** a CO admin opens the create or the edit page on a wide screen
- **THEN** "Consideraciones (Markdown)" and "Vista previa" are side by side in a row that holds no
  other field, the editor first, and the short fields above them do not move them

#### Scenario: An alias with years

- **WHEN** a CO admin types "GFW 2021-2023" as the Spanish alias and saves
- **THEN** the alias field shows "Escribe solo la sigla: los años salen del período" and nothing
  is sent to the API

#### Scenario: An acronym with digits

- **WHEN** a CO admin types "Sentinel-2" as the alias in both tabs and saves
- **THEN** the layer is sent to the API

