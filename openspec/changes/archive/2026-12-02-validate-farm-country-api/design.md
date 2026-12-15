## Context

- `POST /polygons_validation/validate` takes `list[FarmPolygonDetailData]` (`apps/api/app/modules/polygons_validation/router.py:49-52`): id, type and details, no country. Every inconsistency's `farmIds` become `NOT_VALID` (`router.py:128-137`).
- `FarmPolygonDetailData` (`apps/api/app/models/farms.py:126-129`) is also the farm item of `AnalyzeBody` (`apps/api/app/modules/layer_analysis/models.py:12`), so it must not gain a field the analysis doesn't use.
- The declared country is `FarmData.country` (`apps/api/app/models/farms.py:74`), set per row from the selected country by the web.
- The country boundaries the app already uses come from Natural Earth admin-0 1:50m, code column `ISO_A2_EH` (`apps/web/scripts/generate-country-bounds.py:30-32,90-92`); the script only writes the web's bounding boxes today.
- EUDR-8 and EUDR-10 added `polygon_with_holes` and `point_area_over_limit` to `PolygonInconsistency` (`apps/api/app/modules/polygons_validation/models.py:43-68`, `helpers.py:193-250`). Those block the analysis; a country alert must not (decision of 2026-12-02), which is why it gets its own list instead of joining that union.
- Measured on the regression farms (the document's F01–F10) with Natural Earth 1:50m: F08 is 67.2 % EC / 32.8 % CO, F09 is 100 % PE, F04 is CO, F01–F03 and F10 are EC, F05–F07 are CR. At 1:10m F08 lies 410 m inside CO, and between the two scales the borders move by a median of 0.5–0.9 km and up to 5.6 km (EC–CO, CO–PE, CR–PA, CO–VE, EC–PE). That is why the alert is documented as approximate.

## Goals / Non-Goals

**Goals:**

- Tell, for each farm with a declared country, whether it lies outside that country (and where) or across a border, from boundaries shipped with the API.
- Detect countries Monbo doesn't offer (F09 in Peru), and farms in no country at all.
- Keep the alert out of every validity decision: farm statuses, overlaps and geometry checks are unchanged.

**Non-Goals:** see the proposal (no split, no tolerance, no blocking, no web or report).

## Decisions

### 1. All countries, from the existing Natural Earth 1:50m download

`apps/web/scripts/generate-country-bounds.py` gains a second output, `apps/api/app/data/country_boundaries.geojson`, from the download it already makes:

- keep rows whose `ISO_A2_EH` matches `^[A-Z]{2}$` (3 rows of `-99` are dropped);
- **dissolve** by code (a code listed twice, Australia and its territories, becomes one geometry; the boxes keep "the larger" because they are boxes, the boundaries keep everything);
- `shapely.set_precision(geometry, 1e-4)` (about 11 m, far below the 1:50m error), then `make_valid` if a geometry comes out invalid;
- write a FeatureCollection with one feature per code, property `code` only, compact JSON, sorted by code, ending in a newline.

The script's header documents both outputs and the regeneration command it already has.

Measured: 237 countries, about 2 MB at 1e-5 (less at 1e-4), all valid, loaded with an `STRtree` in 0.05 s.

Alternatives rejected:

- Only the countries of `countries.json` plus neighbours: F09's country (PE) is not offered, and a farm with latitude and longitude swapped lands anywhere. The registry also lives on the Azure share, not in the image.
- Natural Earth 1:10m (about 5x larger) or geoBoundaries: D14 fixed the source; at 1:10m F08 doesn't cross, so the acceptance criterion would fail.
- Git LFS for the file: without `git lfs pull` module 1 would break. It is text and changes only when Natural Earth does.
- Reading the shapefile at runtime with geopandas: the download needs network and geopandas reading is slower; the API reads the small GeoJSON with `json` and `shapely`.

### 2. Loading

`app/config/constants.py` gets `COUNTRY_BOUNDARIES_PATH` (`Path(__file__).resolve().parents[1] / "data" / "country_boundaries.geojson"`). A new `app/modules/polygons_validation/country.py` loads it once (`functools.cache`):

- `CountryBoundaries`: `codes: list[str]`, `geometries: list[BaseGeometry]` (each `shapely.prepare`d), `tree: STRtree`, `index: dict[str, int]`.
- A missing or unreadable file raises at the first validation (500): it ships in the image (`apps/api/Dockerfile.prod:27` copies `./app`), so a missing file is a broken build, and silently skipping the check would hide it.

### 3. Detection

`country_alerts(farms: list[FarmToValidate with polygon]) -> list[dict]`, for each farm that has a `country`, a non-empty and valid polygon, and whose code is in the file (a code absent from the file, e.g. `ZZ`, is skipped: it can't be judged):

1. `candidates = tree.query(polygon)`.
2. For each candidate: share = `1.0` if `geometry.contains(polygon)`, else `polygon.intersection(geometry).area / polygon.area` (planar degrees, only compared). Keep shares `> NOISE_SHARE`.
3. `NOISE_SHARE = 1e-6` guards against floating-point slivers only (0.54 m² of a 54 ha farm). It is not a tolerance: the user chose none, and every real part counts.
4. If the declared code has no share: `outside_declared_country` with `detectedCountry` = the code with the largest share, or `None` when no country has one.
5. Else, if other codes have a share: `crosses_border` with `otherCountries` = those codes, largest share first (ties by code).
6. Else: no alert.

The exact lines the tests pin (mutants below):

- `if share > NOISE_SHARE:` (step 2)
- `if declared not in shares:` (step 4)

Farms that are left out:

- unbuildable farms (too few points, a point past the radius cap): they never reach `farms_polygons` (`router.py:78-98`);
- empty or invalid polygons: they already get a geometry error, and shapely can raise `GEOSException` on an invalid geometry's intersection;
- farms with no `country`: older clients, and the direct-entry analysis before `country-alert-validation-web`.

### 4. Contract

Request (`polygons_validation/models.py`):

```python
class FarmToValidate(FarmPolygonDetailData):
    # The declared country of production; without it the farm's location isn't checked
    country: CountryCode | None = None
```

`router.py` takes `body: list[FarmToValidate]`. A code that doesn't match `^[A-Z]{2}$` is a 422, as every `CountryCode` in a body (`apps/api/app/models/maps.py:6-7`).

Response:

```python
class OutsideDeclaredCountryAlert(BaseModel):
    type: Literal["outside_declared_country"]
    farmId: str
    declaredCountry: str
    detectedCountry: str | None  # required, null when no country holds the farm

class CrossesBorderAlert(BaseModel):
    type: Literal["crosses_border"]
    farmId: str
    declaredCountry: str
    otherCountries: list[str]

CountryAlert = Annotated[
    OutsideDeclaredCountryAlert | CrossesBorderAlert, Field(discriminator="type")
]

class PolygonInconsistenciesResponse(BaseModel):
    farmResults: list[FarmResult]
    inconsistencies: list[PolygonInconsistency]
    countryAlerts: list[CountryAlert]  # required, no default
```

Status codes unchanged: 200; 400 for a bad point radius or details mismatch; 422 for a malformed body. The router computes `countryAlerts` from `farms_polygons` and **does not** add their farms to `invalid_farm_ids`.

Alternative rejected: two more members of `PolygonInconsistency`. The router marks every inconsistency `NOT_VALID`, and the web treats every non-overlap inconsistency as a geometry error that excludes the farm (`apps/web/src/utils/validationResults.ts:62-66`, `analysisExclusions.ts:47-53`). Special-casing both sides is the bug-prone path; a separate list says "alert" in the contract itself.

### 5. Regression fixture

`tests/regression/pipeline.py:42,101` sets every row's country to `EC`. It becomes `CO`, the country the document declared. The validation request is built apart from the analysis one and carries `"country": farm["country"]` (the analysis payload stays `id`, `type`, `details`). The summary adds `"countryAlerts"` under `validation`, as the API returns them. Regenerate with `uv run python -m tests.regression.generate`; the diff of `expected_results.json` must touch only `validation`. If anything else moves (a parsed area, a deforestation ratio), stop: that is a `PLAN CONFLICT`, not a regeneration.

`tests/regression/parity.py` compares against a deployed API, which returns no `countryAlerts` until this is deployed: expected, and noted in `apps/api/README.md`.

### 6. Usage events

Unchanged. The validation event keeps its counts (`router.py:139-143`); `invalidFarms` doesn't count alerts because alerts don't invalidate. No country or farm data is added to the event.

## Data shape

N/A beyond the contract above: no database; the new file is static and read-only.

## Cross-stack wiring

`pnpm contracts` regenerates `apps/api/openapi.json` and `apps/web/src/api/schema.d.ts` in this change's commit. The web sends `country` and reads `countryAlerts` in `country-alert-validation-web`; until then the web ignores the new field and sends no country, so no alert is computed.

## Signal tracing

Signal: a country alert.

- **Emitter:** the API, `POST /polygons_validation/validate`, `countryAlerts`.
- **Consumer:** the web in `country-alert-validation-web` (module 1 row) and `country-alert-report` (farm sheet). In this change, the regression summary.
- **State change:** none on purpose: the farm's status, overlaps and analysis eligibility don't change.
- **External record:** the PDF report's farm sheet (`country-alert-report`); nothing is stored on the server.

## Hazards (Step 2b)

| File | Failure mode | Evidence |
|---|---|---|
| `app/modules/polygons_validation/router.py` | A new check that adds its farms to `invalid_farm_ids` changes statuses for every caller; EUDR-8 and EUDR-10 just changed this file. | `router.py:121-137`; PRs #212, #206 |
| `app/modules/polygons_validation/models.py` | A field the response always sends but with a default is optional in OpenAPI; `tests/test_openapi.py` checks it. | `CLAUDE.md`, "Code conventions"; `models/farms.py:13-14` pattern |
| `app/modules/polygons_validation/country.py` (new) | Shapely ops on an invalid farm can raise `GEOSException` and turn a 200 into a 500. | `helpers.py:41-42` skips invalid polygons for the same reason |
| `app/config/constants.py` | No known hazard. | — |
| `app/data/country_boundaries.geojson` (new) | A huge or binary blob bloats the repo for good; an LFS file would break module 1 without `git lfs pull`. | `CLAUDE.md`, "Security" (LFS); `.gitattributes` covers only `*.tif` |
| `apps/web/scripts/generate-country-bounds.py` | Network-only, untested; a change to the boxes' rules would shift `countryBounds.json`. | script header lines 1-18 |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | CI fails both jobs when either is stale. | `CLAUDE.md`, "Code conventions" |
| `tests/regression/pipeline.py`, `expected_results.json` | Regenerating to make CI pass hides a real regression. | `CLAUDE.md`, "Testing" |
| `apps/api/README.md` | No known hazard. | — |

## Risks / Trade-offs

- [False alerts within ~1–2 km of a border, in either direction] → It is only an alert; its text (web and report) says the border is approximate (Natural Earth 1:50m). The user accepted this (answer 1(a)).
- [A real crossing missed by the generalized line] → Same; documented.
- [2 MB added to the repo and the image] → Text, changes only with Natural Earth; regenerated by the script.
- [Validation slower on large uploads] → `STRtree` plus prepared `contains` makes the common case (farm inside one country) one cheap test; intersections run only near borders.

## Migration Plan

Deploys with the web as usual. No share or environment change: nothing manual.

## Open Questions

None: tolerance, blocking and the report were answered on 2026-12-02.
