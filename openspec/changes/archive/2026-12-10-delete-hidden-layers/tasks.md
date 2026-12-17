Groups 1–2 write the storage layer, group 3 the admin routes, group 4 the tools, group 5
contracts and `CLAUDE.md`. Groups 1, 4 and 5 are mutually disjoint; group 3 depends on the
helpers of groups 1–2. Tests live under `apps/api/tests/` (mirroring `app/modules/`); run one
file with `uv run pytest <path>` from `apps/api`. Mutants run with
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs"`;
adapt a `--find` string to the code as written only if the name differs, keeping the same edit.

## 1. Tombstones in the index read and write

Globs: apps/api/app/modules/layers/categories.py, apps/api/app/modules/layers/store.py, apps/api/tests/modules/layers/test_store.py, apps/api/tests/modules/layers/test_categories.py

- [x] 1.1 Add `is_tombstone(entry)` (has the key `deleted`) and `tombstone_problem(entry)` (None when `deleted is True` and the id is a non-negative integer, else a short reason) to `app/modules/layers/categories.py`, next to `layer_id_of` (design, decision 1).
- [x] 1.2 In `LayerStore` (`store.py`): cache the stored entries; `read_index()` returns live entries with `_with_defaults`, leaving out tombstones and live entries whose integer id is a tombstone's, logging an error (once per entry, like `_log_hidden`) for an invalid tombstone and for such a live duplicate; add `read_index_entries()` (stored order, live entries defaulted, tombstones verbatim); `write_index` raises `TombstoneDropped(RuntimeError)` and writes nothing when the list lacks a stored tombstone (design, decision 2). Update the module docstring.
- [x] 1.3 Tests in `tests/modules/layers/test_store.py`: `read_index()` leaves out a valid tombstone, an invalid one (`"deleted": "true"` with every layer field) and a live entry sharing a tombstone's id; `read_index_entries()` returns a tombstone with no added key at its position; `write_index` refuses a list without a stored tombstone and the file is byte-identical; `write_index` accepts the list `read_index_entries()` gives back; `LayersRoot.country_layers` / `layers()` don't return a tombstone. Unit tests of `is_tombstone` / `tombstone_problem` in `tests/modules/layers/test_categories.py`.
  - Regression guard (reader blind): mutant `--find "if is_tombstone(entry)" --replace "if False"` on `store.py` turns the `read_index()` test red.
  - Regression guard (tripwire): mutant on `write_index`'s check, `--find "raise TombstoneDropped" --replace "pass  # raise TombstoneDropped"` turns the refusal test red.
  - Regression guard (verbatim tombstone): mutant `--find "entry if is_tombstone(entry) else _with_defaults(entry)" --replace "_with_defaults(entry)"` in `read_index_entries()` turns the "no added key" test red.

## 2. Writers start from the stored entries

Globs: apps/api/app/modules/admin/ingestion.py, apps/api/app/modules/admin/rasters.py, apps/api/app/modules/admin/countries.py, apps/api/tests/modules/admin/test_ingestion.py, apps/api/tests/modules/admin/test_countries_cli.py

- [x] 2.1 `activate` (`ingestion.py:266`) reads `store.read_index_entries()`; `_ingestion_entry` skips tombstones (a deleted layer is `layer_not_found`).
- [x] 2.2 `IngestionSlot.acquire(job_id, country, layer_id)` records the target, `release` clears it; add `layer_upload_in_progress(country, layer_id)` (slot target, or an in-progress job file of that country and `layerId`) (design, decision 4). `rasters.py` passes the target to `acquire`.
- [x] 2.3 `add_country` (`countries.py:93`) checks emptiness with `read_index_entries()`.
- [x] 2.4 Tests: an activation on a country with a tombstone keeps it in place and verbatim; an activation for a layer deleted meanwhile fails the job with `layer_not_found` and leaves no raster in the folder; `layer_upload_in_progress` is true for the slot's target and for a fresh queued/running job file of that layer, false for another layer, another country, a stale job and an ended job; `add_country` refuses a folder whose index has only a tombstone; `countries list` doesn't count a tombstone.
  - Regression guard: mutant `--find "store.read_index_entries()" --replace "store.read_index()"` in `activate` turns the "keeps the tombstone" test red (via `TombstoneDropped` or the missing entry).

## 3. `DELETE /admin/layers/{id}` and the other layer routes

Globs: apps/api/app/modules/admin/layers.py, apps/api/app/modules/admin/ingestion.py, apps/api/tests/modules/admin/test_layers.py, apps/api/tests/modules/admin/test_categories.py

