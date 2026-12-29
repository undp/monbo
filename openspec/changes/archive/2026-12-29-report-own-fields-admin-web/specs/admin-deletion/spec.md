## MODIFIED Requirements

### Requirement: Delete and edit actions in the admin

Wherever the admin offers to delete an item (a field, a category, a layer or a report type), the row SHALL offer it as a trash icon button, and wherever it offers to edit an item, as a pencil icon button. Taking a suggested field out of a report (`upload-fields`, "Fields administration UI") SHALL be offered the same way. Each icon button SHALL have an accessible name and a tooltip that say the action and the item's name («Eliminar Certificación RFA», «Editar Certificación RFA»). An off-limits edit or delete SHALL keep showing its reason as visible text, except a published layer's trash in the layers list (`layer-administration`) and an upload field's pencil (`upload-fields`): their tooltip SHALL say the reason instead, and the reason SHALL be the button's accessible description, while its accessible name stays the action and the item's name.

The trash icon SHALL open a confirmation modal that names the item, says what deleting it does and that it can't be undone, and offers «Cancelar» and «Eliminar». The modal of a suggested field taken out of a report SHALL say instead that the field can be added again. Only «Eliminar» SHALL call the API. «Cancelar», Escape, the backdrop and the close button SHALL close the modal without calling the API. While the deletion is pending, the modal's buttons SHALL be off-limits and the modal SHALL NOT close. The modal and the icon buttons SHALL be shared by the admin's report editor, report types, categories and layers pages.

#### Scenario: Cancel doesn't delete

- **WHEN** a CO admin opens the delete modal of `certificac` and chooses «Cancelar»
- **THEN** the modal closes and the delete API is not called

#### Scenario: Confirm deletes once

- **WHEN** a CO admin opens the delete modal of `certificac` and chooses «Eliminar»
- **THEN** the delete API is called once with `certificac`, and the buttons are off-limits until it answers

#### Scenario: Named icon buttons

- **WHEN** a CO admin opens the built-in report's editor
- **THEN** the row of `certificac` has buttons named «Editar Certificación RFA» and «Eliminar Certificación RFA», and no button with the text «Editar»

#### Scenario: A suggested field's modal

- **WHEN** a CO admin opens the delete modal of `region` in the built-in report's editor
- **THEN** the modal says the field can be added again with «Agregar campo», and doesn't say it can't be undone

#### Scenario: An off icon button with its reason in the tooltip

- **WHEN** an admin icon button is off and is given the reason «Oculta GFW 2020-2023 para poder eliminarla.»
- **THEN** it keeps the name «Eliminar GFW 2020-2023», its accessible description is the reason, and pointing at it shows the reason as its tooltip

#### Scenario: A reason on an enabled icon button

- **WHEN** an admin icon button named «Eliminar Áreas de prueba» is enabled and is given a reason
- **THEN** its tooltip says «Eliminar Áreas de prueba» and it has no accessible description
