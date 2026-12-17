## Context

The layers page (`apps/web/src/components/page/admin/AdminLayersPageContent.tsx`) lists the
session country's layers with a publish switch (`:265-276`) and a text «Editar» button that
opens the editor (`:277-288`). CAMPOS-12 left shared pieces for deletions: `EditIconButton` and
`DeleteIconButton` (`AdminIconButtons.tsx:38-46`, labelled «Editar {name}» / «Eliminar {name}»
through `admin:actions:*`, with a tooltip that also works when off) and `ConfirmDeleteModal`
(`ConfirmDeleteModal.tsx`, props `open`, `title`, `description`, `pending`, `onCancel`,
`onConfirm`; it never calls the API). The fields page uses them (`AdminFieldsPageContent.tsx:134-146,228-235`)
and shows an off action's reason as visible text under the row (`FieldRow.tsx:163-171`).
API calls go through `request` in `apps/web/src/api/adminLayers.ts` (`:38`), e.g.
`setAdminLayerEnabled` (`:87-96`); refusals reach the user through `apiRefusalReason`
(`adminErrors.ts:18-23`), as the publish switch does (`AdminLayersPageContent.tsx:167-178`).
The row names a layer by its alias in the snackbars and the switch's label
(`AdminLayersPageContent.tsx:161-163,272`, `adminLayerText`).

The API side is change `delete-hidden-layers`: `DELETE /admin/layers/{id}` answers 200 with
the country's `AdminLayer[]`, 409 for a published layer or an upload in progress, 404 for an
unknown or deleted id.

## Goals / Non-Goals

**Goals:** delete a hidden layer from its row, with confirmation; pencil instead of «Editar»;
an off trash that says why.

**Non-Goals:** a delete in the editor page; changes to the shared modal or icons; the
categories page (CAMPOS-13).

## Decisions

1. **Client.** `deleteAdminLayer(token, id)` → `request<AdminLayer[]>(`/layers/${id}`, { token, method: "DELETE" })`,
   with a doc comment listing 404 and the two 409s, like `deleteAdminField` (`adminFields.ts:47-56`).
2. **Row actions.** The actions cell holds `EditIconButton` (navigates as the old button) and
   `DeleteIconButton` with `name = layerText(layer, "alias", language)`. The trash is off when
   `layer.enabled`, when `updating === layer.id` (publish switch in flight) or while a deletion
   is pending. When the layer is published, the cell shows under the icons, as 14 px text in
   `FLOW_COLORS.muted`, `admin:layers:delete:publishedReason` («Ocúltala para poder eliminarla.»).
   Rejected: a tooltip only, because `admin-deletion` requires the reason as visible text.
3. **Modal flow.** State `toDelete: AdminLayer | null` and `deleting: boolean`.
   `confirmDelete` sets `deleting`, calls the API through `withToken`, `setLayers(answer)` and
   a success snackbar `admin:layers:deletedDone`; on error, a snackbar
   `admin:layers:deleteError` plus `admin:layers:refused` with the API's reason when there is
   one (the same composition as the switch's error); finally closes the modal and clears
   `deleting`. The list is not changed on error, so a 404 (already deleted elsewhere) leaves a
   stale row until reload; acceptable and consistent with the switch.
4. **Texts.** `admin:layers:delete:title` («¿Eliminar la capa {{name}}?»),
   `admin:layers:delete:description` («Se borran la capa {{id}}, su raster y sus textos. Ninguna
   capa nueva vuelve a usar el id {{id}}. No se puede deshacer.»),
   `admin:layers:delete:publishedReason`, `admin:layers:deletedDone` («Eliminaste la capa
   {{alias}}.»), `admin:layers:deleteError` («No se pudo eliminar la capa.»), with their `en`
   versions; `admin:layers:edit` stays if another screen uses it, else it is removed from both
   locales. Interpolations use `AS_TEXT`, like the rest of the page.

Data shape, API contract: N/A here (owned by `delete-hidden-layers`). Signal tracing: N/A, the
change only calls an existing route and renders its answer.

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `AdminLayersPageContent.tsx` | The table has a fixed `COLUMNS` count for colSpan rows; adding a reason line must stay inside the actions cell, not a new column | `AdminLayersPageContent.tsx:42,226-229,290-293` |
| `AdminLayersPageContent.tsx` | Font sizes outside the six of `typeScale.ts` fail `typeScale.test.ts` | `CLAUDE.md` «Text uses only the six sizes» |
| `locales/{es,en}/admin.json` | A key in one locale only fails `locales.test.ts`; CAMPOS-13 edits the same file in parallel (merge conflict, not a logic one) | `CLAUDE.md` «Testing»; undp/monbo#267 «Conflictos» |
| `api/adminLayers.ts` | No known hazard: one more call over `request` | — |
| `AdminLayerPages.test.tsx` | Tests mock `@/api/adminLayers` with `importOriginal` (`:21`); the new function has to be added to the mock | `AdminLayerPages.test.tsx:21-28` |

## Risks / Trade-offs

- [Stale row after a 404] → the snackbar gives the API's reason; a reload fixes it.
