## ADDED Requirements

### Requirement: The map page names the layer's color

The caption under each map of the report SHALL name the color the layer's pixels have in that image:
green for a layer of a `required` category, red for any other, also one without a category. It SHALL
say the polygon is in yellow, in the report's language.

#### Scenario: Agricultural frontier

- **WHEN** a report in Spanish includes the map of a `required` layer
- **THEN** its caption reads "Los píxeles de la capa se muestran en verde y el polígono, en amarillo."

#### Scenario: Deforestation in English

- **WHEN** a report in English includes the map of an `avoid` layer
- **THEN** its caption reads "The layer's pixels are shown in red and the polygon in yellow."
