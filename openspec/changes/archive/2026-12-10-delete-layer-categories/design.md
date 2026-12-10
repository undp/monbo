## Context

`categories.json` is a JSON list validated entry by entry by `parse_categories`
(`apps/api/app/modules/layers/categories.py:109`): each entry goes through `StoredCategory`
(`:80`, strict, `extra="ignore"`), a rejected entry's id goes to `invalid_ids` (`:132-133`)
and an id that appears more than once is rejected in every copy (`:115-119`, `:135-137`).
`effective_categories` (`:172`) is what every reader lists: the valid entries, plus the
built-in `deforestation` first unless the file defines it (valid or rejected).

Writes: `LayerStore.put_category` (`apps/api/app/modules/layers/store.py:415`) reads the raw
entries (`_read_category_entries`, `:460`), replaces or adds one entry and writes every other
entry back as stored. `LayerStore.write_categories` (`:398`) replaces the whole file with
`parse_categories(...).categories` (`:404`): it would drop a tombstone. Its only caller is
`migrate_countries` (`apps/api/app/modules/layers/migrate_countries.py:137`), with
`[DEFAULT_CATEGORY]`.

The admin routes (`apps/api/app/modules/admin/categories.py`) list (`:184`), create
(`:205`), edit (`:233`) and enable (`:286`); the module docstring says categories are never
deleted (`:5`). A new id comes from `new_category_id` (`:75`) with `taken` = valid ids plus
`invalid_ids` (`:219-221`). `layerCount` and `publishedLayerCount` (`:106-107`) and every
layer check go through `layers_in` (`apps/api/app/modules/admin/helpers.py:60`), which
matches `entry["category_id"]`.

`LayerStore.read_index` applies `_with_defaults` (`store.py:116-125`) to every index entry:
an entry without `category_id` gets `deforestation`, and one without `enabled` gets `true`.
A layer tombstone (`{"id": 4, "deleted": true}`, written by CAMPOS-14) would therefore be
read as a published `deforestation` layer, counted in `layerCount`/`publishedLayerCount`
and blocking `deforestation`'s switch and polarity.

The convention is CAMPOS-12's (`openspec/changes/archive/2026-12-10-delete-custom-upload-fields/design.md`,
decision 1) and the live requirement "Deleted entries are tombstones"
(`openspec/specs/admin-deletion/spec.md:6`). The four rules the review of #268 asked to add
are in undp/monbo#236 (comment 7589153827).

## Goals / Non-Goals

**Goals:**

- Delete a category of the session's country, keeping its id reserved, with D18's limits:
  never `deforestation`, never while it has layers (naming them).
- Make `categories.json` readers tombstone-aware, and keep tombstones on every write.
- Make every category-layer count ignore a layer tombstone, whatever CAMPOS-14 does in
  `read_index`.
- Bring the four missing rules into the `admin-deletion` spec.

**Non-Goals:**

- The admin UI (`delete-layer-categories-ui`).
- `admin/layers.py`, `read_index`/`_with_defaults` and `tools/layers-ops periods` code:
  CAMPOS-14 owns the index. This change only states the `periods` rule in the spec.
- Deleting a rejected entry, cascades, undelete.

## Decisions

### 1. Parsing a category tombstone

`layers/categories.py` gets `_StoredDeletedCategory(_Stored)`: `id: str =
Field(pattern=CATEGORY_ID_PATTERN)`, `deleted: Literal[True]`. Being a `_Stored`, it is
strict (`"true"`, `1` are not `True`) and ignores other keys (convention rule 2).

In `parse_categories`, an entry that is a dict with the key `deleted` (rule 1: a tombstone
iff that key) is not validated as `StoredCategory`:

- id `deforestation` → error `entry N ('deforestation'): the deforestation category can't
  be deleted`, id into `invalid_ids` (so, as for any rejected stored `deforestation`, the
  built-in one is not used: `effective_categories`, `:178-180`);
- otherwise `_StoredDeletedCategory.model_validate`; a failure is reported like any other
  entry's (`_describe`) and its id goes to `invalid_ids`;
