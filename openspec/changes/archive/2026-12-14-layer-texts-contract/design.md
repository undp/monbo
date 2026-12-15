## Context

First of five ordered changes for the design review items AD4, AT3, PDF4 and AT5. The order is
`layer-texts-contract` → `layer-texts-migration` → `layer-label-from-period` →
`admin-layer-form-single-period` → `layer-details-without-empty-fields`.

User decisions, final:

1. The alias is the acronym ("GFW"). The app shows "<acronym> <startYear>–<endYear>" from
   `period_start`/`period_end` everywhere.
2. "Fecha del contenido" (`contentDate`) goes away.
3. The free-text resolution goes away ("30 × 30 m" comes from `pixel_size`). The free-text
   `publishDate` goes away too; `dataset_release_date` stays.
6. An alias with a 4-digit year from 1900 to 2100 is rejected (API 422 and the form) with
   "Escribe solo la sigla: los años salen del período".

Code as it is today:

- `BaseMapData` (`apps/api/app/models/maps.py:17-65`) has `alias` (`:23`), `resolution` (`:28`),
  `contentDate` (`:29`) and `publishDate` (`:31`). It sets
  `json_schema_serialization_defaults_required` (`:19`).
- `GET /maps` (`apps/api/app/modules/maps/router.py:87-122`) copies them from the attributes file:
  `alias` at `:96`, `resolution` at `:101-103`, `contentDate` at `:104-106`, `publishDate` at
  `:110-112`. The docstring describes them at `:39` and `:45-48`.
- `LayerAttributes` (`apps/api/app/modules/admin/models.py:55-65`) is `_Strict`, with
  `extra="forbid"` and `str_strip_whitespace` (`:47-50`). `alias` is `Field(min_length=1,
  max_length=100)` (`:59`), and `resolution`/`contentDate`/`publishDate` are at `:62`, `:63` and
  `:65`. `StoredAttributes` (`:164-178`) is lenient and repeats them (`:174`, `:175`, `:177`).
- The admin writes `attributes.model_dump(exclude_none=True)` per language
  (`apps/api/app/modules/admin/layers.py:133-141`), so a key the model no longer has is dropped
  from disk on the next save.
- The shared layer validators live in `apps/api/app/modules/layers/categories.py`: `YEAR_MIN`/`YEAR_MAX`
  (`:38-39`), `years_problem` (`:242`) and `period_problem` (`:285`). The admin models import them
  (`models.py:24-41`).
- Only `GET /maps` and the admin read attribute files (`app/utils/maps.py:13-15`,
  `admin/layers.py:76-130`).
- Tests: `tests/modules/layer_analysis/test_router.py` mocks attributes with the three keys
  (`:68-84`) and expects them in `EXPECTED_MAPS_DATA` (`:89-123`). In
  `tests/modules/admin/test_layers.py`, `layer_body` (`:78-94`) uses aliases with years
  ("NEW 2020-2024"), which are also asserted at `:167` and `:172`. The update test uses "GFW
  2021-2024" (`:289-290`, `:312`), and the invalid-body parametrize is at `:230-255`.

## Goals / Non-Goals

**Goals:** one field per concept in the contract, and an alias that can't carry years.

**Non-Goals:**

- Cleaning the stored data. `layer-texts-migration` does it.
- Any web code beyond the generated `schema.d.ts`.
- `index.json` fields, the years and the analysis.

## Decisions

### 1. Remove the fields, don't deprecate them

`resolution`, `contentDate` and `publishDate` are deleted from `BaseMapData`, `LayerAttributes`
and `StoredAttributes`. The web and the API deploy together, and the web is the only client.
**Rejected:** keeping them optional and deprecated. The views could keep reading them, which is
exactly the drift being fixed.

### 2. The alias rule lives with the other layer validators

In `app/modules/layers/categories.py`, next to `years_problem`, add exactly:

```python
ALIAS_YEAR = re.compile(r"(?<!\d)(?:19\d{2}|20\d{2}|2100)(?!\d)")


def alias_year_problem(alias: str) -> str | None:
    """Why an alias can't be stored, or None: it is the acronym alone, and the app
    adds the coverage period's years ("GFW" is shown "GFW 2021–2023")."""
    if ALIAS_YEAR.search(alias):
        return "alias must not contain a year: the years come from the period"
    return None
```

Import `re` if the module doesn't already. `LayerAttributes` gets a `field_validator("alias")`
that raises `ValueError(problem)`, so FastAPI answers 422 with that text in the detail.
`layer-texts-migration` reuses `ALIAS_YEAR` to warn about years it can't strip.
**Rejected:** a regex `pattern` on the `Field`. Its 422 message is the regex, not a reason the
admin can read.

### 3. Docstrings and descriptions

`BaseMapData.alias` gets `Field(description="The layer's short name or acronym, without years: the
web adds the coverage period's years (GFW → \"GFW 2021–2023\"). null when the language's attributes
are missing.")`. The `GET /maps` docstring drops the three fields and says the same about `alias`.

### 4. Contract regeneration

Run `pnpm contracts` from the root. It rewrites `apps/api/openapi.json` and
`apps/web/src/api/schema.d.ts`, and both are committed. The web stops type-checking until the
later changes of the batch. That is expected: only the final tree has to be green.

## Data shape / API contract

- `GET /maps` → `BaseMapData[]` loses `resolution`, `contentDate` and `publishDate`. Status codes
  are unchanged.
- `POST /admin/layers`, `PUT /admin/layers/{id}`: `attributes.<lang>` is `{name, alias, coverage?,
  source?, updateFrequency?}`. It answers 422 for an unknown key or an alias with a year.
- `GET /admin/layers`: `attributes.<lang>` is `StoredAttributes | null` with those five keys.

Cross-stack wiring: `schema.d.ts` is regenerated here, and the web consumers are adapted in the
later changes.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/models/maps.py` | A field the response always sends must stay required in the OpenAPI; removing fields must not drop `json_schema_serialization_defaults_required` | `:19`; `tests/test_openapi.py`; CLAUDE.md "The Pydantic models are the contract" |
| `apps/api/app/modules/maps/router.py` | A language whose attributes file is missing gives `attributes_dict = None`: keep the `if attributes_dict else None` guards | `:95-109` |
| `apps/api/app/modules/admin/models.py` | `_Strict` strips whitespace before the validators (`" GFW 2023 "` must still be refused); `extra="forbid"` makes an old tab's body 422, which is acceptable because the web deploys with the API | `:47-50`; #210 |
| `apps/api/app/modules/layers/categories.py` | Imported by the admin models, `coverage_periods` and the store: only add, change nothing existing | `models.py:24-41`; `coverage_periods.py:19-25` |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | Stale generated files fail both CI jobs | CLAUDE.md "A contract change commits the model, `openapi.json` and `schema.d.ts` together" |
| `apps/api/tests/modules/layer_analysis/test_router.py` | `EXPECTED_MAPS_DATA` is compared whole: keep the mocked attributes with the old keys, so the test proves they are ignored | `:68-123` |
| `apps/api/tests/modules/admin/test_layers.py` | Its fixtures post aliases with years, which now fail: change them to the acronym | `:88-89`, `:167`, `:172`, `:289-290`, `:312` |

## Risks / Trade-offs

- [Until the migration runs, an admin editing a layer whose alias still has years gets a 422] →
  the form shows the rule's message (`admin-layer-form-single-period`), and the migration runs
  before the deploy (`layer-texts-migration`, "After merging").
- [Excel/GeoJSON headers and every label change text] → intended, decision 1.

## Signal tracing

N/A: no signal is introduced.
