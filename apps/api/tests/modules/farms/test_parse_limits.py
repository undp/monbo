"""`/farms/parse` refuses a request far larger than any real upload."""

import math
from typing import Any

from fastapi.testclient import TestClient

from app.main import app
from tests.modules.farms.test_parse_refusals import farm, refusal
from tests.regression.pipeline import read_farm_rows

client = TestClient(app)


def square(side_degrees: float) -> str:
    s = side_degrees
    return f"POLYGON (({0} {0}, {s} {0}, {s} {s}, {0} {s}, {0} {0}))"


def point(area: str, farm_id: str = "P1") -> dict[str, Any]:
    return farm(
        farm_id,
        geometryType="Point",
        farmCoordinates="POINT (-75 4)",
        area=area,
    )


def circle(vertices: int) -> str:
    """A valid polygon of `vertices` positions in all (the last closes the ring)."""
    ring = [
        (
            0.01 * math.cos(2 * math.pi * i / (vertices - 1)),
            0.01 * math.sin(2 * math.pi * i / (vertices - 1)),
        )
        for i in range(vertices - 1)
    ]
    ring.append(ring[0])
    return "POLYGON ((" + ", ".join(f"{x!r} {y!r}" for x, y in ring) + "))"


def test_more_farms_than_a_request_may_carry_are_refused():
    detail = refusal([farm(f"F{i}") for i in range(5_001)])

    assert detail["code"] == "too_many_farms"
    assert detail["params"] == {"max": 5000}


def test_the_farm_limit_itself_is_accepted():
    response = client.post("/farms/parse", json=[farm(f"F{i}") for i in range(5_000)])

    assert response.status_code == 200
    assert len(response.json()) == 5_000


def test_a_polygon_over_the_area_limit_is_refused():
    detail = refusal([farm("BIG", farmCoordinates=square(0.13))])

    assert detail["code"] == "area_over_limit"
    assert detail["params"] == {"farmId": "BIG", "maxHa": 10000}


def test_a_point_over_the_area_limit_is_refused():
    detail = refusal([point("10001")])

    assert detail["code"] == "area_over_limit"
    assert detail["params"] == {"farmId": "P1", "maxHa": 10000}


def test_a_point_at_the_area_limit_is_accepted():
    response = client.post("/farms/parse", json=[point("10000")])

    assert response.status_code == 200
    assert response.json()[0]["polygon"]["area"] == 100_000_000


def two_squares(gap_degrees: float) -> str:
    """Two squares of about 1 ha, `gap_degrees` of longitude apart."""
    a, b = 0.0009, gap_degrees
    return (
        f"MULTIPOLYGON ((({0} {0}, {a} {0}, {a} {a}, {0} {a}, {0} {0})), "
        f"(({b} {0}, {b + a} {0}, {b + a} {a}, {b} {a}, {b} {0})))"
    )


def test_a_farm_of_two_small_parts_far_apart_is_refused_by_its_extent():
    detail = refusal(
        [
            farm(
                "FAR",
                geometryType="MultiPolygon",
                farmCoordinates=two_squares(0.72),
            )
        ]
    )

    assert detail["code"] == "extent_over_limit"
    assert detail["params"] == {"farmId": "FAR", "maxKm": 50}


def test_a_long_thin_polygon_within_the_extent_is_accepted():
    strip = "POLYGON ((0 0, 0.36 0, 0.36 0.0045, 0 0.0045, 0 0))"

    response = client.post("/farms/parse", json=[farm("STRIP", farmCoordinates=strip)])

    assert response.status_code == 200
    assert response.json()[0]["polygon"]["area"] < 10_000 * 10_000


def test_a_polygon_with_too_many_vertices_is_refused():
    detail = refusal([farm("DENSE", farmCoordinates=circle(50_001))])

    assert detail["code"] == "too_many_vertices"
    assert detail["params"] == {"farmId": "DENSE", "maxVertices": 50000}


def test_a_polygon_at_the_vertex_limit_is_accepted():
    response = client.post(
        "/farms/parse", json=[farm("DENSE", farmCoordinates=circle(50_000))]
    )

    assert response.status_code == 200


def test_an_oversized_self_crossing_polygon_is_not_refused_by_area():
    bowtie = "POLYGON ((0 0, 0.3 0.3, 0.3 0, 0 0.3, 0 0))"

    response = client.post(
        "/farms/parse", json=[farm("BOWTIE", farmCoordinates=bowtie)]
    )

    assert response.status_code == 200
    assert response.json()[0]["polygon"]["area"] == -1


def test_the_regression_farms_are_accepted():
    rows = read_farm_rows()

    response = client.post("/farms/parse?locale=es", json=rows)

    assert response.status_code == 200, response.text
    assert len(response.json()) == len(rows)
