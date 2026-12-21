"""Text numbers in `/farms/parse` use a decimal point and an optional thousands
comma, whatever the request's locale."""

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


def test_spanish_area_with_a_point_is_read() -> None:
    response = parse("es", area="3.50")

    assert response.status_code == 200
    assert response.json()[0]["polygon"]["area"] == 35000.0


def test_point_then_three_digits_is_a_decimal() -> None:
    response = parse("es", productionQuantity="1.200")

    assert response.status_code == 200
    assert response.json()[0]["production"] == 1.2


@pytest.mark.parametrize("locale", ["es", "en"])
def test_thousands_comma_is_read_in_both_locales(locale: str) -> None:
    response = parse(locale, productionQuantity="1,234.5")

    assert response.status_code == 200
    assert response.json()[0]["production"] == 1234.5


def test_decimal_comma_is_rejected() -> None:
    response = parse("es", area="3,50")

    assert response.status_code == 400
    detail = response.json()["detail"]
    assert "3,50" in detail
    assert "Write decimals with a point" in detail
