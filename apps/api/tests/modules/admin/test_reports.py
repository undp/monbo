"""Report type administration: `/admin/reports`, scoped to the session's country."""

import json

import pytest

from tests.modules.admin.support import COUNTRY_PASSKEYS, bearer, login
from tests.modules.layers.test_reports import (
    CORE_IDS,
    custom,
    enabled_ids,
    report,
    text,
    write_fields,
    write_reports,
)

EUDR_DESCRIPTION_ES = "Los datos que pide el Reglamento europeo"


def body(name_es="Certificación orgánica", name_en="Organic certification", **extra):
    return {
        "name": {"es": name_es, "en": name_en},
        "description": {"es": "Sello orgánico", "en": "Organic seal"},
        **extra,
    }


def stored(colombia) -> list:
    return json.loads((colombia.root / "reports.json").read_text())


def raw_file(colombia) -> bytes:
    return (colombia.root / "reports.json").read_bytes()


def listed(client, headers) -> dict:
    response = client.get("/admin/reports", headers=headers)
    assert response.status_code == 200
    return response.json()


def public_ids(client, country="CO") -> list[str]:
    response = client.get("/reports", params={"country": country})
    return [r["id"] for r in response.json()]


def seed(country_root, content, code="CO"):
    write_reports(country_root, content, code)


# --- Access ----------------------------------------------------------------------


@pytest.mark.parametrize(
    "method, path, payload",
    [
        ("get", "/admin/reports", None),
        ("post", "/admin/reports", body()),
        ("put", "/admin/reports/eudr", {"name": body()["name"]}),
        ("patch", "/admin/reports/organico", {"enabled": True}),
        ("delete", "/admin/reports/organico", None),
    ],
)
def test_every_route_needs_a_session(colombia, client, method, path, payload):
    kwargs = {"json": payload} if payload is not None else {}

    assert getattr(client, method)(path, **kwargs).status_code == 401


# --- List ------------------------------------------------------------------------


def test_a_country_without_the_file_lists_only_eudr(colombia, client, admin_headers):
    result = listed(client, admin_headers)

    [eudr] = result["reports"]
    assert eudr["id"] == "eudr" and eudr["builtin"] and eudr["enabled"]
    assert result["readable"] is True
    assert result["errors"] == [] and result["catalogueErrors"] == []
    assert result["reportsMax"] == 10


def test_unpublished_reports_are_listed_but_not_public(
    colombia, country_root, client, admin_headers
):
    seed(country_root, [report(enabled=False)])

    [_, organico] = listed(client, admin_headers)["reports"]

    assert organico["id"] == "organico" and organico["enabled"] is False
    assert public_ids(client) == ["eudr"]


def test_a_rejected_entry_is_an_error_not_a_report(
    colombia, country_root, client, admin_headers
):
    seed(country_root, [report(), report("sello", name={"es": "", "en": "Seal"})])

    result = listed(client, admin_headers)

    assert [r["id"] for r in result["reports"]] == ["eudr", "organico"]
    assert any("'sello'" in error for error in result["errors"])


def test_a_broken_catalogue_leaves_the_stored_reports_with_their_fields(
    colombia, country_root, client, admin_headers
):
    seed(country_root, [report(fields=[*entries_core(), custom("cert_org")])])
    write_fields(country_root, [{"id": "region"}, {"id": "region"}])
    public = client.get("/reports", params={"country": "CO"}).json()

    result = listed(client, admin_headers)

    assert result["catalogueErrors"]
    [eudr, organico] = result["reports"]
    assert eudr["id"] == "eudr" and organico["id"] == "organico"
    assert "cert_org" in [f["id"] for f in organico["fields"]]
    assert [r["id"] for r in public] == ["eudr", "organico"]


def entries_core() -> list[dict]:
    return [{"id": key} for key in CORE_IDS]


def test_a_report_rejected_for_its_fields_is_reported(
    colombia, country_root, client, admin_headers
):
    seed(country_root, [report(fields=[{"id": "color"}])])

    result = listed(client, admin_headers)

    assert [r["id"] for r in result["reports"]] == ["eudr"]
    assert any("'color'" in error for error in result["errors"])


# --- Create ----------------------------------------------------------------------


