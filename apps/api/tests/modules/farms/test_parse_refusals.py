"""Every 400 of `/farms/parse` is a coded refusal: `code`, `message` and `params`."""

import json
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.main import app
from tests.modules.layers.test_fields import custom, write_fields

client = TestClient(app)

OPEN_RING = [
    [
        [-74.0801, 4.6101],
        [-74.0795, 4.6096],
        [-74.0798, 4.6091],
        [-74.0806, 4.6094],
    ]
]


def farm(farm_id: str = "F01", **extra: Any) -> dict[str, Any]:
    return {
        "id": farm_id,
        "producerName": "Ana",
        "productionDate": "2024-01-01",
        "productionQuantity": 10,
        "productionQuantityUnit": "kg",
        "country": "CO",
        "coordinatesFormat": "WKT",
        "geometryType": "Polygon",
        "farmCoordinates": "POLYGON ((-75 4, -75 4.001, -74.999 4.001, -75 4))",
        "cropType": "cacao",
        "documents": [],
        **extra,
    }


def refusal(body: list[dict[str, Any]], locale: str = "en") -> dict[str, Any]:
    response = client.post(f"/farms/parse?locale={locale}", json=body)
    assert response.status_code == 400, response.text
    detail = response.json()["detail"]
    assert set(detail) == {"code", "message", "params"}
    return detail


def test_a_valid_farm_is_still_accepted() -> None:
    assert client.post("/farms/parse", json=[farm()]).status_code == 200


def test_the_reported_open_geojson_ring_names_the_farm() -> None:
    detail = refusal(
        [
            farm(
                "OPEN-RING-01",
                coordinatesFormat="GeoJSON",
                farmCoordinates=json.dumps(OPEN_RING),
            )
        ]
    )

    assert detail["code"] == "open_ring"
    assert detail["params"] == {"farmId": "OPEN-RING-01"}
    assert "OPEN-RING-01" in detail["message"]


def test_an_open_wkt_ring_is_an_open_ring() -> None:
    detail = refusal([farm(farmCoordinates="POLYGON ((0 0, 1 0, 1 1, 0 1))")])

    assert detail["code"] == "open_ring"
    assert detail["params"] == {"farmId": "F01"}


def test_a_spanish_area_with_a_point_says_the_rule() -> None:
    detail = refusal([farm("F02", area="3.50")], "es")

    assert detail["code"] == "invalid_area"
    assert detail["params"] == {"farmId": "F02", "value": "3.50"}
    assert "In Spanish, write decimals with a comma" in detail["message"]


def test_an_unreadable_production_quantity() -> None:
    detail = refusal([farm(productionQuantity="abc")])

    assert detail["code"] == "invalid_production_quantity"
    assert detail["params"] == {"farmId": "F01", "value": "abc"}


def test_a_required_custom_field_names_its_label(country_root) -> None:
    country_root.register("CO")
    write_fields(
        country_root,
        [custom("lote", label={"es": "Lote", "en": "Lot"}, required=True)],
    )

    detail = refusal([farm("F03")], "es")

    assert detail["code"] == "field_required"
    assert detail["params"] == {"farmId": "F03", "key": "lote", "field": "Lote"}


def test_repeated_ids() -> None:
    detail = refusal([farm("F04"), farm("F04")])

    assert detail["code"] == "duplicate_ids"
    assert detail["params"] == {"ids": "F04"}


def test_coordinates_out_of_range() -> None:
    detail = refusal(
        [farm("F05", geometryType="Point", farmCoordinates="POINT (200 10)")]
    )

    assert detail["code"] == "coordinates_out_of_range"
    assert detail["params"] == {"farmId": "F05", "lng": 200, "lat": 10}


def test_a_point_declared_for_polygon_coordinates() -> None:
    detail = refusal([farm("F06", geometryType="Point")])

    assert detail["code"] == "geometry_type_mismatch"
    assert detail["params"] == {
        "farmId": "F06",
        "declared": "Point",
        "actual": "Polygon",
    }


@pytest.mark.parametrize("coordinates", ["[[1, 2, 3]]", "not json", "POLYGON (("])
def test_unreadable_coordinates(coordinates: str) -> None:
    fmt = "WKT" if coordinates.startswith("POLY") else "GeoJSON"
    detail = refusal([farm("F07", coordinatesFormat=fmt, farmCoordinates=coordinates)])

    assert detail["code"] == "invalid_coordinates"
    assert detail["params"] == {"farmId": "F07"}


def test_an_end_date_before_the_start() -> None:
    detail = refusal(
        [farm("F08", productionDate="2024-06-30", productionDateEnd="01/01/2024")]
    )

    assert detail["code"] == "production_end_before_start"
    assert detail["params"] == {
        "farmId": "F08",
        "start": "2024-06-30",
        "end": "2024-01-01",
    }


def test_a_script_document_url() -> None:
    detail = refusal(
        [farm("F09", documents=[{"name": "x", "url": "javascript:alert(1)"}])]
    )

    assert detail["code"] == "invalid_document_url"
    assert detail["params"] == {"farmId": "F09", "url": "javascript:alert(1)"}


def test_an_unknown_country() -> None:
    detail = refusal([farm("F10", country="XX")])

    assert detail["code"] == "invalid_country"
    assert detail["params"] == {"farmId": "F10", "value": "XX"}


def test_an_invalid_locale() -> None:
    response = client.post("/farms/parse?locale=fr", json=[farm()])

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "invalid_locale"
    assert response.json()["detail"]["params"] == {"locale": "fr"}


def test_a_hostile_value_is_cut() -> None:
    detail = refusal([farm("F11", area="9" * 500 + "x")])

    assert detail["code"] == "invalid_area"
    assert len(detail["params"]["value"]) == 40


def test_a_nan_coordinate_stays_a_400() -> None:
    detail = refusal(
        [
            farm(
                "F12",
                geometryType="Point",
                coordinatesFormat="GeoJSON",
                farmCoordinates="[NaN, 1]",
            )
        ]
    )

    assert detail["code"] == "coordinates_out_of_range"
    assert detail["params"]["lng"] == "nan"
