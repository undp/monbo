from datetime import date
from typing import Annotated, Any, Literal, Optional

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictFloat,
    StrictInt,
    StrictStr,
)
from shapely.geometry import MultiPolygon, Point, Polygon

from .polygons import PointDetails, PolygonDetails


class PointSummary(BaseModel):
    """A farm given as a point: always a center, a radius and the area they cover."""

    # `areaEstimated` has a default but is always sent: required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    type: Literal["point"]
    details: PointDetails
    area: float
    # True when the row had no area (or zero) and `area` is the default point area
    areaEstimated: bool = False


class PolygonShapeSummary(BaseModel):
    """A farm given as a polygon; details and area are null when the geometry is
    empty."""

    type: Literal["polygon"]
    details: PolygonDetails | None
    area: float | None


# A farm's geometry, discriminated by `type` so clients get the exact shape of each
# kind (the generated frontend types rely on it).
PolygonSummary = Annotated[
    PointSummary | PolygonShapeSummary, Field(discriminator="type")
]


class Document(BaseModel):
    name: str
    url: str


class FarmOrigin(BaseModel):
    """How a farm reached the upload: the method and its file. The API only echoes it
    back in `FarmData`; it is never stored nor written to the usage events."""

    # Responses always include defaulted fields: mark them required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    method: Literal["excel", "geoFile", "geoFileWithExcel", "manual"]
    # The geo file's name when an Excel is joined to it; null for a manual farm
    fileName: Optional[str] = Field(default=None, max_length=255)


class ProductionPeriod(BaseModel):
    """The days a farm produced in; a single date has `start == end`."""

    start: date
    end: date


class FarmData(BaseModel):
    # Responses always include defaulted fields: mark them required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    id: str
    producer: str
    producerId: str
    # The four production fields are null when the farm has none or the country
    # turned them off; they stay required in the OpenAPI.
    cropType: str | None
    productionPeriod: ProductionPeriod | None
    production: float | None
    productionQuantityUnit: str | None
    country: str
    region: Optional[str] = None
    association: Optional[str] = None
    documents: list[Document]
    polygon: PolygonSummary
    # As sent to /farms/parse; null when the client sent none
    origin: Optional[FarmOrigin] = None
    # Custom fields by key: only the non-empty values of the country's enabled ones
    attributes: dict[str, str | float] = Field(default_factory=dict)


class InputFarmData(BaseModel):
    id: Optional[str | int] = None
    producerName: str
    productionDate: Optional[str] = None
    productionDateEnd: Optional[str] = None
    productionQuantity: int | float | str | None = None
    productionQuantityUnit: Optional[str] = None
    country: str
    region: Optional[str] = None
    coordinatesFormat: Literal["WKT", "GeoJSON"]
    # "Polygon" and "MultiPolygon" are interchangeable: the coordinates tell which
    geometryType: Literal["Point", "Polygon", "MultiPolygon"]
    farmCoordinates: str
    cropType: Optional[str] = None
    association: Optional[str] = None
    area: Optional[int | float | str] = None
    documents: list[Document]
    origin: Optional[FarmOrigin] = None
    # Custom fields by key, as the country's `GET /fields` names them. Strict members
    # so a JSON `true` is not read as 1.
    attributes: Optional[dict[str, StrictStr | StrictInt | StrictFloat | None]] = None


class PreProcessedFarmData(BaseModel):
    id: str
    producerName: str
    productionPeriod: ProductionPeriod | None
    productionQuantity: float | None
    productionQuantityUnit: str | None
    country: str
    region: Optional[str] = None
    coordinatesFormat: Literal["WKT", "GeoJSON"]
    geometryType: Literal["Point", "Polygon", "MultiPolygon"]
    # The parsed coordinates: a point, or a polygon or multipolygon with its holes
    farmCoordinates: Point | Polygon | MultiPolygon
    cropType: str | None
    association: Optional[str] = None
    area: float
    # True when the row had no area (or zero) and `area` is the default point area
    areaEstimated: bool
    documents: list[Document]
    origin: Optional[FarmOrigin] = None
    attributes: dict[str, str | float]

    model_config = {"arbitrary_types_allowed": True}


class FarmPolygonDetailData(BaseModel):
    id: str
    type: Literal["polygon", "point"]
    details: PolygonDetails | PointDetails | None


class FarmPolygonDetailDataWithPolygon(FarmPolygonDetailData):
    polygon: Polygon | MultiPolygon

    model_config = {"arbitrary_types_allowed": True}


class ImportIssue(BaseModel):
    """A problem with an imported geo file or one of its features. The web
    translates it by `code` (with `params`); `message` is the English fallback."""

    # Responses always include defaulted fields: mark them required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    code: str
    message: str
    params: dict[str, Any] = Field(default_factory=dict)


ParseRefusalCode = Literal[
    "invalid_locale",
    "duplicate_ids",
    "too_many_farms_without_id",
    "invalid_production_date",
    "invalid_production_date_end",
    "production_end_before_start",
    "invalid_production_quantity",
    "invalid_area",
    "area_out_of_range",
    "production_quantity_out_of_range",
    "invalid_country",
    "open_ring",
    "coordinates_out_of_range",
    "geometry_type_mismatch",
    "invalid_coordinates",
    "invalid_document_url",
    "field_required",
    "field_invalid_number",
    "field_invalid_date",
    "field_invalid_link",
    "field_invalid_text",
    "field_too_long",
    "too_many_attributes",
    "unknown_attribute",
    "unknown_report",
    "polygon_generation_error",
    "too_many_farms",
    "area_over_limit",
    "too_many_vertices",
    "extent_over_limit",
]


class ParseRefusal(BaseModel):
    """Why `/farms/parse` refused a batch. The web translates it by `code` (with
    `params`); `message` is the English fallback."""

    # Responses always include defaulted fields: mark them required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    code: ParseRefusalCode
    message: str
    params: dict[str, str | int | float] = Field(default_factory=dict)


class ParseRefusalResponse(BaseModel):
    """Body of a refused parse: the first problem of the batch."""

    detail: ParseRefusal


class ImportedFeature(BaseModel):
    """One feature of an imported geo file, with its geometry as WKT so it can be
    sent unchanged to `/farms/parse`. Geometry fields are null when the feature has
    errors."""

    # Responses always include defaulted fields: mark them required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    position: int = Field(description="1-based position of the feature in the file")
    properties: dict[str, str | int | float | bool | None]
    geometryType: Literal["Point", "Polygon", "MultiPolygon"] | None = None
    farmCoordinates: str | None = Field(
        default=None, description="The geometry as WKT, in EPSG:4326"
    )
    errors: list[ImportIssue] = Field(default_factory=list)


class ImportedFile(BaseModel):
    """An imported geo file: its format and its features, in file order."""

    format: Literal["geojson", "kml", "kmz", "shapefile"] = Field(
        description="In a KML or KMZ, a placemark's name is the farm's ID when it has "
        "no ID attribute"
    )
    features: list[ImportedFeature]
