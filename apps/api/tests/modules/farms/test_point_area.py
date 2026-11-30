"""`/farms/parse` says whether a point's area is the API's default, so the web
can tell a defaulted 1 ha from a measured one."""

import json
from typing import Any

from fastapi.testclient import TestClient

from app import openapi
from app.main import app

client = TestClient(app)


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
    return farm("Point", "POINT (-75 4)", **extra)


def parse_polygon(body: dict[str, Any]) -> dict[str, Any]:
    response = client.post("/farms/parse?locale=en", json=[body])
    assert response.status_code == 200
    polygon: dict[str, Any] = response.json()[0]["polygon"]
    return polygon


def test_a_point_without_area_is_estimated():
    polygon = parse_polygon(point())
    assert polygon["areaEstimated"] is True
    assert polygon["area"] == 10000.0


def test_a_point_with_an_empty_area_is_estimated():
    assert parse_polygon(point(area=""))["areaEstimated"] is True


def test_a_point_with_an_area_is_not_estimated():
    polygon = parse_polygon(point(area="2"))
    assert polygon["areaEstimated"] is False
    assert polygon["area"] == 20000.0


def test_a_polygon_summary_has_no_estimated_flag():
    polygon = parse_polygon(
        farm("Polygon", "POLYGON ((-75 4, -75 4.001, -74.999 4.001, -75 4))")
    )
    assert "areaEstimated" not in polygon


def test_the_estimated_flag_is_required_boolean_in_the_openapi():
    schema = json.loads(openapi.render())["components"]["schemas"]["PointSummary"]
    assert "areaEstimated" in schema["required"]
    assert schema["properties"]["areaEstimated"]["type"] == "boolean"
