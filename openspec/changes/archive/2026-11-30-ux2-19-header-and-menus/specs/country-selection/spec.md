## MODIFIED Requirements

### Requirement: Country selector in the header

On every page, the start page included, the header SHALL show the selected country's name, placed to the left of the language menu, as a control that lists the available countries. The name SHALL show on every screen width, cut with an ellipsis when it doesn't fit. The header SHALL NOT show the selector when no country is selected. Changing the country from the header SHALL ask for the same confirmation as anywhere else. The country SHALL NOT be repeated in the flow header.

#### Scenario: Selector shows the current country

- **WHEN** the selected country is CO, the language is Spanish, and the user is on `/polygons-validation`
- **THEN** the header shows "Colombia" to the left of the language icon

#### Scenario: Follows the start page's pills

- **WHEN** the user chooses the Costa Rica pill on the start page and then opens stage 1
- **THEN** the header shows "Costa Rica"

#### Scenario: Shown on the start page

- **WHEN** a country is selected and the user is on the start page
- **THEN** the header shows the country selector with the country's name

#### Scenario: Phone

- **WHEN** the selected country is CO and the viewport is 390 px wide
- **THEN** the header shows "Colombia" next to the pin, without horizontal scroll

#### Scenario: Hidden on the start page

- **WHEN** no country is selected and the user is on the start page
- **THEN** the header shows no country selector
