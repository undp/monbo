"""`/farms/parse` validates each farm against the upload fields of its country and
carries the custom values in `attributes`."""

import json
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.modules.farms.fields import MAX_ECHOED
from tests.modules.layers.test_fields import custom, write_fields

client = TestClient(app)

LOTE = custom("lote")
PESO = custom("peso", type="number")
COSECHA = custom("cosecha", type="date")
CERT = custom("cert", type="link")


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


def parse(body: list[dict[str, Any]], locale: str = "en") -> Any:
    return client.post(f"/farms/parse?locale={locale}", json=body)


def attributes_of(response: Any) -> dict[str, Any]:
    assert response.status_code == 200, response.text
    return response.json()[0]["attributes"]


@pytest.fixture
def co(country_root):
    country_root.register("CO", "EC")
    return country_root


def configure(root, *entries: dict) -> None:
    write_fields(root, list(entries))


def rejected(response: Any, *names: str) -> None:
    assert response.status_code == 400, response.text
    for name in names:
        assert name in response.json()["detail"]


class TestBuiltinFields:
    @pytest.mark.parametrize("builtin", ["region", "association"])
    @pytest.mark.parametrize("value", [None, "", "  "])
    def test_required_text_builtin_must_not_be_blank(self, co, builtin, value):
        configure(co, {"id": builtin, "required": True})
        body = farm(**{builtin: value})

        rejected(parse([body]), "F01", builtin)
        rejected(parse([{k: v for k, v in body.items() if k != builtin}]), builtin)

    def test_required_builtin_present_is_kept(self, co):
        configure(co, {"id": "region", "required": True})

        response = parse([farm(region="Huila")])

        assert response.status_code == 200, response.text
        assert response.json()[0]["region"] == "Huila"

    def test_message_uses_the_locale_label(self, co):
        configure(co, {"id": "region", "required": True})

        assert "'Región' (region)" in parse([farm()], "es").json()["detail"]
        assert "'Region' (region)" in parse([farm()], "en").json()["detail"]

    def test_required_documents_cannot_be_empty(self, co):
        configure(co, {"id": "documents", "required": True})

        rejected(parse([farm()]), "F01", "documents")
        doc = {"name": "a", "url": "https://example.org/a.pdf"}
        assert parse([farm(documents=[doc])]).status_code == 200

    def test_country_without_fields_file_keeps_the_default(self, co):
        configure(co, {"id": "region", "required": True})

        assert parse([farm(country="EC")]).status_code == 200

    @pytest.mark.parametrize("code", ["co", "Co"])
    def test_lowercase_country_code_still_gets_its_country_fields(self, co, code):
        configure(co, {"id": "region", "required": True})

        rejected(parse([farm(country=code)]), "F01", "region")

    def test_each_farm_uses_the_fields_of_its_own_country(self, co):
        configure(co, {"id": "region", "required": True})

        rejected(parse([farm("F1", country="EC"), farm("F2")]), "F2", "region")
        rejected(parse([farm("F1"), farm("F2", country="EC")]), "F1", "region")
        assert (
            parse([farm("F1", country="EC"), farm("F2", region="Huila")]).status_code
            == 200
        )

    def test_disabled_documents_are_dropped_without_checking_them(self, co):
        configure(co, {"id": "documents", "enabled": False, "required": True})
        doc = {"name": "a", "url": "ftp://example.org/a"}

        response = parse([farm(documents=[doc])])

        assert response.status_code == 200, response.text
        assert response.json()[0]["documents"] == []

    @pytest.mark.parametrize("builtin", ["region", "association"])
    def test_disabled_text_builtin_comes_back_null(self, co, builtin):
        configure(co, {"id": builtin, "enabled": False})

        response = parse([farm(**{builtin: "x"})])

        assert response.status_code == 200, response.text
        assert response.json()[0][builtin] is None


