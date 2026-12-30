# category-report Specification

## Purpose
TBD - created by archiving change report-by-category. Update Purpose after archive.
## Requirements
### Requirement: Results are classified with the layer's category

The report and the exports SHALL classify each farm's result for a layer with the rule of the layer's category (its polarity and its resolved threshold from `GET /categories`), through the web's one classification function. The text of a result SHALL be the category's `resultLabels.ok` or `resultLabels.flagged` in the report's language, and "Sin dato" / "No data" when the result is `unknown`. The percentage shown in the report SHALL be the share of the farm inside the layer (`value`) whatever the result, named "Hallazgo" / "Finding" for an `avoid` category and "Dentro de la capa" / "Inside the layer" for a `required` one. A share inside below 100 % SHALL never read "100%". A layer whose category is not among the country's categories SHALL have every result shown as "Sin dato" / "No data", never classified with another category's rule.

#### Scenario: Required category

- **WHEN** a farm's result for an agricultural-frontier layer (`required`, threshold 5) is `0.82`
- **THEN** it is shown as "Dentro de la capa 82%" with the category's flagged label

#### Scenario: Fully inside a required layer

- **WHEN** a farm's result for the same layer is `1`
- **THEN** the farm sheet and the map page show "Dentro de la capa 100%" with the category's ok label, and no "Hallazgo 0%"

#### Scenario: Avoid category under its threshold

- **WHEN** a farm's result for a deforestation layer (`avoid`, threshold 2) is `0.01`
- **THEN** it is shown with the category's ok label and a finding of 1 %

#### Scenario: Unknown category

- **WHEN** a selected layer's `categoryId` is not in the country's categories
- **THEN** its results are shown as "No data", and no ok or flagged label is printed for them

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

### Requirement: One sheet per farm grouped by category

For each selected farm, the report SHALL include a sheet with the farm's data (ID, producer, crop, production, production date, country and region, area, then the country's custom upload fields in the report), its GeoJSON link and its documents, followed by its results grouped by category in the order of `GET /categories`. The region and the documents SHALL show only as the country's upload fields allow (see "The report follows the country's upload fields"). Each category SHALL show its name, its colour and its overall class: `flagged` when any of its layers is flagged, otherwise `ok` when any of its layers is ok, otherwise `unknown` (see `result-classification`, "A farm's class in a category"). Under it, each selected layer of that category SHALL be one row with the layer's name and period, the finding percentage and the result label. A farm SHALL have its sheet even when all its results are `null`.

#### Scenario: A null result

- **WHEN** a farm's result for one layer is `null`, another layer of the same category is `ok` and none is flagged
- **THEN** its sheet lists the null layer with "Sin dato" and no percentage, and the category shows its ok label

#### Scenario: Every result of a category null

- **WHEN** every result of a farm in a category is `null`
- **THEN** the category shows "Sin dato"

#### Scenario: Every result null

- **WHEN** every result of a farm is `null`
- **THEN** the report still includes that farm's sheet, with every layer as "Sin dato"

#### Scenario: Category summary

- **WHEN** a farm has no findings in two of three categories
- **THEN** its sheet says "2 de 3 categorías sin observaciones"

### Requirement: Map pages per layer with a result

After each farm's sheet, the report SHALL include one map page per selected layer for which the farm has a result, titled with the layer's category and name and the result label, with the map image generated by the API. A layer whose result is `null` SHALL have no map page. The caption about satellite imagery SHALL appear only when the map has the satellite background, and SHALL then also say that the background image comes from Google Maps and that its capture date is not available.

#### Scenario: Without satellite background

- **WHEN** the report has more farms than the satellite limit, so its maps use the solid background
- **THEN** no map page mentions satellite imagery

#### Scenario: With satellite background

- **WHEN** the maps include the satellite background
- **THEN** each map page shows the satellite imagery caption under its map, naming Google Maps as its source and saying that its capture date is not available

### Requirement: Generic methodology page

