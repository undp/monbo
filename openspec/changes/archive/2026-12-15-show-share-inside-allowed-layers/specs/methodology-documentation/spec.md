## ADDED Requirements

### Requirement: The categories section says which part is shown

The methodology page's categories section SHALL say, in both languages, that for what is allowed
the percentage shown is the part of the farm inside the layer when it has no findings and the part
outside when it has them, and that the Excel and GeoJSON downloads always carry the part inside.

#### Scenario: Reading about the agricultural frontier

- **WHEN** a user reads the categories section
- **THEN** it says that a farm fully inside an allowed area shows 100%, not 0%
