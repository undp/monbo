## Why

Monbo's report is evidence for an EUDR due-diligence statement (Reg. (EU) 2023/1115, art. 9(1)(d) and
10(2)(g)), but a layer only carries two loose years (`baseline`, `compared_against`) that label rather than
describe what was measured: GFW and TMF count loss from 2021 (`tools/update-gfw-tmf/run.py:233`, `:253`)
while the report says "2020–2023", `publishDate` is `null` everywhere
(`apps/api/app/maps/metadata/attributes/es/gfw.json:9`), and nothing says which dataset version a raster
comes from. The report units (EUDR-2, EUDR-4, EUDR-7) need these facts in the layer contract first.

## What Changes

- Every layer gains four language-independent index fields, stored snake_case in `<CC>/index.json` (and the
  Git flat `index.json`):
  - `period_start` / `period_end`: first and last day of the changes the layer counts, ISO `yyyy-mm-dd`,
    `null` when unknown;
  - `dataset_version`: the source dataset's version as the provider names it (text, `null` when unknown);
  - `dataset_release_date`: the dataset's publication date, ISO `yyyy-mm-dd`, `null` when unknown.
- `GET /maps` returns them in camelCase (`periodStart`, `periodEnd`, `datasetVersion`,
  `datasetReleaseDate`), always present, `null` when unknown.
- `GET /admin/layers` returns them, and `POST`/`PUT /admin/layers` accept them. An invalid date, a date
  out of 1900–2100, a start after the end, or a version over 100 characters answers 422 and writes nothing.
- A hand edit of the share that leaves one of these fields with an invalid value hides the layer with
  `layer_issue: invalid_fields`, like any other invalid index field, instead of failing `GET /maps`.
- The Git-tracked `index.json` fills GFW and TMF: period `2021-01-01`–`2023-12-31`, versions
  `GFC-2023-v1.11` and `TMF v1_2023`, release date `null` (no official date found at the providers). The
  national layers (MAATE ×2, IDEAM, MOCUPP) get `null` until the orchestration's Q2 is answered.
- `openapi.json` and `schema.d.ts` regenerated; the web test factories gain the new required fields.

Not breaking: the fields are added; `publishDate` stays as it is.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `layer-storage`: index entries carry the coverage period and dataset fields; `GET /maps` serves them, and
  an invalid stored value counts as an invalid index field.
- `layer-administration`: the admin API lists, creates and edits the new fields, with validation.

## Impact

- API: `app/models/maps.py`, `app/modules/maps/router.py`, `app/modules/layers/categories.py`,
  `app/modules/admin/models.py`, `app/modules/admin/layers.py`, `app/maps/index.json`.
- Contracts: `apps/api/openapi.json`, `apps/web/src/api/schema.d.ts`.
- Web: `src/test/factories.ts` only (the admin form is the next change, `admin-layer-coverage-form`).
- Data: the dev and prod shares need GFW and TMF edited in each country's admin after deploy (manual step in
  the PR); the repo's `index.json` only seeds new shares.

## Non-goals

- Showing these fields in the report: EUDR-2 (period), EUDR-4 (coverage vs production date), EUDR-7
  (traceability).
- Retiring or changing `publishDate` (kept; follow-up once EUDR-7 decides what the report prints).
- Values for the national layers (Q2 of undp/monbo#192).
- The GFC2020-masked layers (EUDR-12).
- Any change to the analysis, the ratio or `baseline` / `compared_against`.
