## Why

A due-diligence statement declares the country of production (Reg. 2023/1115, art. 2(24) and 9(1)(c)), but Monbo never checks a farm's geometry against it: the country is only an ISO code that must match the selected one. In the document's 10 test cases, all declared CO, F08 straddles the Ecuador–Colombia border and F09 lies in Peru, and nothing says so (EUDR-11, undp/monbo#203; decision D14 of #192).

## What Changes

- The API ships the admin-0 boundaries of every country from Natural Earth 1:50m (public domain), the source the web already uses for its country boxes, as `apps/api/app/data/country_boundaries.geojson`. The existing generator script writes it from the same download.
- `POST /polygons_validation/validate` accepts an optional `country` (ISO 3166-1 alpha-2) per farm: the declared country of production.
- The response gains a required `countryAlerts` list. A farm with a declared country gets:
  - `outside_declared_country` when no part of it lies in that country, with `detectedCountry`: the country holding most of the farm, or `null` (sea, or no country in the file);
  - `crosses_border` when part of it lies in the declared country and part in one or more others, with `otherCountries`.
- A country alert is **only an alert** (D14 and the answers of 2026-12-02): it never makes a farm `NOT_VALID`, never removes it from the analysis, and the farm is never split. There is no tolerance: any part with area in another country counts, and the alert is documented as resting on approximate borders.
- The regression fixture declares the document's country, CO, and its expected results gain the country alerts (F08 crosses the border, F09 is outside the declared country, PE).
- `pnpm contracts`: `openapi.json` and `schema.d.ts` change with the models.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `polygon-validation`: adds the declared-country check and its two alerts to `POST /polygons_validation/validate`.

## Non-goals

- Splitting a farm that crosses a border (D14).
- Any tolerance or buffer around the borders (answer 1(a) of 2026-12-02).
- Making a country alert block the analysis or need a manual validation (answer 2(a)).
- Showing the alert in the web or the report: the changes `country-alert-validation-web` and `country-alert-report`.
- The country registry (`countries.json`): the boundaries cover every country, not only the ones Monbo offers, so the registry and its spec `country-registry` are unchanged.
- Sub-national boundaries, protected areas or indigenous territories (follow-up of #192).

## Impact

- API: `app/modules/polygons_validation/` (models, router, a new `country.py`), `app/config/constants.py`, a new data file of about 2 MB under `app/data/` (plain text, not LFS: module 1 must work without `git lfs pull`).
- Contract: request body item gains optional `country`; response gains required `countryAlerts`. Web types regenerate; the web sends the country in `country-alert-validation-web`.
- Tooling: `apps/web/scripts/generate-country-bounds.py` writes both outputs.
- Tests: new API tests, regenerated `tests/regression/expected_results.json` (validation section only).
