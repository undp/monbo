## MODIFIED Requirements

### Requirement: One classification of a layer result

The web SHALL classify a farm's result for a layer as `ok`, `flagged` or `unknown` with one function, from the result's `value` and a rule made of a polarity (`avoid` or `required`) and a threshold in percent. The finding SHALL be `value` for `avoid` and `1 − value` for `required`; for `required`, a `value` within 1e-10 of 1 SHALL have a finding of 0, since the API adds up a fully covered farm's pixels with that rounding error. A result SHALL be `flagged` when 100 × finding is strictly greater than the threshold, and `ok` otherwise. A finding SHALL count as above the threshold only when it exceeds it by more than floating-point rounding error, so a result exactly on the threshold is never flagged, whatever the size of the threshold. A `value` of `null`, or a farm with no result for that layer, SHALL be `unknown`, whatever the rule.

#### Scenario: Avoid polarity above the threshold

- **WHEN** a result of `0.05` is classified with polarity `avoid` and a threshold of 2
- **THEN** it is `flagged`

#### Scenario: Avoid polarity below the threshold

- **WHEN** a result of `0.005` is classified with polarity `avoid` and a threshold of 2
- **THEN** it is `ok`

#### Scenario: Required polarity

- **WHEN** a result of `0.9` is classified with polarity `required` and a threshold of 5
- **THEN** its finding is `0.1` and it is `flagged`
- **AND** a result of `1` with the same rule is `ok`

#### Scenario: A value exactly on the threshold

- **WHEN** a result of `0.07` is classified with polarity `avoid` and a threshold of 7, or a result of `0.58` with polarity `required` and a threshold of 42
- **THEN** both are `ok`, although `100 × 0.07` and `100 × (1 − 0.58)` are a hair above the threshold in floating point

#### Scenario: A tiny threshold

- **WHEN** the threshold is 0.0000001 and polarity is `avoid`
- **THEN** a result of `0.000000001` is `ok` and a result of `0.0000000015` is `flagged`

#### Scenario: Threshold of zero

- **WHEN** the threshold is 0 and polarity is `avoid`
- **THEN** a result of `0` is `ok` and a result of `0.000001` is `flagged`

#### Scenario: No data

- **WHEN** a result's `value` is `null`, or the farm has no result for the layer
- **THEN** it is `unknown` for both polarities and any threshold

#### Scenario: Fully covered but for rounding

- **WHEN** a result of `0.999999999995` is classified with polarity `required` and a threshold of 0
- **THEN** its finding is `0` and it is `ok`
- **AND** a result of `0.999999999` with the same rule is `flagged`
- **AND** a result of `0.000000000005` with polarity `avoid` and a threshold of 0 is `flagged`
