## MODIFIED Requirements

### Requirement: Category administration UI

The admin SHALL provide a categories page at `/[locale]/admin/categories` that lists every category of the session's country (from `GET /admin/categories`), enabled or not, in the order the API returns, one under the other. Each category SHALL show its icon on its color, its name in Spanish and English, its description, what its layers mark (its polarity in words), its threshold (its own, or the global one from `GET /config` when `thresholdPercentage` is `null`), its "no findings" and "with findings" result texts as chips, its layers, whether it is enabled, a control to enable or disable it, a pencil icon button to edit it and, except on `deforestation`, a trash icon button to delete it (the `admin-deletion` spec). `deforestation` SHALL have no delete control. On a wide screen the result texts SHALL sit beside the category's description, not under it. The card SHALL name each of its layers once, the published ones apart from the hidden ones and each group with its count («2 capas publicadas: A, B · 1 capa oculta: C» / «2 published layers: A, B · 1 hidden layer: C»), and only the counts when the layers' names couldn't be loaded. The page SHALL NOT list the country's layers outside the cards. When the country's categories file can't be read (`readable: false`), the page SHALL show the file's errors and SHALL NOT offer to create, edit, enable, disable or delete categories; when it is readable but has rejected entries, the page SHALL show those errors and keep working.

Creating and editing SHALL happen on a page of their own: `/[locale]/admin/categories/new` to create, and `/[locale]/admin/categories/{id}` to edit, with a way back to the categories page. An `{id}` that doesn't match `^[a-z][a-z0-9_]{0,49}$` SHALL get the not-found page; an `{id}` that is not a category of the country SHALL say so, with the way back. The editor SHALL have the name and description in Spanish and English, the icon (from the catalogue of `GET /categories`), the color, whether its layers compare two years (`temporal`), the threshold (the global one or its own, 0 to 100), the "no findings" and "with findings" texts in Spanish and English, and the polarity. The polarity SHALL be chosen explicitly: a new category SHALL start with no polarity, each option SHALL explain what counts as a finding (`avoid`: a polygon that overlaps the layer; `required`: a polygon that falls outside it), and the editor SHALL NOT save without one. When creating, the editor SHALL NOT ask for the id: it SHALL say that the API makes it from the Spanish name and that it is permanent. When editing, the editor SHALL show the id, not editable. Once saved, the editor SHALL go back to the categories page, which shows the saved category.

The editor SHALL show a preview of the category chip and of a "no findings" and a "with findings" result chip, each with its example polygon. On a wide screen the preview SHALL sit beside the form and stay in view while the form scrolls. The examples SHALL be classified with the same classification the analysis uses, so the preview SHALL change with the polarity and the threshold: with `avoid` the polygon with findings is one that overlaps the layer, with `required` one that falls outside it. "No findings" chips SHALL use the theme's success color and "with findings" chips red, whatever the category color.

The page and the editor SHALL explain the API's rules before the admin acts, naming the layers involved and how to proceed. A card SHALL name them only in its list of layers: its explanations SHALL say what to do without repeating the names. A card with such an explanation, and the editor beside the polarity's, SHALL offer one link «Ir a capas» / «Go to layers» to the country's layers page. When the editor has unsaved changes, that link SHALL open a modal that says they will be lost, with «Seguir editando» / «Keep editing», which keeps them, and «Salir sin guardar» / «Leave without saving», which goes to the layers page:

- a category with published layers SHALL NOT offer to be enabled or disabled, and SHALL say to hide its published layers first;
- the polarity of a category with published layers SHALL NOT be editable; the editor SHALL name those layers, say that with another polarity a farm with findings could come out without them, and the other way round, and say to hide those layers in the layers page and come back;
- `temporal` SHALL NOT be editable while the category has any layer.
- a category with any layer, published or hidden, SHALL NOT offer to be deleted: its trash icon SHALL be off-limits, and the card SHALL say, as visible text, to move its layers to another category or delete them first.

The trash icon SHALL open the shared confirmation modal, which SHALL name the category, say that its id stays reserved and that this can't be undone. Confirming SHALL call `DELETE /admin/categories/{id}`; on success the page SHALL show the list the API returns, without the category, and say that it was deleted. When the API answers 404 (deleted in another tab), the page SHALL load the categories again.

Any refusal the UI didn't prevent SHALL be shown with a translated message and the API's reason.

