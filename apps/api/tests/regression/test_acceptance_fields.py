"""Acceptance: the ten EUDR farms under a non-default upload configuration.

Colombia requires a new text field «Certificación RFA» (`cert_rfa`) and has the base
`region` field disabled (`fixtures/acceptance_fields.json`). The ten cases keep their
meaning: the configuration may add and hide fields, and changes no other value of the
parse (F04 keeps its declared 4 ha and F05 its assumed 4 ha).
"""

import copy

import pytest
from fastapi.testclient import TestClient

from app.main import app
from tests.modules.layers.test_fields import write_fields
from tests.regression.acceptance_fields import (
    WEB_ACCEPTANCE_FIELDS_PATH,
    acceptance_fields,
    render,
)
from tests.regression.pipeline import read_farm_rows

client = TestClient(app)

REGENERATE_FIELDS_HINT = "Run `uv run python -m tests.regression.acceptance_fields`."


def rows(cert_rfa: bool = True, skip: str | None = None) -> list[dict]:
    body = copy.deepcopy(read_farm_rows())
    for row in body:
        if cert_rfa and row["id"] != skip:
            row["attributes"] = {"cert_rfa": f"RFA-{row['id']}"}
    return body


def parse(body: list[dict]):
    return client.post("/farms/parse?locale=es", json=body)


@pytest.fixture
def co(country_root):
    country_root.register("CO")
    return country_root


@pytest.fixture
def configured(co):
    write_fields(co, acceptance_fields())
    return co


def test_the_configuration_is_in_force(configured):
    response = client.get("/fields?country=CO")
    assert response.status_code == 200, response.text
    by_id = {field["id"]: field for field in response.json()}
    assert by_id["cert_rfa"]["required"] is True
    assert by_id["cert_rfa"]["enabled"] is True
    assert by_id["region"]["enabled"] is False


def test_farms_without_the_required_field_are_rejected(configured):
    response = parse(rows(cert_rfa=False))
    assert response.status_code == 400, response.text
    assert "F01" in response.json()["detail"]["message"]
    assert "cert_rfa" in response.json()["detail"]["message"]


def test_each_farm_is_checked_for_the_required_field(configured):
    response = parse(rows(skip="F05"))
    assert response.status_code == 400, response.text
    assert "F05" in response.json()["detail"]["message"]
    assert "cert_rfa" in response.json()["detail"]["message"]


def test_the_configuration_changes_only_the_configurable_values(co):
    default = parse(rows(cert_rfa=False))
    assert default.status_code == 200, default.text
    write_fields(co, acceptance_fields())
    configured = parse(rows())
    assert configured.status_code == 200, configured.text

    before = {farm["id"]: farm for farm in default.json()}
    after = {farm["id"]: farm for farm in configured.json()}
    assert sorted(after) == sorted(before) and len(after) == 10
    for farm_id, farm in after.items():
        assert farm["attributes"] == {"cert_rfa": f"RFA-{farm_id}"}, farm_id
        assert before[farm_id]["region"], farm_id
        assert farm["region"] is None, farm_id
        untouched = {
            key: value
            for key, value in farm.items()
            if key not in ("region", "attributes")
        }
        assert untouched == {
            key: value
            for key, value in before[farm_id].items()
            if key not in ("region", "attributes")
        }, farm_id

    declared, assumed = after["F04"]["polygon"], after["F05"]["polygon"]
    assert (declared["type"], declared["area"], declared["areaEstimated"]) == (
        "point",
        40000.0,
        False,
    )
    assert (assumed["type"], assumed["area"], assumed["areaEstimated"]) == (
        "point",
        40000.0,
        True,
    )


@pytest.mark.skipif(WEB_ACCEPTANCE_FIELDS_PATH is None, reason="apps/web is absent")
def test_web_copy_matches_the_configuration():
    """The web's copy drifts when only one of the two files is edited."""
    assert WEB_ACCEPTANCE_FIELDS_PATH is not None
    assert WEB_ACCEPTANCE_FIELDS_PATH.read_text(encoding="utf-8") == render(), (
        "apps/web/src/test/fixtures/acceptanceUploadFields.json differs from what "
        f"GET /fields answers for acceptance_fields.json. {REGENERATE_FIELDS_HINT}"
    )
