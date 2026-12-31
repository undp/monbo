import json
import math
from typing import Literal

import numpy as np
import shapely
from shapely import wkt
from shapely.geometry import MultiPolygon, Polygon
from shapely.geometry import Point as ShapelyPoint
from shapely.geometry.base import BaseGeometry

from app.config.logger import logger
from app.helpers.GeometryCalculator import GeometryCalculator
from app.models.farms import (
    FarmData,
    FarmPolygonDetailData,
    PointSummary,
    PolygonShapeSummary,
    PreProcessedFarmData,
)
from app.models.polygons import Coordinates, PointDetails, PolygonDetails
from app.utils.farm_limits import (
    farm_limit_violation,
    geometry_extent_m,
    geometry_vertices,
)
from app.utils.polygons import (
    FarmGeometry,
    farm_center,
    generate_polygon,
    geometry_to_parts,
    get_point_area_and_radius,
    parts_to_geometry,
)
from app.utils.refusals import refuse

GeometryType = Literal["Point", "Polygon", "MultiPolygon"]


CoordinatesReason = Literal[
    "open_ring",
    "coordinates_out_of_range",
    "geometry_type_mismatch",
    "invalid_coordinates",
]


class CoordinatesError(ValueError):
    """Farm coordinates that can't be used, with the reason and what the user needs
    to fix them. The message is the English text of the problem."""

    def __init__(
        self,
        reason: CoordinatesReason,
        message: str,
        params: dict[str, str | float] | None = None,
    ) -> None:
        super().__init__(message)
        self.reason: CoordinatesReason = reason
        self.params: dict[str, str | float] = params or {}


def _echo(value: float) -> str | float:
    return value if math.isfinite(value) else str(value)


class FarmDetailsMismatchError(ValueError):
    """A farm's `type` and `details` disagree: a malformed request, not a bad
    geometry."""


def build_farm_geometry(farm: FarmPolygonDetailData) -> FarmGeometry:
    """
    The Shapely geometry of a farm as the web sends it back: its parts with their
    holes for a polygon, or the circle of its radius for a point. ``type`` and
    ``details`` are independent, client-controlled fields (not a discriminated
    union), so a mismatch between them is rejected instead of being asserted or
    silently coerced.

    Raises:
        FarmDetailsMismatchError: If ``details`` doesn't match ``type``.
        ValueError: If the geometry can't be built (a ring of 1 or 2 vertices).
    """
    details = farm.details
    if farm.type == "polygon" and isinstance(details, PolygonDetails):
        return parts_to_geometry(details.parts)
    if farm.type == "point" and isinstance(details, PointDetails):
        return generate_polygon([details.center], details.radius)
    raise FarmDetailsMismatchError(f"Details do not match farm type '{farm.type}'")


def parse_farm_coordinates_string(
    coordinates_format: str,
    geometry_type: GeometryType,
    farm_coordinates: str,
) -> ShapelyPoint | Polygon | MultiPolygon:
    """
    Parses a farm's coordinates, in WKT or as a GeoJSON coordinates array, into a
    2D Shapely geometry: a Point, or a Polygon or MultiPolygon with its holes.

    The geometry's type comes from the coordinates (the WKT keyword, or the GeoJSON
    array's depth). ``geometry_type`` only has to agree on point vs polygon:
    "Polygon" and "MultiPolygon" are interchangeable, so a farm of several parts
    declared as "Polygon" is accepted.

    Examples:
        parse_farm_coordinates_string("WKT", "Point", "POINT (1.0 2.0)")
        # Point(1, 2)
        parse_farm_coordinates_string("GeoJSON", "Point", "[1.0, 2.0]")
        # Point(1, 2)
        parse_farm_coordinates_string(
            "GeoJSON", "Polygon", "[[[0, 0], [1, 0], [1, 1], [0, 0]], [[...hole]]]"
        )
        # Polygon with one hole

    Raises:
        CoordinatesError (a ValueError): If the coordinates are empty, can't be
            parsed, aren't a point, polygon or multipolygon, or disagree with
            ``geometry_type``; its ``reason`` says which.
    """
    if not farm_coordinates.strip():
        raise CoordinatesError(
            "invalid_coordinates", "Farm coordinates cannot be empty"
        )

    try:
        geometry: BaseGeometry
        if coordinates_format == "WKT":
            geometry = wkt.loads(farm_coordinates)
        elif coordinates_format == "GeoJSON":
            geometry = _parse_geojson_coordinates(farm_coordinates)
        else:
            raise ValueError(f"Unsupported coordinates format: {coordinates_format}")
        geometry = _check_geometry_type(geometry_type, geometry)
        _check_coordinates_in_range(geometry)
        return geometry
    except CoordinatesError as e:
        raise CoordinatesError(
            e.reason, f"Error parsing coordinates: {e}", e.params
        ) from e
    except Exception as e:
        reason: CoordinatesReason = (
            "open_ring" if "closed linestring" in str(e) else "invalid_coordinates"
        )
        raise CoordinatesError(reason, f"Error parsing coordinates: {e}") from e


def _check_geometry_type(
    geometry_type: GeometryType, geometry: BaseGeometry
) -> ShapelyPoint | Polygon | MultiPolygon:
    if not isinstance(geometry, (ShapelyPoint, Polygon, MultiPolygon)):
        raise ValueError(f"Unsupported geometry type: {geometry.geom_type}")
    if isinstance(geometry, ShapelyPoint) != (geometry_type == "Point"):
        raise CoordinatesError(
            "geometry_type_mismatch",
            f"Inconsistent geometry type '{geometry_type}' and "
            f"{geometry.geom_type} coordinates",
            {"declared": geometry_type, "actual": geometry.geom_type},
        )
    return shapely.force_2d(geometry)


