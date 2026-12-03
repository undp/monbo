# Layer Storage Infrastructure

## Purpose

Define the Azure infrastructure that keeps layers across releases: the Azure Files share and its
protection, the mount into the API container (whose image carries no layers), the admin secret,
the seed and countries commands in `tools/layers-ops`, and the migration to the per-country layout.
The resources themselves are declared in Terraform (see `infrastructure-as-code`).
## Requirements
### Requirement: Persistent layer storage outside the app lifecycle

Layer data in Azure SHALL live on an Azure Files share in a Storage Account declared in the Terraform `platform` stack, in the environment's resource group, separate from the `apps` stack that holds the Container Apps. Share soft delete SHALL be enabled with a retention of at least 14 days. The Storage Account SHALL require TLS 1.2 or later and SHALL disable public blob access. The storage account and the share SHALL carry `prevent_destroy`.

Because the stacks need no more than Contributor on the group, they SHALL NOT create a delete lock. The daily backup (snapshots kept at least 30 days) SHALL exist only with `share_backup_enabled`, off in both environments until the role to configure it is granted. `docs/suggested_deployment.md` SHALL state what the layers lack without the lock and the backup, how to take a snapshot by hand, and which grants restore both.

#### Scenario: Destroying the app environment keeps layers

- **WHEN** an operator runs `terraform destroy` on the `apps` stack
- **THEN** the storage account, the share, and all layers remain intact

#### Scenario: Restoring from a snapshot

- **WHEN** a layer file is deleted or corrupted on the share
- **THEN** it can be restored from a share snapshot (the one `seed` took, or one taken by hand), or from the daily backup where `share_backup_enabled` is on

#### Scenario: Backup when the role is granted

- **WHEN** `share_backup_enabled` is set to `true` and `platform` is applied by an operator holding the backup role
- **THEN** the share gets daily snapshots at 06:00 UTC kept 30 days, in the vault `monbo-<env>-backup`

### Requirement: Share mounted into the API container

The API Container App SHALL mount the share read-write at `/mnt/maps`, with mount options that give the API's non-root user (fixed uid/gid 10001) read and write access. It SHALL set `MAPS_ROOT=/mnt/maps`, where the share holds the per-country layout. The API container image SHALL run as uid/gid 10001. The API SHALL be pinned to a single replica (`minReplicas: 1`, `maxReplicas: 1`).

#### Scenario: New revision keeps layers

- **WHEN** a new API image is deployed and a new revision starts
- **THEN** `GET /maps` returns the same layers as before the release, including layers created through the admin

#### Scenario: Write access for the app user

- **WHEN** the API is running with the mount
- **THEN** `/health` reports the maps root as `/mnt/maps` and writable

### Requirement: Admin secrets configured as Container App secrets

`ADMIN_SESSION_SECRET` SHALL be stored as a Container App secret and exposed to the API through a secret reference. `ADMIN_PASSKEY_HASH` SHALL NOT be configured. The per-country passkey hashes SHALL live only in the country registry on the share. `ADMIN_ALLOWED_ORIGIN` SHALL be set to the frontend's URL. No plaintext passkey SHALL be stored in Azure or in any repository file.

#### Scenario: Secrets not visible as plain env

- **WHEN** an operator inspects the API Container App configuration
- **THEN** the session secret appears as a secret reference, not a literal value, and there is no admin passkey hash

### Requirement: Seeding existing layers

The project SHALL provide a seed command that takes the Git-tracked `app/maps` as source and a target directory. It SHALL run every existing raster through the same validation, COG conversion, and pixel-equality verification as admin ingestion, and SHALL write each raster as `<stem>-v1.tif`, copy the metadata, and write an index with every layer `enabled: true` and `version: 1`. The seeded share SHALL be verified by comparing analysis results for a fixed sample of farms against the pre-migration deployment, which SHALL be identical.

#### Scenario: Seed the six current layers

- **WHEN** the seed command runs on the current `app/maps`
- **THEN** the target contains 6 COG rasters pixel-identical to the originals, their en/es metadata, and an index listing ids 0–5 as enabled at version 1

#### Scenario: Analysis parity after migration

- **WHEN** the same farm sample is analyzed on the old deployment and on the share-backed deployment
- **THEN** every deforestation ratio is identical