def test_a_report_is_created_unpublished_with_the_fixed_fields(
    colombia, client, admin_headers
):
    response = client.post("/admin/reports", json=body(), headers=admin_headers)

    assert response.status_code == 201
    created = response.json()
    assert created["id"] == "certificacion_organica"
    assert created["enabled"] is False and created["builtin"] is False
    assert enabled_ids(created) == CORE_IDS
    assert [entry["id"] for entry in stored(colombia)] == ["certificacion_organica"]
    assert stored(colombia)[0]["enabled"] is False
    assert public_ids(client) == ["eudr"]


def test_a_deleted_id_stays_reserved(colombia, client, admin_headers):
    client.post("/admin/reports", json=body(), headers=admin_headers)
    deleted = client.delete(
        "/admin/reports/certificacion_organica", headers=admin_headers
    )
    assert deleted.status_code == 200

    response = client.post(
        "/admin/reports",
        json=body(name_en="Another seal"),
        headers=admin_headers,
    )

    assert response.json()["id"] == "certificacion_organica_2"


def test_a_rejected_id_stays_reserved(colombia, country_root, client, admin_headers):
    seed(country_root, [report("sello", name={"es": "", "en": "Seal"})])

    response = client.post(
        "/admin/reports", json=body("Sello", "Stamp"), headers=admin_headers
    )

    assert response.json()["id"] == "sello_2"


@pytest.mark.parametrize("name", ["EUDR", "New"])
def test_eudr_and_new_are_never_given(colombia, client, admin_headers, name):
    response = client.post(
        "/admin/reports", json=body(name, f"{name} report"), headers=admin_headers
    )

    assert response.json()["id"] == f"{name.lower()}_2"


@pytest.mark.parametrize(
    "name_es, name_en",
    [(" ORGÁNICO ", "Other"), ("Otro", "organic   seal"), ("Otro", "  ORGANIC SEAL")],
)
def test_a_name_already_used_is_refused(
    colombia, country_root, client, admin_headers, name_es, name_en
):
    seed(country_root, [report(name={"es": "Orgánico", "en": "Organic seal"})])
    before = raw_file(colombia)

    response = client.post(
        "/admin/reports", json=body(name_es, name_en), headers=admin_headers
    )

    assert response.status_code == 400
    detail = response.json()["detail"]
    assert detail["code"] == "report_name_used"
    assert detail["params"] == {"report": "organico"}
    assert raw_file(colombia) == before


def test_eudrs_name_counts(colombia, client, admin_headers):
    response = client.post(
        "/admin/reports",
        json=body("debida  diligencia EUDR", "Other"),
        headers=admin_headers,
    )

    assert response.json()["detail"]["params"] == {"report": "eudr"}


def test_the_cap_counts_unpublished_reports(
    colombia, country_root, client, admin_headers
):
    seed(
        country_root,
        [
            report(f"r{number}", name=text(f"Report {number}"), enabled=number % 2 == 0)
            for number in range(9)
        ],
    )
    before = raw_file(colombia)

    response = client.post("/admin/reports", json=body(), headers=admin_headers)

    assert response.status_code == 400
    detail = response.json()["detail"]
    assert detail["code"] == "reports_cap" and detail["params"] == {"max": 10}
    assert raw_file(colombia) == before


def test_the_ninth_stored_report_is_accepted_and_deleted_ones_do_not_count(
    colombia, country_root, client, admin_headers
):
    seed(
        country_root,
        [
            *(
                report(f"r{number}", name=text(f"Report {number}"))
                for number in range(7)
            ),
            {"id": "viejo", "deleted": True},
            report("sello", name={"es": "", "en": "Seal"}),
        ],
    )

    response = client.post("/admin/reports", json=body(), headers=admin_headers)

    assert response.status_code == 201


# --- Edit ------------------------------------------------------------------------


