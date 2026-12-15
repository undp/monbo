## ADDED Requirements

### Requirement: The report writes numbers and dates one way

Every number the report prints SHALL use the report's language: in Spanish a decimal comma and "."
between thousands ("1.960,5"), in English a decimal point and "," between thousands ("1,960.5").
A farm's production quantity SHALL keep every decimal it was uploaded with, never rounded. Every
calendar day the report prints SHALL read "d MMM yyyy", with the month abbreviated in the report's
language ("15 ene 2025" / "15 Jan 2025"); the analysis date SHALL add its time and UTC offset
("1 dic 2026, 14:32 (UTC-05:00)"). Coverage periods SHALL stay years ("2021–2023"). The Excel and
GeoJSON exports are not the report: they SHALL keep their values as they are (ISO days, raw
numbers).

#### Scenario: Production in Spanish

- **WHEN** a farm's production is 960.5 kg and the report is in Spanish
- **THEN** its sheet reads "960,5 kg"

#### Scenario: Production in English with thousands

- **WHEN** a farm's production is 1960.25 kg and the report is in English
- **THEN** its sheet reads "1,960.25 kg", and the Spanish report reads "1.960,25 kg"

#### Scenario: Every date of a Spanish report

- **WHEN** a Spanish report has a farm produced on 2025-02-14, a layer released on 2024-04-15, and an analysis run on 2026-12-02 at 09:05 in Bogotá
- **THEN** it prints "14 feb 2025", "15 abr 2024" and "2 dic 2026, 09:05 (UTC-05:00)", and no date as "14-02-2025" or "de diciembre de"

#### Scenario: The exports keep their values

- **WHEN** the same farm is exported to Excel
- **THEN** its production date is still "2025-02-14" and its quantity 960.5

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
- **THEN** the cover's top right reads "ANÁLISIS N° 3f0c…", its data row shows "1 dic 2026, 14:32 (UTC-05:00)" under "FECHA DEL ANÁLISIS" and "2.1.0" under "VERSIÓN DE MONBO", and not the next day's date

#### Scenario: English cover

- **WHEN** the same report is generated in English
- **THEN** the top right reads "ANALYSIS NO. 3f0c…", the cover shows the "UNDP" logo, the image caption reads "Illustrative image · not the analysed polygons", and the analysis date reads "1 Dec 2026, 14:32 (UTC-05:00)"

### Requirement: Scope and limits per layer

The report SHALL include, for every selected layer, a page with its category, its attributes (coverage, source, resolution, coverage period, content date, update frequency, dataset version, dataset release date, references) and its considerations, in the report's language. The dataset version and release date SHALL come from the layer's `datasetVersion` and `datasetReleaseDate`; a `null` value SHALL read "No informada por la fuente" / "Not reported by the source", never "N/D". The release date SHALL be printed as every date of the report ("d MMM yyyy"). The page SHALL NOT print the layer's `publishDate`. A layer SHALL have its page even when every result for it is `null`.

#### Scenario: Layer with no results

- **WHEN** every farm's result for a selected layer is `null`
- **THEN** the report still includes that layer's scope and limits page

#### Scenario: GFW with a version and no release date

- **WHEN** the report includes GFW with `datasetVersion` "GFC-2023-v1.11" and `datasetReleaseDate` `null`
- **THEN** its scope page shows "Versión del dataset: GFC-2023-v1.11" and "Fecha de publicación del dataset: No informada por la fuente", and no "Fecha de publicación: N/D"

#### Scenario: Release date known

- **WHEN** a layer's `datasetReleaseDate` is "2024-04-15"
- **THEN** its scope page shows "Fecha de publicación del dataset: 15 abr 2024" in Spanish and "Dataset release date: 15 Apr 2024" in English

#### Scenario: Coverage period on the scope page

- **WHEN** the report includes GFW with `periodStart` "2021-01-01" and `periodEnd` "2023-12-31", in Spanish
- **THEN** its scope page shows the row "Período de cobertura" with "2021–2023", between "Resolución" and the content date

