## MODIFIED Requirements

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
