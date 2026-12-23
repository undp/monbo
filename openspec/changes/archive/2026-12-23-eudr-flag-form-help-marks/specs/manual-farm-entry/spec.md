## ADDED Requirements

### Requirement: The manual form marks the data the EUDR needs

The manual farm form SHALL show a small "EUDR" mark in the label of each field whose effective `eudr` is true, as the template marks its columns: the producer always; the production date, the end date, the production quantity and its unit, the crop type, the region, the association and each custom field when their field is marked. The ID, a point's area and the documents SHALL never carry it. While the country's fields are `null`, the default configuration's EUDR fields SHALL be marked (producer, production date, production quantity and unit, crop type). A line under the form SHALL say what the mark means: «EUDR: dato necesario para la debida diligencia EUDR. Puedes agregar la parcela sin él.» / "EUDR: data needed for the EUDR due diligence. You can add the farm without it."

The mark SHALL NOT make a field mandatory nor move it between the two sections: a field marked for the EUDR and not required SHALL stay in «Opcionales», and an empty one SHALL NOT keep the farm from being added. The mark SHALL be part of the field's accessible name, after its label.

#### Scenario: The default fields

- **WHEN** a farm is drawn in a country with the default fields, in Spanish
- **THEN** «Nombre productor», «Fecha producción (inicio)», «Cantidad producción», «Unidad cantidad producción» and «Tipo de cultivo» carry the "EUDR" mark, and «ID», «Región» and the documents don't

#### Scenario: An optional field marked for the EUDR

- **WHEN** CO marks the optional `region` for the EUDR and a farm is drawn with no region
- **THEN** «Región» shows in «Opcionales» with the "EUDR" mark, and the farm is added

#### Scenario: A field not marked

- **WHEN** CO's `cropType` has `eudr: false`
- **THEN** «Tipo de cultivo» shows without the mark
