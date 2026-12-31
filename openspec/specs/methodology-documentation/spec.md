# methodology-documentation Specification

## Purpose
The web's documentation page, written for the app's users rather than its developers: how farms are uploaded, how they are validated, how their area is measured and how deforestation is calculated, with the deployment's thresholds. It is opened from the header, on every page.
## Requirements
### Requirement: A documentation page explains the methods

The web SHALL serve the methodology page at `/documentation` in Spanish and at `/en/documentation` in English. It SHALL be written for the app's users (producers, cooperatives, exporters, auditors), not for developers. Its eyebrow SHALL read "Metodología" ("Methodology") and its title "Cómo funciona Monbo" ("How Monbo works"); its subtitle SHALL name the layers by country, the calculation, the limits of each source and the farms' upload, validation and area. The page SHALL have seven sections, in this order, each in an element whose `id` is fixed and the same in both languages:

- calculation (`calculation`);
- layer categories (`categories`);
- layers by country (`layers`);
- scope and limits (`limits`);
- farm upload (`upload`);
- polygon validation (`validation`);
- farm area (`area`).

An index SHALL link to the seven anchors: beside the content, and visible while scrolling, on screens 900 px wide or more; above the content on narrower screens. Opening the page with an anchor SHALL scroll to that section with its heading visible below the fixed header, also once the layers by country section has loaded and changed height, unless the user has scrolled meanwhile. The former anchor `#deforestation` SHALL scroll to the calculation section. The page SHALL NOT require an analysis country to be selected.

#### Scenario: Spanish page

- **WHEN** a user opens `/documentation`
- **THEN** the page shows the seven sections in Spanish, in the order calculation, categories, layers, limits, upload, validation, area

#### Scenario: English page

- **WHEN** a user opens `/en/documentation`
- **THEN** the page shows the same seven sections in English, with the same ids

#### Scenario: Direct link to a section

- **WHEN** a user opens `/documentation#layers`
- **THEN** the page scrolls to the layers by country section and its heading is not hidden by the header

#### Scenario: Former deforestation anchor

- **WHEN** a user opens `/documentation#deforestation`
- **THEN** the page scrolls to the calculation section

#### Scenario: Index on a phone

- **WHEN** a user opens `/documentation` on a 390 px wide screen
- **THEN** the index is shown above the content and the page has no horizontal scroll

#### Scenario: No country selected

- **WHEN** a user with no analysis country selected opens `/documentation`
- **THEN** the page is shown and the user is not redirected to the start page

### Requirement: The validation section covers every check

The polygon validation section SHALL explain, in plain language:

- **Invalid geometries:** an empty polygon, a polygon with fewer than 3 distinct points, a self-intersecting polygon, a hole outside its part's boundary, a polygon with holes (TRACES rejects them), parts of the same farm that overlap each other, and a point of more than 4 ha, which must be declared as a polygon.
- **Overlaps between farms:**
  - an overlap's percentage is the area shared by two farms divided by the area of the smaller one;
  - it is reported only when it is above the overlap threshold;
  - it is graded HIGH above 80%, and MEDIUM otherwise;
  - farms that only share an edge or a vertex don't overlap, and neither does a farm inside another's hole;
  - a farm given as a point takes part as a circle built from its declared area, approximately.
- **The result:** a farm with any of these problems is marked as not valid.
- **An optional step:** the validation is a separate module; farms uploaded directly in the deforestation analysis are not checked for overlaps, so a deforestation result does not show that they don't overlap.

The accepted geometry SHALL be explained in the farm upload section, which the validation section links to instead of repeating it.

#### Scenario: Overlap rule stated

- **WHEN** a user reads the validation section
- **THEN** it states that the overlap percentage is measured against the smaller farm, that it is reported above the deployment's overlap threshold, and that it is graded HIGH above 80%

#### Scenario: Invalid geometries listed

- **WHEN** a user reads the validation section
- **THEN** it names each geometry problem that makes a farm invalid, including a polygon with holes, and shows an example image of an overlap, a self-intersection and a polygon with too few points

#### Scenario: Accepted geometry not repeated

- **WHEN** a user reads the validation section
- **THEN** it links to the farm upload section for the accepted formats and geometries, and does not list them again

### Requirement: The area section explains how a farm is measured

The farm area section SHALL explain that:

- a farm's area is measured on the Earth's ellipsoid (WGS84), with no map projection, and is shown in hectares;
- the ellipsoid area adds, for each edge of the farm, the area between that edge and the equator: the same idea as Gauss's area formula, applied to the curved Earth. Gauss's formula itself is not what gives the hectares;
- a hole's area is subtracted, and the areas of a farm's several parts are added;
- a farm given as a point has the area declared for it (see the farm upload section), and is analysed as a circle centred on the point whose radius comes from that area; the circle is drawn in degrees, so it covers somewhat less ground than declared away from the equator, by the same figures as `docs/polygon_area_calculation.md` (1.5% at 10° of latitude, 13% at 30°);
- this area is the one shown in the app and the one overlaps are measured against, and it decides whether a farm can be analysed for deforestation;
- the deforestation percentage does not divide by this area: its numerator and denominator are both measured on the map layer, in the layer's coordinates.