class TestCustomFields:
    def test_values_are_normalized(self, co):
        configure(co, LOTE, PESO, COSECHA, CERT)

        response = parse(
            [
                farm(
                    attributes={
                        "lote": " L-204 ",
                        "peso": "1,234.5",
                        "cosecha": "15/03/2024",
                        "cert": " https://example.org/c.pdf ",
                    }
                )
            ],
            "es",
        )

        assert attributes_of(response) == {
            "lote": "L-204",
            "peso": 1234.5,
            "cosecha": "2024-03-15",
            "cert": "https://example.org/c.pdf",
        }

    def test_attributes_follow_the_country_order(self, co):
        configure(co, PESO, LOTE)

        response = parse([farm(attributes={"lote": "a", "peso": 2})])

        assert list(attributes_of(response)) == ["peso", "lote"]

    def test_no_attributes_gives_an_empty_map(self, co):
        configure(co, LOTE)

        assert attributes_of(parse([farm()])) == {}

    def test_empty_values_are_left_out(self, co):
        configure(co, LOTE, PESO)

        response = parse([farm(attributes={"lote": "  ", "peso": None})])

        assert attributes_of(response) == {}

    @pytest.mark.parametrize("value", [None, "", "  "])
    def test_required_custom_field_must_not_be_empty(self, co, value):
        configure(co, custom("lote", required=True))

        rejected(parse([farm("F02", attributes={"lote": value})]), "F02", "lote")
        rejected(parse([farm("F02")]), "F02", "lote")

    def test_zero_is_not_empty(self, co):
        configure(co, custom("peso", type="number", required=True))

        assert attributes_of(parse([farm(attributes={"peso": 0})])) == {"peso": 0.0}

    def test_disabled_custom_key_is_dropped(self, co):
        configure(co, custom("lote", enabled=False, required=True))

        response = parse([farm(attributes={"lote": "L-1"})])

        assert attributes_of(response) == {}

    def test_unknown_key_is_rejected(self, co):
        configure(co, LOTE)

        rejected(parse([farm("F03", attributes={"color": "rojo"})]), "F03", "color")

    def test_deleted_key_is_dropped(self, co):
        configure(co, LOTE, {"id": "certificac", "deleted": True})

        response = parse([farm(attributes={"certificac": "RFA-1", "lote": "L-1"})])

        assert attributes_of(response) == {"lote": "L-1"}

    def test_key_that_never_existed_is_still_rejected_next_to_a_tombstone(self, co):
        configure(co, LOTE, {"id": "certificac", "deleted": True})

        rejected(parse([farm("F04", attributes={"color": "rojo"})]), "F04", "color")

    def test_deleted_key_of_another_country_is_rejected(self, co):
        configure(co, LOTE, {"id": "certificac", "deleted": True})

        rejected(
            parse([farm("F05", country="EC", attributes={"certificac": "x"})]),
            "certificac",
        )

    def test_country_without_custom_fields_rejects_attributes(self, co):
        rejected(parse([farm(country="EC", attributes={"lote": "x"})]), "lote")

    def test_hostile_key_is_echoed_truncated(self, co):
        configure(co, LOTE)
        key = "k" * 5000

        response = parse([farm(attributes={key: "x"})])

        assert response.status_code == 400
        detail = response.json()["detail"]
        assert "k" * (MAX_ECHOED - 1) in detail  # the repr's opening quote counts
        assert "k" * MAX_ECHOED not in detail
        assert len(response.json()["detail"]) < 200

    def test_too_many_entries_are_rejected(self, co):
        configure(co, LOTE)
        attributes = {f"k{i}": "x" for i in range(11)}

        rejected(parse([farm(attributes=attributes)]), "11", "10")

    def test_ten_entries_are_accepted(self, co):
        configure(co, *[custom(f"k{i}") for i in range(10)])
        attributes = {f"k{i}": "x" for i in range(10)}

        assert len(attributes_of(parse([farm(attributes=attributes)]))) == 10

    @pytest.mark.parametrize("value", [True, ["a"], {"a": 1}])
    def test_values_outside_the_contract_are_a_422(self, co, value):
        configure(co, LOTE)

        assert parse([farm(attributes={"lote": value})]).status_code == 422


