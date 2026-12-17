## ADDED Requirements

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

## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: The results table labels its totals and links to how to read the layers

**Reason**: Replaced by "The results table totals each layer's results by class", in the words the interface now uses.

**Migration**: None. No data is stored.
