"""`/farms/parse?report=` validates each farm against the chosen report of its
country."""

from typing import Any

import pytest

from tests.modules.farms.test_parse_fields import (
    LOTE,
    client,
    farm,
    parse,
    without,
)
from tests.modules.layers.test_fields import custom, write_fields
from tests.modules.layers.test_reports import report, write_reports

PRODUCTION_KEYS = (
    "productionDate",
    "productionQuantity",
    "productionQuantityUnit",
    "cropType",
)


@pytest.fixture
def co(country_root):
    country_root.register("CO", "EC")
    return country_root


def attributes(response: Any) -> dict[str, Any]:
    assert response.status_code == 200, response.text
    return response.json()[0]["attributes"]


def test_without_a_report_the_farm_is_validated_as_eudr(co):
    write_reports(co, [report(fields=[])])
    body = [farm()]

    default = parse(body)
    explicit = parse(body, report="eudr")

    assert default.status_code == 200, default.text
    assert default.json() == explicit.json()
    assert default.json()[0]["productionPeriod"] == {
        "start": "2024-01-01",
        "end": "2024-01-01",
    }
    assert default.json()[0]["cropType"] == "cacao"


def test_a_report_without_production_data(co):
    write_reports(co, [report(fields=[])])

    response = parse([without(farm(), *PRODUCTION_KEYS)], report="organico")

    assert response.status_code == 200, response.text
    data = response.json()[0]
    assert data["productionPeriod"] is None
    assert data["production"] is None
    assert data["productionQuantityUnit"] is None
    assert data["cropType"] is None


def test_the_same_farm_under_eudr_is_refused(co):
    write_reports(co, [report(fields=[])])

    response = parse([without(farm(), *PRODUCTION_KEYS)])

    assert response.status_code == 400, response.text
    detail = response.json()["detail"]
    assert detail["code"] == "field_required"
    assert detail["params"]["key"] == "productionDate"


def test_a_field_out_of_the_chosen_report_is_dropped(co):
    write_fields(co, [LOTE])
    write_reports(co, [report(fields=[])])

    assert attributes(parse([farm(attributes={"lote": "L-1"})])) == {"lote": "L-1"}
    assert (
        attributes(parse([farm(attributes={"lote": "L-1"})], report="organico")) == {}
    )


def test_a_reports_own_required_field_is_refused_when_empty(co):
    write_reports(co, [report(fields=[custom("cert_org", type="link", required=True)])])

    response = parse([farm(attributes={})], report="organico")

    assert response.status_code == 400, response.text
    detail = response.json()["detail"]
    assert detail["code"] == "field_required"
    assert detail["params"]["key"] == "cert_org"
    assert attributes(parse([farm()])) == {}


def test_another_reports_field_under_eudr_is_dropped(co):
    write_reports(co, [report(fields=[custom("cert_org", type="link")])])
    body = [farm(attributes={"cert_org": "https://example.org/c.pdf"})]

    assert attributes(parse(body)) == {}
    assert attributes(parse(body, report="organico")) == {
        "cert_org": "https://example.org/c.pdf"
    }


def test_a_key_another_report_deleted_is_dropped(co):
    write_reports(co, [report(fields=[{"id": "id"}, {"id": "lote", "deleted": True}])])

    assert attributes(parse([farm(attributes={"lote": "L-1"})])) == {}


def test_a_key_of_a_deleted_report_is_dropped(co):
    write_reports(
        co,
        [{"id": "organico", "deleted": True, "field_keys": ["cert_org"]}],
    )
    body = [farm(attributes={"cert_org": "x"})]

    for chosen in (None, "eudr"):
        assert attributes(parse(body, report=chosen)) == {}


def test_a_key_no_report_knows_is_refused(co):
    write_fields(co, [LOTE])
    write_reports(co, [report(fields=[custom("cert_org")])])

    for chosen in (None, "organico"):
        response = parse([farm(attributes={"color": "red"})], report=chosen)
        assert response.status_code == 400, response.text
        assert response.json()["detail"]["code"] == "unknown_attribute"


def test_a_broken_fields_file_leaves_the_published_report(co):
    write_fields(co, [{"id": "region", "enabled": "yes"}])
    write_reports(co, [report(fields=[custom("cert_org")])])

    response = parse(
        [without(farm(attributes={"cert_org": "x"}), *PRODUCTION_KEYS)],
        report="organico",
    )

    assert attributes(response) == {"cert_org": "x"}


@pytest.mark.parametrize("report_id", ["Organico!", "1organico", "a" * 51, ""])
def test_a_malformed_report_id_is_a_422(co, report_id):
    response = client.post("/farms/parse", params={"report": report_id}, json=[farm()])

    assert response.status_code == 422


@pytest.mark.parametrize(
    "stored",
    [
        [],
        [report(enabled=False)],
        [{"id": "organico", "deleted": True}],
    ],
)
def test_unpublished_report_is_refused(co, stored):
    write_reports(co, stored)

    response = parse([farm("F1", country="EC"), farm("F2")], report="organico")

    assert response.status_code == 400, response.text
    detail = response.json()["detail"]
    assert detail["code"] == "unknown_report"
    assert detail["params"] == {"farmId": "F1", "report": "organico", "country": "EC"}


def test_a_report_published_in_one_country_only(co):
    write_reports(co, [report(fields=[])])

    response = parse([farm("F1"), farm("F2", country="EC")], report="organico")

    assert response.status_code == 400, response.text
    assert response.json()["detail"]["params"]["country"] == "EC"
