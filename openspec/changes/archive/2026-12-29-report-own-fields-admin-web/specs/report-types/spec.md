## MODIFIED Requirements

### Requirement: Report types administration UI

The admin SHALL provide a report types page at `/[locale]/admin/reports`, reachable from the admin sidebar and the header's admin menu as «Informes» / «Reports», that lists the session's country's report types from `GET /admin/reports`, the built-in one first, published or not, one card per report. Each card SHALL show the report's name and description in the admin's language, a chip «EUDR» for the built-in report, a chip «Publicado» / «Published» or «Sin publicar» / «Unpublished», and how many fields it asks for («Pide 8 campos» / «Asks for 8 fields», counting the fields in the report). Each card SHALL offer «Editar campos» / «Edit fields», which opens its editor (`upload-fields`, "Fields administration UI"), a pencil icon button to edit its texts, a publish switch, and a trash icon button (`admin-deletion`). The built-in report's publish switch SHALL be on and off-limits, and it SHALL NOT offer the trash, both with the reason «El informe EUDR siempre está publicado.» / «The EUDR report is always published.» in the tooltip and as the accessible description. Under the list, the page SHALL say that the public app shows the report selector only when the country has more than one published report.

«Nuevo informe» / «New report» SHALL open a form with the name and the description in Spanish and English (name required, 1 to 100 characters; description optional, up to 1000 characters). It SHALL say that the new report starts unpublished, with the fixed fields only, and that its id is made from the Spanish name and can't change. Saving SHALL send `POST /admin/reports`, and the page SHALL open the new report's editor. The pencil SHALL open the same form with the report's texts and send `PUT /admin/reports/{id}` with only what changed. The publish switch SHALL send `PATCH /admin/reports/{id}`. The trash SHALL open the confirmation modal, which names the report, says that public tabs using it are asked to reload, that its fields are deleted with it («Sus campos se eliminan con él.» / «Its fields are deleted with it.»), that its id stays reserved and that it can't be undone; confirming SHALL send `DELETE /admin/reports/{id}` and show the list the API returns.

When the country has `reportsMax` report types, «Nuevo informe» SHALL be off-limits with the reason «Llegaste al límite de 10 tipos de informe.» / «You reached the limit of 10 report types.». The coded refusals SHALL be shown with their own sentence: `report_name_used` «Ya hay un informe con ese nombre.» / «There is already a report with that name.» on the name, and `reports_cap` as the limit's sentence. When `GET /admin/reports` reports `readable: false` or errors, the page SHALL show the errors, say that the file must be fixed on the share, and SHALL NOT offer to create, edit, publish or delete reports; `catalogueErrors` SHALL be shown too, saying «El archivo de campos de tu país tiene errores, así que el informe EUDR usa la configuración por defecto hasta que se corrija:» / «Your country's fields file has errors, so the EUDR report uses the default configuration until it is fixed:». A 404 on any write (the report was deleted in another tab) SHALL reload the list.

#### Scenario: The built-in report only

- **WHEN** a CO admin with no `reports.json` opens `/es/admin/reports`
- **THEN** one card shows «Debida diligencia EUDR» with the chips «EUDR» and «Publicado», its publish switch is on and off-limits, it has no trash, and «Editar campos» opens `/es/admin/reports/eudr`

#### Scenario: Create a report

- **WHEN** the admin chooses «Nuevo informe», types «Orgánico» / "Organic" and saves
- **THEN** `createAdminReport` receives the names and the empty descriptions, and the browser opens `/es/admin/reports/organico`

#### Scenario: Publish it

- **WHEN** the admin turns on the publish switch of `organico`
- **THEN** `setAdminReportEnabled` receives `organico` and `true`, and the card shows «Publicado»

#### Scenario: A name in use

- **WHEN** the admin creates a report named «Debida diligencia EUDR»
- **THEN** the form shows «Ya hay un informe con ese nombre.» under the name and stays open

#### Scenario: Cap reached

- **WHEN** CO has 10 report types
- **THEN** «Nuevo informe» can't be used and says «Llegaste al límite de 10 tipos de informe.»

#### Scenario: Delete a report

- **WHEN** the admin opens the delete modal of `organico` and chooses «Eliminar»
- **THEN** the modal said «Sus campos se eliminan con él.», `deleteAdminReport` receives `organico` and the page shows the returned list without it

#### Scenario: A broken fields file

- **WHEN** `GET /admin/reports` answers with `catalogueErrors: ["fields.json: bad field"]`
- **THEN** the page shows «El archivo de campos de tu país tiene errores, así que el informe EUDR usa la configuración por defecto hasta que se corrija:» and the error

#### Scenario: Sidebar

- **WHEN** a CO admin opens any admin page in Spanish
- **THEN** the sidebar lists «Capas», «Categorías», «Informes» and «Uso», and no «Campos»
