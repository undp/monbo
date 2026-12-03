# Configuration settings for the GEE downloader
import os

_RASTERS = os.path.join(
    os.path.dirname(os.path.abspath(__file__)),
    "..", "..", "apps", "api", "app", "maps", "layers", "rasters",
)

CONFIG = {
    # Required
    "PROJECT_ID": "your-project-id",  # Your Earth Engine project ID

    # List of countries to download data for.
    # IMPORTANT: Country names must match exactly with the 'country_na' field 
    # in the USDOS/LSIB_SIMPLE/2017 dataset.
    # Examples: "Ecuador", "Costa Rica", "United States", "Congo (Kinshasa)"
    # You can view the full list of country names at:
    # https://developers.google.com/earth-engine/datasets/catalog/USDOS_LSIB_SIMPLE_2017
    "COUNTRIES": ["Ecuador", "Colombia", "Costa Rica"],
    # 'GFW', 'TMF', or the same loss kept only on 2020 forest: 'GFW_GFC2020', 'TMF_GFC2020'
    "EXECUTE_FOR": "GFW",

    # Override default asset IDs if needed
    "GFW_ASSET_ID": "UMD/hansen/global_forest_change_2023_v1_11",  # Example for 2023 version
    "TMF_ASSET_ID": "projects/JRC/TMF/v1_2023/DeforestationYear",  # Example for 2023 version

    # Forest-masked targets only
    "FOREST_MASK_ASSET_ID": "JRC/GFC2020/V4",
    # Rasters whose grid the masked output copies, and that it must be a subset of
    "GFW_REFERENCE_RASTER": os.path.join(_RASTERS, "gfw.tif"),
    "TMF_REFERENCE_RASTER": os.path.join(_RASTERS, "tmf.tif"),
}
