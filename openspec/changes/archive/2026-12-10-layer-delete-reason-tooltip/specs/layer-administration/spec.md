## MODIFIED Requirements

### Requirement: Delete a layer from the layers list

Each row of the admin's layers list SHALL offer the pencil and the trash of «Delete and edit actions in the admin» (`admin-deletion`), named with the layer's alias in the admin's language, as its publish switch is. The pencil SHALL open the layer's editor. The trash SHALL be off for a published layer; its tooltip SHALL then say, with the layer's alias, that the layer has to be hidden before it can be deleted («Oculta GFW 2020-2023 para poder eliminarla.»), that reason SHALL be the trash's accessible description, and the row SHALL NOT show it as visible text. While the layer's publish switch is waiting for the API, its trash SHALL be off too.

The trash SHALL open the shared confirmation modal, which SHALL name the layer by its alias and say that deleting it removes the layer, its raster and its texts, that its id won't be used again, and that it can't be undone. «Eliminar» SHALL call `DELETE /admin/layers/{id}` once. On success the list SHALL become the one the API returns and the page SHALL say the layer was deleted. On a refusal (the layer was published or got an upload meanwhile, or no longer exists) the modal SHALL close, the list SHALL stay as it was, and the page SHALL show the API's reason. All texts SHALL be in `es` and `en`.

#### Scenario: Delete a hidden layer

- **WHEN** a CO admin chooses the trash of the hidden layer «Áreas de prueba» and then «Eliminar»
- **THEN** the API is called once with that layer's id, the list no longer shows it, and the page says «Áreas de prueba» was deleted

#### Scenario: A published layer

- **WHEN** a CO admin opens the layers list and GFW 2020-2023 is published
- **THEN** GFW's «Eliminar GFW 2020-2023» button is off, its accessible description and its tooltip say «Oculta GFW 2020-2023 para poder eliminarla.», and the row doesn't show that text

#### Scenario: A hidden layer's trash

- **WHEN** a CO admin opens the layers list and «Áreas de prueba» is hidden
- **THEN** its trash is on, its tooltip says «Eliminar Áreas de prueba», and it has no accessible description

#### Scenario: Cancel

- **WHEN** a CO admin opens the trash's modal of a hidden layer and chooses «Cancelar»
- **THEN** the modal closes and the API is not called

#### Scenario: Refused by the API

- **WHEN** a CO admin confirms the deletion of a hidden layer and the API answers 409 «A raster is being uploaded for layer 4; wait for it to end»
- **THEN** the layer stays in the list and the page shows that reason

#### Scenario: The pencil opens the editor

- **WHEN** a CO admin chooses «Editar GFW»
- **THEN** the editor of GFW's layer opens, and the row has no button with the text «Editar»
