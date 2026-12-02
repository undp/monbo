import re

from fastapi.testclient import TestClient
from shapely.geometry import MultiPolygon, Polygon
from shapely.geometry import box as shapely_box
from shapely.ops import nearest_points

from app.main import app
from app.modules.polygons_validation.country import (
    NOISE_SHARE,
    get_country_alerts,
    load_country_boundaries,
)
from app.modules.polygons_validation.models import FarmToValidateWithPolygon

client = TestClient(app)


def _square(west, south, east, north):
    return [(west, south), (east, south), (east, north), (west, north)]


def _farm(farm_id, ring, country=None):
    farm = {
        "id": farm_id,
        "type": "polygon",
        "details": {
            "center": {"lng": ring[0][0], "lat": ring[0][1]},
            "parts": [
                {
                    "exterior": [{"lng": lng, "lat": lat} for lng, lat in ring],
                    "holes": [],
                }
            ],
        },
    }
    if country is not None:
        farm["country"] = country
    return farm


def _point(farm_id, lng, lat, radius, country=None):
    farm = {
        "id": farm_id,
        "type": "point",
        "details": {"center": {"lng": lng, "lat": lat}, "radius": radius},
    }
    if country is not None:
        farm["country"] = country
    return farm


def _validate(*farms):
    response = client.post("/polygons_validation/validate", json=list(farms))
    assert response.status_code == 200, response.text
    body = response.json()
    statuses = {r["farmId"]: r["status"] for r in body["farmResults"]}
    return statuses, body["inconsistencies"], body["countryAlerts"]


PERU = _square(-74.56, -8.39, -74.55, -8.38)
F08 = _square(-76.4432, 0.2447, -76.4405, 0.2610)
BOGOTA = _square(-74.08, 4.60, -74.07, 4.61)
SEA = _square(-30, 0, -29.99, 0.01)


def test_boundaries_file_is_well_formed():
    boundaries = load_country_boundaries()
    assert all(re.fullmatch(r"[A-Z]{2}", code) for code in boundaries.codes)
    assert len(set(boundaries.codes)) == len(boundaries.codes)
    assert all(geometry.is_valid for geometry in boundaries.geometries)
    assert {"CO", "EC", "PE", "CR", "PA"} <= set(boundaries.codes)


def test_a_farm_in_peru_declared_in_colombia():
    statuses, inconsistencies, alerts = _validate(_farm("f", PERU, "CO"))
    assert alerts == [
        {
            "type": "outside_declared_country",
            "farmId": "f",
            "declaredCountry": "CO",
            "detectedCountry": "PE",
        }
    ]
    assert inconsistencies == []
    assert statuses == {"f": "VALID"}


def test_a_farm_across_the_ecuador_colombia_border():
    statuses, inconsistencies, alerts = _validate(_farm("f", F08, "CO"))
    assert alerts == [
        {
            "type": "crosses_border",
            "farmId": "f",
            "declaredCountry": "CO",
            "otherCountries": ["EC"],
        }
    ]
    assert inconsistencies == []
    assert statuses == {"f": "VALID"}


def test_a_farm_inside_its_declared_country_has_no_alert():
    statuses, _, alerts = _validate(_farm("f", BOGOTA, "CO"))
    assert alerts == []
    assert statuses == {"f": "VALID"}


def test_a_farm_in_the_sea_has_no_detected_country():
    _, _, alerts = _validate(_farm("f", SEA, "CO"))
    assert alerts == [
        {
            "type": "outside_declared_country",
            "farmId": "f",
            "declaredCountry": "CO",
            "detectedCountry": None,
        }
    ]


def test_a_point_in_peru_declared_in_colombia():
    _, _, alerts = _validate(_point("p", -74.555, -8.385, 50, "CO"))
    assert [(a["type"], a["detectedCountry"]) for a in alerts] == [
        ("outside_declared_country", "PE")
    ]


def test_a_farm_without_a_country_gets_no_alert():
    _, _, alerts = _validate(_farm("f", PERU))
    assert alerts == []


def test_a_self_intersecting_farm_gets_no_alert():
    bowtie = [(-74.56, -8.39), (-74.55, -8.38), (-74.55, -8.39), (-74.56, -8.38)]
    statuses, inconsistencies, alerts = _validate(_farm("f", bowtie, "CO"))
    assert [i["type"] for i in inconsistencies] == ["invalid_geometry"]
    assert alerts == []
    assert statuses == {"f": "NOT_VALID"}


def test_an_alert_does_not_hide_an_overlap():
    statuses, inconsistencies, alerts = _validate(
        _farm("a", _square(-74.56, -8.39, -74.555, -8.38), "CO"),
        _farm("b", _square(-74.558, -8.39, -74.55, -8.38), "CO"),
    )
    assert [i["type"] for i in inconsistencies] == ["overlap"]
    assert sorted(a["farmId"] for a in alerts) == ["a", "b"]
    assert {a["type"] for a in alerts} == {"outside_declared_country"}
    assert statuses == {"a": "NOT_VALID", "b": "NOT_VALID"}


def test_a_lowercase_country_is_rejected():
    response = client.post(
        "/polygons_validation/validate", json=[_farm("f", PERU, "co")]
    )
    assert response.status_code == 422


def test_a_country_absent_from_the_boundaries_gets_no_alert():
    _, _, alerts = _validate(_farm("f", PERU, "ZZ"))
    assert alerts == []


def test_a_sliver_in_another_country_is_noise():
    boundaries = load_country_boundaries()
    colombia = boundaries.geometries[boundaries.index["CO"]]
    ecuador = boundaries.geometries[boundaries.index["EC"]]
    x, y = nearest_points(colombia, ecuador)[0].coords[0]
    area = shapely_box(x - 0.005, y - 0.005, x + 0.005, y + 0.005)
    near = colombia.intersection(area.buffer(0.1))
    # Colombia's side of the area, pushed 1e-9 degrees into Ecuador
    polygon = area.intersection(near.buffer(1e-9))
    assert isinstance(polygon, Polygon) and not isinstance(polygon, MultiPolygon)
    share = polygon.intersection(ecuador).area / polygon.area
    assert 0 < share < NOISE_SHARE

    farm = FarmToValidateWithPolygon(
        id="f", type="polygon", details=None, country="CO", polygon=polygon
    )
    assert get_country_alerts([farm]) == []
