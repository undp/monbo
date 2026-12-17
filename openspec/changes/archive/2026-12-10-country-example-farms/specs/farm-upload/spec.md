## ADDED Requirements

### Requirement: Example farms are placed in the selected country

Card 1's Excel example and card 2's GeoJSON example SHALL place their five farms (four polygons and a point, with today's shapes) in a coffee-growing area of the selected country, and their `region` SHALL name that area:

| Country | Card 1's Excel | Card 2's GeoJSON |
|---|---|---|
| CO | Caldas, around Chinchiná | Risaralda |
| EC | Loja, around Catacocha | Zamora Chinchipe |
| CR | Heredia (as before) | Alajuela (as before) |

A country without places of its own SHALL get Costa Rica's farms and regions. Costa Rica's files SHALL stay as before this requirement, so the default fixtures keep matching. Card 3's examples SHALL NOT change.

#### Scenario: Colombia

- **WHEN** CO is selected and the user downloads card 1's example
- **THEN** the five farms have region «Caldas» and coordinates around longitude -75.61, latitude 4.98, and validating them in CO flags none as outside the declared country

#### Scenario: Ecuador GeoJSON

- **WHEN** EC is selected and the user downloads card 2's GeoJSON example
- **THEN** the five features have region «Zamora Chinchipe» and coordinates around longitude -78.96, latitude -4.07

#### Scenario: A country without places

- **WHEN** a country other than CO, EC and CR is selected and the user downloads card 1's example
- **THEN** the farms are Costa Rica's, in Heredia