#### Scenario: Holes and parts

- **WHEN** a user reads the area section
- **THEN** it states that holes are subtracted and parts are added

#### Scenario: Farm given as a point

- **WHEN** a user reads the area section
- **THEN** it states that a point farm is treated as a circle built from its declared area, and that the circle's area is an approximation

#### Scenario: Hectares and Gauss's formula told apart

- **WHEN** a user reads the area section
- **THEN** it states that the hectares are measured on the ellipsoid, and that Gauss's formula, explained in the deforestation section, is not what gives them

#### Scenario: Circle figures match the technical document

- **WHEN** a user reads the area section's figures for the point circle
- **THEN** they are 1.5% at 10° of latitude and 13% at 30°, as in `docs/polygon_area_calculation.md`

### Requirement: The page shows the deployment's thresholds

Wherever the page's Markdown mentions the overlap threshold or the deforestation threshold, it SHALL show the values the web loaded from `GET /config`, formatted as a percentage in the page's language with the threshold's own decimal places. The thresholds SHALL NOT be written into the page's text. The Spanish and English content SHALL use the same placeholders, and no placeholder SHALL be left unreplaced in the rendered page, inside a "More detail" block or outside one. A category's own threshold, in the layers by country section, SHALL be the `thresholdPercentage` that `GET /categories` returns, formatted the same way.

#### Scenario: A country's own deforestation threshold

- **WHEN** `GET /config` returns `deforestationThresholdPercentage` 1 and Colombia's "Deforestación" category has `thresholdPercentage` 5
- **THEN** the calculation section doesn't say that "Deforestación" uses 1%, and the Colombia tab shows its threshold as 5%

#### Scenario: Thresholds from the API

- **WHEN** `GET /config` returns `overlapThresholdPercentage` 1 and `deforestationThresholdPercentage` 2, and a user opens `/documentation`
- **THEN** the validation section mentions an overlap threshold of 1% and the calculation section gives 2% as the threshold of a category without its own

#### Scenario: Decimal threshold in English

- **WHEN** `deforestationThresholdPercentage` is 0.5 and a user opens `/en/documentation`
- **THEN** the calculation section shows the fallback threshold as 0.5%

#### Scenario: Threshold of 0

- **WHEN** `overlapThresholdPercentage` is 0
- **THEN** the validation section shows 0% as the threshold, and the sentence remains accurate

#### Scenario: A category's own threshold

- **WHEN** `GET /categories?country=CO` returns a category with `thresholdPercentage` 0.5 and a user opens the Colombia tab in Spanish
- **THEN** that category shows its threshold as 0,5%

#### Scenario: Languages in step

- **WHEN** the unit tests compare the Spanish and English content
- **THEN** both have the same seven sections and use the same placeholders, and every placeholder is a known one

### Requirement: The header links to the documentation

The header SHALL show the "Metodología" link ("Methodology" in English) of its navigation on every page: the start page, the modules, the documentation page and the admin pages. It replaces the former book icon button. Activating it SHALL open the documentation page in the current language. While the documentation page is open, the link SHALL be shown as active (`aria-current="page"`).

#### Scenario: From the start page

- **WHEN** a user on the start page, with no country selected, clicks "Metodología"
- **THEN** `/documentation` opens

#### Scenario: From an admin page in English

- **WHEN** a user on `/en/admin` clicks "Methodology"
- **THEN** `/en/documentation` opens

#### Scenario: Active on the page

- **WHEN** a user is on `/documentation`
- **THEN** the "Metodología" link is marked as the current page

#### Scenario: Switching language on the page

- **WHEN** a user on `/documentation#area` switches the language to English
- **THEN** `/en/documentation` opens, with the content in English

### Requirement: The page and the technical documentation point to each other

Each of these sections SHALL end with a link to its technical document in the repository, on the `dev` branch:

- calculation → `docs/deforestation_calculation.md`;
- upload → the "How farms come in" section of `docs/architecture.md`;
- validation → the polygon-validation section of the API's README;
- area → `docs/polygon_area_calculation.md`.

The layers by country and scope and limits sections SHALL NOT link to a technical document: their content comes from the layers each country publishes. `docs/polygon_area_calculation.md` SHALL contain the technical explanation of the farm area. The repository's technical documents, `docs/architecture.md`'s "How farms come in" included, SHALL name the page's Markdown files as the user-facing version that must be updated along with them.

#### Scenario: Link to the technical detail

- **WHEN** a user reaches the end of the calculation section
- **THEN** a link opens `docs/deforestation_calculation.md` in the repository

#### Scenario: Link from the upload section

- **WHEN** a user reaches the end of the farm upload section
- **THEN** a link opens the "How farms come in" section of `docs/architecture.md` in the repository

#### Scenario: Area document no longer empty

- **WHEN** a developer opens `docs/polygon_area_calculation.md`
- **THEN** it explains how a farm's area is computed (geodesic area on WGS84, holes and parts, point farms)

