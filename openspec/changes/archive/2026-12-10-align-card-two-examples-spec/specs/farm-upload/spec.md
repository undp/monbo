## MODIFIED Requirements

### Requirement: Each card has example files

Cards 1 to 3 SHALL offer example files that upload without errors under the selected country's fields, in the user's language:
- card 1: the country's template filled in, with coordinates, generated in the browser (see "The Excel examples are generated from the country's fields");
- card 2: a GeoJSON generated in the browser, and a zipped Shapefile only when it uploads under the country's fields (see "Card 2's examples follow the country's fields"), both with the accepted attribute names;
- card 3: a KML whose placemark names are the IDs, and its Excel, the country's option 3 template filled in, generated in the browser.

No card SHALL offer an example that doesn't upload under the selected country's fields. The example farms SHALL NOT carry a producer country, so they upload whatever country is selected.

#### Scenario: Uploading the option 3 examples

- **WHEN** the user downloads both card 3 examples and drops them on card 3
- **THEN** their farms are added to the list without errors

#### Scenario: Card 1's example in a configured country

- **WHEN** CO requires the custom field `rfa` and the user downloads card 1's example and drops it on card 1
- **THEN** its five farms are added to the list without errors, each with a value for `rfa`

#### Scenario: Card 2 in a country whose required fields the Shapefile lacks

- **WHEN** CO requires the custom field `rfa`
- **THEN** card 2 offers the GeoJSON example and no Shapefile example
