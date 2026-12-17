# GEE Forest Change Downloader - User Manual

## Purpose

This script downloads and processes forest change data from two major sources:

- Global Forest Watch (GFW) Hansen dataset
- Tropical Moist Forest (TMF) dataset from JRC

It allows you to extract deforestation data for specific countries and create binary masks showing areas deforested after a specified baseline year.

## Use Cases

### 1. Initial Data Download

- First-time download of deforestation data for specific countries
- Creating baseline deforestation masks for new project areas

### 2. Updates

- Updating existing deforestation maps when new annual data becomes available
- Adding new countries to existing analysis

### 3. Comparison Studies

- Downloading both GFW and TMF data to compare different deforestation datasets
- Creating standardized masks for cross-dataset analysis

## Installation

1. Clone the repository:

```bash
git clone [repository-url]
cd [repository-name]
```

2. Install [uv](https://docs.astral.sh/uv/) (manages the Python environment):

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh
```

3. Install dependencies (uv creates and manages the virtual environment automatically):

```bash
uv sync
```

Dependencies are declared in `pyproject.toml` and pinned in `uv.lock`:

```txt
earthengine-api==1.7.45
geemap==0.38.5
tenacity==9.1.4
GDAL>=3.6.0   (see the version-matching note below)
```

The script requires **Python 3.13**, matching `monbo-api`. This floor is
deliberate: `geemap` has required Python >= 3.12 since 0.37.3, and with the
previous `>=3.9` floor uv produced a *forked* lockfile that installed a
different dependency set depending on which interpreter you happened to have —
geemap 0.36.6 on 3.9, 0.37.2 on 3.10–3.11 and 0.38.3 on 3.12+, with numpy
resolving to four different versions across the same range. Since this script
generates the raster files the API reads, that is not acceptable drift. A
single floor gives a single resolution.

> **GDAL version matching.** The `GDAL` Python bindings only build against a
> system `libgdal` of the *same* version — building the 3.13.1 bindings on a
> host with libgdal 3.7.3 fails with
> `Python bindings of GDAL 3.13.1 require at least libgdal 3.13.1`.
> `GDAL` is therefore left as a range rather than an exact pin, and `uv.lock`
> records whatever version resolved at lock time. Before running `uv sync`:
>
> 1. install the system GDAL (`apt-get install gdal-bin libgdal-dev`, or
>    `brew install gdal`), then
> 2. check it with `gdal-config --version`, and
> 3. if it does not match the locked binding, pin the binding to your system
>    version for the install: `uv sync --no-install-package gdal` followed by
>    `uv pip install "GDAL==$(gdal-config --version)"`, or align the system
>    GDAL to the locked version.
>
> The rest of the environment installs and runs independently of GDAL; only
> the VRT/translate step at the end of the pipeline needs it.

4. Set up Google Earth Engine:

- Create a Google Earth Engine account at https://earthengine.google.com/
- On the Earth Engine website, set up your Earth Engine project and get your project ID
- Authenticate your Earth Engine account:

```bash
earthengine authenticate
```

## Configuration

1. Create a `config.py` file by copying `config_example.py`:

```python
CONFIG = {
    "PROJECT_ID": "your-project-id",  # Your Earth Engine project ID
    "COUNTRIES": ["Ecuador", "Colombia"],  # Country names from USDOS/LSIB_SIMPLE/2017
    "ASSET_TYPE": "GFW",  # Options: "gfw" or "tmf"
    "BASELINE_YEAR": 2020  # The year to use as baseline for the deforestation mask
}
```

The real keys live in `config_example.py`. `EXECUTE_FOR` picks the target:
`GFW`, `TMF`, `GFW_GFC2020` or `TMF_GFC2020`. The forest-masked targets
(see "Forest-masked targets") also read:

- `FOREST_MASK_ASSET_ID`: the forest map, `JRC/GFC2020/V4` by default
- `GFW_REFERENCE_RASTER`, `TMF_REFERENCE_RASTER`: the rasters whose grid the masked
  output copies, by default the Git-tracked `gfw.tif` and `tmf.tif` under
  `apps/api/app/maps/layers/rasters/`

### Important Configuration Notes:

- `PROJECT_ID`: Your Google Earth Engine project ID
- `COUNTRIES`: Must match exactly with names in USDOS/LSIB_SIMPLE/2017 dataset
- `ASSET_TYPE`: Choose between "GFW" (Global Forest Watch) or "TMF" (Tropical Moist Forest)
- `BASELINE_YEAR`: Year from which to start counting deforestation (inclusive)

## Usage

### Basic Execution

```bash
uv run python run.py
```

### Common Modifications

1. **Adding New Countries**
   Edit `config.py`:

```python
CONFIG = {
    # ... other settings ...
    "COUNTRIES": ["Ecuador", "Colombia", "Peru"],  # Add new countries to the list
    # ... other settings ...
}
```

2. **Switching Datasets**
   Edit `config.py`:

```python
CONFIG = {
    # ... other settings ...
    "ASSET_TYPE": "TMF",  # Change to "GFW" for Global Forest Watch data
    # ... other settings ...
}
```

3. **Changing Baseline Year**
   Edit `config.py`:

```python
CONFIG = {
    # ... other settings ...
    "BASELINE_YEAR": 2020,  # Modify this value to your desired baseline year
    # ... other settings ...
}
```

## Output

The script will generate:

- A GeoTIFF file (`gfw.tif` or `tmf.tif`, or `gfw_gfc2020.tif` or `tmf_gfc2020.tif`
  for the forest-masked targets) containing the deforestation mask
- The output is a binary mask where:
  - 1 = Areas deforested after the baseline year
  - 0/NoData = All other areas

## Forest-masked targets

`GFW_GFC2020` and `TMF_GFC2020` compute the same binary loss as `GFW` and `TMF` (loss
year after the 2020 baseline, from the same loss dataset), kept only where the JRC
Global Forest Cover 2020 map (GFC2020 V4, `JRC/GFC2020/V4`, band `Map`, `1` = forest)
was forest in 2020. The EUDR counts conversion of *forest*, which GFW and TMF alone
don't separate from other tree cover.

**Any-forest rule.** The 10 m forest map is brought to the loss dataset's native grid
with the `max` reducer: a loss pixel counts as forest when any part of it was forest in
2020. The mask is applied on that native grid, before the export resamples to the
output grid. The rule never drops real forest loss because of resampling, so when it is
wrong it over-flags, the safe direction with a 0 % threshold. The loss datasets stay
the ones of `GFW` and `TMF`: the masked raster differs from its sibling only by the mask.

**Reference grid.** The output has the CRS, pixel size, origin and size of the reference
raster, so each masked pixel lines up with one pixel of `gfw.tif` or `tmf.tif`. Every
tile is exported with that `crs` and `crs_transform`, and the merge cuts to its bounds.

**Self-checks.** After merging, the job reads the output in blocks of 1024 rows and
fails, deleting the output, when:

1. the grid (CRS, geotransform, size) differs from the reference;
2. a value is not `0` or `1`;
3. a pixel is `1` where the reference raster isn't (the masked loss must be a subset).

The error names the check and the first offending `(row, col)`. On success the log
reports the count of `1` pixels of the output next to the reference's. If the subset
check fails, the reference was probably made from another loss version than
`GFW_ASSET_ID` / `TMF_ASSET_ID`: don't relax the check, regenerate one of them.

**Terms.** GFC2020 V4 is free to use with attribution: Bourgoin et al. (2026), "Global
map of forest cover 2020 - version 4", Joint Research Centre,
DOI 10.2905/JRC.3KATEH8, https://forobs.jrc.ec.europa.eu/GFC.

### Publishing a masked raster

Generating and publishing the masked rasters is up to each country's admin. A masked
raster is created as a **new** layer in the `deforestation` category from `/admin`, never
replacing GFW or TMF (see
[`docs/maps.md`](../../docs/maps.md#managing-layers-in-the-admin)). Fill in:

- the coverage period of its loss dataset;
- a `dataset_version` that names both datasets, for example
  `GFC-2023-v1.11, masked with JRC GFC2020 V4`;
- in its considerations, a reference to `https://forobs.jrc.ec.europa.eu/GFC` and the JRC
  citation above.

## Processing Details

1. Downloads data in tiles to manage memory
2. Applies LZW compression to reduce file size
3. Automatically cleans up temporary files
4. Includes error handling and retry mechanisms

## Tests

```bash
uv run pytest
```

They stub Earth Engine and run the self-checks on small GeoTIFFs, with no network. They
are not part of CI: the GDAL bindings must match the runner's system libgdal (see
"GDAL version matching"), and nothing this job writes reaches users without an admin
upload, which has its own binary and pixel-size checks. Run them before changing `run.py`.