#### Scenario: Calculation document names the page

- **WHEN** a developer reads `docs/deforestation_calculation.md`
- **THEN** it names `apps/web/src/content/documentation/{es,en}/calculation.md` as the user-facing version to update with it

#### Scenario: Architecture names the upload page

- **WHEN** a developer reads "How farms come in" in `docs/architecture.md`
- **THEN** it names `apps/web/src/content/documentation/{es,en}/upload.md` as the user-facing version to update with it

### Requirement: The upload section explains how farms come in

The farm upload section SHALL explain, in plain language:

- **The four ways to upload farms**, and when each one fits: the Excel template; a geo file with the farms' data; a geo file joined to an Excel by ID; and drawing a farm on the map.
- **Accepted formats:** the Excel template, with coordinates as WKT or GeoJSON in a cell, and geo files in GeoJSON, KML, KMZ or a Shapefile in a `.zip`.
- **Accepted geometry:**
  - polygons and MultiPolygons without holes, and points; a polygon with holes is read, but the validation marks it as a geometry error and it is not analysed;
  - coordinates are longitude and latitude in WGS84 (longitude −180 to 180, latitude −90 to 90);
  - a geo file in another coordinate system is converted to WGS84 when it is read;
  - a Shapefile without its `.prj` file is rejected;
  - lines and other geometries are rejected.
- **A point farm's area:** it is the area declared for it, in the Excel or in the geo file's attributes, and 4 ha when none is given; a point drawn on the map requires its area.
- **Data by country:** the data required depend on the country chosen at the start, outside the "More detail" block.

Its "More detail" SHALL list the accepted attribute names of a geo file and the size limits (20 MB per file, 200 MB uncompressed for a `.zip` or `.kmz`). It SHALL also explain, in a paragraph of its own, that:

- the template and the examples of each method are made for the selected country: its columns, which of them are required (marked «OBLIGATORIO» / "MANDATORY") and any field the country added;
- a country can require region, association or documents, or turn them off, and a turned-off one is not read;
- the "Geo file" panel lists the attribute names accepted for the country, and a field the country added is read by its key or its name;
- the downloads stay off until the country's fields load, and ask to reload the page if they fail;
- a number written as text with one separator followed by exactly three digits (such as "1.200") is rejected, because it can mean 1200 or 1.2, and it should be written without a thousands separator.

The section SHALL NOT repeat the steps that each upload card already shows in the app.

#### Scenario: Choosing a way to upload

- **WHEN** a user with a Shapefile of farms and an Excel with their production data reads the upload section
- **THEN** it tells them to use the geo file joined to an Excel by ID

#### Scenario: Shapefile without .prj

- **WHEN** a user reads the upload section
- **THEN** it states that a Shapefile without its `.prj` file is rejected, because its coordinates can't be placed

#### Scenario: A point farm's area

- **WHEN** a user reads the upload section
- **THEN** it states where a point farm's area comes from in each way to upload, and that it is 4 ha when the Excel or the geo file gives none

#### Scenario: A farm with holes

- **WHEN** a user reads the upload section
- **THEN** it states that a farm with holes is read but marked as a geometry error and not analysed, and does not say that polygons with holes are accepted

#### Scenario: The required data depend on the country

- **WHEN** a user reads the upload section in Spanish or English with every "More detail" block closed
- **THEN** it states that the data required depend on the country, and the Spanish text of the page stays within 1,400 words

#### Scenario: More detail on the country's fields

- **WHEN** a user opens the upload section's "More detail"
- **THEN** it explains that the template, its required columns and the examples are made for the selected country, that a country can require or turn off region, association and documents and add its own fields, and that a text number such as "1.200" is rejected as ambiguous

### Requirement: Each section has a summary and collapsible details

Each section SHALL start, below its heading, with an **"In short"** box ("En resumen" in Spanish) of two or three points. The section's essential rules SHALL be readable with its "More detail" blocks closed. Worked computations, edge cases and exact figures SHALL be in collapsible **"More detail"** blocks ("Más detalle"), closed when the page opens. A user SHALL be able to open and close each block with the mouse and with the keyboard.

The Markdown SHALL mark a summary and a collapsible block with container directives (`:::summary`, `:::details[label]`), with no raw HTML. Both languages SHALL have the same number of summaries and of "More detail" blocks in each section.

With every "More detail" block closed, the Spanish text of the page's Markdown SHALL be at most 1,400 words. The content that comes from the API (categories, layers, considerations) SHALL NOT count toward it.

#### Scenario: Summary first

- **WHEN** a user opens `/documentation#calculation`
- **THEN** the first thing below the section's heading is its "En resumen" box

#### Scenario: Details closed by default

- **WHEN** a user opens `/documentation`
- **THEN** every "Más detalle" block is closed, and clicking one, or focusing it and pressing Enter, opens it

#### Scenario: Languages in step

- **WHEN** the unit tests compare a section's Spanish and English content
- **THEN** both have one summary and the same number of "More detail" blocks

