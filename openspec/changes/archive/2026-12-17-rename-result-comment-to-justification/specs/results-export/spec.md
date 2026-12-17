## ADDED Requirements

### Requirement: Exports carry the polygon's justification

The layer-analysis exports SHALL carry each farm's justification (see `territorial-analysis`, "A
polygon's result can carry a justification"), exactly as stored:

- The Excel export SHALL add one last column, after the country's upload template columns and the
  results' columns, headed "Justificación" ("Justification" in English), with each farm's justification as text
  and an empty cell for a farm without one. The column SHALL be written only when at least one
  exported farm has a justification.
- The GeoJSON exports (the stage 2 download and the report's) SHALL add to the properties of each
  feature whose farm has a justification a "Justificación" ("Justification") property with it. A feature whose farm
  has no justification SHALL NOT have the property.
- The report's per-farm GeoJSON link SHALL NOT carry the justification.

Uploading an Excel export with justifications as a farms file SHALL give back the same farms, ignoring the
justification column as it ignores the results' columns. An export without justifications SHALL be written
exactly as before this requirement.

#### Scenario: Excel with a justification

- **WHEN** CO-0002 has the justification "Acta adjunta.", CO-0003 has none, and the layer results are
  exported to Excel in Spanish
- **THEN** the last header is "Justificación", CO-0002's last cell is "Acta adjunta." and CO-0003's
  is empty

#### Scenario: Excel without justifications

- **WHEN** no exported farm has a justification
- **THEN** the Excel has no "Justificación" column

#### Scenario: GeoJSON with a justification

- **WHEN** the same farms are exported to GeoJSON in English
- **THEN** CO-0002's feature has `"Justification": "Acta adjunta."` and CO-0003's feature has no
  `Justification` property

#### Scenario: The report's GeoJSON

- **WHEN** the user downloads the report's GeoJSON with CO-0002 ticked
- **THEN** CO-0002's feature has the "Justificación" property

#### Scenario: The PDF's GeoJSON link

- **WHEN** CO-0002 has a justification and its sheet is printed
- **THEN** the sheet's GeoJSON link does not contain the justification

#### Scenario: Uploading the export again

- **WHEN** an Excel export with justifications is uploaded again as a farms file
- **THEN** the farms parse as before, and no polygon has a justification

#### Scenario: A justification with the country's custom fields

- **WHEN** the country has the custom field `cert_rfa`, CO-0002 has the justification "Acta adjunta.",
  and the layer results are exported to Excel and uploaded again with the same fields
- **THEN** the "Justificación" column comes after the template's columns (`cert_rfa` among them) and
  the results' columns, and the farms parse with their `cert_rfa` value and no justification

## REMOVED Requirements

### Requirement: Exports carry the polygon's comment

**Reason**: Replaced by "Exports carry the polygon's justification", in the words the interface now uses.

**Migration**: None. No data is stored.
