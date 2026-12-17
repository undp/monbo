## MODIFIED Requirements

### Requirement: Module pages require a selected country

Every page under `/polygons-validation`, `/territorial-analysis`, and `/report-generation`, including their sub-pages, SHALL redirect to the start page when no country is selected. After that redirect the start page SHALL show the country explanation (`landing-page`, "Country explanation before starting"), so the user knows why they are there. The redirect SHALL NOT happen before the stored selection has been read. The start page and the admin pages SHALL NOT require a selected country.

#### Scenario: Direct link without a country

- **WHEN** a user in a new tab opens `/polygons-validation/upload-data`
- **THEN** they are redirected to the start page, which shows the country explanation

#### Scenario: Admin unaffected

- **WHEN** a user in a new tab opens `/admin/layers`
- **THEN** the admin page is shown without asking for a country

#### Scenario: Reload with a stored country

- **WHEN** Ecuador is the country of the tab session and the user reloads `/polygons-validation/upload-data`
- **THEN** the page is shown, with no redirect and no country explanation

### Requirement: Country selector in the header

On every page except the start page and the admin pages, the header SHALL show the selected country's name, placed to the left of the language menu, as a control that lists the available countries. The name SHALL show on every screen width, cut with an ellipsis when it doesn't fit. The header SHALL NOT show the selector when no country is selected, nor on the start page, where the start bar's pills show and change the country. Changing the country from the header SHALL ask for the same confirmation as anywhere else. The country SHALL NOT be repeated in the flow header.

#### Scenario: Selector shows the current country

- **WHEN** the selected country is CO, the language is Spanish, and the user is on `/polygons-validation`
- **THEN** the header shows "Colombia" to the left of the language icon

#### Scenario: Follows the start page's pills

- **WHEN** the user chooses the Costa Rica pill on the start page and then opens stage 1
- **THEN** the header shows "Costa Rica"

#### Scenario: Shown on the start page

- **WHEN** a country is selected and the user is on the start page
- **THEN** the start bar's highlighted pill shows the country, and the header shows no country selector

#### Scenario: Phone

- **WHEN** the selected country is CO, the user is on `/polygons-validation` and the viewport is 390 px wide
- **THEN** the header shows "Colombia" next to the pin, without horizontal scroll

#### Scenario: Hidden on the start page

- **WHEN** Colombia is selected and the user is on `/` or `/en`
- **THEN** the header shows no country selector

#### Scenario: No country selected

- **WHEN** no country is selected and the user is on `/documentation`
- **THEN** the header shows no country selector