#### Scenario: Unknown directive

- **WHEN** a section's Markdown uses a directive other than `summary` or `details`
- **THEN** a unit test fails

#### Scenario: Word cap

- **WHEN** the unit tests count the words of the Spanish Markdown with every "More detail" block removed
- **THEN** there are at most 1,400

### Requirement: The calculation section explains the percentage

The calculation section SHALL explain, for any layer:

- **The percentage:** the share of the farm's area that coincides with the layer, written as a plain-text formula, `% = superficie de la parcela que coincide con la capa ÷ superficie total de la parcela × 100`, with both areas measured on the layer rather than with the area shown in the app.
- **What a layer is:** a grid of pixels in which each pixel either marks the layer's subject (forest loss, a protected area, the agricultural frontier) or doesn't; its sources, dates and resolution are listed in the layers by country section, linked from here.
- **Partial pixels:** a pixel the farm's boundary cuts counts only by the part inside the farm.
- **How each area is measured**, only in one "More detail" block, not in the body:
  - every piece of a marked pixel inside the farm, and the farm itself, is a polygon given by its corners;
  - its area is computed with Gauss's area formula (the shoelace formula), `A = ½ · | Σ (xᵢ · yᵢ₊₁ − xᵢ₊₁ · yᵢ) |`, in the layer's coordinates;
  - why the formula works: each edge forms a signed triangle with the origin, and what lies outside the polygon cancels out;
  - the 300 m² piece of the worked example, with corners (0, 0), (30, 0), (30, 5) and (0, 15), computed edge by edge, with a diagram of the cut pixel and its coordinates and a diagram of the triangles.
- **A worked example:** a 1 ha farm on 30 m pixels of a deforestation layer, with two marked pixels inside it and a third on its edge, written as the sum of the three areas (900 + 900 + 300 = 2,100 m²) and then as the share of the farm's 10,000 m² (21%). A diagram SHALL show the whole farm on the pixel grid, the two pixels of 900 m² inside it, and the third one with its 300 m² inside the farm filled and its part outside dashed. The diagram SHALL be drawn to scale, show no coordinates and carry only figures and units, so both languages share it.
- **How the percentage becomes a result:** it is read through the layer's category (see the categories section): a farm is flagged when its finding is above its category's threshold, which is the category's own or, when it has none, the deployment's deforestation threshold. The section SHALL NOT state any category's threshold as a number, since each country can set its own; it SHALL point to the layers by country section for them and give only the fallback value.
- **No result:** a farm gets no percentage when its area is 0, when it lies outside the layer, or when the layer can't be read; it is shown as "no data", never as a result without findings. A farm with an empty or invalid polygon, or with holes, is not "no data": it is left out of the analysis and the report lists it with its reason (see the validation section).
- **The limit of the method:** the precision stops at the layer's pixel, since a marked pixel counts as marked as a whole.

#### Scenario: Generic formula

- **WHEN** a user reads the calculation section
- **THEN** it states the percentage as the farm's area that coincides with the layer divided by the farm's total area, without naming deforestation in the formula

#### Scenario: Partial pixel

- **WHEN** a user reads the calculation section
- **THEN** it states that a marked pixel the farm only partly covers adds only the part inside the farm, and it includes the 1 ha example

#### Scenario: Gauss's formula

- **WHEN** a user opens the calculation section's "More detail" on how the area of each piece is measured
- **THEN** it names Gauss's area formula as the way each area of the percentage is measured, writes the formula, and explains why it works

#### Scenario: Gauss's formula worked out

- **WHEN** a user opens the same "More detail" block
- **THEN** it computes the area of the polygon (0, 0), (30, 0), (30, 5), (0, 15) edge by edge, giving ½ · 600 = 300 m², the piece of the third pixel in the 1 ha example

#### Scenario: Farm with no result

- **WHEN** a user reads the calculation section
- **THEN** it lists the cases in which a farm gets no percentage and states that such a farm is "no data", not a result without findings

#### Scenario: An invalid polygon is excluded, not "no data"

- **WHEN** a user reads why a farm has no percentage, in the calculation or the validation section
- **THEN** neither section says that a farm with an invalid geometry is shown as "no data" (N/D): both say it is left out of the analysis and listed in the report with its reason

#### Scenario: The example adds up

- **WHEN** a user reads the worked example in Spanish or English
- **THEN** it shows the diagram of the whole farm and the sum 900 + 900 + 300, and no formula with multiplications inside parentheses

#### Scenario: The diagram is to scale

- **WHEN** the unit tests measure the shapes of the example's diagram, in metres
- **THEN** the farm measures 10,000 m², each whole pixel 900 m² and the piece of the third pixel 300 m²

#### Scenario: Gauss's formula out of the body

- **WHEN** a user reads the calculation section with every "More detail" block closed
- **THEN** neither Gauss's formula nor a diagram with coordinates is shown

### Requirement: The categories section explains how a layer's result is read

The categories section SHALL explain, in plain language:

