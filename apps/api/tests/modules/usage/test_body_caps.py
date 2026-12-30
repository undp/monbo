"""Public POST bodies over their route's cap are refused with 413 before the route
parses them (spec "Public request bodies have a size cap")."""

from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.config.constants import RequestLimits
from app.main import create_app
from app.modules.farms import geo_import
from app.modules.usage import tracking
from tests.modules.farms.test_parse_fields import farm
from tests.modules.usage.conftest import recorded

SMALL_CAP = 1_000
OVER_CAP = b"[" + b" " * SMALL_CAP + b"]"
JSON_HEADERS = {"Content-Type": "application/json"}


@pytest.fixture
def client(usage_dir, maps_root):
    return TestClient(create_app())


def _cap(monkeypatch, path: str) -> None:
    assert path in tracking.BODY_CAPS
    monkeypatch.setitem(tracking.BODY_CAPS, path, SMALL_CAP)


def _chunks(body: bytes, size: int = 100):
    for start in range(0, len(body), size):
        yield body[start : start + size]


def test_oversized_parse_is_refused_and_counted(client, usage_dir, monkeypatch):
    _cap(monkeypatch, "/farms/parse")

    with patch("app.modules.farms.router.parse_farms_validation") as route:
        response = client.post("/farms/parse", content=OVER_CAP, headers=JSON_HEADERS)

    assert response.status_code == 413
    assert response.json() == {"detail": f"Body over {SMALL_CAP} bytes"}
    route.assert_not_called()
    [event] = recorded(usage_dir)
    assert (event["type"], event["outcome"]) == ("upload", "invalid_input")


def test_oversized_chunked_analyze_is_refused(client, monkeypatch):
    _cap(monkeypatch, "/layer_analysis/analyze")

    response = client.post(
        "/layer_analysis/analyze", content=_chunks(OVER_CAP), headers=JSON_HEADERS
    )

    assert response.status_code == 413
    assert response.json() == {"detail": f"Body over {SMALL_CAP} bytes"}


def test_oversized_generate_image_is_refused_without_reading_the_map(
    client, usage_dir, monkeypatch
):
    path = "/layer_analysis/generate-image"
    _cap(monkeypatch, path)

    with patch("app.modules.layer_analysis.router.get_map_by_id") as get_map:
        response = client.post(path, content=OVER_CAP, headers=JSON_HEADERS)

    assert response.status_code == 413
    assert response.json() == {"detail": f"Body over {SMALL_CAP} bytes"}
    get_map.assert_not_called()
    assert recorded(usage_dir) == []


def test_oversized_validate_is_refused(client, monkeypatch):
    _cap(monkeypatch, "/polygons_validation/validate")

    response = client.post(
        "/polygons_validation/validate", content=OVER_CAP, headers=JSON_HEADERS
    )

    assert response.status_code == 413
    assert response.json() == {"detail": f"Body over {SMALL_CAP} bytes"}


def test_oversized_import_is_refused_without_reading_the_file(client, monkeypatch):
    _cap(monkeypatch, tracking.IMPORT_PATH)

    with patch.object(geo_import, "import_geo_file") as importer:
        response = client.post(
            "/farms/import",
            files={"file": ("farms.geojson", b"x" * (2 * SMALL_CAP))},
        )

    assert response.status_code == 413
    detail = response.json()["detail"]
    assert detail["code"] == "file_too_large"
    assert detail["params"] == {"maxMb": 20}
    importer.assert_not_called()


def test_oversized_chunked_import_is_refused_without_reading_the_file(
    client, monkeypatch
):
    _cap(monkeypatch, tracking.IMPORT_PATH)
    boundary = "monbo-boundary"
    head = (
        f"--{boundary}\r\n"
        'Content-Disposition: form-data; name="file"; filename="farms.geojson"\r\n'
        "Content-Type: application/geo+json\r\n\r\n"
    ).encode()
    tail = f"\r\n--{boundary}--\r\n".encode()

    with patch.object(geo_import, "import_geo_file") as importer:
        response = client.post(
            "/farms/import",
            content=_chunks(head + b"x" * (2 * SMALL_CAP) + tail),
            headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
        )

    assert response.status_code == 413
    assert response.json()["detail"]["code"] == "file_too_large"
    importer.assert_not_called()


def test_a_body_under_the_cap_reaches_the_route(client, usage_dir):
    response = client.post("/farms/parse", json=[farm()])

    assert response.status_code == 200
    [event] = recorded(usage_dir)
    assert event["outcome"] == "ok"


def test_the_import_cap_is_its_file_limit_plus_the_allowance():
    assert (
        tracking.MAX_IMPORT_BODY_BYTES
        == geo_import.MAX_UPLOAD_BYTES + RequestLimits.IMPORT_MULTIPART_ALLOWANCE_BYTES
    )
