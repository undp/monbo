## ADDED Requirements

### Requirement: The geo file help marks the attributes the EUDR needs

The help panel of the geo file method ("Nombres de atributos aceptados") SHALL show the "EUDR" mark next to the name of each listed attribute whose field's effective `eudr` is true: the producer always, and the production, region, association and custom attributes when their field is marked. The ID, the area, the documents and the country SHALL never carry it. While the country's fields are `null`, the default configuration's EUDR fields SHALL be marked. Under the table, next to the line that explains the asterisk, a line SHALL say what the mark means: «EUDR: dato necesario para la debida diligencia EUDR; no es obligatorio para cargar el archivo.» / "EUDR: data needed for the EUDR due diligence; not required to upload the file." The mark SHALL NOT change which attributes are read or required.

#### Scenario: The default fields

- **WHEN** the user opens the help panel of card 2 in Spanish with the default fields
- **THEN** «Nombre productor», «Fecha producción», «Cantidad producción», «Unidad cantidad producción» and «Tipo de cultivo» carry the mark, and «ID de la parcela», «Región» and «Documentos» don't

#### Scenario: A custom field marked for the EUDR

- **WHEN** CO marks the optional `cert_rfa` for the EUDR and the user opens the help panel
- **THEN** its row shows its label with the mark and without the asterisk

#### Scenario: Without the country's fields

- **WHEN** the fields failed to load and the user opens the help panel
- **THEN** the default configuration's EUDR attributes carry the mark
