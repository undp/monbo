## MODIFIED Requirements

### Requirement: The layer is see-through, with an opacity control

The layer's tiles SHALL be drawn at 50 % opacity when the map opens. The legend SHALL offer an
opacity control from 0 % to 100 %, named "Opacidad de la capa", that changes the tiles' opacity
without loading them again. The legend SHALL show the control's name and its current percentage as
visible text at all times ("Opacidad de la capa: 50%"), and the control SHALL give that percentage
to screen readers as its value. The farms SHALL be drawn as outlines, without a fill.

#### Scenario: Default opacity

- **WHEN** the user opens the map view
- **THEN** the layer's tiles are drawn at 50 % opacity and the farms' outlines and the satellite
  image show through them, and the legend reads "Opacidad de la capa: 50%"

#### Scenario: Changing the opacity

- **WHEN** the user moves "Opacidad de la capa" to 80 %
- **THEN** the tiles are drawn at 80 % opacity, the legend reads "Opacidad de la capa: 80%" and no
  tile is requested again
