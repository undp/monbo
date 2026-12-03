# category-report Specification

## Purpose
TBD - created by archiving change report-by-category. Update Purpose after archive.
## Requirements
### Requirement: Results are classified with the layer's category

The report and the exports SHALL classify each farm's result for a layer with the rule of the layer's category (its polarity and its resolved threshold from `GET /categories`), through the web's one classification function. The text of a result SHALL be the category's `resultLabels.ok` or `resultLabels.flagged` in the report's language, and "Sin dato" / "No data" when the result is `unknown`. The percentage shown SHALL be the finding: `value` for an `avoid` category and `1 − value` for a `required` one. A layer whose category is not among the country's categories SHALL have every result shown as "Sin dato" / "No data", never classified with another category's rule.

#### Scenario: Required category

- **WHEN** a farm's result for an agricultural-frontier layer (`required`, threshold 5) is `0.82`
- **THEN** its finding is 18 % and it is shown with the category's flagged label

#### Scenario: Avoid category under its threshold

- **WHEN** a farm's result for a deforestation layer (`avoid`, threshold 2) is `0.01`
- **THEN** it is shown with the category's ok label and a finding of 1 %

#### Scenario: Unknown category

- **WHEN** a selected layer's `categoryId` is not in the country's categories
- **THEN** its results are shown as "No data", and no ok or flagged label is printed for them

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

### Requirement: One sheet per farm grouped by category

For each selected farm, the report SHALL include a sheet with the farm's data (ID, producer, crop, production, production date, country and region, area), its GeoJSON link and its documents, followed by its results grouped by category in the order of `GET /categories`. Each category SHALL show its name, its colour and its overall class: `flagged` when any of its layers is flagged, otherwise `unknown` when any of its layers is unknown, otherwise `ok`. Under it, each selected layer of that category SHALL be one row with the layer's name and period, the finding percentage and the result label. A farm SHALL have its sheet even when all its results are `null`.

#### Scenario: A null result

- **WHEN** a farm's result for one layer is `null` and the others have values
- **THEN** its sheet lists that layer with "Sin dato" and no percentage, and the category containing it is not shown as without findings unless another layer in it is flagged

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

