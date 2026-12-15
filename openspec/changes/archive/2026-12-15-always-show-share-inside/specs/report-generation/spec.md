## MODIFIED Requirements

### Requirement: Polygon rows summarise their results by category

Each polygon row SHALL show one icon per category that has a ticked report layer. The icon SHALL
take the colour of the category's result for that polygon among its ticked layers (see
`result-classification`, "A farm's class in a category"):
- flagged when any layer is flagged;
- ok when none is flagged and any layer is ok;
- no data otherwise.

The icon's tooltip SHALL show the category's name as its heading and then one row per ticked layer
of the category, in two columns: the layer's short label and its finding, written as on the stage
2 results table: the percentage (for a `required` category the share inside the layer, "82% dentro"),
the ok label, or "Sin dato". For example, three rows "GFW |
3,42 %", "TMF | 1,18 %" and "IDEAM | Libre de deforestación". The classes SHALL come from the
category's rule (`classifyResult`), and the icon SHALL have an accessible name with the category,
its result and each layer's finding.

#### Scenario: One layer flagged

- **WHEN** a polygon is flagged on GFW and ok on TMF, both deforestation layers ticked
- **THEN** its deforestation icon has the flagged colour, and its tooltip has a row "GFW" with
  GFW's percentage and a row "TMF" with TMF's ok label

#### Scenario: A layer without a result

- **WHEN** a polygon is ok on GFW and has no result on TMF
- **THEN** its deforestation icon has the ok colour, and the tooltip's TMF row says "Sin dato"

#### Scenario: No layer with a result

- **WHEN** a polygon has no result on GFW nor on TMF
- **THEN** its deforestation icon has the no-data colour

#### Scenario: A layer that marks what is allowed

- **WHEN** a polygon has 82% of its area inside a `required` layer with a threshold of 5
- **THEN** that category's icon has the flagged colour, and its tooltip's row for the layer says
  "82% dentro"

#### Scenario: An unticked layer

- **WHEN** the user unticks the only flagged layer of a category
- **THEN** the icon is recomputed without it, and its tooltip has no row for that layer
