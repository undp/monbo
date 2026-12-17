## Context

A country's layers live in `<CC>/index.json`, a JSON list read by `LayerStore.read_index`
(`apps/api/app/modules/layers/store.py:202-225`). That read is cached, deep-copied, and applies
`_with_defaults` to every entry (`store.py:116-125`: `enabled` → `true`, `version` → `1`,
`category_id` → `deforestation` when missing). `write_index` (`store.py:386-396`) writes a list
atomically and refreshes the cache.

The same read serves readers and writers:

- readers: `LayersRoot.layers()` / `country_layers()` (`store.py:783-839`, used by `GET /maps`,
  `GET /countries`, `find_layer` at `store.py:954-962`, and analysis, tiles and images through
  `maps/helpers.py:39,59`); `GET /admin/layers` (`admin/layers.py:243-258`, through
  `index_or_500`, `admin/helpers.py:26-30`); the category admin (`admin/categories.py:194,217,248,300`,
  counting with `layers_in`, `admin/helpers.py:60-61`); the upload check
  (`admin/rasters.py:28-35`); the ingestion job (`admin/ingestion.py:302-310,374-375`);
  `countries list` (`admin/countries.py:137-145`).
- writers (read, mutate, write the whole list back): `create_layer`
  (`admin/layers.py:299-331`), `update_layer` (`:352-364`), `set_layer_enabled` (`:381-422`),
  the raster activation (`admin/ingestion.py:263-280`), `add_country` (`admin/countries.py:93,104`).
  `coverage_periods.fill_root` reads the raw JSON (`coverage_periods.py:117-121`) and writes
  with `write_index` (`:155`); `azure_periods.run` downloads and republishes the raw list
  (`azure_periods.py:85-110`) through the same `fill_periods` (`coverage_periods.py:100-114`).

Nothing deletes a layer today (`admin/layers.py:4-6`). A new layer's id is
`max(entry["id"] for entry in index) + 1` (`admin/layers.py:318`). Rasters are versioned:
`<stem>-v<N>.tif`, the stem being the current file's without `-v<N>`, or `layer-<id>`
(`_raster_stem`, `admin/ingestion.py:243-247`), and the next version skips any existing file
(`ingestion.py:268-270`), so two layers can share a stem after the per-country migration
(`_free_metadata_stem` docstring, `admin/layers.py:261-265`). Previous versions stay on the
share (`docs/maps.md:1581`). Metadata files are `metadata/{attributes,considerations}/<lang>/<file>`
(`store.py:193-198`).

