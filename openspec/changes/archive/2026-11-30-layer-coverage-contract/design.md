## Context

Unit EUDR-1 of the EUDR report orchestration (undp/monbo#192, sub-issue #193). A layer today is an index
entry (`id`, `pixel_size`, `baseline`, `compared_against`, `references`, …) plus per-language attributes
(`name`, `alias`, `coverage`, `source`, `resolution`, `contentDate`, `updateFrequency`, `publishDate`).

- `GET /maps` builds `BaseMapData` from the entry and the attributes (`apps/api/app/modules/maps/router.py:78-113`);
  `BaseMapData` already sets `json_schema_serialization_defaults_required` (`apps/api/app/models/maps.py:19`).
- Index types are checked strictly by `invalid_index_fields` (`apps/api/app/modules/layers/categories.py:260-289`);
  a layer with one is hidden from `GET /maps` and tagged `layer_issue: invalid_fields`
  (`apps/api/app/modules/layers/store.py:728`).
- The admin writes index fields in `_apply_input` (`apps/api/app/modules/admin/layers.py:110-136`) and lists them
  in `_to_admin_layer` (`:57-107`), showing an invalid value as `null` through `_shown_field` (`:149-161`).
  `LayerInput` is `extra="forbid"` and validates years with a model validator, which answers 422
  (`apps/api/app/modules/admin/models.py:74-113`; spec `layer-administration`, "Invalid years").
- Seeding and the per-country migration copy every entry key (`seed.py:87` `{**entry, …}`,
  `migrate_countries.py:123-127`), so new keys reach new shares without code changes there.

Decisions taken by the user on 2026-11-26 (relayed by the orchestrator, "según lo recomendado"):
fields in the index with these names; keep `publishDate`; GFW/TMF release date `null`; a layer without
period dates is labelled "Período de cobertura: no informado por la fuente" (applied by EUDR-2, never
falling back to the years); 422 on invalid admin input and hide a layer with an invalid stored value; the
user edits the dev share from the admin with the values in the PR.

## Goals / Non-Goals

**Goals:**
- Four new nullable, language-independent fields on every layer, stored snake_case, served camelCase.
- Validation in the admin API and in the index type check, with the same rules.
- GFW and TMF filled in the Git index from the providers' own pages.

**Non-Goals:**
- Report changes (EUDR-2, EUDR-4, EUDR-7); the admin form (next change, `admin-layer-coverage-form`).
- Retiring `publishDate`; national layer values (Q2); new layers (EUDR-12).
- Any coupling between the period and `baseline` / `compared_against`, or any analysis change.

## Decisions

### D1. Fields live in the index, not in the attributes
Dates and a version are the same in every language. In the attributes they would be duplicated per language
and could disagree. Alternative rejected: attributes (per-language, free text) — that is exactly why
`publishDate` is unusable today.

### D2. Names and shapes

| Index (snake_case) | `BaseMapData` (camelCase) | Type | Rule |
|---|---|---|---|
| `period_start` | `periodStart` | `str \| None` | ISO `yyyy-mm-dd`, a real calendar date, year 1900–2100 |
| `period_end` | `periodEnd` | `str \| None` | same; not before `period_start` when both are set |
| `dataset_version` | `datasetVersion` | `str \| None` | 1–100 characters |
| `dataset_release_date` | `datasetReleaseDate` | `str \| None` | ISO `yyyy-mm-dd`, year 1900–2100 |

`period` and not `coverage`: the attributes already use `coverage` for the geographic coverage. Each field
is independent of the others (a known end with an unknown start is valid), and allowed in any category.
`AdminLayer` and `LayerInput` use the snake_case names, like the rest of the admin contract. Strings, not
`date`: the index stores strings, Pydantic's lax `date` would accept integers (Unix timestamps), and the
web gets plain strings either way.

### D3. One validator for the index and the admin
Add to `apps/api/app/modules/layers/categories.py`, next to `stored_year` / `years_problem`:

```python
ISO_DATE_PATTERN = r"^\d{4}-\d{2}-\d{2}$"
DATASET_VERSION_MAX_LENGTH = 100

def stored_date(value: Any) -> date | None:
    """An ISO date as the index stores it ("2021-01-01"), or None when missing or null.
    Raises ValueError when it isn't a string in that form, isn't a calendar date, or its
    year is outside YEAR_MIN..YEAR_MAX."""

def period_problem(start: date | None, end: date | None) -> str | None:
    """Why a period is not valid, or None: the start is not after the end."""
    if start is not None and end is not None and start > end:
        return "period_start must not be later than period_end"
    return None
```

`invalid_index_fields` appends, after the existing checks and in this order: `period_start`,
`period_end` (also when both parse but `period_problem` fails), `dataset_version` (not `None`/missing and
not a string of 1–100 characters), `dataset_release_date`. `LayerInput` gets the four fields (default
`None`), each date with `pattern=ISO_DATE_PATTERN` plus a `field_validator` that calls `stored_date`, a
`dataset_version` with `max_length=DATASET_VERSION_MAX_LENGTH` (blank becomes `None` after
`str_strip_whitespace`), and its model validator also runs `period_problem`. Every failure raises
`ValueError`, so FastAPI answers 422, like "Invalid years".

### D4. Hidden, not served as null, on a bad hand edit
A bad stored value hides the layer (`invalid_fields`) and is shown as `null` in `GET /admin/layers` through
`_shown_field`. Alternative rejected: serving it as `null` and keeping the layer public, which would publish a
layer whose evidence fields silently disappeared. One rule for all index fields keeps the admin's existing
explanation valid. `_shown_field`'s probe covers a single field, so an inverted period shows both dates as
stored and only `layer_issue` reports it.

### D5. `GET /maps` reads with `.get`
`periodStart=map.get("period_start")` and likewise for the others: entries that predate the fields have no
keys and are served `null`. `is_public` already excludes layers with invalid fields, so the values reaching
`BaseMapData` are valid strings or `None` (no 500 on a hand edit: hazard of a96b1f7 / #187).

### D6. GFW and TMF values (Git index, flat ids 0 and 1)

| Layer | `period_start` | `period_end` | `dataset_version` | `dataset_release_date` |
|---|---|---|---|---|
| GFW (0) | `2021-01-01` | `2023-12-31` | `GFC-2023-v1.11` | `null` |
| TMF (1) | `2021-01-01` | `2023-12-31` | `TMF v1_2023` | `null` |
| MAATE (2, 4), IDEAM (3), MOCUPP (5) | `null` | `null` | `null` | `null` |

Sources (2026-11-26): UMD, "User Notes for Version 1.11 Update", loss 2001–2023
(https://storage.googleapis.com/earthenginepartners-hansen/GFC-2023-v1.11/download.html); JRC, "TMF 2023"
adds year 2023 (https://forobs.jrc.ec.europa.eu/TMF/data.php). Neither page gives a publication date. The
period starts in 2021 because the rasters keep loss after 2020 (`tools/update-gfw-tmf/run.py:233`, `gt(20)`
on `lossyear`; `:253`, `gt(2020)` on `DeforestationYear`), and the Earth Engine assets are
`UMD/hansen/global_forest_change_2023_v1_11` and `projects/JRC/TMF/v1_2023`
(`tools/update-gfw-tmf/config_example.py:16-17`). The keys are written explicitly as `null` on the national
layers, so the index shows they are pending rather than forgotten.

### Data shape, API contract, cross-stack wiring
- Data: four optional keys per index entry; no migration (missing means `null`). Older releases ignore
  them, and an older admin's `PUT` keeps them (`entry.update` only touches its own keys).
- API: `GET /maps` gains four always-present nullable fields (200). `GET /admin/layers` likewise.
  `POST /admin/layers` (201) and `PUT /admin/layers/{id}` (200) accept them; 422 on invalid values. A `PUT`
  replaces them like any other editable field: omitting one clears it.
- Web: only `schema.d.ts` and the test factories here; the admin form sends them in the next change. The
  analysis-invalidation check (`apps/web/src/context/DataContext.tsx:456-465`) must NOT compare these fields:
  they don't change the numbers.

### Signal tracing
`layer_issue: invalid_fields` already exists; this change only widens what emits it.
- Emitter: `invalid_index_fields` (`categories.py`) for the four new fields.
- Consumer: `LayersRoot.is_public` hides the layer; the admin UI's `layerVisibility` explains `invalid_fields`.
- State change: the layer leaves `GET /maps` / `GET /countries`; publishing it answers 400.
- External record: the error log naming country, layer and field (logged once, existing mechanism).

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/modules/layers/categories.py` | A new index field without a type check lets a hand edit 500 the whole `GET /maps`. | a96b1f7, 8cf336d (#187) |
| `apps/api/app/models/maps.py` | A field with a default that isn't marked required breaks `tests/test_openapi.py`. | `models/maps.py:19`, CLAUDE.md "Pydantic models are the contract" |
| `apps/api/app/modules/maps/router.py` | Indexing `map["period_start"]` instead of `.get` 500s on entries that predate the field. | `router.py:82-111` uses `.get` for optional keys |
| `apps/api/app/modules/admin/models.py` | `_Strict` forbids extra keys: a field missing from `LayerInput` makes every web save 422. | `models.py:43-46` |
| `apps/api/app/modules/admin/layers.py` | Forgetting the keys in `_apply_input` silently drops edits; using `_shown_field` without adding the field to `invalid_index_fields` always shows it. | `layers.py:110-161` |
| `apps/api/app/maps/index.json` | Flat ids differ from per-country ids; editing it does not change any share. | `docs/maps.md:470-475`, risk "Metadatos en el share" in #192 |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | Stale generated files fail both CI jobs. | CLAUDE.md "Changing a contract" |
| `apps/web/src/test/factories.ts` | New required fields break `tsc` for every test using `makeMap`/`makeAdminLayer` and the literal `MapData`s in `utils/layerTexts.test.ts`. | `factories.ts:96-116`, `:207-245` |
| `apps/api/tests/regression/test_parity.py` | No known hazard: it compares listed layer ids, not fields. | `test_parity.py:15-40` |

## Risks / Trade-offs

- [The repo index doesn't reach dev or prod] → manual step in the PR: edit GFW (id 0) and TMF (id 1) in the
  admin of CO, EC and CR with the values of D6, after the deploy.
- [`dataset_release_date` stays `null` for GFW/TMF, so the acceptance check "its publication date" can't be
  met with a value] → stated in the PR and on the sub-issue; the user decided `null` over an unverified date.
- [An admin edit with an old browser tab omits the fields and clears them] → the form change ships in this same
  PR, and a `PUT` already replaces every editable field.

## Migration Plan

No data migration. Deploy, then edit the six GFW/TMF copies in the admin. Rollback: older releases ignore the
keys; nothing to undo.

## Open Questions

None for this change. Q2 (national layer dates) only fills values later through the admin.
