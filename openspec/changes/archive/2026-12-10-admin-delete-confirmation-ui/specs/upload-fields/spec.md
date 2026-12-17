## MODIFIED Requirements

### Requirement: Fields administration UI

The admin SHALL provide a fields page at `/[locale]/admin/fields`, reachable from the admin sidebar and the header's admin menu as «Campos» / «Fields», that lists every field of the session's country from `GET /admin/fields`, in order, enabled or not, one per row. Each row SHALL show the field's label in the admin's language, what it is (core, built-in or new, and a new field's type and key), and controls to move it up or down, to enable it, to make it required and to put it in the report. The required and report controls SHALL send `PUT /admin/fields/{key}` with only their own flag, and the edit form SHALL send only the labels and example (only the label for `region` and `association`), never the flags or an unchanged default label.

Moving a field SHALL send `PUT /admin/fields` with the whole order and SHALL show the list the API returns. The first field SHALL NOT offer to move up and the last SHALL NOT offer to move down.

A core field SHALL show as locked and SHALL say that the app needs it and only its position can change; its enable, required and report controls SHALL be off-limits. For a disabled field, the required and report controls SHALL be off-limits and SHALL say to enable the field first. Every control that is off-limits SHALL show its reason as visible text, not only as a tooltip.

"New field" SHALL open a form with the Spanish and English labels, the type (text, number, date or link, each explained) and an optional example in Spanish and English. It SHALL NOT ask for the key: it SHALL say that the API makes it from the Spanish label and that it is permanent, as is the type. Editing SHALL be offered by a pencil icon button (see the `admin-deletion` capability). Editing a new field SHALL offer its labels and example and show its type and key, not editable; editing `region` or `association` SHALL offer only their labels; `documents` and core fields SHALL NOT offer to be edited. When the country already has 10 new fields, disabled ones included, "New field" SHALL be off-limits with that reason.

Each new field's row SHALL offer a trash icon button that opens the confirmation modal of the `admin-deletion` capability. The modal SHALL name the field, say that the template, the upload, the report and the exports stop asking for and showing it, that its key stays reserved and that it can't be undone. Confirming SHALL send `DELETE /admin/fields/{key}` and SHALL show the list the API returns. Core and built-in fields SHALL NOT offer to be deleted. A 404 (the field was deleted in another tab) SHALL reload the list.

When `GET /admin/fields` reports `readable: false` or errors, the page SHALL show the errors, say that the file must be fixed on the share, and SHALL NOT offer to create, edit, move, enable, disable or delete fields. The page SHALL say, at all times, that changes apply to whoever opens or reloads Monbo, and that a page already open keeps the previous fields until it is reloaded.

Any refusal the UI didn't prevent SHALL be shown with a translated message and the API's reason.

#### Scenario: Create a certification field

- **WHEN** a CO admin opens the fields page, chooses "New field", types "Certificación RFA" / "RFA certification", chooses text and saves
- **THEN** `createAdminField` receives the labels and `type: "text"` without a key, and the page lists `certificac` last, enabled

#### Scenario: Switch sends only its flag

- **WHEN** a CO admin turns on the report switch of `region`
- **THEN** `updateAdminField` receives `{ inReport: true }` and nothing else

#### Scenario: Core fields locked

- **WHEN** a CO admin opens the fields page
- **THEN** producer, crop type and production show as locked, with the reason, their enable, required and report controls can't be used, and they offer to move up and down

#### Scenario: Disabled field

- **WHEN** CO's `association` is disabled
- **THEN** its required and report switches are off and off-limits, and the row says to enable the field first

#### Scenario: Move a field

- **WHEN** a CO admin moves `cropType` up
- **THEN** `reorderAdminFields` receives every field id with `cropType` one place earlier, and the page shows the returned order

#### Scenario: Invalid file

- **WHEN** `GET /admin/fields` answers with `errors: ["entry 3 ('lote'): type: ..."]`
- **THEN** the page shows the error and offers no way to create, edit, move, enable, disable or delete fields

#### Scenario: Cap reached

- **WHEN** CO has 10 new fields, 2 of them disabled
- **THEN** "New field" can't be used and says the limit of 10 is reached, counting disabled fields

#### Scenario: Delete a new field

- **WHEN** a CO admin chooses the trash icon of `certificac` and confirms
- **THEN** `deleteAdminField` receives `certificac`, the page shows the list the API returns without it, and a message says it was deleted

#### Scenario: Only new fields can be deleted

- **WHEN** a CO admin opens the fields page
- **THEN** only the rows of new fields have a trash icon

#### Scenario: Deleted in another tab

- **WHEN** `deleteAdminField` answers 404
- **THEN** the page shows the refusal and reloads the list
