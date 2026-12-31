import math
from dataclasses import dataclass
from typing import Iterable, Literal

from fastapi import HTTPException
from shapely.geometry import MultiPolygon, Polygon
from shapely.geometry.base import BaseGeometry

from app.config.constants import RequestLimits
from app.helpers.GeometryCalculator import GeometryCalculator
from app.models.farms import FarmPolygonDetailData
from app.models.polygons import PointDetails, PolygonDetails
from app.utils.polygons import get_point_area_and_radius

# The radius `/farms/parse` gives a point of exactly the area limit, rounded the same
# way: a point is compared by radius so one the parse accepted is never refused.
MAX_POINT_RADIUS_METERS = get_point_area_and_radius(
    RequestLimits.MAX_FARM_AREA_HECTARES
)[1]


@dataclass(frozen=True)
class FarmLimitViolation:
    code: Literal["area_over_limit", "too_many_vertices", "extent_over_limit"]
    message: str
    params: dict[str, str | int | float]


def geometry_vertices(geometry: BaseGeometry) -> int:
    """Positions summed over every exterior and interior ring of every part."""
    if isinstance(geometry, Polygon):
        if geometry.is_empty:
            return 0
        return len(geometry.exterior.coords) + sum(
            len(ring.coords) for ring in geometry.interiors
        )
    if isinstance(geometry, MultiPolygon):
        return sum(geometry_vertices(part) for part in geometry.geoms)
    return 0 if geometry.is_empty else 1


def detail_vertices(details: PolygonDetails) -> int:
    """The same count as `geometry_vertices`, read from a request farm's parts."""
    return sum(
        len(part.exterior) + sum(len(hole) for hole in part.holes)
        for part in details.parts
    )


def geometry_extent_m(geometry: BaseGeometry) -> float:
    """The longer side of the geometry's bounding box, in meters: the raster window
    the analysis reads. The width is measured along the parallel nearest the
    equator, where the box is widest; a box over 180 degrees wide, one with a
    latitude outside [-90, 90] or one that can't be measured is infinite."""
    if geometry.is_empty:
        return 0.0
    minx, miny, maxx, maxy = geometry.bounds
    if maxx - minx > 180 or miny < -90 or maxy > 90:
        return math.inf
    lat0 = min(max(0.0, miny), maxy)
    geod = GeometryCalculator.GEOD
    width = geod.inv(minx, lat0, maxx, lat0)[2]
    height = geod.inv(minx, miny, minx, maxy)[2]
    extent = float(max(width, height))
    return extent if math.isfinite(extent) else math.inf


def farm_limit_violation(
    farm_id: str, *, area_m2: float | None, vertices: int, extent_m: float | None
) -> FarmLimitViolation | None:
    """The limit a farm breaks, if any. An invalid (-1), empty (0) or missing area
    never exceeds the cap, so it is not refused by area."""
    if vertices > RequestLimits.MAX_FARM_VERTICES:
        return FarmLimitViolation(
            code="too_many_vertices",
            message=(
                f"Farm {farm_id}: it has {vertices} vertices, over the limit of "
                f"{RequestLimits.MAX_FARM_VERTICES}"
            ),
            params={
                "farmId": farm_id,
                "maxVertices": RequestLimits.MAX_FARM_VERTICES,
            },
        )
    if extent_m is not None and (extent_m > RequestLimits.MAX_FARM_EXTENT_KM * 1_000):
        return FarmLimitViolation(
            code="extent_over_limit",
            message=(
                f"Farm {farm_id}: it spans more than "
                f"{RequestLimits.MAX_FARM_EXTENT_KM} km"
            ),
            params={
                "farmId": farm_id,
                "maxKm": RequestLimits.MAX_FARM_EXTENT_KM,
            },
        )
    if area_m2 is not None and (
        area_m2 > RequestLimits.MAX_FARM_AREA_HECTARES * 10_000
    ):
        return FarmLimitViolation(
            code="area_over_limit",
            message=(
                f"Farm {farm_id}: its area is over the limit of "
                f"{RequestLimits.MAX_FARM_AREA_HECTARES} ha"
            ),
            params={
                "farmId": farm_id,
                "maxHa": RequestLimits.MAX_FARM_AREA_HECTARES,
            },
        )
    return None


def _refuse(violation: FarmLimitViolation) -> HTTPException:
    return HTTPException(status_code=400, detail=violation.message)


def refuse_oversized_farms(
    farms: Iterable[FarmPolygonDetailData], *, include_points: bool
) -> None:
    """The second barrier for a caller that skipped `/farms/parse`: 400 for the first
    farm over the area or vertex limit. A farm whose geometry can't be built is
    skipped, so it keeps its per-farm outcome."""
    from app.utils.farms import build_farm_geometry

    for farm in farms:
        details = farm.details
        if farm.type == "point" and isinstance(details, PointDetails):
            if include_points and details.radius > MAX_POINT_RADIUS_METERS:
                raise HTTPException(
                    status_code=400,
                    detail=(
                        f"Farm {farm.id}: its area is over the limit of "
                        f"{RequestLimits.MAX_FARM_AREA_HECTARES} ha"
                    ),
                )
            continue
        if farm.type != "polygon" or not isinstance(details, PolygonDetails):
            continue
        violation = farm_limit_violation(
            farm.id,
            area_m2=None,
            vertices=detail_vertices(details),
            extent_m=None,
        )
        if violation is None:
            try:
                polygon = build_farm_geometry(farm)
            except ValueError:
                continue
            violation = farm_limit_violation(
                farm.id,
                area_m2=GeometryCalculator.calculate_polygon_area(polygon),
                vertices=0,
                extent_m=geometry_extent_m(polygon),
            )
        if violation is not None:
            raise _refuse(violation)


def refuse_oversized_geometry(geometry: BaseGeometry, label: str) -> None:
    """400 for a polygon over the vertex or area limit (a point is bounded by its
    radius elsewhere)."""
    if not isinstance(geometry, (Polygon, MultiPolygon)):
        return
    violation = farm_limit_violation(
        label, area_m2=None, vertices=geometry_vertices(geometry), extent_m=None
    )
    if violation is None:
        violation = farm_limit_violation(
            label,
            area_m2=GeometryCalculator.calculate_polygon_area(geometry),
            vertices=0,
            extent_m=geometry_extent_m(geometry),
        )
    if violation is not None:
        raise _refuse(violation)
