## ADDED Requirements

### Requirement: Ingestion refuses a raster with too many pixels

Ingestion SHALL refuse a raster whose width × height exceeds **50,000,000,000** pixels
with the issue code `too_many_pixels`, whose params carry `width`, `height` and
`maxPixels`, before scanning any pixel. The layer SHALL keep its current raster and no
staging file SHALL remain. The admin web SHALL show the issue in the user's language,
with thousands grouped.

#### Scenario: A raster declares too many pixels

- **WHEN** an admin uploads a GeoTIFF of 300,000 × 200,000 pixels
- **THEN** the job fails with `too_many_pixels` before any pixel is scanned, and the
  layer is unchanged

#### Scenario: A large real layer

- **WHEN** an admin uploads a GeoTIFF of 93,601 × 72,001 pixels
- **THEN** the pixel cap does not refuse it

### Requirement: Every read of an uploaded raster uses the GeoTIFF driver

Ingestion SHALL open the staged raster and its converted COG only with the GeoTIFF
driver, at validation, when setting nodata, when converting and when verifying the
conversion.

#### Scenario: Converting with a requested nodata

- **WHEN** an upload with a requested nodata is validated, converted and verified
- **THEN** every open of the staged file and of the COG names the GeoTIFF driver
