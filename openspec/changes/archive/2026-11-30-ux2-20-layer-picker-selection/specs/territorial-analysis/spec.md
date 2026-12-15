## MODIFIED Requirements

### Requirement: Layers are chosen by category

The stage 2 selection page (`/territorial-analysis/layers`) SHALL show the selected country's
layers in a "Capas para el análisis" section, grouped by category in the order `GET /categories`
returns them. The section SHALL link "Cómo leer cada capa" to the methodology page, opened in a new
tab. Each category SHALL be a card with its icon, color, name and description in the UI language,
how many of its layers are ticked out of how many it has ("3 de 3 capas"), and a button that ticks
all its layers ("Seleccionar todas") or, when all are ticked, unticks them ("Quitar todas"). Each
layer SHALL be a card with a checkbox, its name and, when known, its source, its period
(`baseline → comparedAgainst`) and its resolution. The resolution SHALL be shown short ("30 × 30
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
