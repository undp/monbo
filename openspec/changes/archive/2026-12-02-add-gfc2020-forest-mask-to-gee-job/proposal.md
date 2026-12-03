## Why

The EUDR defines deforestation as the conversion of **forest** to agricultural use
(Regulation (EU) 2023/1115, art. 2(3)), and forest by area, height and canopy (art. 2(4)).
GFW and TMF measure tree-cover loss, not loss of forest under that definition, so today a
farm can be flagged for loss on land that was not forest at the 2020 cut-off. The JRC
Global Forest Cover 2020 map (GFC2020) follows the EUDR definition, and its version 4 is
in the Earth Engine catalog as `JRC/GFC2020/V4`. Monbo gives each country's admin the
means to build GFW and TMF masked with that 2020 forest; whether to publish them as layers
is the admin's call. This change adds that option to the offline job (unit EUDR-12,
undp/monbo#204; D4 and D12 of undp/monbo#192).

## What Changes

- `tools/update-gfw-tmf/run.py` gains two targets, `GFW_GFC2020` and `TMF_GFC2020`: the
  same binarized loss as `GFW` and `TMF` (loss year after 2020), kept only where GFC2020 V4
  was forest in 2020.
- The 10 m forest map is brought to the loss grid with the **any-forest** rule decided by
  the user: a loss pixel counts when any part of it was forest in 2020.
- The masked targets export on the **exact grid of the unmasked Git-tracked raster**
  (`gfw.tif`, `tmf.tif`): same CRS, pixel size, origin and extent.
- After merging, the job **checks its own output** and fails without leaving a raster
  in `output/` when:
  - the output is not binary;
  - it is not on the reference grid;
  - it has a `1` where the reference raster has none.
- The loss datasets stay the ones of layers 0 and 1 (`GFC-2023-v1.11`, `TMF v1_2023`), as
  decided: the masked layer differs from its sibling only by the mask.
- The tool gets its first automated tests (pytest, Earth Engine stubbed at the boundary).
- The README documents the targets, the resampling rule, the checks, and how an admin
  publishes a masked raster as a new layer if they want to.

## Capabilities

### New Capabilities

- `forest-masked-layers`: how the offline job produces GFW and TMF masked with the 2020
  forest.

### Modified Capabilities

None. The GFW and TMF targets keep their behaviour and output; the API, the ratio and the
layers contract are untouched.

## Non-goals

- Generating the rasters, committing them, adding layers to `index.json`, metadata,
  regenerating the regression suite, or uploading anything to a share (D12 of #192:
  generating and publishing the layers is up to each country's admin).
- Changing layers 0 and 1, their rasters or the ratio formula (D4).
- Moving GFW or TMF to newer loss years.
- Telling agroforestry apart from forest (D2, a follow-up).
- A CI job for `tools/update-gfw-tmf` (see design, "Testing").

## Impact

- Code: `tools/update-gfw-tmf/run.py`, `config_example.py`, `README.md`, new
  `tools/update-gfw-tmf/tests/`, `pyproject.toml` and `uv.lock` (pytest as a dev group).
- No change to `apps/api`, `apps/web`, the contract or CI.
- Running it needs an Earth Engine project with access to `JRC/GFC2020/V4`.
