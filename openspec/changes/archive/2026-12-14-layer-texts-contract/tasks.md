Group 1 writes API sources, group 2 the generated contracts, group 3 API tests: the three are disjoint. Run the API commands from `apps/api`, `pnpm contracts` from the repo root.

## 1. Models and route

Files: apps/api/app/models/maps.py, apps/api/app/modules/maps/router.py, apps/api/app/modules/admin/models.py, apps/api/app/modules/layers/categories.py

- [x] 1.1 `categories.py`: add `ALIAS_YEAR` and `alias_year_problem` exactly as in design Decision 2 (the `ALIAS_YEAR = re.compile(...)` line verbatim), next to `years_problem` (`:242`).
- [x] 1.2 `admin/models.py`: in `LayerAttributes` (`:55-65`) delete `resolution`, `contentDate` and `publishDate`, and add a `field_validator("alias")` that raises `ValueError(alias_year_problem(value))` when it isn't None. Keep `updateFrequency: str | None = SHORT_TEXT` as its own line. In `StoredAttributes` (`:164-178`) delete the same three and keep `updateFrequency: str | None = None` as its own line. Import `alias_year_problem`.
- [x] 1.3 `models/maps.py`: in `BaseMapData` delete `resolution` (`:28`), `contentDate` (`:29`) and `publishDate` (`:31`); keep `updateFrequency: str | None` on its own line; give `alias` the description of design Decision 3.
- [x] 1.4 `maps/router.py`: stop passing the three fields (`:101-106`, `:110-112`) and update the docstring (`:39`, `:45-48`) per design Decision 3.

## 2. Contracts

Files: apps/api/openapi.json, apps/web/src/api/schema.d.ts

- [x] 2.1 Run `pnpm contracts` from the root. Then `uv run python -m app.openapi --check` from `apps/api` passes, and `schema.d.ts`'s `BaseMapData`, `LayerAttributes` and `StoredAttributes` have none of `resolution`, `contentDate` or `publishDate`.

## 3. Tests

Files: apps/api/tests/modules/layer_analysis/test_router.py, apps/api/tests/modules/admin/test_layers.py

- [x] 3.1 **Fix tripwire** (`test_router.py`, `test_get_maps`): keep the mocked attributes (`:68-84`) with `resolution`, `contentDate` and `publishDate`, set their `alias` to `"GFW"`, and remove the three keys from `EXPECTED_MAPS_DATA` (`:89-123`), with `"alias": "GFW"`. Red before 1.3/1.4.
  Mutant: `falsify.mjs --file apps/api/app/models/maps.py --find '    updateFrequency: str | None' --replace '    updateFrequency: str | None; contentDate: str | None = None' --test apps/api/tests/modules/layer_analysis/test_router.py`
- [x] 3.2 `test_layers.py`: change the aliases with years in the fixtures to acronyms (`layer_body` `:88-89` → `"NEW"` / `"NUEVA"`, and their assertions `:167`, `:172`; the update test `:289-290`, `:312` → `"GFW"`). The helper at `:64` writes a file directly and may stay.
- [x] 3.3 **Fix tripwire** (`test_layers.py`, parametrize of `test_invalid_layers_are_rejected_and_nothing_is_written`, `:229-255`): add `{"attributes": {"en": {"name": "New layer", "alias": "NEW"}, "es": {"name": "Capa nueva", "alias": "NUEVA 2021-2023"}}}`. Red before 1.1/1.2.
  Mutant: `--file apps/api/app/modules/layers/categories.py --find 'ALIAS_YEAR = re.compile(r"(?<!\d)(?:19\d{2}|20\d{2}|2100)(?!\d)")' --replace 'ALIAS_YEAR = re.compile(r"(?!x)x")' --test apps/api/tests/modules/admin/test_layers.py`
- [x] 3.4 **Fix tripwire** (same parametrize): add `{"attributes": {"en": {"name": "New layer", "alias": "NEW", "resolution": "30 x 30 meters"}, "es": {"name": "Capa nueva", "alias": "NUEVA"}}}`. Red before 1.2.
  Mutant: `--file apps/api/app/modules/admin/models.py --find '    updateFrequency: str | None = SHORT_TEXT' --replace '    updateFrequency: str | None = SHORT_TEXT; resolution: str | None = SHORT_TEXT'`
- [x] 3.5 **Fix tripwire** (`test_layers.py`, new `test_the_alias_year_refusal_says_why`): posting `layer_body` with the Spanish alias `" GFW 2023 "` answers 422, and its body's text contains "alias must not contain a year: the years come from the period". Red before 1.1/1.2.
  Mutant: `--file apps/api/app/modules/layers/categories.py --find 'return "alias must not contain a year: the years come from the period"' --replace 'return "invalid alias"'`
- [x] 3.6 **Regression guard** (`test_layers.py`, new `test_an_acronym_with_digits_that_arent_a_year_is_accepted`): the aliases `"Sentinel-2"` (en) and `"MapBiomas C9"` (es) create the layer (201).
  Mutant: `--file apps/api/app/modules/layers/categories.py --find 'ALIAS_YEAR = re.compile(r"(?<!\d)(?:19\d{2}|20\d{2}|2100)(?!\d)")' --replace 'ALIAS_YEAR = re.compile(r"\d")'`
- [x] 3.7 **Fix tripwire** (`test_layers.py`, new `test_the_listing_drops_the_old_attribute_keys`): write layer attributes holding `contentDate: "2026"`, `resolution` and `publishDate` with `write_attributes`. Then `GET /admin/layers` returns that language's attributes with exactly the keys `name`, `alias`, `coverage`, `source` and `updateFrequency`. Red before 1.2.
  Mutant: `--file apps/api/app/modules/admin/models.py --find '    updateFrequency: str | None = None' --replace '    updateFrequency: str | None = None; contentDate: str | None = None'`
- [x] 3.8 From `apps/api`: `uv run pytest tests/modules/layer_analysis/test_router.py tests/modules/admin tests/test_openapi.py`, then the full `uv run pytest` (regression, acceptance and numeric baseline stay green), `uv run ruff check .`, `uv run black --check .` and `uv run mypy app`.

## Must not

- Touch `index.json`, the metadata files, the analysis or the numeric baseline.
- Hand-edit `openapi.json` or `schema.d.ts`.
- Touch any web file other than `schema.d.ts`, or `docs/`.
