## MODIFIED Requirements

### Requirement: A farm's class in a category

Where a view gives a farm one class in a category from the classes of the category's layers (the
PDF report's category card and the report page's farm list), a farm SHALL be `flagged` in the
category when any of the category's layers classifies it `flagged`; otherwise `ok` when at least
one of them classifies it `ok`; otherwise `unknown`. A layer without a result for the farm, or
whose pixel is larger than the farm (not assessable), SHALL NOT turn an `ok` from another layer of
the category into `unknown`. A category with no layer for the farm SHALL be `unknown`.

#### Scenario: A finding in one of two layers

- **WHEN** a farm is `ok` in GFW and `flagged` in TMF, both in Deforestación
- **THEN** it is `flagged` in Deforestación

#### Scenario: No data next to an ok layer

- **WHEN** a farm is `ok` in GFW and `unknown` in TMF
- **THEN** it is `ok` in Deforestación

#### Scenario: A finding next to no data

- **WHEN** a farm is `unknown` in GFW and `flagged` in TMF
- **THEN** it is `flagged` in Deforestación

#### Scenario: No data does not count as ok

- **WHEN** a farm is `unknown` in GFW and in TMF
- **THEN** it is `unknown` in Deforestación

#### Scenario: Every layer ok

- **WHEN** a farm is `ok` in GFW and in TMF
- **THEN** it is `ok` in Deforestación
