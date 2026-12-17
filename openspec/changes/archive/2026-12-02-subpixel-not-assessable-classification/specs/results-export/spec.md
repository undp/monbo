## ADDED Requirements

### Requirement: A not-assessable result is exported as such

The Excel and GeoJSON exports of the layer analysis SHALL write a not-assessable result (see `result-classification`) as "No evaluable a N m" / "Not assessable at N m", as text, in both of that layer's columns (finding and result), in the user's language. They SHALL NOT write its ratio as a finding.

#### Scenario: Excel, sub-pixel farm

- **WHEN** a 40 m² farm with a result of `0` on a 30 m layer is exported to Excel in Spanish
- **THEN** both of that layer's cells read "No evaluable a 30 m", and its row is still exported

#### Scenario: GeoJSON, English

- **WHEN** the same farm is exported to GeoJSON in English
- **THEN** both of that layer's properties read "Not assessable at 30 m"
