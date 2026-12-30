## MODIFIED Requirements

### Requirement: The farm sheet shows the production date that was uploaded

The farm sheet SHALL show the farm's production period (`productionPeriod` from `/farms/parse`) as the calendar days the user uploaded, whatever the browser's time zone. Each day is a `yyyy-mm-dd` value and SHALL be read as that day, never as UTC midnight. A day SHALL be printed "d MMM yyyy" with the month abbreviated in the report's language ("15 ene 2025" in Spanish, "15 Jan 2025" in English). A single date (`start` equal to `end`) SHALL be printed as one day. A range SHALL be printed as "<start> a <end>" in Spanish and "<start> to <end>" in English, under the same label. When the country's `productionDateEnd` is not in the report, only the start day SHALL be printed, even for a range. When the farm has no production period (`productionPeriod` null), the cell SHALL read "N/D" / "N/A". When `productionDate` is not in the report, the sheet SHALL have no production date cell (see "The report follows the country's upload fields").

#### Scenario: A text date west of UTC

- **WHEN** a farm's production period is 2025-01-15 to 2025-01-15 and the browser's time zone is `America/Bogota`
- **THEN** its sheet reads `15 ene 2025` in Spanish and `15 Jan 2025` in English

#### Scenario: A range

- **WHEN** a farm's production period is 2024-01-01 to 2024-06-30
- **THEN** its sheet reads `1 ene 2024 a 30 jun 2024` in Spanish and `1 Jan 2024 to 30 Jun 2024` in English

#### Scenario: Day-first text uploaded in Spanish

- **WHEN** the production date `05/03/2024` was uploaded in the Spanish template
- **THEN** the farm sheet reads `5 mar 2024`

#### Scenario: The three inputs agree

- **WHEN** the same day, January 15 2025, arrives as an Excel text cell, as an Excel date cell and from the manual farm form, in `America/Bogota`, `UTC` or `Asia/Tokyo`
- **THEN** the three farms have the production period 2025-01-15 to 2025-01-15 and show `15 ene 2025` in Spanish

#### Scenario: No production period

- **WHEN** a farm's `productionPeriod` is null and `productionDate` is in the report, in Spanish
- **THEN** its sheet's "Fecha de producción" cell reads "N/D"

#### Scenario: The end date kept out of the report

- **WHEN** a farm's production period is 2024-01-01 to 2024-06-30 and `productionDateEnd` is not in the report, in Spanish
- **THEN** its sheet reads `1 ene 2024` under "Fecha de producción"

#### Scenario: A date that cannot be read

- **WHEN** a farm's production date is the text `31/02/2025`, which is not a day
- **THEN** `/farms/parse` rejects the farm with a validation error, so no farm sheet is built with an unreadable date

### Requirement: A layer's coverage is compared with the production period

On a farm's sheet, each layer whose category is temporal SHALL compare the layer's coverage end
(`periodEnd`) with the last day of the farm's production period as the sheet prints it: the
period's `end` (which equals the start for a single date), or its `start` when the country's
`productionDateEnd` is not in the report. Both are `yyyy-mm-dd` days and SHALL be compared as
days, whatever the browser's time zone.

The comparison SHALL only happen when the farm has a production period and the country's
`productionDate` is in the report. Otherwise the sheet SHALL print no coverage line at all, not
even the line about layers whose coverage the source doesn't report. A missing production date
SHALL never be compared as an empty or default day, so it can never count as a production
within the coverage.

The sheet SHALL print the result once per category, at the end of the category's card, never on
each layer's row:

- The layers whose production period ends after their coverage end SHALL be grouped by coverage
  end. Each group SHALL be one line that starts "Cobertura incompleta" ("Incomplete coverage" in
  English) and gives the group's layers, the coverage end, the production end and the gap in
  months. The layers SHALL read "las N capas" ("all N layers") when the group holds every layer
  of the category and there are at least two, and otherwise SHALL be named by their short label
  ("GFW 2021–2023 y TMF 2021–2023"). The gap SHALL be the number of calendar months from the
  coverage end's month to the production end's month, and at least 1. Both days SHALL be printed
  as every date of the report ("d MMM yyyy").
- The layers whose `periodEnd` is null SHALL share one line, after the groups, saying that their
  coverage was not reported by the source, so it can't be compared with the production date. It
  SHALL name them and SHALL NOT print a gap.
- A layer whose production ends on or before its coverage end SHALL add nothing.
- A layer of a non-temporal category, or of an unknown category, SHALL add nothing.

The map pages SHALL NOT print a coverage line.

