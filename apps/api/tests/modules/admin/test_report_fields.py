"""Field administration of a report other than EUDR: `/admin/reports/{id}/fields`
reads and writes only the report's own entry of `reports.json` (membership, order,
flags, custom field definitions and tombstones); `fields.json` is the EUDR report's."""

import json

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.modules.layers.fields import DEFAULT_ORDER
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
EUDR_PATH = "/admin/reports/eudr/fields"
LABEL = {"es": "Departamento", "en": "Department"}
BUILTIN_IDS = [key for key in DEFAULT_ORDER if key not in CORE_IDS]


def entries(*items: str | dict) -> list[dict]:
    """A report's `fields`: the core ones, then `items` (an id, or a full entry)."""
    return [
        *({"id": key} for key in CORE_IDS),
        *({"id": item} if isinstance(item, str) else item for item in items),
    ]


@pytest.fixture
def organico(colombia, country_root):
    """CO's `organico` report with only the core fields."""

    def seed(*items: str | dict, catalogue=None):
        if catalogue is not None:
            write_fields(country_root, catalogue)
        write_reports(country_root, [report(fields=entries(*items))])

    seed()
    colombia.seed = seed
    colombia.country_root = country_root
    return colombia


def reports_bytes(colombia) -> bytes:
    return (colombia.root / "reports.json").read_bytes()


def reports_file(colombia) -> list[dict]:
    return json.loads((colombia.root / "reports.json").read_text())


def organico_entry(colombia) -> dict:
    return next(e for e in reports_file(colombia) if e["id"] == "organico")


def stored_ids(colombia) -> list[str]:
    return [item["id"] for item in organico_entry(colombia)["fields"]]


def by_key(fields: list[dict]) -> dict[str, dict]:
    return {field["id"]: field for field in fields}


def body_of(client, headers, report_id="organico") -> dict:
    response = client.get(f"/admin/reports/{report_id}/fields", headers=headers)
    assert response.status_code == 200
    return response.json()


def listed(client, headers, report_id="organico") -> list[dict]:
    return body_of(client, headers, report_id)["fields"]


def stored_flags(colombia, key) -> dict:
    return next(f for f in organico_entry(colombia)["fields"] if f["id"] == key)


def add_builtin(client, headers, key, report_id="organico"):
    return client.post(
        f"/admin/reports/{report_id}/fields/builtin",
        json={"id": key},
        headers=headers,
    )


