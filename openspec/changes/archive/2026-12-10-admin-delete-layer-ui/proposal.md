## Why

`DELETE /admin/layers/{id}` (change `delete-hidden-layers`) lets the API delete a hidden layer,
but the layers page offers no way to call it. D18 (undp/monbo#236) also decided how the admin
presents it: a trash icon with a confirmation modal, and «Editar» as a pencil icon, the same as
the fields page of CAMPOS-12.

## What Changes

- `apps/web/src/api/adminLayers.ts`: `deleteAdminLayer(token, id)`, returning the country's
  layers.
- Layers page (`AdminLayersPageContent.tsx`): each row's actions become the shared pencil
  (`EditIconButton`) and trash (`DeleteIconButton`) of `AdminIconButtons.tsx`. The trash opens
  the shared `ConfirmDeleteModal`; confirming calls the API once and replaces the list with its
  answer. A published layer's trash is off, with its reason as visible text («Ocúltala para
  poder eliminarla»).
- A refused deletion (409 published or uploading, 404) shows the API's reason in the snackbar;
  a successful one says the layer was deleted.
- es/en texts under `admin:layers:delete*`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `layer-administration`: adds «Delete a layer from the layers list».

## Non-goals

- The API, the tombstone and the files (change `delete-hidden-layers`).
- A delete action in the layer editor page; deleting from the editor would need a way back
  after the page's layer disappears.
- The categories page (CAMPOS-13) and the shared modal and icons themselves (CAMPOS-12).

## Impact

- Web: `api/adminLayers.ts`, `components/page/admin/AdminLayersPageContent.tsx`,
  `locales/es/admin.json`, `locales/en/admin.json`, and
  `components/page/admin/AdminLayerPages.test.tsx`.
- No API, contract or dependency change.