The lines SHALL NOT change a layer's result, its chip, its category's result or the count of
categories without findings.

#### Scenario: Production after the coverage

- **WHEN** a farm produced until 2025-06-15, and GFW and TMF, the only layers of Deforestación in
  the report, have `periodEnd` 2023-12-31, in Spanish
- **THEN** the Deforestación card of its sheet has exactly one "Cobertura incompleta" line, which
  says "las 2 capas", "31 dic 2023", "15 jun 2025" and "18 meses", and neither layer's row has a
  coverage line

#### Scenario: In English

- **WHEN** the same report is in English
- **THEN** the card's one line says "Incomplete coverage", "all 2 layers", "31 Dec 2023", "15 Jun 2025" and "18 months"

#### Scenario: Some layers of the category

- **WHEN** Deforestación has GFW and TMF with `periodEnd` 2023-12-31 and IDEAM with `periodEnd`
  null, and the farm produced on 2025-01-15
- **THEN** the card has one "Cobertura incompleta" line naming "GFW 2021–2023 y TMF 2021–2023"
  with "13 meses", and one line saying that IDEAM's coverage was not reported by the source

#### Scenario: Two coverage ends in one category

- **WHEN** a category has GFW with `periodEnd` 2023-12-31 and TMF with `periodEnd` 2024-12-31,
  and the farm produced on 2025-06-15
- **THEN** the card has two "Cobertura incompleta" lines, one naming GFW with "18 meses" and one
  naming TMF with "6 meses"

#### Scenario: A range that ends after the coverage

- **WHEN** a farm's production period is 2023-06-01 to 2024-02-10 and the layer's `periodEnd` is 2023-12-31
- **THEN** the category's line says "Cobertura incompleta" with a gap of 2 months

#### Scenario: One day after the coverage

- **WHEN** a farm produced on 2024-01-01 and the layer's `periodEnd` is 2023-12-31
- **THEN** the category's line says "Cobertura incompleta" with a gap of 1 month

#### Scenario: Production within the coverage

- **WHEN** a farm produced on 2023-12-31 or earlier and every layer's `periodEnd` is 2023-12-31
- **THEN** the sheet has no coverage line

#### Scenario: Coverage not reported

- **WHEN** a temporal category's layers all have `periodEnd` null
- **THEN** the category's card has one line saying their coverage was not reported by the source and can't be compared, and shows no gap

#### Scenario: A non-temporal layer

- **WHEN** the report includes a layer of a non-temporal category, such as protected areas
- **THEN** its category's card adds no coverage line, whatever its `periodEnd`

#### Scenario: The category's result is unchanged

- **WHEN** a farm's deforestation layers have no loss and their coverage is incomplete
- **THEN** the layers and the category keep their "ok" label, and the count of categories without findings is the same as without the line

#### Scenario: A farm without a production date

- **WHEN** a farm's `productionPeriod` is null, and Deforestación's GFW has `periodEnd` 2023-12-31 and IDEAM `periodEnd` null
- **THEN** the Deforestación card of its sheet has no coverage line

#### Scenario: The production date kept out of the report

- **WHEN** the country's `productionDate` is not in the report and a farm produced until 2025-06-15, and GFW has `periodEnd` 2023-12-31
- **THEN** the sheet has no coverage line

#### Scenario: The end date kept out of the report

- **WHEN** the country's `productionDateEnd` is not in the report, a farm's production period is 2023-06-01 to 2024-02-10, and the layer's `periodEnd` is 2023-12-31
- **THEN** the sheet has no coverage line, since the printed day, 1 jun 2023, is within the coverage

#### Scenario: The map page

- **WHEN** a farm produced until 2025-06-15 and GFW has `periodEnd` 2023-12-31
- **THEN** GFW's map page for that farm has no coverage line

### Requirement: The report follows the country's upload fields

The report SHALL print the farm data that the selected country's upload fields (`GET /fields`) put in the report. A field is in the report when it is enabled and its `inReport` is true.

- **Core data:** ID, producer with its producer ID, country and area SHALL always be on the sheet, with today's cells, order, labels and formats.
- **Crop, production and production date:** each SHALL be on the sheet, in today's cell, order, label and format, only when its field (`cropType`, `production`, `productionDate`) is in the report. A farm without a value SHALL print "N/D" / "N/A" in that cell, never 0 and never an empty cell. `productionDateEnd` out of the report SHALL print the period's start day only (see "The farm sheet shows the production date that was uploaded").
- **Region:**
  - When `region` is in the report, the sheet's place cell SHALL read "País / <region label>" / "Country / <region label>", with the farm's country and region, or the country alone when the farm has no region.
  - Otherwise it SHALL read "País" / "Country" with the country alone.
  - The country alert, when there is one, SHALL stay under it.
