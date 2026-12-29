## Context

Second change of the iteration (after `report-own-fields-api`, before `report-type-own-section`). The API now returns, for `GET /admin/reports/{id}/fields`, only the fields in the report plus `availableBuiltins`, accepts `POST /admin/reports/{id}/fields/builtin` with `{ id }`, and deletes per kind (`report-own-fields-api` design D7). `schema.d.ts` was regenerated there; the web's type-check fails until this change (the factory lacks `availableBuiltins`).

Today's page (every line opened in this run):

- `AdminFieldsPageContent.tsx` loads the report's fields and every report (`apps/web/src/components/page/admin/AdminFieldsPageContent.tsx:60-74`), reloads after a refused reorder or a 404 delete (`:100-117`), reloads after toggling `productionDate` (`:134`), appends a created field (`:171-178`), lists the other reports that include a field in the delete modal (`alsoIn`, `:191-198`, `:286-299`), counts custom fields for the cap (`:202-203`), and offers «Nuevo campo» as the header action (`:221-230`).
- `FieldRow.tsx` shows the red chip «No está en este informe» for a disabled field (`FieldRow.tsx:157-168`), the include switch labelled `admin:fields:row:enabled` (`:183-190`) and a trash only for custom fields (`:216-218`).
- `fieldRules.ts` holds the locks (`fieldRules.ts:26-80`), mirrors the API's EUDR minimum (`:21-23`), and has no notion of deleting a builtin.
- `api/adminFields.ts` documents shared-catalogue behaviour (`adminFields.ts:19-24`, `:49`, `:62`, `:74-78`).
- `test/factories.ts`: `makeAdminUploadFields` (`:294-303`) and `makeAdminReports`, whose `organico` "shares `certificac`" (`:305-331`).
- Texts: `locales/es/admin.json:272` (subtitle: «Los campos propios se comparten entre los informes de tu país.»), `:277` (cap «contando los de todos los informes»), `:278-283` (legend), `:291` (cap refusal), `:294` (red chip), `:303` («En este informe»), `:306`, `:314`, `:316`, `:368-372` (delete modal with `alsoIn`), `:384` (`catalogueInvalid`), `:421` (report delete modal: «Sus campos personalizados se quedan en tu país para los otros informes.»); the same keys in `locales/en/admin.json`.
- `ConfirmDeleteModal` takes a title and description only; its confirm button is always «Eliminar» (`ConfirmDeleteModal.tsx:10-22`).
- MUI `Menu` anchored with `anchorEl` state is the existing menu pattern (`apps/web/src/components/reusable/DownloadButton.tsx:24-26`, `:78-89`; also `CountryMenu.tsx`, `LanguageMenu.tsx`).

## Goals / Non-Goals

**Goals:** the page shows only the report's fields; «Agregar campo» adds suggested fields or creates one; delete per kind; no text says fields are shared.

**Non-Goals:** API changes; the upload page; the reports list beyond two sentences.

## Decisions

### D1. «Agregar campo» is a menu component

New `components/page/admin/AddFieldMenu.tsx`:

```ts
interface Props {
  available: BuiltinUploadField[];   // data.availableBuiltins
  fields: UploadField[];             // data.fields, for the end-date lock
  capReached: boolean;
  disabled: boolean;                 // !editable || busy
  onAddBuiltin: (id: BuiltinUploadField["id"]) => void;
  onCreate: () => void;
}
```

