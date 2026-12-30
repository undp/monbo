## Why

A country can only have one upload configuration today (`<CC>/fields.json`, spec `upload-fields`), so a country that issues EUDR due-diligence reports and, say, organic-certification reports must pick one set of columns for both. The client demo of variant B lets each country define several **report types** ("Informes"), each with its own fields, flags and column order, while the EUDR report stays available everywhere. This first change gives the API a place to store report types and a public route to read them; nothing writes them yet.

## What Changes

- New per-country file `<CC>/reports.json` next to `fields.json`, read and cached by the layers store like `categories.json`: a list of report entries (`id`, `name`, `description`, `enabled`, `fields`) and tombstones (`{"id": ..., "deleted": true}`).
- `fields.json` keeps its shape and meaning: it is the country's **field catalogue** (custom field definitions, `region`/`association` labels) **and** the EUDR report's layout and flags. No migration: a country's current configuration already is its EUDR report.
- A built-in report `eudr` that every country has, synthesized like the built-in `deforestation` category. A stored `eudr` entry can only override its name and description; it can't be disabled or deleted.
- The effective fields of a non-EUDR report: the catalogue's definitions with the report's own flags and order; core fields always in; builtin and custom fields the report doesn't list are out (disabled).
- New public route `GET /reports?country=CC`: the country's enabled, valid reports, EUDR first, each with its effective fields in the `UploadField` shape of `GET /fields`.
- `GET /fields` stays, documented as the EUDR report's fields (a tab opened before the deploy keeps working).
- Contract: new `UploadReport` model; `openapi.json` and `schema.d.ts` regenerated.

## Capabilities

### New Capabilities

- `report-types`: per-country report types: the `reports.json` file, the built-in EUDR report, the effective fields of a report and the public `GET /reports`.

### Modified Capabilities

- `upload-fields`: `GET /fields` is the EUDR report's fields.
- `admin-deletion`: tombstones also live in `reports.json`.

## Impact

- API: new `app/modules/layers/reports.py`, `app/models/reports.py`, `app/modules/maps/reports.py`; `LayerStore`/`LayersRoot` gain report reads (`app/modules/layers/store.py`); router registration (`app/modules/maps/__init__.py`).
- Contract: `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts` (additive: a new path and schema).
- Share: a new optional file per country. Older releases never read it (rollback-safe).
- No web behaviour yet (later changes of the batch).
