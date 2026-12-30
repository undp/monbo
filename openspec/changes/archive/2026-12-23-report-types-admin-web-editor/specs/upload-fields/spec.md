## MODIFIED Requirements

### Requirement: Fields administration UI

The admin SHALL provide a report editor at `/[locale]/admin/reports/{id}`, opened from the report types page (`report-types`, "Report types administration UI"), that lists every field of the report `{id}` of the session's country from `GET /admin/reports/{id}/fields`, in order, in the report or not, one per row. Its title SHALL be the report's name in the admin's language, from `GET /admin/reports`, and it SHALL offer a way back to «Informes» / «Reports». An id the country doesn't have SHALL show that the report doesn't exist, with the way back. Each row SHALL show the field's label in the admin's language, what it is, as a chip: «Fijo» / «Fixed» (with a lock) for a core field, «Sugerido» / «Suggested» for a built-in one, «Propio» / «Custom» for one the country created, and a custom field's type and key, and controls to move it up or down, to include it in this report («En este informe» / «In this report»), to make it required («Obligatorio» / «Required») and to print it in the PDF («Sale en el PDF» / «In the PDF»). The include control SHALL send `PATCH /admin/reports/{id}/fields/{key}`. The required and PDF controls SHALL send `PUT /admin/reports/{id}/fields/{key}` with only their own flag, and the edit form SHALL send only the labels and example (only the label for `region` and `association`), never the flags or an unchanged default label.

Under the page's note about open tabs, a legend titled «Tipos de campo» / «Field kinds» SHALL list the three kinds and what each allows: «Fijo: siempre está en la plantilla; sólo puedes cambiar su posición.», «Sugerido: viene con Monbo; puedes activarlo, hacerlo obligatorio e incluirlo en el reporte. Sólo Región y Asociación pueden cambiar de nombre.» and «Propio: lo creó tu país; puedes editarlo, desactivarlo o eliminarlo.» («Fixed: it's always in the template; you can only change its position.», «Suggested: it comes with Monbo; you can enable it, make it required and include it in the report. Only Region and Cooperative can be renamed.», «Custom: your country created it; you can edit, disable or delete it.»).

Moving a field SHALL send `PUT /admin/reports/{id}/fields` with the whole order and SHALL show the list the API returns. The first field SHALL NOT offer to move up and the last SHALL NOT offer to move down.

A core field SHALL show as locked. Instead of the enable, required and report switches, its row SHALL say its fixed state as text: «Siempre activo» / «Always enabled», then «Obligatorio» / «Required» or «Opcional» / «Optional», then «Sale en el PDF» / «In the PDF», whether or not the fields file can be written. Its pencil SHALL be off-limits. A field out of this report SHALL show, next to its label, a red warning chip «No está en este informe» / «Not in this report», and its required and PDF controls SHALL be off-limits. In the built-in report (`builtin: true`), the rows of `productionDate`, `production` and `cropType` SHALL have their include, required and PDF switches on and off-limits, with the reason «El informe EUDR siempre pide este dato.» / «The EUDR report always asks for this data.». A row SHALL NOT show the reason of an off-limits control as visible text. Instead, each off-limits switch and pencil SHALL say its reason in its tooltip, and the reason SHALL be its accessible description, while its accessible name stays the same: a core field's pencil says that the field is fixed and only its position can change, a field out of the report has its required and PDF switches say to include the field first, the pencil of `productionDate`, `productionDateEnd`, `production` and `cropType` says that its name is fixed and it can't be edited, the include switch of `productionDateEnd`, while `productionDate` is out of the report, says to include the production date first, and in the built-in report the three switches of `productionDate`, `production` and `cropType` say the EUDR reason above. A control that is off-limits only while a write is pending SHALL carry no reason. The page's alert SHALL keep saying, once, why nothing can be changed when the fields file can't be written.

"New field" SHALL create the field in the country's catalogue and include it in this report only (in no other report, the built-in one included unless it is this one). It SHALL open a form with the Spanish and English labels, the type (text, number, date or link, each explained) and an optional example in Spanish and English. It SHALL NOT ask for the key: it SHALL say that the API makes it from the Spanish label and that it is permanent, as is the type. Editing SHALL be offered by a pencil icon button (see the `admin-deletion` capability). Editing a custom field SHALL offer its labels and example and show its type and key, not editable; editing `region` or `association` SHALL offer only their labels; `productionDate`, `productionDateEnd`, `production`, `cropType` and core fields SHALL NOT offer to be edited. When the country already has 10 custom fields, counting those of every report, "New field" SHALL be off-limits with that reason, which says «campos propios» / «custom fields».

Each custom field's row SHALL offer a trash icon button that opens the confirmation modal of the `admin-deletion` capability. The modal SHALL name the field, say that it is deleted from the country, so the template, the upload, the PDF and the exports of every report stop asking for and showing it, name the other report types that include it («También se quita de: Orgánico, Sello verde.» / «It is also removed from: Organic, Green seal.»), when there are any, and say that its key stays reserved and that it can't be undone. Confirming SHALL send `DELETE /admin/reports/{id}/fields/{key}` and SHALL show the list the API returns. Core and built-in fields SHALL NOT offer to be deleted. A 404 (the field was deleted in another tab) SHALL reload the list.

