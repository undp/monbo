## ADDED Requirements

### Requirement: The calculation section says when a farm is not assessable

The calculation section of `/documentation` SHALL say, in `es` and `en`, that a farm smaller than one pixel of a layer (for example, under 900 m² with 30 m pixels) is "No evaluable" / "Not assessable" on that layer, that it counts as missing data, and that it should be verified with higher-resolution imagery. The Spanish text with every detail closed SHALL stay within 1 400 words.

#### Scenario: Spanish

- **WHEN** the calculation section is read in Spanish
- **THEN** it contains "No evaluable" and "900 m²", and the word cap test passes

#### Scenario: English

- **WHEN** the calculation section is read in English
- **THEN** it contains "Not assessable" and "900 m²"
