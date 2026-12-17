# forest-masked-layers Specification

## Purpose
TBD - created by archiving change add-gfc2020-forest-mask-to-gee-job. Update Purpose after archive.
## Requirements
### Requirement: Forest-masked loss targets

The offline job in `tools/update-gfw-tmf` SHALL offer the targets `GFW_GFC2020` and
`TMF_GFC2020`. Each SHALL produce the same binarized loss as its unmasked target (loss year
after the 2020 baseline, from the same loss asset), kept only where the JRC Global Forest
Cover 2020 map (`JRC/GFC2020/V4` by default, band `Map`, value `1`) was forest in 2020, and
clipped to the configured countries. The `GFW` and `TMF` targets SHALL keep their current
output.

#### Scenario: Loss outside 2020 forest is dropped

- **WHEN** a loss pixel has a loss year after 2020 and none of the GFC2020 cells it covers is forest
- **THEN** the masked target writes `0` for that pixel and the unmasked target writes `1`

#### Scenario: Loss on 2020 forest is kept

- **WHEN** a loss pixel has a loss year after 2020 and at least one GFC2020 cell it covers is forest
- **THEN** the masked target writes `1` for that pixel

#### Scenario: Loss up to the baseline stays out

- **WHEN** a pixel lost its cover in 2020 or earlier on land that was forest in 2020
- **THEN** both the masked and the unmasked targets write `0`

### Requirement: Any-forest resampling to the loss grid

The job SHALL bring the 10 m forest map to the native grid of the loss dataset with the
`max` reducer, so a loss pixel counts as forest when any part of it was forest in 2020, and
SHALL apply the mask on that native grid before the export resamples to the output grid.

#### Scenario: A pixel partly covered by forest

- **WHEN** one of the nine 10 m forest cells inside a loss pixel is forest
- **THEN** the loss pixel is treated as 2020 forest

### Requirement: Output on the reference grid

A masked target SHALL write its raster on the grid of its reference raster (the Git-tracked
`gfw.tif` or `tmf.tif` by default): the same CRS, pixel size, origin and size.

#### Scenario: Masked GFW lines up with GFW

- **WHEN** `GFW_GFC2020` finishes
- **THEN** `gfw_gfc2020.tif` has the CRS, geotransform and size of `gfw.tif`

### Requirement: The job verifies its own output

After merging, a masked target SHALL check that its raster is on the reference grid, holds
only `0` and `1`, and has no `1` where the reference raster has none. On any failed check it
SHALL exit with an error that names the check and the first offending pixel, and SHALL
leave no output raster. On success it SHALL log the count of `1` pixels in the output and in
the reference.

#### Scenario: Non-binary output

- **WHEN** the merged raster contains a value other than `0` and `1`
- **THEN** the job fails naming the binary check, and the output file does not exist

#### Scenario: Loss the reference doesn't have

- **WHEN** the merged raster has a `1` at a pixel where the reference raster has `0`
- **THEN** the job fails naming the subset check and that pixel, and the output file does not exist

#### Scenario: Misaligned output

- **WHEN** the merged raster's geotransform or size differs from the reference's
- **THEN** the job fails naming the grid check, and the output file does not exist

#### Scenario: Valid output

- **WHEN** the merged raster passes the three checks
- **THEN** the raster stays in `output/` and the log reports its `1` pixel count next to the reference's

