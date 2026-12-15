## ADDED Requirements

### Requirement: The map's farm list names the side of its percentage

In the map view's farm list, each farm's pill and the row's accessible name SHALL show, for a
`required` layer, the share that matches the farm's class and its side: "<share> dentro" /
"<share> inside" when `ok` and "<share> fuera" / "<share> outside" when `flagged`. For an `avoid`
layer they SHALL show the finding alone. The list SHALL stay ordered by finding, largest first.

#### Scenario: Fully inside the frontier

- **WHEN** the map shows a `required` layer and a farm's value is `1`
- **THEN** its pill reads "100% dentro" in the ok color

#### Scenario: Partly outside the frontier

- **WHEN** the layer's threshold is 5 and a farm's value is `0.82`
- **THEN** its pill reads "18% fuera" in the flagged color

#### Scenario: Deforestation

- **WHEN** the map shows an `avoid` layer and a farm's value is `0.18`
- **THEN** its pill reads "18%"