- each country groups its layers into categories, and each category has a name, an icon, a color, a polarity, a threshold and the texts of its two results;
- **polarity "what to avoid"** (deforestation, protected areas): coinciding with the layer is a finding, so the finding is the percentage;
- **polarity "what is allowed"** (agricultural frontier): falling outside the layer is a finding, so the finding is 100% minus the percentage;
- **the two polarities side by side**, in a table outside the "More detail" blocks: examples of each, what a finding is (the part of the farm inside the layer, or the part outside it) and which percentage is shown (the part inside, in both);
- **an example of "what is allowed"**, below the table: with 80% of a farm inside the agricultural frontier, the page says that 80% is shown, that the finding is the 20% outside, and that with a 0% threshold the farm has findings;
- a farm is **with findings** when its finding is above its category's threshold, and **without findings** otherwise; a category without its own threshold uses the deployment's deforestation threshold;
- a farm with no percentage on a layer is **no data** on it, never without findings by itself; a category takes its result from the layers that have one: with findings if any flags the farm, otherwise without findings if at least one layer has a result, and **no data** only when none does;
- a result is a technical finding about what the layers detected in their period; concluding that a farm's risk is negligible belongs to the operator, not to Monbo;
- each country's categories, with their thresholds, are in the layers by country section, linked from here.

When it gives an example of a category's result text, it SHALL use the built-in deforestation labels, "Sin pérdida detectada" and "Requiere verificación" ("No loss detected" and "Requires verification" in English), and SHALL NOT call a result "libre de deforestación", "deforestation-free" or "con deforestación".

Its "More detail" SHALL work out one farm with a 30% percentage under each polarity with a 0% threshold.

#### Scenario: Both polarities

- **WHEN** a user reads the categories section
- **THEN** it explains that coinciding is the finding for "what to avoid" and falling outside is the finding for "what is allowed"

#### Scenario: Worked example

- **WHEN** a user opens the categories section's "More detail"
- **THEN** a farm with 30% coinciding is with findings under "what to avoid" (finding 30%) and under "what is allowed" (finding 70%), both with a 0% threshold

#### Scenario: Default threshold

- **WHEN** `deforestationThresholdPercentage` is 2 and a user reads the categories section
- **THEN** it states that a category without its own threshold uses 2%

#### Scenario: The operator concludes

- **WHEN** a user reads the categories section in Spanish or English
- **THEN** it states that the result is a technical finding and that the risk conclusion belongs to the operator, and it contains neither "libre de deforestación" nor "deforestation-free"

#### Scenario: Comparison table

- **WHEN** a user reads the categories section, in Spanish or English, with every "More detail" block closed
- **THEN** a table, rendered as an HTML table with column headers, compares "what to avoid" with "what is allowed", and the 80% example follows it

#### Scenario: The table on a phone

- **WHEN** a user opens the categories section on a 390 px wide screen
- **THEN** the page has no horizontal scroll

### Requirement: The layers by country section lists each country's layers by category

The layers by country section SHALL show one tab per country that `GET /countries` returns, with the country's silhouette and its name in the page's language, sorted by name. The selected tab SHALL show the country's enabled categories from `GET /categories?country=<code>`, in the API's order, and under each category the country's layers from `GET /maps?country=<code>&language=<page language>` whose `categoryId` is that category, in the API's order. Each category SHALL show its icon, color, name and description in the page's language; its polarity in words ("what to avoid" or "what is allowed"); its threshold; and its two result labels, each with its rule stated on what is compared with the threshold: the share of the farm inside the layer for "what to avoid", and the share outside it for "what is allowed". The rule of the result without findings SHALL read "<threshold> o menos" ("<threshold> or less"), and only "0%" when the category's threshold is 0, since a share can't be lower. Each layer SHALL show its name with its short name below it (as the territorial-analysis requirement "A layer's short name carries its coverage years" defines it), coverage, source, period, resolution and update frequency. The period SHALL be the layer's coverage period, as the territorial-analysis requirement "Every layer is labelled with its coverage period" defines it ("2021–2023", or "No informado por la fuente" for a layer with years and no coverage dates), with nothing below it. The resolution SHALL be the layer's `resolution` text whole, or, only when it is empty, the one built from its `pixelSize` ("30 × 30 m"). A missing value, and the period of a layer without years and without coverage dates, SHALL show "—". On screens 1100 px wide or more the layers SHALL be a table that fits its column without scrolling; on narrower screens, one card per layer with the same fields.

A category with no published layer SHALL say so. A layer whose `categoryId` is not among the categories SHALL be listed under "Other layers", with no polarity or threshold. The section SHALL show a loading state while either request is pending, and a message with a retry button when one fails; a failure SHALL affect only this section and the scope and limits section.

The first selected tab SHALL be the session's analysis country when it is among the tabs, and the first tab otherwise. Switching tabs SHALL NOT change the session's analysis country. The tab's content SHALL be fetched once per country and language while the page is open.

#### Scenario: Three countries

- **WHEN** `GET /countries` returns CO, CR and EC and a user opens `/documentation#layers` in Spanish
- **THEN** the section shows the tabs Colombia, Costa Rica and Ecuador, each with its silhouette

