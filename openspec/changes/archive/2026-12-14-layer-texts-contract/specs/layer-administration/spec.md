## ADDED Requirements

### Requirement: A layer's texts are its name, acronym, coverage, source and update frequency

`POST /admin/layers` and `PUT /admin/layers/{id}` SHALL accept, per language, only the attributes
`name` and `alias` (required) and `coverage`, `source` and `updateFrequency` (optional). A body with
`resolution`, `contentDate`, `publishDate` or any other attribute SHALL be rejected with 422 and
nothing SHALL be written. The `alias` SHALL be the acronym alone: an alias that contains a year, a
number of exactly four digits from 1900 to 2100 not touching another digit, SHALL be rejected with
422 and the message "alias must not contain a year: the years come from the period", and nothing
SHALL be written. `GET /admin/layers` SHALL return each language's attributes with only those five
keys, also when the stored file holds others. A save SHALL write only those keys, so it drops any
other key the file held.

#### Scenario: Alias with years

- **WHEN** a CO admin posts a layer whose Spanish alias is "GFW 2021-2023"
- **THEN** the response is 422 with "alias must not contain a year: the years come from the
  period", and nothing is written

#### Scenario: An acronym with digits that aren't a year

- **WHEN** a CO admin posts a layer whose alias is "Sentinel-2" in both languages
- **THEN** the layer is created

#### Scenario: A removed attribute

- **WHEN** a CO admin posts a layer whose English attributes have `resolution: "30 x 30 meters"`
- **THEN** the response is 422 and nothing is written

#### Scenario: Old keys on disk

- **WHEN** layer 3's Spanish attributes file holds `contentDate: "2026"` and a CO admin lists the
  layers
- **THEN** layer 3's Spanish attributes have no `contentDate`, and saving the layer from the form
  writes a file without it
