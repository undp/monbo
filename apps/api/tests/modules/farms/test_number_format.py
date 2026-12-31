"""Text numbers in `/farms/parse` follow the request's locale."""

from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def farm(**extra: Any) -> dict[str, Any]:
    return {
        "id": "F1",
        "producerName": "Ana",
        "productionDate": "2024-01-01",
        "productionQuantity": 10,
        "productionQuantityUnit": "kg",
        "country": "CO",
        "coordinatesFormat": "WKT",
        "geometryType": "Point",
        "farmCoordinates": "POINT (-75 4)",
        "cropType": "cacao",
        "documents": [],
        **extra,
    }


def parse(locale: str, **extra: Any) -> Any:
    return client.post(f"/farms/parse?locale={locale}", json=[farm(**extra)])


def test_spanish_area_with_a_point_says_why() -> None:
    response = parse("es", area="3.50")

    assert response.status_code == 400
    detail = response.json()["detail"]["message"]
    assert "3.50" in detail
    assert "In Spanish, write decimals with a comma" in detail


@pytest.mark.parametrize(("locale", "text"), [("es", "1.234,5"), ("en", "1,234.5")])
def test_thousands_are_read_in_each_locale(locale: str, text: str) -> None:
    response = parse(locale, productionQuantity=text)

    assert response.status_code == 200
    assert response.json()[0]["production"] == 1234.5


def test_a_json_number_is_read_in_spanish() -> None:
    response = parse("es", productionQuantity=3.5)

    assert response.status_code == 200
    assert response.json()[0]["production"] == 3.5


def test_an_area_that_overflows_is_refused() -> None:
    response = parse("es", area="9" * 400)

    assert response.status_code == 400
    detail = response.json()["detail"]
    assert detail["code"] == "area_out_of_range"
    assert detail["params"]["value"] == "9" * 40


def test_a_production_quantity_that_overflows_is_refused() -> None:
    response = parse("en", productionQuantity="9" * 400)

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "production_quantity_out_of_range"


def test_a_zero_led_decimal_is_still_read_in_each_locale() -> None:
    assert parse("es", area="0,5").json()[0]["polygon"]["area"] == 5000.0
    assert parse("en", area="0.5").json()[0]["polygon"]["area"] == 5000.0


def test_zero_area_and_zero_production_quantity_are_accepted() -> None:
    response = parse("en", area=0, productionQuantity=0)

    assert response.status_code == 200
    body = response.json()[0]
    assert body["production"] == 0
    assert body["polygon"]["area"] > 0
