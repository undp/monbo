# territorial-analysis Specification

## Purpose
TBD - created by archiving change territorial-analysis-by-category. Update Purpose after archive.
## Requirements
### Requirement: The web knows the country's categories

The web SHALL fetch the selected country's categories from `GET /categories?country=CC` together
with its layers, and SHALL show a country's layers only with that same country's categories. If
the categories can't be fetched, the layer selectors SHALL show the message for layers that could
not be loaded, not ungrouped layers.

#### Scenario: Layers and categories arrive together

- **WHEN** the user selects Colombia and the API answers `GET /maps` and `GET /categories`
- **THEN** stage 2 shows Colombia's layers grouped under Colombia's categories

#### Scenario: Categories fail

- **WHEN** `GET /categories` fails for the selected country
- **THEN** stage 2 shows that the layers could not be loaded, and no layer can be ticked

### Requirement: Layers are chosen by category

The stage 2 selection page (`/territorial-analysis/layers`) SHALL show the selected country's
layers in a "Capas para el análisis" section, grouped by category in the order `GET /categories`
returns them. The section SHALL link "Cómo leer cada capa" to the methodology page, opened in a new
tab. Each category SHALL be a card with its icon, color, name and description in the UI language,
how many of its layers are ticked out of how many it has ("3 de 3 capas"), and a button that ticks
all its layers ("Seleccionar todas") or, when all are ticked, unticks them ("Quitar todas"). Each
layer SHALL be a card with a checkbox, its name and, when known, its source (or else its short
name, as the requirement "A layer's short name carries its coverage years" defines it), its
coverage period (as the requirement "Every layer is labelled with its coverage period" defines it)
and its resolution. The resolution SHALL be the admin's `resolution` text, shown as a short tag
("30 x 30 metros (correspondiente a la resolución de Landsat)" reads "30 × 30 m"; a text without a
size is cut at 24 characters), with the whole text in a tooltip only when the tag is shorter than
it. When that text is empty, the resolution SHALL be built from the layer's `pixelSize` in meters,
as "30 × 30 m", with the UI language's decimal separator ("0,5 × 0,5 m" in Spanish, "0.5 × 0.5 m"
in English), without a tooltip. No badge SHALL be in uppercase. The source SHALL be cut
at two lines; when it is cut, hovering or focusing it SHALL show the full source in a tooltip, and
a source that fits SHALL have no tooltip. A ticked layer's card SHALL be outlined in the flow's
blue with a checked box; an unticked card SHALL stay neutral, also on hover. A category with no
layer for the country SHALL NOT be shown. Ticking a layer, or a whole category, SHALL NOT start
the analysis.

#### Scenario: Three categories in Colombia

- **WHEN** Colombia has the categories Deforestación, Áreas protegidas and Frontera agrícola, each
  with at least one layer
- **THEN** the page shows three category cards in that order, each with its layers as checkbox
  cards

#### Scenario: Ticking layers

- **WHEN** the user ticks two of the three deforestation layers
- **THEN** the deforestation card reads "2 de 3 capas", the two layer cards are outlined in blue,
  and no analysis starts

#### Scenario: Selecting a whole category

- **WHEN** the user presses "Seleccionar todas" on the deforestation card
- **THEN** its three layers are ticked, the card reads "3 de 3 capas", the button reads "Quitar
  todas", and no analysis starts

#### Scenario: A long resolution

- **WHEN** TMF's `resolution` is "30 x 30 metros (correspondiente a la resolución de Landsat)"
- **THEN** its badge reads "30 × 30 m" and hovering it shows the whole text in a tooltip

#### Scenario: A resolution without text

- **WHEN** GFW has an empty `resolution` and `pixelSize` 30, and MOCUPP an empty one and `pixelSize` 10
- **THEN** their badges read "30 × 30 m" and "10 × 10 m", without a tooltip

#### Scenario: A long source

- **WHEN** TMF's source is longer than its card's two lines and GFW's fits
- **THEN** TMF's source is cut and hovering it shows the whole source in a tooltip, and GFW's
  source has no tooltip

#### Scenario: Period of a layer card

- **WHEN** GFW has `periodStart` "2021-01-01" and `periodEnd` "2023-12-31", and IDEAM has `baseline`
  2020 and `comparedAgainst` 2023 but no coverage dates
- **THEN** the GFW card reads "2021–2023" and the IDEAM card reads "Período de cobertura: no
  informado por la fuente", never "2020 → 2023"

### Requirement: The polygon subset is chosen on the page

The stage 2 selection page SHALL show, above the layers, a banner with how many polygons the
analysis will use and a "Ver polígonos" link:
- When validation results exist, the banner SHALL let the user choose between the valid polygons
  and all of them, with the valid ones selected by default. "All" SHALL mean every polygon that can
  be analysed: every polygon except the ones with a geometry error. The banner SHALL name the
  polygons left out (up to three IDs, then how many more): with the valid ones, every polygon that
  is not valid; with all of them, the polygons with a geometry error. "Ver polígonos" SHALL go to
  `/polygons-validation`.
- Without validation results, the banner SHALL only inform: the analysis uses every loaded
  polygon, they were not validated, and the ones with a geometry error will be left out when the
  analysis starts. "Ver polígonos" SHALL go to `/territorial-analysis/upload-data`, with the list as
  the user left it.

The analysis SHALL use the subset shown on the page when it starts.

#### Scenario: After a validation

- **WHEN** 5 polygons were validated and CO-0005 is not valid because it overlaps another polygon
- **THEN** the banner says the analysis will use the 4 valid polygons, that CO-0005 is left out,
  and offers all (5) instead

#### Scenario: All polygons with a geometry error

- **WHEN** 5 polygons were validated, CO-0005 crosses itself, and the user chooses all polygons
- **THEN** the banner offers all (4), says the analysis will use 4 polygons and that CO-0005 is
  left out for its geometry

#### Scenario: Choosing all polygons

- **WHEN** 5 polygons were validated without geometry errors, and the user chooses all polygons and
  presses "Analizar"
- **THEN** the results show the 5 polygons

#### Scenario: Without a validation

- **WHEN** the user uploaded 6 polygons on stage 2 without validating them
- **THEN** the banner says the analysis will use the 6 polygons, that they were not validated and
  that polygons with a geometry error will be left out, and offers no choice

#### Scenario: Seeing the polygons after a validation

- **WHEN** the polygons were validated and the user presses "Ver polígonos"
- **THEN** the browser goes to `/polygons-validation`

#### Scenario: Seeing the polygons uploaded on stage 2

- **WHEN** the polygons were uploaded on stage 2 and the user presses "Ver polígonos"
- **THEN** the browser goes to `/territorial-analysis/upload-data`, which lists them

### Requirement: The page's choices are a draft until analysed

The layers and the polygon subset chosen on the stage 2 selection page SHALL be kept apart from
the layers and subset the current results were analysed with. Changing them SHALL NOT change the
results page, the map, the summary or the report until an analysis started from the page
succeeds; then the results and the choices they were analysed with SHALL change together. The
page SHALL keep its choices while the user visits another stage, including through a
recalculation of the analysed choices, and "Cambiar capas" SHALL open it with the choices of the
results on screen.

#### Scenario: Choices changed and abandoned

- **WHEN** 6 valid polygons of 10 were analysed with GFW, TMF and IDEAM, and on the selection page
  the user unticks IDEAM, chooses all polygons and goes back to the results with the browser's
  back button without pressing "Analizar"