- **Documents** (a core field, always in the report):
  - When the farm has at least one document, the sheet SHALL show the Documentation block as before.
  - When the farm has no document, the sheet SHALL have no Documentation block, and no sheet SHALL print "No disponible" / "Not available".
- **Association** SHALL only be on the cover, as that requirement says.
- **Custom fields:**
  - Each custom field in the report for which the farm has a value SHALL be one item of the sheet's data, after the area, in the order of the country's fields, under its label in the report's language.
  - A field the farm left empty SHALL NOT be printed.
  - A value SHALL be printed by the field's type:
    - `number` as the production quantity is (`formatDeclaredNumber`);
    - `date` as every date of the report ("d MMM yyyy");
    - `link` as its URL, exactly as uploaded, a link only when the report shows links;
    - `text` as uploaded.
- **Labels:** region's and association's label SHALL be the country's label in the report's language. When that label is the upload template's own header for the field (as in the default configuration), the report SHALL print its own name for it ("Región", "Asociación" / "Region", "Association").
- **Default:** without fields, and with the default configuration, every page SHALL be identical to the report before per-country fields, except for the rules this requirement and the other requirements of this capability state on their own (the Documentation block of a farm without documents).

#### Scenario: A custom field with a value

- **WHEN** CO has the custom text field "Certificación RFA" in the report, and a Spanish report has farm F01 with `{"rfa": "RA-2291"}` and farm F02 without it
- **THEN** F01's sheet shows "Certificación RFA" with "RA-2291" after "Superficie total", and F02's sheet has no "Certificación RFA"

#### Scenario: A custom field kept out of the report

- **WHEN** the same field has `inReport: false`
- **THEN** no sheet shows "Certificación RFA"

#### Scenario: Values by type

- **WHEN** a farm has a number field `peso` of `1234.5`, a date field `cosecha` of `2024-03-15` and a link field `cert` of `https://example.org/c.pdf`, in a Spanish report with links
- **THEN** its sheet shows "1.234,5", "15 mar 2024" and `https://example.org/c.pdf` as a link to that URL; in the preview, which shows no links, the URL is plain text

#### Scenario: Region disabled

- **WHEN** CO's `region` field is disabled, in a Spanish report
- **THEN** the sheet's place cell reads "País" with "Colombia", and no sheet shows "País / Región"

#### Scenario: Documents disabled

- **WHEN** CO's `documents` field is stored as disabled or not in the report, and a farm has a document
- **THEN** its sheet still shows the "Documentación" block, and no sheet shows "No disponible"

#### Scenario: Stored flags can't hide the documents

- **WHEN** CO's `fields.json` stores `documents` with `in_report: false` and a farm has a document
- **THEN** its sheet shows the "Documentación" block

#### Scenario: Crop and production kept out of the report

- **WHEN** CO's `cropType` and `production` are not in the report, in Spanish
- **THEN** no sheet has a "Tipo de cultivo" or "Producción" cell

#### Scenario: A crop type that wasn't declared

- **WHEN** `cropType` and `production` are in the report and a farm's `cropType`, `production` and `productionQuantityUnit` are null, in Spanish
- **THEN** its sheet reads "N/D" under "Tipo de cultivo" and under "Producción"

#### Scenario: A farm without documents

- **WHEN** farm F01 has two documents and farm F02 has none
- **THEN** F01's sheet shows the "Documentación" block with its two documents, and F02's sheet has no "Documentación" block and no "No disponible"

#### Scenario: A country's own region label

- **WHEN** CO labels `region` "Departamento" / "Department"
- **THEN** the Spanish sheet's place cell reads "País / Departamento" and the English one "Country / Department"

#### Scenario: Default configuration in English

- **WHEN** an English report is generated with the default configuration, whose association label is the template header "Cooperative", for a farm with an association
- **THEN** the cover reads "ASSOCIATION", and every page reads as the report without fields

#### Scenario: The ten EUDR cases

- **WHEN** the ten regression farms are reported without fields
- **THEN** `reportAcceptance.test.tsx` passes, with every case keeping its meaning

### Requirement: The report opens with a summary

A report of two or more polygons SHALL have a summary page right after the cover, before the
first farm sheet. A report of one polygon SHALL NOT have it, and neither SHALL any PDF of a ZIP
of one PDF per polygon. The summary page SHALL have the page header and footer of every page
after the cover, and SHALL show:

