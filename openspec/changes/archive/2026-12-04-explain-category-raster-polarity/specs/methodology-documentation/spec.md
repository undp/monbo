## ADDED Requirements

### Requirement: The categories section explains the raster's 0 and 1

The categories section SHALL have a "More detail" block, labelled the same way in Spanish and
English, that explains:

- every layer is a raster whose pixels are 1 where the layer's subject is and 0 elsewhere, and
  the raster itself says nothing about whether that is good or bad: the category's polarity does;
- under "what to avoid" the finding is the share of the farm on 1-pixels; under "what is
  allowed" it is the share on 0-pixels;
- nodata pixels, and the part of a farm outside the area the raster covers, count as 0: under
  "what to avoid" they never add to the finding, and under "what is allowed" they add to it;
- a farm entirely outside the raster is still no data (N/A), as the calculation section says.

The block SHALL be a collapsible "More detail" block so the section's visible text stays within
the page's word limit, and both languages SHALL have it.

#### Scenario: The 1s and the polarity

- **WHEN** a user opens this "More detail" block in Spanish or English
- **THEN** it says the 1-pixels mark the layer's subject and that the polarity decides whether
  lying on them is a finding

#### Scenario: Nodata under each polarity

- **WHEN** a user opens this "More detail" block
- **THEN** it says nodata and the part outside the raster count as 0, never adding to the
  finding under "what to avoid" and adding to it under "what is allowed"

#### Scenario: Word limit

- **WHEN** the Spanish documentation's visible words are counted with every detail block closed
- **THEN** the count is still at most 1,400
