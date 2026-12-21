## ADDED Requirements

### Requirement: A refused upload says which farm failed and why

When `POST /farms/parse` refuses the farms with a coded refusal (see `upload-fields`, "Coded refusals of the parse route"), the upload page (the polygons validation and the territorial analysis) SHALL show, in its error notice, a message in the page's language for that code, built from its params: it SHALL name the farm by its ID when the refusal is about one farm, and say what to fix. The English `message` SHALL NOT be shown. Any other failure (no answer, a 5xx, a 422, or a body that isn't a coded refusal) SHALL keep the message "No se pudieron procesar los datos de las parcelas" / its English counterpart. Every code of the API SHALL have a message in Spanish and in English.

#### Scenario: The reported open ring

- **WHEN** the page is in Spanish and the API refuses with `open_ring` for `OPEN-RING-01`
- **THEN** the notice says "El polígono de la parcela OPEN-RING-01 no está cerrado: la última coordenada debe ser igual a la primera."

#### Scenario: A number in Spanish

- **WHEN** the page is in Spanish and the API refuses with `invalid_area` for `F02` and the value `3.50`
- **THEN** the notice names `F02` and `3.50` and says that in Spanish decimals are written with a comma

#### Scenario: A number in English

- **WHEN** the page is in English and the API refuses with `invalid_area` for `F02` and the value `3,50`
- **THEN** the notice names `F02` and `3,50` and says that in English decimals are written with a point

#### Scenario: No coded refusal

- **WHEN** the request fails without an answer, or with a 500
- **THEN** the notice says "No se pudieron procesar los datos de las parcelas"
