## ADDED Requirements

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
- **Total production:** one total per unit, never converted between units, joined by " · "
  ("12.400 kg · 3 t"). Units that differ only in case or surrounding spaces SHALL be one unit,
  printed as first spelled. A polygon whose production is not a positive number SHALL NOT be
  added, and the page SHALL say how many polygons have no declared production. With no declared
  production at all, the total SHALL read "N/D" / "N/A". Sums SHALL be exact to the declared
  decimals (0,1 + 0,2 reads "0,3").
- **Coverage, once for the report:** for each temporal category, one line per coverage end of
  its layers that at least one polygon's production period ends after, naming the layers ("las
  N capas" / "all N layers" when they are every layer of the category, otherwise their short
  labels), the coverage end and how many of the polygons produced after it; and one line naming
  the layers whose coverage the source doesn't report. A category with nothing to say SHALL add
  no line.
- **A table with one row per polygon,** in the report's order: its ID, its producer, its
  production with its unit ("N/D" when not declared), and one column per category of the report
  (in the order of `GET /categories`, a layer of an unknown category last) with the polygon's
  result label in that category: the category's `ok` or `flagged` label, "Sin dato", or "No
  evaluable".

The summary SHALL NOT print result comments, and SHALL NOT have a per-polygon verdict column.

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

## MODIFIED Requirements

### Requirement: Per-farm reports and large reports keep the same content

Each PDF in the ZIP of separated reports SHALL contain the same sections as the complete report, for its one farm, without the summary page (the ZIP carries it as its own file, see "The ZIP of one PDF per polygon carries the summary"). The large-report rule SHALL count the farm sheets as well as the map pages (see `report-generation`).

#### Scenario: ZIP

- **WHEN** the user downloads the separated reports for 3 farms
- **THEN** each farm's PDF has the cover, that farm's sheet and map pages, the methodology and the scope and limits pages, and the ZIP also has the summary file
