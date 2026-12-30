"""Upload field administration of the EUDR report: `/admin/reports/eudr/fields`."""

import json
import os
from pathlib import Path

import pytest

from app.modules.admin.fields import (
    GEO_ATTRIBUTE_NAMES,
    GEOJSON_EXPORT_PROPERTIES,
    READER_HEADER_NAMES,
    RESULT_COMMENT_HEADERS,
    VALIDATION_EXPORT_HEADERS,
)
from app.modules.layers.fields import DEFAULT_ORDER
from tests.modules.admin.support import COUNTRY_PASSKEYS, bearer, login

LABEL = {"es": "Certificación RFA", "en": "RFA certification"}
EXAMPLE = {"es": "Ejemplo nuevo", "en": "New example"}


def lote(key="lote", **overrides):
    return {
        "id": key,
        "type": "text",
        "label": {"es": "Lote de cosecha", "en": "Harvest lot"},
        **overrides,
    }


def write_fields(country_dir, content):
    """Write a country folder's `fields.json` (a list, or raw text), as a hand edit
    of the share would."""
    path = country_dir / "fields.json"
    path.write_text(content if isinstance(content, str) else json.dumps(content))
    stat = path.stat()
    os.utime(path, ns=(stat.st_atime_ns, stat.st_mtime_ns + 1_000_000))


def write_reports(country_dir, content):
    path = country_dir / "reports.json"
    path.write_text(json.dumps(content))
    stat = path.stat()
    os.utime(path, ns=(stat.st_atime_ns, stat.st_mtime_ns + 1_000_000))


def report(report_id="organico", **overrides):
    text = {"es": "Orgánico", "en": "Organic"}
    return {
        "id": report_id,
        "name": text,
        "description": {"es": "", "en": ""},
        **overrides,
    }


def stored(country_dir):
    return json.loads((country_dir / "fields.json").read_text())


def raw_bytes(country_dir):
    return (country_dir / "fields.json").read_bytes()


def ids(fields):
    return [field["id"] for field in fields]


def public_fields(client, country="CO"):
    response = client.get("/fields", params={"country": country})
    assert response.status_code == 200
    return response.json()


def create_body(es="Certificación RFA", en="RFA certification", **overrides):
    return {"label": {"es": es, "en": en}, "type": "text", **overrides}


def update_body(label=LABEL, **overrides):
    return {"label": label, "required": False, "inReport": True, **overrides}


class TestList:
    def test_no_file_is_the_default(self, client, admin_headers, colombia):
        response = client.get("/admin/reports/eudr/fields", headers=admin_headers)
        assert response.status_code == 200
        body = response.json()
        assert ids(body["fields"]) == list(DEFAULT_ORDER)
        assert body["isDefault"] is True
        assert body["readable"] is True
        assert body["errors"] == []
        assert body["customFieldsMax"] == 10
        assert body["fields"] == public_fields(client)

    def test_invalid_file_is_reported(self, client, admin_headers, colombia):
        write_fields(colombia.root, [lote(type="list")])
        body = client.get("/admin/reports/eudr/fields", headers=admin_headers).json()
        assert ids(body["fields"]) == list(DEFAULT_ORDER)
        assert body["isDefault"] is True
        assert body["readable"] is True
        assert "lote" in body["errors"][0] and "type" in body["errors"][0]

    def test_unreadable_file_is_reported(self, client, admin_headers, colombia):
        write_fields(colombia.root, "not json")
        body = client.get("/admin/reports/eudr/fields", headers=admin_headers).json()
        assert body["isDefault"] is True
        assert body["errors"]

    def test_requires_a_session(self, client, colombia):
        assert client.get("/admin/reports/eudr/fields").status_code == 401


class TestCreate:
    def test_certification_field_goes_last(self, client, admin_headers, colombia):
        response = client.post(
            "/admin/reports/eudr/fields", json=create_body(), headers=admin_headers
        )
        assert response.status_code == 201
        assert response.json() == {
            "id": "certificac",
            "kind": "custom",
            "type": "text",
            "label": LABEL,
            "example": None,
            "enabled": True,
            "required": False,
            "inReport": True,
        }
        listed = public_fields(client)
        assert listed[-1]["id"] == "certificac"
        assert ids(public_fields(client, "EC")) == list(DEFAULT_ORDER)

    def test_example_is_stored(self, client, admin_headers, colombia):
        example = {"es": "RFA-1", "en": "RFA-1"}
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(example=example),
            headers=admin_headers,
        )
        assert response.json()["example"] == example
        assert stored(colombia.root)[-1]["example"] == example

    def test_first_write_stores_every_default_field_before_the_new_one(
        self, client, admin_headers, colombia
    ):
        assert not (colombia.root / "fields.json").exists()
        client.post(
            "/admin/reports/eudr/fields", json=create_body(), headers=admin_headers
        )
        assert ids(stored(colombia.root)) == [*DEFAULT_ORDER, "certificac"]

    def test_key_taken_by_a_disabled_field(self, client, admin_headers, colombia):
        write_fields(colombia.root, [lote(enabled=False)])
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(es="Lóte", en="Lot"),
            headers=admin_headers,
        )
        assert response.status_code == 201
        assert response.json()["id"] == "lote_2"
        entries = {entry["id"]: entry for entry in stored(colombia.root)}
        assert entries["lote"] == lote(enabled=False)

    @pytest.mark.parametrize(
        ("es", "key"),
        [
            ("Country!", "country_2"),
            ("Documents list", "document_2"),
            ("123", "field"),
            ("Año de cosecha", "ano_de_cos"),
        ],
    )
    def test_key_rules(self, client, admin_headers, colombia, es, key):
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(es=es, en=f"English {es}"),
            headers=admin_headers,
        )
        assert response.status_code == 201
        assert response.json()["id"] == key

    def test_a_key_is_not_accepted(self, client, admin_headers, colombia):
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(id="x"),
            headers=admin_headers,
        )
        assert response.status_code == 422

    def test_eleventh_custom_field(self, client, admin_headers, colombia):
        write_fields(
            colombia.root,
            [
                lote(
                    f"f{n}",
                    label={"es": f"Campo {n}", "en": f"Field {n}"},
                    enabled=n > 2,
                )
                for n in range(10)
            ],
        )
        before = raw_bytes(colombia.root)
        response = client.post(
            "/admin/reports/eudr/fields", json=create_body(), headers=admin_headers
        )
        assert response.status_code == 400
        detail = response.json()["detail"]
        assert detail["code"] == "custom_fields_cap"
        assert detail["params"] == {"max": 10}
        assert "10" in detail["message"]
        assert raw_bytes(colombia.root) == before

    def test_repeated_label_names_the_other_field(
        self, client, admin_headers, colombia
    ):
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(es="Región", en="Area name"),
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert response.json()["detail"]["code"] == "label_fixed_header"
        assert response.json()["detail"]["params"] == {
            "field": "region",
            "name": "región",
        }
        assert not (colombia.root / "fields.json").exists()

    def test_repeated_label_ignores_case_and_spaces(
        self, client, admin_headers, colombia
    ):
        write_fields(colombia.root, [lote(enabled=False)])
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(es="Otro", en="  HARVEST LOT "),
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert response.json()["detail"]["code"] == "label_used"
        assert response.json()["detail"]["params"] == {"field": "lote"}
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(es="Otro", en="PRODUCER NAME"),
            headers=admin_headers,
        )
        assert response.json()["detail"]["code"] == "label_fixed_header"
        assert response.json()["detail"]["params"]["field"] == "producer"

    @pytest.mark.parametrize("label", ["", " ", "x" * 61])
    def test_label_shape_is_422(self, client, admin_headers, colombia, label):
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(es=label),
            headers=admin_headers,
        )
        assert response.status_code == 422
        assert not (colombia.root / "fields.json").exists()

    def test_unknown_type_is_422(self, client, admin_headers, colombia):
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(type="list"),
            headers=admin_headers,
        )
        assert response.status_code == 422