- **THEN** the results still show the 6 valid polygons and the three layers, no invalid polygon
  appears as free, and the report offers the same three layers

#### Scenario: A recalculation keeps the draft

- **WHEN** GFW and IDEAM were analysed, the user picked GFW and TMF on the page without analysing,
  and a change to GFW triggered a recalculation
- **THEN** the recalculation sends GFW and IDEAM, and the page still shows GFW and TMF afterwards

#### Scenario: Choices analysed

- **WHEN** the user then presses "Analizar" on the selection page and the analysis succeeds
- **THEN** the results show 10 polygons and two layers

### Requirement: A hidden layer never enters an analysis

An analysis started from the stage 2 selection page SHALL send only layers the country offers
now (listed by `GET /maps`, with a listed category). A layer hidden after it was chosen or
analysed SHALL NOT be sent, shown as a choice, or counted in the page's summary. It MAY stay in
the current results until a new analysis replaces them.

#### Scenario: Category disabled after the analysis

- **WHEN** GFW, TMF and IDEAM were analysed, TMF's category is then disabled, and the user presses
  "Analizar" on the selection page
- **THEN** the request's `maps` are GFW and IDEAM, and the page's summary counts two layers

### Requirement: Direct entry without polygons

When no farms are loaded, stage 2 SHALL open on `/territorial-analysis/upload-data`, titled
"Análisis territorial" under "Etapa 2 de 3", with the same upload as stage 1: the method cards,
the list of loaded polygons and points, and a bottom bar with their count. The bar's button SHALL
read "Continuar": it SHALL parse the list and go to `/territorial-analysis/layers`, without
starting an analysis. Stage 2 SHALL NOT be blocked: nothing has to be validated first. Opening
`/territorial-analysis/layers` with no farms loaded SHALL go to `/territorial-analysis/upload-data`.

#### Scenario: Entering stage 2 directly

- **WHEN** the user opens stage 2 with no farms loaded
- **THEN** the browser shows `/territorial-analysis/upload-data` with the method cards and an
  empty list

#### Scenario: Continuing to the layers

- **WHEN** the user uploads an Excel of 6 farms there and presses "Continuar"
- **THEN** the browser goes to `/territorial-analysis/layers`, the banner counts 6 polygons, and
  no analysis starts

#### Scenario: Layers page without farms

- **WHEN** the user opens `/territorial-analysis/layers` with no farms loaded
- **THEN** the browser goes to `/territorial-analysis/upload-data`

### Requirement: The analysis starts only when the user asks

The stage 2 selection page SHALL start the analysis only when the user presses "Analizar" in its
bottom bar, with farms and at least one layer. The bar SHALL read how many polygons, layers and
categories the analysis covers ("5 polígonos · 5 capas en 3 categorías"). Uploading or confirming
polygons SHALL NOT start an analysis. Opening the page SHALL NOT start an analysis, whatever farms,
layers and subset are loaded, except to recalculate an analysis invalidated by a layer change,
which reuses the subset and layers already chosen.

#### Scenario: Back button after a validation

- **WHEN** the user ticked layers on stage 2, then uploaded and validated farms on stage 1, and
  went back with the browser's back button to `/territorial-analysis/layers`
- **THEN** no analysis starts, the subset choice and the ticked layers are shown, and the analysis
  starts only when the user presses "Analizar"

#### Scenario: Upload doesn't analyse

- **WHEN** the user uploads polygons on stage 2 and presses "Continuar" with layers already ticked
- **THEN** the layers page opens and no analysis starts until "Analizar" is pressed

#### Scenario: Outdated analysis

- **WHEN** a layer of the current analysis changed and the analysis was invalidated
- **THEN** opening the results sends the user to `/territorial-analysis/layers`, which
  recalculates it with the same subset and layers

### Requirement: Results table grouped by category

The stage 2 results table SHALL be in a "Resultado por polígono y capa" section, subtitled
"Porcentaje del polígono que coincide con cada capa", with the search and the map toggle in the
section's header. It SHALL be the shared results table (see `results-data-table`) in the flow's
table style: the ID in blue, uppercase headers, and the farm columns ID, Productor and Justificación,
in that order (see "A polygon's result can carry a justification"). It SHALL show
a header row that groups the layer columns by category, with the category's icon, color and name
over its layers, and layer columns ordered by category. Each cell SHALL be a pill with the result
of its layer for the farm: a check and the category's `ok` label when `ok`; when `flagged`, in the
flagged color, a percentage followed by the category's `flagged` label for a polygon: the finding as
a share of its area for `avoid` ("<finding> del área · <flagged label>" / "<finding> of the area ·
<flagged label>") and the share inside the layer for `required` ("<share> dentro · <flagged label>" /
"<share> inside · <flagged label>"); and only the category's `flagged` label for a point, whose percentage
means nothing; "Sin dato" when `unknown`.
The finding SHALL be `value` for `avoid` and `1 − value` for `required`. A flagged finding SHALL
never read as "0%" nor as the threshold itself: with a threshold of 0, a finding under 0.1% reads
"< 0,1%"; with a threshold of 5, a finding of 5.04% reads "> 5%". A flagged share inside SHALL
never read as "100%" nor as the least the category asks for (100% minus the threshold): with a
threshold of 0, a share of 99.96% reads "> 99,9%"; with a threshold of 5, one of 94.96% reads
"< 95%".

The ID, Productor and layer columns SHALL sort: ID (as numbers when every ID is a number),
Productor (ignoring accents), and each layer by its finding. The Justificación column SHALL NOT sort.
ID and Productor SHALL filter by value. Justificación SHALL filter by "Con justificación" / "Sin
justificación". Each layer column SHALL
filter by result class, listing the category's `ok` label, its `flagged` label and "Sin dato" with
how many farms have each; a layer without a category lists only "Sin dato". The table SHALL keep
its search and its footer row with each layer's counters by result class; the footer SHALL be hidden while the
search or any column filter narrows the rows, since the counters count every farm.

#### Scenario: A farm outside the agricultural frontier

- **WHEN** Frontera agrícola is `required` with a threshold of 5 and its labels are "Dentro de la
  frontera agrícola" / "Fuera de la frontera agrícola", and a farm's value for its layer is `0.82`
- **THEN** the cell reads "82% dentro · Fuera de la frontera agrícola" in the flagged color

#### Scenario: A point outside the agricultural frontier

- **WHEN** the same category applies and QA-005, a point, has the value `0.0004` for its layer
- **THEN** the cell reads "Fuera de la frontera agrícola" in the flagged color, with no percentage

#### Scenario: English

- **WHEN** the table is in English and a polygon's finding under the same rule is 18%
- **THEN** the cell reads "82% inside · Outside the agricultural frontier"

#### Scenario: Under the threshold

- **WHEN** Deforestación has a threshold of 2 and a farm's GFW value is `0.005`
- **THEN** the cell reads "Libre de deforestación", without a percentage

#### Scenario: A tiny finding with a threshold of 0

- **WHEN** Áreas protegidas is `avoid` with a threshold of 0 and a farm's value for its layer is
  `0.0004`
- **THEN** the cell reads "< 0,1% del área · Dentro de un área protegida", not "0% del área · …"

#### Scenario: A finding just above the threshold

