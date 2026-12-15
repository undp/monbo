## ADDED Requirements

### Requirement: Admin manages a layer's coverage period and dataset

`GET /admin/layers` SHALL include each layer's `period_start`, `period_end`, `dataset_version` and `dataset_release_date`, `null` when unknown or when the stored value is invalid (the layer then has `layer_issue: invalid_fields`). `POST /admin/layers` and `PUT /admin/layers/{id}` SHALL accept the same four fields, optional and `null` by default, store them in the session country's `index.json` under those names, and, as with every other editable field, a `PUT` SHALL replace them (an omitted field is cleared). A blank `dataset_version` SHALL be stored as `null`. The API SHALL answer 422 and write nothing when a date is not an ISO `yyyy-mm-dd` calendar date with a year from 1900 to 2100, when `period_start` is later than `period_end`, or when `dataset_version` is longer than 100 characters.

#### Scenario: Save and read back

- **WHEN** a CO admin edits GFW with `period_start: "2021-01-01"`, `period_end: "2023-12-31"`, `dataset_version: "GFC-2023-v1.11"` and `dataset_release_date: "2024-04-04"`
- **THEN** `CO/index.json` stores those four values, `GET /admin/layers` returns them, `GET /maps?country=CO` returns them in camelCase, and EC's and CR's GFW are unchanged

#### Scenario: Invalid date

- **WHEN** an admin posts `period_end: "2023-02-30"` or `dataset_release_date: "2024/04/04"`
- **THEN** the response is 422 and nothing is written

#### Scenario: Start after end

- **WHEN** an admin posts `period_start: "2024-01-01"` and `period_end: "2023-12-31"`
- **THEN** the response is 422 and nothing is written

#### Scenario: Unknown values

- **WHEN** an admin creates a layer without the four fields
- **THEN** the layer is created with the four fields `null`

#### Scenario: Invalid stored value in the admin listing

- **WHEN** a hand edit leaves CO's layer 7 with `period_start: 2021`
- **THEN** `GET /admin/layers` answers 200 and shows layer 7 with `period_start: null` and `layer_issue: "invalid_fields"`
