"""Field administration of a report other than EUDR: `/admin/reports/{id}/fields`
writes the report's `reports.json` entry for flags, membership and order, and the
catalogue (`fields.json`) for definitions."""

import json

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.modules.layers.store import LayerStore
from tests.modules.admin.test_fields import (
    create_body,
    ids,
    public_fields,
    raw_bytes,
    update_body,
)
from tests.modules.layers.test_reports import (
    CORE_IDS,
    custom,
    get_reports,
    report,
    write_fields,
    write_reports,
)

PATH = "/admin/reports/organico/fields"
LABEL = {"es": "Departamento", "en": "Department"}


def entries(*items: str | dict) -> list[dict]:
    """A report's `fields`: the core ones, then `items` (an id, or a full entry)."""
    return [
        *({"id": key} for key in CORE_IDS),
        *({"id": item} if isinstance(item, str) else item for item in items),
    ]


@pytest.fixture
def organico(colombia, country_root):
    """CO's unpublished-or-not `organico` report with only the core fields."""

    def seed(*items: str | dict, catalogue=None):
        if catalogue is not None:
            write_fields(country_root, catalogue)
        write_reports(
            country_root,
            [report(fields=entries(*items))],
        )

    seed()
    colombia.seed = seed
    colombia.country_root = country_root
    return colombia


def reports_file(colombia) -> list[dict]:
    return json.loads((colombia.root / "reports.json").read_text())


def organico_entry(colombia) -> dict:
    return next(e for e in reports_file(colombia) if e["id"] == "organico")


def by_key(fields: list[dict]) -> dict[str, dict]:
    return {field["id"]: field for field in fields}


def listed(client, headers, report_id="organico") -> list[dict]:
    response = client.get(f"/admin/reports/{report_id}/fields", headers=headers)
    assert response.status_code == 200
    return response.json()["fields"]


def stored_flags(colombia, key) -> dict:
    return next(f for f in organico_entry(colombia)["fields"] if f["id"] == key)


class TestList:
    def test_another_reports_fields(self, client, admin_headers, organico):
        fields = listed(client, admin_headers)

        assert [f["id"] for f in fields if f["enabled"]] == CORE_IDS
        assert ids(fields[: len(CORE_IDS)]) == CORE_IDS
        assert not any(f["enabled"] for f in fields if f["id"] not in CORE_IDS)
        assert sorted(ids(fields)) == sorted(ids(public_fields(client)))

    def test_it_serves_the_catalogue_state(self, client, admin_headers, organico):
        body = client.get(PATH, headers=admin_headers).json()

        assert body["isDefault"] is True and body["readable"] is True

    def test_unknown_report_is_404(self, client, admin_headers, organico):
        for method, path, payload in [
            ("get", "/admin/reports/nope/fields", None),
            ("post", "/admin/reports/nope/fields", create_body()),
            ("put", "/admin/reports/nope/fields", {"order": []}),
            ("put", "/admin/reports/nope/fields/region", update_body(label=None)),
            ("patch", "/admin/reports/nope/fields/region", {"enabled": True}),
            ("delete", "/admin/reports/nope/fields/region", None),
        ]:
            kwargs = {"json": payload} if payload is not None else {}
            response = getattr(client, method)(path, headers=admin_headers, **kwargs)
            assert response.status_code == 404, path

    def test_a_deleted_report_is_404(self, client, admin_headers, country_root):
        write_reports(country_root, [{"id": "organico", "deleted": True}])

        assert client.get(PATH, headers=admin_headers).status_code == 404

    def test_a_rejected_report_is_404(self, client, admin_headers, country_root):
        write_reports(
            country_root,
            [report(fields=[{"id": "ghost"}])],
        )

        assert client.get(PATH, headers=admin_headers).status_code == 404

    def test_requires_a_session(self, client, organico):
        assert client.get(PATH).status_code == 401


