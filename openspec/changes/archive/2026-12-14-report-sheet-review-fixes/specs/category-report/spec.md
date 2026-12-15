## ADDED Requirements

### Requirement: A farm's pages are titled with its ID

The farm sheet and each of the farm's map pages SHALL be titled "Polígono <ID>" in Spanish and
"Polygon <ID>" in English, with the farm's ID as uploaded and no "n°" or "no." before it.

#### Scenario: Sheet and map titles

- **WHEN** a Spanish report includes farm QA-G-101 with a result on GFW
- **THEN** its sheet and its GFW map page are titled "Polígono QA-G-101", and no page reads "n°QA-G-101"

#### Scenario: In English

- **WHEN** the same report is in English
- **THEN** both pages are titled "Polygon QA-G-101"

## MODIFIED Requirements

### Requirement: A layer's coverage is compared with the production period

On a farm's sheet, each layer whose category is temporal SHALL compare the layer's coverage end
(`periodEnd`) with the last day of the farm's production period (`productionPeriod.end`, which
equals the start for a single date). Both are `yyyy-mm-dd` days and SHALL be compared as days,
whatever the browser's time zone.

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

#### Scenario: The map page

- **WHEN** a farm produced until 2025-06-15 and GFW has `periodEnd` 2023-12-31
- **THEN** GFW's map page for that farm has no coverage line

### Requirement: The report follows the country's upload fields

The report SHALL print the farm data that the selected country's upload fields (`GET /fields`) put in the report. A field is in the report when it is enabled and its `inReport` is true.

- **Core data:** ID, producer with its producer ID, crop, production with its unit, production date, country and area SHALL always be on the sheet, with today's cells, order, labels and formats.
- **Region:**
  - When `region` is in the report, the sheet's place cell SHALL read "País / <region label>" / "Country / <region label>", with the farm's country and region, or the country alone when the farm has no region.
  - Otherwise it SHALL read "País" / "Country" with the country alone.
  - The country alert, when there is one, SHALL stay under it.
- **Documents:**
  - When `documents` is in the report and the farm has at least one document, the sheet SHALL show the Documentation block as before.
  - When the farm has no document, or `documents` is not in the report, the sheet SHALL have no Documentation block, and no sheet SHALL print "No disponible" / "Not available".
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

- **WHEN** CO's `documents` field is not in the report
- **THEN** no sheet has the "Documentación" block nor "No disponible"

#### Scenario: A farm without documents

- **WHEN** `documents` is in the report, farm F01 has two documents and farm F02 has none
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
