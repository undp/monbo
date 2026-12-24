## Context

This is change 4 of the variant B batch (order in `report-types-api-read`, design "Context"). It depends on:
- `effective_reports` and `report_fields` (`apps/api/app/modules/layers/reports.py`, change 1);
- the per-report admin of change 3, which already refuses relaxing the EUDR minimum on write.

**Today:**
- `POST /farms/parse` (`apps/api/app/modules/farms/router.py:20-92`) takes `locale` as a query parameter (`router.py:28-34`). It calls `parse_farms_validation(body, locale)` (`apps/api/app/modules/farms/validations.py:329`), which reads each country's `FieldsFile` once (`validations.py:371-379`) and calls `validate_farm_fields(farm, fields, locale, deleted_keys)` (`apps/api/app/modules/farms/fields.py:54-59`).
- Refusals are coded (`ParseRefusalCode`, `apps/api/app/models/farms.py:165-191`).
- The web lists every code in `PARSE_REFUSAL_CODES ... satisfies Record<ParseRefusal["code"], true>` (`apps/web/src/utils/parseRefusalMessage.ts:8-34`), so a new API code fails `tsc` until the web lists it. Its translations live under `parseRefusals` in `apps/web/src/locales/{es,en}/common.json` (`es/common.json:90`), and `parseRefusalMessage.test.ts` checks every code of that list (`parseRefusalMessage.test.ts:10-12`).

**Builtin fields' effective flags:**
- they come from `_builtin_field` (`apps/api/app/modules/layers/fields.py:180-189`), with per-id required defaults (`_BUILTIN_REQUIRED_BY_DEFAULT`, `layers/fields.py:77`);
- the end date follows the start date in `parse_fields` (`layers/fields.py:296-301`);
- PR #315's tests relax the three fields through `fields.json`: `tests/modules/farms/test_parse_fields.py:136-138, :192-248`, `tests/modules/farms/test_production_period.py:107`, `tests/modules/layers/test_fields.py:233-251, :263-275`.

## Goals / Non-Goals

**Goals:**
- Validate each farm against the chosen report in its country.
- Hold the EUDR minimum on read, whatever `fields.json` says.
- Keep every request without `report` answering exactly as before.

**Non-Goals:**
- Recording the report in the usage event (`report-types-usage-events`).
- Any web upload behaviour beyond the new refusal's translation (`report-types-web-data`, `report-types-web-upload`).
- Changes to the analysis, its math or the regression fixtures.

## Decisions

### D1. The EUDR minimum is forced in `_builtin_field`

`_builtin_field` sets `enabled`, `required` and `in_report` to `True` for an id in `EUDR_MINIMUM`, whatever the stored entry. `EUDR_MINIMUM` is defined in change 3; import it, or move it to `layers/fields.py` and re-export it from `layers/reports.py`, whichever avoids an import cycle. The stored entry is not touched and the file stays valid, like `documents` as core (`layers/fields.py:6-8`).

Because `parse_fields` is the EUDR view and the catalogue at once, the forcing applies to `GET /fields`, to EUDR in `GET /reports`, and to `/admin/reports/eudr/fields`. The other reports read only labels from the catalogue (change 1, D5), so they are unaffected.

- *Rejected:* making a relaxed entry invalid. Under all-or-nothing validation (`layers/fields.py:15-16`) one stale flag would reset the whole country to the default.
- *Rejected:* enforcing it only on write (change 3). A hand edit would then relax EUDR silently.

**Write it exactly as** `forced = entry.id in EUDR_MINIMUM` followed by `enabled = True if forced else entry.enabled`, with the same for the other two flags. The mutant in 5.1 targets the first line.

### D2. `report` on the parse route

`report: str = Query("eudr", pattern=REPORT_ID_PATTERN, description=...)` sits beside `locale`. A malformed id is FastAPI's 422, like a malformed `country` on `GET /fields`: it is a contract error, not user data.

`parse_farms_validation(body, locale, report)` replaces `fields_by_country[country] = country_fields_file(country)` with `reports_by_country[country] = get_layers_root().country_report(country, report)`. That new `LayersRoot` method returns `(fields, deleted_keys)` for the published, valid report, or `None`:
- `deleted_keys` is the catalogue's `FieldsFile.deleted_keys`;
- for `eudr` it returns exactly what `country_fields_file` returns today, so a request without `report` is unchanged.

`None` raises `refuse("unknown_report", f"Farm {farm_id}: the report '{report}' is not available in {country}.", farmId=..., report=report, country=country)`. It sits where the country's fields are read: after the country check, before the field checks, so the refusal order of `docs/architecture.md` "When `/farms/parse` refuses" keeps its place for every other code.

