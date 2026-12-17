## MODIFIED Requirements

### Requirement: Dark header on the start page only

On the start page the header SHALL be drawn over the hero, without a solid background, with the white version of the logo and its navigation, country selector and language menu in white. Once a country is selected the header SHALL show the country selector on the start page too. Every other page SHALL keep the light header with its country selector.

#### Scenario: Start page header

- **WHEN** the user is on `/` and has chosen Colombia
- **THEN** the header shows the white logo, the PNUD mark, the navigation links, "Colombia" and the language menu over the hero, in white

#### Scenario: Start page before choosing a country

- **WHEN** the user is on `/` and no country is selected
- **THEN** the header shows no country selector

#### Scenario: Other pages unchanged

- **WHEN** the user goes from `/` to `/polygons-validation/upload-data`
- **THEN** the header has its light background and shows the selected country
