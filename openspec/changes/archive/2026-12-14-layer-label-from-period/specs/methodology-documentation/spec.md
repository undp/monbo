## MODIFIED Requirements

### Requirement: The layers by country section lists each country's layers by category

The layers by country section SHALL show one tab per country that `GET /countries` returns, with the country's silhouette and its name in the page's language, sorted by name. The selected tab SHALL show the country's enabled categories from `GET /categories?country=<code>`, in the API's order, and under each category the country's layers from `GET /maps?country=<code>&language=<page language>` whose `categoryId` is that category, in the API's order. Each category SHALL show its icon, color, name and description in the page's language; its polarity in words ("what to avoid" or "what is allowed"); its threshold; and its two result labels, each with its rule stated on what is compared with the threshold: the share of the farm inside the layer for "what to avoid", and the share outside it for "what is allowed". Each layer SHALL show its name with its short name below it (as the territorial-analysis requirement "A layer's short name carries its coverage years" defines it), coverage, source, period, resolution and update frequency. The period SHALL be the layer's coverage period, as the territorial-analysis requirement "Every layer is labelled with its coverage period" defines it ("2021–2023", or "No informado por la fuente" for a layer with years and no coverage dates), with nothing below it. The resolution SHALL be built from the layer's `pixelSize` ("30 × 30 m"). A missing value, and the period of a layer without years and without coverage dates, SHALL show "—". On screens 1100 px wide or more the layers SHALL be a table that fits its column without scrolling; on narrower screens, one card per layer with the same fields.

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

- **WHEN** IDEAM has `pixelSize` 30
- **THEN** its resolution reads "30 × 30 m"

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
