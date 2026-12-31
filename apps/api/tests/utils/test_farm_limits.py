import math

import pytest
from shapely.geometry import MultiPolygon, Point, Polygon, box

from app.config.constants import RequestLimits
from app.models.polygons import Coordinates, PolygonDetails, PolygonPart
from app.utils.farm_limits import (
    MAX_POINT_RADIUS_METERS,
    detail_vertices,
    farm_limit_violation,
    geometry_extent_m,
    geometry_vertices,
)
from app.utils.polygons import get_point_area_and_radius

MAX_AREA_M2 = RequestLimits.MAX_FARM_AREA_HECTARES * 10_000
MAX_EXTENT_M = RequestLimits.MAX_FARM_EXTENT_KM * 1_000

OUTER = [(0, 0), (4, 0), (4, 4), (0, 4), (0, 0)]
HOLE = [(1, 1), (1, 2), (2, 2), (2, 1), (1, 1)]
OTHER = [(10, 10), (11, 10), (11, 11), (10, 10)]


def coordinates(ring):
    return [Coordinates(lng=x, lat=y) for x, y in ring]


def test_vertices_of_a_polygon_with_a_hole_and_of_a_multipolygon():
    with_hole = Polygon(OUTER, [HOLE])
    two_parts = MultiPolygon([with_hole, Polygon(OTHER)])

    assert geometry_vertices(with_hole) == 10
    assert geometry_vertices(two_parts) == 14


def test_the_vertices_of_a_request_farm_match_its_geometry():
    details = PolygonDetails(
        center=Coordinates(lng=0, lat=0),
        parts=[
            PolygonPart(exterior=coordinates(OUTER), holes=[coordinates(HOLE)]),
            PolygonPart(exterior=coordinates(OTHER), holes=[]),
        ],
    )

    assert detail_vertices(details) == 14


def test_the_vertices_of_a_point_and_of_an_empty_polygon():
    assert geometry_vertices(Point(1, 2)) == 1
    assert geometry_vertices(Polygon()) == 0


def test_an_area_just_over_the_limit_is_refused():
    violation = farm_limit_violation(
        "F1", area_m2=MAX_AREA_M2 + 1, vertices=4, extent_m=None
    )

    assert violation is not None
    assert violation.code == "area_over_limit"
    assert violation.params == {"farmId": "F1", "maxHa": 10_000}


@pytest.mark.parametrize("area_m2", [MAX_AREA_M2, -1, 0, None])
def test_an_area_at_the_limit_or_unmeasurable_is_not_refused(area_m2):
    assert (
        farm_limit_violation("F1", area_m2=area_m2, vertices=4, extent_m=None) is None
    )


def test_vertices_over_the_limit_are_refused_before_the_area():
    violation = farm_limit_violation(
        "F1",
        area_m2=MAX_AREA_M2 * 2,
        vertices=RequestLimits.MAX_FARM_VERTICES + 1,
        extent_m=MAX_EXTENT_M * 2,
    )

    assert violation is not None
    assert violation.code == "too_many_vertices"
    assert violation.params == {"farmId": "F1", "maxVertices": 50_000}


def test_vertices_at_the_limit_are_not_refused():
    assert (
        farm_limit_violation(
            "F1",
            area_m2=None,
            vertices=RequestLimits.MAX_FARM_VERTICES,
            extent_m=None,
        )
        is None
    )


def test_the_point_radius_limit_is_the_one_parse_gives_a_point_of_the_limit():
    assert MAX_POINT_RADIUS_METERS == get_point_area_and_radius(10_000)[1]


def test_an_extent_just_over_the_limit_is_refused_before_the_area():
    violation = farm_limit_violation(
        "F1", area_m2=MAX_AREA_M2 * 2, vertices=4, extent_m=MAX_EXTENT_M + 1
    )

    assert violation is not None
    assert violation.code == "extent_over_limit"
    assert violation.params == {"farmId": "F1", "maxKm": 50}


@pytest.mark.parametrize("extent_m", [MAX_EXTENT_M, 0, None])
def test_an_extent_at_the_limit_or_unmeasured_is_not_refused(extent_m):
    assert (
        farm_limit_violation("F1", area_m2=None, vertices=4, extent_m=extent_m) is None
    )


def test_an_infinite_extent_is_refused():
    violation = farm_limit_violation("F1", area_m2=None, vertices=4, extent_m=math.inf)

    assert violation is not None
    assert violation.code == "extent_over_limit"


def test_the_extent_of_a_square_of_10_km_is_10_km():
    assert geometry_extent_m(box(0, 0, 0.0899, 0.0899)) == pytest.approx(
        10_000, rel=0.01
    )


def test_two_small_squares_80_km_apart_span_80_km():
    far_apart = MultiPolygon([box(0, 0, 0.0009, 0.0009), box(0.72, 0, 0.7209, 0.0009)])

    assert geometry_extent_m(far_apart) == pytest.approx(80_000, rel=0.01)
    assert geometry_extent_m(far_apart) > MAX_EXTENT_M


def test_a_square_across_the_equator_is_measured_on_the_equator():
    assert geometry_extent_m(box(0, -0.045, 0.0899, 0.045)) == pytest.approx(
        10_000, rel=0.01
    )


def test_the_extent_is_the_longer_side():
    assert geometry_extent_m(box(0, 0, 0.0899, 0.45)) == pytest.approx(50_000, rel=0.01)


def test_a_box_over_180_degrees_wide_is_infinite():
    assert geometry_extent_m(box(-100, 0, 81, 1)) == math.inf


@pytest.mark.parametrize("latitudes", [(0, 200), (-200, 0), (-91, 1), (1, 90.5)])
def test_a_latitude_out_of_range_has_an_infinite_extent(latitudes):
    assert geometry_extent_m(box(0, latitudes[0], 0.05, latitudes[1])) == math.inf


def test_a_latitude_out_of_range_is_refused_by_extent():
    extent_m = geometry_extent_m(box(0, 0, 0.05, 200))
    violation = farm_limit_violation("F1", area_m2=-1, vertices=4, extent_m=extent_m)

    assert violation is not None
    assert violation.code == "extent_over_limit"


def test_an_empty_geometry_has_no_extent():
    assert geometry_extent_m(Polygon()) == 0