CAMPOS-12 fixed the tombstone convention for the three admin files
(`openspec/changes/archive/2026-12-10-delete-custom-upload-fields/design.md`, decision 1) and
D18 (undp/monbo#236) the product rules: only a hidden layer is deleted, its raster and es/en
metadata go with it, an upload in progress blocks it, and its id is never reused. CAMPOS-13
(undp/monbo#266, in parallel) modifies `admin-deletion` and makes `layers_in` skip entries with
`deleted` (undp/monbo#236, comment 7589822230); both are compatible with this design.

User decisions for this unit (2026-12-10, relayed by the orchestrator): every raster version
the layer owns is removed (1a); a file that can't be removed is logged and the deletion still
succeeds (2a); only an upload for the same layer blocks (3a); an open tab's behaviour is
accepted as the API answers it and written in the spec (4a); the route returns the country's
layers, like `DELETE /admin/fields` (5b).

## Goals / Non-Goals

**Goals:**

- Delete a hidden layer, its rasters and its metadata, keeping its id reserved forever.
- Make every reader blind to tombstones without touching each reader.
- Make it impossible for a writer to silently drop a tombstone.
- Keep the previous release safe on an index that has tombstones.

**Non-Goals:**

- The admin UI (change `admin-delete-layer-ui`), categories (CAMPOS-13), the shared
  `admin-deletion` requirement text (CAMPOS-13).
- Undeleting, cleaning leftover files through the API, deleting a published layer.

## Decisions

### 1. Tombstones in `index.json`

An entry is a tombstone if and only if it has the key `deleted` (rule 1 of the convention). A
new helper in `app/modules/layers/categories.py`, next to `layer_id_of` (`categories.py:279-283`):

```python
def is_tombstone(entry: dict) -> bool:          # has the key "deleted"
def tombstone_problem(entry: dict) -> str | None:  # None when valid
```

A valid tombstone has `deleted is True` and `layer_id_of(entry)` non-negative. An invalid one
is still a tombstone (never a layer), and the index read logs it once as an error naming its
position. Its integer id, if any, still counts as taken.

Rejected: treating an entry with `"deleted": "true"` as a live layer with an invalid field. It
would keep it resolvable by id for analyses, i.e. half-alive, and it contradicts rule 1.

### 2. Two reads, one guarded write (`store.py`)

- The cache keeps the **stored** entries (as parsed), not the defaulted ones.
- `read_index()` keeps its signature and meaning for readers: live entries only, with
  `_with_defaults`. It leaves out tombstones and any live entry whose integer id is a
  tombstone's (logged as an error: a deleted id never comes back).
- `read_index_entries()` (new) returns every stored entry in order, for writers: live entries
  with `_with_defaults` (what writers persist today), tombstones exactly as stored (no defaults:
  `_with_defaults` would add `enabled: true` and `category_id`). `None` when unreadable, like
  `read_index`.
- `write_index(entries)` refuses (raises `TombstoneDropped`, a `RuntimeError` subclass) a list
  that doesn't contain every tombstone currently stored, compared by value, and writes nothing.
  It is the tripwire for a writer left on `read_index()`. The admin routes turn it into a 500
  through the default handler (it is a bug, not user input).

Callers moved to `read_index_entries()`: `create_layer`, `update_layer` (the part under the
lock), `set_layer_enabled`, `activate` (`ingestion.py:266`), `add_country`'s emptiness check
(`countries.py:93`: an index with only tombstones is not empty). Every other caller stays on
`read_index()` and becomes blind to tombstones with no change.

In `admin/layers.py`, `_position` skips tombstones (404 for a deleted id) and
`create_layer`'s unaddressable check skips them (an invalid tombstone doesn't block creation).
The next id is `max(layer_id_of(e) for every stored entry with an integer id) + 1`.

Rejected: filtering in each reader (a dozen call sites, the next one forgets);
`read_index(include_deleted=True)` (a boolean that flips the meaning of the most used read);
re-inserting tombstones inside `write_index` (positions can't be recovered once the caller
dropped them).

### 3. `DELETE /admin/layers/{layer_id}` (`admin/layers.py`)

`response_model=list[AdminLayer]`, status 200. Under `store.locked()`:

1. `entries = read_index_entries()` (500 when unreadable); `position` of the live entry (404).
2. 409 `Layer {id} is published: hide it before deleting it` when `is_enabled(entry)`.
3. 409 `A raster is being uploaded for layer {id}; wait for it to end` when
   `layer_upload_in_progress(country, layer_id)` (decision 4).
4. Compute the files to remove (decision 5) from `entries`.
5. `entries[position] = {"id": layer_id, "deleted": True}`; `write_index(entries)`.
6. Remove each file (`unlink(missing_ok=True)`); an `OSError` adds it to `left_behind`.
7. `logger.error("Layer %s of %s was deleted, but these files are left on the share: %s", ...)`
   when `left_behind`; always `logger.info("Admin deleted layer %s in %s", ...)`.

It answers the listing of `list_layers`, extracted into `_admin_layers(store)` and reused by
both routes.

The index is written before any file is removed: a crash between the two leaves orphan files
and a deleted layer, never an index entry pointing at missing files, and the id is reserved
from the first write. Removing files under the lock is required for metadata (every metadata
read and write holds it, `store.py:18-25`); rasters are read without the lock, so a tile being
served may hold one open on SMB and make its removal fail: that is case 2a.

### 4. Upload in progress for one layer (`ingestion.py`)

`IngestionSlot.acquire(job_id, country, layer_id)` records the target; the upload route
(`rasters.py:80`) passes it. New `layer_upload_in_progress(country, layer_id) -> bool`: true
when the slot holds that target, or when a job file on the share (`store.list_jobs()`, jobs live
at the root) has that `country` and `layerId` and `is_in_progress(job)` (`ingestion.py:148-153`).
The slot covers an upload still streaming its body (the job file is written only after the body
arrives, `rasters.py:99-102`); the job files cover a previous revision during a deploy.

Even if a deletion wins a race against an upload start, the activation re-reads the index under
the lock and fails the job with `layer_not_found` (`ingestion.py:227-230,266-267`) before any
raster lands in the folder.

### 5. Which files go (`admin/layers.py`)

From the stored entries, excluding the layer itself and tombstones, collect the other layers'
`raster_filename`, `attributes_filename` and `considerations_filename` (only strings) and their
raster stems.

- Raster stem: `_raster_stem` moves from `ingestion.py` to `app/modules/layers/store.py` (or
  stays in `ingestion.py` and is imported; either way one definition). Candidates: the entry's
  `raster_filename` when it is a safe bare name, plus, when no other layer has the same stem,
  every file in `rasters_dir` matching `^<re.escape(stem)>-v\d+\.tif$`. Minus every file another
  layer names.
- Metadata: for each of `attributes_filename` and `considerations_filename` that is a string,
  not named by another layer, the `es` and `en` paths from `store.attributes_path` /
  `store.considerations_path` (they return `None` for an unsafe name: skipped).

### 6. `tools/layers-ops periods`

`fill_periods` (`coverage_periods.py:100-114`) appends a tombstone unchanged, with no change and
no warning, before calling `_filled`. Today a tombstone already passes through because its
`baseline` is missing (`coverage_periods.py:60-70`); the explicit skip makes it independent of
that. `azure_periods.run` uses the same function, so the share path gets it too.

### 7. What a tab opened before the deletion shows (decision 4a)

Nothing is stored server side. Downloaded reports and exports don't change. An open tab keeps
its results; the layer's tiles and report images answer 404 (the PDF omits a missing image,
`apps/web/src/utils/report/sections.tsx:729`), and a new analysis naming the layer answers 400
`Unknown layers` (`layer_analysis/router.py:42-48`) for the whole request. Accepted: a partial
"successful" analysis would hide the problem. Written in `layer-storage`.

### 8. Rollback

The release before this train reads a tombstone through `_with_defaults`: `enabled: true`,
`version: 1`, `category_id: deforestation`, no `pixel_size` and no metadata names. So
`index_fields_problem` reports `pixel_size` (`categories.py:297-303`) and the layer is
`invalid_fields`: hidden from `GET /maps`; `PUT`, `PATCH` and the raster upload refuse it
(`refuse_invalid_fields`, `admin/helpers.py:86-96`; `admin/layers.py:386-392`); an analysis
naming it opens no raster and gives each farm `null` (`utils/maps.py:23-26`,
`layer_analysis/router.py:94-96`); `create_layer` still counts its id. The test simulates that
reader by patching `is_tombstone` to `False` (decision 1 is the only switch between the two
behaviours) and checks those answers and that nothing answers 500.

## Data shape

`index.json`, after deleting layer 4:

```json
[
  {"id": 0, "raster_filename": "gfw-v1.tif", "...": "..."},
  {"id": 4, "deleted": true},
  {"id": 5, "raster_filename": null, "...": "..."}
]
```

## API contract

`DELETE /admin/layers/{layer_id}` (admin session, country of the token).

| Status | When | Body |
|---|---|---|
| 200 | deleted | `AdminLayer[]`, the country's layers after the deletion |
| 401 | no or bad session | as every admin route |
| 404 | unknown, deleted, or another country's id | `{"detail": "Layer not found"}` |
| 409 | published | `{"detail": "Layer 4 is published: hide it before deleting it"}` |
| 409 | upload in progress for that layer | `{"detail": "A raster is being uploaded for layer 4; wait for it to end"}` |
| 500 | index unreadable, or a write that would drop a tombstone | `{"detail": ...}` |

No model changes: `openapi.json` and `schema.d.ts` gain the route only (`pnpm contracts`).

## Cross-stack wiring

The web client and page are change `admin-delete-layer-ui`. The public web needs nothing: it
lists layers from `GET /maps`.

## Signal tracing

The tombstone is a signal written by one route and read by every index reader.

- **Emitter:** `DELETE /admin/layers/{id}` (`admin/layers.py`), step 5 of decision 3.
- **Consumer:** `read_index()` leaves it out (listings, lookups, counts); `read_index_entries()`
  hands it to writers, which keep it; `create_layer` counts its id; `fill_periods` skips it;
  `write_index` refuses to drop it.
- **State change:** the layer stops existing for every route; the id is reserved; the category's
  `layerCount` drops by one.
- **External record:** `index.json` on the share (the tombstone itself) and the API log
  (`Admin deleted layer`, and the error naming files left behind).

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `app/modules/layers/store.py` | A writer left on the filtered read drops tombstones and frees their ids; the cache holding defaulted entries would add `enabled`/`category_id` to tombstones on write | `store.py:116-125,216-225,386-396`; CAMPOS-12 design, rule 5 |
| `app/modules/admin/layers.py` | `_position` / unaddressable check matching a tombstone (it has an integer id) would let a deleted id be edited or block creation; deleting the shared stem removes another layer's raster | `admin/layers.py:50-54,304-318`; `ingestion.py:268-270` |
| `app/modules/admin/ingestion.py` | Activation writes the index from a read: must keep tombstones; an upload still streaming has no job file yet | `ingestion.py:263-280`; `rasters.py:80-102` |
| `app/modules/admin/rasters.py` | Passing the target to the slot must not change the 409 for a busy slot | `rasters.py:73-81` |
| `app/modules/admin/countries.py` | `add_country` treats an index with only tombstones as empty and overwrites it with `[]` | `countries.py:93-104` |
| `app/modules/layers/coverage_periods.py` | A tombstone must be published byte-for-byte; a warning per tombstone would be noise | `coverage_periods.py:57-70,100-114` |
| `app/modules/layers/categories.py` | No known hazard: the new helpers are pure | — |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | CAMPOS-13 also changes them: the second PR to merge regenerates after bringing the base | undp/monbo#267 «Conflictos» |
| `CLAUDE.md` | States layer ids are never reused and layers not deleted; must be updated in the same PR | `CLAUDE.md:153`; repo rule «A change that alters something stated here» |

## Risks / Trade-offs

- [Leftover files when SMB refuses a removal] → logged with names; they are harmless and the
  operations team removes them by hand.
- [A seed resets the share and forgets reservations] → accepted in CAMPOS-12 (rule 8): a seed
  is an environment reset.
- [Concurrent CAMPOS-13 edits to `admin/helpers.py`] → this change doesn't edit `layers_in`;
  `read_index()` already removes tombstones before it.