## Troubleshooting

### 1. Authentication Errors

- Ensure you've run `earthengine authenticate`
- Verify your project ID is correct in `config.py`
- Example error:

```
EEException: Earth Engine authentication is not initialized
```

### 2. Memory Issues

- The script uses tiled downloading to manage memory
- If you encounter memory errors, you can reduce `max_threads` in the code:

```python
class EarthEngineDownloader(ABC):
    def __init__(self, ...):
        # ... other initialization ...
        self.max_threads: int = 5  # Reduce from 10 to 5 or lower
```

### 3. Missing Countries

- Verify country names match exactly with USDOS/LSIB_SIMPLE/2017
- Check the official GEE catalog for correct country names
- Example error:

```
EEException: Collection.filter: No features matched the filter.
```

### 4. Disk Space

- Ensure sufficient free disk space (recommend at least 10GB)
- Temporary files are automatically cleaned up after processing
- Example error:

```
RuntimeError: Insufficient disk space for download
```

## Limitations

- Limited to countries defined in USDOS/LSIB_SIMPLE/2017
- GFW data updated annually
- TMF data specific to tropical regions
- Processing time depends on area size and internet connection

## Best Practices

- Start with small areas when testing
- Keep baseline year consistent across analyses
- Regularly update to latest dataset versions
- Back up final outputs

