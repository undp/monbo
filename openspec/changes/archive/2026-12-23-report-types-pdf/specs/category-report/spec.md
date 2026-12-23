## MODIFIED Requirements

### Requirement: The cover shows no results

The report's cover SHALL show, across its top, an aerial photo of forest and a river with no polygon, line or mark drawn on it (the flow header's photo, cropped to 2:1), with no caption, and over that photo, at the top left, Monbo's white logo, a separator and UNDP's logo (the "PNUD" logo in Spanish, the "UNDP" one in English). Below the photo, a navy block SHALL open with the analysis ID (see `report-generation`, "Every page of the report names its analysis"), SHALL be titled "Reporte de análisis territorial" / "Territorial analysis report", SHALL list each category of the selected layers with its name, colour and number of selected layers ("This report includes"), and SHALL end in one row of data, each value under its label: the report type the farms were parsed with («Tipo de informe» / "Report type", its name in the report's language; see `report-types`, "Results use the loaded farms' report"), the association, the country of origin, the date and time the analysis ran in the browser's time zone with its UTC offset ("Fecha del análisis" / "Analysis date"), and the Monbo version that `GET /config` reported ("Versión de Monbo" / "Monbo version"). An association or a country that is empty SHALL be left out of the row, and so SHALL the report type while the country's reports are unknown (not loaded, or the farms' report is gone). The association SHALL also be left out when the country's `association` upload field is not in the report (see "The report follows the country's upload fields"). The cover SHALL NOT show any custom upload field. The cover SHALL NOT show the date the PDF was generated, SHALL NOT have a footer, a page number, an index of the report's sections or the number of polygons, and SHALL NOT show any percentage, result class, result label or results box. The cover's photo SHALL be a JPEG of at most 120 KB, since every PDF of a large report's ZIP embeds it.

#### Scenario: CO with three categories

- **WHEN** a report is generated for 4 farms of CO with two deforestation layers, one protected-areas layer and one agricultural-frontier layer
- **THEN** the cover lists "Deforestación · 2 capas", "Áreas protegidas · 1 capa" and "Frontera agrícola · 1 capa", and shows no percentage, result, index or polygon count

#### Scenario: Index

- **WHEN** a report is generated
- **THEN** the cover has no index of the report's sections and no link to any of them

#### Scenario: Analysis run on the cover

- **WHEN** the analysis ran on 2026-12-01 at 14:32 in Bogotá (UTC−05:00) with ID `3f0c…`, `GET /config` reports Monbo `2.1.0`, and the PDF is generated the next day
- **THEN** the navy block's first line reads "ID DE ANÁLISIS 3f0c…", its data row shows "1 dic 2026, 14:32 (UTC-05:00)" under "FECHA DEL ANÁLISIS" and "2.1.0" under "VERSIÓN DE MONBO", and not the next day's date

#### Scenario: English cover

- **WHEN** the same report is generated in English
- **THEN** the navy block's first line reads "ANALYSIS ID 3f0c…", the cover shows the "UNDP" logo, and the analysis date reads "1 Dec 2026, 14:32 (UTC-05:00)"

#### Scenario: No polygons and no caption on the photo

- **WHEN** a report is generated in Spanish or in English
- **THEN** the cover's photo shows no polygon, and the cover reads neither "Imagen referencial" nor "Illustrative image"

#### Scenario: Association disabled

- **WHEN** CO's `association` field is disabled or not in the report, and a farm of the report has an association
- **THEN** the cover shows no association

#### Scenario: Report type on the cover

- **WHEN** the farms were parsed with `organico` («Orgánico» / "Organic") and the user downloads the complete report in Spanish
- **THEN** the cover's row of data starts with «Tipo de informe» and «Orgánico»

#### Scenario: Built-in report on the cover

- **WHEN** the farms were parsed with the built-in report and the report is in English
- **THEN** the cover's row of data starts with "Report type" and "EUDR due diligence"

#### Scenario: Reports unknown

- **WHEN** the country's reports never loaded
- **THEN** the cover has no report type, and the rest of the row is as before
