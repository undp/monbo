## Context

The fields page (`apps/web/src/components/page/admin/AdminFieldsPageContent.tsx`) loads
`GET /admin/fields`, renders one `FieldRow` per field, and runs every action through
`run` (`:75-88`), which disables the page while a call is pending and shows the API's
refusal in a snackbar. `FieldRow` ends with a text button «Editar»
(`FieldRow.tsx:159-161`, key `admin:fields:edit`), disabled with a visible reason from
`fieldLocks` (`fieldRules.ts:17-44`) for core fields, `documents` and a broken file.

The repo already has modal building blocks: `BaseModal`
(`components/reusable/BaseModal.tsx`, header with icon and tone, content, footer) and
`ActionModal` (`components/reusable/Modals/ActionModal.tsx`, a description and buttons).
`ModalHeader` has a `bad` tone (`Modals/ModalHeader.tsx:14`). The admin client calls go
through `request` (`api/adminLayers.ts:38-54`), which sends no body when none is given.

## Goals / Non-Goals

**Goals:**

- One confirmation modal and two icon buttons that the categories and layers pages can
  use without changes.
- Delete a custom field from the fields page, with confirmation.

**Non-Goals:**

- Changing the categories or layers pages (CAMPOS-13, CAMPOS-14).
- A generic, app-wide confirmation component: only the admin deletes.

## Decisions

### 1. Where the shared pieces live

`components/page/admin/ConfirmDeleteModal.tsx` and
`components/page/admin/AdminIconButtons.tsx` (`EditIconButton`, `DeleteIconButton`).
They are used by three admin screens and nowhere else, so they are admin components,
not `components/reusable/` (the repo's rule: screen-specific in `components/page/<module>/`,
generic in `reusable/`).

Alternative rejected: `components/reusable/Modals/`. Nothing outside the admin deletes;
putting it there invites uses whose wording («Eliminar», «no se puede deshacer») doesn't
fit.

### 2. `ConfirmDeleteModal`

Built on `BaseModal` (not `ActionModal`, which only takes a string: CAMPOS-13 needs to
show the layers that use a category). Props:

```ts
interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;          // «¿Eliminar el campo Certificación RFA?»
  description: string;    // what happens; describes the dialog for screen readers
  children?: React.ReactNode; // optional extra content (a list of layers, a warning)
  pending: boolean;       // the DELETE is in flight
  onCancel: () => void;
  onConfirm: () => void;
}
```

- Tone `bad`, icon `DeleteOutlineIcon`, `maxWidth="sm"`.
- Footer: «Cancelar» (text button) and «Eliminar» (contained, `color="error"`). Keys
  `admin:deleteModal:cancel` and `admin:deleteModal:confirm`, shared by the three pages.
- Initial focus on «Cancelar» (`autoFocus`): a stray Enter cancels.
- While `pending`: both buttons are disabled, «Eliminar» shows a small progress
  indicator, and closing (Escape, backdrop, the header's close button) does nothing.
- Cancel and close call `onCancel` only; the modal never calls the API itself.

### 3. Icon buttons

`EditIconButton` (`EditOutlinedIcon`) and `DeleteIconButton` (`DeleteOutlineIcon`), both
`IconButton size="small"` with props `{ name: string; onClick; disabled }`. The
`aria-label` and a `Tooltip` say `admin:actions:edit` («Editar {{name}}») and
`admin:actions:delete` («Eliminar {{name}}»), interpolated with `AS_TEXT` like the
row's other labels (`FieldRow.tsx:96`). The tooltip wraps a `span` so it still shows on a
disabled button. The off-limits reason stays the row's visible text, as today: the
tooltip is only the action's name.

### 4. The fields page

- `fieldLocks` gains `delete: string | null`: `FILE_LOCK` when the file isn't editable,
  null otherwise. Only custom rows render a trash button; core and builtin rows render
  none (there is nothing to explain: they are never deletable, and the row already
  says what they are).
- `FieldRow` gets `onDelete`, replaces the «Editar» button by `EditIconButton` (same
  `disabled` and reasons), and shows `DeleteIconButton` after it for custom fields.
- `AdminFieldsPageContent` keeps `toDelete: UploadField | null`. The modal's title is
  `admin:fields:delete:title` with the field's name, its description
  `admin:fields:delete:description` with the key («La plantilla, la carga, el informe y
  los exports dejan de pedirlo y mostrarlo. Su clave {{key}} queda reservada: ningún
  campo nuevo la vuelve a usar. No se puede deshacer.»).
- Confirm: `run(async () => { const updated = await withToken((token) =>
  deleteAdminField(token, field.id)); setData(updated); snackbar
  admin:fields:deletedDone }, "admin:fields:deleteError")`, then the modal closes, on
  success or failure. A 404 (deleted in another tab) reloads the list, like the stale
  reorder (`AdminFieldsPageContent.tsx:81-84`).
- `admin:fields:edit` is removed from both locales; the new keys are added to both.

### 5. `deleteAdminField`

`request<AdminUploadFields>(`/fields/${encodeURIComponent(key)}`, { token, method:
"DELETE" })`, with a doc comment for 400 (core or builtin), 404 and 409.

### 6. Reader guard

`headerMatcher` (`utils/templateHeaders.ts:45-81`) only knows the fields `GET /fields`
returns, and the reader drops a header with no column (`utils/excel.ts:948-952`). A
regression test pins it: an Excel whose template had «Certificación RFA», read with
fields without it, parses without an error and without that attribute.

### 7. Wiring

- Data shape: N/A, no new data.
- API contract: N/A, consumes the route of `delete-custom-upload-fields` through the
  generated types.
- Signal tracing: N/A, no new signal (the tombstone is the previous change's).

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `components/page/admin/FieldRow.tsx` | An icon-only button without an accessible name fails the admin's a11y conventions and breaks tests that query by role and name. | `FieldRow.tsx:92-111` (arrows use `aria-label`) |
| `components/page/admin/AdminFieldsPageContent.tsx` | `busy` must cover the delete, or a second action can race it and show a stale list. | `AdminFieldsPageContent.tsx:75-88` |
| `components/page/admin/fieldRules.ts` | `FieldLocks` is a shared shape; adding a key changes every call site's expectations. | `fieldRules.ts:4-10`, `fieldRules.test.ts` |
| `locales/{es,en}/admin.json` | A key in only one locale fails `locales.test.ts`. | `CLAUDE.md`, "Testing" |
| `config/typeScale.test.ts` | Any `fontSize` outside the six sizes fails it. | `CLAUDE.md`, "Web" |
| `api/adminFields.ts` | Tests mock `@/api/*`, never `fetch`. | `CLAUDE.md`, "Testing" |
| `components/page/admin/ConfirmDeleteModal.tsx`, `AdminIconButtons.tsx` | New files: no history. | — |
| `utils/excel.test.ts` | No known hazard for a new test. | — |

## Risks / Trade-offs

- [The pencil is less discoverable than the word «Editar»] → the tooltip and the
  `aria-label` name the action; the user asked for the icon (D18).
- [A failed delete closes the modal] → the snackbar gives the API's reason; leaving the
  modal open would need its own error state for no gain.

## Open Questions

None.