class TestFlags:
    def test_flags_dont_touch_the_catalogue(self, client, admin_headers, organico):
        organico.seed("cropType", catalogue=[custom()])
        before = raw_bytes(organico.root)
        public_before = public_fields(client)

        response = client.put(
            f"{PATH}/cropType", json={"required": True}, headers=admin_headers
        )

        assert response.status_code == 200
        assert raw_bytes(organico.root) == before
        assert stored_flags(organico, "cropType")["required"] is True
        assert public_fields(client) == public_before

    def test_flags_of_one_report_stay_there(self, client, admin_headers, organico):
        organico.seed("cropType")
        eudr_before = listed(client, admin_headers, "eudr")

        client.put(f"{PATH}/cropType", json={"required": True}, headers=admin_headers)

        assert listed(client, admin_headers, "eudr") == eudr_before
        assert by_key(get_reports()[1]["fields"])["cropType"]["required"] is True

    def test_adding_a_field_to_a_report(self, client, admin_headers, organico):
        response = client.patch(
            f"{PATH}/region", json={"enabled": True}, headers=admin_headers
        )

        assert response.status_code == 200
        assert response.json()["enabled"] is True
        assert [f["id"] for f in organico_entry(organico)["fields"]][-1] == "region"
        fields = listed(client, admin_headers)
        assert [f["id"] for f in fields if f["enabled"]] == [*CORE_IDS, "region"]
        region = by_key(fields)["region"]
        assert (region["required"], region["inReport"]) == (False, True)

    def test_removing_a_field_from_a_report(self, client, admin_headers, organico):
        organico.seed("region")

        client.patch(f"{PATH}/region", json={"enabled": False}, headers=admin_headers)

        assert by_key(listed(client, admin_headers))["region"]["enabled"] is False
        assert by_key(public_fields(client))["region"]["enabled"] is True

    def test_flags_of_an_unlisted_field_are_added(
        self, client, admin_headers, organico
    ):
        response = client.put(
            f"{PATH}/association", json={"required": True}, headers=admin_headers
        )

        assert response.status_code == 200
        assert stored_flags(organico, "association") == {
            "id": "association",
            "enabled": False,
            "required": True,
        }
        assert response.json()["enabled"] is False

    def test_core_field_is_locked(self, client, admin_headers, organico):
        before = (organico.root / "reports.json").read_bytes()
        put = client.put(f"{PATH}/producer", json=update_body(), headers=admin_headers)
        patch = client.patch(
            f"{PATH}/documents", json={"enabled": False}, headers=admin_headers
        )

        assert (put.status_code, patch.status_code) == (400, 400)
        assert (organico.root / "reports.json").read_bytes() == before

    def test_a_label_edited_from_another_report(self, client, admin_headers, organico):
        organico.seed("region")
        before = (organico.root / "reports.json").read_bytes()

        response = client.put(
            f"{PATH}/region",
            json={"label": LABEL},
            headers=admin_headers,
        )

        assert response.status_code == 200
        entry = next(
            e for e in json.loads(raw_bytes(organico.root)) if e["id"] == "region"
        )
        assert entry["label"] == LABEL
        assert (organico.root / "reports.json").read_bytes() == before
        for fields in (public_fields(client), get_reports()[1]["fields"]):
            assert by_key(fields)["region"]["label"] == LABEL

    def test_unreadable_reports_file_is_409(self, client, admin_headers, organico):
        write_reports(organico.country_root, "not json")
        write_fields(organico.country_root, [custom()])
        fields_before = raw_bytes(organico.root)
        reports_before = (organico.root / "reports.json").read_bytes()

        response = client.patch(
            f"{PATH}/region", json={"enabled": True}, headers=admin_headers
        )

        assert response.status_code == 409
        assert raw_bytes(organico.root) == fields_before
        assert (organico.root / "reports.json").read_bytes() == reports_before

    def test_invalid_catalogue_is_409(self, client, admin_headers, organico):
        write_fields(organico.country_root, [custom(type="list")])

        response = client.patch(
            f"{PATH}/region", json={"enabled": True}, headers=admin_headers
        )

        assert response.status_code == 409


class TestOrder:
    def test_each_report_keeps_its_own_order(self, client, admin_headers, organico):
        eudr_order = ids(public_fields(client))
        order = listed(client, admin_headers)
        order = ["region", *[f["id"] for f in order if f["id"] != "region"]]

        response = client.put(PATH, json={"order": order}, headers=admin_headers)

        assert response.status_code == 200
        assert ids(response.json()["fields"]) == order
        assert ids(listed(client, admin_headers)) == order
        assert ids(public_fields(client)) == eudr_order
        assert [f["id"] for f in organico_entry(organico)["fields"]][0] == "region"

    def test_fields_out_of_the_report_are_stored_disabled(
        self, client, admin_headers, organico
    ):
        organico.seed({"id": "cropType", "required": True})
        order = ids(listed(client, admin_headers))

        client.put(PATH, json={"order": order}, headers=admin_headers)

        stored = organico_entry(organico)["fields"]
        assert [item["id"] for item in stored] == order
        assert {"id": "region", "enabled": False} in stored
        assert stored_flags(organico, "cropType") == {
            "id": "cropType",
            "required": True,
        }

    def test_a_bad_order_is_400(self, client, admin_headers, organico):
        order = ids(listed(client, admin_headers))
        before = (organico.root / "reports.json").read_bytes()
        bad = [
            order[1:],
            [*order, "ghost"],
            [*order, order[0]],
        ]

        for payload in bad:
            response = client.put(PATH, json={"order": payload}, headers=admin_headers)
            assert response.status_code == 400
        assert (organico.root / "reports.json").read_bytes() == before