def test_renaming_eudr_stores_its_entry_first(
    colombia, country_root, client, admin_headers
):
    seed(country_root, [report()])
    fields_before = client.get("/fields", params={"country": "CO"}).json()

    response = client.put(
        "/admin/reports/eudr",
        json={"name": {"es": "EUDR Colombia", "en": "EUDR Colombia"}},
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.json()["name"] == text("EUDR Colombia")
    assert response.json()["description"]["es"].startswith(EUDR_DESCRIPTION_ES)
    [eudr, organico] = stored(colombia)
    assert eudr["id"] == "eudr" and eudr["name"] == text("EUDR Colombia")
    assert eudr["description"]["es"].startswith(EUDR_DESCRIPTION_ES)
    assert organico["id"] == "organico"
    assert client.get("/fields", params={"country": "CO"}).json() == fields_before


def test_renaming_a_report_keeps_what_the_body_leaves_out(
    colombia, country_root, client, admin_headers
):
    seed(country_root, [report(description=text("Antes"))])

    response = client.put(
        "/admin/reports/organico",
        json={"description": {"es": "Nuevo", "en": "New"}},
        headers=admin_headers,
    )

    assert response.status_code == 200
    [entry] = stored(colombia)
    assert entry["name"] == text("Orgánico")
    assert entry["description"] == {"es": "Nuevo", "en": "New"}


def test_a_report_may_keep_its_own_name(colombia, country_root, client, admin_headers):
    seed(country_root, [report()])

    response = client.put(
        "/admin/reports/organico",
        json={"name": text("Orgánico")},
        headers=admin_headers,
    )

    assert response.status_code == 200


def test_renaming_into_another_reports_name_is_refused(
    colombia, country_root, client, admin_headers
):
    seed(country_root, [report(), report("sello", name=text("Sello"))])
    before = raw_file(colombia)

    response = client.put(
        "/admin/reports/sello",
        json={"name": text("ORGÁNICO")},
        headers=admin_headers,
    )

    assert response.status_code == 400
    assert response.json()["detail"]["code"] == "report_name_used"
    assert raw_file(colombia) == before


def test_another_countrys_report_is_not_found(
    colombia, country_root, client, admin_headers
):
    seed(country_root, [report()], code="EC")

    response = client.put(
        "/admin/reports/organico", json={"name": text("X")}, headers=admin_headers
    )

    assert response.status_code == 404


@pytest.mark.parametrize("method", ["put", "patch", "delete"])
def test_deleted_and_rejected_ids_are_not_found(
    colombia, country_root, client, admin_headers, method
):
    seed(
        country_root,
        [
            {"id": "viejo", "deleted": True},
            report("sello", name={"es": "", "en": "Seal"}),
        ],
    )
    payload = {
        "put": {"name": text("X")},
        "patch": {"enabled": True},
        "delete": None,
    }[method]
    kwargs = {"json": payload} if payload is not None else {}

    for report_id in ("viejo", "sello", "nunca"):
        response = getattr(client, method)(
            f"/admin/reports/{report_id}", headers=admin_headers, **kwargs
        )
        assert response.status_code == 404


# --- Publish ---------------------------------------------------------------------


def test_publishing_and_unpublishing(colombia, country_root, client, admin_headers):
    seed(country_root, [report(enabled=False)])

    published = client.patch(
        "/admin/reports/organico", json={"enabled": True}, headers=admin_headers
    )
    assert published.status_code == 200 and published.json()["enabled"] is True
    assert public_ids(client) == ["eudr", "organico"]

    hidden = client.patch(
        "/admin/reports/organico", json={"enabled": False}, headers=admin_headers
    )
    assert hidden.json()["enabled"] is False
    assert public_ids(client) == ["eudr"]


def test_eudr_stays_published(colombia, client, admin_headers):
    response = client.patch(
        "/admin/reports/eudr", json={"enabled": False}, headers=admin_headers
    )

    assert response.status_code == 400
    assert not (colombia.root / "reports.json").exists()


# --- Delete ----------------------------------------------------------------------


def test_deleting_writes_the_tombstone_in_place(
    colombia, country_root, client, admin_headers
):
    seed(country_root, [report(), report("sello", name=text("Sello"))])
    write_fields(country_root, [custom()])
    fields_before = (colombia.root / "fields.json").read_bytes()

    response = client.delete("/admin/reports/organico", headers=admin_headers)

    assert response.status_code == 200
    assert [r["id"] for r in response.json()["reports"]] == ["eudr", "sello"]
    assert stored(colombia)[0] == {
        "id": "organico",
        "deleted": True,
        "field_keys": [],
    }
    assert stored(colombia)[1]["id"] == "sello"
    assert public_ids(client) == ["eudr", "sello"]
    assert (colombia.root / "fields.json").read_bytes() == fields_before


def test_deleting_a_report_takes_its_fields_with_it(
    colombia, country_root, client, admin_headers
):
    seed(country_root, [report(fields=[*entries_core(), custom("cert_org")])])
    write_fields(country_root, [custom()])
    fields_before = (colombia.root / "fields.json").read_bytes()

    response = client.delete("/admin/reports/organico", headers=admin_headers)

    assert response.status_code == 200
    assert stored(colombia) == [
        {"id": "organico", "deleted": True, "field_keys": ["cert_org"]}
    ]
    for item in response.json()["reports"]:
        assert "cert_org" not in [f["id"] for f in item["fields"]]
    assert (colombia.root / "fields.json").read_bytes() == fields_before


def test_deleting_a_report_keeps_the_keys_of_its_live_and_deleted_fields(
    colombia, country_root, client, admin_headers
):
    seed(
        country_root,
        [
            report(
                fields=[
                    *entries_core(),
                    custom("cert_org"),
                    {"id": "viejo_cmp", "deleted": True},
                ]
            )
        ],
    )

    client.delete("/admin/reports/organico", headers=admin_headers)

    assert stored(colombia)[0]["field_keys"] == ["cert_org", "viejo_cmp"]


def test_a_deleted_reports_keys_are_not_generated_again(
    colombia, country_root, client, admin_headers
):
    seed(country_root, [report(fields=[*entries_core(), custom("cert_org")])])
    client.delete("/admin/reports/organico", headers=admin_headers)

    response = client.post(
        "/admin/reports/eudr/fields",
        json={
            "label": {"es": "Cert org", "en": "Org cert"},
            "type": "text",
        },
        headers=admin_headers,
    )

    assert response.status_code == 201, response.text
    assert response.json()["id"] == "cert_org_2"


def test_eudr_cannot_be_deleted(colombia, country_root, client, admin_headers):
    seed(
        country_root,
        [{"id": "eudr", "name": text("EUDR CO"), "description": text("")}],
    )
    before = raw_file(colombia)

    response = client.delete("/admin/reports/eudr", headers=admin_headers)

    assert response.status_code == 400
    assert raw_file(colombia) == before


# --- Shared rules ----------------------------------------------------------------


def test_a_rejected_entry_survives_a_write(
    colombia, country_root, client, admin_headers
):
    rejected = {"id": "sello", "name": {"es": "", "en": "Seal"}, "future": [1]}
    tombstone = {"id": "viejo", "deleted": True}
    seed(country_root, [rejected, tombstone, report(extra_key=7)])

    client.post("/admin/reports", json=body(), headers=admin_headers)
    client.patch(
        "/admin/reports/organico", json={"enabled": False}, headers=admin_headers
    )

    entries = stored(colombia)
    assert entries[0] == rejected and entries[1] == tombstone
    assert entries[2]["extra_key"] == 7 and entries[2]["enabled"] is False
    assert entries[3]["id"] == "certificacion_organica"


@pytest.mark.parametrize("content", ["not json", '{"a": 1}'])
@pytest.mark.parametrize(
    "method, path, payload",
    [
        ("post", "/admin/reports", body()),
        ("put", "/admin/reports/eudr", {"name": text("X")}),
        ("patch", "/admin/reports/organico", {"enabled": True}),
        ("delete", "/admin/reports/organico", None),
    ],
)
def test_an_unreadable_file_is_never_overwritten(
    colombia, country_root, client, admin_headers, content, method, path, payload
):
    seed(country_root, content)
    before = raw_file(colombia)
    kwargs = {"json": payload} if payload is not None else {}

    response = getattr(client, method)(path, headers=admin_headers, **kwargs)

    assert response.status_code == 409
    assert "share" in response.json()["detail"]
    assert raw_file(colombia) == before


@pytest.mark.parametrize(
    "payload",
    [
        body("", "Empty"),
        body("x" * 101),
        {**body(), "description": {"es": "x" * 1001, "en": ""}},
        body(extra="no"),
        {"name": body()["name"]},
    ],
)
def test_a_bad_shape_is_422(colombia, client, admin_headers, payload):
    response = client.post("/admin/reports", json=payload, headers=admin_headers)

    assert response.status_code == 422
    assert not (colombia.root / "reports.json").exists()


def test_an_admin_only_reaches_its_own_country(
    colombia, country_root, client, admin_headers
):
    seed(country_root, [report()], code="EC")
    ecuador = bearer(login(client, passkey=COUNTRY_PASSKEYS["EC"]).json()["token"])

    assert [r["id"] for r in listed(client, admin_headers)["reports"]] == ["eudr"]
    assert [r["id"] for r in listed(client, ecuador)["reports"]] == [
        "eudr",
        "organico",
    ]
