from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.farms import FarmPolygonDetailData, FarmPolygonDetailDataWithPolygon
from app.models.maps import CountryCode
from app.models.polygons import Coordinates, PolygonPart


class FarmToValidate(FarmPolygonDetailData):
    # The declared country of production; without it the farm's location isn't checked
    country: CountryCode | None = None


class FarmToValidateWithPolygon(FarmPolygonDetailDataWithPolygon):
    country: str | None = None


class OverlapData(BaseModel):
    area: float
    center: Coordinates
    # The overlapping area, with its holes, shaped like a farm's parts
    parts: list[PolygonPart]
    percentage: float
    criticality: Literal["HIGH", "MEDIUM"]


class InvalidGeometryInconsistencyData(BaseModel):
    reason: str


class PolygonWithHolesInconsistencyData(BaseModel):
    holes: int


class OverlapInconsistency(BaseModel):
    type: Literal["overlap"]
    farmIds: list[str]
    data: OverlapData


class InvalidGeometryInconsistency(BaseModel):
    type: Literal["invalid_geometry"]
    farmIds: list[str]
    data: InvalidGeometryInconsistencyData


class EmptyPolygonInconsistency(BaseModel):
    type: Literal["empty_polygon"]
    farmIds: list[str]
    data: None


class PolygonWithHolesInconsistency(BaseModel):
    type: Literal["polygon_with_holes"]
    farmIds: list[str]
    data: PolygonWithHolesInconsistencyData


class PointAreaOverLimitData(BaseModel):
    areaHectares: float
    maxAreaHectares: float


class PointAreaOverLimitInconsistency(BaseModel):
    type: Literal["point_area_over_limit"]
    farmIds: list[str]
    data: PointAreaOverLimitData


# Discriminated on `type`, so the generated frontend type narrows `data` by kind.
PolygonInconsistency = Annotated[
    OverlapInconsistency
    | InvalidGeometryInconsistency
    | EmptyPolygonInconsistency
    | PolygonWithHolesInconsistency
    | PointAreaOverLimitInconsistency,
    Field(discriminator="type"),
]


class PolygonError(BaseModel):
    id: str
    error: str


class FarmResult(BaseModel):
    farmId: str
    status: Literal["VALID", "VALID_MANUALLY", "NOT_VALID"]


class OutsideDeclaredCountryAlert(BaseModel):
    type: Literal["outside_declared_country"]
    farmId: str
    declaredCountry: str
    # The country holding most of the farm; null when no country holds any of it
    detectedCountry: str | None


class CrossesBorderAlert(BaseModel):
    type: Literal["crosses_border"]
    farmId: str
    declaredCountry: str
    # The other countries the farm reaches, the one holding most of it first
    otherCountries: list[str]


# An alert only: it never changes a farm's status, so it is not an inconsistency.
CountryAlert = Annotated[
    OutsideDeclaredCountryAlert | CrossesBorderAlert,
    Field(discriminator="type"),
]


class PolygonInconsistenciesResponse(BaseModel):
    farmResults: list[FarmResult]
    inconsistencies: list[PolygonInconsistency]
    countryAlerts: list[CountryAlert]


ValidationRefusalCode = Literal["too_many_overlaps"]


class ValidationRefusal(BaseModel):
    """Why `/polygons_validation/validate` refused the farms. The web translates it
    by `code` (with `params`); `message` is the English fallback."""

    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    code: ValidationRefusalCode
    message: str
    params: dict[str, int] = Field(default_factory=dict)


class ValidationRefusalResponse(BaseModel):
    """Body of a refused validation: a coded refusal, or the reason as text."""

    detail: ValidationRefusal | str
