import pytest
from shapely.geometry import MultiPolygon, Point, Polygon

from app.config.constants import RequestLimits
from app.models.polygons import Coordinates, PolygonDetails, PolygonPart
from app.utils.farm_limits import (
    MAX_POINT_RADIUS_METERS,
    detail_vertices,
    farm_limit_violation,
    geometry_vertices,
)
from app.utils.polygons import get_point_area_and_radius

MAX_AREA_M2 = RequestLimits.MAX_FARM_AREA_HECTARES * 10_000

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
    violation = farm_limit_violation("F1", area_m2=MAX_AREA_M2 + 1, vertices=4)

    assert violation is not None
    assert violation.code == "area_over_limit"
    assert violation.params == {"farmId": "F1", "maxHa": 10_000}


@pytest.mark.parametrize("area_m2", [MAX_AREA_M2, -1, 0, None])
def test_an_area_at_the_limit_or_unmeasurable_is_not_refused(area_m2):
    assert farm_limit_violation("F1", area_m2=area_m2, vertices=4) is None


def test_vertices_over_the_limit_are_refused_before_the_area():
    violation = farm_limit_violation(
        "F1", area_m2=MAX_AREA_M2 * 2, vertices=RequestLimits.MAX_FARM_VERTICES + 1
    )

    assert violation is not None
    assert violation.code == "too_many_vertices"
    assert violation.params == {"farmId": "F1", "maxVertices": 50_000}


def test_vertices_at_the_limit_are_not_refused():
    assert (
        farm_limit_violation(
            "F1", area_m2=None, vertices=RequestLimits.MAX_FARM_VERTICES
        )
        is None
    )


def test_the_point_radius_limit_is_the_one_parse_gives_a_point_of_the_limit():
    assert MAX_POINT_RADIUS_METERS == get_point_area_and_radius(10_000)[1]
