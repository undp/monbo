## Context

`fields.json` is a JSON list, validated all-or-nothing by `parse_fields`
(`apps/api/app/modules/layers/fields.py:226`): any problem makes the country use the
whole default configuration. Writes go through `LayerStore.update_fields`
(`apps/api/app/modules/layers/store.py:481`), which reads the raw entries
(`_read_fields_entries`, `store.py:520`), lets the route mutate them under the lock,
refuses a result `parse_fields` would reject, and writes every untouched entry back as
stored. The admin routes live in `apps/api/app/modules/admin/fields.py`: create (`:345`),
reorder (`:390`), edit (`:427`) and enable (`:487`). Nothing deletes; the module
docstring says so (`:4`).

A custom field's key comes from its Spanish label: `new_field_key`
(`admin/fields.py:147`) slugs it and adds `_2`, `_3`... while the candidate is in
`taken`. `create_field` builds `taken` from the raw entries' ids and the labels of the
effective fields (`admin/fields.py:366-371`). The parse route rejects an `attributes`
key that is not one of the country's custom fields (`app/modules/farms/fields.py:64-69`)
and silently drops a disabled one (`farms/fields.py:84-85`).

D18 (undp/monbo#236, 2026-12-10): only custom fields are deleted; their key stays
reserved forever; categories and layers will be deleted too (CAMPOS-13, CAMPOS-14), with
the same reservation of their ids. This change fixes how a deletion is stored, for the
three files.

## Goals / Non-Goals

**Goals:**

- Delete a custom field, keeping its key out of reach of every later field.
- Write the tombstone convention once, for `fields.json`, `categories.json` and
  `index.json`, including what public readers and `tools/layers-ops` do.
- Keep a tab opened before the deletion working.

**Non-Goals:**

- Deleting categories or layers, and any change to `categories.json` or `index.json`
  readers (CAMPOS-13, CAMPOS-14 apply the convention there).
- The admin UI (`admin-delete-confirmation-ui`).
- Undeleting, listing reserved keys, reserving a deleted field's labels.

## Decisions

### 1. The tombstone convention (shared with CAMPOS-13 and CAMPOS-14)

A deletion by the admin **replaces the entry, in place, by a tombstone**: an object with
exactly two keys, the entry's `id` (same type as a live entry's: a field key, a
category id string, a layer id integer) and `"deleted": true`.

```json
[
  {"id": "producer"},
  {"id": "certificac", "deleted": true},
  {"id": "lote", "type": "text", "label": {"es": "Lote", "en": "Lot"}}
]
```

Rules, the same in the three files:

1. **Shape.** An entry with a `deleted` key is a tombstone. `deleted` SHALL be the JSON
   boolean `true` (strict: `"true"`, `1` or `false` are invalid, so a hand edit can't
   half-delete an entry). Its `id` SHALL be one a deletable live entry could have: a
   custom key (`CUSTOM_KEY_PATTERN`, not in `RESERVED_CUSTOM_KEYS`), a category id
   (`CATEGORY_ID_PATTERN`, never `deforestation`), a layer id (a non-negative integer).
   Other keys on a tombstone are ignored (house rule: unknown keys are ignored), but the
   API never writes any.
2. **Uniqueness.** An id appears once in a file, live or tombstone. A tombstone and a
   live entry with the same id is the file's existing "repeated id" problem
   (`fields.json`: the whole file is invalid; `categories.json`: both are rejected, as
   `parse_categories` does today for repeated ids, `categories.py:135`).
3. **Readers never see it.** The storage module's validated read is the only place that
   knows tombstones: `parse_fields` (and, later, `parse_categories` and the index read)
   leaves them out of the entries it returns and reports their ids apart
   (`FieldsFile.deleted_keys` here; `deleted_ids` for the other two). Every public route
   (`GET /fields`, `GET /categories`, `GET /maps`, `GET /countries`), every resolution
   by id (analysis, tiles and images resolve layers by id regardless of the listing,
   `store.py:886-891`: a tombstoned layer id resolves like an unknown one, 404) and every
   admin listing reads through it, so a tombstone is never listed, resolved or counted.
4. **Reservation.** Every id assignment counts tombstone ids as taken:
   `new_field_key` (here, through the raw entries' ids), `new_category_id` (its `taken`,
   `admin/categories.py:219-221`, adds `deleted_ids`), and the next layer id
   (`max(...) + 1`, `admin/layers.py:318`, computed over live entries and tombstones).