- **Counts:** the number of polygons analysed (the polygons in the report) and how many are:
  - "Con observaciones" / "With findings": at least one category with findings;
  - "Sin observaciones" / "Without findings": every category without findings;
  - "Sin dato o no evaluables" / "No data or not assessable": no category with findings and at
    least one category "Sin dato" or "No evaluable".
  The three SHALL add up to the polygons analysed, and the page SHALL print what each means.
  A category's result for a polygon SHALL be the one its sheet's category card shows.
- **Total production**, only when the country's `production` is in the report: one total per unit, never converted between units, joined by " · "
  ("12.400 kg · 3 t"). Units that differ only in case or surrounding spaces SHALL be one unit,
  printed as first spelled. A polygon whose production is not a positive number SHALL NOT be
  added, and the page SHALL say how many polygons have no declared production. With no declared
  production at all, the total SHALL read "N/D" / "N/A". Sums SHALL be exact to the declared
  decimals (0,1 + 0,2 reads "0,3").
- **Coverage, once for the report**, only when the country's `productionDate` is in the report
  and at least one polygon has a production period: for each temporal category, one line per
  coverage end of its layers that at least one polygon's production period, as its sheet prints
  it, ends after (a polygon without a production period SHALL count neither as after nor as
  within), naming the layers ("las
  N capas" / "all N layers" when they are every layer of the category, otherwise their short
  labels), the coverage end and how many of the polygons produced after it; and one line naming
  the layers whose coverage the source doesn't report. A category with nothing to say SHALL add
  no line.
- **A table with one row per polygon,** in the report's order: its ID, its producer, its
  production with its unit ("N/D" when not declared; the column SHALL NOT exist when the
  country's `production` is not in the report, and the category columns SHALL share its width),
  and one column per category of the report
  (in the order of `GET /categories`, a layer of an unknown category last) with the polygon's
  result label in that category: the category's `ok` or `flagged` label, "Sin dato", or "No
  evaluable".

The summary SHALL NOT print justifications, and SHALL NOT have a per-polygon verdict column.

#### Scenario: The ten regression farms

- **WHEN** the nine analysed regression farms are reported in Spanish, with GFW, TMF and IDEAM, or with GFW and TMF only
- **THEN** page 2 is the summary, with 9 polygons analysed, 4 "Con observaciones" (F01, F02, F04, F08), 3 "Sin observaciones" (F03, F05, F06) and 2 "Sin dato o no evaluables" (F07, F09), and F10 is not in it

#### Scenario: One row per polygon

- **WHEN** the same report is generated with GFW and TMF only
- **THEN** the summary's row of F07 reads "NO EVALUABLE" and the row of F09 reads "SIN DATO" under Deforestación, as their sheets do

#### Scenario: One polygon

- **WHEN** the report has one polygon
- **THEN** it has no summary page: its page 2 is the farm sheet

#### Scenario: Production in several units

- **WHEN** the polygons declare 12000 kg, 400 KG and 3 t, and a fourth declares 0
- **THEN** the total production reads "12.400 kg · 3 t" and the page says that 1 polygon has no declared production

#### Scenario: Exact sums

- **WHEN** two polygons declare 0.1 kg and 0.2 kg, in Spanish
- **THEN** the total production reads "0,3 kg"

#### Scenario: Coverage said once

- **WHEN** two polygons produced until 2025-06-15 and one until 2023-06-30, and GFW and TMF, the
  only Deforestación layers, have `periodEnd` 2023-12-31
- **THEN** the summary has one "cobertura incompleta" line for Deforestación, with "las 2 capas", "31 dic 2023" and "2 de 3 polígonos"

#### Scenario: Production kept out of the report

- **WHEN** the country's `production` is not in the report
- **THEN** the summary has no "Producción total" block and its table has no production column

#### Scenario: No polygon with a production date

- **WHEN** no polygon of the report has a production period, and Deforestación's IDEAM has `periodEnd` null
- **THEN** the summary has no coverage line

#### Scenario: Some polygons without a production date

- **WHEN** two polygons produced until 2025-06-15, a third has no production period, and GFW and TMF, the only Deforestación layers, have `periodEnd` 2023-12-31
- **THEN** the summary's "cobertura incompleta" line says "2 de 3 polígonos"

#### Scenario: Results that could not be computed

- **WHEN** every result of a polygon is `null`
- **THEN** it counts among "Sin dato o no evaluables", its row reads "SIN DATO" in every category, and no count or total uses its values