`validate_farm_fields` is unchanged. It already drops the values of disabled fields and of deleted keys (`farms/fields.py:54-66`). A custom key in the catalogue but out of the report is "disabled" in that report's list (change 1, D5), so it is dropped, not refused. Only a key outside the catalogue and its tombstones is `unknown_attribute`.

### D3. The web's message for `unknown_report`

`PARSE_REFUSAL_CODES` gains `unknown_report: true`. The new keys are `parseRefusals.unknown_report`:
- es: «El tipo de informe «{{report}}» ya no está disponible en {{country}}. Recarga la página y elige otro.»
- en: "The report type «{{report}}» is no longer available in {{country}}. Reload the page and choose another."

The existing `parseRefusalMessage.test.ts` iterates every code, so it covers the new one without a new test. The placeholders are read from the Spanish text (`parseRefusalMessage.test.ts:36-40`).

## Data shape, API contract, cross-stack wiring

- **Data shape:** N/A. No file shape changes; `fields.json` keeps its shape and only its reading changes (D1).
- **API contract:**
  - `POST /farms/parse?locale=&report=`: `report` is optional, matches `^[a-z][a-z0-9_]{0,49}$`, defaults to `eudr`, and is 422 when malformed;
  - 400 `ParseRefusal` gains `code: "unknown_report"`, `params: {farmId, report, country}`;
  - 200 is unchanged.
- **Cross-stack wiring:** `schema.d.ts` regenerated, then `parseRefusalMessage.ts` and two locale keys. The web starts sending `report` in `report-types-web-data`.

## Hazards

| File | Failure mode | Evidence |
|---|---|---|
| `apps/api/app/modules/layers/fields.py` | Forcing the flags in `_StoredBuiltin` (validation) instead of in `_builtin_field` (effective) would rewrite stored entries on the next admin write, or invalidate files. | `layers/fields.py:84-102` (stored model), `:180-189` (effective) |
| `apps/api/app/modules/layers/fields.py` | The default list must not change: it is pinned by `defaultUploadFields.json` and the API parity test. | `docs/maps.md` "The default configuration"; `tests/modules/layers/fields_fixture.py` |
| `apps/api/app/modules/layers/store.py` | `country_report` for an unregistered or disabled country must mirror `country_fields_file` (the default), or a request without `report` changes answers. | `store.py:1069-1074` |
| `apps/api/app/modules/farms/validations.py` | Moving the field read changes the refusal order, which users and tests rely on. | `validations.py:365-379`; `docs/maps.md` "Validating uploaded farms" ("The order of the checks is unchanged") |
| `apps/api/app/modules/farms/router.py` | A `report` value echoed into logs or events would be user input. It is pattern-checked and only reaches the event in change 12 (`report-types-usage-events`). | `apps/api/app/modules/usage/tracking.py:44-48` (`note_usage`) |
| `apps/api/app/models/farms.py` | A code added without the web listing it fails the web's `tsc`. | `parseRefusalMessage.ts:34` (`satisfies Record<…>`) |
| `apps/web/src/utils/parseRefusalMessage.ts`, `apps/web/src/locales/{es,en}/common.json` | A key in one locale only fails translation parity. | CLAUDE.md "Translation parity"; `src/locales/locales.test.ts` |
| `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` | Stale generated files fail CI. | CLAUDE.md |
| `apps/api/tests/modules/farms/test_parse_fields.py`, `test_production_period.py`, `tests/modules/layers/test_fields.py` | Tests that relax the EUDR fields in `fields.json` turn red. They must move to a report, not be dropped, or #315's coverage of optional production data is lost. | `test_parse_fields.py:136-138, :192-248`; `test_production_period.py:107`; `layers/test_fields.py:233-251, :263-275` |
| `apps/api/tests/modules/farms/test_parse_report.py` (new) | None known. | — |

## Risks / Trade-offs

- [A country whose `fields.json` relaxed the three fields during the #315 draft sees them required again in EUDR.] → Intended. #315 was never merged, so no deployed share has such a file. The data moves to another report.
- [Other specs still describe production fields as disabled "for a country".] → `report-types` "Other capabilities read the chosen report's fields" states how to read them. A full rewrite of those scenarios is left to the documenter's pass over the specs.

## Migration Plan

None. **Rollback:** older releases don't send or read `report`. A web from this batch talking to an older API would send an unknown query parameter, which FastAPI ignores. The farms are then validated against `fields.json`, the EUDR report.

## Signal tracing

N/A: `unknown_report` is a user-facing refusal translated by the web (D3), not a signal between pipeline stages.
