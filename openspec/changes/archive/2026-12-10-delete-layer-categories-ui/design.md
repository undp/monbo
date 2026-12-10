## Context

The categories page (`apps/web/src/components/page/admin/AdminCategoriesPageContent.tsx`)
loads `GET /admin/categories` and `GET /admin/layers` (`:41-49`), and renders one
`CategoryCard` per category with `categoryLocks(category, layers, readable, language)`
(`:134`). `categoryLocks` (`categoryRules.ts:40-69`) turns the API's counts into locks that
name the layers by alias, and `describeLock` (`:76-88`) writes the sentence from
`admin:categories:locks:<control>`. The card shows the switch's lock as a `FormHelperText`
(`CategoryCard.tsx:220-224`) and edits with a text button «Editar» (`:217-219`).

CAMPOS-12 left the shared pieces: `EditIconButton` and `DeleteIconButton`
(`AdminIconButtons.tsx:39-46`, accessible name and tooltip «Eliminar {{name}}»), and
`ConfirmDeleteModal` (`ConfirmDeleteModal.tsx:28`), with `children` for extra content and
`pending` to lock it. The fields page wires them (`AdminFieldsPageContent.tsx:134-146`,
`:228-235`): `toDelete` state, `run(...)` with a busy flag, `setData(response)`, a
snackbar, and a reload on 404 (`:88-91`).

## Goals / Non-Goals

**Goals:** delete a category from its card, with the modal; say up front why a category with
layers can't be deleted, naming the layers; never offer it on `deforestation`; the pencil.

**Non-Goals:** the editor page, the layers page, the API.

## Decisions

### 1. A category with layers: off-limits trash icon plus a visible reason

The issue left open whether a category with layers shows the trash icon off-limits with
its reason, or opens a modal that explains it. Recommended and planned: **off-limits icon
plus visible reason**, because

- it is what the page already does for every other refused action (the switch, the
  polarity and `temporal` locks name the layers before the admin tries);
- the `admin-deletion` spec says an off-limits delete keeps showing its reason as visible
  text;
- a modal that opens only to say "you can't" adds a click and an extra state to test.

`CategoryLocks` gains `delete: CategoryLock | null`: `UNREADABLE` when the file can't be
read; `{ reason: "anyLayers", count: category.layerCount, layers: names(own) }` when
`category.layerCount > 0`; else `null`. `describeLock(lock, "delete", t)` uses
`admin:categories:locks:delete` («La usan capas ({{layers}}). Muévelas a otra categoría o
elimínalas para poder eliminarla.»). The card shows it as a second `FormHelperText` under
the switch's, only when `editable && locks.delete` (the unreadable case already has the
page's alert).

### 2. `deforestation` has no trash icon

The card renders `DeleteIconButton` only when `category.id !== BUILT_IN_CATEGORY_ID`, a
constant `"deforestation"` exported from `categoryRules.ts` with a comment pointing to the
API's `DEFAULT_CATEGORY_ID` (`apps/api/app/modules/layers/categories.py:30`). The API
refuses it anyway (400). Alternative rejected: an `AdminCategory.deletable` flag from the
API; it would duplicate `layerCount` and the built-in id, both already known to the web.

### 3. The flow on the page

- `toDelete: AdminCategory | null` and `deleting: boolean`.
- The trash icon sets `toDelete`; it is off-limits while `updating`, `deleting`, the file is
  unreadable, or `locks.delete`.
- `ConfirmDeleteModal`: title `admin:categories:delete:title` («¿Eliminar la categoría
  {{name}}?»), description `admin:categories:delete:description` (it leaves the public app
  and the admin, its id `{{id}}` stays reserved, can't be undone), `pending={deleting}`.
- Confirm: `withToken((token) => deleteAdminCategory(token, id))`, `setData(response)`,
  snackbar `admin:categories:deletedDone`; on error, snackbar
  `admin:categories:deleteError` plus `admin:layers:refused` with `apiRefusalReason`, as
  `toggle` does (`:77-84`); on a 404 `AdminApiError`, reload `listAdminCategories`. Always
  close the modal and clear `deleting`.

### 4. The pencil

`CategoryCard`'s `Button` «Editar» becomes `<EditIconButton name={name} onClick={onEdit}
disabled={!editable} />`. `admin:categories:edit` is then unused on this page: remove the
key from both locales if nothing else reads it (`grep` first).

### 5. Wiring

- Data shape, API contract: N/A here (the API change owns them); the client reads the
  generated `schema.d.ts` types (`AdminCategories`).
- Signal tracing: N/A, no signal is introduced (the modal and the lock are UI state).

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `components/page/admin/AdminCategoriesPageContent.tsx` | The modal must keep its last title while fading out, or it flashes an empty name; `ConfirmDeleteModal` handles it only if the page passes the same props until close. | `ConfirmDeleteModal.tsx:39-45` |
| `components/page/admin/CategoryCard.tsx` | Text sizes must be from `typeScale` (`config/typeScale.test.ts` fails otherwise); reuse the existing `FormHelperText`. | `CLAUDE.md` "Text uses only the six sizes"; `CategoryCard.tsx:221` |
| `components/page/admin/categoryRules.ts` | Locks must use the API's counts, not the layer list's length, so they agree with the API even if the two requests saw different moments. | `categoryRules.ts:35-39` |
| `locales/{es,en}/admin.json` | Translation parity fails on a key in one locale only; CAMPOS-14 edits the same file. | `src/locales/locales.test.ts`; undp/monbo#266 "Conflictos" |
| `components/page/admin/AdminCategoriesPageContent.test.tsx` | The existing test clicks the text button "Edit": it must move to the pencil's name «Edit Deforestation». | `AdminCategoriesPageContent.test.tsx:122` |