- A contained button «Agregar campo» / «Add field» with `AddIcon`, `aria-haspopup="menu"`, opening an MUI `Menu` anchored to it.
- A `ListSubheader` «Campos sugeridos» / «Suggested fields», one `MenuItem` per available field (its label in the admin's language), or the line «Este informe ya tiene todos los campos sugeridos.» / «This report already has every suggested field.» when none; a `Divider`; then «Crear campo nuevo» / «Create a new field».
- `productionDateEnd`'s item is `disabled` with the reason from `endDateAddLock(fields)` as visible secondary text (a disabled menu item gets no tooltip).
- «Crear campo nuevo» is written verbatim with `disabled={capReached}` and, when on, shows the cap sentence as secondary text.
- Every item closes the menu through `const pick = (action: () => void) => { setAnchor(null); action(); };`; the suggested items call, verbatim, `pick(() => onAddBuiltin(field.id))`.
- Styling through the theme only: font sizes from `FONT_SIZE`, no `outline` (`config/focusRing.test.tsx`, `config/typeScale.test.ts`).

*Why a menu:* the user asked for «Agregar campo» to open "what can be added + Crear campo nuevo". *Rejected:* a dialog with checkboxes; it adds a confirmation step for one field.

### D2. Deletion per kind

`fieldRules.ts` exports `canDelete(field, builtinReport)`, written verbatim:

```ts
export const canDelete = (field: UploadField, builtinReport: boolean): boolean => {
  const eudrMinimum = builtinReport && EUDR_MINIMUM_IDS.includes(field.id);
  return field.kind === "custom" || (field.kind === "builtin" && !eudrMinimum);
};
```

`FieldRow` gets `deletable: boolean` and renders the trash with `{deletable && (` verbatim; its `locks.delete` stays (`FILE_LOCK` when the file can't be written). `AdminFieldsPageContent` keeps `toDelete`, and builds the modal with `const removing = toDelete?.kind === "builtin";` verbatim: `removing` picks `admin:fields:remove:*` (title, description, done) and otherwise `admin:fields:delete:*`. `alsoIn` and the `listAdminReports` use for it go away; `listAdminReports` stays for the title and `builtin`.

*Why:* the API refuses core fields and the EUDR minimum; hiding the trash there avoids an off-limits control with no useful action.

### D3. The end date in the menu

`fieldRules.ts` exports `endDateAddLock(fields)` returning `admin:fields:add:endNeedsStart` unless `productionDate` is in `fields` and enabled. Verbatim lines:

```ts
  const startActive = fields.some((f) => f.id === "productionDate" && f.enabled);
  return startActive ? null : END_NEEDS_START_LOCK;
```

It mirrors the API's 400 (`report-own-fields-api` D7) so the admin never meets it.

### D4. Page wiring

- Header action: `<AddFieldMenu>` replaces the «Nuevo campo» button, `disabled={!editable || busy}`.
- `addBuiltin(id)`: `run(async () => { setData(await withToken((token) => addAdminBuiltinField(token, reportId, id))); snackbar «Agregaste {{name}} a este informe.» }, "admin:fields:addError")`. In `run`'s catch, `admin:fields:addError` with status 400 or 404 reloads the list (another tab changed it), like the reorder and delete cases (`AdminFieldsPageContent.tsx:106-113`).
- Delete: `setData(updated)` as today; the done message per kind (D2).
- The cap: `customCount` keeps counting `data.fields` (now the report's own); the helper text under the header says «… en este informe».

### D5. API client

`addAdminBuiltinField(token, reportId, id)` → `request<AdminUploadFields>(`${fieldsPath(reportId)}/builtin`, { token, method: "POST", body: { id } satisfies components["schemas"]["BuiltinFieldAdd"] })`. The comments of `createAdminField`, `setAdminFieldEnabled`, `reorderAdminFields` and `deleteAdminField` describe per-report behaviour.

### D6. Texts

| Key | es | en |
|---|---|---|
| `fields.subtitle` | Elige qué columnas pide este informe, en qué orden, cuáles son obligatorias y cuáles salen en el PDF. Cada informe tiene sus propios campos. | Choose which columns this report asks for, in which order, which are required and which are printed in the PDF. Each report has its own fields. |
| `fields.capReached` | Llegaste al límite de {{max}} campos propios en este informe. | You reached the limit of {{max}} custom fields in this report. |
| `fields.legend.core` | Fijo: siempre está en el informe; sólo puedes cambiar su posición. | Fixed: it's always in the report; you can only change its position. |
| `fields.legend.builtin` | Sugerido: viene con Monbo; puedes agregarlo a este informe o quitarlo, activarlo, hacerlo obligatorio y mostrarlo en el PDF. Sólo Región y Asociación pueden cambiar de nombre. | Suggested: it comes with Monbo; you can add it to this report or remove it, activate it, make it required and print it in the PDF. Only Region and Cooperative can be renamed. |
| `fields.legend.custom` | Propio: lo creaste para este informe; puedes editarlo, desactivarlo o eliminarlo. | Custom: you created it for this report; you can edit, deactivate or delete it. |
| `fields.refusals.custom_fields_cap` | Llegaste al límite de {{max}} campos propios en este informe, contando los desactivados. | You reached the limit of {{max}} custom fields in this report, counting the inactive ones. |
| `fields.row.enabled` | Activo | Active |
| `fields.row.enabledLabel` | Activar el campo {{name}} en este informe | Activate the field {{name}} in this report |
| `fields.locks.enableFirst` | Activa el campo para cambiar esto. | Activate the field to change this. |
| `fields.locks.startDateFirst` | Activa primero la fecha de producción. | Activate the production date first. |
| `fields.add.button` | Agregar campo | Add field |
| `fields.add.suggested` | Campos sugeridos | Suggested fields |
| `fields.add.none` | Este informe ya tiene todos los campos sugeridos. | This report already has every suggested field. |
| `fields.add.create` | Crear campo nuevo | Create a new field |
| `fields.add.endNeedsStart` | Agrega y activa primero la fecha de producción. | Add and activate the production date first. |
| `fields.add.done` | Agregaste {{name}} a este informe. | You added {{name}} to this report. |
| `fields.addError` | No se pudo agregar el campo. | The field couldn't be added. |
| `fields.delete.description` | Se elimina de este informe: su plantilla, la carga, el PDF y los exports dejan de pedirlo y mostrarlo. Su clave {{key}} queda reservada: ningún campo nuevo la vuelve a usar. No se puede deshacer. | It is deleted from this report: its template, the upload, the PDF and the exports stop asking for it and showing it. Its key {{key}} stays reserved: no new field reuses it. This can't be undone. |
| `fields.remove.title` | ¿Quitar {{name}} de este informe? | Remove {{name}} from this report? |
| `fields.remove.description` | Este informe deja de pedirlo y mostrarlo. Puedes volver a agregarlo con «Agregar campo». | This report stops asking for it and showing it. You can add it again with «Add field». |
| `fields.remove.done` | Quitaste {{name}} de este informe. | You removed {{name}} from this report. |
| `reports.catalogueInvalid` | El archivo de campos de tu país tiene errores, así que el informe EUDR usa la configuración por defecto hasta que se corrija: | Your country's fields file has errors, so the EUDR report uses the default configuration until it is fixed: |
| `reports.delete.description` | Las pestañas abiertas que lo usan reciben la petición de recargar. Sus campos se eliminan con él. Su identificador {{id}} queda reservado y no se puede reutilizar. No se puede deshacer. | Open tabs that use it are asked to reload. Its fields are deleted with it. Its id {{id}} stays reserved and can't be reused. This can't be undone. |

Removed keys: `fields.new`, `fields.row.disabled`, `fields.delete.alsoIn`. `fields.delete.title` and `fields.deletedDone` stay.

### Contract, data, cross-stack

- API contract: N/A here, consumed as generated by `report-own-fields-api`.
- Data shape: N/A, no stored data.
- Cross-stack: `api/adminFields.ts` ↔ `POST /admin/reports/{id}/fields/builtin`; the page test mocks `@/api/adminFields` (CLAUDE.md "A test mocks `@/api/*`").

### Signal tracing

N/A: the page only renders what the API returns and sends user actions; it emits no marker another stage reads.

## Hazards (one entry per touched file)

- `apps/web/src/components/page/admin/AdminFieldsPageContent.tsx`: every action waits for the API and replaces the list with its answer (`:80-88`, `:100-117`); a stale list after an add from another tab must reload, not duplicate a row. The `productionDate` toggle reloads (`:134`) because the end date's effective flags change; an add or delete already returns the whole list.
- `apps/web/src/components/page/admin/FieldRow.tsx`: a row's off-limits controls say their reason in the tooltip and as accessible description, never as visible text (`FieldRow.tsx:43-77`; spec `upload-fields`, "Fields administration UI"). The grey background of an inactive row stays (`:107`).
- `apps/web/src/components/page/admin/fieldRules.ts`: `EUDR_MINIMUM_IDS` mirrors the API (`:21-23`); a drift shows a trash the API refuses.
- `apps/web/src/components/page/admin/AddFieldMenu.tsx` (new): the focus ring and type scale tests scan every file under `src/` (CLAUDE.md "Web"); a disabled `MenuItem` can't show a tooltip, so reasons are visible secondary text.
- `apps/web/src/api/adminFields.ts`: shared `request` from `adminLayers.ts` throws `AdminApiError` with the status, which the page's reload logic needs.
- `apps/web/src/test/factories.ts`: `makeAdminUploadFields` is used by four test files (`AdminFieldsPageContent.test.tsx`, `fieldRules.test.ts`, `fieldRefusals.test.ts`, `FieldFormDialog.test.tsx`); adding `availableBuiltins: []` keeps their defaults.
- `apps/web/src/locales/es/admin.json`, `apps/web/src/locales/en/admin.json`: `locales.test.ts` fails on a key in one locale only; removed keys must go from both.
- Tests `AdminFieldsPageContent.test.tsx`, `fieldRules.test.ts`, `AddFieldMenu.test.tsx`, `AdminReportsPageContent.test.tsx`: the existing tests pin the red chip, «In this report», the trash only on custom rows and `alsoIn` (`AdminFieldsPageContent.test.tsx:213-239`, `:505-560`); they are rewritten to the new behaviour, not deleted.

## Risks / Trade-offs

- [An admin removes a suggested field by mistake] → the modal says it can be added again, and «Agregar campo» brings it back with default flags (its old flags and label are lost, as the API stores no history).
- [The menu hides reasons for a disabled item on touch] → reasons are visible text in the item, not tooltips.

## Migration Plan

None.

## Open Questions

None.