## Dataset Information

### Global Forest Watch (GFW)

- Source: Hansen/UMD/Google/USGS/NASA
- Resolution: 30m
- Coverage: Global
- Updates: Annual
- Asset ID: `UMD/hansen/global_forest_change_2023_v1_11`

### Tropical Moist Forest (TMF)

- Source: Joint Research Centre (JRC)
- Resolution: 30m
- Coverage: Tropical regions
- Updates: Annual
- Asset ID: `projects/JRC/TMF/v1_2023/DeforestationYear`

### Global Forest Cover 2020 (GFC2020)

- Source: Joint Research Centre (JRC), follows the EUDR forest definition
- Resolution: 10m
- Coverage: Global
- Used only by the forest-masked targets
- Asset ID: `JRC/GFC2020/V4`

## Example Directory Structure

```
your-project/
├── config.py
├── config_example.py
├── pyproject.toml
├── uv.lock
├── run.py
├── tests/
├── .venv/
└── output/
    ├── gfw.tif
    ├── tmf.tif
    ├── gfw_gfc2020.tif
    └── tmf_gfc2020.tif
```

## Dependency updates

This script's dependencies are updated by Dependabot (`uv` ecosystem on
`/tools/update-gfw-tmf`), weekly, with minor and patch updates grouped and majors
isolated. Nothing is automerged. See the root README for the full policy.

Dependabot ignores `gdal`, because of the version-matching requirement above: whether a
newer binding *builds* depends on the system `libgdal` on the machine running `uv sync`,
so a bump in the lock moves the target for whoever regenerates the rasters next. The
rule is lifted once the GDAL strategy is decided (task 5.4 of the 2026 dependency
upgrade). Until then, update the binding by hand, after checking `gdal-config --version`.
