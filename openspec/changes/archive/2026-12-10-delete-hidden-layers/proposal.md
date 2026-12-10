## Why

An admin can create layers but never remove one: a test layer or an abandoned one stays in
the country's admin forever. D18 (undp/monbo#236, 2026-12-10) decided that a hidden layer can
be deleted, with its raster and metadata, while its id stays reserved so that no later layer
takes it. CAMPOS-12 fixed how a deletion is stored (a tombstone, `admin-deletion`); this change
applies it to `index.json`.

## What Changes

- `DELETE /admin/layers/{id}` deletes a hidden layer of the session's country and returns the
  country's layers (like `DELETE /admin/fields`). 409 while the layer is published or one of its
  raster uploads is in progress; 404 for an unknown, already deleted or other country's id.
- The layer's index entry becomes the tombstone `{"id": <id>, "deleted": true}`, in place. Then
  its raster (every `<stem>-vN.tif` version no other layer of the country uses) and its es/en
  metadata are removed from the share. A file that can't be removed is logged and left behind;
  the deletion still succeeds.
- `LayerStore.read_index()` stops returning tombstones, so the public listing, lookups by id
  (analysis, tiles, images), the admin listings, the category counts and
  `tools/layers-ops countries list` never see a deleted layer. Every writer of `index.json`
  starts from a new raw read that keeps tombstones as stored, and `write_index` refuses a write
  that would drop one.
- `create_layer` counts tombstones when it picks the next id, so a deleted id is never reused.
- `tools/layers-ops periods` (`coverage_periods.fill_periods`) skips tombstones and keeps them
  unchanged.
- The ingestion slot records the layer it is uploading for, so a deletion also sees an upload
  that is still streaming.
- `CLAUDE.md` («Map layers») and the module docstring of `admin/layers.py` stop saying layers
  are never deleted.
- Contracts regenerated (`openapi.json`, `schema.d.ts`).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `layer-administration`: adds «Delete a hidden layer»; «Enable and disable layers» no longer
  says there is no delete endpoint; «Create a layer» counts deleted layers for the next id.
- `layer-storage`: adds «Deleted layers are tombstones in the index»; «Layer ids are numbered
  within each country» keeps deleted ids reserved; «Layers resolvable by id regardless of
  enabled state» says a deleted layer doesn't resolve.

## Non-goals

- The admin UI (trash icon, modal, pencil): change `admin-delete-layer-ui`.
- Deleting categories and the shared `admin-deletion` requirement «Deleted entries are
  tombstones», which CAMPOS-13 (undp/monbo#266) modifies.
- Deleting a published layer in one step, undeleting, or listing deleted ids.
- Cleaning leftover files through the API, old ingestion jobs or share staging files.
- Changing what a browser tab opened before the deletion shows beyond what the API already
  answers (see design, decision 7).

## Impact

- API: `app/modules/layers/store.py`, `app/modules/layers/categories.py`,
  `app/modules/layers/coverage_periods.py`, `app/modules/admin/layers.py`,
  `app/modules/admin/ingestion.py`, `app/modules/admin/rasters.py`,
  `app/modules/admin/countries.py`, and their tests.
- Contracts: `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` (one new route, no model
  change).
- Docs: `CLAUDE.md`. `docs/maps.md` and `docs/architecture.md` are written by the documenter.
- Rollback: the release before this train reads a tombstone as an invalid layer: hidden from
  the public listing, not editable, publishable or uploadable, and its id still counted.
