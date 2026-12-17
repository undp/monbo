## MODIFIED Requirements

### Requirement: Results table grouped by category

The stage 2 results table SHALL be in a "Resultado por polígono y capa" section, subtitled
"Porcentaje del polígono que coincide con cada capa", with the search and the map toggle in the
section's header. It SHALL be the shared results table (see `results-data-table`) in the flow's
table style: the ID in blue, uppercase headers, and the farm columns ID, Productor and Comentario,
in that order (see "A polygon's result can carry a comment"). It SHALL show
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
Productor (ignoring accents), and each layer by its finding. The Comentario column SHALL NOT sort.
ID and Productor SHALL filter by value. Comentario SHALL filter by "Con comentario" / "Sin
comentario". Each layer column SHALL
filter by result class, listing the category's `ok` label, its `flagged` label and "Sin dato" with
how many farms have each; a layer without a category lists only "Sin dato". The table SHALL keep
its search and its footer row with each layer's `ok` counter; the footer SHALL be hidden while the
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
  over the UPRA column, and the header over ID, Productor and Comentario spans those three columns

#### Scenario: Searching

- **WHEN** the user types "CO-0002" in the section's search
- **THEN** the table shows only that farm, and the footer row of counters is hidden

#### Scenario: Filtering a layer by result

- **WHEN** GFW has 3 farms "Libre de deforestación", 1 "Con deforestación" and 1 "Sin dato", and
  the user keeps only "Con deforestación" in GFW's menu
- **THEN** the table shows that farm, GFW's header shows the filled funnel, and the footer row of
  counters is hidden

#### Scenario: Filtering by comment

- **WHEN** 2 of 5 farms have a comment and the user keeps only "Sin comentario" in Comentario's menu
- **THEN** the table shows the 3 farms without a comment, the menu listed "Con comentario (2)" and
  "Sin comentario (3)", and the footer row of counters is hidden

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