class TestCreate:
    def test_created_from_another_report(self, client, admin_headers, organico):
        body = create_body("Lote", "Lot")

        response = client.post(PATH, json=body, headers=admin_headers)

        assert response.status_code == 201
        created = response.json()
        assert created["id"] == "lote"
        assert (created["enabled"], created["required"], created["inReport"]) == (
            True,
            False,
            True,
        )
        catalogue = json.loads(raw_bytes(organico.root))
        assert next(e for e in catalogue if e["id"] == "lote")["enabled"] is False
        assert [f["id"] for f in organico_entry(organico)["fields"]][-1] == "lote"
        assert by_key(public_fields(client))["lote"]["enabled"] is False
        assert [f["id"] for f in listed(client, admin_headers) if f["enabled"]][
            -1
        ] == "lote"

    def test_created_from_eudr_is_enabled_there_only(
        self, client, admin_headers, organico
    ):
        client.post(
            "/admin/reports/eudr/fields",
            json=create_body("Lote", "Lot"),
            headers=admin_headers,
        )

        assert by_key(public_fields(client))["lote"]["enabled"] is True
        assert by_key(listed(client, admin_headers))["lote"]["enabled"] is False

    def test_a_failed_second_write_after_a_creation(
        self, client, admin_headers, organico, monkeypatch
    ):
        def fail(self, mutate):
            raise OSError("share unavailable")

        quiet = TestClient(create_app(), raise_server_exceptions=False)
        with monkeypatch.context() as patched:
            patched.setattr(LayerStore, "update_reports", fail)
            response = quiet.post(
                PATH, json=create_body("Lote", "Lot"), headers=admin_headers
            )

        assert response.status_code == 500
        catalogue = json.loads(raw_bytes(organico.root))
        assert next(e for e in catalogue if e["id"] == "lote")["enabled"] is False
        lote = by_key(listed(client, admin_headers))["lote"]
        assert lote["enabled"] is False

    def test_the_cap_counts_the_whole_catalogue(self, client, admin_headers, organico):
        write_fields(
            organico.country_root,
            [custom(f"c{i}", label={"es": f"C{i}", "en": f"X{i}"}) for i in range(10)],
        )

        response = client.post(PATH, json=create_body(), headers=admin_headers)

        assert response.status_code == 400
        assert response.json()["detail"]["code"] == "custom_fields_cap"


class TestDelete:
    def test_deleting_a_field_used_by_several_reports(
        self, client, admin_headers, organico
    ):
        organico.seed("lote", catalogue=[custom()])
        write_reports(
            organico.country_root,
            [report(fields=entries("lote")), report("otro", fields=entries("lote"))],
        )
        client.patch(
            "/admin/reports/eudr/fields/lote",
            json={"enabled": True},
            headers=admin_headers,
        )

        response = client.delete(f"{PATH}/lote", headers=admin_headers)

        assert response.status_code == 200
        assert "lote" not in ids(response.json()["fields"])
        assert {"id": "lote", "deleted": True} in json.loads(raw_bytes(organico.root))
        for entry in reports_file(organico):
            assert "lote" not in [f["id"] for f in entry["fields"]]
        assert "lote" not in ids(public_fields(client))
        for item in get_reports():
            assert "lote" not in ids(item["fields"])

    def test_deleting_from_the_eudr_editor_also_leaves_other_reports(
        self, client, admin_headers, organico
    ):
        organico.seed("lote", catalogue=[custom()])

        response = client.delete(
            "/admin/reports/eudr/fields/lote", headers=admin_headers
        )

        assert response.status_code == 200
        assert "lote" not in [f["id"] for f in organico_entry(organico)["fields"]]

    def test_a_report_that_lists_nothing_is_left_alone(
        self, client, admin_headers, organico
    ):
        write_fields(organico.country_root, [custom()])
        before = (organico.root / "reports.json").read_bytes()

        client.delete(f"{PATH}/lote", headers=admin_headers)

        assert (organico.root / "reports.json").read_bytes() == before

    def test_edits_after_a_deletion_are_404(self, client, admin_headers, organico):
        organico.seed("lote", catalogue=[custom()])
        client.delete(f"{PATH}/lote", headers=admin_headers)

        for report_id in ("eudr", "organico"):
            path = f"/admin/reports/{report_id}/fields/lote"
            assert client.delete(path, headers=admin_headers).status_code == 404
            assert (
                client.put(path, json=update_body(), headers=admin_headers).status_code
                == 404
            )
            assert (
                client.patch(
                    path, json={"enabled": True}, headers=admin_headers
                ).status_code
                == 404
            )

    def test_builtin_and_core_fields_are_400(self, client, admin_headers, organico):
        for key in ("region", "cropType", "producer"):
            response = client.delete(f"{PATH}/{key}", headers=admin_headers)
            assert response.status_code == 400

    def test_unreadable_reports_file_is_409(self, client, admin_headers, organico):
        write_fields(organico.country_root, [custom()])
        write_reports(organico.country_root, "not json")
        before = raw_bytes(organico.root)

        response = client.delete(
            "/admin/reports/eudr/fields/lote", headers=admin_headers
        )

        assert response.status_code == 409
        assert raw_bytes(organico.root) == before