5. **Writes keep tombstones.** A read-modify-write starts from the raw entries
   (`_read_fields_entries`; `_read_category_entries`, `store.py:460`; a raw index read
   for CAMPOS-14), never from the filtered read: rebuilding a file from the filtered
   read drops its tombstones and frees their ids, which is the bug this convention
   exists to prevent. Each unit tests that an unrelated write after a deletion keeps
   the tombstone.
6. **Limits and orders ignore it.** A tombstone doesn't count toward a cap (the 10
   custom fields) and is never part of an order a route asks for (`PUT /admin/fields`).
7. **Never undone by the API.** No route recreates, renames or undeletes a tombstone. An
   operator's hand edit of the share can; that is outside the admin's guarantees.
8. **`tools/layers-ops`.** `countries list` counts layers through `read_index`
   (`admin/countries.py:137-145`): once CAMPOS-14 filters there, tombstones aren't
   counted. `periods` reads and republishes the raw index (`azure_periods.py:87-110`):
   it must skip tombstones (they have no years) and publish them unchanged. `seed`
   rebuilds the share from Git and empties it first (`layers-ops.sh:8`); the Git index
   never has tombstones (the admin only writes the share), so a seed forgets every
   reservation. That is acceptable: a seed is an environment reset, not an edit.
9. **Rollback.** `fields.json` is new in this release train, so no earlier release reads
   it. `categories.json` and `index.json` are read by the release before the train:
   CAMPOS-13 and CAMPOS-14 must check, with a test against the pre-convention reader
   behaviour, that a tombstone there is rejected as one invalid entry and hidden, never
   a crash or a resurrected entry.

Alternatives rejected:

- **Keep the whole entry with `deleted: true`.** Keeps an audit trail, but every reader
  must remember to skip a full-looking entry, and an older reader that ignores unknown
  keys resurrects it. A layer's entry would also keep pointing at a raster CAMPOS-14
  deletes.
- **A separate list (`{"fields": [...], "deleted": [...]}`) or a sidecar file.** Changes
  the shape of a file every reader parses (`index.json` is a list for `tools/layers-ops`
  too) or adds a second file to keep consistent under the lock.
- **Remove the entry and keep a reserved list in code.** Reservations are per country
  and made at runtime; code can't hold them.

### 2. Parsing tombstones in `fields.json`

`parse_fields` gets a `_StoredDeleted` model (strict, `extra="ignore"`): `id` with the
custom key pattern and the `_not_reserved` check, `deleted: Literal[True]`. `_build` (or
the loop in `parse_fields`) sends an entry with a `deleted` key there, after rejecting a
core or builtin id with a readable error (`entry 3 ('region'): a core or builtin field
can't be deleted`). Valid tombstones go to `FieldsFile.deleted_keys: frozenset[str]`
(default empty), not to `fields`. The repeated-id count already covers every entry with
a string id (`fields.py:231-235`), tombstones included. The custom cap counts `fields`,
so tombstones don't count. `default_fields_file` keeps `deleted_keys` empty.

### 3. `DELETE /admin/fields/{key}`

In `admin/fields.py`, next to `set_field_enabled`, with `FieldKey` as path type and
`response_model=AdminUploadFields`, status 200:

