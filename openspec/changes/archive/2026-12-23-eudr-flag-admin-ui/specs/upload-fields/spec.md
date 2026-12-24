## ADDED Requirements

### Requirement: The fields page edits the EUDR flag

The admin's Fields page SHALL let the country's admin mark which fields the EUDR needs:

- each builtin or custom field's row SHALL have a fourth switch, «EUDR», after «En el reporte», showing the field's `eudr`. Its accessible name SHALL name the field («Marcar el campo {{name}} como necesario para la EUDR» / "Mark the field {{name}} as needed for the EUDR");
- the switch SHALL send only `{"eudr": <bool>}` through `PUT /admin/fields/{key}` and replace only the returned field, as the required and report switches do;
- while the field is disabled, the switch SHALL be locked with the reason «Activa el campo para cambiar esto.», like the required and report switches; while the file can't be written, with the file's reason;
- a fixed (core) field's row SHALL keep its text instead of switches and add «EUDR» to it when the field's `eudr` is true: «Siempre activo · Obligatorio · En el reporte · EUDR» for the producer and the coordinates;
- under the legend of field kinds, a line SHALL explain the flag: «EUDR: marca los datos que pide la debida diligencia EUDR. No los hace obligatorios: la plantilla los destaca y la carga avisa cuántas parcelas no los tienen. El productor y las coordenadas siempre lo son.» / "EUDR: marks the data the EUDR due diligence asks for. It doesn't make them required: the template highlights them and the upload says how many farms lack them. The producer and the coordinates always are."

#### Scenario: Marking a field

- **WHEN** CO's admin turns on «EUDR» on the «Región» row
- **THEN** `PUT /admin/fields/region` receives exactly `{"eudr": true}` and the row shows the switch on

#### Scenario: A disabled field

- **WHEN** `cropType` is disabled
- **THEN** its «EUDR» switch is off and locked, with the reason «Activa el campo para cambiar esto.»

#### Scenario: The fixed fields

- **WHEN** the admin opens the Fields page with the default fields in Spanish
- **THEN** the producer's and the coordinates' rows read «Siempre activo · Obligatorio · En el reporte · EUDR», and the ID's reads «Siempre activo · Opcional · En el reporte»

#### Scenario: The legend

- **WHEN** the admin opens the Fields page
- **THEN** the line explaining «EUDR» is shown under the legend of field kinds