- the repeated-id check is the same as for categories (`ids[...] > 1`): a tombstone and a
  live entry with the same id are both rejected (convention rule 2, uniqueness);
- a valid tombstone's id goes to a new `CategoriesFile.deleted_ids: frozenset[str] =
  frozenset()`, never to `categories`, and produces no error.

`effective_categories`, `resolve_category` and every listing read `file.categories`, so a
tombstone is never listed or resolved: a layer pointing at a deleted id gets
`unknown_category` (`resolve_category`, `:195`). `deleted_ids` is not added to `defined`
in `effective_categories`: `deforestation` can't be a valid tombstone.

Alternative rejected: validating tombstones with a `deleted: bool = False` field on
`StoredCategory`. A full entry with `"deleted": true` would look live to the release before
this one, which ignores the unknown key (the convention's rejected alternative).

### 2. Writes keep tombstones

- `put_category` already writes untouched raw entries back as stored. It replaces "the entry
  with its id"; no route reaches it with a deleted id (Decision 4 answers 404 first), so it
  never overwrites a tombstone. Its re-parse for the cache (`store.py:452-456`) goes through
  the new `parse_categories`.
- `write_categories` refuses a list with errors (unchanged) and now writes, in input order,
  each valid category's `StoredCategory` dump and each tombstone as `{"id": id, "deleted":
  True}`. The cache is `parse_categories` of what was written (like `put_category`), so
  `deleted_ids` is cached too.
- New `LayerStore.delete_category(category_id: str) -> None`: under the lock, read the raw
  entries (`_read_category_entries`, raising `CategoriesUnreadable`), replace the first dict
  entry whose `id` is `category_id` by `{"id": category_id, "deleted": True}`, drop any other
  dict entry with that id, write atomically and refresh the cache as `put_category` does.
  It raises `ValueError` for `DEFAULT_CATEGORY_ID` and for an id with no entry (the route
  checks both first; this is the storage module's own guard).

### 3. Layer tombstones don't belong to a category

`layers_in` becomes:

```python
def layers_in(index: list[dict], category_id: str) -> list[dict]:
    return [
        entry
        for entry in index
        if "deleted" not in entry and entry["category_id"] == category_id
    ]
