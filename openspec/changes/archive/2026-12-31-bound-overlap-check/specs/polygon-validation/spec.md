## ADDED Requirements

### Requirement: The overlap check has an upper limit

`POST /polygons_validation/validate` SHALL visit each pair of farms whose bounding boxes
touch at most once, and SHALL refuse a request with more than **50,000** such pairs
with 400 and a coded refusal `too_many_overlaps` whose params carry the limit (`max`),
before measuring any overlap. The refusal SHALL use the shape `code`, `message`,
`params`, so the web can show it in the user's language. Below the limit, the overlaps
reported, their order, percentages and areas SHALL be exactly what they are today.

#### Scenario: Too many overlapping farms

- **WHEN** the farms of one request have more than 50,000 pairs whose bounding boxes
  touch
- **THEN** the response is 400 with the code `too_many_overlaps` and `max` 50000, and
  no overlap is measured

#### Scenario: A dense real grid is validated

- **WHEN** 5,000 neighbouring farms of a cadastral grid are validated
- **THEN** they are validated, with their overlaps as today

#### Scenario: The same file uploaded twice

- **WHEN** an upload contains the same 5,000 farms twice
- **THEN** they are validated, and each duplicate pair is reported as an overlap
