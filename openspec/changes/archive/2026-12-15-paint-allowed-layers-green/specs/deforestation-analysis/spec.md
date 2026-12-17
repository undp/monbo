## ADDED Requirements

### Requirement: The layer's color follows its category

The tiles and the report images SHALL paint a layer's 1-pixels green when the layer's category
resolves, is enabled and has polarity `required` (the layer marks what is allowed), and red in every
other case. The API SHALL take the polarity from the stored category, never from the request. The
color SHALL NOT change which pixels are painted nor the ratio.

#### Scenario: Agricultural frontier

- **WHEN** a tile or a report image is requested for a layer of an enabled `required` category
- **THEN** its 1-pixels are green

#### Scenario: Deforestation

- **WHEN** a tile or a report image is requested for a layer of an `avoid` category
- **THEN** its 1-pixels are red

#### Scenario: Category disabled after the analysis

- **WHEN** the layer's `required` category is disabled or can't be read
- **THEN** its 1-pixels are red, as the web no longer reads the layer as allowed
