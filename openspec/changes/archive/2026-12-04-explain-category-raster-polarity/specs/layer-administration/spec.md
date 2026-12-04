## ADDED Requirements

### Requirement: The category editor explains the polarity through the raster's 0 and 1

The category editor SHALL explain, next to the polarity choice, that every raster of the
category's layers has 1-pixels where the layer's subject is and 0-pixels elsewhere, and that
the polarity decides whether lying on the 1s is a finding or the expected case. Each polarity
option SHALL say which pixels make the finding:

- `avoid` ("what to avoid"): the 1s mark what a farm must not touch (for example forest loss
  or a protected area); the finding is the share of the farm on 1-pixels;
- `required` ("what is allowed"): the 1s mark where production is allowed (for example the
  agricultural frontier); the finding is the share of the farm on 0-pixels, and nodata pixels
  and the part of the farm outside the raster count as 0, so they add to the finding.

The `avoid` option SHALL also say that nodata pixels and the part outside the raster count as
0, so they never add to the finding.

The threshold's help SHALL name the share compared with the threshold for the chosen polarity
(the share on 1-pixels for `avoid`, on 0-pixels for `required`) and that a farm has findings
only when that share is strictly above the threshold. With no polarity chosen it SHALL say the
share depends on the polarity.

The result texts' section SHALL say, for each of the two texts and the chosen polarity, when it
is shown: the "no findings" text when the share is at or below the threshold, the "with
findings" text when it is above. With no polarity chosen it SHALL say so without naming the
pixels.

The categories page SHALL state each card's polarity in the same terms, naming the 1-pixels for
`avoid` and the 0-pixels for `required`.

Every new text SHALL exist in Spanish and English, through i18next.

#### Scenario: What to avoid

- **WHEN** an admin chooses "what to avoid" in the category editor
- **THEN** the option says a farm on 1-pixels has a finding, and the threshold help names the
  share of the farm on 1-pixels

#### Scenario: What is allowed

- **WHEN** an admin chooses "what is allowed" in the category editor
- **THEN** the option says the finding is the share of the farm on 0-pixels, with nodata and the
  part outside the raster counted as 0, and the threshold help names the share on 0-pixels

#### Scenario: No polarity yet

- **WHEN** an admin opens a new category and has not chosen a polarity
- **THEN** the threshold help and the result texts' help don't name 1-pixels or 0-pixels

#### Scenario: Result texts follow the polarity

- **WHEN** an admin switches the polarity from "what to avoid" to "what is allowed"
- **THEN** the help of the "with findings" text changes from the share on 1-pixels to the share
  on 0-pixels being above the threshold

#### Scenario: Categories page

- **WHEN** a CO admin opens the categories page and CO has `deforestation` (`avoid`) and
  `frontier` (`required`)
- **THEN** the card of `deforestation` names the 1-pixels and the card of `frontier` names the
  0-pixels

### Requirement: The category preview draws the raster's pixels

The category editor's preview SHALL include, once a polarity is chosen, a pixel grid: a fixed
small raster of 0-pixels and 1-pixels with a fixed farm outline over it, where the part of the
farm that counts as a finding is hatched. For `avoid` it SHALL be the farm's part on 1-pixels;
for `required` its part on 0-pixels. Each pixel SHALL show its value (0 or 1), and a legend SHALL
name the 1-pixels, the 0-pixels, the farm and the hatched finding, so the grid does not rely on
color alone. The grid SHALL have a text alternative that states which pixels count as the
finding.

Under the grid the preview SHALL show the example farm's finding as a percentage, worked from the
share of the farm on 1-pixels (for `required`, 100% minus it), and the result chip of that
finding. The chip SHALL come from the same classification the analysis uses, with the form's
threshold (its own when valid, otherwise the global one), so it changes with the threshold. The
percentages SHALL be the true shares of the drawn farm's area, not illustrative numbers.

Without a polarity the grid SHALL NOT be shown. The existing example chips SHALL stay.

#### Scenario: Hatching follows the polarity

- **WHEN** an admin chooses "what to avoid" and then "what is allowed"
- **THEN** the hatched part of the example farm moves from its part on 1-pixels to its part on
  0-pixels, and the stated finding changes from the share on 1-pixels to 100% minus it

#### Scenario: The threshold decides the chip

- **WHEN** the polarity is "what to avoid" and the threshold is raised from 5% to a value at or
  above the example farm's share on 1-pixels
- **THEN** the grid's chip changes from the "with findings" text to the "no findings" text

#### Scenario: No polarity

- **WHEN** a new category has no polarity yet
- **THEN** the preview shows no pixel grid

#### Scenario: The percentage is the drawn area

- **WHEN** the example farm's share on 1-pixels is computed independently from the grid and the
  farm outline the preview draws
- **THEN** it matches the percentage the preview states

### Requirement: The raster section explains what to paint with 1 for the layer's category

The raster section of a saved layer SHALL explain, below its generic description, what the 1s
of this layer's raster must mark, given the polarity of the layer's saved category, naming the
category:

- `avoid`: paint with 1 what a farm must not touch, and 0 the rest; a farm on 1-pixels has a
  finding; nodata pixels and areas the raster doesn't cover count as 0, so they never produce a
  finding and a gap in the data can hide one;
- `required`: paint with 1 everywhere production is allowed, and 0 the rest; a farm on 0-pixels
  has a finding; nodata pixels and areas the raster doesn't cover also count as 0, so they
  produce findings, and the whole allowed area must be painted with 1.

When the layer's category is not among the country's categories (or they could not be loaded),
the section SHALL show only the generic description. The explanation follows the saved category,
not one chosen in the form and not yet saved.

#### Scenario: Agricultural frontier layer

- **WHEN** an admin opens the raster section of a layer whose category is `frontier`
  (`required`)
- **THEN** it says to paint with 1 the whole allowed area, that a farm on 0-pixels has a finding,
  and that nodata and areas outside the raster count as 0 and produce findings

#### Scenario: Deforestation layer

- **WHEN** an admin opens the raster section of a layer whose category is `deforestation`
  (`avoid`)
- **THEN** it says a farm on 1-pixels has a finding and that nodata and areas outside the raster
  count as 0 and never produce one

#### Scenario: Unknown category

- **WHEN** the layer's category is not among the country's categories
- **THEN** the section shows only the generic description of the raster
