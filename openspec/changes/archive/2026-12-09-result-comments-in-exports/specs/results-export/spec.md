## ADDED Requirements

### Requirement: Exports carry the polygon's comment

The layer-analysis exports SHALL carry each farm's result comment (see `territorial-analysis`, "A
polygon's result can carry a comment"), exactly as stored:

- The Excel export SHALL add one last column, after the results' columns, headed "Comentario"
  ("Comment" in English), with each farm's comment as text and an empty cell for a farm without
  one. The column SHALL be written only when at least one exported farm has a comment.
- The GeoJSON exports (the stage 2 download and the report's) SHALL add to the properties of each
  feature whose farm has a comment a "Comentario" ("Comment") property with it. A feature whose farm
  has no comment SHALL NOT have the property.
- The report's per-farm GeoJSON link SHALL NOT carry the comment.

Uploading an Excel export with comments as a farms file SHALL give back the same farms, ignoring the
comment column as it ignores the results' columns. An export without comments SHALL be written
exactly as before this requirement.

#### Scenario: Excel with a comment

- **WHEN** CO-0002 has the comment "Acta adjunta.", CO-0003 has none, and the layer results are
  exported to Excel in Spanish
- **THEN** the last header is "Comentario", CO-0002's last cell is "Acta adjunta." and CO-0003's
  is empty

#### Scenario: Excel without comments

- **WHEN** no exported farm has a comment
- **THEN** the Excel has no "Comentario" column

#### Scenario: GeoJSON with a comment

- **WHEN** the same farms are exported to GeoJSON in English
- **THEN** CO-0002's feature has `"Comment": "Acta adjunta."` and CO-0003's feature has no
  `Comment` property

#### Scenario: The report's GeoJSON

- **WHEN** the user downloads the report's GeoJSON with CO-0002 ticked
- **THEN** CO-0002's feature has the "Comentario" property

#### Scenario: The PDF's GeoJSON link

- **WHEN** CO-0002 has a comment and its sheet is printed
- **THEN** the sheet's GeoJSON link does not contain the comment

#### Scenario: Uploading the export again

- **WHEN** an Excel export with comments is uploaded again as a farms file
- **THEN** the farms parse as before, and no polygon has a comment
