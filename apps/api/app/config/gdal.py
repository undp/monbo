"""Restricts the geospatial reader to the formats the app uses, once, at start-up.

GeoJSON, KML, KMZ, zipped Shapefile and GeoTIFF are the only formats read, so the
drivers and virtual file systems the app does not need are not registered.

The mechanism is the `GDAL_SKIP` and `OGR_SKIP` environment variables, which GDAL
reads when it registers its drivers: this module must be imported before `pyogrio`,
`geopandas` or `rasterio`. The virtual file systems that cannot be unregistered are
limited through `CPL_VSIL_CURL_ALLOWED_EXTENSIONS`.
"""

import os

RASTER_DRIVERS_OFF = ("VRT",)
VECTOR_DRIVERS_OFF = (
    "OGR_VRT",
    "GDALG",
    "HTTP",
    "WFS",
    "OAPIF",
    "OGCAPI",
    "NGW",
    "Elasticsearch",
    "AmigoCloud",
    "Carto",
    "EEDA",
    "CSW",
    "PLSCENES",
    "GPSBabel",
    "AIVector",
)
NO_REMOTE_EXTENSION = ".monbo-no-remote-files"


def _skip(variable: str, drivers: tuple[str, ...]) -> None:
    current = os.environ.get(variable, "").replace(",", " ").split()
    os.environ[variable] = ",".join(dict.fromkeys([*current, *drivers]))


def restrict_gdal() -> None:
    _skip("GDAL_SKIP", RASTER_DRIVERS_OFF)
    _skip("OGR_SKIP", VECTOR_DRIVERS_OFF)
    os.environ["CPL_VSIL_CURL_ALLOWED_EXTENSIONS"] = NO_REMOTE_EXTENSION


restrict_gdal()
