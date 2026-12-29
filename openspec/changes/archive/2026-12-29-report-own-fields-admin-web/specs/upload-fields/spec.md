## MODIFIED Requirements

### Requirement: Fields administration UI

The admin SHALL provide a report editor at `/[locale]/admin/reports/{id}`, opened from the report types page (`report-types`, "Report types administration UI"), that lists the fields in the report `{id}` of the session's country, the `fields` of `GET /admin/reports/{id}/fields`, in order, one per row. A builtin field out of the report SHALL NOT have a row. Its title SHALL be the report's name in the admin's language, from `GET /admin/reports`, and it SHALL offer a way back to «Informes» / «Reports». An id the country doesn't have SHALL show that the report doesn't exist, with the way back. The page SHALL say, under its title, «Elige qué columnas pide este informe, en qué orden, cuáles son obligatorias y cuáles salen en el PDF. Cada informe tiene sus propios campos.» / «Choose which columns this report asks for, in which order, which are required and which are printed in the PDF. Each report has its own fields.». The same design SHALL apply to every report, the built-in one included.

Each row SHALL show the field's label in the admin's language, what it is, as a chip: «Fijo» / «Fixed» (with a lock) for a core field, «Sugerido» / «Suggested» for a built-in one, «Propio» / «Custom» for one created for the report, and a custom field's type and key, and controls to move it up or down, to activate it in this report («Activo» / «Active»), to make it required («Obligatorio» / «Required») and to print it in the PDF («Sale en el PDF» / «In the PDF»). The «Activo» control SHALL send `PATCH /admin/reports/{id}/fields/{key}`. The required and PDF controls SHALL send `PUT /admin/reports/{id}/fields/{key}` with only their own flag, and the edit form SHALL send only the labels and example (only the label for `region` and `association`), never the flags or an unchanged default label. No row SHALL show a chip saying the field is not in the report.

Under the page's note about open tabs, a legend titled «Tipos de campo» / «Field kinds» SHALL list the three kinds and what each allows: «Fijo: siempre está en el informe; sólo puedes cambiar su posición.», «Sugerido: viene con Monbo; puedes agregarlo a este informe o quitarlo, activarlo, hacerlo obligatorio y mostrarlo en el PDF. Sólo Región y Asociación pueden cambiar de nombre.» and «Propio: lo creaste para este informe; puedes editarlo, desactivarlo o eliminarlo.» («Fixed: it's always in the report; you can only change its position.», «Suggested: it comes with Monbo; you can add it to this report or remove it, activate it, make it required and print it in the PDF. Only Region and Cooperative can be renamed.», «Custom: you created it for this report; you can edit, deactivate or delete it.»).

Moving a field SHALL send `PUT /admin/reports/{id}/fields` with the whole order of the listed fields and SHALL show the list the API returns. The first field SHALL NOT offer to move up and the last SHALL NOT offer to move down.

A core field SHALL show as locked. Instead of the three switches, its row SHALL say its fixed state as text: «Siempre activo» / «Always enabled», then «Obligatorio» / «Required» or «Opcional» / «Optional», then «Sale en el PDF» / «In the PDF», whether or not the fields file can be written. Its pencil SHALL be off-limits. A field whose «Activo» is off SHALL have its required and PDF controls off-limits. In the built-in report (`builtin: true`), the rows of `productionDate`, `production` and `cropType` SHALL have their three switches on and off-limits, with the reason «El informe EUDR siempre pide este dato.» / «The EUDR report always asks for this data.». A row SHALL NOT show the reason of an off-limits control as visible text. Instead, each off-limits switch and pencil SHALL say its reason in its tooltip, and the reason SHALL be its accessible description, while its accessible name stays the same: a core field's pencil says that the field is fixed and only its position can change, a field whose «Activo» is off has its required and PDF switches say «Activa el campo para cambiar esto.» / «Activate the field to change this.», the pencil of `productionDate`, `productionDateEnd`, `production` and `cropType` says that its name is fixed and it can't be edited, the «Activo» switch of `productionDateEnd`, while `productionDate` is off, says «Activa primero la fecha de producción.» / «Activate the production date first.», and in the built-in report the three switches of `productionDate`, `production` and `cropType` say the EUDR reason above. A control that is off-limits only while a write is pending SHALL carry no reason. The page's alert SHALL keep saying, once, why nothing can be changed when the fields file can't be written.

The page's main action SHALL be «Agregar campo» / «Add field», which SHALL open a menu with, under «Campos sugeridos» / «Suggested fields», each field of `availableBuiltins` by its label in the admin's language, or «Este informe ya tiene todos los campos sugeridos.» / «This report already has every suggested field.» when there is none, and then «Crear campo nuevo» / «Create a new field». Choosing a suggested field SHALL send `POST /admin/reports/{id}/fields/builtin` with its id, SHALL show the list the API returns and SHALL say «Agregaste {{name}} a este informe.» / «You added {{name}} to this report.». `productionDateEnd` SHALL be off-limits in the menu while `productionDate` is not in the report or its «Activo» is off, with the visible reason «Agrega y activa primero la fecha de producción.» / «Add and activate the production date first.». «Crear campo nuevo» SHALL open the field form; when the report already has 10 custom fields, it SHALL be off-limits with the visible reason «Llegaste al límite de 10 campos propios en este informe.» / «You reached the limit of 10 custom fields in this report.», which the page SHALL also show under its header. «Agregar campo» SHALL be off-limits while the fields file can't be written or a write is pending. An add the API refuses with 400 or 404 (another tab changed the report) SHALL show the refusal and reload the list.

