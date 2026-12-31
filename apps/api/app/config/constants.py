from pathlib import Path


class FarmDefaults:
    """Default values used for farm data processing."""

    # Area in hectares of a point farm without one: the area TRACES assigns to it
    # (decision D6 of undp/monbo#192).
    DEFAULT_POINT_AREA_HECTARES = 4.0
    # Largest area a plot may be geolocated with as a point: a larger one must be a
    # polygon (Reg. (EU) 2023/1115, art. 2(28)).
    MAX_POINT_AREA_HECTARES = 4.0


class RequestLimits:
    """Upper bounds on one public request: safety limits far above any real farm."""

    MAX_FARMS_PER_REQUEST = 5_000
    MAX_FARM_AREA_HECTARES = 10_000
    MAX_FARM_VERTICES = 50_000
    MAX_FARM_EXTENT_KM = 50
    # Pairs of farms whose bounding boxes touch, which the overlap check compares.
    MAX_OVERLAP_CANDIDATE_PAIRS = 50_000
    MAX_LAYERS_PER_REQUEST = 100
    # About 5,000 farms of ~100 vertices.
    MAX_JSON_BODY_BYTES = 32 * 1024 * 1024
    MAX_IMPORT_FILE_MB = 20
    # Room for the multipart headers around a file at the import's own limit.
    IMPORT_MULTIPART_ALLOWANCE_BYTES = 1024 * 1024


class RasterLimits:
    """Upper bound on an admin raster upload, whose validation scans every pixel."""

    # Room for a 10 m layer of a large country; the largest real layer has ~6.7e9.
    MAX_PIXELS = 50_000_000_000


# Natural Earth 1:50m admin-0 boundaries of every country, written by
# apps/web/scripts/generate-country-bounds.py. A plain file, not LFS: module 1 must
# work without `git lfs pull`.
COUNTRY_BOUNDARIES_PATH = (
    Path(__file__).resolve().parents[1] / "data" / "country_boundaries.geojson"
)
