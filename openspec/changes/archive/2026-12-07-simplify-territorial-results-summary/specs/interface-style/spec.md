## MODIFIED Requirements

### Requirement: Result colors come from the theme

The result-class colors of `utils/styling.ts` (ok, flagged and no data, as text and background),
the no-data chip, the background of the neutral chip and the layer's swatch in the map legend SHALL
be defined once, in the theme's `result` palette, and components SHALL read them from there. The
PDF report SHALL use the same values.

#### Scenario: A no-data chip

- **WHEN** a layer has no result for any farm and its counter chip is shown
- **THEN** the chip's background and text use the theme's no-data colors

#### Scenario: Changing a result color

- **WHEN** the theme's no-data background color is changed
- **THEN** the no-data counter chip paints its background in the new color, with no other file
  edited

### Requirement: The results screens are on the type scale

The validation results and the territorial analysis pages (layer selection, results table and map
view) SHALL use only the six sizes of the type scale. A validation results summary card's main
number SHALL be 28 px. A layer card's resolution and period tags SHALL be 12 px. An illustration
larger than 42 px, such as the empty results' Monbo icon, SHALL keep its size through its width and
height.

#### Scenario: Summary cards

- **WHEN** the user opens the validation results
- **THEN** each summary card's main number is 28 px

#### Scenario: A layer card's tags

- **WHEN** the user opens `/territorial-analysis/layers`
- **THEN** each layer's resolution and period tags are 12 px

#### Scenario: Empty results

- **WHEN** a search leaves the validation results empty
- **THEN** the Monbo illustration is still 64 px wide and tall
