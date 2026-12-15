# layers-ops

Operator commands on an environment's layer share (the Azure Files share the API
mounts at `/mnt/maps`). They don't redeploy or restart anything.

```sh
tools/layers-ops/layers-ops.sh dev seed                     # fill the share with the Git layers (empties it first)
tools/layers-ops/layers-ops.sh dev countries list
tools/layers-ops/layers-ops.sh dev countries add PE         # prints PE's admin passkey once
tools/layers-ops/layers-ops.sh dev countries rotate CO
tools/layers-ops/layers-ops.sh dev countries disable|enable CR
tools/layers-ops/layers-ops.sh dev countries unlock         # only after an interrupted command
tools/layers-ops/layers-ops.sh dev periods --dry-run        # show the coverage periods it would fill
tools/layers-ops/layers-ops.sh dev periods                  # fill them
tools/layers-ops/layers-ops.sh dev periods unlock CO        # only after an interrupted command
tools/layers-ops/layers-ops.sh dev texts --dry-run          # show the layer texts it would clean
tools/layers-ops/layers-ops.sh dev texts                    # clean them
tools/layers-ops/layers-ops.sh dev texts unlock CO/metadata/attributes/es/gfw.json  # only after an interrupted command
```

- The storage account, share and resource group come from the environment's Terraform
  platform outputs (`infra/terraform/platform`), so the platform stack must be applied.
  The subscription comes from `ARM_SUBSCRIPTION_ID`, read from
  `infra/envs/<env>.secrets.env` (git-ignored) when it isn't exported.
- `seed` validates every Git-tracked raster, converts it to a Cloud Optimized GeoTIFF,
  splits the layers by country and uploads them. It prints one admin passkey per
  country: put each in the password manager straight away. On a share that already
  has files it asks you to type the share's name, snapshots the share and only then
  empties it. It needs the real rasters (`git lfs pull`).
- `countries` edits the country registry (`countries.json`) through a temporary copy,
  and aborts without uploading if someone else changed it meanwhile.
- `periods` fills each layer's missing `period_start` / `period_end` from its years
  (1 January of the baseline year to 31 December of the comparison year) in every
  registered country. It never overwrites a period already set, and GFW and TMF
  (`gfw.json`, `tmf.json`) start the year after the baseline. Layers without years
  are left alone. Run `--dry-run` first at every release. It uploads only the indexes
  that changed, each under a lease and only if nobody saved it meanwhile; a country
  that changed is skipped and the command fails, so run it again.
- `texts` cleans each layer's attributes files in every registered country: it strips the
  trailing years from the alias (the app adds the period's years) and deletes the
  `contentDate` and `publishDate` keys (`resolution` stays). It never touches `index.json`. Run
  `--dry-run` first, and run it before the deploy that brings the release. It uploads only
  the files that changed, each under a lease and only if nobody saved it meanwhile; a file
  that changed is skipped and the command fails, so run it again (`texts unlock <path>`
  for a stale lease).
- **Never run these from CI**: passkeys would end up in the logs.

Requirements: az CLI (logged in), Terraform ≥ 1.16, uv, python3. Details:
[docs/suggested_deployment.md](../../docs/suggested_deployment.md) and
[docs/maps.md](../../docs/maps.md#countries).