#### Scenario: Create the agricultural frontier

- **WHEN** a CO admin opens the categories page, chooses "New category", types "Frontera agrícola" / "Agricultural frontier" on the page that opens, chooses the polarity `required`, fills the result texts and saves
- **THEN** the API receives `POST /admin/categories` without an `id`, with `polarity: "required"` and `thresholdPercentage: null`, and the categories page shows the new category `frontera_agricola`, enabled and without layers

#### Scenario: Edit on its own page

- **WHEN** a CO admin chooses the pencil «Edit Protected areas» on the card of `protected_areas`
- **THEN** `/admin/categories/protected_areas` opens with the category's values, its id not editable, and the preview beside the form

#### Scenario: Unknown category

- **WHEN** a CO admin opens `/admin/categories/wetlands` and CO has no category `wetlands`
- **THEN** the page says the category doesn't exist and offers the way back to the categories page

#### Scenario: Malformed id

- **WHEN** an admin opens `/admin/categories/Protected-Areas`
- **THEN** the not-found page opens

#### Scenario: Cards in a list, without layers

- **WHEN** a CO admin opens the categories page on a wide screen
- **THEN** the cards are one under the other, each with its result texts beside its description, and the page has no table of layers

#### Scenario: No polarity chosen

- **WHEN** an admin fills every field of a new category except the polarity and saves
- **THEN** nothing is sent to the API and the editor asks to choose what its layers mark

#### Scenario: Preview follows the polarity

- **WHEN** an admin chooses `avoid` and then `required` in the editor
- **THEN** the preview's polygon with findings changes from one that overlaps the layer to one that falls outside it, and the "with findings" chip changes from the finding to the share inside the layer, with the "with findings" text

#### Scenario: The API makes the id

- **WHEN** CO has a category `areas_protegidas` and an admin creates a category named "Áreas protegidas"
- **THEN** the editor asks for no id and says the API makes it from the Spanish name, the `POST` carries no `id`, and the category is created as `areas_protegidas_2`

#### Scenario: Category with published layers

- **WHEN** CO's `deforestation` has the published layer "IDEAM 2020-2023" and an admin looks at its card and opens its editor
- **THEN** its enable control is locked, the card names "IDEAM 2020-2023" once, as published, and says to hide the published layers, the polarity can't be changed and the editor says to hide "IDEAM 2020-2023" and that a farm's findings could come out the other way round, and both offer «Go to layers», while the threshold, texts, icon and color can still be edited

#### Scenario: Go to layers with unsaved changes

- **WHEN** an admin changes a text of `deforestation`, which has published layers, and chooses «Go to layers» without saving
- **THEN** a modal says the changes will be lost, «Keep editing» closes it with the text as typed, and «Leave without saving» opens the layers page

#### Scenario: Temporal locked by any layer

- **WHEN** CO's `protected_areas` has a hidden layer and an admin edits it
- **THEN** whether its layers compare two years can't be changed, and the editor says why

#### Scenario: Disable an empty category

- **WHEN** CO's `frontier` has no published layers and an admin disables it from its card
- **THEN** the API receives `PATCH /admin/categories/frontier` with `enabled: false` and the card shows the category as disabled

#### Scenario: Unreadable categories file

- **WHEN** CO's `categories.json` is not valid JSON and an admin opens the categories page
- **THEN** the page shows the file's error, and there is no way to create, edit, enable, disable or delete categories

#### Scenario: Delete an empty category

- **WHEN** CO's `frontier` has no layers and a CO admin chooses «Delete Agricultural frontier» and confirms in the modal
- **THEN** the API receives `DELETE /admin/categories/frontier` once, the card of `frontier` disappears, and the page says the category was deleted

#### Scenario: Cancel doesn't delete a category

- **WHEN** a CO admin opens the delete modal of `frontier` and chooses «Cancel»
- **THEN** the modal closes, the API is not called and the card is still there

#### Scenario: A category with layers can't be deleted

- **WHEN** CO's `wetlands` has the hidden layer "Humedales 2020" and a CO admin looks at its card
- **THEN** its trash icon is off-limits, and the card names "Humedales 2020" once, as hidden, says to move its layers to another category or delete them, and offers «Go to layers»

#### Scenario: Deforestation has no trash icon

- **WHEN** a CO admin opens the categories page
- **THEN** the card of `deforestation` has the pencil but no delete button
