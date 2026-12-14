## ADDED Requirements

### Requirement: A layer's title reads apart from its category

In the scope and limits section, each layer's expandable title SHALL be announced to assistive
technology as its name, a comma and its category ("Global Forest Watch, Deforestación"), never
with the two words glued together. The comma SHALL NOT be visible: the name and the category chip
keep their look.

#### Scenario: A screen reader on a layer's title

- **WHEN** a screen reader reaches Global Forest Watch's title in the scope and limits section
- **THEN** it reads "Global Forest Watch, Deforestación", not "Global Forest WatchDeforestación"

#### Scenario: What sighted users see

- **WHEN** the section renders
- **THEN** the title shows "Global Forest Watch" and the "Deforestación" chip, with no visible comma
