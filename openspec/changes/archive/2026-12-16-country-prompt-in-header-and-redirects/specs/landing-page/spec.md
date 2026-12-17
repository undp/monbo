## MODIFIED Requirements

### Requirement: Dark header on the start page only

On the start page the header SHALL be drawn over the hero, without a solid background, with the white version of the logo and its navigation and language menu in white. The header SHALL NOT show the country selector on the start page, with or without a selected country: the start bar is where the country is chosen there. Every other page SHALL keep the light header with its country selector.

#### Scenario: Start page header

- **WHEN** the user is on `/` and has chosen Colombia
- **THEN** the header shows the white logo, the PNUD mark, the navigation links and the language menu over the hero, in white, and no country selector

#### Scenario: Start page before choosing a country

- **WHEN** the user is on `/` and no country is selected
- **THEN** the header shows no country selector

#### Scenario: Other pages unchanged

- **WHEN** the user goes from `/` to `/polygons-validation/upload-data`
- **THEN** the header has its light background and shows the selected country
