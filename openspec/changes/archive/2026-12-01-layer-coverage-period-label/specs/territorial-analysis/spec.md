## ADDED Requirements

### Requirement: Every layer is labelled with its coverage period

A layer's coverage period SHALL be built from `periodStart` and `periodEnd` (ISO dates from
`GET /maps`) and SHALL show only their years: "2021–2023" when both are known and fall in different
years, "2021" when both fall in the same year, "Desde 2021" when only the start is known and "Hasta
2023" when only the end is known. A layer with `baseline` and `comparedAgainst` (a layer of a temporal
category) and neither date SHALL read "no informado por la fuente", standing alone as "Período de
cobertura: no informado por la fuente"; it SHALL NOT fall back to its `baseline` and
`comparedAgainst` years. A layer without years and without coverage dates (a layer of a category that
is not temporal) SHALL show its `contentDate`, as before, or nothing when it has none. The same rule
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

- **WHEN** a protected-areas layer has no years, no coverage dates and `contentDate` "2023"
- **THEN** its period reads "2023"

### Requirement: The map legend states the layer's coverage period

The map view's legend SHALL state the selected layer's coverage period as "Período de cobertura:
2021–2023" (or "Período de cobertura: no informado por la fuente") when the layer has years, instead
of "Línea base de 2020 comparada con datos de 2023". A layer without years SHALL show no period line,
as before.

#### Scenario: Legend of GFW

- **WHEN** the map view shows GFW with `periodStart` "2021-01-01" and `periodEnd` "2023-12-31"
- **THEN** the legend reads "Período de cobertura: 2021–2023" and not "Línea base de 2020"

## MODIFIED Requirements

### Requirement: Layers are chosen by category

The stage 2 selection page (`/territorial-analysis/layers`) SHALL show the selected country's
layers in a "Capas para el análisis" section, grouped by category in the order `GET /categories`
returns them. The section SHALL link "Cómo leer cada capa" to the methodology page, opened in a new
tab. Each category SHALL be a card with its icon, color, name and description in the UI language,
how many of its layers are ticked out of how many it has ("3 de 3 capas"), and a button that ticks
all its layers ("Seleccionar todas") or, when all are ticked, unticks them ("Quitar todas"). Each
layer SHALL be a card with a checkbox, its name and, when known, its source, its coverage
period (as the requirement "Every layer is labelled with its coverage period" defines it) and
its resolution. The resolution SHALL be shown short ("30 × 30
m" for "30 x 30 metros (correspondiente a…)"), with the full text in a tooltip when it was
shortened; no badge SHALL be in uppercase. A ticked layer's card SHALL be outlined in the flow's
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

- **WHEN** a layer's resolution is "30 x 30 metros (correspondiente a la resolución de Landsat)"
- **THEN** its badge reads "30 × 30 m" and its tooltip the full text

#### Scenario: Period of a layer card

- **WHEN** GFW has `periodStart` "2021-01-01" and `periodEnd` "2023-12-31", and IDEAM has `baseline`
  2020 and `comparedAgainst` 2023 but no coverage dates
- **THEN** the GFW card reads "2021–2023" and the IDEAM card reads "Período de cobertura: no
  informado por la fuente", never "2020 → 2023"

