## ADDED Requirements

### Requirement: A layer's short name carries its coverage years

A layer's short name SHALL be its alias followed by a space and the years of its coverage dates:
"GFW 2021–2023" when `periodStart` and `periodEnd` are both known and fall in different years
(joined by an en dash, in every language), and "GFW 2023" when both fall in the same year. When
either date is unknown, the short name SHALL be the alias alone; a layer without alias SHALL be
named by its name, without years, and else by its id. A layer's full label SHALL be "<name>
(<short name>)" when the name and the alias differ, and the short name otherwise. The results
table's column headers, the results map's layer selector, the farm's detail on the map, the
report's farm list, the Excel and GeoJSON export headers, the methodology's layers table, the
"Detalles de las capas" modal and the report SHALL use these labels, so a layer's years read the
same wherever it is named and match its coverage period.

#### Scenario: GFW in the results table

- **WHEN** GFW has alias "GFW", `periodStart` "2021-01-01" and `periodEnd` "2023-12-31"
- **THEN** its column in the results table reads "GFW 2021–2023", and "2020" appears in no label
  of it

#### Scenario: Two MAATE layers in Ecuador

- **WHEN** Ecuador's two MAATE layers have the alias "MAATE" and the periods 2020–2022 and
  2020–2023
- **THEN** they are labelled "MAATE 2020–2022" and "MAATE 2020–2023"

#### Scenario: Only one date known

- **WHEN** a layer has alias "IDEAM", `periodStart` "2020-01-01" and `periodEnd` null
- **THEN** its short name is "IDEAM"

#### Scenario: Export headers

- **WHEN** the user exports the Excel of an analysis with GFW (period 2021–2023) in Spanish
- **THEN** GFW's headers read "Deforestación · GFW 2021–2023 — % hallazgo" and "Deforestación ·
  GFW 2021–2023 — Resultado"

## MODIFIED Requirements

### Requirement: Layers are chosen by category

The stage 2 selection page (`/territorial-analysis/layers`) SHALL show the selected country's
layers in a "Capas para el análisis" section, grouped by category in the order `GET /categories`
returns them. The section SHALL link "Cómo leer cada capa" to the methodology page, opened in a new
tab. Each category SHALL be a card with its icon, color, name and description in the UI language,
how many of its layers are ticked out of how many it has ("3 de 3 capas"), and a button that ticks
all its layers ("Seleccionar todas") or, when all are ticked, unticks them ("Quitar todas"). Each
layer SHALL be a card with a checkbox, its name and, when known, its source (or else its short
name, as the requirement "A layer's short name carries its coverage years" defines it), its
coverage period (as the requirement "Every layer is labelled with its coverage period" defines it)
and its resolution. The resolution SHALL be built from the layer's `pixelSize` in meters, as
"30 × 30 m", with the UI language's decimal separator ("0,5 × 0,5 m" in Spanish, "0.5 × 0.5 m"
in English), and SHALL NOT have a tooltip; no badge SHALL be in uppercase. The source SHALL be cut
at two lines; when it is cut, hovering or focusing it SHALL show the full source in a tooltip, and
a source that fits SHALL have no tooltip. A ticked layer's card SHALL be outlined in the flow's
blue with a checked box; an unticked card SHALL stay neutral, also on hover. A category with no
layer for the country SHALL NOT be shown. Ticking a layer, or a whole category, SHALL NOT start
the analysis.

#### Scenario: Three categories in Colombia

- **WHEN** Colombia has the categories Deforestación, Áreas protegidas and Frontera agrícola, each
  with at least one layer
- **THEN** the page shows three category cards in that order, each with its layers as checkbox
  cards

#### Scenario: Ticking layers

- **WHEN** the user ticks two of the three deforestation layers
- **THEN** the deforestation card reads "2 de 3 capas", the two layer cards are outlined in blue,
  and no analysis starts

#### Scenario: Selecting a whole category

- **WHEN** the user presses "Seleccionar todas" on the deforestation card
- **THEN** its three layers are ticked, the card reads "3 de 3 capas", the button reads "Quitar
  todas", and no analysis starts