- **WHEN** Frontera agrícola is `required` with a threshold of 5 and a farm's value is `0.9496`
- **THEN** the cell reads "> 5% del área · Fuera de la frontera agrícola", not "5% del área · …"

#### Scenario: Grouped header

- **WHEN** the analysis used GFW and TMF (Deforestación) and UPRA (Frontera agrícola)
- **THEN** the header shows "Deforestación" over the GFW and TMF columns and "Frontera agrícola"
  over the UPRA column, and the header over ID, Productor and Justificación spans those three columns

#### Scenario: Searching

- **WHEN** the user types "CO-0002" in the section's search
- **THEN** the table shows only that farm, and the footer row of counters is hidden

#### Scenario: Filtering a layer by result

- **WHEN** GFW has 3 farms "Libre de deforestación", 1 "Con deforestación" and 1 "Sin dato", and
  the user keeps only "Con deforestación" in GFW's menu
- **THEN** the table shows that farm, GFW's header shows the filled funnel, and the footer row of
  counters is hidden

#### Scenario: Filtering by comment

- **WHEN** 2 of 5 farms have a justification and the user keeps only "Sin justificación" in Justificación's menu
- **THEN** the table shows the 3 farms without a justification, the menu listed "Con justificación (2)" and
  "Sin justificación (3)", and the footer row of counters is hidden

### Requirement: The map uses the layer's category

The stage 2 map view SHALL name its farm groups with the selected layer's category labels
(`flagged`, `ok`, and "Sin dato" when it has farms), classify farms with that category's rule,
and group the layer selector by category, with the category's color and icon. Each
layer in the selector, open or closed, SHALL show the same counters by result class as the results
table's footer (see "The results table totals each layer's results by class"). A farm with no data
SHALL read "Sin dato" in its group, its chip and the counters alike.
The layer's tiles and the legend's swatch SHALL share one color: green for a `required` category, red
for any other and for a layer without a category. Tiles cached before a layer's color changed SHALL
NOT be reused.

#### Scenario: Selecting a frontier layer on the map

- **WHEN** the user selects UPRA in the map's layer selector
- **THEN** the groups read "Fuera de la frontera agrícola" and "Dentro de la frontera agrícola",
  and a farm with value `0.82` is in the first one

#### Scenario: The counter in the closed selector

- **WHEN** the user opens "Ver mapa" after viewing the results table, and the selector shows the
  chosen layer with its counters
- **THEN** it shows the same counters, in the same colors, as that layer's column in the table's footer

#### Scenario: The color of an allowed layer

- **WHEN** the user selects UPRA, of a `required` category
- **THEN** its tiles and the legend's swatch are green

#### Scenario: The color of a layer to avoid

- **WHEN** the user selects GFW, of an `avoid` category
- **THEN** its tiles and the legend's swatch are red

### Requirement: Stage 2 texts are translated

Every new stage 2 text SHALL come from i18next with its key in `es` and `en`. Category names,
descriptions and result labels SHALL be shown in the UI language from the texts the API returns.

#### Scenario: English UI

- **WHEN** the UI is in English
- **THEN** category names and result labels are the `en` texts of `GET /categories`

### Requirement: The results page follows the flow's layout

The stage 2 results page (`/territorial-analysis`) SHALL use the flow's page layout at the screen's
full width, so the results table can use it; the flow header's stepper keeps its own width. Its
head SHALL show "Etapa 2 de 3", the title "Resultados del análisis territorial", and how many
polygons were crossed with how many layers of the country. "Cambiar capas" and the download (Excel
or GeoJSON) SHALL be at the head's right. "Cambiar capas" SHALL open
`/territorial-analysis/layers` with the choices of the results on screen. The section's
"Ver en el mapa" SHALL switch it to the map (`?view=map`), and the map SHALL offer "Ver tabla" to
switch back. The page SHALL show no summary above the results section: the results table's footer
row of counters is its only summary of results. The page SHALL end with the flow's step footer:
how many polygons were analysed and how many layers in how many categories, with the same icons
and texts as the layers page's footer; "Cambiar capas" as its back link (as the head's button);
and "Ir al reporte", which opens `/report-generation`. The step footer SHALL NOT count farms by
result.

#### Scenario: The head

- **WHEN** 5 polygons were analysed with 5 layers in Colombia
- **THEN** the head reads "Resultados del análisis territorial" and "5 polígonos cruzados con 5
  capas de Colombia.", with "Cambiar capas" and the download at its right

#### Scenario: A wide screen

- **WHEN** the user opens the results on a 1920 px wide screen
- **THEN** the head and the table span the page's width, not 1,180 px

#### Scenario: No summary above the table

- **WHEN** 6 farms were analysed with 3 layers of Deforestación
- **THEN** no card or count of farms per category is shown between the head and the "Resultado por
  polígono y capa" section

#### Scenario: To the map and back

- **WHEN** the user presses "Ver en el mapa" and then "Ver tabla"
- **THEN** the section shows the map with `?view=map`, and then the table again

#### Scenario: Changing layers

- **WHEN** the user presses "Cambiar capas"
- **THEN** the browser goes to `/territorial-analysis/layers` with the analysed layers ticked

#### Scenario: The footer

- **WHEN** 6 farms were analysed with 3 layers of Deforestación, and 4 have findings and 2 have no
  data
- **THEN** the footer reads "6 polígonos" and "3 capas en 1 categoría", shows no "sin
  observaciones", "con observaciones" or "sin dato" count, and "Ir al reporte" opens
  `/report-generation`

#### Scenario: Layers in two categories

- **WHEN** 7 farms were analysed with 2 layers of Deforestación and 1 of Áreas protegidas
- **THEN** the footer reads "7 polígonos" and "3 capas en 2 categorías"

### Requirement: Analysed layer texts follow the UI language

The texts of the analysed layers (name, alias, coverage, source, update frequency and
considerations) SHALL be shown in the current UI language in the
"Detalles de las capas" modal and in the Excel and GeoJSON exports, also after the user switched
the language with an analysis loaded. Switching the language SHALL NOT run the analysis again nor
change a layer's calculation fields (version, pixel size, baseline, compared year, category).

While an analysis has results, the web SHALL keep the texts of its layers in every UI language,
fetching `GET /maps` once for each language it has not seen them in. A layer hidden after the
analysis (no longer listed by `GET /maps`) SHALL take its texts in the current language from what
was kept. When those texts were never received (the extra fetch failed), the layer SHALL keep its
last texts.

#### Scenario: Modal after a language change

- **WHEN** GFW was analysed in English, the user switches to Spanish and opens "Detalles de las
  capas"
- **THEN** the chip and every detail of the first layer are the Spanish texts of
  `GET /maps?language=es`, without clicking another chip

#### Scenario: Hidden layer in the exports

- **WHEN** GFW and "Áreas test" were analysed in Spanish, the category of "Áreas test" is then
  disabled, and the user switches to English and exports the Excel
- **THEN** the columns of the hidden layer name it with its English alias ("Test areas"), under
  "No category"

#### Scenario: Texts of the other language unavailable

- **WHEN** the extra `GET /maps` in English failed, a layer is then hidden, and the user switches
  to English
- **THEN** that layer keeps its Spanish texts, and its results stay

### Requirement: The map view survives a Google Maps key that fails

When the Google Maps key is missing or invalid, the stage 2 map view SHALL show the map's own
error and SHALL NOT take the page down: going back to the table, or changing the layer on the
map, SHALL keep the results page working. Leaving the map SHALL NOT fail because Google Maps
disabled its API after rejecting the key.

