Order: this is change 1 of 3 in the batch (`layer-coverage-contract` → `admin-layer-coverage-form` →
`config-monbo-version`). Groups 1–3 (API) are disjoint from group 4 (contracts + web factories). Tests run from
`apps/api` with `uv run pytest <path>`; web with `pnpm exec vitest run <path>` / `pnpm exec tsc --noEmit` from `apps/web`.

Tripwires: every test below is a **fix tripwire** (the fields don't exist before this change, so it is red
pre-change) unless marked **regression guard**. Each names its minimal mutant for
`node "${INVENTURES_PIPELINE_HOME:-$HOME/.inventures-pipeline}/current/runtime/falsify.mjs" --file <f> --find <a> --replace <b> --test <t>`.

## 1. Validation rules (layers storage)

Globs: apps/api/app/modules/layers/categories.py, apps/api/tests/modules/layers/test_categories.py

- [x] 1.1 Add `ISO_DATE_PATTERN`, `DATASET_VERSION_MAX_LENGTH = 100`, `stored_date(value)` and `period_problem(start, end)` to `categories.py`, exactly as in design D3 (`stored_date` raises `ValueError` for a non-string, a string not matching the pattern, a non-calendar date or a year outside `YEAR_MIN..YEAR_MAX`; `period_problem` returns `"period_start must not be later than period_end"` when `start > end`).
- [x] 1.2 Extend `invalid_index_fields` to append, after the current checks and in this order, `"period_start"`, `"period_end"`, `"dataset_version"`, `"dataset_release_date"`: a date field is invalid when `stored_date` raises; `period_end` is also invalid when both dates parse and `period_problem` returns a problem; `dataset_version` is invalid when present, not `None`, and not a `str` of 1–100 characters. Missing or `null` keys are valid.
- [x] 1.3 Tests in `tests/modules/layers/test_categories.py`: `stored_date` accepts `None`, missing (via `entry.get`) and `"2021-01-01"`; rejects `2021`, `True`, `"2021-1-01"`, `"2023-02-30"`, `"1899-12-31"`, `"01/02/2024"`. `invalid_index_fields` returns `["period_end"]` for an inverted period, `["dataset_version"]` for `3` and for a 101-char string, and `[]` for a GFW entry with the D6 values. Mutants: `--file apps/api/app/modules/layers/categories.py --find "start > end" --replace "start > end and False"`; `--find 'problems.append("period_start")' --replace 'pass'`.

## 2. Public listing

Globs: apps/api/app/models/maps.py, apps/api/app/modules/maps/router.py, apps/api/app/maps/index.json, apps/api/tests/modules/layers/test_countries_layout.py, apps/api/tests/modules/layers/test_store.py

- [x] 2.1 Add `periodStart`, `periodEnd`, `datasetVersion`, `datasetReleaseDate` (`str | None`, no default, each with a `Field(description=...)` stating the ISO form / meaning and that `null` means unknown) to `BaseMapData`.
- [x] 2.2 In `GET /maps` (`modules/maps/router.py`) set them with `periodStart=map.get("period_start")`, `periodEnd=map.get("period_end")`, `datasetVersion=map.get("dataset_version")`, `datasetReleaseDate=map.get("dataset_release_date")`; document the four fields in the route's docstring list.
- [x] 2.3 Fill `apps/api/app/maps/index.json` with design D6: GFW and TMF values, and the four keys explicitly `null` on ids 2–5. Touch nothing else in the file.
- [x] 2.4 Tests (per-country fixture, `test_countries_layout.py` or `test_store.py`, whichever already has the `GET /maps?country=` fixture): a CO GFW entry with the D6 values is served with the camelCase values; an entry without the keys is served with four `null`s. Mutant: `--file apps/api/app/modules/maps/router.py --find 'periodStart=map.get("period_start")' --replace 'periodStart=None'`.
- [x] 2.5 Test that the Git-tracked flat root (`app/maps`, the default `client` fixture) serves GFW (0) and TMF (1) with the D6 values and ids 2–5 with `null`s. Mutant: `--file apps/api/app/maps/index.json --find '"dataset_version": "GFC-2023-v1.11"' --replace '"dataset_version": null'`.