The report SHALL include one methodology page that explains, without naming deforestation as the only analysis: the formula (share of the polygon's area that coincides with the layer), what the finding is for an `avoid` and a `required` category, that a result has findings when the finding is above the category's threshold, and that "No data" means the result could not be computed. It SHALL list each category of the selected layers with its description, polarity reading, threshold and both result labels, and each selected layer with its category, source, period and resolution (its coverage is on its scope and limits page).

#### Scenario: Required category explained

- **WHEN** the report includes an agricultural-frontier category
- **THEN** the methodology page says that for it the finding is the share of the polygon outside the layer, and shows its threshold and its two labels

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

Each PDF in the ZIP of separated reports SHALL contain the same sections as the complete report, for its one farm. The large-report rule SHALL count the farm sheets as well as the map pages (see `report-generation`).

#### Scenario: ZIP

- **WHEN** the user downloads the separated reports for 3 farms
- **THEN** each PDF has the cover, that farm's sheet and map pages, the methodology and the scope and limits pages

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

### Requirement: The farm sheet shows the farm's verdict

Each farm sheet SHALL show, above its results by category, a "Veredicto de la parcela" / "Plot verdict" card with the farm's verdict (see `result-classification`) as a result chip and one sentence:

- `ok`: "Sin pérdida detectada en <layers>, <period>." / "No loss detected in <layers>, <period>.", where `<layers>` lists the short labels of the layers the verdict read and `<period>` is their coverage period written in the inline form of `coveragePeriod`, which reads inside a sentence ("2021–2023", "desde 2021", "hasta 2023"); when the layers' periods differ, each layer carries its own period and the sentence has no common one; a layer with neither `periodStart` nor `periodEnd` prints "período no informado por la fuente" / "period not reported by the source", never a year, even when it has analysis years or a content date;
- `flagged`: "Requiere verificación", with the layers that are above the threshold;
- `unknown`: "Sin dato", with the layers that could not be computed.

A farm with no verdict SHALL have no verdict card. The sheet SHALL keep its category cards and its "x de n categorías sin observaciones" line.

#### Scenario: No loss in two layers

- **WHEN** a farm's results for GFW and TMF are `0` and `0`, with threshold 0, and both layers cover 2021-01-01 to 2023-12-31
- **THEN** its sheet's verdict reads "SIN PÉRDIDA DETECTADA" and "Sin pérdida detectada en GFW, TMF, 2021–2023."

#### Scenario: Layers disagree

- **WHEN** a farm's results for GFW and TMF are `0.591` and `0.373`, with threshold 0
- **THEN** its sheet's verdict reads "REQUIERE VERIFICACIÓN" and names GFW and TMF

#### Scenario: Missing data

- **WHEN** a farm's result for GFW is `null` and for TMF is `0`
- **THEN** its sheet's verdict reads "SIN DATO" and names GFW

#### Scenario: Different periods

- **WHEN** GFW covers 2021–2023 and TMF 2021–2024, and both results are `0`
- **THEN** the sentence reads "Sin pérdida detectada en GFW 2021–2023, TMF 2021–2024."

#### Scenario: Period not reported

- **WHEN** a layer the verdict reads has neither `periodStart` nor `periodEnd`
- **THEN** the sentence shows "período no informado por la fuente" for it and no invented year

#### Scenario: Partial period

- **WHEN** GFW covers 2021–2023, TMF has `periodStart` 2021-01-01 and no `periodEnd`, and both results are `0`
- **THEN** the sentence reads "Sin pérdida detectada en GFW 2021–2023, TMF desde 2021.", the same period as TMF's row in lower case, since it sits inside the sentence

#### Scenario: English

- **WHEN** the report is generated in English for a farm with no loss
- **THEN** its verdict reads "NO LOSS DETECTED" and "No loss detected in GFW, TMF, 2021–2023."

### Requirement: The report leaves the risk conclusion to the operator

The methodology page SHALL include a fixed paragraph, in every report and whatever its results, stating that the report gives a technical finding about what the layers detected in their period, that it does not conclude that a farm's risk is negligible, and that this conclusion belongs to the operator in their due diligence. It SHALL also state how the farm's verdict is computed: "Requiere verificación" when any layer of a temporal category is above the threshold, even when the layers disagree; "Sin dato" when none is above it and one could not be computed; "Sin pérdida detectada" only when every layer was computed and none is above it.

#### Scenario: Operator paragraph

- **WHEN** a report is generated, in Spanish or English, for farms that are all without loss
- **THEN** its methodology page contains the operator paragraph and the verdict rule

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

### Requirement: The report marks a farm smaller than a pixel as not assessable

The report SHALL classify each farm's result for a layer with the farm's area and the layer's pixel size (see `result-classification`, "A farm smaller than one pixel is not assessable"). For a not-assessable layer, the farm sheet and the layer's map page SHALL show the chip "No evaluable a N m" / "Not assessable at N m" with the colours of a result without data, and no finding; the farm sheet SHALL add under that layer a note suggesting verification with higher-resolution imagery.

The farm's verdict card SHALL:

- read "No evaluable" / "Not assessable" as its chip when no layer is flagged and every layer it reads that is without data is not assessable;
- name, whatever its class, the not-assessable layers grouped by pixel size ("No evaluable a 30 m en GFW, TMF.") and suggest verifying the farm with higher-resolution imagery;
- write the pixel size in its sentence, and in each layer's note, with the same number format as the layer's chip;
- keep naming, in its "Sin dato" sentence, only the layers that could not be computed.

The farm sheet SHALL print a farm's area in m² up to 5 000 m² and in hectares above, so a 40 m² farm never reads "0,00 ha". The methodology page SHALL explain in one paragraph when a farm is not assessable and that it counts as missing data, never as without loss.

#### Scenario: F07

- **WHEN** a 40 m² farm has results of `0` on GFW and TMF (30 m, temporal), with threshold 0
- **THEN** its sheet shows "NO EVALUABLE A 30 M" for both layers and its area as "40 m²", its verdict chip reads "NO EVALUABLE", its sentence reads "No evaluable a 30 m en GFW, TMF." with the suggestion to verify with higher-resolution imagery, and nothing on the sheet reads "Sin pérdida detectada"

#### Scenario: A finer layer next to a coarse one

- **WHEN** a 400 m² farm has `0` on GFW (30 m) and `0` on a 10 m temporal layer
- **THEN** GFW reads "No evaluable a 30 m", the 10 m layer reads its category's `ok` label, and the verdict chip reads "No evaluable"

#### Scenario: Flagged and not assessable

- **WHEN** a 400 m² farm has `0` on GFW (30 m) and `0.2` on a 10 m temporal layer, with threshold 0
- **THEN** the verdict reads "REQUIERE VERIFICACIÓN", names the 10 m layer, and also says "No evaluable a 30 m en GFW."

#### Scenario: Missing data and not assessable

- **WHEN** a 40 m² farm has `null` on TMF and `0` on GFW (30 m)
- **THEN** the verdict chip reads "SIN DATO", its "could not be computed" sentence names TMF only, and it also says "No evaluable a 30 m en GFW."

#### Scenario: One pixel or more

- **WHEN** a 900 m² farm has `0` on GFW and TMF (30 m)
- **THEN** its verdict reads "SIN PÉRDIDA DETECTADA" and no layer reads "No evaluable"

#### Scenario: English

- **WHEN** the F07 report is generated in English
- **THEN** its layers read "NOT ASSESSABLE AT 30 M" and its verdict chip "NOT ASSESSABLE"

#### Scenario: A pixel size with thousands

- **WHEN** a farm of 6,7 ha has `0` on a temporal layer whose pixel is 10 000 m, and the report is in Spanish
- **THEN** the layer's chip, its row note and the verdict sentence all write the size the same way: "No evaluable a 10.000 m", "(10.000 × 10.000 m)" and "No evaluable a 10.000 m en …"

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

