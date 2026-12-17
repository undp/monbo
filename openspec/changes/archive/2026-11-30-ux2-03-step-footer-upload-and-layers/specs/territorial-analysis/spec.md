## ADDED Requirements

### Requirement: The layers page's footer says what is missing and leads back

The layers page SHALL end with the flow's step footer: how many polygons are analysed and how many
layers in how many categories are ticked, a "Volver" link and "Analizar". "Volver" SHALL open the
validation results when the polygons were validated, and the stage 2 upload otherwise. While no
layer is ticked, "Analizar" SHALL be off and the footer SHALL say "Elige al menos una capa.".

#### Scenario: No layer ticked

- **WHEN** the user unticks every layer
- **THEN** "Analizar" is off and the footer says "Elige al menos una capa."

#### Scenario: Back after a validation

- **WHEN** the polygons were validated and the user presses "Volver"
- **THEN** the browser goes to `/polygons-validation`
