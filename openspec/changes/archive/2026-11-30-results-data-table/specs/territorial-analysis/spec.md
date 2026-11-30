## MODIFIED Requirements

### Requirement: Results table grouped by category

The stage 2 results table SHALL be in a "Resultado por polígono y capa" section, subtitled
"Porcentaje del polígono que coincide con cada capa", with the search and the map toggle in the
section's header. It SHALL be the shared results table (see `results-data-table`) in the flow's
table style: the ID in blue, uppercase headers, and the farm columns ID and Productor. It SHALL show
a header row that groups the layer columns by category, with the category's icon, color and name
over its layers, and layer columns ordered by category. Each cell SHALL be a pill with the result
of its layer for the farm: a check and the category's `ok` label when `ok`; the finding percentage
and the category's `flagged` label when `flagged`, in the flagged color; "Sin dato" when `unknown`.
The finding SHALL be `value` for `avoid` and `1 − value` for `required`. A flagged finding SHALL
never read as "0%" nor as the threshold itself: with a threshold of 0, a finding under 0.1% reads
"< 0,1%"; with a threshold of 5, a finding of 5.04% reads "> 5%".

Every column SHALL sort: ID (as numbers when every ID is a number), Productor (ignoring accents),
and each layer by its finding. ID and Productor SHALL filter by value. Each layer column SHALL
filter by result class, listing the category's `ok` label, its `flagged` label and "Sin dato" with
how many farms have each; a layer without a category lists only "Sin dato". The table SHALL keep
its search and its footer row with each layer's `ok` counter; the footer SHALL be hidden while the
search or any column filter narrows the rows, since the counters count every farm.

#### Scenario: A farm outside the agricultural frontier

- **WHEN** Frontera agrícola is `required` with a threshold of 5 and its labels are "Dentro de la
  frontera agrícola" / "Fuera de la frontera agrícola", and a farm's value for its layer is `0.82`
- **THEN** the cell reads "18% · Fuera de la frontera agrícola" in the flagged color

#### Scenario: Under the threshold

- **WHEN** Deforestación has a threshold of 2 and a farm's GFW value is `0.005`
- **THEN** the cell reads "Libre de deforestación", without a percentage

#### Scenario: A tiny finding with a threshold of 0

- **WHEN** Áreas protegidas is `avoid` with a threshold of 0 and a farm's value for its layer is
  `0.0004`
- **THEN** the cell reads "< 0,1% · Dentro de un área protegida", not "0% · …"

#### Scenario: A finding just above the threshold

- **WHEN** Frontera agrícola is `required` with a threshold of 5 and a farm's value is `0.9496`
- **THEN** the cell reads "> 5% · Fuera de la frontera agrícola", not "5% · …"

#### Scenario: Grouped header

- **WHEN** the analysis used GFW and TMF (Deforestación) and UPRA (Frontera agrícola)
- **THEN** the header shows "Deforestación" over the GFW and TMF columns and "Frontera agrícola"
  over the UPRA column

#### Scenario: Searching

- **WHEN** the user types "CO-0002" in the section's search
- **THEN** the table shows only that farm, and the footer row of counters is hidden

#### Scenario: Filtering a layer by result

- **WHEN** GFW has 3 farms "Libre de deforestación", 1 "Con deforestación" and 1 "Sin dato", and
  the user keeps only "Con deforestación" in GFW's menu
- **THEN** the table shows that farm, GFW's header shows the filled funnel, and the footer row of
  counters is hidden

### Requirement: The results page follows the flow's layout

The stage 2 results page (`/territorial-analysis`) SHALL use the flow's page layout at the screen's
full width, so the results table can use it; the flow header's stepper keeps its own width. Its
head SHALL show "Etapa 2 de 3", the title "Resultados del análisis territorial", and how many
polygons were crossed with how many layers of the country. "Cambiar capas" and the download (Excel
or GeoJSON) SHALL be at the head's right. "Cambiar capas" SHALL open
`/territorial-analysis/layers` with the choices of the results on screen. The section's
"Ver en el mapa" SHALL switch it to the map (`?view=map`), and the map SHALL offer "Ver tabla" to
switch back. The page SHALL end with the next-stage bar for "Reporte", whose "Continuar" opens
`/report-generation`.

#### Scenario: The head

- **WHEN** 5 polygons were analysed with 5 layers in Colombia
- **THEN** the head reads "Resultados del análisis territorial" and "5 polígonos cruzados con 5
  capas de Colombia.", with "Cambiar capas" and the download at its right

#### Scenario: A wide screen

- **WHEN** the user opens the results on a 1920 px wide screen
- **THEN** the head, the summary cards and the table span the page's width, not 1,180 px

#### Scenario: To the map and back

- **WHEN** the user presses "Ver en el mapa" and then "Ver tabla"
- **THEN** the section shows the map with `?view=map`, and then the table again

#### Scenario: Changing layers

- **WHEN** the user presses "Cambiar capas"
- **THEN** the browser goes to `/territorial-analysis/layers` with the analysed layers ticked
