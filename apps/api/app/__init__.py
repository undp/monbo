# Importing any `app` module runs this first, so GDAL is restricted before pyogrio,
# geopandas or rasterio register their drivers.
from app.config import gdal as _gdal  # noqa: F401
