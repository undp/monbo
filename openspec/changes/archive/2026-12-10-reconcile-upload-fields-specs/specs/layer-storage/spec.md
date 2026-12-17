## MODIFIED Requirements

### Requirement: Configurable layer storage root

The API SHALL resolve the country registry, the layer indexes, the category files, the per-language metadata, and the rasters under a single root directory configured by the `MAPS_ROOT` environment variable. When `MAPS_ROOT` is unset it defaults to `app/maps`. In the per-country layout, the root SHALL contain `countries.json` and one folder per country named after its ISO 3166-1 alpha-2 code. Each country folder SHALL contain `index.json`, `metadata/attributes/<lang>/`, `metadata/considerations/<lang>/`, and `layers/rasters/`, and MAY contain `categories.json` and `fields.json`. All reads and writes of layer data SHALL go through a single storage module. No other module SHALL build layer paths itself.

#### Scenario: Default root preserves current behavior

- **WHEN** the API starts without `MAPS_ROOT`
- **THEN** `GET /maps`, analysis, tiles, and image generation read from `app/maps` exactly as before this change

#### Scenario: Custom root

- **WHEN** the API starts with `MAPS_ROOT=/mnt/maps`
- **THEN** every layer read and write uses files under `/mnt/maps`, and files under `app/maps` are ignored

#### Scenario: Country folder layout

- **WHEN** the root uses the per-country layout and CO has a layer with raster `ideam-v1.tif`
- **THEN** the raster is read from `CO/layers/rasters/ideam-v1.tif`, its Spanish attributes from `CO/metadata/attributes/es/`, and CO's categories from `CO/categories.json`

#### Scenario: Health reports the storage root

- **WHEN** a client calls `GET /health`
- **THEN** the response includes the resolved maps root and whether it is writable by the API process


### Requirement: Atomic index and metadata writes

Every write to `index.json`, to `categories.json`, to `fields.json`, or to a metadata file SHALL be atomic: the content is written to a temporary file in the same directory, flushed, and then renamed over the target. All reads and writes of the index, the category files, the fields files, and the metadata files SHALL be serialized within the API process by a single lock, so no read handle is open while a rename replaces the file. If the rename fails with a permission error, the writer SHALL retry and SHALL keep the temporary file until the target's contents match it. A reader SHALL never observe a partially written file, and a failed or retried write SHALL never leave the index or the category file missing. The storage code SHALL NOT change file permissions on the maps root, and SHALL copy files without copying permission bits.

#### Scenario: Concurrent read during write

- **WHEN** the index is being updated while `GET /maps` is served
- **THEN** the request sees either the complete previous index or the complete new one, never a truncated or invalid file

#### Scenario: Rename rejected by the file share

- **WHEN** the first rename of the temporary index over `index.json` fails with a permission error
- **THEN** the write is retried, the new index ends up in place, and at no point after the write returns is `index.json` missing

#### Scenario: Category file written

- **WHEN** a country's `categories.json` is written while `GET /categories` is served for that country
- **THEN** the request sees either the complete previous categories or the complete new ones

#### Scenario: Category file rewritten in the same instant

- **WHEN** the API writes a country's `categories.json` twice within the file system's timestamp resolution, and both versions have the same size
- **THEN** the next read in that process returns the second version

#### Scenario: Mount without chmod support

- **WHEN** the maps root is an Azure Files mount where `chmod` is not permitted
- **THEN** creating, editing, and ingesting layers succeeds


