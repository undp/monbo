## MODIFIED Requirements

### Requirement: The cover shows no results

The report's cover SHALL show, across its top, the start page's aerial image with the caption "Imagen referencial · no corresponde a los polígonos analizados" / "Illustrative image · not the analysed polygons", and over that image, at the top left, Monbo's white logo, a separator and UNDP's logo (the "PNUD" logo in Spanish, the "UNDP" one in English), and at the top right "ANÁLISIS N° <ID>" / "ANALYSIS NO. <ID>", with the analysis ID printed as it is (lower case). Below the image, a navy block SHALL be titled "Reporte de análisis territorial" / "Territorial analysis report", SHALL list each category of the selected layers with its name, colour and number of selected layers ("This report includes"), and SHALL end in one row of data, each value under its label: the association, the country of origin, the date and time the analysis ran in the browser's time zone with its UTC offset ("Fecha del análisis" / "Analysis date"), and the Monbo version that `GET /config` reported ("Versión de Monbo" / "Monbo version"). An association or a country that is empty SHALL be left out of the row. The association SHALL also be left out when the country's `association` upload field is not in the report (see "The report follows the country's upload fields"). The cover SHALL NOT show any custom upload field. The cover SHALL NOT show the date the PDF was generated, SHALL NOT have a footer, a page number, an index of the report's sections or the number of polygons, and SHALL NOT show any percentage, result class, result label or results box.

#### Scenario: CO with three categories

- **WHEN** a report is generated for 4 farms of CO with two deforestation layers, one protected-areas layer and one agricultural-frontier layer
- **THEN** the cover lists "Deforestación · 2 capas", "Áreas protegidas · 1 capa" and "Frontera agrícola · 1 capa", and shows no percentage, result, index or polygon count

#### Scenario: Index

- **WHEN** a report is generated
- **THEN** the cover has no index of the report's sections and no link to any of them

#### Scenario: Analysis run on the cover

- **WHEN** the analysis ran on 2026-12-01 at 14:32 in Bogotá (UTC−05:00) with ID `3f0c…`, `GET /config` reports Monbo `2.1.0`, and the PDF is generated the next day
- **THEN** the cover's top right reads "ANÁLISIS N° 3f0c…", its data row shows "1 dic 2026, 14:32 (UTC-05:00)" under "FECHA DEL ANÁLISIS" and "2.1.0" under "VERSIÓN DE MONBO", and not the next day's date

#### Scenario: English cover

- **WHEN** the same report is generated in English
- **THEN** the top right reads "ANALYSIS NO. 3f0c…", the cover shows the "UNDP" logo, the image caption reads "Illustrative image · not the analysed polygons", and the analysis date reads "1 Dec 2026, 14:32 (UTC-05:00)"

#### Scenario: Association disabled

- **WHEN** CO's `association` field is disabled or not in the report, and a farm of the report has an association
- **THEN** the cover shows no association

### Requirement: One sheet per farm grouped by category

For each selected farm, the report SHALL include a sheet with the farm's data (ID, producer, crop, production, production date, country and region, area, then the country's custom upload fields in the report), its GeoJSON link and its documents, followed by its results grouped by category in the order of `GET /categories`. The region and the documents SHALL show only as the country's upload fields allow (see "The report follows the country's upload fields"). Each category SHALL show its name, its colour and its overall class: `flagged` when any of its layers is flagged, otherwise `unknown` when any of its layers is unknown, otherwise `ok`. Under it, each selected layer of that category SHALL be one row with the layer's name and period, the finding percentage and the result label. A farm SHALL have its sheet even when all its results are `null`.

#### Scenario: A null result

- **WHEN** a farm's result for one layer is `null` and the others have values
- **THEN** its sheet lists that layer with "Sin dato" and no percentage, and the category containing it is not shown as without findings unless another layer in it is flagged

#### Scenario: Every result null

- **WHEN** every result of a farm is `null`
- **THEN** the report still includes that farm's sheet, with every layer as "Sin dato"

#### Scenario: Category summary

- **WHEN** a farm has no findings in two of three categories
- **THEN** its sheet says "2 de 3 categorías sin observaciones"

## ADDED Requirements

### Requirement: The report follows the country's upload fields

The report SHALL print the farm data that the selected country's upload fields (`GET /fields`) put in the report. A field is in the report when it is enabled and its `inReport` is true.

- **Core data:** ID, producer with its producer ID, crop, production with its unit, production date, country and area SHALL always be on the sheet, with today's cells, order, labels and formats.
- **Region:**
  - When `region` is in the report, the sheet's place cell SHALL read "País / <region label>" / "Country / <region label>", with the farm's country and region, or the country alone when the farm has no region.
  - Otherwise it SHALL read "País" / "Country" with the country alone.
  - The country alert, when there is one, SHALL stay under it.
- **Documents:**
  - When `documents` is in the report, the sheet SHALL show the Documentation block as before, with "No disponible" / "Not available" when the farm has no document.
  - Otherwise the sheet SHALL have no Documentation block.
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
- **Default:** without fields, and with the default configuration, every page SHALL be identical to the report before per-country fields.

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

#### Scenario: A country's own region label

- **WHEN** CO labels `region` "Departamento" / "Department"
- **THEN** the Spanish sheet's place cell reads "País / Departamento" and the English one "Country / Department"

#### Scenario: Default configuration in English

- **WHEN** an English report is generated with the default configuration, whose association label is the template header "Cooperative", for a farm with an association
- **THEN** the cover reads "ASSOCIATION", and every page reads as the report without fields

#### Scenario: The ten EUDR cases

- **WHEN** the ten regression farms are reported without fields
- **THEN** `reportAcceptance.test.tsx` passes unchanged
