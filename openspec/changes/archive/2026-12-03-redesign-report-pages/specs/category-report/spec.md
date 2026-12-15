## MODIFIED Requirements

### Requirement: The cover shows no results

The report's cover SHALL show, across its top, the start page's aerial image with the caption "Imagen referencial · no corresponde a los polígonos analizados" / "Illustrative image · not the analysed polygons", and over that image, at the top left, Monbo's white logo, a separator and UNDP's logo (the "PNUD" logo in Spanish, the "UNDP" one in English), and at the top right "ANÁLISIS N° <ID>" / "ANALYSIS NO. <ID>", with the analysis ID printed as it is (lower case). Below the image, a navy block SHALL be titled "Reporte de análisis territorial" / "Territorial analysis report", SHALL list each category of the selected layers with its name, colour and number of selected layers ("This report includes"), and SHALL end in one row of data, each value under its label: the association, the country of origin, the date and time the analysis ran in the browser's time zone with its UTC offset ("Fecha del análisis" / "Analysis date"), and the Monbo version that `GET /config` reported ("Versión de Monbo" / "Monbo version"). An association or a country that is empty SHALL be left out of the row. The cover SHALL NOT show the date the PDF was generated, SHALL NOT have a footer, a page number, an index of the report's sections or the number of polygons, and SHALL NOT show any percentage, result class, result label or results box.

#### Scenario: CO with three categories

- **WHEN** a report is generated for 4 farms of CO with two deforestation layers, one protected-areas layer and one agricultural-frontier layer
- **THEN** the cover lists "Deforestación · 2 capas", "Áreas protegidas · 1 capa" and "Frontera agrícola · 1 capa", and shows no percentage, result, index or polygon count

#### Scenario: Index

- **WHEN** a report is generated
- **THEN** the cover has no index of the report's sections and no link to any of them

#### Scenario: Analysis run on the cover

- **WHEN** the analysis ran on 2026-12-01 at 14:32 in Bogotá (UTC−05:00) with ID `3f0c…`, `GET /config` reports Monbo `2.1.0`, and the PDF is generated the next day
- **THEN** the cover's top right reads "ANÁLISIS N° 3f0c…", its data row shows "01 de diciembre de 2026, 14:32 (UTC-05:00)" under "FECHA DEL ANÁLISIS" and "2.1.0" under "VERSIÓN DE MONBO", and not the next day's date

#### Scenario: English cover

- **WHEN** the same report is generated in English
- **THEN** the top right reads "ANALYSIS NO. 3f0c…", the cover shows the "UNDP" logo, and the image caption reads "Illustrative image · not the analysed polygons"

### Requirement: The report names the countries

The report's cover SHALL show the country of origin by its name in the report's language
("Colombia", "Costa Rica"), and each farm sheet SHALL show its country by name next to its region.
A country code the app doesn't know SHALL be shown as uploaded.

#### Scenario: A Colombian report

- **WHEN** a Spanish report is generated for farms of CO
- **THEN** the cover shows "Colombia" under "PAÍS DE ORIGEN" and each sheet "Colombia / {region}"

#### Scenario: An unknown code

- **WHEN** a farm's country is "XX"
- **THEN** its sheet shows "XX"

## ADDED Requirements

### Requirement: Every page after the cover shows Monbo's and UNDP's logos

Every page of the report after the cover SHALL show, at the top left of the page, Monbo's logo, a
separator and UNDP's logo (the "PNUD" logo in Spanish, the "UNDP" one in English), the same pair as
the app's header. The logos SHALL be drawn above the page's content, never over it, also on a page
a long section wraps onto. The report's images SHALL be PNG or JPEG files served by the web.

#### Scenario: A farm sheet in Spanish

- **WHEN** a Spanish report is generated
- **THEN** every page but the cover shows Monbo's logo and the PNUD logo at its top left, and the page's first line of text starts below them

#### Scenario: A scope page that wraps

- **WHEN** a layer's considerations run onto a second page
- **THEN** that second page also shows the logos, above its first line

### Requirement: The methodology's layers table is not split across pages

The methodology's "Capas utilizadas" / "Layers used" table SHALL be printed whole on one page,
together with its heading: when it doesn't fit in the rest of the page, it SHALL start on the next
page.

#### Scenario: A table near the end of the page

- **WHEN** the categories table leaves less room on the methodology page than the layers table needs
- **THEN** the heading "Capas utilizadas" and every row of the table are printed on the next page
