"""A point without an area is analysed as 4 ha, and `/farms/parse` says so with
`areaEstimated`, so the web can tell a defaulted area from a declared one."""

import json
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app import openapi
from app.main import app

client = TestClient(app)

POINT = "POINT (-75 4)"
POLYGON = "POLYGON ((-75 4, -75 4.001, -74.999 4.001, -75 4))"


def farm(geometry_type: str, coordinates: str, **extra: Any) -> dict[str, Any]:
    return {
        "id": "F1",
        "producerName": "Ana",
        "productionDate": "2024-01-01",
        "productionQuantity": 10,
        "productionQuantityUnit": "kg",
        "country": "CO",
        "coordinatesFormat": "WKT",
        "geometryType": geometry_type,
        "farmCoordinates": coordinates,
        "cropType": "cacao",
        "documents": [],
        **extra,
    }


def point(**extra: Any) -> dict[str, Any]:
    return farm("Point", POINT, **extra)


def parse_polygon(body: dict[str, Any], locale: str = "en") -> dict[str, Any]:
    response = client.post(f"/farms/parse?locale={locale}", json=[body])
    assert response.status_code == 200
    polygon: dict[str, Any] = response.json()[0]["polygon"]
    return polygon


def test_point_without_area_is_estimated_as_4_ha() -> None:
    polygon = parse_polygon(point())

    assert polygon["area"] == 40000.0
    assert polygon["details"]["radius"] == 112.84
    assert polygon["areaEstimated"] is True


@pytest.mark.parametrize("area", [None, "", 0, "0", "0,0"])
def test_point_with_blank_or_zero_area_is_estimated_as_4_ha(area: Any) -> None:
    polygon = parse_polygon(point(area=area), locale="es")

    assert polygon["area"] == 40000.0
    assert polygon["details"]["radius"] == 112.84
    assert polygon["areaEstimated"] is True


def test_point_with_declared_area_keeps_it() -> None:
    polygon = parse_polygon(point(area=2.5))

    assert polygon["area"] == 25000.0
    assert polygon["areaEstimated"] is False


def test_point_with_declared_area_as_string_keeps_it() -> None:
    polygon = parse_polygon(point(area="2"))

    assert polygon["area"] == 20000.0
    assert polygon["areaEstimated"] is False


def test_polygon_has_no_estimated_area_flag() -> None:
    polygon = parse_polygon(farm("Polygon", POLYGON, area=0))

    assert "areaEstimated" not in polygon


def test_the_estimated_flag_is_required_boolean_in_the_openapi() -> None:
    schema = json.loads(openapi.render())["components"]["schemas"]["PointSummary"]

    assert "areaEstimated" in schema["required"]
    assert schema["properties"]["areaEstimated"]["type"] == "boolean"
    assert "areaAssumed" not in schema["properties"]
