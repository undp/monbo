## ADDED Requirements

### Requirement: One verdict per farm across temporal categories

The web SHALL compute a farm's verdict, in the classification module, from the classes of its analysed layers whose category is `temporal` or unknown (not among the country's categories). The verdict SHALL be:

- `flagged` ("Requiere verificación") when any of those layers is `flagged`, whatever the other layers say;
- otherwise `unknown` ("Sin dato") when any of those layers is `unknown`;
- otherwise `ok` ("Sin pérdida detectada").

Layers of a non-temporal category SHALL NOT count toward the verdict. A farm with none of those layers SHALL have no verdict. No view SHALL compute a verdict with its own rule.

#### Scenario: No loss

- **WHEN** the threshold is 0 and a farm's results for GFW and TMF (both `deforestation`, temporal) are `0` and `0`
- **THEN** its verdict is `ok`

#### Scenario: Any loss

- **WHEN** the threshold is 0 and a farm's results for GFW and TMF are `0.000001` and `0`
- **THEN** its verdict is `flagged`

#### Scenario: Layers disagree

- **WHEN** the threshold is 0 and a farm's results for GFW and TMF are `0` and `0.002`, or `0.591` and `0.373`
- **THEN** its verdict is `flagged`

#### Scenario: Missing data without loss

- **WHEN** a farm's result for GFW is `null` and for TMF is `0`
- **THEN** its verdict is `unknown`

#### Scenario: Missing data with loss

- **WHEN** a farm's result for GFW is `null` and for TMF is `0.05`, with threshold 0
- **THEN** its verdict is `flagged`

#### Scenario: Non-temporal categories don't count

- **WHEN** a farm is `ok` on every deforestation layer and `flagged` on an agricultural-frontier layer (non-temporal)
- **THEN** its verdict is `ok`

#### Scenario: A layer whose category is unknown

- **WHEN** a farm is `ok` on GFW and has a result for a layer whose category is no longer among the country's categories
- **THEN** its verdict is `unknown`

#### Scenario: No temporal layer

- **WHEN** the only analysed layers of a farm belong to non-temporal categories
- **THEN** the farm has no verdict
