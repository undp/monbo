## Why

After `layer-texts-contract`, an alias is the acronym alone and the app adds the period's years.
The stored data still says otherwise:

- Every Git-tracked alias carries its own years ("GFW 2020-2023", "MAATE 2020-2022", …).
- So do the aliases on the dev share (read on 14 Dec through the public `GET /maps`).
- Every attributes file still holds the free-text `resolution`, `contentDate` and `publishDate`
  that the app no longer reads.

Left as they are, the app would print "GFW 2020-2023 2021–2023", and the admin would refuse to
save those layers. The user decided that a script strips the years and deletes the three keys, in
the repo and on each country's share, listing what it changes.

## What Changes

- A new idempotent command, `python -m app.modules.layers.layer_texts --root <dir> [--dry-run]`,
  works on a flat or per-country layers root. For each layer's attributes in `es` and `en`, it:
  - strips trailing years from `alias` ("GFW 2020-2023" → "GFW", "MOCUPP 2021-2022" → "MOCUPP");
  - deletes `resolution`, `contentDate` and `publishDate`;
  - prints each change;
  - warns, without changing it, about an alias that would become empty or still has a year
    elsewhere.
- A share version, `python -m app.modules.layers.azure_layer_texts run|break-stale-lease`, does the
  same on every registered country of an Azure Files share. It uploads each changed attributes file
  under a lease and only if nobody saved it meanwhile, like `azure_periods`.
  `tools/layers-ops/layers-ops.sh <env> texts [--dry-run]` and `texts unlock <path>` run it.
- `azure_periods.publish_index`'s lease-and-ETag upload is generalised into `publish_file`, which
  both commands use.
- The command is applied to the Git-tracked flat layout (`apps/api/app/maps/metadata/attributes/{es,en}/*.json`,
  12 files) in this change.
- Manual steps after merging: run it on dev and prod before the deploy that brings the new web.
  The fix of Colombia's "Frontera agrícola nacional" texts is a manual `/admin` step, **not** part
  of the script.

## Non-goals

- Fixing Colombia's "Frontera agrícola nacional" layer (CO id 3 on dev) in the script. It is a
  manual `/admin` step (design, "After merging").
- Changing `index.json` (periods, years, dataset fields).
- `docs/` (the documenter updates `docs/maps.md`, `docs/suggested_deployment.md` and the release
  checklist).

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `layer-storage`: a release command cleans layer texts (alias without years, no obsolete keys) in
  the repo and on the shares.

## Impact

- API: new `app/modules/layers/layer_texts.py` and `app/modules/layers/azure_layer_texts.py`;
  `app/modules/layers/azure_periods.py` (generic `publish_file`); tests under
  `tests/modules/layers/`.
- Ops: `tools/layers-ops/layers-ops.sh` and its `README.md`.
- Data: 12 Git-tracked attributes files (the command's output). Seeding a new share copies them.
- No analysis or numeric change.