### Requirement: Migration to the per-country layout

The project SHALL provide a migration command that reads a flat layout and writes the per-country layout to an empty target directory. The command SHALL:

- give each layer to every country in its `available_countries_codes`, each country numbering its layers from 0 in the order of their original ids;
- copy rasters whole, without clipping, and with file copies that don't carry permission bits;
- copy each layer's metadata into its country's folder;
- keep `enabled`, `version`, `raster_filename`, the years, the pixel size, and the references;
- drop `available_countries_codes`;
- register every country with a new passkey, print the passkeys once, and print the id mapping; with `--mapping-out`, write it as `{country: {old id: new id}}`.

It SHALL refuse a non-empty target or a source that is not a flat layout. After the migration, analyzing a fixed sample of farms SHALL give, for every country and new id, results identical to those of its old id on the flat layout. The project SHALL provide that check as `tests.regression.parity --mapping`.

#### Scenario: Migrate the current layers

- **WHEN** the migration runs on the current six layers
- **THEN** GFW is layer 0 and TMF layer 1 in EC, CO, and CR; EC's other layers are 2 and 3, CO's IDEAM is 2, CR's MOCUPP is 2; and three passkeys are printed

#### Scenario: Analysis parity after migration

- **WHEN** the regression farm sample is analyzed against the flat root and, country by country, against the migrated root
- **THEN** every new id gives ratios identical to its old id's, following the migration's id mapping

#### Scenario: Target not empty

- **WHEN** the migration's target directory already contains files
- **THEN** the command fails and writes nothing

### Requirement: Seeding the share in the per-country layout

`tools/layers-ops/layers-ops.sh <env> seed` SHALL fill the environment's share, whose names it reads from the Terraform `platform` outputs, with the Git-tracked layers in the per-country layout:

- every raster SHALL go through the seed command's validation and COG conversion, and the result through the migration;
- the passkey of every country SHALL be printed once;
- each country's id mapping SHALL be written to a local file (`SEED_MAPPING_OUT`);
- the result SHALL be uploaded to the share's root.

When the share already has files, the command SHALL ask the operator to type the share's name before doing anything, and SHALL delete the share's files only after the new layers are ready locally. If the confirmation or the preparation fails, the share SHALL be unchanged. The command SHALL be run by an operator, never from CI, because it prints passkeys.

#### Scenario: First setup

- **WHEN** an operator runs `tools/layers-ops/layers-ops.sh dev seed` on an empty share
- **THEN** the share has `countries.json` and the `CO/`, `CR/`, and `EC/` folders with their layers, and three passkeys are printed

#### Scenario: Starting an environment over

- **WHEN** an operator runs the seed command on a share that already has layers and types the share's name
- **THEN** every previous file is deleted and the share holds only the per-country layout from Git

#### Scenario: Confirmation refused

- **WHEN** the operator types anything other than the share's name
- **THEN** the command stops and the share is unchanged

### Requirement: API image carries no layers

The API production image SHALL NOT contain any layer data: no rasters, no `index.json`, no `countries.json`, and no metadata. `app/maps/` SHALL be excluded from the API's Docker build context. The layers SHALL remain tracked in Git (Git LFS), so that a clone of the repository has working layers for local development, tests and seeding.

#### Scenario: Image without layers

- **WHEN** the API production image is built from a checkout whose `app/maps/` holds the six Git LFS rasters
- **THEN** the image contains no `app/maps/` directory
- **AND** the build context sent to Docker does not include `app/maps/`

#### Scenario: Clone keeps the layers

- **WHEN** a developer clones the repository and runs `git lfs pull`
- **THEN** `apps/api/app/maps/` contains the flat layout with its rasters, and the API started locally without `MAPS_ROOT` serves those layers

### Requirement: Deploying the API requires layer storage

The deployment SHALL NOT deploy the API without layer storage. The Terraform `apps` stack SHALL always mount the `platform` share into the API at `/mnt/maps` and set `MAPS_ROOT=/mnt/maps`; it has no configuration without the share. `infra/deploy.sh` SHALL stop before building or applying when the share has no `countries.json`.

#### Scenario: Every revision mounts the share

