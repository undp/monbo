## Why

CAMPOS-1 (#248) gave each country a list of upload fields (`<CC>/fields.json`, `GET /fields`),
but `POST /farms/parse` still validates every farm the same way: it ignores whether a country
made `region`, `association` or the documents mandatory, and the contract has nowhere to carry
the custom fields an admin creates. This change makes the contract and the parse route follow
the farm's country (orchestration undp/monbo#236, unit CAMPOS-2, sub-issue #238; decisions D1,
D4, D11, D12 and D14).

## What Changes

- `InputFarmData` gains an optional `attributes` map (`key → string | number | null`) for the
  custom fields. `FarmData` always returns `attributes` (required in the OpenAPI), normalized:
  a number becomes a float, a date becomes `yyyy-mm-dd`, text and links are trimmed, and an
  empty value is left out.
- `POST /farms/parse` validates each farm against the fields of its `country` (the effective
  configuration of CAMPOS-1: default in the flat layout, for an unregistered or disabled
  country, and for a missing or invalid `fields.json`). It answers 400, naming the farm and the
  field, when:
  - a builtin field the country made required (`region`, `association`, `documents`) is
    missing or blank;
  - a required custom field is missing or blank;
  - `attributes` carries a key the country doesn't have, or more entries than the custom-field
    limit (10);
  - a custom value doesn't match its type (number read with the request's locale, date in the
    production-date formats, link only `http(s)`), or is longer than its cap.
- A disabled field is dropped from the farm without error: a disabled builtin comes back empty
  (`null`, or `[]` for documents) and a disabled custom key is left out of `attributes`.
- The core fields don't change (D14): `producerName`, `productionQuantity`,
  `productionQuantityUnit` and `cropType` stay mandatory in `InputFarmData`,
  `PreProcessedFarmData` and `FarmData`, validated as today.
- `openapi.json` and `schema.d.ts` are regenerated (`pnpm contracts`). The web's `FarmRow`
  gains `attributes`; the web renders nothing new.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `upload-fields`: adds how `POST /farms/parse` validates a farm against its country's fields
  and how custom values travel in `attributes`.

## Impact

- API: `app/models/farms.py`, `app/modules/farms/validations.py`, a new
  `app/modules/farms/fields.py`, `app/utils/farms.py`; tests under `tests/modules/farms/` and
  the full-shape assertion in `tests/regression/test_regression.py`.
- Contracts: `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts`.
- Web: `src/interfaces/FarmRow.ts`, `src/test/factories.ts` and the test literals typed as
  `FarmData`, so `tsc` stays green.
- With the default configuration (every country today) the only visible difference is the
  empty `attributes: {}` in each `FarmData`: the same bodies give the same 200s and 400s.
- No farm data is stored and nothing reaches the usage events: `note_usage` only counts farms.

## Non-goals

- Reading custom fields from the Excel, the geo files or the manual form (CAMPOS-4, CAMPOS-5).
- Showing custom fields in the farm detail, the report or the exports (CAMPOS-6, CAMPOS-7,
  CAMPOS-8).
- Making a core field optional or configurable (D14).
- Changing how the web shows a `/farms/parse` error (today a generic one).
- Capping the whole request body or the number of farms.
