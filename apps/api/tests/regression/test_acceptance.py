"""Acceptance: what the ten EUDR test farms must mean, in words a reviewer can check.

`test_regression.py` pins numbers against `expected_results.json`, so regenerating
that file can change a case's meaning with the suite still green. These tests state
the meaning of each case (API side of the table in
`openspec/changes/archive/*-eudr-acceptance-cases/design.md`), all declared in
Colombia:

- F01, F02, F04, F08: loss in GFW (layer 0) and TMF (layer 1).
- F03: no loss in GFW, TMF or IDEAM (layer 3).
- F09: outside every layer, no value anywhere.
- F07: smaller than one 30 m pixel (900 m2).
- F04: a point with a declared 4 ha; F05: a point whose 4 ha are assumed.
- Country alerts: F01-F03 detected EC, F05-F07 detected CR, F09 detected PE,
  F08 crosses the border with EC, F04 none.
- F10: a self-intersecting polygon.

The web renders the report of the same farms from
`apps/web/src/test/fixtures/regressionResults.json`; the last test keeps that copy
equal to `expected_results.json`.
"""

import json

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.modules.layers.store import LayersRoot, set_layers_root
from tests.regression.pipeline import (
    FIXTURE_MAPS_ROOT,
    WEB_FIXTURE_PATH,
    read_farm_rows,
    run_pipeline,
)
from tests.regression.test_regression import REGENERATE_HINT, expected_results

GFW, TMF, IDEAM = "0", "1", "3"


@pytest.fixture(scope="module")
def results():
    set_layers_root(LayersRoot(FIXTURE_MAPS_ROOT))
    try:
        return run_pipeline(read_farm_rows())
    finally:
        set_layers_root(None)


@pytest.fixture(scope="module")
def parsed():
    response = TestClient(app).post("/farms/parse?locale=es", json=read_farm_rows())
    response.raise_for_status()
    return {farm["id"]: farm for farm in response.json()}


@pytest.mark.parametrize("farm_id", ["F01", "F02", "F04", "F08"])
def test_farms_with_loss_have_it_in_gfw_and_tmf(results, farm_id):
    ratios = results["deforestation"][farm_id]
    assert ratios[GFW] is not None and ratios[GFW] > 0, farm_id
    assert ratios[TMF] is not None and ratios[TMF] > 0, farm_id


def test_f03_has_no_loss_in_any_colombian_layer(results):
    ratios = results["deforestation"]["F03"]
    assert [ratios[GFW], ratios[TMF], ratios[IDEAM]] == [0.0, 0.0, 0.0]


def test_f09_has_no_value_in_any_layer(results):
    assert set(results["deforestation"]["F09"].values()) == {None}


def test_f07_is_smaller_than_a_30_m_pixel(results):
    assert 0 < results["farms"]["F07"]["area_m2"] < 900


def test_f04_declares_its_4_ha_and_f05_assumes_them(parsed):
    declared, assumed = parsed["F04"]["polygon"], parsed["F05"]["polygon"]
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


def test_country_alerts(results):
    alerts = {a["farmId"]: a for a in results["validation"]["countryAlerts"]}
    detected = {
        **dict.fromkeys(["F01", "F02", "F03"], "EC"),
        **dict.fromkeys(["F05", "F06", "F07"], "CR"),
        "F09": "PE",
    }
    assert sorted(alerts) == sorted([*detected, "F08"]), "F04 must have no alert"
    for farm_id, country in detected.items():
        assert alerts[farm_id]["type"] == "outside_declared_country", farm_id
        assert alerts[farm_id]["detectedCountry"] == country, farm_id
    assert alerts["F08"]["type"] == "crosses_border"
    assert alerts["F08"]["otherCountries"] == ["EC"]
    assert {a["declaredCountry"] for a in alerts.values()} == {"CO"}


def test_f10_is_a_self_intersecting_polygon(results):
    assert results["validation"]["status"]["F10"] == "NOT_VALID"
    reasons = [
        i["reason"]
        for i in results["validation"]["inconsistencies"]
        if i["type"] == "invalid_geometry" and i["farmIds"] == ["F10"]
    ]
    assert len(reasons) == 1 and reasons[0].startswith("Self-intersection")


@pytest.mark.skipif(WEB_FIXTURE_PATH is None, reason="apps/web is not available")
def test_web_fixture_matches_expected_results():
    """The web's copy drifts when only one of the two files is edited."""
    assert WEB_FIXTURE_PATH is not None
    copy = json.loads(WEB_FIXTURE_PATH.read_text(encoding="utf-8"))
    assert copy == expected_results(), (
        "apps/web/src/test/fixtures/regressionResults.json differs from "
        f"expected_results.json. Run `uv run python -m tests.regression.generate`. "
        f"{REGENERATE_HINT}"
    )
