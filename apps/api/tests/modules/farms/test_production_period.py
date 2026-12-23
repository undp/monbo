"""A farm's production date is a real calendar day, `yyyy-mm-dd` or `dd/mm/yyyy`
(day first), and `/farms/parse` returns it as a `productionPeriod`."""

from datetime import date
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.main import app, create_app
from app.modules.farms.validations import parse_production_day
from tests.modules.layers.test_reports import report, write_reports

client = TestClient(app)


def farm(farm_id: str, production_date: str, **extra: Any) -> dict[str, Any]:
    return {
        "id": farm_id,
        "producerName": "Ana",
        "productionDate": production_date,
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


def parse(body: list[dict[str, Any]]) -> Any:
    return client.post("/farms/parse?locale=en", json=body)


@pytest.mark.parametrize("text", ["2024-03-05", "05/03/2024", " 5/3/2024 "])
def test_valid_days_are_read_day_first(text: str) -> None:
    assert parse_production_day(text) == date(2024, 3, 5)


@pytest.mark.parametrize(
    "text",
    ["31/02/2024", "2024-13-01", "03/25/2024", "March 2024", "2024/03/05", ""],
)
def test_invalid_days_are_rejected(text: str) -> None:
    with pytest.raises(ValueError):
        parse_production_day(text)


def test_a_range_becomes_a_period() -> None:
    response = parse([farm("F1", "2024-01-01", productionDateEnd="30/06/2024")])

    assert response.status_code == 200, response.text
    assert response.json()[0]["productionPeriod"] == {
        "start": "2024-01-01",
        "end": "2024-06-30",
    }


@pytest.mark.parametrize("end", [None, "", "25/11/2024"])
def test_a_single_date_has_end_equal_to_start(end: str | None) -> None:
    response = parse([farm("F1", "25/11/2024", productionDateEnd=end)])

    assert response.status_code == 200, response.text
    assert response.json()[0]["productionPeriod"] == {
        "start": "2024-11-25",
        "end": "2024-11-25",
    }


def test_end_before_start_is_a_400_naming_the_farm() -> None:
    response = parse([farm("F01", "2024-06-30", productionDateEnd="2024-01-01")])

    assert response.status_code == 400
    assert "F01" in response.json()["detail"]["message"]


def test_invalid_text_is_a_400_naming_the_farm_and_formats() -> None:
    response = parse([farm("F02", "March 2024")])

    assert response.status_code == 400
    detail = response.json()["detail"]["message"]
    assert "F02" in detail
    assert "yyyy-mm-dd" in detail
    assert "dd/mm/yyyy" in detail


def test_invalid_end_date_is_a_400_naming_the_farm() -> None:
    response = parse([farm("F03", "2024-01-01", productionDateEnd="31/02/2024")])

    assert response.status_code == 400
    assert "F03" in response.json()["detail"]["message"]
    assert "end date" in response.json()["detail"]["message"]


def test_a_huge_invalid_date_is_cut_in_the_error() -> None:
    response = parse([farm("F04", "x" * 500)])

    assert response.status_code == 400
    assert len(response.json()["detail"]["message"]) < 200


def test_no_production_date_in_an_optional_field(country_root) -> None:
    country_root.register("CO")
    write_reports(
        country_root,
        [report(fields=[{"id": "productionDate", "required": False}])],
    )
    body = farm("F1", "2024-01-01")
    del body["productionDate"]

    response = client.post("/farms/parse?report=organico", json=[body])

    assert response.status_code == 200, response.text
    assert response.json()[0]["productionPeriod"] is None


def test_the_contract_marks_the_production_fields_nullable() -> None:
    schemas = create_app().openapi()["components"]["schemas"]
    farm_data = schemas["FarmData"]
    names = ("productionPeriod", "production", "productionQuantityUnit", "cropType")

    for name in names:
        assert name in farm_data["required"]
        options = farm_data["properties"][name]["anyOf"]
        assert {"type": "null"} in options
    assert "productionDate" not in schemas["InputFarmData"].get("required", [])