#### Scenario: Layers grouped by category

- **WHEN** Colombia has the categories "Deforestación" and "Áreas protegidas", with GFW and IDEAM in the first and RUNAP in the second
- **THEN** the Colombia tab shows "Deforestación" with GFW and IDEAM, then "Áreas protegidas" with RUNAP

#### Scenario: Category texts and threshold

- **WHEN** the "Áreas protegidas" category has polarity `avoid`, threshold 0 and the result labels "Fuera de áreas protegidas" and "En área protegida"
- **THEN** its block says it marks what to avoid, shows the threshold 0% and both labels, each with its rule on the share inside the layer

#### Scenario: Rule of a "what is allowed" category

- **WHEN** the "Frontera agrícola" category has polarity `required`, threshold 10 and the result labels "Dentro de la frontera agrícola" and "Fuera de la frontera agrícola"
- **THEN** its block says it marks what is allowed, and its labels read "Dentro de la frontera agrícola · fuera de la capa: 10% o menos" and "Fuera de la frontera agrícola · fuera de la capa: más de 10%"

#### Scenario: Period of a layer

- **WHEN** GFW has alias "GFW", `baseline` 2020, `comparedAgainst` 2023, `periodStart` "2021-01-01" and `periodEnd` "2023-12-31"
- **THEN** its name cell reads "Global Forest Watch" with "GFW 2021–2023" below it, and its period reads "2021–2023" with nothing below it

#### Scenario: Resolution of a layer

- **WHEN** IDEAM has an empty `resolution` and `pixelSize` 30
- **THEN** its resolution reads "30 × 30 m"

#### Scenario: Resolution written by the admin

- **WHEN** a layer has `resolution` "10 x 10 metros (Sentinel-2)"
- **THEN** its resolution reads "10 x 10 metros (Sentinel-2)"

#### Scenario: A layer without a period

- **WHEN** a layer has no years and no coverage dates
- **THEN** its period reads "—"

#### Scenario: Period of a layer without coverage dates

- **WHEN** IDEAM has `baseline` 2020, `comparedAgainst` 2023 and no coverage dates
- **THEN** its period reads "No informado por la fuente", not "2020 → 2023"

#### Scenario: Session country first

- **WHEN** the session's analysis country is Ecuador and a user opens the page
- **THEN** the Ecuador tab is selected

#### Scenario: Switching tabs leaves the session alone

- **WHEN** the session's analysis country is Ecuador and the user selects the Colombia tab
- **THEN** the Colombia layers are shown and the session's analysis country is still Ecuador

#### Scenario: Request fails

- **WHEN** `GET /maps?country=CO` fails
- **THEN** the section shows an error message with a retry button, and the Markdown sections are shown as usual

#### Scenario: Between the side index and the table

- **WHEN** a user opens the Colombia tab on a 920 px wide screen
- **THEN** each layer is a card, and neither the page nor the category's block scrolls horizontally

#### Scenario: Phone layout

- **WHEN** a user opens the Colombia tab on a 390 px wide screen
- **THEN** each layer is a card with its fields, and the page has no horizontal scroll

#### Scenario: Rule with a threshold of 0

- **WHEN** a category has threshold 0, with either polarity
- **THEN** the rule of its result without findings reads "dentro de la capa: 0%" or "fuera de la capa: 0%", without "o menos", and the rule of its result with findings reads "más de 0%"

### Requirement: The scope and limits section shows each layer's considerations

The scope and limits section SHALL list the layers of the country selected in the layers by country section, grouped like that section, and name that country. Each layer SHALL show its name, its category's chip, and a collapsible block, closed when the page opens, with its considerations from `GET /maps` rendered as Markdown with no raw HTML, and its reference links, opened in a new tab. Only `http` and `https` addresses, in the considerations and in the references, SHALL be links; any other address (`javascript:`, a path of the app such as `/admin`, `mailto:`) SHALL be shown as plain text. A layer without considerations SHALL say so.

#### Scenario: Considerations of the selected country

- **WHEN** the Colombia tab is selected and a user opens the IDEAM block in the scope and limits section
- **THEN** it shows IDEAM's considerations and its reference links

#### Scenario: Follows the tab

- **WHEN** the user selects the Ecuador tab
- **THEN** the scope and limits section names Ecuador and lists Ecuador's layers

#### Scenario: Only web links

- **WHEN** a layer's considerations link to `https://example.org`, `javascript:alert(1)`, `/admin` and `mailto:a@b.c`
- **THEN** only the `https` address is a link, opened in a new tab, and the other three are plain text

#### Scenario: Markdown without HTML

- **WHEN** a layer's considerations contain an HTML tag
- **THEN** the tag is shown as text and not rendered

### Requirement: The landing links to the layers by country

The start page's "Ver capas por país" link ("See layers by country") SHALL open `/documentation#layers` in the current language.

#### Scenario: From the start page

- **WHEN** a user on `/en` follows "See layers by country"
- **THEN** `/en/documentation#layers` opens at the layers by country section