The field form SHALL create the field in this report only. It SHALL ask for the Spanish and English labels, the type (text, number, date or link, each explained) and an optional example in Spanish and English. It SHALL NOT ask for the key: it SHALL say that the API makes it from the Spanish label and that it is permanent, as is the type. Editing SHALL be offered by a pencil icon button (see the `admin-deletion` capability). Editing a custom field SHALL offer its labels and example and show its type and key, not editable; editing `region` or `association` SHALL offer only their labels; `productionDate`, `productionDateEnd`, `production`, `cropType` and core fields SHALL NOT offer to be edited.

Each custom and built-in field's row SHALL offer a trash icon button that opens the confirmation modal of the `admin-deletion` capability, except the rows of core fields and, in the built-in report, of `productionDate`, `production` and `cropType`. For a custom field, the modal SHALL be titled «¿Eliminar el campo {{name}}?» / «Delete the field {{name}}?» and say «Se elimina de este informe: su plantilla, la carga, el PDF y los exports dejan de pedirlo y mostrarlo. Su clave {{key}} queda reservada: ningún campo nuevo la vuelve a usar. No se puede deshacer.» / «It is deleted from this report: its template, the upload, the PDF and the exports stop asking for it and showing it. Its key {{key}} stays reserved: no new field reuses it. This can't be undone.», and the done message SHALL be «Eliminaste el campo {{name}}.» / «You deleted the field {{name}}.». For a built-in field, the modal SHALL be titled «¿Quitar {{name}} de este informe?» / «Remove {{name}} from this report?» and say «Este informe deja de pedirlo y mostrarlo. Puedes volver a agregarlo con «Agregar campo».» / «This report stops asking for it and showing it. You can add it again with «Add field».», and the done message SHALL be «Quitaste {{name}} de este informe.» / «You removed {{name}} from this report.». The modal SHALL NOT name other reports. Confirming SHALL send `DELETE /admin/reports/{id}/fields/{key}` and SHALL show the list the API returns. A 404 (the field was deleted in another tab) SHALL reload the list.

When `GET /admin/reports/{id}/fields` reports `readable: false` or errors, the page SHALL show the errors, say that the file must be fixed on the share, and SHALL NOT offer to add, create, edit, move, activate, deactivate or delete fields. The page SHALL say, at all times, that changes apply to whoever opens or reloads Monbo, and that a page already open keeps the previous fields until it is reloaded.

Any refusal the UI didn't prevent SHALL be shown with a translated message and the API's reason, except the coded refusals of «Translated field refusals», which are shown with the code's own translated sentence.

#### Scenario: Only the report's fields

- **WHEN** a CO admin opens the editor of a new report `organico`, which has only the core fields
- **THEN** the page lists exactly the five core fields, no row says «No está en este informe», and «Agregar campo» lists «Fecha producción», «Fecha fin producción», «Producción», «Región», «Tipo de cultivo» and «Asociación» under «Campos sugeridos»

#### Scenario: Add a suggested field

- **WHEN** a CO admin chooses «Agregar campo» and then «Región» in the editor of `organico`
- **THEN** `addAdminBuiltinField` receives `organico` and `region`, the page shows the returned list with `region` last, and a message says «Agregaste Región a este informe.»

#### Scenario: The end date waits in the menu

- **WHEN** `organico` doesn't have `productionDate` and a CO admin opens «Agregar campo»
- **THEN** «Fecha fin producción» is off-limits and says «Agrega y activa primero la fecha de producción.»

#### Scenario: Nothing left to add

- **WHEN** the report already has every suggested field and a CO admin opens «Agregar campo»
- **THEN** the menu says «Este informe ya tiene todos los campos sugeridos.» and offers «Crear campo nuevo»

#### Scenario: Create a certification field

- **WHEN** a CO admin opens the editor of the built-in report, chooses «Agregar campo», then «Crear campo nuevo», types "Certificación RFA" / "RFA certification", chooses text and saves
- **THEN** `createAdminField` receives the report's id, the labels and `type: "text"` without a key, and the page lists `certificac` last

#### Scenario: Switch sends only its flag

- **WHEN** a CO admin turns on the PDF switch of `region`
- **THEN** `updateAdminField` receives the report's id, `region` and `{ inReport: true }`, and nothing else

#### Scenario: Core fields locked

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** producer and coordinates show as locked and say «Siempre activo · Obligatorio · Sale en el PDF», the ID, the area and the documents say «Siempre activo · Opcional · Sale en el PDF», none of them has a switch or a trash, their pencil can't be used and has «Este campo es fijo: sólo puedes cambiar su posición.» as its tooltip and accessible description, the row doesn't show that text, and they offer to move up and down

