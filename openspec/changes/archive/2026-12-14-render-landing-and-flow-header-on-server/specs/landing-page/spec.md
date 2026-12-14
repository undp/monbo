## ADDED Requirements

### Requirement: The start page comes from the server

The start page (`/` and `/en`) SHALL be rendered on the server: the HTML the server sends SHALL hold
the hero, the three step cards with their titles and links, and the start bar, without waiting for
`GET /config`, for the selected country or for scripts to load. What depends on the browser (the
selected country's pill, the countries list) MAY fill in after hydration.

#### Scenario: The cards are in the HTML

- **WHEN** the server's HTML for `/` is fetched without running scripts
- **THEN** it contains "Valida tus polígonos" and the titles of the other two step cards

#### Scenario: A slow configuration

- **WHEN** `GET /config` takes 5 s to answer and the user opens `/`
- **THEN** the step cards are shown without waiting for it