- [x] 3.1 `_position` skips tombstones; `create_layer`, `update_layer` (under the lock) and `set_layer_enabled` read `read_index_entries()`; `create_layer` skips tombstones in its unaddressable check and computes the next id over every stored integer id, tombstones included (design, decision 2).
- [x] 3.2 Extract `_admin_layers(store)` from `list_layers`; move or share `_raster_stem` so there is one definition (design, decision 5).
- [x] 3.3 Add `DELETE /{layer_id}` with `response_model=list[AdminLayer]`: 404 / 409 published / 409 upload, the files to remove (decision 5), tombstone write, removals, `logger.error` for files left behind, `logger.info` (design, decision 3). Rewrite the module docstring (`layers.py:1-12`): hidden layers can be deleted, ids are never reused.
- [x] 3.4 Tests in `tests/modules/admin/test_layers.py`, one per scenario of «Delete a hidden layer»: deletes a hidden layer (200, list without it, tombstone at its position, both raster versions and the four metadata files gone); published → 409 and nothing changes; upload in progress for that layer → 409, for another layer → 200; another country → 404; already deleted → 404 (and `PUT`/`PATCH` on it → 404); shared stem keeps the other layer's version; a file whose `unlink` raises `OSError` (monkeypatched) → 200, tombstone written, error logged naming it; an entry with an invalid `raster_filename` type is deletable and nothing outside the folder is touched; the route requires an admin session (add it to the parametrized `test_layer_routes_require_an_admin_session`).
  - Fix tripwire (route exists): the 200 test is red against the pre-change tree (405).
  - Regression guard (published): mutant `--find "if is_enabled(entry):" --replace "if False:"` in `delete_layer` turns the 409 test red.
  - Regression guard (shared stem): mutant that drops the shared-stem check (`--find "if stem not in other_stems" --replace "if True"`) turns the shared-stem test red.
- [x] 3.5 Tests of id reservation and later writes: after deleting the highest layer through the route, `POST /admin/layers` gets max+1; after a deletion, a create, an edit, a hide and a raster activation keep the tombstone verbatim (fix tripwires: red against the pre-change tree, where the route answers 405).
  - Regression guard: mutant `--find "for entry in entries" --replace "for entry in live"` (whatever expression restricts the max to live entries) in `create_layer`'s id computation turns the max+1 test red.
- [x] 3.6 Test in `tests/modules/admin/test_categories.py`: after deleting a category's only (hidden) layer, `GET /admin/categories` gives it `layerCount` 0. (If CAMPOS-13 merged into `feat/upload-fields` before this change is applied, also assert the category's `DELETE` now succeeds.)
- [x] 3.7 Rollback test (design, decision 8): with `is_tombstone` patched to `lambda entry: False` where it is imported, an index with `{"id": 4, "deleted": true}`: `GET /maps?country=CO` doesn't list 4; `POST /layer_analysis/analyze` with `maps: [4]` answers 200 with every value `null`; `GET /admin/layers` answers 200; `PUT`, `PATCH` enable and the raster upload of 4 answer 400; `POST /admin/layers` gets an id above 4.

## 4. `tools/layers-ops periods`

Globs: apps/api/app/modules/layers/coverage_periods.py, apps/api/tests/modules/layers/test_coverage_periods.py, apps/api/tests/modules/layers/test_azure_periods.py

- [x] 4.1 `fill_periods` appends tombstones unchanged, with no change and no warning (design, decision 6).
- [x] 4.2 Tests: `fill_periods` keeps a tombstone (also one with an extra key) byte-for-byte and warns nothing; `fill_root` and `azure_periods.run` (with the fake share of `test_azure_periods.py`) publish an index with a tombstone and a layer to fill, keeping the tombstone.
  - Regression guard: mutant `--find "if is_tombstone(entry):" --replace "if False:"` in `fill_periods` with a tombstone that carries `"baseline": "2020"` turns the test red.

## 5. Contracts and `CLAUDE.md`

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts, CLAUDE.md

- [x] 5.1 Run `pnpm contracts` from the root; commit `openapi.json` and `schema.d.ts` with the route.
- [x] 5.2 `CLAUDE.md` «Map layers»: «A layer `id` is part of the contract with the web and appears in results: never renumber or reuse one.» becomes: a hidden layer can be deleted (`DELETE /admin/layers/{id}`), which leaves a tombstone reserving its id (`admin-deletion`) and removes its rasters and metadata; ids are never renumbered or reused. Keep the paragraph's length.
- [x] 5.3 Run, from `apps/api`: `uv run pytest`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app`, `uv run python -m app.openapi --check`.

Must not: write under `docs/` (the documenter does), edit `openspec/specs/`, touch `admin/categories.py` or `layers_in` (CAMPOS-13), or regenerate any numeric or regression baseline.
