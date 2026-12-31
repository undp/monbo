## ADDED Requirements

### Requirement: A validation refused for too many overlaps says why

When `POST /polygons_validation/validate` refuses the farms with `too_many_overlaps`
(see `polygon-validation`, "The overlap check has an upper limit"), the polygons
validation page and the territorial analysis page SHALL show, instead of the generic
error, a message in the page's language that says there are too many farms stacked on
the same place and suggests checking for repeated farms or a file uploaded several
times. Any other validation error SHALL keep the generic message.

#### Scenario: Too many overlaps, in Spanish

- **WHEN** the validation is refused with `too_many_overlaps` on a page in Spanish
- **THEN** the notice reads «Hay demasiadas parcelas encimadas en un mismo lugar.
  Revisa si hay parcelas repetidas o si subiste el mismo archivo varias veces.»

#### Scenario: Another validation error

- **WHEN** the validation fails for any other reason
- **THEN** the notice shows the generic error, as today
