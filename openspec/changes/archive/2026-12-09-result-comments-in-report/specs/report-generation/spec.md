## ADDED Requirements

### Requirement: A rendered report depends on the ticked polygons' comments

The comments of the ticked polygons SHALL be part of what identifies a rendered PDF: every render
request (the preview, the complete report, the separated reports and a large report's ZIP) SHALL
carry them, and a PDF rendered before one of them was added, edited or deleted SHALL NOT be reused.
After a preview was shown, such a change SHALL leave it stale, as "A changed choice leaves the
preview stale" states for the choice. A comment on a polygon that is not ticked SHALL NOT be sent
to the worker and SHALL NOT make the preview stale. Changing a comment SHALL NOT fetch the images
again.

#### Scenario: Sent with the report

- **WHEN** F01 is ticked and has the comment "Acta adjunta." and the complete report is rendered
- **THEN** the render request carries `{ F01: "Acta adjunta." }`

#### Scenario: Sent with the ZIP's start

- **WHEN** the report is large and its ZIP is built
- **THEN** the ZIP's start carries the ticked polygons' comments

#### Scenario: Comment changed after the preview

- **WHEN** the preview is shown and the user adds a comment to a ticked polygon
- **THEN** the preview is stale, and the images are not fetched again

#### Scenario: Comment on an unticked polygon

- **WHEN** the preview is shown and the user adds a comment to a polygon that is not ticked
- **THEN** the preview is not stale and the render requests carry no comment for it