class TestNumber:
    @pytest.mark.parametrize(
        ("value", "locale", "expected"),
        [
            ("1,234.5", "es", 1234.5),
            ("1,234.5", "en", 1234.5),
            (7, "en", 7.0),
            (7.5, "es", 7.5),
        ],
    )
    def test_reads_a_decimal_point_in_every_locale(self, co, value, locale, expected):
        configure(co, PESO)

        response = parse([farm(attributes={"peso": value})], locale)

        assert attributes_of(response) == {"peso": expected}

    def test_rejects_a_decimal_comma_in_spanish(self, co):
        configure(co, PESO)

        rejected(
            parse([farm("F04", attributes={"peso": "1.234,5"})], "es"), "F04", "peso"
        )

    @pytest.mark.parametrize("value", ["1.234,5", "abc"])
    def test_rejects_the_wrong_format(self, co, value):
        configure(co, PESO)

        rejected(parse([farm("F04", attributes={"peso": value})]), "F04", "peso")

    def test_huge_json_integer_is_a_400(self, co):
        configure(co, PESO)
        text = json.dumps([farm(attributes={"peso": "HUGE"})]).replace(
            '"HUGE"', "9" * 400
        )

        response = client.post(
            "/farms/parse?locale=en",
            content=text,
            headers={"content-type": "application/json"},
        )

        rejected(response, "peso")

    def test_400_digit_string_is_a_400(self, co):
        configure(co, PESO)

        rejected(parse([farm(attributes={"peso": "9" * 400})]), "peso")


class TestDate:
    def test_reads_day_first_and_returns_iso(self, co):
        configure(co, COSECHA)

        response = parse([farm(attributes={"cosecha": "15/03/2024"})])

        assert attributes_of(response) == {"cosecha": "2024-03-15"}

    @pytest.mark.parametrize("value", ["31/02/2024", "15-03-2024", 20240315])
    def test_rejects_other_values(self, co, value):
        configure(co, COSECHA)

        rejected(parse([farm("F06", attributes={"cosecha": value})]), "F06", "cosecha")


class TestLinkAndText:
    @pytest.mark.parametrize("value", ["javascript:alert(1)", "ftp://x.org/a", "x"])
    def test_link_must_be_http(self, co, value):
        configure(co, CERT)

        rejected(parse([farm("F05", attributes={"cert": value})]), "F05", "cert")

    def test_text_over_500_characters_is_rejected(self, co):
        configure(co, LOTE)

        rejected(parse([farm(attributes={"lote": "a" * 501})]), "lote")
        assert attributes_of(parse([farm(attributes={"lote": "a" * 500})]))

    def test_text_cap_counts_the_trimmed_value(self, co):
        configure(co, LOTE)

        response = parse([farm(attributes={"lote": " " + "a" * 500 + " "})])

        assert len(attributes_of(response)["lote"]) == 500

    def test_number_for_a_text_field_is_rejected(self, co):
        configure(co, LOTE)

        rejected(parse([farm(attributes={"lote": 5})]), "lote")

    def test_link_over_2048_characters_is_rejected(self, co):
        configure(co, CERT)
        url = "https://example.org/" + "a" * 2048

        rejected(parse([farm(attributes={"cert": url})]), "cert")


class TestDefaultConfiguration:
    def test_optional_builtins_may_be_missing(self):
        body = farm()

        response = parse([body])

        assert response.status_code == 200, response.text
        assert response.json()[0]["attributes"] == {}

    def test_an_invalid_document_url_is_still_a_400(self):
        doc = {"name": "a", "url": "ftp://example.org/a"}

        assert parse([farm(documents=[doc])]).status_code == 400

    def test_a_missing_core_field_is_still_a_422(self):
        body = farm()
        del body["producerName"]

        assert parse([body]).status_code == 422