### Requirement: The farm sheet shows the production date that was uploaded

The farm sheet SHALL show the farm's production period (`productionPeriod` from `/farms/parse`) as the calendar days the user uploaded, whatever the browser's time zone. Each day is a `yyyy-mm-dd` value and SHALL be read as that day, never as UTC midnight. A day SHALL be printed "d MMM yyyy" with the month abbreviated in the report's language ("15 ene 2025" in Spanish, "15 Jan 2025" in English). A single date (`start` equal to `end`) SHALL be printed as one day. A range SHALL be printed as "<start> a <end>" in Spanish and "<start> to <end>" in English, under the same label.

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

#### Scenario: A date that cannot be read

- **WHEN** a farm's production date is the text `31/02/2025`, which is not a day
- **THEN** `/farms/parse` rejects the farm with a validation error, so no farm sheet is built with an unreadable date

### Requirement: A layer's coverage is compared with the production period

On a farm's sheet and on its map pages, each layer whose category is temporal SHALL compare the
layer's coverage end (`periodEnd`) with the last day of the farm's production period
(`productionPeriod.end`, which equals the start for a single date). Both are `yyyy-mm-dd` days and
SHALL be compared as days, whatever the browser's time zone.

- When the production period ends after the coverage end, the layer's row SHALL add a line that
  starts "Cobertura incompleta" ("Incomplete coverage" in English) and gives the coverage end, the
  production end and the gap in months. The gap SHALL be the number of calendar months from the
  coverage end's month to the production end's month, and at least 1. Both days SHALL be printed as
  every date of the report ("d MMM yyyy").
- When the layer's `periodEnd` is null, the row SHALL add a line saying the layer's coverage was not
  reported by its source, so it can't be compared with the production date. It SHALL NOT print a gap.
- When the production period ends on or before the coverage end, the row SHALL add nothing.
- A layer of a non-temporal category, or of an unknown category, SHALL add nothing.

The line SHALL NOT change the layer's result, its chip, its category's verdict or the count of
categories without findings.

#### Scenario: Production after the coverage

- **WHEN** a farm produced until 2025-06-15 and GFW and TMF have `periodEnd` 2023-12-31, in Spanish
- **THEN** the rows of GFW and TMF on its sheet each say "Cobertura incompleta", "31 dic 2023", "15 jun 2025" and "18 meses"

#### Scenario: In English

- **WHEN** the same report is in English
- **THEN** each row says "Incomplete coverage", "31 Dec 2023", "15 Jun 2025" and "18 months"

#### Scenario: A range that ends after the coverage

- **WHEN** a farm's production period is 2023-06-01 to 2024-02-10 and the layer's `periodEnd` is 2023-12-31
- **THEN** the row says "Cobertura incompleta" with a gap of 2 months

#### Scenario: One day after the coverage

- **WHEN** a farm produced on 2024-01-01 and the layer's `periodEnd` is 2023-12-31
- **THEN** the row says "Cobertura incompleta" with a gap of 1 month

#### Scenario: Production within the coverage

- **WHEN** a farm produced on 2023-12-31 or earlier and the layer's `periodEnd` is 2023-12-31
- **THEN** the row adds no coverage line

#### Scenario: Coverage not reported

- **WHEN** a temporal layer has `periodEnd` null
- **THEN** its row says the coverage was not reported by the source and can't be compared, and shows no gap

#### Scenario: A non-temporal layer

- **WHEN** the report includes a layer of a non-temporal category, such as protected areas
- **THEN** its row adds no coverage line, whatever its `periodEnd`

#### Scenario: The verdict is unchanged

- **WHEN** a farm's deforestation layers have no loss and their coverage is incomplete
- **THEN** the layers and the category keep their "ok" label, and the count of categories without findings is the same as without the line

#### Scenario: The map page

- **WHEN** a farm produced until 2025-06-15 and GFW has `periodEnd` 2023-12-31
- **THEN** GFW's map page for that farm shows the same "Cobertura incompleta" line under the layer's result