### Requirement: The page has the stage pages' look

The documentation page's body SHALL use the stage pages' look: each section SHALL be a white card with the stage pages' hairline and shadow, its title in the heading font with an icon in a tinted tile, and its text in the stage pages' ink colors. The side index SHALL mark the section being read as the reader scrolls, and the marked link SHALL be announced as the current location.

#### Scenario: Reading the page

- **WHEN** a user opens `/documentation`
- **THEN** each section is a card with its own icon beside its title, and the summaries and "More detail" blocks use the flow's light blue and hairlines

#### Scenario: Following the index

- **WHEN** the user scrolls into the "Capas por país" section
- **THEN** the side index marks "Capas por país" as the current location

### Requirement: The calculation section explains how percentages are written

The calculation section SHALL have a "More detail" block, in both languages, explaining the
percentages the report and the tables write with a sign instead of a figure:

- "< X%", where X is the category's threshold: the finding is at the threshold or below it; the
  farm counts as without findings on that layer, and the exact figure is not shown;
- "> X%": the finding is above the threshold but rounds to it; it counts as a finding;
- "< 0,1%" ("< 0.1%" in English): the category's threshold is 0 and the finding is above 0 but
  rounds to 0; it counts as a finding;
- "> 99,9%" ("> 99.9%"): the finding is below 100% but rounds to 100%;
- "0%": nothing of the farm is a finding.

It SHALL NOT state any category's threshold as a number.

#### Scenario: Texts with a sign explained

- **WHEN** a user opens the calculation section's "More detail" on how percentages are written
- **THEN** it explains "< X%", "> X%", "< 0,1%" and "> 99,9%", in Spanish and in English with
  the English decimal point

### Requirement: The calculation section says when a farm is not assessable

The calculation section of `/documentation` SHALL say, in `es` and `en`, that a farm smaller than one pixel of a layer (for example, under 900 m² with 30 m pixels) is "No evaluable" / "Not assessable" on that layer, that it counts as missing data, and that it should be verified with higher-resolution imagery. The Spanish text with every detail closed SHALL stay within 1 400 words.

#### Scenario: Spanish

- **WHEN** the calculation section is read in Spanish
- **THEN** it contains "No evaluable" and "900 m²", and the word cap test passes

#### Scenario: English

- **WHEN** the calculation section is read in English
- **THEN** it contains "Not assessable" and "900 m²"

### Requirement: The validation section explains the country alert

The documentation's validation section SHALL explain, in Spanish and English, inside its collapsible details on reviewing results, that a farm outside its declared country or across a border gets an alert, that the borders are approximate (Natural Earth 1:50m), and that the alert neither makes the farm not valid nor leaves it out of the analysis. The Spanish text with every details block closed SHALL stay within its 1,400-word cap.

#### Scenario: Reading the validation section

- **WHEN** a reader opens "Más detalle: estados y nuevas cargas" in the validation section
- **THEN** it explains the country alert, its approximate borders, and that it doesn't block the analysis

#### Scenario: Word cap

- **WHEN** the documentation tests count the Spanish words with every details block closed
- **THEN** the count is unchanged by this change and within 1,400

### Requirement: The scope and limits section says what the report proves for the EUDR

The scope and limits section SHALL say, in its summary, that the report is technical evidence for an operator's EUDR due diligence and does not conclude a farm's risk. A "More detail" block, closed when the page opens, SHALL list, citing Regulation (EU) 2023/1115 by article:

- what the report gives: what each layer detected inside each farm in the layer's coverage period, compared with the declared production period; geolocation checks that follow the rules of the EU information system (TRACES), with points of up to 4 ha; whether each farm lies in its declared country; and the analysis ID, the Monbo version and each dataset's version, so the result can be traced and verified;
- what it does not give: the conclusion that the risk is none or negligible, which the operator declares (art. 4(2) and 10(1)); the legality of the production (art. 3, point (b)); a forest definition matching the regulation's (art. 2(4)), since the global layers measure tree-cover loss; the cross-check with indigenous peoples' territories (art. 10(2), point (c)); and the due diligence statement itself (art. 4(2)).

Every article the section cites SHALL be checked against the consolidated text of the regulation linked from the section. The "More detail" block SHALL start by saying that its articles were checked against the consolidated text in force on a date, written in the page's language, and that date SHALL be the date of the linked version. Whoever checks the articles against a later version SHALL change the link and the date together, in both languages.

#### Scenario: Summary

- **WHEN** a user reads the scope and limits section in Spanish or English with every detail closed
- **THEN** it says the report is evidence for the operator's due diligence and does not conclude the risk

#### Scenario: What the report does and does not give

- **WHEN** the user opens the section's "More detail" block
- **THEN** it lists what the report gives and what it does not, each item with its article of Regulation (EU) 2023/1115, and links the regulation's text

#### Scenario: Word limit

- **WHEN** the section is added
- **THEN** the Spanish documentation still has at most 1,400 words with every detail closed

#### Scenario: Date of the review