class TestList:
    def test_a_new_report_has_the_five_fixed_fields(
        self, client, admin_headers, organico
    ):
        organico.seed(catalogue=[custom()])

        body = body_of(client, admin_headers)

        assert ids(body["fields"]) == CORE_IDS
        assert all(f["enabled"] for f in body["fields"])
        assert ids(body["availableBuiltins"]) == BUILTIN_IDS
        assert not any(f["enabled"] for f in body["availableBuiltins"])
        assert "lote" not in ids(body["fields"]) + ids(body["availableBuiltins"])

    def test_it_serves_no_file_problem_for_a_stored_report(
        self, client, admin_headers, organico
    ):
        write_fields(organico.country_root, [custom(type="list")])

        body = body_of(client, admin_headers)

        assert body["isDefault"] is False and body["readable"] is True
        assert body["errors"] == []
        assert body_of(client, admin_headers, "eudr")["errors"]

    def test_builtins_in_the_report_are_not_available(
        self, client, admin_headers, organico
    ):
        organico.seed("region", {"id": "cropType", "enabled": False})

        body = body_of(client, admin_headers)

        assert ids(body["availableBuiltins"]) == [
            "productionDate",
            "productionDateEnd",
            "production",
            "association",
        ]
        assert by_key(body["fields"])["cropType"]["enabled"] is False
        assert ids(body["fields"])[-2:] == ["region", "cropType"]

    def test_another_reports_custom_field_is_not_listed(
        self, client, admin_headers, organico
    ):
        organico.seed(catalogue=[custom("lote")])

        assert "lote" in ids(public_fields(client))
        assert "lote" not in ids(listed(client, admin_headers))
        assert "lote" in ids(listed(client, admin_headers, "eudr"))

    def test_unknown_report_is_404(self, client, admin_headers, organico):
        for method, path, payload in [
            ("get", "/admin/reports/nope/fields", None),
            ("post", "/admin/reports/nope/fields", create_body()),
            ("post", "/admin/reports/nope/fields/builtin", {"id": "region"}),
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
        write_reports(country_root, [report(fields=[{"id": "ghost"}])])

        assert client.get(PATH, headers=admin_headers).status_code == 404

    def test_an_unreadable_reports_file_is_409(self, client, admin_headers, organico):
        write_reports(organico.country_root, "not json")

        assert client.get(PATH, headers=admin_headers).status_code == 409

    def test_requires_a_session(self, client, organico):
        assert client.get(PATH).status_code == 401
        assert client.post(f"{PATH}/builtin", json={"id": "region"}).status_code == 401


class TestFlags:
    def test_flags_dont_touch_fields_json(self, client, admin_headers, organico):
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

    def test_a_field_in_the_report_can_be_switched_off_and_on(
        self, client, admin_headers, organico
    ):
        organico.seed("region")

        off = client.patch(
            f"{PATH}/region", json={"enabled": False}, headers=admin_headers
        )

        assert off.status_code == 200 and off.json()["enabled"] is False
        assert by_key(listed(client, admin_headers))["region"]["enabled"] is False
        assert by_key(public_fields(client))["region"]["enabled"] is True
        on = client.patch(
            f"{PATH}/region", json={"enabled": True}, headers=admin_headers
        )
        assert on.json()["enabled"] is True

    @pytest.mark.parametrize(
        "call",
        [
            lambda c, h: c.patch(f"{PATH}/region", json={"enabled": True}, headers=h),
            lambda c, h: c.put(
                f"{PATH}/association", json={"required": True}, headers=h
            ),
        ],
    )
    def test_a_builtin_out_of_the_report_is_404_and_never_added(
        self, client, admin_headers, organico, call
    ):
        before = reports_bytes(organico)

        assert call(client, admin_headers).status_code == 404
        assert reports_bytes(organico) == before

    def test_core_field_is_locked(self, client, admin_headers, organico):
        before = reports_bytes(organico)
        put = client.put(f"{PATH}/producer", json=update_body(), headers=admin_headers)
        patch = client.patch(
            f"{PATH}/documents", json={"enabled": False}, headers=admin_headers
        )

        assert (put.status_code, patch.status_code) == (400, 400)
        assert reports_bytes(organico) == before

    def test_a_label_goes_to_the_reports_item(self, client, admin_headers, organico):
        organico.seed("region", catalogue=[custom()])
        before = raw_bytes(organico.root)

        response = client.put(
            f"{PATH}/region", json={"label": LABEL}, headers=admin_headers
        )

        assert response.status_code == 200
        assert stored_flags(organico, "region")["label"] == LABEL
        assert raw_bytes(organico.root) == before
        assert by_key(get_reports()[1]["fields"])["region"]["label"] == LABEL
        assert by_key(public_fields(client))["region"]["label"]["es"] == "Región"

    def test_a_null_label_restores_the_default(self, client, admin_headers, organico):
        organico.seed({"id": "region", "label": LABEL})

        response = client.put(
            f"{PATH}/region", json={"label": None}, headers=admin_headers
        )

        assert response.status_code == 200
        assert "label" not in stored_flags(organico, "region")
        assert response.json()["label"]["es"] == "Región"

    def test_a_custom_field_is_edited_in_its_item(
        self, client, admin_headers, organico
    ):
        organico.seed(custom("cert_org"), catalogue=[custom()])
        before = raw_bytes(organico.root)
        label = {"es": "Certificado", "en": "Certificate"}

        response = client.put(
            f"{PATH}/cert_org",
            json={"label": label, "example": None, "required": True},
            headers=admin_headers,
        )

        assert response.status_code == 200
        item = stored_flags(organico, "cert_org")
        assert item["label"] == label and item["required"] is True
        assert "example" not in item
        assert raw_bytes(organico.root) == before

    def test_unreadable_reports_file_is_409(self, client, admin_headers, organico):
        organico.seed("region", catalogue=[custom()])
        fields_before = raw_bytes(organico.root)
        write_reports(organico.country_root, "not json")
        reports_before = reports_bytes(organico)

        response = client.patch(
            f"{PATH}/region", json={"enabled": False}, headers=admin_headers
        )

        assert response.status_code == 409
        assert raw_bytes(organico.root) == fields_before
        assert reports_bytes(organico) == reports_before

    def test_a_broken_fields_file_doesnt_block_the_report(
        self, client, admin_headers, organico
    ):
        organico.seed("cropType", catalogue=[custom(type="list")])
        before = raw_bytes(organico.root)

        response = client.patch(
            f"{PATH}/cropType", json={"enabled": False}, headers=admin_headers
        )

        assert response.status_code == 200
        assert raw_bytes(organico.root) == before
        assert stored_flags(organico, "cropType")["enabled"] is False
        eudr = client.patch(
            f"{EUDR_PATH}/region", json={"enabled": False}, headers=admin_headers
        )
        assert eudr.status_code == 409


class TestOrder:
    def test_each_report_keeps_its_own_order(self, client, admin_headers, organico):
        organico.seed("region")
        eudr_order = ids(public_fields(client))
        order = ["region", *[k for k in CORE_IDS]]

        response = client.put(PATH, json={"order": order}, headers=admin_headers)

        assert response.status_code == 200
        assert ids(response.json()["fields"]) == order
        assert ids(listed(client, admin_headers)) == order
        assert ids(public_fields(client)) == eudr_order
        assert stored_ids(organico) == order

    def test_the_five_core_fields_can_be_reordered(
        self, client, admin_headers, organico
    ):
        order = list(reversed(CORE_IDS))

        response = client.put(PATH, json={"order": order}, headers=admin_headers)

        assert response.status_code == 200
        assert ids(response.json()["fields"]) == order
        assert ids(response.json()["availableBuiltins"]) == BUILTIN_IDS

    def test_a_field_out_of_the_report_cant_be_ordered(
        self, client, admin_headers, organico
    ):
        before = reports_bytes(organico)

        response = client.put(
            PATH, json={"order": [*CORE_IDS, "cropType"]}, headers=admin_headers
        )

        assert response.status_code == 400
        assert "unknown: cropType" in response.json()["detail"]
        assert reports_bytes(organico) == before

    def test_a_core_field_the_entry_didnt_list_is_written_bare(
        self, client, admin_headers, country_root, colombia
    ):
        write_reports(country_root, [report(fields=[{"id": "id"}])])
        order = ["area", *[k for k in CORE_IDS if k != "area"]]

        response = client.put(PATH, json={"order": order}, headers=admin_headers)

        assert response.status_code == 200
        assert organico_entry(colombia)["fields"] == [{"id": k} for k in order]

    def test_items_keep_their_flags_and_tombstones_stay_after(
        self, client, admin_headers, organico
    ):
        organico.seed(
            {"id": "cropType", "required": True},
            {"id": "gone", "deleted": True},
            custom("cert_org"),
        )
        order = ["cert_org", "cropType", *CORE_IDS]

        response = client.put(PATH, json={"order": order}, headers=admin_headers)

        assert response.status_code == 200
        stored = organico_entry(organico)["fields"]
        assert [item["id"] for item in stored] == [*order, "gone"]
        assert stored[1] == {"id": "cropType", "required": True}
        assert stored[-1] == {"id": "gone", "deleted": True}

    def test_a_bad_order_is_400(self, client, admin_headers, organico):
        order = ids(listed(client, admin_headers))
        before = reports_bytes(organico)

        for payload in (order[1:], [*order, "ghost"], [*order, order[0]]):
            response = client.put(PATH, json={"order": payload}, headers=admin_headers)
            assert response.status_code == 400
        assert reports_bytes(organico) == before


class TestCreate:
    def test_the_definition_goes_to_the_report_only(
        self, client, admin_headers, organico
    ):
        organico.seed(catalogue=[custom("otro", label={"es": "Otro", "en": "Other"})])
        before = raw_bytes(organico.root)

        response = client.post(
            PATH,
            json=create_body("Lote", "Lot", example={"es": "L-1", "en": "L-1"}),
            headers=admin_headers,
        )

        assert response.status_code == 201
        created = response.json()
        assert created["id"] == "lote"
        assert (created["enabled"], created["required"], created["inReport"]) == (
            True,
            False,
            True,
        )
        assert organico_entry(organico)["fields"][-1] == {
            "id": "lote",
            "type": "text",
            "label": {"es": "Lote", "en": "Lot"},
            "enabled": True,
            "required": False,
            "in_report": True,
            "example": {"es": "L-1", "en": "L-1"},
        }
        assert raw_bytes(organico.root) == before
        assert ids(listed(client, admin_headers))[-1] == "lote"
        assert "lote" not in ids(public_fields(client))

    def test_a_key_of_another_report_is_never_reused(
        self, client, admin_headers, organico
    ):
        organico.seed(catalogue=[custom("lote", label={"es": "Lote", "en": "Lot"})])

        response = client.post(
            PATH, json=create_body("Lote", "Lot2"), headers=admin_headers
        )

        assert response.status_code == 201
        assert response.json()["id"] == "lote_2"

    def test_a_key_deleted_in_a_report_stays_reserved_in_eudr(
        self, client, admin_headers, organico
    ):
        organico.seed(
            custom("cert_org"),
        )
        client.delete(f"{PATH}/cert_org", headers=admin_headers)

        response = client.post(
            f"{EUDR_PATH}", json=create_body("Cert org", "Cert"), headers=admin_headers
        )

        assert response.status_code == 201
        assert response.json()["id"] == "cert_org_2"

    def test_a_label_the_report_already_has_is_refused(
        self, client, admin_headers, organico
    ):
        organico.seed(custom("lote", label={"es": "Lote", "en": "Lot"}))
        before = reports_bytes(organico)

        response = client.post(
            PATH, json=create_body("Lote", "Other"), headers=admin_headers
        )

        assert response.status_code == 400
        assert response.json()["detail"]["code"] == "label_used"
        assert reports_bytes(organico) == before

    def test_eudr_creation_writes_fields_json_enabled(
        self, client, admin_headers, organico
    ):
        organico.seed(catalogue=[])
        before = reports_bytes(organico)

        response = client.post(
            EUDR_PATH, json=create_body("Lote", "Lot"), headers=admin_headers
        )

        assert response.status_code == 201
        assert by_key(public_fields(client))["lote"]["enabled"] is True
        assert "lote" not in ids(listed(client, admin_headers))
        assert reports_bytes(organico) == before

    def test_the_cap_is_per_report(self, client, admin_headers, organico):
        write_fields(
            organico.country_root,
            [custom(f"c{i}", label={"es": f"C{i}", "en": f"X{i}"}) for i in range(10)],
        )

        response = client.post(
            PATH, json=create_body("Nuevo", "New"), headers=admin_headers
        )
        assert response.status_code == 201

        organico.seed(
            *(custom(f"o{i}", label={"es": f"O{i}", "en": f"P{i}"}) for i in range(10))
        )
        refused = client.post(
            PATH, json=create_body("Otro", "Another"), headers=admin_headers
        )
        assert refused.status_code == 400
        assert refused.json()["detail"]["code"] == "custom_fields_cap"

    def test_an_unreadable_reports_file_blocks_every_creation(
        self, client, admin_headers, organico
    ):
        organico.seed(catalogue=[])
        write_reports(organico.country_root, "not json")
        fields_before = raw_bytes(organico.root)

        for path in (PATH, EUDR_PATH):
            response = client.post(path, json=create_body(), headers=admin_headers)
            assert response.status_code == 409
        assert raw_bytes(organico.root) == fields_before

    def test_a_failed_write_leaves_fields_json_alone(
        self, client, admin_headers, organico, monkeypatch
    ):
        organico.seed(catalogue=[])
        before = raw_bytes(organico.root)

        def fail(self, mutate):
            raise OSError("share unavailable")

        quiet = TestClient(create_app(), raise_server_exceptions=False)
        with monkeypatch.context() as patched:
            patched.setattr(LayerStore, "update_reports", fail)
            response = quiet.post(
                PATH, json=create_body("Lote", "Lot"), headers=admin_headers
            )

        assert response.status_code == 500
        assert raw_bytes(organico.root) == before
        assert "lote" not in ids(listed(client, admin_headers))


class TestAddBuiltin:
    def test_it_is_appended_enabled_optional_and_in_the_report(
        self, client, admin_headers, organico
    ):
        response = add_builtin(client, admin_headers, "region")

        assert response.status_code == 200
        body = response.json()
        region = by_key(body["fields"])["region"]
        assert (region["enabled"], region["required"], region["inReport"]) == (
            True,
            False,
            True,
        )
        assert ids(body["fields"])[-1] == "region"
        assert "region" not in ids(body["availableBuiltins"])
        assert organico_entry(organico)["fields"][-1] == {
            "id": "region",
            "enabled": True,
            "required": False,
            "in_report": True,
        }
        assert by_key(get_reports()[1]["fields"])["region"]["enabled"] is True

    def test_the_end_date_needs_the_start_date(self, client, admin_headers, organico):
        before = reports_bytes(organico)

        refused = add_builtin(client, admin_headers, "productionDateEnd")

        assert refused.status_code == 400
        assert reports_bytes(organico) == before
        assert add_builtin(client, admin_headers, "productionDate").status_code == 200
        assert (
            add_builtin(client, admin_headers, "productionDateEnd").status_code == 200
        )

    def test_a_disabled_start_date_still_refuses_the_end_date(
        self, client, admin_headers, organico
    ):
        organico.seed({"id": "productionDate", "enabled": False})

        response = add_builtin(client, admin_headers, "productionDateEnd")

        assert response.status_code == 400

    def test_a_field_the_report_has_is_refused(self, client, admin_headers, organico):
        organico.seed({"id": "region", "enabled": False})
        before = reports_bytes(organico)

        response = add_builtin(client, admin_headers, "region")

        assert response.status_code == 400
        assert reports_bytes(organico) == before

    @pytest.mark.parametrize("key", ["lote", "producer", "id"])
    def test_only_a_builtin_id_is_accepted(self, client, admin_headers, organico, key):
        assert add_builtin(client, admin_headers, key).status_code == 422

    def test_an_unreadable_reports_file_is_409(self, client, admin_headers, organico):
        write_reports(organico.country_root, "not json")

        assert add_builtin(client, admin_headers, "region").status_code == 409

    def test_a_taken_out_field_comes_back(self, client, admin_headers, organico):
        organico.seed("cropType")
        client.delete(f"{PATH}/cropType", headers=admin_headers)
        assert "cropType" in ids(body_of(client, admin_headers)["availableBuiltins"])

        response = add_builtin(client, admin_headers, "cropType")

        assert response.status_code == 200
        assert ids(response.json()["fields"])[-1] == "cropType"


class TestDelete:
    def test_a_builtin_is_taken_out_and_its_item_dropped(
        self, client, admin_headers, organico
    ):
        organico.seed("cropType", "region", catalogue=[custom()])
        before = raw_bytes(organico.root)

        response = client.delete(f"{PATH}/cropType", headers=admin_headers)

        assert response.status_code == 200
        body = response.json()
        assert "cropType" not in ids(body["fields"])
        assert "cropType" in ids(body["availableBuiltins"])
        assert "cropType" not in stored_ids(organico)
        assert "region" in stored_ids(organico)
        assert raw_bytes(organico.root) == before

    def test_a_custom_field_leaves_a_tombstone_in_place(
        self, client, admin_headers, organico
    ):
        organico.seed(custom("cert_org"), custom("lote"), catalogue=[custom("otro")])
        before = raw_bytes(organico.root)

        response = client.delete(f"{PATH}/cert_org", headers=admin_headers)

        assert response.status_code == 200
        assert "cert_org" not in ids(response.json()["fields"])
        stored = organico_entry(organico)["fields"]
        position = [item["id"] for item in stored].index("cert_org")
        assert stored[position] == {"id": "cert_org", "deleted": True}
        assert stored[position + 1]["id"] == "lote"
        assert raw_bytes(organico.root) == before
        assert "cert_org" not in ids(get_reports()[1]["fields"])

    def test_edits_after_a_deletion_are_404(self, client, admin_headers, organico):
        organico.seed(custom("cert_org"))
        client.delete(f"{PATH}/cert_org", headers=admin_headers)
        path = f"{PATH}/cert_org"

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
        assert client.delete(path, headers=admin_headers).status_code == 404

    def test_the_key_stays_reserved_and_the_label_is_free(
        self, client, admin_headers, organico
    ):
        organico.seed(custom("cert_org", label={"es": "Cert org", "en": "Cert"}))
        client.delete(f"{PATH}/cert_org", headers=admin_headers)

        response = client.post(
            PATH, json=create_body("Cert org", "Cert"), headers=admin_headers
        )

        assert response.status_code == 201
        assert response.json()["id"] == "cert_org_2"

    def test_another_reports_custom_field_is_404(self, client, admin_headers, organico):
        organico.seed(catalogue=[custom("lote")])

        assert client.delete(f"{PATH}/lote", headers=admin_headers).status_code == 404

    def test_a_core_field_is_400(self, client, admin_headers, organico):
        before = reports_bytes(organico)

        for key in ("producer", "documents"):
            assert (
                client.delete(f"{PATH}/{key}", headers=admin_headers).status_code == 400
            )
        assert reports_bytes(organico) == before

    def test_the_eudr_minimum_is_not_protected_in_another_report(
        self, client, admin_headers, organico
    ):
        organico.seed("productionDate", "production", "cropType")

        for key in ("cropType", "production", "productionDate"):
            assert (
                client.delete(f"{PATH}/{key}", headers=admin_headers).status_code == 200
            )

    def test_unreadable_reports_file_is_409(self, client, admin_headers, organico):
        write_reports(organico.country_root, "not json")

        response = client.delete(f"{PATH}/cert_org", headers=admin_headers)

        assert response.status_code == 409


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


def test_an_invalid_fields_file_still_reserves_its_keys(
    organico, client, admin_headers
):
    organico.seed(
        catalogue=[
            {
                "id": "lote",
                "type": "number",
                "label": {"es": "Lote", "en": "Lot"},
                "example": {"es": "1", "en": "1"},
            },
            {"id": "cropType", "label": {"es": "x", "en": "x"}},
        ]
    )

    response = client.post(
        PATH,
        json=create_body("Lote", "Lot"),
        headers=admin_headers,
    )

    assert response.status_code == 201, response.text
    assert response.json()["id"] == "lote_2"


def test_an_unreadable_fields_file_is_a_409_on_create(organico, client, admin_headers):
    (organico.root / "fields.json").write_text("{not json")

    response = client.post(PATH, json=create_body(), headers=admin_headers)

    assert response.status_code == 409