class TestUpdate:
    @pytest.fixture
    def with_field(self, client, admin_headers, colombia):
        client.post(
            "/admin/reports/eudr/fields", json=create_body(), headers=admin_headers
        )

    def test_make_a_custom_field_required(
        self, client, admin_headers, colombia, with_field
    ):
        response = client.put(
            "/admin/reports/eudr/fields/certificac",
            json=update_body(required=True),
            headers=admin_headers,
        )
        assert response.status_code == 200
        assert response.json()["required"] is True
        by_id = {field["id"]: field for field in public_fields(client)}
        assert by_id["certificac"]["required"] is True
        assert ids(public_fields(client, "EC")) == list(DEFAULT_ORDER)

    def test_custom_labels_example_and_report_flag(
        self, client, admin_headers, colombia, with_field
    ):
        example = {"es": "A", "en": "B"}
        label = {"es": "Sello", "en": "Seal"}
        response = client.put(
            "/admin/reports/eudr/fields/certificac",
            json=update_body(label=label, example=example, inReport=False),
            headers=admin_headers,
        )
        body = response.json()
        assert (body["label"], body["example"], body["inReport"]) == (
            label,
            example,
            False,
        )
        response = client.put(
            "/admin/reports/eudr/fields/certificac",
            json=update_body(example=None),
            headers=admin_headers,
        )
        assert response.json()["example"] is None
        assert "example" not in stored(colombia.root)[-1]

    def test_omitted_properties_keep_what_is_stored(
        self, client, admin_headers, colombia
    ):
        example = {"es": "A", "en": "B"}
        write_fields(
            colombia.root,
            [lote(required=True, in_report=False, example=example, extra="kept")],
        )
        response = client.put(
            "/admin/reports/eudr/fields/lote",
            json={"label": {"es": "Lote", "en": "Lot"}},
            headers=admin_headers,
        )
        assert response.status_code == 200
        entry = next(e for e in stored(colombia.root) if e["id"] == "lote")
        assert entry["label"] == {"es": "Lote", "en": "Lot"}
        assert (entry["required"], entry["in_report"]) == (True, False)
        assert (entry["example"], entry["extra"]) == (example, "kept")
        response = client.put(
            "/admin/reports/eudr/fields/lote",
            json={"inReport": True},
            headers=admin_headers,
        )
        entry = next(e for e in stored(colombia.root) if e["id"] == "lote")
        assert (entry["required"], entry["in_report"]) == (True, True)
        assert entry["label"] == {"es": "Lote", "en": "Lot"}

    def test_editing_a_disabled_field_keeps_its_stored_flags(
        self, client, admin_headers, colombia
    ):
        write_fields(colombia.root, [lote(required=True, enabled=False)])
        response = client.put(
            "/admin/reports/eudr/fields/lote",
            json={"label": {"es": "Lote nuevo", "en": "New lot"}},
            headers=admin_headers,
        )
        assert response.status_code == 200
        client.patch(
            "/admin/reports/eudr/fields/lote",
            json={"enabled": True},
            headers=admin_headers,
        )
        by_id = {field["id"]: field for field in public_fields(client)}
        assert by_id["lote"]["label"]["es"] == "Lote nuevo"
        assert by_id["lote"]["required"] is True
        assert by_id["lote"]["inReport"] is True

    def test_a_flag_on_a_builtin_does_not_store_its_label(
        self, client, admin_headers, colombia
    ):
        response = client.put(
            "/admin/reports/eudr/fields/region",
            json={"required": True},
            headers=admin_headers,
        )
        assert response.status_code == 200
        entry = next(e for e in stored(colombia.root) if e["id"] == "region")
        assert entry["required"] is True
        assert "label" not in entry

    def test_null_flag_is_422(self, client, admin_headers, colombia):
        response = client.put(
            "/admin/reports/eudr/fields/region",
            json={"required": None},
            headers=admin_headers,
        )
        assert response.status_code == 422

    def test_own_label_can_be_saved_again(
        self, client, admin_headers, colombia, with_field
    ):
        response = client.put(
            "/admin/reports/eudr/fields/certificac",
            json=update_body(),
            headers=admin_headers,
        )
        assert response.status_code == 200

    def test_custom_field_needs_a_label(
        self, client, admin_headers, colombia, with_field
    ):
        response = client.put(
            "/admin/reports/eudr/fields/certificac",
            json=update_body(label=None),
            headers=admin_headers,
        )
        assert response.status_code == 400

    def test_type_change_is_refused(self, client, admin_headers, colombia):
        write_fields(colombia.root, [lote()])
        before = raw_bytes(colombia.root)
        response = client.put(
            "/admin/reports/eudr/fields/lote",
            json=update_body(label=lote()["label"], type="number"),
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert isinstance(response.json()["detail"], str)
        assert raw_bytes(colombia.root) == before
        same = client.put(
            "/admin/reports/eudr/fields/lote",
            json=update_body(label=lote()["label"], type="text"),
            headers=admin_headers,
        )
        assert same.status_code == 200

    def test_example_or_type_on_a_builtin_field(self, client, admin_headers, colombia):
        for extra in ({"example": {"es": "a", "en": "b"}}, {"type": "text"}):
            response = client.put(
                "/admin/reports/eudr/fields/region",
                json=update_body(label=None, **extra),
                headers=admin_headers,
            )
            assert response.status_code == 400

    def test_null_label_restores_the_default(self, client, admin_headers, colombia):
        client.put(
            "/admin/reports/eudr/fields/region",
            json=update_body(label={"es": "Departamento", "en": "Department"}),
            headers=admin_headers,
        )
        by_id = {f["id"]: f for f in public_fields(client)}
        assert by_id["region"]["label"]["es"] == "Departamento"
        client.put(
            "/admin/reports/eudr/fields/region",
            json=update_body(label=None),
            headers=admin_headers,
        )
        by_id = {f["id"]: f for f in public_fields(client)}
        assert by_id["region"]["label"] == {"es": "Región", "en": "Region"}
        assert "label" not in next(
            e for e in stored(colombia.root) if e["id"] == "region"
        )

    def test_restoring_a_default_label_another_field_uses_is_refused(
        self, client, admin_headers, colombia
    ):
        write_fields(
            colombia.root,
            [
                {"id": "region", "label": {"es": "Departamento", "en": "Department"}},
                lote(label={"es": "Región", "en": "Area"}),
            ],
        )
        before = raw_bytes(colombia.root)
        response = client.put(
            "/admin/reports/eudr/fields/region",
            json={"label": None},
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert response.json()["detail"]["code"] == "label_used"
        assert response.json()["detail"]["params"] == {"field": "lote"}
        assert raw_bytes(colombia.root) == before

    def test_repeated_label_on_an_edit(
        self, client, admin_headers, colombia, with_field
    ):
        response = client.put(
            "/admin/reports/eudr/fields/certificac",
            json=update_body(label={"es": "producer name", "en": "Other"}),
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert response.json()["detail"]["code"] == "label_fixed_header"
        assert response.json()["detail"]["params"]["field"] == "producer"

    @pytest.mark.parametrize("key", ["producer", "documents", "coordinates"])
    def test_core_field_is_locked(self, client, admin_headers, colombia, key):
        write_fields(colombia.root, [{"id": "producer"}])
        before = raw_bytes(colombia.root)
        put = client.put(
            f"/admin/reports/eudr/fields/{key}",
            json=update_body(),
            headers=admin_headers,
        )
        patch = client.patch(
            f"/admin/reports/eudr/fields/{key}",
            json={"enabled": False},
            headers=admin_headers,
        )
        for response in (put, patch):
            assert response.status_code == 400
            assert "only its position" in response.json()["detail"]
        assert raw_bytes(colombia.root) == before

    def test_end_date_cant_be_enabled_while_start_is_disabled(
        self, client, admin_headers, colombia
    ):
        write_reports(
            colombia.root,
            [
                report(
                    fields=[
                        {"id": "productionDate", "enabled": False},
                        {"id": "productionDateEnd", "enabled": False},
                    ]
                )
            ],
        )
        before = (colombia.root / "reports.json").read_bytes()
        response = client.patch(
            "/admin/reports/organico/fields/productionDateEnd",
            json={"enabled": True},
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert "productionDate" in response.json()["detail"]
        assert (colombia.root / "reports.json").read_bytes() == before

    def test_end_date_cant_be_required_while_start_is_optional(
        self, client, admin_headers, colombia
    ):
        write_reports(
            colombia.root,
            [
                report(
                    fields=[
                        {"id": "productionDate", "required": False},
                        {"id": "productionDateEnd"},
                    ]
                )
            ],
        )
        before = (colombia.root / "reports.json").read_bytes()
        response = client.put(
            "/admin/reports/organico/fields/productionDateEnd",
            json={"required": True},
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert "'productionDateEnd' can't be required" in response.json()["detail"]
        assert (colombia.root / "reports.json").read_bytes() == before

    def test_end_date_can_be_required_with_a_required_start(
        self, client, admin_headers, colombia
    ):
        response = client.put(
            "/admin/reports/eudr/fields/productionDateEnd",
            json={"required": True},
            headers=admin_headers,
        )
        assert response.status_code == 200
        assert response.json()["required"] is True

    def test_label_error_on_a_lowercase_core_key_is_404(
        self, client, admin_headers, colombia
    ):
        response = client.put(
            "/admin/reports/eudr/fields/Producer",
            json=update_body(),
            headers=admin_headers,
        )
        assert response.status_code == 404

    def test_another_countrys_field_is_404(
        self, client, admin_headers, colombia, country_root
    ):
        ec = country_root.root / "EC"
        write_fields(ec, [lote()])
        before = raw_bytes(ec)
        put = client.put(
            "/admin/reports/eudr/fields/lote", json=update_body(), headers=admin_headers
        )
        patch = client.patch(
            "/admin/reports/eudr/fields/lote",
            json={"enabled": False},
            headers=admin_headers,
        )
        assert (put.status_code, patch.status_code) == (404, 404)
        assert raw_bytes(ec) == before
        assert not (colombia.root / "fields.json").exists()

    def test_unknown_property_is_422(self, client, admin_headers, colombia):
        response = client.put(
            "/admin/reports/eudr/fields/region",
            json=update_body(label=None, enabled=False),
            headers=admin_headers,
        )
        assert response.status_code == 422


_READER_NAMES_FIXTURE = Path("apps/web/src/test/fixtures/readerHeaderNames.json")
_GEO_NAMES_FIXTURE = Path("apps/web/src/test/fixtures/geoReservedNames.json")
_WEB_ROOT = next(
    (root for root in Path(__file__).parents if (root / "apps" / "web").is_dir()),
    None,
)
READER_NAMES_PATH = _WEB_ROOT / _READER_NAMES_FIXTURE if _WEB_ROOT else None
GEO_NAMES_PATH = _WEB_ROOT / _GEO_NAMES_FIXTURE if _WEB_ROOT else None


class TestReaderHeaderLabels:
    @pytest.fixture
    def with_field(self, client, admin_headers, colombia):
        client.post(
            "/admin/reports/eudr/fields", json=create_body(), headers=admin_headers
        )

    def rename_association(self, client, admin_headers):
        response = client.put(
            "/admin/reports/eudr/fields/association",
            json={"label": {"es": "Cooperativa", "en": "Co-op"}},
            headers=admin_headers,
        )
        assert response.status_code == 200

    @pytest.mark.parametrize("es", ["Asociación", "  país ", "NOMBRE  PRODUCTOR"])
    def test_another_fields_fixed_header_is_refused(
        self, client, admin_headers, colombia, es
    ):
        self.rename_association(client, admin_headers)
        before = raw_bytes(colombia.root)
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(es=es, en="Something"),
            headers=admin_headers,
        )
        assert response.status_code == 400
        owner = {"Asociación": "association", "  país ": "country"}.get(es, "producer")
        detail = response.json()["detail"]
        assert detail["code"] == "label_fixed_header"
        assert detail["params"]["field"] == owner
        assert (
            detail["params"]["name"]
            == {
                "association": "asociación",
                "country": "país",
                "producer": "nombre productor",
            }[owner]
        )
        assert raw_bytes(colombia.root) == before

    def test_the_english_fixed_header_is_refused_on_an_edit(
        self, client, admin_headers, colombia, with_field
    ):
        response = client.put(
            "/admin/reports/eudr/fields/certificac",
            json=update_body(label={"es": "Otro", "en": " Land  Coordinates"}),
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert response.json()["detail"]["code"] == "label_fixed_header"
        assert response.json()["detail"]["params"] == {
            "field": "coordinates",
            "name": "land coordinates",
        }

    def test_the_legacy_coordinates_header_is_refused_on_create(
        self, client, admin_headers, colombia
    ):
        self.rename_association(client, admin_headers)
        before = raw_bytes(colombia.root)
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(es="Coordenadas  Finca", en="Something"),
            headers=admin_headers,
        )
        assert response.status_code == 400
        detail = response.json()["detail"]
        assert detail["code"] == "label_fixed_header"
        assert detail["params"] == {
            "field": "coordinates",
            "name": "coordenadas finca",
        }
        assert raw_bytes(colombia.root) == before

    def test_the_current_coordinates_header_is_refused_on_an_edit(
        self, client, admin_headers, colombia, with_field
    ):
        response = client.put(
            "/admin/reports/eudr/fields/certificac",
            json=update_body(label={"es": "coordenadas parcela", "en": "Other"}),
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert response.json()["detail"]["code"] == "label_fixed_header"
        assert response.json()["detail"]["params"] == {
            "field": "coordinates",
            "name": "coordenadas parcela",
        }

    @pytest.mark.parametrize(
        "label", [{"es": "Región", "en": "Region"}, {"es": "  REGIÓN", "en": "x"}]
    )
    def test_a_builtin_keeps_its_own_fixed_header(
        self, client, admin_headers, colombia, label
    ):
        response = client.put(
            "/admin/reports/eudr/fields/region",
            json={"label": label},
            headers=admin_headers,
        )
        assert response.status_code == 200
        assert response.json()["label"] == {
            language: " ".join(text.split()) for language, text in label.items()
        }

    def test_inner_spaces_do_not_make_a_label_different(
        self, client, admin_headers, colombia
    ):
        write_fields(colombia.root, [lote(label={"es": "Lote A", "en": "Lot A"})])
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(es="Lote  A", en="Other"),
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert response.json()["detail"]["code"] == "label_used"
        assert response.json()["detail"]["params"] == {"field": "lote"}

    @pytest.fixture
    def parcela(self, client, admin_headers, colombia):
        write_fields(colombia.root, [lote()])
        response = client.put(
            "/admin/reports/eudr/fields/lote",
            json=update_body(label={"es": "Parcela", "en": "Plot"}),
            headers=admin_headers,
        )
        assert response.status_code == 200

    @pytest.mark.parametrize("es", ["Lote", " LOTE "])
    def test_another_custom_fields_key_is_refused(
        self, client, admin_headers, colombia, parcela, es
    ):
        before = raw_bytes(colombia.root)
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(es=es, en="Something"),
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert response.json()["detail"]["code"] == "label_is_key"
        assert response.json()["detail"]["params"] == {"field": "lote"}
        assert raw_bytes(colombia.root) == before

    def test_another_custom_fields_key_is_refused_on_an_edit(
        self, client, admin_headers, colombia, parcela
    ):
        client.post(
            "/admin/reports/eudr/fields", json=create_body(), headers=admin_headers
        )
        response = client.put(
            "/admin/reports/eudr/fields/certificac",
            json=update_body(label={"es": "Otro", "en": "LOTE"}),
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert response.json()["detail"]["code"] == "label_is_key"
        assert response.json()["detail"]["params"] == {"field": "lote"}

    def test_a_field_may_use_its_own_key_as_a_label(
        self, client, admin_headers, colombia, parcela
    ):
        response = client.put(
            "/admin/reports/eudr/fields/lote",
            json=update_body(label={"es": "lote", "en": "Lote"}),
            headers=admin_headers,
        )
        assert response.status_code == 200
        assert response.json()["label"] == {"es": "lote", "en": "Lote"}

    def test_a_new_key_is_never_another_fields_label(
        self, client, admin_headers, colombia
    ):
        write_fields(colombia.root, [lote("variedad")])
        client.put(
            "/admin/reports/eudr/fields/variedad",
            json=update_body(label={"es": "Variedades", "en": "Varieties"}),
            headers=admin_headers,
        )
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(es="Variedades de café", en="Coffee varieties"),
            headers=admin_headers,
        )
        assert response.status_code == 201
        assert response.json()["id"] == "variedad_2"

    @pytest.mark.parametrize("text", ["Lote\nA", "Lote\r\nA", "Lote\rA"])
    @pytest.mark.parametrize("language", ["es", "en"])
    def test_a_label_with_a_line_break_is_refused(
        self, client, admin_headers, colombia, with_field, text, language
    ):
        label = {"es": "Uno", "en": "One", language: text}
        before = raw_bytes(colombia.root)
        created = client.post(
            "/admin/reports/eudr/fields",
            json={"label": label, "type": "text"},
            headers=admin_headers,
        )
        edited = client.put(
            "/admin/reports/eudr/fields/certificac",
            json=update_body(label=label),
            headers=admin_headers,
        )
        assert created.status_code == edited.status_code == 400
        for response in (created, edited):
            assert response.json()["detail"]["code"] == "label_line_break"
            assert response.json()["detail"]["params"] == {}
            assert "line break" in response.json()["detail"]["message"]
        assert raw_bytes(colombia.root) == before

    def test_restoring_a_default_label_still_works(
        self, client, admin_headers, colombia
    ):
        client.put(
            "/admin/reports/eudr/fields/region",
            json={"label": {"es": "Departamento", "en": "Department"}},
            headers=admin_headers,
        )
        response = client.put(
            "/admin/reports/eudr/fields/region",
            json={"label": None},
            headers=admin_headers,
        )
        assert response.status_code == 200
        assert response.json()["label"] == {"es": "Región", "en": "Region"}

    @pytest.mark.skipif(READER_NAMES_PATH is None, reason="apps/web is absent")
    def test_the_list_equals_the_web_readers(self):
        assert READER_NAMES_PATH is not None
        web = json.loads(READER_NAMES_PATH.read_text(encoding="utf-8"))
        assert {c: list(n) for c, n in READER_HEADER_NAMES.items()} == web


# name -> what the 400 names: the field the name belongs to, or the property
GEO_NAME_CASES = [
    ("CANTIDAD", "production"),
    ("ProducerName", "producer"),
    ("productionDate", "productionDate"),
    ("PAIS", "country"),
    ("DOC1_URL", "documents"),
    ("Status", "status"),
    ("ProductionPlace", "ProductionPlace"),
    ("Justificación", "Justificación"),
    ("justification", "Justification"),
    ("  cultivo ", "cropType"),
    *(
        case
        for es, en in VALIDATION_EXPORT_HEADERS.values()
        for case in ((es, es), (en.upper(), en))
    ),
]


def assert_reserved_name(detail, named):
    """A field's geo name is refused with that field; a name the exports write, with
    the name alone."""
    if detail["code"] == "label_geo_name":
        assert detail["params"]["field"] == named
    else:
        assert detail["code"] == "label_export_name"
        assert detail["params"] == {"name": named}
    assert f"'{named}'" in detail["message"]


class TestGeoAttributeNames:
    def test_a_geo_file_name_answers_its_field_and_the_name(
        self, client, admin_headers, colombia
    ):
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(es="CANTIDAD", en="Quantity"),
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert response.json()["detail"] == {
            "code": "label_geo_name",
            "message": "The label is a geo file attribute name of field 'production'",
            "params": {"field": "production", "name": "CANTIDAD"},
        }

    @pytest.fixture
    def with_field(self, client, admin_headers, colombia):
        client.post(
            "/admin/reports/eudr/fields", json=create_body(), headers=admin_headers
        )

    @pytest.mark.parametrize("language", ["es", "en"])
    @pytest.mark.parametrize(("name", "named"), GEO_NAME_CASES)
    def test_a_label_equal_to_a_reserved_name_is_refused_on_create(
        self, client, admin_headers, colombia, name, named, language
    ):
        write_fields(colombia.root, [lote()])
        before = raw_bytes(colombia.root)
        label = {"es": "Libre", "en": "Free", language: name}
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(es=label["es"], en=label["en"]),
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert_reserved_name(response.json()["detail"], named)
        assert raw_bytes(colombia.root) == before

    @pytest.mark.parametrize("language", ["es", "en"])
    @pytest.mark.parametrize(("name", "named"), GEO_NAME_CASES)
    def test_a_label_equal_to_a_reserved_name_is_refused_on_an_edit(
        self, client, admin_headers, colombia, with_field, name, named, language
    ):
        before = raw_bytes(colombia.root)
        label = {"es": "Libre", "en": "Free", language: name}
        response = client.put(
            "/admin/reports/eudr/fields/certificac",
            json=update_body(label=label),
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert_reserved_name(response.json()["detail"], named)
        assert raw_bytes(colombia.root) == before

    def test_the_old_result_comment_name_is_free(self, client, admin_headers, colombia):
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(es="Comentario", en="Comment"),
            headers=admin_headers,
        )
        assert response.status_code == 201

    @pytest.mark.parametrize(
        ("es", "key"),
        [
            ("Cultivo.", "cultivo_2"),
            ("Área (ha)", "area_ha_2"),
            ("Status:", "status_2"),
            ("Comentarios", "comentario"),
            ("Justificaciones", "justificac"),
        ],
    )
    def test_a_key_is_never_a_reserved_name(
        self, client, admin_headers, colombia, es, key
    ):
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body(es=es, en=f"English {es}"),
            headers=admin_headers,
        )
        assert response.status_code == 201
        assert response.json()["id"] == key

    @pytest.mark.parametrize(
        ("key", "label"),
        [
            ("association", {"es": "ASOCIACION", "en": "Cooperative"}),
            ("region", {"es": "REGION", "en": "Region"}),
        ],
    )
    def test_a_builtin_keeps_its_own_geo_file_name(
        self, client, admin_headers, colombia, key, label
    ):
        response = client.put(
            f"/admin/reports/eudr/fields/{key}",
            json={"label": label},
            headers=admin_headers,
        )
        assert response.status_code == 200
        assert response.json()["label"] == label

    def test_a_saved_conflicting_field_stays_valid(
        self, client, admin_headers, colombia
    ):
        write_fields(
            colombia.root, [lote("cultivo", label={"es": "Cultivo", "en": "Crop"})]
        )
        assert "cultivo" in ids(public_fields(client))
        response = client.put(
            "/admin/reports/eudr/fields/cultivo",
            json={"required": True},
            headers=admin_headers,
        )
        assert response.status_code == 200
        entry = next(e for e in stored(colombia.root) if e["id"] == "cultivo")
        assert entry["required"] is True
        assert "cultivo" in ids(public_fields(client))

    def test_a_saved_conflicting_field_can_have_only_its_example_edited(
        self, client, admin_headers, colombia
    ):
        label = {"es": "Cultivo", "en": "Crop"}
        write_fields(colombia.root, [lote("cultivo", label=label)])
        response = client.put(
            "/admin/reports/eudr/fields/cultivo",
            json={"label": label, "example": EXAMPLE},
            headers=admin_headers,
        )
        assert response.status_code == 200
        entry = next(e for e in stored(colombia.root) if e["id"] == "cultivo")
        assert (entry["label"], entry["example"]) == (label, EXAMPLE)

    def test_a_changed_label_of_a_saved_conflicting_field_is_validated(
        self, client, admin_headers, colombia
    ):
        write_fields(
            colombia.root, [lote("cultivo", label={"es": "Cultivo", "en": "Crop"})]
        )
        before = raw_bytes(colombia.root)
        response = client.put(
            "/admin/reports/eudr/fields/cultivo",
            json={"label": {"es": "Cultivo", "en": "Crop variety"}},
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert response.json()["detail"]["code"] == "label_geo_name"
        assert response.json()["detail"]["params"]["field"] == "cropType"
        assert raw_bytes(colombia.root) == before

    @pytest.mark.skipif(GEO_NAMES_PATH is None, reason="apps/web is absent")
    def test_the_lists_equal_the_web_names(self):
        assert GEO_NAMES_PATH is not None
        web = json.loads(GEO_NAMES_PATH.read_text(encoding="utf-8"))
        assert {c: list(n) for c, n in GEO_ATTRIBUTE_NAMES.items()} == web[
            "geoAttributes"
        ]
        assert list(GEOJSON_EXPORT_PROPERTIES) == web["geoJsonExportProperties"]
        assert (
            dict(zip(("es", "en"), RESULT_COMMENT_HEADERS))
            == web["resultCommentHeaders"]
        )
        assert {c: list(n) for c, n in VALIDATION_EXPORT_HEADERS.items()} == web[
            "validationExportHeaders"
        ]


class TestEnabled:
    def test_disable_association(self, client, admin_headers, colombia):
        response = client.patch(
            "/admin/reports/eudr/fields/association",
            json={"enabled": False},
            headers=admin_headers,
        )
        assert response.status_code == 200
        assert (
            response.json()["enabled"],
            response.json()["required"],
            response.json()["inReport"],
        ) == (False, False, False)
        by_id = {field["id"]: field for field in public_fields(client)}
        assert by_id["association"]["enabled"] is False
        assert by_id["association"]["inReport"] is False

    def test_stored_flags_stay_when_disabled(self, client, admin_headers, colombia):
        write_fields(colombia.root, [lote(required=True)])
        client.patch(
            "/admin/reports/eudr/fields/lote",
            json={"enabled": False},
            headers=admin_headers,
        )
        entry = next(e for e in stored(colombia.root) if e["id"] == "lote")
        assert entry["required"] is True and entry["enabled"] is False
        response = client.patch(
            "/admin/reports/eudr/fields/lote",
            json={"enabled": True},
            headers=admin_headers,
        )
        assert response.json()["required"] is True

    def test_unknown_key_is_404(self, client, admin_headers, colombia):
        response = client.patch(
            "/admin/reports/eudr/fields/nope",
            json={"enabled": False},
            headers=admin_headers,
        )
        assert response.status_code == 404


class TestOrder:
    def put_order(self, client, headers, order):
        return client.put(
            "/admin/reports/eudr/fields", json={"order": order}, headers=headers
        )

    def test_move_a_core_field(self, client, admin_headers, colombia):
        order = [i for i in DEFAULT_ORDER if i != "cropType"]
        order.insert(order.index("producer") + 1, "cropType")
        response = self.put_order(client, admin_headers, order)
        assert response.status_code == 200
        assert ids(response.json()["fields"]) == order
        assert ids(public_fields(client)) == order
        assert response.json()["isDefault"] is False

    def test_order_includes_custom_and_disabled(self, client, admin_headers, colombia):
        write_fields(colombia.root, [lote(enabled=False)])
        order = ["lote", *DEFAULT_ORDER]
        assert self.put_order(client, admin_headers, order).status_code == 200
        assert ids(public_fields(client)) == order

    def test_missing_unknown_and_repeated_ids(self, client, admin_headers, colombia):
        write_fields(colombia.root, [lote()])
        before = raw_bytes(colombia.root)
        full = [*DEFAULT_ORDER, "lote"]
        missing = self.put_order(client, admin_headers, full[:-1])
        assert missing.status_code == 400
        assert "missing: lote" in missing.json()["detail"]
        unknown = self.put_order(client, admin_headers, [*full, "ghost"])
        assert "unknown: ghost" in unknown.json()["detail"]
        repeated = self.put_order(client, admin_headers, [*full, "id"])
        assert "repeated: id" in repeated.json()["detail"]
        assert raw_bytes(colombia.root) == before
        assert ids(public_fields(client)) == ["lote", *DEFAULT_ORDER]

    def test_too_many_ids_is_422(self, client, admin_headers, colombia):
        assert self.put_order(client, admin_headers, ["id"] * 65).status_code == 422


class TestDelete:
    @pytest.fixture
    def with_field(self, client, admin_headers, colombia):
        client.post(
            "/admin/reports/eudr/fields", json=create_body(), headers=admin_headers
        )

    def delete(self, client, headers, key="certificac"):
        return client.delete(f"/admin/reports/eudr/fields/{key}", headers=headers)

    def test_deleting_leaves_a_tombstone_in_place(
        self, client, admin_headers, colombia, with_field
    ):
        write_fields(colombia.root, [*stored(colombia.root), lote()])
        response = self.delete(client, admin_headers)
        assert response.status_code == 200
        body = response.json()
        assert "certificac" not in ids(body["fields"])
        assert ids(body["fields"])[-1] == "lote"
        assert body["isDefault"] is False
        assert "certificac" not in ids(public_fields(client))
        entries = stored(colombia.root)
        position = [entry["id"] for entry in entries].index("certificac")
        assert entries[position] == {"id": "certificac", "deleted": True}
        assert entries[position + 1]["id"] == "lote"

    @pytest.mark.parametrize("flags", [{"enabled": False}, {"required": True}])
    def test_a_disabled_or_required_field_can_be_deleted(
        self, client, admin_headers, colombia, flags
    ):
        write_fields(colombia.root, [lote(**flags)])
        assert self.delete(client, admin_headers, "lote").status_code == 200
        assert stored(colombia.root)[0] == {"id": "lote", "deleted": True}

    @pytest.mark.parametrize("key", ["region", "association"])
    def test_a_builtin_field_is_taken_out_in_place(
        self, client, admin_headers, colombia, key
    ):
        write_fields(colombia.root, [lote()])
        response = self.delete(client, admin_headers, key)
        assert response.status_code == 200
        body = response.json()
        assert key not in ids(body["fields"])
        assert ids(body["availableBuiltins"]) == [key]
        position = [entry["id"] for entry in stored(colombia.root)].index(key)
        assert stored(colombia.root)[position] == {
            "id": key,
            "enabled": False,
            "removed": True,
        }
        public = {item["id"]: item for item in public_fields(client)}
        assert public[key]["enabled"] is False and public[key]["inReport"] is False

    @pytest.mark.parametrize("key", ["cropType", "production", "productionDate"])
    def test_the_eudr_minimum_cant_be_taken_out(
        self, client, admin_headers, colombia, key
    ):
        write_fields(colombia.root, [lote()])
        before = raw_bytes(colombia.root)
        response = self.delete(client, admin_headers, key)
        assert response.status_code == 400
        assert "EUDR minimum" in response.json()["detail"]
        assert raw_bytes(colombia.root) == before

    def test_a_taken_out_field_cant_be_edited_and_comes_back_last(
        self, client, admin_headers, colombia
    ):
        self.delete(client, admin_headers, "region")
        path = "/admin/reports/eudr/fields/region"
        put = client.put(path, json=update_body(label=None), headers=admin_headers)
        patch = client.patch(path, json={"enabled": True}, headers=admin_headers)
        assert (put.status_code, patch.status_code) == (404, 404)

        added = client.post(
            "/admin/reports/eudr/fields/builtin",
            json={"id": "region"},
            headers=admin_headers,
        )
        assert added.status_code == 200
        body = added.json()
        assert body["availableBuiltins"] == []
        assert ids(body["fields"])[-1] == "region"
        assert stored(colombia.root)[-1] == {
            "id": "region",
            "enabled": True,
            "required": False,
            "in_report": True,
        }
        region = {item["id"]: item for item in public_fields(client)}["region"]
        assert (region["enabled"], region["required"], region["inReport"]) == (
            True,
            False,
            True,
        )

    def test_a_builtin_in_the_report_cant_be_added_again(
        self, client, admin_headers, colombia
    ):
        response = client.post(
            "/admin/reports/eudr/fields/builtin",
            json={"id": "region"},
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert not (colombia.root / "fields.json").exists()

    def test_a_removed_builtin_stays_after_a_reorder(
        self, client, admin_headers, colombia
    ):
        write_fields(
            colombia.root,
            [lote(), {"id": "certificac", "deleted": True}, lote("otro")],
        )
        self.delete(client, admin_headers, "region")
        order = ["otro", *[k for k in DEFAULT_ORDER if k != "region"], "lote"]
        response = client.put(
            "/admin/reports/eudr/fields",
            json={"order": order},
            headers=admin_headers,
        )
        assert response.status_code == 200
        assert ids(response.json()["fields"]) == order
        after = stored(colombia.root)
        assert [e["id"] for e in after][: len(order)] == order
        assert after[len(order)] == {"id": "region", "enabled": False, "removed": True}
        assert after[-1] == {"id": "certificac", "deleted": True}

    def test_a_core_field_is_refused(self, client, admin_headers, colombia):
        write_fields(colombia.root, [lote()])
        before = raw_bytes(colombia.root)
        for key in ("producer", "documents"):
            response = self.delete(client, admin_headers, key)
            assert response.status_code == 400
            assert "core" in response.json()["detail"]
        assert raw_bytes(colombia.root) == before

    def test_another_countrys_field_is_404(
        self, client, admin_headers, colombia, country_root
    ):
        ecuador = country_root.root / "EC"
        write_fields(ecuador, [lote("soloec")])
        before = raw_bytes(ecuador)
        assert self.delete(client, admin_headers, "soloec").status_code == 404
        assert raw_bytes(ecuador) == before

    def test_unknown_and_already_deleted_keys_are_404(
        self, client, admin_headers, colombia, with_field
    ):
        assert self.delete(client, admin_headers, "ghost").status_code == 404
        assert self.delete(client, admin_headers).status_code == 200
        assert self.delete(client, admin_headers).status_code == 404

    def test_a_deleted_field_cannot_be_edited(
        self, client, admin_headers, colombia, with_field
    ):
        self.delete(client, admin_headers)
        before = raw_bytes(colombia.root)
        put = client.put(
            "/admin/reports/eudr/fields/certificac",
            json=update_body(),
            headers=admin_headers,
        )
        patch = client.patch(
            "/admin/reports/eudr/fields/certificac",
            json={"enabled": True},
            headers=admin_headers,
        )
        assert (put.status_code, patch.status_code) == (404, 404)
        assert raw_bytes(colombia.root) == before

    def test_an_invalid_file_is_409_and_unchanged(
        self, client, admin_headers, colombia
    ):
        write_fields(colombia.root, [lote(type="list")])
        before = raw_bytes(colombia.root)
        assert self.delete(client, admin_headers, "lote").status_code == 409
        assert raw_bytes(colombia.root) == before

    def test_it_needs_a_token(self, client, colombia):
        assert client.delete("/admin/reports/eudr/fields/lote").status_code == 401

    def test_the_key_stays_reserved(self, client, admin_headers, colombia, with_field):
        self.delete(client, admin_headers)
        created = client.post(
            "/admin/reports/eudr/fields", json=create_body(), headers=admin_headers
        )
        assert created.status_code == 201
        assert created.json()["id"] == "certific_2"

    def test_the_labels_are_free_again(
        self, client, admin_headers, colombia, with_field
    ):
        self.delete(client, admin_headers)
        response = client.post(
            "/admin/reports/eudr/fields",
            json=create_body("Certificación RFA"),
            headers=admin_headers,
        )
        assert response.status_code == 201

    def test_a_deletion_frees_a_place_under_the_cap(
        self, client, admin_headers, colombia
    ):
        write_fields(colombia.root, [lote(f"f{n}") for n in range(10)])
        full = client.post(
            "/admin/reports/eudr/fields", json=create_body(), headers=admin_headers
        )
        assert full.status_code == 400
        assert self.delete(client, admin_headers, "f0").status_code == 200
        created = client.post(
            "/admin/reports/eudr/fields", json=create_body(), headers=admin_headers
        )
        assert created.status_code == 201

    def test_unrelated_writes_keep_the_tombstone(
        self, client, admin_headers, colombia, with_field
    ):
        assert self.delete(client, admin_headers).status_code == 200
        tombstone = {"id": "certificac", "deleted": True}
        patched = client.patch(
            "/admin/reports/eudr/fields/region",
            json={"enabled": False},
            headers=admin_headers,
        )
        assert patched.status_code == 200
        assert tombstone in stored(colombia.root)
        created = client.post(
            "/admin/reports/eudr/fields",
            json=create_body("Otro"),
            headers=admin_headers,
        )
        assert created.status_code == 201
        assert tombstone in stored(colombia.root)
        order = [f["id"] for f in public_fields(client)][::-1]
        assert (
            client.put(
                "/admin/reports/eudr/fields",
                json={"order": order},
                headers=admin_headers,
            ).status_code
            == 200
        )
        assert stored(colombia.root).count(tombstone) == 1

    def test_reorder_after_a_deletion_keeps_the_tombstone_last(
        self, client, admin_headers, colombia, with_field
    ):
        self.delete(client, admin_headers)
        order = [f["id"] for f in public_fields(client)][::-1]
        response = client.put(
            "/admin/reports/eudr/fields", json={"order": order}, headers=admin_headers
        )
        assert response.status_code == 200
        assert ids(response.json()["fields"]) == order
        assert stored(colombia.root)[-1] == {"id": "certificac", "deleted": True}

    def test_an_order_naming_the_deleted_key_is_400(
        self, client, admin_headers, colombia, with_field
    ):
        self.delete(client, admin_headers)
        before = raw_bytes(colombia.root)
        order = [*(f["id"] for f in public_fields(client)), "certificac"]
        response = client.put(
            "/admin/reports/eudr/fields", json={"order": order}, headers=admin_headers
        )
        assert response.status_code == 400
        assert "unknown: certificac" in response.json()["detail"]
        assert raw_bytes(colombia.root) == before


class TestFileIntegrity:
    def test_unknown_keys_survive(self, client, admin_headers, colombia):
        write_fields(
            colombia.root,
            [
                {"id": "region", "enabled": True, "hint": "x"},
                lote(note="keep"),
            ],
        )
        client.patch(
            "/admin/reports/eudr/fields/association",
            json={"enabled": False},
            headers=admin_headers,
        )
        client.put(
            "/admin/reports/eudr/fields/lote",
            json=update_body(label=lote()["label"], required=True),
            headers=admin_headers,
        )
        entries = {entry["id"]: entry for entry in stored(colombia.root)}
        assert entries["region"]["hint"] == "x"
        assert entries["lote"]["note"] == "keep"
        assert entries["lote"]["required"] is True

    def test_invalid_file_is_not_overwritten(self, client, admin_headers, colombia):
        write_fields(colombia.root, [lote(), lote()])
        before = raw_bytes(colombia.root)
        response = client.post(
            "/admin/reports/eudr/fields", json=create_body(), headers=admin_headers
        )
        assert response.status_code == 409
        assert "fixed on the share" in response.json()["detail"]
        assert raw_bytes(colombia.root) == before
        assert ids(public_fields(client)) == list(DEFAULT_ORDER)

    def test_every_write_refuses_an_invalid_file(self, client, admin_headers, colombia):
        write_fields(colombia.root, [lote(type="list")])
        before = raw_bytes(colombia.root)
        responses = [
            client.put(
                "/admin/reports/eudr/fields/region",
                json=update_body(label=None),
                headers=admin_headers,
            ),
            client.patch(
                "/admin/reports/eudr/fields/region",
                json={"enabled": False},
                headers=admin_headers,
            ),
            client.put(
                "/admin/reports/eudr/fields",
                json={"order": list(DEFAULT_ORDER)},
                headers=admin_headers,
            ),
        ]
        assert [r.status_code for r in responses] == [409, 409, 409]
        assert raw_bytes(colombia.root) == before

    @pytest.mark.parametrize("content", ["not json", '{"id": "region"}'])
    def test_unreadable_file_is_not_overwritten(
        self, client, admin_headers, colombia, content
    ):
        write_fields(colombia.root, content)
        response = client.post(
            "/admin/reports/eudr/fields", json=create_body(), headers=admin_headers
        )
        assert response.status_code == 409
        assert (colombia.root / "fields.json").read_text() == content

    def test_each_write_is_read_back_at_once(self, client, admin_headers, colombia):
        client.post(
            "/admin/reports/eudr/fields", json=create_body(), headers=admin_headers
        )
        assert public_fields(client)[-1]["id"] == "certificac"
        client.patch(
            "/admin/reports/eudr/fields/certificac",
            json={"enabled": False},
            headers=admin_headers,
        )
        assert public_fields(client)[-1]["enabled"] is False
        client.patch(
            "/admin/reports/eudr/fields/certificac",
            json={"enabled": True},
            headers=admin_headers,
        )
        assert public_fields(client)[-1]["enabled"] is True


def test_admin_of_another_country_writes_its_own_file(client, colombia, country_root):
    token = login(client, passkey=COUNTRY_PASSKEYS["EC"]).json()["token"]
    client.post("/admin/reports/eudr/fields", json=create_body(), headers=bearer(token))
    assert (country_root.root / "EC" / "fields.json").exists()
    assert not (colombia.root / "fields.json").exists()


class TestEudrMinimum:
    def test_label_on_a_production_field_is_400(self, client, admin_headers, colombia):
        response = client.put(
            "/admin/reports/eudr/fields/cropType",
            json=update_body(),
            headers=admin_headers,
        )
        assert response.status_code == 400
        assert not (colombia.root / "fields.json").exists()

    def test_eudr_minimum_is_refused(self, client, admin_headers, colombia):
        write_fields(colombia.root, [lote()])
        before = raw_bytes(colombia.root)
        attempts = [
            client.patch(
                "/admin/reports/eudr/fields/cropType",
                json={"enabled": False},
                headers=admin_headers,
            ),
            client.put(
                "/admin/reports/eudr/fields/production",
                json={"required": False},
                headers=admin_headers,
            ),
            client.put(
                "/admin/reports/eudr/fields/productionDate",
                json={"inReport": False},
                headers=admin_headers,
            ),
        ]
        for response in attempts:
            assert response.status_code == 400
            assert "EUDR minimum" in response.json()["detail"]
        assert raw_bytes(colombia.root) == before

    def test_the_minimum_can_be_kept(self, client, admin_headers, colombia):
        response = client.put(
            "/admin/reports/eudr/fields/production",
            json={"required": True, "inReport": True},
            headers=admin_headers,
        )
        assert response.status_code == 200


def test_the_old_route_is_gone(client, admin_headers, colombia):
    response = client.get("/admin/fields", headers=admin_headers)
    assert response.status_code == 404