```

It is the only path from the index to a category's layers in the admin (`layerCount`,
`publishedLayerCount`, the adopted-layers, polarity, temporal and enable checks, and the new
delete check: `admin/categories.py:90`, `:225`, `:251`, `:315`). With `_with_defaults`, a
layer tombstone carries `category_id: "deforestation"` and `enabled: true`; the filter makes
that irrelevant whether or not CAMPOS-14 also filters tombstones in `read_index`.
`helpers.py` is not `admin/layers.py`; CAMPOS-14 is told through #236.

### 4. `DELETE /admin/categories/{category_id}`

In `admin/categories.py`, path type `CategoryId`, `response_model=AdminCategories`, status
200. Under `store.locked()`, in this order:

1. `category_id == DEFAULT_CATEGORY_ID` → 400 `The 'deforestation' category can't be
   deleted`.
2. `index = index_or_500(store)`; `categories = _readable_categories(store)` → 409 when
   unreadable.
3. `category_id in categories.file.invalid_ids` → 400 `Category '<id>' is invalid in the
   categories file: repair it with PUT first` (as `set_category_enabled`, `:302-307`).
4. `category_id not in categories.by_id()` → 404 (`_not_found()`): unknown, another
   country's (each country has its own store) or already deleted.
5. `layers = layers_in(index, category_id)`; any → 409 `Category '<id>' has layers
   (<ids>): move or delete them before deleting it`, ids via `describe_ids([entry["id"] for
   entry in layers])`.
6. `_delete(store, category_id)` (wrapping `store.delete_category` like `_put`:
   `CategoriesUnreadable` → 409).
7. Re-read with `read_country_categories(store)` and return the list as `list_categories`
   does (extract a `_admin_categories(index, categories)` helper used by both).

`logger.info("Admin deleted category %s in %s", category_id, session.country)`.

`create_category`'s `taken` adds `categories.file.deleted_ids`. `update_category` and
`set_category_enabled` need no code change: a deleted id is neither in `by_id()` nor in
`invalid_ids`, so both answer 404.

Status choices: 409 for "has layers" (the issue's contract; the state of the share conflicts
with the request and changes when the layers move), 400 for `deforestation` and for a
rejected entry (the request itself is not allowed). The response is the list, like `DELETE
/admin/fields/{key}`, so the web shows what the API has.

Alternatives rejected: `204 No Content` (the web would rebuild the list; every JSON route
declares `response_model`); deleting a category's hidden layers along with it (D18 says a
category with layers is not deleted).

### 5. Rollback

`main` (2.0.1) has no category support (`apps/api/app/modules/layers/categories.py` is not
in `origin/main`), so a rollback to it ignores `categories.json` altogether. The release
before this train that reads it is `dev`'s, whose `parse_categories` is byte-equal to the
one this change starts from. The test pins that reader with a frozen copy of its loop
(`StoredCategory` validation, repeated ids) in the test module, documented as such:
`{"id": "frontier", "deleted": true}` → `frontier` in `invalid_ids`, not in `categories`,
one error naming entry and id, the other entries listed, nothing raises. Under that release,
`new_category_id` counts `invalid_ids` as taken, so the reservation holds too. Its
`PUT /admin/categories/frontier` would "repair" the entry: an explicit admin action under a
rollback, accepted.

### 6. Wiring

- Data shape: `categories.json` may hold `{"id": "<id>", "deleted": true}`. No migration.
- API contract: `DELETE /admin/categories/{category_id}` → 200 `AdminCategories`; 400
  `deforestation` or rejected entry; 404 unknown/other country/deleted; 409 layers or
  unreadable file; 401/403 like every admin route. `pnpm contracts` regenerates
  `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts`.
- Cross-stack: the web client and UI are `delete-layer-categories-ui`.
- Signal tracing (the tombstone is a marker one writer leaves for other readers):
  - Emitter: `delete_category` route through `LayerStore.delete_category`.
  - Consumer: `parse_categories` (out of `categories`, into `deleted_ids`);
    `create_category` (`taken`); `update_category`/`set_category_enabled`/`delete` (404);
    `resolve_category` (`unknown_category` for a layer pointing at it).
  - State change: the category leaves every listing; its id can't be generated again.
  - External record: the tombstone in `<CC>/categories.json` on the share, and the admin
    log line.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/modules/layers/categories.py` | A tombstone validated as `StoredCategory` is reported as a broken category in the admin and in the logs on every read. | `categories.py:128-134` |
| `apps/api/app/modules/layers/categories.py` | A `deforestation` tombstone must not make the built-in reappear (that would silently swap the country's threshold for the global one). | `categories.py:9-12`, `:178-181` |
| `apps/api/app/modules/layers/store.py` | `write_categories` rebuilds the file from the filtered read and would free every reserved id (convention rule 5). | `store.py:404` |
| `apps/api/app/modules/layers/store.py` | Cache staleness: a write in the same mtime tick with the same size is read back from the cache unless the method refreshes it. | `store.py:406-413`, `:450-457` |
| `apps/api/app/modules/admin/helpers.py` | `_with_defaults` turns a layer tombstone into a published `deforestation` layer; `layers_in` would count it and lock `deforestation`. | `store.py:116-125`, `helpers.py:60-61` |
| `apps/api/app/modules/admin/categories.py` | The docstring rule ("never deleted", `:5`) contradicts the route if left. Another country's category must answer 404, never touch its file. | `categories.py:4-6`; `test_the_list_only_has_the_session_country`, `tests/modules/admin/test_categories.py:154` |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | Shared with CAMPOS-14: the second PR to merge must re-run `pnpm contracts` after merging the base. | undp/monbo#266 "Conflictos" |