class TestOtherReportsMayRelaxTheMinimum:
    def test_crop_type_optional_and_out_of_the_report(
        self, client, admin_headers, organico
    ):
        organico.seed({"id": "cropType", "required": True})

        for body in ({"required": False}, {"inReport": False}):
            response = client.put(f"{PATH}/cropType", json=body, headers=admin_headers)
            assert response.status_code == 200

        crop = by_key(listed(client, admin_headers))["cropType"]
        assert (crop["enabled"], crop["required"], crop["inReport"]) == (
            True,
            False,
            False,
        )
        assert "label" not in stored_flags(organico, "cropType")
        assert not (organico.root / "fields.json").exists()

    def test_disabling_the_production(self, client, admin_headers, organico):
        organico.seed({"id": "production", "required": True})

        response = client.patch(
            f"{PATH}/production", json={"enabled": False}, headers=admin_headers
        )

        assert response.status_code == 200
        production = by_key(listed(client, admin_headers))["production"]
        assert (production["enabled"], production["required"]) == (False, False)
        assert production["inReport"] is False
        assert by_key(public_fields(client))["production"]["enabled"] is True

    def test_end_date_cant_be_enabled_without_the_start_date(
        self, client, admin_headers, organico
    ):
        organico.seed(
            {"id": "productionDate", "enabled": False},
            {"id": "productionDateEnd", "enabled": False},
        )
        before = (organico.root / "reports.json").read_bytes()

        response = client.patch(
            f"{PATH}/productionDateEnd", json={"enabled": True}, headers=admin_headers
        )

        assert response.status_code == 400
        assert (organico.root / "reports.json").read_bytes() == before

    def test_end_date_cant_be_required_with_an_optional_start(
        self, client, admin_headers, organico
    ):
        organico.seed("productionDate", "productionDateEnd")
        before = (organico.root / "reports.json").read_bytes()

        response = client.put(
            f"{PATH}/productionDateEnd", json={"required": True}, headers=admin_headers
        )

        assert response.status_code == 400
        assert "can't be required" in response.json()["detail"]
        assert (organico.root / "reports.json").read_bytes() == before

    def test_start_date_cant_be_optional_with_a_required_end(
        self, client, admin_headers, organico
    ):
        organico.seed(
            {"id": "productionDate", "required": True},
            {"id": "productionDateEnd", "required": True},
        )
        before = (organico.root / "reports.json").read_bytes()

        response = client.put(
            f"{PATH}/productionDate", json={"required": False}, headers=admin_headers
        )

        assert response.status_code == 400
        assert "can't be optional" in response.json()["detail"]
        assert (organico.root / "reports.json").read_bytes() == before

    def test_the_end_date_comes_back_with_the_start_date(
        self, client, admin_headers, organico
    ):
        organico.seed("productionDate", "productionDateEnd")
        for enabled in (False, True):
            response = client.patch(
                f"{PATH}/productionDate",
                json={"enabled": enabled},
                headers=admin_headers,
            )
            assert response.status_code == 200

        end = by_key(listed(client, admin_headers))["productionDateEnd"]
        assert end["enabled"] is True
