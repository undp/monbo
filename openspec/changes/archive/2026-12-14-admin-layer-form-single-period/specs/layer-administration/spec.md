## ADDED Requirements

### Requirement: The layer form asks for each datum once

The layer form's texts per language SHALL be the name, the alias, the coverage, the source and the
update frequency, plus the considerations. It SHALL NOT ask for a resolution (the pixel size gives
it), a content date (the coverage period gives it) or a free-text publication date (the dataset
release date gives it). The alias field SHALL say, in its tab's language, "Solo la sigla, sin años
(p. ej. GFW). La app agrega los años del período: GFW 2021–2023." / "Only the acronym, without
years (e.g. GFW). The app adds the period's years: GFW 2021–2023." An alias that contains a year
(four digits from 1900 to 2100 not touching another digit) SHALL show "Escribe solo la sigla: los
años salen del período" / "Write only the acronym: the years come from the period" and SHALL NOT be
saved, without calling the API. The texts example SHALL show only these fields, with the alias
"IDEAM".

#### Scenario: The fields of a tab

- **WHEN** a CO admin opens the Spanish tab of a layer's texts
- **THEN** it shows Nombre, Alias, Cobertura, Fuente, Frecuencia de actualización and
  Consideraciones, and no Resolución, Fecha del contenido or Fecha de publicación

#### Scenario: An alias with years

- **WHEN** a CO admin types "GFW 2021-2023" as the Spanish alias and saves
- **THEN** the alias field shows "Escribe solo la sigla: los años salen del período" and nothing
  is sent to the API

#### Scenario: An acronym with digits

- **WHEN** a CO admin types "Sentinel-2" as the alias in both tabs and saves
- **THEN** the layer is sent to the API

## MODIFIED Requirements

### Requirement: Admin UI

The frontend SHALL provide admin pages under `/[locale]/admin`:

- a login page that asks only for the passkey;
- a layers list showing id, name with its alias under it, category, period, raster presence, version and enabled state, with an enable/disable control;
- a create/edit form for the index fields and the layer's category, with en/es tabs for attributes and considerations and a rendered markdown preview of the considerations, and with no countries field; each tab labels its fields in the tab's language, and an info button next to the texts section opens an example of a filled-in layer;
- a raster section on the edit page that guides the upload in steps (see "Raster upload in steps");
- a categories page (see "Category administration UI");
- a usage page (see the `usage-dashboard` capability).

A layer's period in the layers list SHALL be its coverage period as the public app shows it (the territorial-analysis requirement "Every layer is labelled with its coverage period", in its form without prefix: "2021–2023", "Desde 2021", "No informado por la fuente"), never its baseline and comparison years. A layer with no years and no coverage dates SHALL read "Current" when its category is not temporal, and "—" otherwise (a layer whose category doesn't resolve). Wherever the admin names a layer by its alias (under its name in the list, its publish switch, its messages, its trash and the delete modal), it SHALL use the layer's short name as the territorial-analysis requirement "A layer's short name carries its coverage years" defines it ("GFW 2021–2023"), from the alias in the admin's language (or else the other one).

The layer form SHALL require choosing the layer's category: a new layer SHALL start without one, and the choices SHALL be the country's enabled categories plus the layer's current category when it is disabled or doesn't resolve, shown as such. A category that doesn't resolve SHALL NOT be accepted on save. The category of a published layer SHALL NOT be editable, and the form SHALL say to hide the layer first. The baseline and comparison years SHALL be shown, required and sent only when the chosen category is temporal; otherwise the form SHALL send them as `null`. They SHALL be labelled "Año de línea base del bosque" / "Forest baseline year" and "Último año de pérdida" / "Last loss year", each with its explanation below it: "Bosque de referencia. Para la EUDR es 2020: solo cuenta la pérdida posterior." / "Reference forest. For the EUDR it is 2020: only later loss counts." and "Último año con pérdida que incluye el raster. El período que muestra la app sale de Inicio y Fin del período." / "Last year with loss in the raster. The period the app shows comes from the period start and end."

The layers list and the layer editor SHALL say why a layer that is enabled is not public, and how to fix it: its category doesn't exist, is invalid in the categories file, or the file can't be read (`category_issue`); its category is disabled; an index field has an invalid type, which the operations team fixes in the index (`layer_issue: invalid_fields`); its years don't fit the category (`layer_issue: years_mismatch`); or it has no raster (`layer_issue: missing_raster`). The layers list SHALL show "—" as the version of a layer whose version can't be read, and the layer form SHALL start with an empty, required pixel size when the stored one can't be read. When an admin tries to publish a layer that one of these reasons blocks, the UI SHALL show that reason instead of a generic error.

Every signed-in admin page SHALL show a sidebar at its left with the name of the country the session administers, under "Admin session"; a navigation with four items, "Layers", "Categories", "Fields" and "Usage", that marks the current one; and "Log out", at the sidebar's bottom. Logging out SHALL end the session and open the admin login. The layer, category and fields pages SHALL show the administered country in their eyebrow, "Admin · {country}", above their title; the usage page covers every country, so its eyebrow SHALL be "Admin" alone. On the admin pages the header SHALL show only the language selector and the "Methodology" link of the site navigation (`site-navigation`). It SHALL NOT show the other public links ("Home", "Analysis"), the country selector, the admin sections or the administered country. Below 900 px wide, the sidebar SHALL be hidden and the header's menu SHALL show the administered country and the four items before "Methodology", and "Log out" after it, so the admin pages fit a 390 px screen without horizontal scrolling. All UI text SHALL be translated in `en` and `es`. The admin pages SHALL NOT be linked from the public home page or header.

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
- **THEN** the header shows only "Methodology" and the language selector, without the admin sections, "Colombia" or the country selector

#### Scenario: Log out from the sidebar

- **WHEN** a logged-in admin clicks "Log out" at the bottom of the sidebar
- **THEN** the session token is removed and the admin login opens

#### Scenario: Navigation on a phone

- **WHEN** a logged-in CO admin opens the categories page on a 390 px wide screen and opens the header's menu
- **THEN** there is no sidebar, the menu shows "Colombia", then "Layers", "Categories" (marked as current), "Fields", "Usage", "Methodology" and "Log out", and the page doesn't scroll horizontally

#### Scenario: Layer editor on a phone

- **WHEN** a CO admin opens a layer's editor, raster steps included, on a 390 px wide screen
- **THEN** the page doesn't scroll horizontally

#### Scenario: No navigation before login

- **WHEN** a visitor opens the admin login page
- **THEN** the page has no sidebar, and the header shows no "Layers", "Categories", "Usage" or "Log out" items