#### Scenario: Disabled field

- **WHEN** CO's `association` is in the built-in report with «Activo» off
- **THEN** its row has no red chip, its required and PDF switches are off and off-limits with «Activa el campo para cambiar esto.» as their tooltip and accessible description, and the row doesn't show that text

#### Scenario: Move a field

- **WHEN** a CO admin moves `cropType` up
- **THEN** `reorderAdminFields` receives every listed field id with `cropType` one place earlier, and the page shows the returned order

#### Scenario: Invalid file

- **WHEN** `GET /admin/reports/eudr/fields` answers with `errors: ["entry 3 ('lote'): type: ..."]`
- **THEN** the page shows the error and offers no way to add, create, edit, move, activate, deactivate or delete fields

#### Scenario: Cap reached

- **WHEN** the report has 10 custom fields, 2 of them inactive
- **THEN** «Crear campo nuevo» can't be used and says «Llegaste al límite de 10 campos propios en este informe.», and the suggested fields can still be added

#### Scenario: Delete a new field

- **WHEN** a CO admin chooses the trash icon of `certificac` and confirms
- **THEN** the modal said «¿Eliminar el campo Certificación RFA?» and that it is deleted from this report, without naming another report, `deleteAdminField` receives the report's id and `certificac`, the page shows the list the API returns without it, and a message says it was deleted

#### Scenario: Remove a suggested field

- **WHEN** a CO admin chooses the trash icon of `region` in the built-in report and confirms
- **THEN** the modal said «¿Quitar Región de este informe?» and that it can be added again with «Agregar campo», `deleteAdminField` receives `eudr` and `region`, the page shows the returned list without `region`, and a message says «Quitaste Región de este informe.»

#### Scenario: Only new fields can be deleted

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** the rows of custom fields, `productionDateEnd`, `region` and `association` have a trash icon, and the rows of core fields, `productionDate`, `production` and `cropType` don't

#### Scenario: Deleting a field used by other reports

- **WHEN** a CO admin chooses the trash icon of a custom field in a report while another report has a custom field of its own with the same label
- **THEN** the modal names no other report, and `deleteAdminField` receives only this report's id and the field's key

#### Scenario: Deleted in another tab

- **WHEN** `deleteAdminField` answers 404
- **THEN** the page shows the refusal and reloads the list

#### Scenario: Added in another tab

- **WHEN** `addAdminBuiltinField` answers 400 because the field is already in the report
- **THEN** the page shows the refusal and reloads the list

#### Scenario: Documents can't be edited

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** the pencil of `documents` is off, its tooltip and accessible description say «Este campo es fijo: sólo puedes cambiar su posición.», its name is still «Editar Documentos», and the row doesn't show that text

#### Scenario: The production fields can't be renamed

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** the rows of crop type, production, production date and production end date have the three switches, their pencil is off, its tooltip and accessible description say «Su nombre es fijo: no se puede editar.», its name is still «Editar Tipo de cultivo» for the crop type, and the row doesn't show that text

#### Scenario: The end date waits for the start date

- **WHEN** CO's report `organico` has `productionDate` with «Activo» off and `productionDateEnd`, and a CO admin opens its editor
- **THEN** the «Activo» switch of `productionDateEnd` is off-limits with «Activa primero la fecha de producción.» as its tooltip and accessible description

#### Scenario: Turning the crop type off

- **WHEN** a CO admin turns off the «Activo» switch of `cropType` in the editor of `organico`
- **THEN** `setAdminFieldEnabled` receives `organico`, `cropType` and `false`, and the row stays in the list with its required and PDF switches off-limits

#### Scenario: Built-in chip

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** the rows of `region`, `association`, `productionDate`, `productionDateEnd`, `production` and `cropType` show the chip «Sugerido», producer, coordinates and documents show «Fijo» with a lock, `certificac` shows «Propio», and no row shows «Núcleo», «Predefinido», «Nuevo» or «Incluido»

#### Scenario: Legend

- **WHEN** a CO admin opens the editor of the built-in report in English
- **THEN** under the note about open tabs, a list «Field kinds» explains «Fixed», «Suggested» and «Custom» in one line each, and the Custom line says it was created for this report

#### Scenario: The EUDR minimum is locked

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** the three switches of `productionDate`, `production` and `cropType` are on and off-limits, with «El informe EUDR siempre pide este dato.» as their tooltip and accessible description, their rows have no trash, and those of `productionDateEnd`, `region` and `association` can be used

#### Scenario: The same field in another report

- **WHEN** a CO admin opens the editor of `organico`, which has `productionDate`, `production` and `cropType`
- **THEN** their switches can be used and their rows have a trash

#### Scenario: Unknown report

- **WHEN** a CO admin opens `/es/admin/reports/sello`, a report CO doesn't have
- **THEN** the page says that the report doesn't exist and offers the way back to «Informes»
