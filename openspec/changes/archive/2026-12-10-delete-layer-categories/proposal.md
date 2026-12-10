## Why

D18 (undp/monbo#236, 2026-12-10) lets a country's admin delete a layer category, except
`deforestation` and any category that still has layers, keeping its id reserved forever.
Today nothing deletes a category: the admin module says so
(`apps/api/app/modules/admin/categories.py:5`) and the `layer-categories` spec only forbids
reusing ids. CAMPOS-12 fixed how a deletion is stored (a tombstone, `admin-deletion` spec);
this change applies it to `categories.json` and adds the route (CAMPOS-13, undp/monbo#266).

## What Changes

- `categories.json` accepts a tombstone, `{"id": "<category id>", "deleted": true}`: readers
  leave it out, every id assignment counts it as taken, and every write keeps it.
- New route `DELETE /admin/categories/{category_id}` for the session's country: 400 for
  `deforestation` and for a rejected entry, 409 while the category has layers (naming them)
  or the file can't be read, 404 for an unknown, already deleted or other country's id.
  On success, 200 with the country's category list (`AdminCategories`).
- `layerCount`, `publishedLayerCount` and every category-layer check ignore a deleted
  layer's tombstone in `index.json` (written by CAMPOS-14), which today would be counted
  as a `deforestation` layer.
- `LayerStore.write_categories` keeps tombstones instead of dropping them.
- The `admin-deletion` requirement "Deleted entries are tombstones" gains the four rules
  left out of the live spec by #268 (tombstone iff `deleted` key; extra keys ignored on
  read; `tools/layers-ops periods` skips and republishes tombstones; rollback test).
- `openapi.json` and `schema.d.ts` regenerated.

## Non-goals

- The admin UI (trash icon, modal, pencil): change `delete-layer-categories-ui`.
- Deleting layers, and any change to `admin/layers.py` or the index readers in
  `layers/store.py` (CAMPOS-14, undp/monbo#267).
- Deleting a rejected category entry: it must be repaired with `PUT` first.
- Undeleting, listing reserved ids, or a cascade that deletes a category's layers.
- `docs/` (the documenter's, after the iteration closes).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `admin-deletion`: "Deleted entries are tombstones" gains the four convention rules
  (tombstone iff `deleted`, extra keys ignored, `tools/layers-ops periods`, rollback).
- `layer-categories`: "Per-country category file" accepts a tombstone and keeps a deleted
  category's id reserved.
- `layer-administration`: new requirement "Delete a category"; "Create a category" counts
  deleted ids as used; "List categories for administration" doesn't count deleted layers.

## Impact

- API: `app/modules/layers/categories.py`, `app/modules/layers/store.py`
  (`write_categories`, new `delete_category`), `app/modules/admin/categories.py`,
  `app/modules/admin/helpers.py` (`layers_in`).
- Contract: one new path; `openapi.json`, `apps/web/src/api/schema.d.ts`.
- Data: `<CC>/categories.json` on the share may hold tombstones. No migration.
- Rollback: the release before this one rejects a category tombstone as one invalid entry
  and hides it (tested).
- Parallel unit: CAMPOS-14 shares `admin/helpers.py` (read-only for it today),
  `openapi.json` and `schema.d.ts`.