- `mutate(raw)`: `field = _find(parse_fields(raw).fields, key)` (404 for an unknown key,
  another country's key or a tombstone); a core field is refused with `_refuse_core`'s
  400; a builtin field with 400 `'<key>' is a builtin field: it can't be deleted, disable
  it instead`; otherwise the entry with that id is replaced in place by
  `{"id": key, "deleted": True}`.
- Through `_write`, so an unreadable or invalid file is 409 and never overwritten.
- `logger.info("Admin deleted field %s in %s", key, session.country)`.
- Returns `_admin_fields(file)`: the web shows the list the API returns, as after a
  reorder.

The response model is the existing `AdminUploadFields`, so the contract change is one
path. The module docstring changes from "never deleted" to "custom fields may be
deleted; their key stays reserved (a tombstone, see `layers/fields.py`)".

Alternative rejected: `204 No Content`. The web would have to rebuild the list itself,
and the repo's rule is that every JSON route declares `response_model`; returning the
list matches `PUT /admin/fields`.

### 4. Reorder ignores tombstones

`reorder_fields` computes `current` from the raw entries that are not tombstones, so an
order never names a deleted key (one that does is `unknown`, 400). The stored list is the
live entries in the new order, then the tombstones in their previous relative order.

### 5. Creating a field after a deletion

`create_field` already reserves every raw id (`admin/fields.py:366`), tombstones
included: "Certificación RFA" after deleting `certificac` gives `certific_2`. No code
change, only tests. The cap check counts effective custom fields, so a deletion frees a
place.

### 6. The parse route drops deleted keys

`LayersRoot.country_fields` (`store.py:943`) gets a sibling, `country_fields_file(code)
-> FieldsFile` (the default file for an unregistered or disabled country), and
`country_fields` returns its `.fields`. `parse_farms_data` (`farms/validations.py:309-322`)
caches the `FieldsFile` per country and passes `deleted_keys` to
`validate_farm_fields(farm, fields, locale, deleted_keys=frozenset())`, which skips a
deleted key in the unknown-key loop. The value is then dropped, as a disabled field's is,
because only enabled custom fields are read. The 10-entry cap on `attributes` is
unchanged.

### 7. Wiring

- Data shape: `fields.json` gains the tombstone entry (Decision 1). No migration: no
  file has one yet.
- API contract: `DELETE /admin/fields/{key}` → 200 `AdminUploadFields`; 400 core or
  builtin; 404 unknown; 409 broken file; 401/403 as every admin route.
- Cross-stack: `pnpm contracts` regenerates `openapi.json` and `schema.d.ts`; the web
  client and UI come in `admin-delete-confirmation-ui`.
- Signal tracing (the tombstone is a marker one writer leaves for other readers):
  - Emitter: `delete_field` in `admin/fields.py`, through `LayerStore.update_fields`.
  - Consumer: `parse_fields` (leaves it out of `fields`, reports `deleted_keys`);
    `create_field` (key taken); `reorder_fields` (outside the order);
    `validate_farm_fields` (drops the key).
  - State change: the field disappears from every listing and the parse route stops
    rejecting its key; the key can't be generated again.
  - External record: the tombstone in `<CC>/fields.json` on the share, and the admin log
    line.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/modules/layers/fields.py` | A tombstone parsed as a custom field fails validation and makes the whole country fall back to the default (all-or-nothing). | `fields.py:214-223`, `:257-258` |
| `apps/api/app/modules/layers/store.py` | `update_fields` appends missing core/builtin entries to `raw`; a tombstone is not one, but `listed` must still see its id so nothing is appended twice. | `store.py:496-504` |
| `apps/api/app/modules/admin/fields.py` | `reorder_fields` sorts every raw entry by `position[...]`: a tombstone missing from `order` raises `KeyError` (500) unless excluded. | `admin/fields.py:400-420` |
| `apps/api/app/modules/admin/fields.py` | The docstring rule ("never deleted") is quoted by docs and by `CLAUDE.md`; leaving it stale contradicts the route. | `admin/fields.py:4`, `CLAUDE.md:155` |
| `apps/api/app/modules/farms/fields.py` | The unknown-key 400 is the documented answer for a key that is not a field; it must stay for keys that never existed. | `farms/fields.py:64-69`; `test_parse_fields.py:198` |
| `apps/api/app/modules/farms/validations.py` | Fields are cached per country within one request; the cache type changes. | `validations.py:309-322` |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | CI fails both jobs when either is stale. | `CLAUDE.md`, "Commands" |
| `CLAUDE.md` | No known hazard beyond keeping the invariant line true. | — |

## Risks / Trade-offs

- [A hand edit adds `"deleted": false` to a live custom field] → strict `Literal[True]`
  makes the file invalid (default configuration, error shown in the admin) instead of
  silently deleting or keeping it.
- [Tombstones grow without bound] → about 40 bytes each; a country would need thousands
  of deletions to matter.
- [A label is freed by a deletion] → an Excel downloaded before the deletion with that
  column is read as the new field of the same label. Accepted: the same label means the
  same data, and the new field's type check still applies.
- [`seed` forgets reservations] → documented in Decision 1.8; seeding is a reset.

## Migration Plan

None: no `fields.json` has a tombstone, and the file is new in this release train.
Rollback to a release before the train ignores `fields.json` entirely.

## Open Questions

None. The four product questions (tombstone format, labels, old templates, freeing a
place under the cap) are asked at Puerta 1 with this plan's answers as the default.
