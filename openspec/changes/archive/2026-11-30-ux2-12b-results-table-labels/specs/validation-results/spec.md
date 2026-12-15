## ADDED Requirements

### Requirement: The results count follows the search and the filters

The stage 1 results section's subtitle SHALL say how many elements the results hold and, as today,
how many are polygons and how many points. While the page's search or a column filter narrows the
selected tab, the subtitle SHALL instead say "<shown> de <total> elementos", where `<shown>` is the
number of rows the table lists and `<total>` the selected tab's count (the number its tab shows).

#### Scenario: No search

- **WHEN** the results hold 7 farms, 2 polygons and 5 points, and nothing narrows the table
- **THEN** the subtitle reads "7 elementos · 2 polígonos y 5 puntos"

#### Scenario: A search leaves one row

- **WHEN** the inconsistent tab holds 5 farms and the user searches "Marta", which matches one of them
- **THEN** the subtitle reads "1 de 5 elementos"

#### Scenario: A column filter

- **WHEN** the inconsistent tab holds 5 farms and Estado's menu keeps only "Error de geometría", which
  2 of them have
- **THEN** the subtitle reads "2 de 5 elementos"
