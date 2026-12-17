## ADDED Requirements

### Requirement: A rendered report depends on the ticked polygons' justifications

The justifications of the ticked polygons SHALL be part of what identifies a rendered PDF: every render
request (the preview, the complete report, the separated reports and a large report's ZIP) SHALL
carry them, and a PDF rendered before one of them was added, edited or deleted SHALL NOT be reused.
After a preview was shown, such a change SHALL leave it stale, as "A changed choice leaves the
preview stale" states for the choice. A justification on a polygon that is not ticked SHALL NOT be sent
to the worker and SHALL NOT make the preview stale. Changing a justification SHALL NOT fetch the images
again.

#### Scenario: Sent with the report

- **WHEN** F01 is ticked and has the justification "Acta adjunta." and the complete report is rendered
- **THEN** the render request carries `{ F01: "Acta adjunta." }`

#### Scenario: Sent with the ZIP's start

- **WHEN** the report is large and its ZIP is built
- **THEN** the ZIP's start carries the ticked polygons' justifications

#### Scenario: Justification changed after the preview

- **WHEN** the preview is shown and the user adds a justification to a ticked polygon
- **THEN** the preview is stale, and the images are not fetched again

#### Scenario: Justification on an unticked polygon

- **WHEN** the preview is shown and the user adds a justification to a polygon that is not ticked
- **THEN** the preview is not stale and the render requests carry no justification for it

## REMOVED Requirements

### Requirement: A rendered report depends on the ticked polygons' comments

**Reason**: Replaced by "A rendered report depends on the ticked polygons' justifications", in the words the interface now uses.

**Migration**: None. No data is stored.