#### Scenario: A long resolution

- **WHEN** GFW has `pixelSize` 30 and MOCUPP `pixelSize` 10
- **THEN** their badges read "30 × 30 m" and "10 × 10 m", without a tooltip

#### Scenario: A long source

- **WHEN** TMF's source is longer than its card's two lines and GFW's fits
- **THEN** TMF's source is cut and hovering it shows the whole source in a tooltip, and GFW's
  source has no tooltip

#### Scenario: Period of a layer card

- **WHEN** GFW has `periodStart` "2021-01-01" and `periodEnd` "2023-12-31", and IDEAM has `baseline`
  2020 and `comparedAgainst` 2023 but no coverage dates
- **THEN** the GFW card reads "2021–2023" and the IDEAM card reads "Período de cobertura: no
  informado por la fuente", never "2020 → 2023"

### Requirement: Every layer is labelled with its coverage period

A layer's coverage period SHALL be built from `periodStart` and `periodEnd` (ISO dates from
`GET /maps`) and SHALL show only their years: "2021–2023" when both are known and fall in different
years, "2021" when both fall in the same year, "Desde 2021" when only the start is known and "Hasta
2023" when only the end is known. A layer with `baseline` and `comparedAgainst` (a layer of a temporal
category) and neither date SHALL read "no informado por la fuente", standing alone as "Período de
cobertura: no informado por la fuente"; it SHALL NOT fall back to its `baseline` and
`comparedAgainst` years. A layer without years and without coverage dates (a layer of a category that
is not temporal) SHALL show no period; no free-text content date SHALL stand in for it. The same rule
SHALL apply in every place of the public app and the report that shows a layer's period, in Spanish
and English.

#### Scenario: GFW with its coverage

- **WHEN** GFW has `baseline` 2020, `comparedAgainst` 2023, `periodStart` "2021-01-01" and
  `periodEnd` "2023-12-31"
- **THEN** its period reads "2021–2023"

#### Scenario: A national layer without coverage

- **WHEN** IDEAM has `baseline` 2020, `comparedAgainst` 2023 and `periodStart` and `periodEnd` null
- **THEN** its period reads "no informado por la fuente" and "2020" appears nowhere in it

#### Scenario: Only one date known

- **WHEN** a layer has `periodStart` "2021-01-01" and `periodEnd` null
- **THEN** its period reads "Desde 2021" in Spanish and "From 2021" in English

#### Scenario: A layer of a non-temporal category

- **WHEN** Colombia's agricultural frontier layer has no years and no coverage dates
- **THEN** no period is shown for it, and "2026" appears nowhere

### Requirement: Analysed layer texts follow the UI language

The texts of the analysed layers (name, alias, coverage, source, update frequency and
considerations) SHALL be shown in the current UI language in the
"Detalles de las capas" modal and in the Excel and GeoJSON exports, also after the user switched
the language with an analysis loaded. Switching the language SHALL NOT run the analysis again nor
change a layer's calculation fields (version, pixel size, baseline, compared year, category).

While an analysis has results, the web SHALL keep the texts of its layers in every UI language,
fetching `GET /maps` once for each language it has not seen them in. A layer hidden after the
analysis (no longer listed by `GET /maps`) SHALL take its texts in the current language from what
was kept. When those texts were never received (the extra fetch failed), the layer SHALL keep its
last texts.

#### Scenario: Modal after a language change

- **WHEN** GFW was analysed in English, the user switches to Spanish and opens "Detalles de las
  capas"
- **THEN** the chip and every detail of the first layer are the Spanish texts of
  `GET /maps?language=es`, without clicking another chip

#### Scenario: Hidden layer in the exports

- **WHEN** GFW and "Áreas test" were analysed in Spanish, the category of "Áreas test" is then
  disabled, and the user switches to English and exports the Excel
- **THEN** the columns of the hidden layer name it with its English alias ("Test areas"), under
  "No category"

#### Scenario: Texts of the other language unavailable

- **WHEN** the extra `GET /maps` in English failed, a layer is then hidden, and the user switches
  to English
- **THEN** that layer keeps its Spanish texts, and its results stay