def _check_coordinates_in_range(geometry: BaseGeometry) -> None:
    """
    Every vertex must be a WGS84 position in degrees. Shapely accepts any number,
    but a farm beyond the poles has no geodesic area (NaN), and would be uploaded
    with a null area and validated as if it were fine.
    """
    coordinates = shapely.get_coordinates(geometry)
    lng, lat = coordinates[:, 0], coordinates[:, 1]
    # Written so that a NaN coordinate counts as outside
    outside = ~((np.abs(lng) <= 180) & (np.abs(lat) <= 90))
    if outside.any():
        bad_lng, bad_lat = coordinates[outside][0]
        raise CoordinatesError(
            "coordinates_out_of_range",
            "Coordinates must be WGS84 degrees, longitude from -180 to 180 and "
            f"latitude from -90 to 90: got longitude {bad_lng}, latitude {bad_lat}",
            {"lng": _echo(float(bad_lng)), "lat": _echo(float(bad_lat))},
        )


def _parse_geojson_coordinates(
    farm_coordinates: str,
) -> ShapelyPoint | Polygon | MultiPolygon:
    """
    A GeoJSON coordinates array, by its depth: ``[lng, lat]`` is a Point,
    ``[ring, ...]`` a Polygon (its first ring the exterior, the rest holes) and
    ``[polygon, ...]`` a MultiPolygon.
    """
    try:
        coordinates = json.loads(farm_coordinates)
    except json.JSONDecodeError as e:
        raise ValueError(f"Invalid GeoJSON coordinates: {e}") from e

    depth = _nesting_depth(coordinates)
    if depth == 1:
        return ShapelyPoint(_position(coordinates))
    if depth == 3:
        return _geojson_polygon(coordinates)
    if depth == 4:
        return MultiPolygon([_geojson_polygon(polygon) for polygon in coordinates])
    raise ValueError(
        "GeoJSON coordinates must be a Point, Polygon or MultiPolygon array"
    )


def _nesting_depth(value: object) -> int:
    depth = 0
    while isinstance(value, list):
        if not value:
            raise ValueError("GeoJSON coordinates contain an empty array")
        depth += 1
        value = value[0]
    return depth


def _position(value: object) -> tuple[float, float]:
    if not isinstance(value, list) or len(value) != 2:
        raise ValueError("Each coordinate must be an array with exactly 2 elements")
    lng, lat = value
    return float(lng), float(lat)


def _geojson_polygon(rings: object) -> Polygon:
    if not isinstance(rings, list) or len(rings) == 0:
        raise ValueError("A GeoJSON polygon must be an array of linear rings")
    parsed = []
    for ring in rings:
        if not isinstance(ring, list):
            raise ValueError("Each ring in a GeoJSON polygon must be an array")
        positions = [_position(coordinate) for coordinate in ring]
        if positions and positions[0] != positions[-1]:
            raise CoordinatesError(
                "open_ring",
                "A GeoJSON linear ring must be closed: "
                "its last position must equal its first",
            )
        parsed.append(positions)
    exterior, *holes = parsed
    return Polygon(exterior, holes)


def parse_base_information(farm: PreProcessedFarmData) -> FarmData:
    """
    Parses the base information of a farm and generates polygon details.

    Args:
        farm (PreProcessedFarmData): The unprocessed farm data containing farm details
        and its parsed geometry.

    Returns:
        FarmData: A FarmData object containing the parsed base information and polygon
                details. The polygon field will contain type, details
                (center and parts, or center and radius) and area.

    Raises:
        HTTPException: If there is an error generating the polygon. Returns a 400
                      with the coded refusal `polygon_generation_error`.
    """
    summary: PointSummary | PolygonShapeSummary
    try:
        geometry = farm.farmCoordinates
        if isinstance(geometry, ShapelyPoint):
            area, radius = get_point_area_and_radius(float(farm.area))
            summary = PointSummary(
                type="point",
                details=PointDetails(
                    center=Coordinates(lng=geometry.x, lat=geometry.y),
                    radius=radius,
                ),
                area=area,
                areaEstimated=farm.areaEstimated,
            )
        else:
            details = None
            polygon_area = None
            if not geometry.is_empty:
                details = PolygonDetails(
                    center=farm_center(geometry),
                    parts=geometry_to_parts(geometry),
                )
                polygon_area = GeometryCalculator.calculate_polygon_area(geometry)
            summary = PolygonShapeSummary(
                type="polygon", details=details, area=polygon_area
            )

    except Exception as e:
        logger.warning("Polygon generation failed: %s", type(e).__name__)
        raise refuse(
            "polygon_generation_error",
            f"Farm {farm.id}: the polygon could not be generated: {e}",
            farmId=farm.id,
        ) from e

    violation = farm_limit_violation(
        farm.id,
        area_m2=summary.area,
        vertices=geometry_vertices(geometry),
        extent_m=(
            None
            if isinstance(geometry, ShapelyPoint) or geometry.is_empty
            else geometry_extent_m(geometry)
        ),
    )
    if violation is not None:
        raise refuse(violation.code, violation.message, **violation.params)

    return FarmData(
        id=farm.id,
        producer=farm.producerName,
        producerId="",
        cropType=farm.cropType,
        productionPeriod=farm.productionPeriod,
        production=farm.productionQuantity,
        productionQuantityUnit=farm.productionQuantityUnit,
        country=farm.country,
        region=farm.region,
        association=farm.association,
        documents=farm.documents,
        polygon=summary,
        origin=farm.origin,
        attributes=farm.attributes,
    )
