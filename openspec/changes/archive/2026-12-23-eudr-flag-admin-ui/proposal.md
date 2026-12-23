## Why

`eudr-flag-api` lets `PUT /admin/fields/{key}` set a field's `eudr`, but the admin's Fields page has no control for it, so a country's admin can't decide which data its farms need for the EUDR. This change, the last of the `eudr-flag-*` batch, adds the switch and the legend.

## What Changes

- Each builtin and custom row of the Fields page gets a fourth switch, «EUDR», after «En el reporte». It sends only `{"eudr": <bool>}` and is locked while the field is disabled (same reason as the required and report switches) and while the file can't be written.
- A fixed row (core) says «· EUDR» at the end of its text when the field is marked (the producer and the coordinates).
- A line under the legend of field kinds explains what «EUDR» means and that it doesn't make the data required.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `upload-fields`: the fields administration UI edits the EUDR flag.

## Impact

- Web code: `apps/web/src/components/page/admin/fieldRules.ts`, `FieldRow.tsx`, `AdminFieldsPageContent.tsx`, `apps/web/src/locales/{es,en}/admin.json`.
- Web tests: `components/page/admin/fieldRules.test.ts`, `AdminFieldsPageContent.test.tsx`.
- Unchanged: the API (done in `eudr-flag-api`), the create and edit dialog.

## Non-goals

- Setting `eudr` when a custom field is created (it starts unmarked; the switch sets it after).
- Editing the flag of a core field.