The report SHALL include one methodology page that explains, without naming deforestation as the only analysis: the formula (share of the polygon's area that coincides with the layer), what the finding is for an `avoid` and a `required` category, that for a `required` category the report shows the share inside the layer, that a result has findings when the finding is above the category's threshold, that "No data" means the result of a layer could not be computed, and how a category takes its result from its layers: a layer with no data never counts as without findings by itself, but a category without findings counts as without findings when at least one of its layers has a result, and stays "No data" only when none does. It SHALL list each category of the selected layers with its description, polarity reading, threshold and both result labels, and each selected layer with its category, source, period and resolution (its coverage is on its scope and limits page).

#### Scenario: Required category explained

- **WHEN** the report includes an agricultural-frontier category
- **THEN** the methodology page says that for it the finding is the share of the polygon outside the layer and that the report shows the share inside it, and shows its threshold and its two labels

#### Scenario: The category rule is stated

- **WHEN** a user reads the methodology page in Spanish or English
- **THEN** it states that a category without findings is without findings when at least one of its layers has a result, and "No data" only when none does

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

### Requirement: Per-farm reports and large reports keep the same content

Each PDF in the ZIP of separated reports SHALL contain the same sections as the complete report, for its one farm, without the summary page (the ZIP carries it as its own file, see "The ZIP of one PDF per polygon carries the summary"). The large-report rule SHALL count the farm sheets as well as the map pages (see `report-generation`).

#### Scenario: ZIP

- **WHEN** the user downloads the separated reports for 3 farms
- **THEN** each farm's PDF has the cover, that farm's sheet and map pages, the methodology and the scope and limits pages, and the ZIP also has the summary file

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

### Requirement: The report leaves the risk conclusion to the operator

The methodology page SHALL include, in its "Hallazgo y umbral" / "Finding and threshold" section, a fixed paragraph, in every report and whatever its results, stating that the report gives a technical finding about what the layers detected in their period, that it does not conclude that a farm's risk is negligible, and that this conclusion belongs to the operator in their due diligence. The report SHALL NOT have a "Veredicto de la parcela" / "Plot verdict" section or card.

#### Scenario: Operator paragraph

- **WHEN** a report is generated, in Spanish or English, for farms that are all without loss
- **THEN** its methodology page contains the operator paragraph, and no page reads "Veredicto de la parcela" / "Plot verdict"

### Requirement: A layer's coverage is compared with the production period

On a farm's sheet, each layer whose category is temporal SHALL compare the layer's coverage end
(`periodEnd`) with the last day of the farm's production period as the sheet prints it: the
period's `end` (which equals the start for a single date). The farm's real `end` SHALL be used
even when the country's `productionDateEnd` is not in the report: that field only decides what
the sheet prints, never what is compared. Both are `yyyy-mm-dd` days and SHALL be compared as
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
- **THEN** the sheet prints the "Cobertura incompleta" line, since the farm's real end, 2024-02-10, is after the coverage; the production date cell still reads only `1 jun 2023`

#### Scenario: The map page

- **WHEN** a farm produced until 2025-06-15 and GFW has `periodEnd` 2023-12-31
- **THEN** GFW's map page for that farm has no coverage line

### Requirement: The report marks a farm smaller than a pixel as not assessable

The report SHALL classify each farm's result for a layer with the farm's area and the layer's pixel size (see `result-classification`, "A farm smaller than one pixel is not assessable"). For a not-assessable layer, the farm sheet and the layer's map page SHALL show the chip "No evaluable a N m" / "Not assessable at N m" with the colours of a result without data, and no finding; the farm sheet SHALL add under that layer a note suggesting verification with higher-resolution imagery, and SHALL write the pixel size in the chip and in the note with the same number format.

A category card on the farm sheet SHALL read "No evaluable" / "Not assessable" as its chip, with the colours of a result without data, only when none of its layers has a result and every one of them is not assessable; when one of its layers is `ok` and none is flagged, it reads the category's `ok` label, and otherwise it keeps "Sin dato" for a category without data. A not-assessable layer's own row still reads "No evaluable a N m".

The farm sheet SHALL print a farm's area in m² up to 5 000 m² and in hectares above, so a 40 m² farm never reads "0,00 ha". The methodology page SHALL explain in one paragraph when a farm is not assessable and that it counts as missing data, never as without loss.

#### Scenario: F07

- **WHEN** a 40 m² farm has results of `0` on GFW and TMF (30 m, temporal, both of Deforestación), with threshold 0
- **THEN** its sheet shows "NO EVALUABLE A 30 M" for both layers, each with its verification note, its area as "40 m²", the Deforestación card's chip reads "NO EVALUABLE", and nothing on the sheet reads "Sin pérdida detectada"

#### Scenario: A finer layer next to a coarse one

- **WHEN** a 400 m² farm has `0` on GFW (30 m) and `0` on a 10 m layer of the same category
- **THEN** GFW reads "No evaluable a 30 m", the 10 m layer reads its category's `ok` label, and the category's chip reads its `ok` label, such as "SIN PÉRDIDA DETECTADA"

#### Scenario: Flagged and not assessable

- **WHEN** a 400 m² farm has `0` on GFW (30 m) and `0.2` on a 10 m layer of the same category, with threshold 0
- **THEN** the category's chip reads "REQUIERE VERIFICACIÓN" and GFW's row still reads "No evaluable a 30 m"

#### Scenario: Missing data and not assessable

- **WHEN** a 40 m² farm has `null` on TMF and `0` on GFW (30 m), both of Deforestación
- **THEN** the category's chip reads "SIN DATO", TMF reads "Sin dato" and GFW "No evaluable a 30 m"

#### Scenario: One pixel or more

- **WHEN** a 900 m² farm has `0` on GFW and TMF (30 m)
- **THEN** the category's chip reads "SIN PÉRDIDA DETECTADA" and no layer reads "No evaluable"

#### Scenario: English

- **WHEN** the F07 report is generated in English
- **THEN** its layers read "NOT ASSESSABLE AT 30 M" and its Deforestation card's chip "NOT ASSESSABLE"

#### Scenario: A pixel size with thousands

- **WHEN** a farm of 6,7 ha has `0` on a temporal layer whose pixel is 10 000 m, and the report is in Spanish
- **THEN** the layer's chip and its row note write the size the same way: "No evaluable a 10.000 m" and "(10.000 × 10.000 m)"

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

### Requirement: A farm's pages are titled with its ID

The farm sheet and each of the farm's map pages SHALL be titled "Polígono <ID>" in Spanish and
"Polygon <ID>" in English, with the farm's ID as uploaded and no "n°" or "no." before it.

#### Scenario: Sheet and map titles

- **WHEN** a Spanish report includes farm QA-G-101 with a result on GFW
- **THEN** its sheet and its GFW map page are titled "Polígono QA-G-101", and no page reads "n°QA-G-101"

#### Scenario: In English

- **WHEN** the same report is in English
- **THEN** both pages are titled "Polygon QA-G-101"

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

### Requirement: The ZIP of one PDF per polygon carries the summary

A ZIP of one PDF per polygon (the separated download and a large report's ZIP) of two or more
polygons SHALL also contain a PDF with only the summary page, named "00-resumen.pdf" in a
Spanish report and "00-summary.pdf" in an English one, with the PDF properties of the report
(see "The PDF's properties name its analysis" in `report-generation`). Its summary SHALL be the
one the complete report of the same choice would print.

#### Scenario: Separated download

- **WHEN** the user downloads 3 polygons as one PDF per polygon, in Spanish
- **THEN** the ZIP has `00-resumen.pdf` and the 3 polygons' PDFs, and none of those 3 has a summary page

#### Scenario: In English

- **WHEN** the same ZIP is downloaded in English
- **THEN** its summary file is `00-summary.pdf`

### Requirement: The farm sheet shows the polygon's justification

When a farm has a justification (see `territorial-analysis`, "A polygon's result can carry a
justification"), its sheet SHALL show, after its results by category, a card titled "Justificación"
("Justification" in English) with the justification exactly as stored, keeping its line breaks. The card SHALL
NOT be split across pages. A farm without a justification SHALL show no such card. The justification SHALL NOT
change the farm's results, its category classes or the "N de M categorías sin observaciones"
line. The complete report, each per-farm report and each PDF of a large report's ZIP SHALL show
the same justification on the farm's sheet.

#### Scenario: A farm with a justification

- **WHEN** CO-0002 has the justification "Renovación del cafetal en 2022.\nActa adjunta." and the report
  is downloaded in Spanish
- **THEN** CO-0002's sheet shows, after its categories, "Justificación" and the two lines
  "Renovación del cafetal en 2022." and "Acta adjunta."

#### Scenario: English report

- **WHEN** the same report is downloaded in English
- **THEN** the card is titled "Justification" and the text is the same, untranslated

#### Scenario: A farm without a justification

- **WHEN** a farm has no justification
- **THEN** its sheet shows no "Justificación" card

#### Scenario: Per-farm reports

- **WHEN** the report is downloaded as one PDF per farm, or as a large report's ZIP
- **THEN** CO-0002's PDF shows the same card as its sheet in the complete report

#### Scenario: The longest justification

- **WHEN** a farm has a 500-character justification
- **THEN** its sheet prints the whole justification