When `GET /admin/reports/{id}/fields` reports `readable: false` or errors, the page SHALL show the errors, say that the file must be fixed on the share, and SHALL NOT offer to create, edit, move, enable, disable or delete fields. The page SHALL say, at all times, that changes apply to whoever opens or reloads Monbo, and that a page already open keeps the previous fields until it is reloaded.

Any refusal the UI didn't prevent SHALL be shown with a translated message and the API's reason, except the coded refusals of «Translated field refusals», which are shown with the code's own translated sentence.

#### Scenario: Create a certification field

- **WHEN** a CO admin opens the editor of the built-in report, chooses "New field", types "Certificación RFA" / "RFA certification", chooses text and saves
- **THEN** `createAdminField` receives the report's id, the labels and `type: "text"` without a key, and the page lists `certificac` last, in this report

#### Scenario: Switch sends only its flag

- **WHEN** a CO admin turns on the report switch of `region`
- **THEN** `updateAdminField` receives the report's id, `region` and `{ inReport: true }`, and nothing else

#### Scenario: Core fields locked

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** producer and coordinates show as locked and say «Siempre activo · Obligatorio · Sale en el PDF», the ID, the area and the documents say «Siempre activo · Opcional · Sale en el PDF», none of them has a switch, their pencil can't be used and has «Este campo es fijo: sólo puedes cambiar su posición.» as its tooltip and accessible description, the row doesn't show that text, and they offer to move up and down

#### Scenario: Disabled field

- **WHEN** CO's `association` is out of the built-in report
- **THEN** the row shows the red chip «No está en este informe», its required and PDF switches are off and off-limits with «Incluye el campo en el informe para cambiar esto.» as their tooltip and accessible description, and the row doesn't show that text

#### Scenario: Move a field

- **WHEN** a CO admin moves `cropType` up
- **THEN** `reorderAdminFields` receives every field id with `cropType` one place earlier, and the page shows the returned order

#### Scenario: Invalid file

- **WHEN** `GET /admin/reports/eudr/fields` answers with `errors: ["entry 3 ('lote'): type: ..."]`
- **THEN** the page shows the error and offers no way to create, edit, move, enable, disable or delete fields

#### Scenario: Cap reached

- **WHEN** CO has 10 custom fields, 2 of them disabled
- **THEN** "New field" can't be used and says «Llegaste al límite de 10 campos propios, contando los de todos los informes.»

#### Scenario: Delete a new field

- **WHEN** a CO admin chooses the trash icon of `certificac` and confirms
- **THEN** `deleteAdminField` receives the report's id and `certificac`, the page shows the list the API returns without it, and a message says it was deleted

#### Scenario: Only new fields can be deleted

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** only the rows of custom fields have a trash icon

#### Scenario: Deleted in another tab

- **WHEN** `deleteAdminField` answers 404
- **THEN** the page shows the refusal and reloads the list

#### Scenario: Documents can't be edited

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** the pencil of `documents` is off, its tooltip and accessible description say «Este campo es fijo: sólo puedes cambiar su posición.», its name is still «Editar Documentos», and the row doesn't show that text

#### Scenario: The production fields can't be renamed

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** the rows of crop type, production, production date and production end date have the include, required and PDF switches, their pencil is off, its tooltip and accessible description say «Su nombre es fijo: no se puede editar.», its name is still «Editar Tipo de cultivo» for the crop type, and the row doesn't show that text

#### Scenario: The end date waits for the start date

- **WHEN** CO's report `organico` leaves `productionDate` out and a CO admin opens its editor
- **THEN** the `productionDateEnd` row shows the red chip «No está en este informe», and its include switch is off-limits with «Incluye primero la fecha de producción.» as its tooltip and accessible description

#### Scenario: Turning the crop type off

- **WHEN** a CO admin turns off the include switch of `cropType` in the editor of `organico`
- **THEN** `setAdminFieldEnabled` receives `organico`, `cropType` and `false`, and the row shows the red chip «No está en este informe»

#### Scenario: Built-in chip

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** the rows of `region`, `association`, `productionDate`, `productionDateEnd`, `production` and `cropType` show the chip «Sugerido», producer, coordinates and documents show «Fijo» with a lock, `certificac` shows «Propio», and no row shows «Núcleo», «Predefinido», «Nuevo» or «Incluido»

#### Scenario: Legend

- **WHEN** a CO admin opens the editor of the built-in report in English
- **THEN** under the note about open tabs, a list «Field kinds» explains «Fixed», «Suggested» and «Custom» in one line each

#### Scenario: The EUDR minimum is locked

- **WHEN** a CO admin opens the editor of the built-in report
- **THEN** the include, required and PDF switches of `productionDate`, `production` and `cropType` are on and off-limits, with «El informe EUDR siempre pide este dato.» as their tooltip and accessible description, and those of `productionDateEnd`, `region` and `association` can be used

#### Scenario: The same field in another report

- **WHEN** a CO admin opens the editor of `organico`
- **THEN** the switches of `productionDate`, `production` and `cropType` can be used

#### Scenario: Deleting a field used by other reports

- **WHEN** `certificac` is included in the built-in report and in `organico` («Orgánico»), and a CO admin opens its delete modal from the built-in report's editor
- **THEN** the modal says «También se quita de: Orgánico.»

#### Scenario: Unknown report

- **WHEN** a CO admin opens `/es/admin/reports/sello`, a report CO doesn't have
- **THEN** the page says that the report doesn't exist and offers the way back to «Informes»