## 3. Admin API

Globs: apps/api/app/modules/admin/models.py, apps/api/app/modules/admin/layers.py, apps/api/tests/modules/admin/test_layers.py

- [x] 3.1 `LayerInput`: add `period_start`, `period_end`, `dataset_release_date` (`str | None = Field(default=None, pattern=ISO_DATE_PATTERN, description=...)`, each with a `field_validator` calling `stored_date` so a non-calendar date or year out of range raises) and `dataset_version` (`str | None = Field(default=None, max_length=DATASET_VERSION_MAX_LENGTH)`, blank → `None`). Extend `_years` (or add a sibling model validator) to raise `period_problem(...)` when it returns one.
- [x] 3.2 `AdminLayer`: add the four fields as `str | None` with descriptions ("null when unknown or when the stored value is invalid").
- [x] 3.3 `admin/layers.py`: `_apply_input` writes the four keys into `entry` (always, `null` included); `_to_admin_layer` reads each through `_shown_field(entry, "<field>")`.
- [x] 3.4 Tests in `tests/modules/admin/test_layers.py`:
  - save and read back: `PUT` CO's GFW with the four values → `CO/index.json` has them, `GET /admin/layers` and `GET /maps?country=CO` return them, EC's GFW unchanged. Mutant: `--file apps/api/app/modules/admin/layers.py --find '"period_start": body.period_start' --replace '"period_start": None'` (write the dict entry with that exact spelling).
  - `POST` without the fields → created with four `null`s.
  - 422 and nothing written for `period_end: "2023-02-30"`, `dataset_release_date: "2024/04/04"`, `period_start: "2024-01-01"` with `period_end: "2023-12-31"`, and a 101-char `dataset_version` (extend `test_invalid_layers_are_rejected_and_nothing_is_written`'s parameters). Mutant for the inverted period: `--file apps/api/app/modules/layers/categories.py --find "start > end" --replace "start > end and False"`.
  - add `("period_start", 2021)`, `("period_start", "2021-13-01")`, `("dataset_release_date", "01/02/2024")` and `("dataset_version", 3)` to `BAD_FIELDS` (hidden from `GET /maps`, logged once) and `("period_start", 2021, {"period_start": None})` to `test_the_admin_lists_a_layer_with_an_invalid_field`. These extend existing **regression guards**; the new rows are fix tripwires. Mutant: `--find 'problems.append("period_start")' --replace 'pass'` in `categories.py`.

## 4. Contracts and web factories

Globs: apps/api/openapi.json, apps/web/src/api/schema.d.ts, apps/web/src/test/factories.ts, apps/web/src/utils/layerTexts.test.ts

- [x] 4.1 Run `pnpm contracts` from the root and commit `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts` with the models.
- [x] 4.2 Add the four fields (`null`) to `makeMap` and `makeAdminLayer` in `src/test/factories.ts`, and to every hand-built `MapData`/`AdminLayer` that `pnpm exec tsc --noEmit` reports (known: `src/utils/layerTexts.test.ts`). Do NOT add them to the analysis-invalidation check in `src/context/DataContext.tsx`.
- [ ] 4.3 Verify: `uv run pytest`, `uv run ruff check .`, `uv run black --check .`, `uv run mypy app`, `uv run python -m app.openapi --check` (apps/api); `pnpm exec tsc --noEmit`, `pnpm test` (apps/web). `tests/test_numeric_baseline.py` and `tests/regression/` must stay green with no regenerated baseline.

## 5. Repo guidance

Files: CLAUDE.md

- [x] 5.1 In CLAUDE.md, "Map layers", add to the index-entry bullet that an entry also carries `period_start`, `period_end`, `dataset_version` and `dataset_release_date` (null when unknown). Done-condition (read): the bullet names the four fields. (`docs/` is written by the documenter, not here.)
