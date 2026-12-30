## MODIFIED Requirements

### Requirement: The results table lists the selected tab's farms

The results table SHALL list the selected tab's farms, one row per farm, in upload order, in the
shared results table (see `results-data-table`), at the screen's full width. The columns SHALL be:
- ID;
- Productor;
- Cultivo, only when at least one farm of the validation has a crop type;
- Producción, with its unit, only when at least one farm of the validation has a production;
- Área, from the parsed farm: in m² up to 5000 m², in hectares above, so a small polygon never reads
  "0 ha";
- Tipo (polygon or point);
- Estado.

A farm whose area could not be computed (null, or the negative sentinel) SHALL show "—" as its area,
never a number such as "-0 ha". A farm without a crop type or a production, in a table that shows
that column, SHALL show "—" in it, never "0" or "null"; it SHALL sort after the farms that have one. The table SHALL NOT show which file a farm came from: the upload
list does, with one block per file. The page's search SHALL narrow the table by ID, producer and crop.
Every column SHALL sort. ID, Productor, Cultivo, Tipo and Estado SHALL filter by value;
Estado SHALL filter by the status's kind — "Listo", "Validado manualmente", "Superposición" or
"Error de geometría" — not by its text; Producción and Área SHALL sort only. Column filters and the
sort SHALL last when the user switches tabs. The downloads SHALL keep exporting every farm.

#### Scenario: A polygon without area

- **WHEN** a farm's polygon is empty, so its area is null, or crosses itself, so its area comes as -1
- **THEN** its Área cell shows "—"

#### Scenario: No farm with production data

- **WHEN** no validated farm has a crop type nor a production
- **THEN** the table has no Cultivo and no Producción column

#### Scenario: Some farms without production data

- **WHEN** farm F01 has the crop "Café" and 12 kg, and farm F02 has neither
- **THEN** the table shows both columns, and F02's cells read "—"

#### Scenario: A very small polygon

- **WHEN** a farm's polygon measures 36 m²
- **THEN** its Área cell shows "36 m²"

#### Scenario: Searching

- **WHEN** the user types a producer's name in the search
- **THEN** only that producer's farms of the selected tab stay in the table

#### Scenario: Filtering by status kind

- **WHEN** the "Superpuestos" tab holds 3 farms, one of which also crosses itself, and the user
  keeps only "Error de geometría" in Estado's menu
- **THEN** the table shows that one farm

#### Scenario: A long file name

- **WHEN** the validated farms came from
  "cooperativa_norte_fincas_actualizadas_noviembre_2026_version_final.xlsx", `lote.kml` and a drawing
- **THEN** the columns are ID, Productor, Cultivo, Producción, Área, Tipo and Estado, and neither a
  file name nor "Dibujo" shows in the table

#### Scenario: Filters across tabs

- **WHEN** the user hides a producer in the "Superpuestos" tab and switches to "Listos" and back
- **THEN** that producer is still hidden in "Superpuestos"

### Requirement: On a phone each validated farm is a card

Below 600 px wide each farm of the validation results SHALL be a card showing its ID, its producer,
its status with the same action the table's status cell offers, and one line with its type, crop,
production and area, leaving out the crop and the production when the farm has none. The ID SHALL be a button that opens the farm's detail, as a row click does on
the table. The tabs SHALL keep choosing which farms are listed.

#### Scenario: A ready farm

- **WHEN** the validation results with farm "E1-001" (Ana Lucía Mora, Café, polygon) are opened at
  375 px
- **THEN** a card shows "E1-001", "Ana Lucía Mora", its status "Listo" and a line with "Polígono",
  "Café", its production and its area

#### Scenario: A farm without production data

- **WHEN** a validated farm without crop type and production is listed at 375 px
- **THEN** its card's line shows its type and its area, with no "—", "null" or "0" in their place

#### Scenario: Opening the detail

- **WHEN** the user taps "E1-001" on its card
- **THEN** the farm's detail opens, as when its row is clicked on the table

#### Scenario: An overlapping farm

- **WHEN** a farm with an overlap is listed on the "Superpuestos" tab at 375 px
- **THEN** its card shows the status action that opens the overlap review