- **WHEN** the API is deployed
- **THEN** its Container App has the `maps` volume mounted at `/mnt/maps` and `MAPS_ROOT=/mnt/maps`

#### Scenario: Unseeded share refused

- **WHEN** an operator deploys to an environment whose share has no `countries.json`
- **THEN** the deploy stops before building images or applying, with instructions to seed the share

### Requirement: Country commands against the share

`tools/layers-ops/layers-ops.sh <env> countries <add|list|rotate|disable|enable> [CC]` SHALL run the country registry command against the environment's share, without redeploying or restarting the API. `unlock` releases a stale registry lease after confirmation. The command SHALL use a temporary local copy and upload only what changed. It SHALL abort without uploading if `countries.json` changed on the share while the command was running.

#### Scenario: Add a country in Azure

- **WHEN** an operator runs `tools/layers-ops/layers-ops.sh dev countries add PE`
- **THEN** `PE/` and the updated `countries.json` exist on the share, the passkey is printed once, and PE's admin can log in without an API restart

#### Scenario: Concurrent registry edit

- **WHEN** the share's `countries.json` changes between the command's download and its upload
- **THEN** the command aborts without uploading and asks the operator to retry

### Requirement: Coverage periods filled from the layer years

`uv run python -m app.modules.layers.coverage_periods --root <dir> [--dry-run]` SHALL fill, in every index of a layers root (the flat `index.json`, or each registered country's `<CC>/index.json`), each layer's missing coverage period from its years: `period_start` SHALL be `<baseline>-01-01` and `period_end` SHALL be `<compared_against>-12-31`. For a layer whose `attributes_filename` is `gfw.json` or `tmf.json`, `period_start` SHALL be 1 January of the year after `baseline`, because those rasters only keep loss after the baseline year.

The command SHALL only fill a field that is missing or `null`; a field already set SHALL NOT change. It SHALL leave untouched a layer without both years (a non-temporal category), a layer whose years or stored period are invalid, and a layer whose resulting period would start after it ends, logging a warning for each invalid or inverted one. It SHALL print every field it fills as country, layer id, field, old value and new value, write an index only when one of its entries changed, and be idempotent. With `--dry-run` it SHALL print the same changes and write nothing.

`tools/layers-ops/layers-ops.sh <env> periods [--dry-run]` SHALL apply the same rule to every country registered in the environment's share, without redeploying or restarting the API. It SHALL upload only the indexes that changed, each under a lease on that `<CC>/index.json` and only if its ETag is still the one downloaded; otherwise it SHALL skip that country's upload, report it, and exit non-zero. `periods unlock CC` SHALL release a stale lease on `CC/index.json` after confirmation.

#### Scenario: National layer gets its period

- **WHEN** CO's IDEAM layer has `baseline: "2020"`, `compared_against: "2023"` and no period, and the operator runs the command
- **THEN** its entry has `period_start: "2020-01-01"` and `period_end: "2023-12-31"`, and the output names CO, the layer id and both fields

#### Scenario: GFW on a share without a period

- **WHEN** EC's GFW layer (`attributes_filename: "gfw.json"`, `baseline: "2020"`, `compared_against: "2023"`) has `period_start` and `period_end` `null`
- **THEN** the command sets `period_start: "2021-01-01"` and `period_end: "2023-12-31"`

#### Scenario: A period already set is kept

- **WHEN** a layer has `period_start: "2019-06-01"` set by an admin and `period_end: null`
- **THEN** the command keeps `period_start: "2019-06-01"` and only fills `period_end`

#### Scenario: Non-temporal layer untouched

- **WHEN** a layer has `baseline: null` and `compared_against: null`
- **THEN** the command leaves its period fields as they were

#### Scenario: Second run changes nothing

- **WHEN** the command runs twice on the same root
- **THEN** the second run reports no changes and doesn't rewrite any index

#### Scenario: Dry run writes nothing

- **WHEN** the operator runs the command with `--dry-run`
- **THEN** it prints the changes it would make and every index file is byte-for-byte unchanged

#### Scenario: Admin edit during the share upload

- **WHEN** CO's `index.json` on the share changes between the command's download and its upload
- **THEN** the command doesn't upload CO's index, still uploads the other changed countries, reports CO, and exits non-zero

