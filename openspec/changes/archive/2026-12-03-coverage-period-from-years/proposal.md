## Why

Most layers have no coverage period yet: the national layers (MAATE, IDEAM, MOCUPP) are `null` in
`apps/api/app/maps/index.json`, and on the dev and prod shares even GFW and TMF are `null` until an
admin fills them by hand in `/admin` (#192 "Cambios manuales en los shares", #226). The report then
prints "período no informado por la fuente" for every such layer. The user asked for a command, run
once per release, that derives each layer's coverage period from its years so no country admin has
to type them.

## What Changes

- New one-shot, idempotent command that fills a layer's `period_start` / `period_end` from its
  `baseline` / `compared_against` years: `period_start` = 1 January of the baseline year,
  `period_end` = 31 December of the comparison year.
  - It only fills fields that are `null` or missing: a period already set (by an admin, by the
    repo) is never overwritten.
  - GFW and TMF (`attributes_filename` `gfw.json` / `tmf.json`) are an exception: their period starts
    on 1 January of the year **after** the baseline (2021-01-01), because their rasters only keep loss
    after the baseline year (`tools/update-gfw-tmf/run.py`, `gt(baseline)`).
  - Layers without years (non-temporal categories) are left untouched.
  - Runs on a local layers root (flat or per-country) with
    `uv run python -m app.modules.layers.coverage_periods --root <dir> [--dry-run]`.
- New operator subcommand `tools/layers-ops/layers-ops.sh <env> periods [--dry-run]` that applies the
  same rule to every registered country's `index.json` on the environment's share, printing the
  change per country and layer, and uploading only the indexes that changed, each guarded by its
  ETag under a lease (an admin edit in between aborts that country's upload). `periods unlock CC`
  releases a stale lease left by an interrupted run.
- The Git-tracked `apps/api/app/maps/index.json` gets the derived periods for the national layers
  (ids 2–5); GFW and TMF keep 2021-01-01 → 2023-12-31.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `layer-storage-infrastructure`: adds the coverage periods command against the share.
- `layer-storage`: the Git-tracked national layers now carry a coverage period derived from their
  years (the "Git-tracked public layers" scenario changes).

## Non-goals

- `dataset_version` / `dataset_release_date`: not derived; GFW/TMF versions stay a manual `/admin`
  step.
- No change to `GET /maps`, the OpenAPI, `schema.d.ts` or the web: the label already reads
  `periodStart` / `periodEnd`.
- Not wired into CI or `infra/deploy.sh`: an operator runs it at release time, like the other
  `layers-ops` commands.
- Not the real dates of the national layers (#192 Q2 is still open): the rule is an approximation
  any admin can override in `/admin`, and the command never overwrites it afterwards.
- No regeneration of the regression fixtures (`tests/regression/fixtures/maps/index.json`).

## Impact

- API: new `app/modules/layers/coverage_periods.py` and `app/modules/layers/azure_periods.py`
  (Azure SDK only in the `azure` dependency group, imported inside `main`).
- `tools/layers-ops/layers-ops.sh` and its README.
- `apps/api/app/maps/index.json`: four national entries gain a period, so their report label goes from
  "no informado por la fuente" to a year range.
- Release runbook: the operator runs `periods --dry-run`, then `periods`, on dev and prod (documented
  by the documenter in `docs/`).
