## ADDED Requirements

### Requirement: Coverage periods filled from the layer years

`uv run python -m app.modules.layers.coverage_periods --root <dir> [--dry-run]` SHALL fill, in every index of a layers root (the flat `index.json`, or each registered country's `<CC>/index.json`), each layer's missing coverage period from its years: `period_start` SHALL be `<baseline>-01-01` and `period_end` SHALL be `<compared_against>-12-31`. For a layer whose `attributes_filename` is `gfw.json` or `tmf.json`, `period_start` SHALL be 1 January of the year after `baseline`, because those rasters only keep loss after the baseline year.

The command SHALL only fill a field that is missing or `null`; a field already set SHALL NOT change. It SHALL leave untouched a layer without both years (a non-temporal category), a layer whose years or stored period are invalid, and a layer whose resulting period would start after it ends, logging a warning for each invalid or inverted one. It SHALL print every field it fills as country, layer id, field, old value and new value, write an index only when one of its entries changed, and be idempotent. With `--dry-run` it SHALL print the same changes and write nothing.

`tools/layers-ops/layers-ops.sh <env> periods [--dry-run]` SHALL apply the same rule to every country registered in the environment's share, without redeploying or restarting the API. It SHALL upload only the indexes that changed, each under a lease on that `<CC>/index.json` and only if its ETag is still the one downloaded; otherwise it SHALL skip that country's upload, report it, and exit non-zero. `periods unlock CC` SHALL release a stale lease on `CC/index.json` after confirmation.

#### Scenario: National layer gets its period

- **WHEN** CO's IDEAM layer has `baseline: "2020"`, `compared_against: "2023"` and no period, and the operator runs the command
- **THEN** its entry has `period_start: "2020-01-01"` and `period_end: "2023-12-31"`, and the output names CO, the layer id and both fields

#### Scenario: GFW on a share without a period

- **WHEN** EC's GFW layer (`attributes_filename: "gfw.json"`, `baseline: "2020"`, `compared_against: "2023"`) has `period_start` and `period_end` `null`
- **THEN** the command sets `period_start: "2021-01-01"` and `period_end: "2023-12-31"`

#### Scenario: A period already set is kept

- **WHEN** a layer has `period_start: "2019-06-01"` set by an admin and `period_end: null`
- **THEN** the command keeps `period_start: "2019-06-01"` and only fills `period_end`

#### Scenario: Non-temporal layer untouched

- **WHEN** a layer has `baseline: null` and `compared_against: null`
- **THEN** the command leaves its period fields as they were

#### Scenario: Second run changes nothing

- **WHEN** the command runs twice on the same root
- **THEN** the second run reports no changes and doesn't rewrite any index

#### Scenario: Dry run writes nothing

- **WHEN** the operator runs the command with `--dry-run`
- **THEN** it prints the changes it would make and every index file is byte-for-byte unchanged

#### Scenario: Admin edit during the share upload

- **WHEN** CO's `index.json` on the share changes between the command's download and its upload
- **THEN** the command doesn't upload CO's index, still uploads the other changed countries, reports CO, and exits non-zero
