## MODIFIED Requirements

### Requirement: Layers carry their coverage period and dataset

Each index entry SHALL accept four optional, language-independent fields: `period_start` and `period_end` (the first and last day of the changes the layer counts), `dataset_version` (the source dataset's version as its provider names it) and `dataset_release_date` (the dataset's publication date). A missing key SHALL mean `null`. Dates SHALL be strings in ISO form `yyyy-mm-dd`, real calendar dates with a year from 1900 to 2100; `dataset_version` SHALL be a string of 1 to 100 characters. When both are set, `period_start` SHALL NOT be later than `period_end`. Each field SHALL be independent of the others and of the layer's category.

`GET /maps` SHALL return them as `periodStart`, `periodEnd`, `datasetVersion` and `datasetReleaseDate`, always present, `null` when unknown, and declared required in the OpenAPI. A stored value that breaks these rules SHALL count as an invalid index field: the layer SHALL be hidden from `GET /maps` and `GET /countries`, tagged `layer_issue: invalid_fields` naming that field, and logged once, like any other invalid index field; it SHALL still resolve by id for analysis, tiles and images. These fields SHALL NOT change any analysis result.

#### Scenario: GFW serves its period and version

- **WHEN** CO's GFW entry has `period_start: "2021-01-01"`, `period_end: "2023-12-31"`, `dataset_version: "GFC-2023-v1.11"` and `dataset_release_date: null`
- **THEN** `GET /maps?country=CO` returns GFW with `periodStart: "2021-01-01"`, `periodEnd: "2023-12-31"`, `datasetVersion: "GFC-2023-v1.11"` and `datasetReleaseDate: null`

#### Scenario: Layer that predates the fields

- **WHEN** CO's layer 2 has none of the four keys
- **THEN** `GET /maps?country=CO` lists it with the four fields as `null`

#### Scenario: Invalid stored date

- **WHEN** a hand edit leaves CO's layer 7 with `period_start: "2021-13-01"`, `period_start: 2021`, `dataset_release_date: "01/02/2024"` or `dataset_version: 3`
- **THEN** `GET /maps?country=CO` answers 200 without layer 7, CO's other layers are listed, and layer 7 is tagged `layer_issue: invalid_fields`

#### Scenario: Inverted stored period

- **WHEN** a hand edit leaves CO's layer 7 with `period_start: "2023-12-31"` and `period_end: "2021-01-01"`
- **THEN** `GET /maps?country=CO` doesn't list layer 7, and it is tagged `layer_issue: invalid_fields`

#### Scenario: Git-tracked public layers

- **WHEN** the API serves the Git-tracked flat layout
- **THEN** GFW (id 0) and TMF (id 1) are listed with the period `2021-01-01` to `2023-12-31`, versions `GFC-2023-v1.11` and `TMF v1_2023`, and `datasetReleaseDate: null`; the national layers are listed with the period derived from their years (id 2 `2020-01-01` to `2022-12-31`, ids 3 and 4 `2020-01-01` to `2023-12-31`, id 5 `2021-01-01` to `2022-12-31`) and `datasetVersion` and `datasetReleaseDate` `null`