#### Scenario: Back to the table with an invalid key

- **WHEN** the web runs with an invalid `NEXT_PUBLIC_GCP_MAPS_PLATFORM_API_KEY`, the user opens
  the map view of the results and then chooses "Ver tabla"
- **THEN** the results table shows, and the page does not switch to the global error page

#### Scenario: Changing the layer on a map that failed to load

- **WHEN** the map view shows Google's error because the key was rejected and the user picks
  another layer in the map's layer selector
- **THEN** the page keeps working, with that layer's farm groups in the list

### Requirement: The results map is visible on a narrow screen

Below 600 px wide, the results page's map view SHALL show the map 360 px tall first, with the
layer's legend over it, and the farm list or the chosen farm's detail under it (see "On a phone
the map comes first and the farm's detail replaces the list"). From 600 px to the `md` breakpoint
(900 px), it SHALL show the map 360 px tall under the farm list, with the layer's legend over it.
From `md` up, the map SHALL fill the height beside the list, as before.

#### Scenario: A phone

- **WHEN** the user opens the map view on a 390 px wide screen
- **THEN** the map is 360 px tall above the farm list, not blank

#### Scenario: A tablet

- **WHEN** the user opens the map view on a 768 px wide screen
- **THEN** the map is 360 px tall under the farm list, as before

#### Scenario: A desktop

- **WHEN** the user opens the map view on a 1280 px wide screen
- **THEN** the map fills the height beside the 320 px farm list, as before

### Requirement: The layers page's footer says what is missing and leads back

The layers page SHALL end with the flow's step footer: how many polygons are analysed and how many
layers in how many categories are ticked, a "Volver" link and "Analizar". "Volver" SHALL open the
validation results when the polygons were validated, and the stage 2 upload otherwise. While no
layer is ticked, "Analizar" SHALL be off and the footer SHALL say "Elige al menos una capa.".

#### Scenario: No layer ticked

- **WHEN** the user unticks every layer
- **THEN** "Analizar" is off and the footer says "Elige al menos una capa."

#### Scenario: Back after a validation

- **WHEN** the polygons were validated and the user presses "Volver"
- **THEN** the browser goes to `/polygons-validation`

### Requirement: Left-out polygons can be validated from the subset banner

While the layers page's subset is "Solo los válidos" and it leaves out at least one polygon, the
banner that names them SHALL offer "Validarlos ahora" ("Validarlo ahora" for one), a link to the stage
1 results without a tab in the URL (`/polygons-validation`, in the UI's language), so the results
open on their default tab: "Superpuestos" when a polygon overlaps, else "Con error de geometría".
Without polygons left out, or with "Todos", the link SHALL NOT show.

#### Scenario: Three polygons left out

- **WHEN** the subset is "Solo los válidos" and F05, F06 and F10 didn't pass the validation, F05
  because it overlaps F06
- **THEN** the banner reads "F05, F06, F10 quedan fuera porque no pasaron la validación." with
  "Validarlos ahora", which opens `/polygons-validation` on the "Superpuestos" tab

#### Scenario: Every polygon chosen

- **WHEN** the user chooses "Todos"
- **THEN** the banner shows no "Validarlos ahora"

### Requirement: The results map frames the farms

The results map SHALL open on the selected country's bounding box and SHALL fit the farms it
shows as soon as its area on the page has a width and a height, also when that area only gets
its size after the map was created. It SHALL fit them again when the set of farms it shows
changes, and SHALL NOT refit when the user pans, zooms or the page is resized afterwards.

#### Scenario: Opening the map view

- **WHEN** the user opens the map view of an analysis of 5 farms in Colombia
- **THEN** the map shows the 5 farms framed, not the continent

#### Scenario: A map laid out after it was created

- **WHEN** the map is created while its area has no height and the area gets its height later
- **THEN** the map fits the farms once the area has its height

#### Scenario: The user's zoom is kept

- **WHEN** the user zooms into one farm and the window is resized
- **THEN** the map keeps the user's zoom

### Requirement: The layer is see-through, with an opacity control

The layer's tiles SHALL be drawn at 50 % opacity when the map opens. The legend SHALL offer an
opacity control from 0 % to 100 %, named "Opacidad de la capa", that changes the tiles' opacity
without loading them again. The legend SHALL show the control's name and its current percentage as
visible text at all times ("Opacidad de la capa: 50%"), and the control SHALL give that percentage
to screen readers as its value. The farms SHALL be drawn as outlines, without a fill.

#### Scenario: Default opacity

- **WHEN** the user opens the map view
- **THEN** the layer's tiles are drawn at 50 % opacity and the farms' outlines and the satellite
  image show through them, and the legend reads "Opacidad de la capa: 50%"

#### Scenario: Changing the opacity

- **WHEN** the user moves "Opacidad de la capa" to 80 %
- **THEN** the tiles are drawn at 80 % opacity, the legend reads "Opacidad de la capa: 80%" and no
  tile is requested again

### Requirement: The legend folds and the farm's detail is in the side panel

The legend SHALL have a button that hides its body ("Ocultar leyenda") and shows it again
("Mostrar leyenda"), and SHALL say whether it is expanded. The legend SHALL start folded, at every
screen width: it shows only the layer's name and "Mostrar leyenda" until the user unfolds it. Its
state SHALL last while the map view stays open, also when the user picks another layer. From 600
px wide up, choosing a farm, in the list or on the map, SHALL show its detail (producer, ID, area,
crop type and the selected layer's result) in the side panel, in a section named "Detalle del
polígono", and SHALL NOT show a card over the map. "Cerrar detalle", or a click on the map away
from the farms, SHALL close the detail and show every farm again. Below 600 px the detail SHALL
follow "On a phone the map comes first and the farm's detail replaces the list". An area that could
not be computed SHALL read "—".

#### Scenario: The legend starts folded

- **WHEN** the map view opens, at 375 px or at 1280 px
- **THEN** the legend shows only the layer's name and "Mostrar leyenda", reported as not expanded,
  and neither the coverage period nor the opacity control is shown

#### Scenario: Unfolding the legend

- **WHEN** the user presses "Mostrar leyenda"
- **THEN** the legend shows the coverage period, the category, the opacity control and the imagery
  note, and its button reads "Ocultar leyenda", reported as expanded

#### Scenario: Folding the legend

- **WHEN** the legend is unfolded and the user presses "Ocultar leyenda"
- **THEN** the legend shows only the layer's name and "Mostrar leyenda", and the farm under it is
  visible

#### Scenario: A farm's detail

- **WHEN** the user clicks farm F01 on the map on a 1280 px wide screen
- **THEN** the side panel shows "Detalle del polígono" with F01's producer, ID, area, crop type and
  result, and nothing covers the map

#### Scenario: Closing the detail

- **WHEN** the detail of F01 is open on a 1280 px wide screen and the user presses "Cerrar
  detalle"
- **THEN** the detail closes and the map shows every farm of the list

### Requirement: The farm list names the active filter

The first row of the map's farm list SHALL be named after the active result filter, with its
count ("Con deforestación (2)"), not "Todos". While a search is active the list SHALL have no
first row, as before.

#### Scenario: Filter on flagged farms

- **WHEN** the filter "Con deforestación" is active and two farms are flagged
- **THEN** the list's first row reads "Con deforestación (2)"

### Requirement: Stage 2's upload says what it is for

Stage 2's upload page (`/territorial-analysis/upload-data`), opened without loaded polygons,
SHALL read "Sube polígonos ya validados para cruzarlos con capas." under its title. With polygons
loaded it SHALL keep its current subtitle.

#### Scenario: Direct entry to stage 2

- **WHEN** the user opens stage 2 from the start page with nothing loaded
- **THEN** the upload page reads "Sube polígonos ya validados para cruzarlos con capas."

### Requirement: A farm with a geometry error is never analysed

A farm with a geometry error SHALL NOT be sent to `POST /layer_analysis/analyze`, whatever subset
the user chose. A geometry error is any validation inconsistency of the farm other than `overlap`.
When the farms were not validated (direct entry to stage 2), "Analizar" SHALL first send them to
`POST /polygons_validation/validate` and exclude the farms with a geometry error, ignoring overlaps;
that validation SHALL NOT replace or create the stage 1 results, and its usage headers SHALL name
the `deforestation-analysis` module. If that validation fails, no analysis SHALL be requested and
the page SHALL show the analysis error, as when the analysis fails.

Each analysis SHALL keep, with its results, the farms it left out and why: a geometry error (with
the inconsistency), or an overlap left out by the valid subset. The results page and the report
SHALL show only the farms that were analysed. If every farm would be left out, no analysis SHALL be
requested, and the page SHALL say that no polygon can be analysed.

#### Scenario: All polygons with a self-intersection

- **WHEN** 10 polygons were validated, F10 crosses itself, and the user chooses all polygons and
  presses "Analizar"
- **THEN** the analysis request has 9 farms, without F10, and the analysis keeps F10 as left out
  for its geometry error

#### Scenario: Valid polygons with an overlap

- **WHEN** 10 polygons were validated, F03 overlaps F04 without a manual validation, F10 crosses
  itself, and the user analyses the valid polygons
- **THEN** the request has F01, F02 and F05 to F09, and the analysis keeps F03 and F04 as left out
  for their overlap and F10 for its geometry error

#### Scenario: A polygon validated manually

- **WHEN** F03 was validated manually over its overlap and the user analyses the valid polygons
- **THEN** F03 is in the request and is not left out

#### Scenario: Direct entry with a self-intersection

- **WHEN** the user uploaded 6 polygons on stage 2 without validating them, P06 crosses itself, and
  the user presses "Analizar"
- **THEN** the web validates the 6 polygons first, the analysis request has 5 farms without P06,
  the analysis keeps P06 as left out for its geometry error, and "Ver polígonos" still goes to
  `/territorial-analysis/upload-data`

#### Scenario: Direct entry with an overlap

- **WHEN** the user uploaded 2 overlapping polygons on stage 2 without validating them and presses
  "Analizar"
- **THEN** both are in the analysis request and none is left out

#### Scenario: The validation fails on a direct entry

- **WHEN** the validation request before a direct-entry analysis fails
- **THEN** no analysis is requested, the analysis error is shown, and "Analizar" retries

#### Scenario: Nothing can be analysed

- **WHEN** every loaded polygon has a geometry error and the user presses "Analizar"
- **THEN** no analysis is requested and the page says that no polygon can be analysed

#### Scenario: Results after the analysis

- **WHEN** F10 was left out of an analysis for its geometry error
- **THEN** the results table, the map and the report's farm list don't show F10

### Requirement: Each analysis is a run with its own ID

Every analysis that succeeds (the first one, a re-run of a draft, or a recalculation after a layer
changed) SHALL create a new analysis run: a random version 4 UUID and the instant the analysis
response arrived, both generated in the browser. The run SHALL be kept in the flow's state
together with the results it belongs to, and SHALL NOT be sent to or stored on the server. A new
analysis SHALL replace the run; dropping the results (an invalidated analysis or a new flow) SHALL
drop the run too. A failed or superseded analysis SHALL NOT create a run.

#### Scenario: Two analyses

- **WHEN** the user analyses the farms, goes back, changes the layers and analyses again
- **THEN** each analysis has its own run, and the second run's ID differs from the first

#### Scenario: Recalculation

- **WHEN** a layer changed after the analysis and the user re-runs it
- **THEN** the recalculated results come with a new run ID and the instant of the re-run

#### Scenario: Failed analysis

- **WHEN** the analysis request fails
- **THEN** no run is created, and an earlier run, if any, is unchanged

#### Scenario: New flow

- **WHEN** the user starts a new flow after an analysis
- **THEN** the run is dropped with the results

### Requirement: Every layer is labelled with its coverage period

A layer's coverage period SHALL be built from `periodStart` and `periodEnd` (ISO dates from
`GET /maps`) and SHALL show only their years: "2021–2023" when both are known and fall in different
years, "2021" when both fall in the same year, "Desde 2021" when only the start is known and "Hasta
2023" when only the end is known. A layer with `baseline` and `comparedAgainst` (a layer of a temporal
category) and neither date SHALL read "no informado por la fuente", standing alone as "Período de
cobertura: no informado por la fuente"; it SHALL NOT fall back to its `baseline` and
`comparedAgainst` years. A layer without years and without coverage dates (a layer of a category that
is not temporal) SHALL show no period; no free-text content date SHALL stand in for it. The same rule
SHALL apply in every place of the public app and the report that shows a layer's period, in Spanish
and English.

#### Scenario: GFW with its coverage

- **WHEN** GFW has `baseline` 2020, `comparedAgainst` 2023, `periodStart` "2021-01-01" and
  `periodEnd` "2023-12-31"
- **THEN** its period reads "2021–2023"

#### Scenario: A national layer without coverage

- **WHEN** IDEAM has `baseline` 2020, `comparedAgainst` 2023 and `periodStart` and `periodEnd` null
- **THEN** its period reads "no informado por la fuente" and "2020" appears nowhere in it

#### Scenario: Only one date known

- **WHEN** a layer has `periodStart` "2021-01-01" and `periodEnd` null
- **THEN** its period reads "Desde 2021" in Spanish and "From 2021" in English

#### Scenario: A layer of a non-temporal category

- **WHEN** Colombia's agricultural frontier layer has no years and no coverage dates
- **THEN** no period is shown for it, and "2026" appears nowhere

### Requirement: The map legend states the layer's coverage period

The map view's legend SHALL state the selected layer's coverage period as "Período de cobertura:
2021–2023" (or "Período de cobertura: no informado por la fuente") when the layer has years, instead
of "Línea base de 2020 comparada con datos de 2023". A layer without years SHALL show no period line,
as before.

#### Scenario: Legend of GFW

- **WHEN** the map view shows GFW with `periodStart` "2021-01-01" and `periodEnd` "2023-12-31"
- **THEN** the legend reads "Período de cobertura: 2021–2023" and not "Línea base de 2020"

### Requirement: The farm's detail shows the country's configurable fields

The farm's detail in the side panel SHALL show, after the crop type and before the selected
layer's result, one row for each configurable field of the selected country's upload fields
(builtin `region` and `association`, the core `documents`, and every custom field) that is enabled and
has a value on that farm, in the order of the country's fields. Each row SHALL be labelled with
the field's label in the UI language. A disabled field, a field without a value on the farm, and
an `attributes` entry that no enabled custom field names SHALL NOT be shown. Core fields SHALL
keep the rows they have today and SHALL NOT be repeated; the crop type SHALL keep its own row,
shown only when the farm has a crop type, and the production fields (`productionDate`,
`productionDateEnd`, `production`) SHALL NOT get a row. While the country's fields have not
arrived, or after they failed to load, the detail SHALL show only the rows it shows without
configurable fields.

A value SHALL be formatted by its field's type:

- a number with the UI language's separators and every decimal it was uploaded with;
- a date as `d MMM yyyy` in the UI language, or as written when it is not a calendar day;
- a link as a link that opens in a new tab only when it is an `http` or `https` URL, and as
  plain text otherwise;
- text as written.

Each document SHALL be shown by its name, or "Documento N" / "Document N" when it has none, as a
link under the same rule.

#### Scenario: Default configuration and a farm without configurable values

- **WHEN** the country uses the default upload fields and the user opens the detail of a farm
  without region, association, documents or attributes
- **THEN** the detail shows exactly the producer, ID, area, crop type and result rows

#### Scenario: A farm without a crop type

- **WHEN** the user opens the detail of a farm whose `cropType` is null
- **THEN** the detail shows no crop type row, and no "null" or empty value

#### Scenario: Documents with a country's stored flags

- **WHEN** CO's `fields.json` stores `documents` disabled and a farm has a document named "Permiso"
- **THEN** the detail shows the "Documentos" row with "Permiso"

#### Scenario: A custom field with a value

- **WHEN** CO has an enabled custom field `rfa` of type `text` labelled "Certificación RFA" and the
  detail of a farm whose `attributes` has `rfa: "RA-123"` is open in Spanish
- **THEN** the detail shows "Certificación RFA:" with "RA-123", before the layer result

#### Scenario: A custom field without a value

- **WHEN** CO has the enabled custom field `rfa` and the farm's `attributes` has no `rfa`
- **THEN** the detail shows no "Certificación RFA" row

#### Scenario: A disabled field

- **WHEN** CO's `region` is disabled and the farm has a region
- **THEN** the detail shows no region row

#### Scenario: A link

- **WHEN** an enabled custom field of type `link` has the value `https://example.org/cert.pdf`
- **THEN** the detail shows it as a link to that URL that opens in a new tab

#### Scenario: A value that is not an http(s) link

- **WHEN** an enabled custom field of type `link` has the value `javascript:alert(1)`
- **THEN** the detail shows it as plain text, not as a link

#### Scenario: Number and date in English

- **WHEN** the UI is in English and the farm has `1234.5` for a `number` field and `2026-03-05`
  for a `date` field
- **THEN** the detail shows "1,234.5" and "5 Mar 2026"

### Requirement: The farm's detail reads a result like the table

The selected layer's result in the farm's detail (side panel of the map view) SHALL read exactly as
that farm's pill in the results table: for a flagged polygon, the percentage and the
flagged label ("<finding> del área · <flagged label>" for `avoid`, "<share> dentro · <flagged label>"
for `required`); for a flagged point, only the flagged label; otherwise the `ok` label, "Sin dato" or "No
evaluable a N m". The side list of farms and the PDF report SHALL keep their own texts.

#### Scenario: A flagged point on the map

- **WHEN** the user picks QA-005, a point flagged as outside the agricultural frontier
- **THEN** its detail's result reads "Fuera de la frontera agrícola", with no percentage

#### Scenario: A flagged polygon on the map

- **WHEN** the user picks a polygon with 18% of its area outside the agricultural frontier
- **THEN** its detail's result reads "82% dentro · Fuera de la frontera agrícola"

### Requirement: A layer's short name carries its coverage years

A layer's short name SHALL be its alias followed by a space and the years of its coverage dates:
"GFW 2021–2023" when `periodStart` and `periodEnd` are both known and fall in different years
(joined by an en dash, in every language), and "GFW 2023" when both fall in the same year. When
either date is unknown, the short name SHALL be the alias alone; a layer without alias SHALL be
named by its name, without years, and else by its id. A layer's full label SHALL be "<name>
(<short name>)" when the name and the alias differ, and the short name otherwise. The results
table's column headers, the results map's layer selector, the farm's detail on the map, the
report's farm list, the Excel and GeoJSON export headers, the methodology's layers table, the
"Detalles de las capas" modal and the report SHALL use these labels, so a layer's years read the
same wherever it is named and match its coverage period.

#### Scenario: GFW in the results table

- **WHEN** GFW has alias "GFW", `periodStart` "2021-01-01" and `periodEnd` "2023-12-31"
- **THEN** its column in the results table reads "GFW 2021–2023", and "2020" appears in no label
  of it

#### Scenario: Two MAATE layers in Ecuador

- **WHEN** Ecuador's two MAATE layers have the alias "MAATE" and the periods 2020–2022 and
  2020–2023
- **THEN** they are labelled "MAATE 2020–2022" and "MAATE 2020–2023"

#### Scenario: Only one date known

- **WHEN** a layer has alias "IDEAM", `periodStart` "2020-01-01" and `periodEnd` null
- **THEN** its short name is "IDEAM"

#### Scenario: Export headers

- **WHEN** the user exports the Excel of an analysis with GFW (period 2021–2023) in Spanish
- **THEN** GFW's headers read "Deforestación · GFW 2021–2023 — % hallazgo" and "Deforestación ·
  GFW 2021–2023 — Resultado"

### Requirement: The layer details modal shows only what is known

The "Detalles de las capas" modal SHALL show, for the chosen layer, the same fields in the same
order and with the same rule as the report's scope page (report-generation, "The report shows only
what is known about a layer"): coverage, source, resolution, coverage period,
update frequency, dataset version, dataset release date (as a date in the UI language), references
and considerations, leaving out with its label every unknown one except the dataset version and
release date, which read "No informada por la fuente". The resolution SHALL be the admin's `resolution` text whole, or, only when it is empty, the one built
from `pixelSize` ("30 × 30 m"). It SHALL NOT show "N/D", a content date or a
free-text publication date. Its layer chips SHALL use the layer's full label ("Global Forest Watch
(GFW 2021–2023)").

#### Scenario: A layer without source, references or considerations

- **WHEN** the user opens the modal on a layer with coverage "Colombia", an empty `resolution`, `pixelSize` 30
  and no source, update frequency, period, references or considerations
- **THEN** it shows "Cobertura", "Resolución" (30 × 30 m), "Versión del dataset" and "Fecha de
  publicación del dataset" (both "No informada por la fuente"), and no "Fuente", "Referencias",
  "Consideraciones" or "N/D"

#### Scenario: GFW

- **WHEN** the user opens the modal on GFW with the period 2021-01-01 to 2023-12-31 and
  `datasetReleaseDate` "2024-04-15"
- **THEN** it shows "Período de cobertura" "2021–2023" and "Fecha de publicación del dataset" "15
  abr 2024"

### Requirement: The map's farm list names the side of its percentage

In the map view's farm list, each farm's pill and the row's accessible name SHALL show, for a
`required` layer, the share inside the layer, named: "<share> dentro" / "<share> inside", whatever
the farm's class. For an `avoid` layer they SHALL show the finding alone. The list SHALL stay ordered by finding, largest first.

#### Scenario: Fully inside the frontier

- **WHEN** the map shows a `required` layer and a farm's value is `1`
- **THEN** its pill reads "100% dentro" in the ok color

#### Scenario: Partly outside the frontier

- **WHEN** the layer's threshold is 5 and a farm's value is `0.82`
- **THEN** its pill reads "82% dentro" in the flagged color

#### Scenario: Deforestation

- **WHEN** the map shows an `avoid` layer and a farm's value is `0.18`
- **THEN** its pill reads "18%"

### Requirement: A polygon's result can carry a justification

The user SHALL be able to add one justification per polygon to explain or give context to its results,
from the results table's Justificación column. A polygon without a justification SHALL show a "+ Agregar"
button there. A polygon with a justification SHALL show a message icon instead of the text; hovering the
icon or focusing it with the keyboard SHALL show the whole justification in a tooltip, keeping its line
breaks. The icon SHALL be a button named "Editar justificación del polígono <ID>", and the "+ Agregar"
button SHALL be named "Agregar justificación al polígono <ID>", so each row's button is told apart by
its polygon.

Pressing "+ Agregar" or the icon SHALL open a modal titled "Justificación · Polígono <ID>" ("Justification · Polygon <ID>" in English, with no "n°" or "no." before the ID) with the
producer, the note that the justification goes in the polygon's sheet of the report, the polygon's class
in each analysed category (as the report's sheet reads it), and a multi-line field labelled
"Justificación" with the polygon's current justification. The field SHALL accept at most 500 characters and
show how many are used ("87 / 500"). "Guardar" SHALL store the text without leading or trailing
whitespace; storing an empty or whitespace-only text SHALL delete the justification. "Eliminar
justificación" SHALL show only when the polygon already has a justification, and SHALL delete it without a
second confirmation. "Cancelar", the close button and Escape SHALL close the modal without changing
the justification.

Justifications SHALL live only in the browser's flow state, by farm ID, with the rest of the flow: they
SHALL survive a change of the interface language, SHALL be lost on a page reload, SHALL NOT be sent
to the API and SHALL NOT be part of any usage event. Starting a new flow and changing the analysis
country SHALL drop every justification. A justification SHALL NOT change any result, class, counter or layer
filter.

#### Scenario: Adding a justification

- **WHEN** the user presses "+ Agregar" on CO-0002, types "Renovación del cafetal en 2022." and
  presses "Guardar"
- **THEN** the modal closes, and CO-0002's Justificación cell shows the message icon instead of
  "+ Agregar"

#### Scenario: Reading a justification

- **WHEN** CO-0002 has the justification "Renovación del cafetal en 2022." and the user hovers its icon,
  or focuses it with Tab
- **THEN** a tooltip shows "Renovación del cafetal en 2022."

#### Scenario: Editing a justification

- **WHEN** the user presses CO-0002's icon
- **THEN** the modal opens with "Renovación del cafetal en 2022." in the field, "31 / 500" under
  it, and "Eliminar justificación"

#### Scenario: Deleting a justification

- **WHEN** the user presses "Eliminar justificación" in CO-0002's modal
- **THEN** the modal closes and CO-0002 shows "+ Agregar" again

#### Scenario: Saving only spaces

- **WHEN** CO-0002 has a justification and the user replaces it with "   " and presses "Guardar"
- **THEN** CO-0002 has no justification

#### Scenario: Surrounding whitespace

- **WHEN** the user saves "  Acta adjunta.  "
- **THEN** the stored justification is "Acta adjunta."

#### Scenario: Over the limit

- **WHEN** the user types or pastes a text of 600 characters
- **THEN** the field keeps the first 500 and reads "500 / 500"

#### Scenario: Cancelling

- **WHEN** the user edits CO-0002's justification and presses "Cancelar" or Escape
- **THEN** CO-0002 keeps its earlier justification

#### Scenario: Changing the language

- **WHEN** CO-0002 has a justification and the user switches the interface to English
- **THEN** CO-0002 still has its justification, as written

#### Scenario: New flow

- **WHEN** the user starts a new flow, or confirms a change of country
- **THEN** no polygon has a justification

#### Scenario: The modal's title

- **WHEN** the user opens the justification modal of polygon QA-G-101, in Spanish and then in English
- **THEN** it is titled "Justificación · Polígono QA-G-101", and then "Justification · Polygon QA-G-101"

### Requirement: A new analysis discards the justifications

When at least one polygon has a justification, pressing "Analizar" on the stage 2 layers page SHALL NOT
start the analysis. It SHALL open a warning titled "Se descartarán las justificaciones" that says how
many polygons have a justification ("Hay 3 polígonos con justificación. Un análisis nuevo cambia los
resultados que explican, así que se borrarán."; "Hay 1 polígono con justificación. Un análisis nuevo
cambia los resultados que explica, así que se borrará." for one),
with "Cancelar" and "Analizar y descartar". "Cancelar", the close button and Escape SHALL close it
and change nothing. "Analizar y descartar" SHALL start the analysis of the page's choices; every
justification SHALL be dropped when that analysis succeeds, and none when it fails. Without justifications,
"Analizar" SHALL start the analysis at once, as before.

A recalculation of an outdated analysis (after a layer changed) SHALL keep every justification. Loading
new farms, on stage 1's or stage 2's upload, SHALL drop every justification together with the results.

#### Scenario: Analizar with justifications

- **WHEN** 3 polygons have a justification and the user presses "Analizar"
- **THEN** the warning says "Hay 3 polígonos con justificación…", and no analysis request is sent

#### Scenario: Cancelling the warning

- **WHEN** the user presses "Cancelar" in the warning
- **THEN** no analysis starts and the 3 justifications stay

#### Scenario: Confirming

- **WHEN** the user presses "Analizar y descartar" and the analysis succeeds
- **THEN** the results page shows the new results and no polygon has a justification

#### Scenario: A failed analysis

- **WHEN** the user confirms and the analysis request fails
- **THEN** the earlier results and their 3 justifications stay

#### Scenario: Analizar without justifications

- **WHEN** no polygon has a justification and the user presses "Analizar"
- **THEN** the analysis starts with no warning

#### Scenario: Recalculation after a layer change

- **WHEN** CO-0002 has a justification, a layer of the analysis changes, and the layers page recalculates
  the analysis on opening
- **THEN** CO-0002 still has its justification after the new results arrive

#### Scenario: New farms

- **WHEN** CO-0002 has a justification and the user uploads farms again on stage 1 or on stage 2
- **THEN** no polygon has a justification

### Requirement: The results table totals each layer's results by class

The stage 2 results table's footer row SHALL be labelled "Total" in its Productor cell. Under each
layer column it SHALL show how many of the table's farms have each result on that layer:

- a green counter with the farms that are `ok`, always, also when it is 0;
- a red counter with the farms that are `flagged`, always, also when it is 0;
- a gray counter that reads "N sin dato" ("N no data" in English) with the farms that are `unknown`
  (without a result or not assessable), only when there is at least one.

The green and red counters SHALL use the colors of the table's own result pills, and SHALL differ by
an icon too (a check and an exclamation mark), not by color alone. Each of them SHALL have as its
tooltip and accessible name the category's own label for the class and the number, such as "Libre de
deforestación: 9", since each category names its results differently. The three counters of a layer
SHALL add up to the farms of the table. A layer where every farm is `unknown`, or whose category is
missing, SHALL show one gray "Sin dato" chip and no counter.

The cell of the category row over the farm columns SHALL hold one link, "Cómo leer cada
capa", to the methodology's layers section (`/documentation#layers`, in the UI's language), opening
in a new tab. The table SHALL have no per-row explanation of why layers disagree.

#### Scenario: Free and flagged farms

- **WHEN** 12 farms were analysed and GFW has 9 "Libre de deforestación" and 3 "Con deforestación"
- **THEN** the row reads "Total" under Productor, and a green "9" and a red "3" under GFW, with no
  gray counter

#### Scenario: Some farms have no data

- **WHEN** 12 farms were analysed and TMF has 8 `ok`, 2 `flagged`, 1 without a result and 1 not
  assessable
- **THEN** TMF's total shows a green "8", a red "2" and a gray "2 sin dato"

#### Scenario: No farm is flagged

- **WHEN** every one of 12 farms is `ok` on Áreas protegidas
- **THEN** its total shows a green "12" and a red "0"

#### Scenario: Another category's labels

- **WHEN** Áreas protegidas names its results "Fuera de un área protegida" and "Dentro de un área
  protegida", and 1 farm is flagged
- **THEN** the red counter's tooltip reads "Dentro de un área protegida: 1", and nothing in that
  column mentions deforestation

#### Scenario: No farm has data

- **WHEN** no farm has a result on a layer
- **THEN** its total shows one "Sin dato" chip, and neither a "0" in green nor in red

#### Scenario: The footer row is hidden

- **WHEN** the user searches a farm
- **THEN** neither the counters nor "Total" show

#### Scenario: How to read the layers

- **WHEN** the user presses "Cómo leer cada capa" above the ID and Productor headers
- **THEN** the methodology's layers section opens in a new tab

### Requirement: On a phone the results are cards

Below 600 px wide stage 2's results SHALL be a list of cards, one per farm, each showing the farm's
ID and producer, then each analysed category with its layers, each layer with the same result the
table's cell shows, and the farm's justification section. Above the cards a summary SHALL list each
analysed layer, grouped by category, with the same result counts as the table's "Total" row, and
SHALL be hidden while a search or a filter narrows the list. The list SHALL NOT show a layer
selector nor result chips: the search is its only filter. No card SHALL show a verdict for the
farm as a whole.

The justification section SHALL close the card and say what it is for:

- **without a justification:** an outlined button as wide as the card, "Agregar justificación" /
  "Add justification", whose accessible name names the farm ("Agregar justificación al polígono
  E1-001");
- **with a justification:** the label "Justificación" / "Justification", the justification's text
  cut to two lines, and a text button "Editar" / "Edit", whose accessible name names the farm
  ("Editar justificación del polígono E1-001"). The whole text SHALL stay readable by screen
  readers.

Both buttons SHALL open the justification modal of that farm, as the table's cell does. The
table's cell SHALL NOT change.

#### Scenario: A drawn parcel on a phone

- **WHEN** stage 2's results for one farm "E1-001" and the layers GFW, TMF and MOCUPP are opened at
  375 px
- **THEN** one card shows "E1-001", its producer, "Deforestación" and each of the three layers with
  its result pill, and no element of the page ends beyond 375 px

#### Scenario: Filtering by a layer's result

- **WHEN** stage 2's results for four farms and the layers GFW and TMF are opened at 375 px in the
  list view
- **THEN** the four cards are listed, and the list shows no layer selector and no "Todas",
  flagged, ok or "Sin dato" chip

#### Scenario: Summary

- **WHEN** stage 2's results are opened at 375 px without a search
- **THEN** above the cards each layer is listed with the counts its "Total" cell shows on the table

#### Scenario: Searching hides the summary

- **WHEN** a search narrows the list at 375 px
- **THEN** the summary is hidden and the cards show the matching farms

#### Scenario: Justification from a card

- **WHEN** the user taps "Agregar justificación" on the card of E1-001, which has no justification
- **THEN** the justification modal for E1-001 opens, as from the table's cell

#### Scenario: A card with a justification shows it

- **WHEN** the card of E1-001 is shown at 375 px and E1-001 has the justification "Cultivo previo
  a 2020"
- **THEN** the card shows "Justificación", the text "Cultivo previo a 2020" and an "Editar" button,
  and pressing "Editar" opens the justification modal for E1-001

#### Scenario: The table keeps its cell

- **WHEN** stage 2's results are opened at 1280 px for a farm without a justification
- **THEN** its row shows "+ Agregar" in the "Justificación" column, as before

### Requirement: On a phone the map comes first and the farm's detail replaces the list

Below 600 px wide, the map view SHALL show, under the map, either the search, the result chips and
the farm list, or the chosen farm's detail, never both. Neither SHALL scroll on its own: only the
page scrolls. Choosing a farm, in the list or on the map, SHALL replace the list with the farm's
detail, and choosing it in the list SHALL scroll the page so the map's top is in view (smoothly,
unless the user asked for reduced motion). The detail SHALL be a section named "Detalle del
polígono" that shows, in this order:

1. a "Volver a la lista" button at least 44 px tall;
2. the farm's ID and its producer;
3. the selected layer's short name and its result as the same pill the results table shows;
4. the area, the crop type and the configurable fields the side panel shows, under the same rules,
   each with its label above its value and without a trailing colon.

It SHALL show only the selected layer's result. "Volver a la lista", or a click on the map away
from the farms, SHALL close the detail, show every farm of the active filter on the map and show
the list again with the same filter and search.

#### Scenario: Choosing a farm from the list

- **WHEN** at 375 px the user taps F04 in the map view's list
- **THEN** the list, the search and the chips are replaced by "Detalle del polígono" for F04, the
  page scrolls to the map, and no element of the panel scrolls on its own

#### Scenario: The detail's order

- **WHEN** at 375 px the detail of a farm flagged by GFW with 5% of its area is open
- **THEN** it reads, in order, "Volver a la lista", the farm's ID and producer, the layer's short
  name with the pill "5% del área · Con deforestación", then "Área" above the area and
  "Tipo de cultivo" above the crop type, with no label ending in ":"

#### Scenario: Back to the list

- **WHEN** at 375 px the detail of F04 is open under the flagged chip and the user taps "Volver a la
  lista"
- **THEN** the detail closes and the list shows the flagged farms again, with the flagged chip
  still chosen

#### Scenario: Tablet keeps the side panel

- **WHEN** at 768 px the user taps F04 in the list
- **THEN** the detail shows in the panel above the list, with "Cerrar detalle", as before

### Requirement: On a phone the results section's view switch comes first

Below 600 px wide, the header of "Resultado por polígono y capa" SHALL show the switch between
views ("Ver en el mapa" or "Ver tabla") first, aligned to the end, and the view's control under it
at the full width of the section: the search in the list view, the layer selector in the map view.
From 600 px up the header SHALL keep the control and the switch on one row, as before.

#### Scenario: The list view on a phone

- **WHEN** stage 2's results are opened at 375 px in the list view
- **THEN** "Ver en el mapa" shows above the search, and the search spans the section's width

#### Scenario: The map view on a phone

- **WHEN** stage 2's results are opened at 375 px in the map view
- **THEN** "Ver tabla" shows above the layer selector, and the selector spans the section's width

### Requirement: Switching between the table and the map keeps the scroll

Pressing "Ver en el mapa" or "Ver tabla" SHALL change the view without scrolling the page to its
top, and SHALL still add an entry to the browser's history.

#### Scenario: Switching to the map

- **WHEN** the user presses "Ver en el mapa"
- **THEN** the page shows the map view, keeps its scroll position, and the browser's back button
  returns to the list view