- **WHEN** a user opens the section's "More detail" block in Spanish
- **THEN** its first line reads "Artículos revisados contra el texto consolidado del Reglamento (UE) 2023/1115 vigente al 18 de septiembre de 2026.", with the consolidated text linked

#### Scenario: Date and link in step

- **WHEN** the unit tests compare the date in the text with the one in the link's address, in both languages
- **THEN** they are the same date

### Requirement: The categories section explains the raster's 0 and 1

The categories section SHALL have a "More detail" block, labelled the same way in Spanish and
English, that explains:

- every layer is a raster whose pixels are 1 where the layer's subject is and 0 elsewhere, and
  the raster itself says nothing about whether that is good or bad: the category's polarity does;
- under "what to avoid" the finding is the share of the farm on 1-pixels; under "what is
  allowed" it is the share on 0-pixels;
- nodata pixels, and the part of a farm outside the area the raster covers, count as 0: under
  "what to avoid" they never add to the finding, and under "what is allowed" they add to it;
- a farm entirely outside the raster is still no data (N/A), as the calculation section says.

The block SHALL be a collapsible "More detail" block so the section's visible text stays within
the page's word limit, and both languages SHALL have it.

#### Scenario: The 1s and the polarity

- **WHEN** a user opens this "More detail" block in Spanish or English
- **THEN** it says the 1-pixels mark the layer's subject and that the polarity decides whether
  lying on them is a finding

#### Scenario: Nodata under each polarity

- **WHEN** a user opens this "More detail" block
- **THEN** it says nodata and the part outside the raster count as 0, never adding to the
  finding under "what to avoid" and adding to it under "what is allowed"

#### Scenario: Word limit

- **WHEN** the Spanish documentation's visible words are counted with every detail block closed
- **THEN** the count is still at most 1,400

### Requirement: The Spanish documentation calls the unit a "parcela"

The Spanish sections of the in-app documentation SHALL call the unit of analysis "parcela" (plural "parcelas"), never "finca", as the Spanish interface does, and SHALL quote interface texts as the interface now prints them. They SHALL say "polígono" only for the farm's shape (its corners, a polygon against a point, an invalid geometry) or when quoting the interface ("Validación de polígonos", "Agregar más polígonos"), never as the name of the unit: what is crossed with a layer, has a percentage or has an area is a "parcela". The English sections SHALL keep "farm", with the same rule for "polygon". A test SHALL fail when a Spanish section says "finca" or "fincas".

#### Scenario: The upload section

- **WHEN** the page is in Spanish and the user opens the documentation's upload section
- **THEN** it speaks of "parcelas", and no section says "finca"

#### Scenario: The English documentation

- **WHEN** the page is in English
- **THEN** the documentation still says "farm"

#### Scenario: The unit in the calculation and area sections

- **WHEN** a user reads the summary and the formula of the calculation section, and the summary and headings of the area section, in Spanish or English
- **THEN** they speak of the "parcela" ("farm"), and none says "polígono" ("polygon")

### Requirement: A layer's title reads apart from its category

In the scope and limits section, each layer's expandable title SHALL be announced to assistive
technology as its name, a comma and its category ("Global Forest Watch, Deforestación"), never
with the two words glued together. The comma SHALL NOT be visible: the name and the category chip
keep their look.

#### Scenario: A screen reader on a layer's title

- **WHEN** a screen reader reaches Global Forest Watch's title in the scope and limits section
- **THEN** it reads "Global Forest Watch, Deforestación", not "Global Forest WatchDeforestación"

#### Scenario: What sighted users see

- **WHEN** the section renders
- **THEN** the title shows "Global Forest Watch" and the "Deforestación" chip, with no visible comma

### Requirement: The categories section says which part is shown

The methodology page's categories section SHALL say, in both languages, that for what is allowed
the percentage shown is always the part of the farm inside the layer, with findings or without
them, in the app, the report and the downloads.

#### Scenario: Reading about the agricultural frontier

- **WHEN** a user reads the categories section
- **THEN** it says that a farm fully inside an allowed area shows 100%, not 0%, and that one with 30%
  inside shows 30% although its finding is 70%

### Requirement: The help states the request limits

The upload section's "More detail" SHALL state, in Spanish and in English, that each
upload takes up to 5,000 farms and each farm up to 10,000 ha, 50,000 vertices and 50 km
from side to side, and that a larger farm is refused with a notice that names it. The
validation section's "More detail" on statuses SHALL state that when too many farms are
stacked on the same place the validation does not run, and the notice asks to check for
repeated farms. Both texts SHALL sit inside "More detail", so the page's word cap with
every block closed is unchanged.

#### Scenario: A user reads the upload limits

- **WHEN** a user opens the upload section's "More detail"
- **THEN** it states the 5,000-farm, 10,000 ha, 50,000-vertex and 50 km limits

#### Scenario: A user reads why a validation did not run

- **WHEN** a user opens the validation section's "More detail" on statuses
- **THEN** it says that too many stacked farms stop the validation and suggests
  checking for repeated farms

