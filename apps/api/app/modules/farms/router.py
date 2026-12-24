from fastapi import APIRouter, File, HTTPException, Query, Request, UploadFile
from pydantic import BaseModel

from app.models.farms import (
    FarmData,
    ImportedFile,
    ImportIssue,
    InputFarmData,
    ParseRefusalResponse,
)
from app.modules.layers.reports import BUILTIN_REPORT_ID, REPORT_ID_PATTERN
from app.modules.usage.tracking import note_usage

from . import geo_import
from .helpers import generate_farms
from .validations import parse_farms_validation, validate_locale

router = APIRouter()


@router.post(
    "/parse",
    response_model=list[FarmData],
    responses={400: {"model": ParseRefusalResponse}},
)
def parse_farms(
    request: Request,
    body: list[InputFarmData],
    locale: str = Query(
        "en",
        description=(
            "Locale of text numbers and of the field labels in error messages: "
            "'es' reads 1.234,5, 'en' reads 1,234.5"
        ),
    ),
    report: str = Query(
        BUILTIN_REPORT_ID,
        pattern=REPORT_ID_PATTERN,
        description=(
            "The report type the farms are uploaded for (`GET /reports`); "
            "`eudr` by default"
        ),
    ),
) -> list[FarmData]:
    """
    Endpoint to parse farm data and generate polygon information.

    Args:
        body (list[InputFarmData]): List of unprocessed farm data. Each farm may
            carry its `origin` (the upload method and file name), echoed back as
            is and never stored
        locale (str): Locale of text numbers and of the field labels in error
            messages, either 'en' or 'es'. Defaults to 'en'
        report (str): Id of the report type the farms are validated against, in
            each farm's country. Defaults to 'eudr'

    Returns:
        list[FarmData]: List of processed farm data with polygon information

    Raises:
        HTTPException: A 400 whose `detail` is a coded refusal (`code`, `message`,
            `params`) if there is an error in:
            - Parsing farm coordinates
            - Generating polygons
            - Invalid locale format
            - Invalid number formats for the given locale
            - Invalid country codes
            - Invalid document URLs
            - A report the farm's country doesn't publish (`unknown_report`)
            - Duplicate farm IDs (if IDs are provided)

    The endpoint performs the following steps:
    1. Validates the locale and farm data inputs
    2. Parses and validates all numeric values according to the locale
    3. Validates country codes, coordinates format, and document URLs
    4. Generates polygon information based on the parsed coordinates
    5. Auto-generates IDs if needed:
       - If all farms are missing IDs, sequential numbers are assigned
       - If some farms have IDs, IDs matching the existing pattern are generated for
       those missing IDs
       - If all farms have IDs, no changes are made

    Each farm data includes:
    - Basic information such as id, producer, crop type, production details, etc.
    - Polygon type (either "polygon" or "point")
    - Polygon details including coordinates, area and other geometric properties
    """
    # Validate locale
    validate_locale(locale)

    # Validate farms
    preprocessed_farms = parse_farms_validation(body, locale, report)

    # Process farms
    farm_data = generate_farms(preprocessed_farms)

    polygons = sum(1 for farm in farm_data if farm.polygon.type == "polygon")
    # The built-in report is the absence of `report`, so a release that doesn't know
    # the field (it rejects the line) still counts every EUDR event after a rollback.
    if report != BUILTIN_REPORT_ID:
        note_usage(request, report=report)
    note_usage(
        request,
        farms=len(farm_data),
        polygons=polygons,
        points=len(farm_data) - polygons,
    )
    return farm_data


class ImportErrorResponse(BaseModel):
    """Body of a rejected import: the problem with the whole file."""

    detail: ImportIssue


@router.post(
    "/import",
    response_model=ImportedFile,
    responses={
        400: {"model": ImportErrorResponse},
        413: {"model": ImportErrorResponse},
    },
)
def import_farms(file: UploadFile = File(...)) -> ImportedFile:
    """
    Reads the farms of a geo file: GeoJSON (`.geojson`, `.json`), KML, KMZ or a
    zipped Shapefile (`.zip`, every `.shp` inside is read, so points and polygons can
    come as two Shapefiles).

    The answer has the file's `format` and its features. Each feature comes back with
    its 1-based position, its attributes (JSON values; dates as ISO strings) and its
    geometry as WKT in EPSG:4326 (`geometryType`, `farmCoordinates`), ready for
    `POST /farms/parse` with `coordinatesFormat: "WKT"`. Polygons keep their holes, and
    a MultiPolygon of several parts is one farm (one of one part is that Polygon). A
    feature that is no polygon or point comes back with `errors` instead of a
    geometry. In a KML or KMZ, `id` is the placemark's ID attribute (from its
    ExtendedData), never its XML `id`.

    A problem with the whole file (unsupported type, unreadable, larger than
    the limit, a Shapefile without `.prj`, no features...) is a 400 (413 when too
    large) whose `detail` has a stable `code`, `params` and an English `message`.
    """
    # Sync on purpose: GDAL blocks, so FastAPI runs this in its threadpool.
    content = file.file.read(geo_import.MAX_UPLOAD_BYTES + 1)
    try:
        if len(content) > geo_import.MAX_UPLOAD_BYTES:
            raise geo_import.file_too_large()
        return geo_import.import_geo_file(file.filename or "", content)
    except geo_import.GeoImportError as exc:
        raise HTTPException(
            status_code=exc.status_code, detail=exc.as_issue().model_dump()
        ) from exc
