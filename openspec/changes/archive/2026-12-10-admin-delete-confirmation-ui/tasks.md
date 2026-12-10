Runs after `delete-custom-upload-fields` (its `schema.d.ts` has the `DELETE` route). Mutants run with `node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find '<s>' --replace '<s>' --test <test> --expect red`, from `apps/web`. Where a `--find` names code this change writes, use the string given here; if the code ends up different, adapt it and say so in the report. Tests mock `@/api/*`, never `fetch`.

## 1. Shared admin pieces

Files: apps/web/src/components/page/admin/ConfirmDeleteModal.tsx, apps/web/src/components/page/admin/ConfirmDeleteModal.test.tsx, apps/web/src/components/page/admin/AdminIconButtons.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 1.1 `ConfirmDeleteModal` as design decision 2: on `BaseModal`, tone `bad`, `DeleteOutlineIcon`, `maxWidth="sm"`, props `open`, `title`, `description`, optional `children`, `pending`, `onCancel`, `onConfirm`; «Cancelar» with `autoFocus`; «Eliminar» contained `color="error"`; while `pending`, both disabled and `handleClose` ignores the request. A doc comment says it is shared by the fields, categories and layers pages.
- [x] 1.2 `AdminIconButtons.tsx`: `EditIconButton` and `DeleteIconButton` (design decision 3), `{ name, onClick, disabled }`, `aria-label` and `Tooltip` (on a wrapping `span`) from `admin:actions:edit` / `admin:actions:delete` with `{ name, ...AS_TEXT }`.
- [x] 1.3 Locales, both `es` and `en`: `admin.actions.edit` («Editar {{name}}» / «Edit {{name}}»), `admin.actions.delete` («Eliminar {{name}}» / «Delete {{name}}»), `admin.deleteModal.cancel` («Cancelar» / «Cancel»), `admin.deleteModal.confirm` («Eliminar» / «Delete»).
- [x] 1.4 `ConfirmDeleteModal.test.tsx` (new component, fix tripwires by construction): «Cancelar» calls `onCancel` and not `onConfirm`; «Eliminar» calls `onConfirm` once; Escape calls `onCancel`; with `pending`, both buttons are disabled and Escape doesn't call `onCancel`; the description is the dialog's accessible description; `children` render. Mutant: `--file src/components/page/admin/ConfirmDeleteModal.tsx --find 'if (pending) return;' --replace '' --test src/components/page/admin/ConfirmDeleteModal.test.tsx --expect red` (write the close guard as that line).

## 2. The client and the field rules

Files: apps/web/src/api/adminFields.ts, apps/web/src/components/page/admin/fieldRules.ts, apps/web/src/components/page/admin/fieldRules.test.ts

- [x] 2.1 `deleteAdminField(token, key)` as design decision 5.
- [x] 2.2 `FieldLocks.delete`: `FILE_LOCK` when not editable, else null (design decision 4).
- [x] 2.3 `fieldRules.test.ts`: `delete` is `FILE_LOCK` for every kind when not editable and null for a custom field when editable (fix tripwire: red before 2.2). Mutant: `--file src/components/page/admin/fieldRules.ts --find 'delete: FILE_LOCK' --replace 'delete: null' --test src/components/page/admin/fieldRules.test.ts --expect red`.

## 3. The fields page

Files: apps/web/src/components/page/admin/FieldRow.tsx, apps/web/src/components/page/admin/AdminFieldsPageContent.tsx, apps/web/src/components/page/admin/AdminFieldsPageContent.test.tsx, apps/web/src/locales/es/admin.json, apps/web/src/locales/en/admin.json

- [x] 3.1 `FieldRow`: `EditIconButton` replaces the «Editar» button (same `disabled`, same visible reasons); a `DeleteIconButton` after it only for `kind === "custom"`, disabled by `locks.delete || busy`; new prop `onDelete`.
- [x] 3.2 `AdminFieldsPageContent`: `toDelete` state, the modal with `admin:fields:delete:title` and `admin:fields:delete:description`, confirm through `run` with `admin:fields:deleteError`, `setData` with the response, success snackbar `admin:fields:deletedDone`, the modal closes after the call either way, and a 404 reloads the list (design decision 4). Keep the existing stale-reorder reload.
- [x] 3.3 Locales, both: add `admin.fields.delete.title` («¿Eliminar el campo {{name}}?» / «Delete the field {{name}}?»), `admin.fields.delete.description` (design decision 4, and its English), `admin.fields.deletedDone` («Eliminaste el campo {{name}}.» / «You deleted the field {{name}}.»), `admin.fields.deleteError` («No se pudo eliminar el campo.» / «The field couldn't be deleted.»); remove `admin.fields.edit` from both. Update `admin.fields.invalid` to also say «eliminar» / «delete».
- [x] 3.4 Page tests, fix tripwires (red before 3.1–3.2): only the custom row has a button named «Eliminar <label>»; every editable row has «Editar <label>» and no button has the text «Editar»; the pencil opens the edit form. Mutant: `--file src/components/page/admin/FieldRow.tsx --find 'field.kind === "custom" && (' --replace 'true && (' --test src/components/page/admin/AdminFieldsPageContent.test.tsx --expect red` (write the trash's condition as that expression).
- [x] 3.5 Page tests: the trash opens a modal naming the field and its key; «Cancelar» closes it and `deleteAdminField` is not called; «Eliminar» calls it once with `(token, "certificac")`, the page shows the returned list without the field and the success snackbar; a refusal (`AdminApiError` 400 with a detail) shows `admin:fields:deleteError` with the reason; a 404 calls `listAdminFields` again; with an invalid file the trash is disabled. Mutant (cancel): `--file src/components/page/admin/AdminFieldsPageContent.tsx --find 'onCancel={() => setToDelete(null)}' --replace 'onCancel={() => void confirmDelete()}' --test src/components/page/admin/AdminFieldsPageContent.test.tsx --expect red` (name the confirm handler `confirmDelete`, or adapt and say so).

## 4. Reader guard

Files: apps/web/src/utils/excel.test.ts

- [x] 4.1 Regression guard (design decision 6): an Excel generated with a custom field «Certificación RFA» (`certificac`) and a value on a farm, read with the same fields minus that one, parses without an error and the farm's `attributes` has no `certificac`. Mutant: `--file src/utils/templateHeaders.ts --find 'if (field.kind !== "custom") return;' --replace 'if (field.kind !== "custom") return; claim("Certificación RFA", CUSTOM_PREFIX + "certificac");' --test src/utils/excel.test.ts --expect red` (a reader that still maps the column turns it red).

## 5. Checks

- [ ] 5.1 Run from `apps/web`: `pnpm exec vitest run src/components/page/admin src/utils/excel.test.ts src/locales/locales.test.ts src/config/typeScale.test.ts`, `pnpm exec tsc --noEmit`, `pnpm run lint`.

Groups 1–4 write disjoint files, except the two locale files shared by groups 1 and 3 (informative only; they run in order).
