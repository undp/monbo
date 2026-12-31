## ADDED Requirements

### Requirement: The upload says when it is over the limits

When `POST /farms/parse` refuses the farms with `too_many_farms`, `area_over_limit` or
`too_many_vertices` (see `farm-geometry`, "A parse request has an upper limit on
farms, area and vertices"), the upload page SHALL show, in its error notice, a message
in the page's language, never the API's English `message`. The message SHALL name the
farm by its ID when the refusal carries one, and SHALL state the limit with its
thousands grouped as the page's language writes them. Every code SHALL have a message
in Spanish and in English.

#### Scenario: A farm over the area limit, in Spanish

- **WHEN** `POST /farms/parse` refuses with `area_over_limit` for farm `F08` and
  `maxHa` 10000, on a page in Spanish
- **THEN** the notice reads «La parcela F08 supera el máximo de 10.000 ha.»

#### Scenario: A farm with too many vertices, in English

- **WHEN** `POST /farms/parse` refuses with `too_many_vertices` for farm `F08` and
  `maxVertices` 50000, on a page in English
- **THEN** the notice reads "The polygon of farm F08 has more than 50,000 vertices."

#### Scenario: Too many farms

- **WHEN** `POST /farms/parse` refuses with `too_many_farms` and `max` 5000, on a page
  in Spanish
- **THEN** the notice reads «Puedes subir hasta 5.000 parcelas a la vez. Sube las
  parcelas en partes.»
