"""Per-country report types: `reports.json`, the built-in EUDR report, the effective
fields of a report and the public `GET /reports`."""

import builtins
import json
import logging
import os

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.modules.layers import store as store_module
from app.modules.layers.reports import effective_reports, parse_reports

CORE_IDS = ["id", "producer", "coordinates", "area", "documents"]
EUDR_NAME = {"es": "Debida diligencia EUDR", "en": "EUDR due diligence"}


def client() -> TestClient:
    return TestClient(create_app())


def get_reports(country: str = "CO") -> list[dict]:
    response = client().get("/reports", params={"country": country})
    assert response.status_code == 200
    return response.json()


def get_fields(country: str = "CO") -> list[dict]:
    response = client().get("/fields", params={"country": country})
    assert response.status_code == 200
    return response.json()


def by_id(reports: list[dict]) -> dict[str, dict]:
    return {report["id"]: report for report in reports}


def enabled_ids(report: dict) -> list[str]:
    return [item["id"] for item in report["fields"] if item["enabled"]]


def text(value: str) -> dict:
    return {"es": value, "en": value}


def report(report_id: str = "organico", **overrides) -> dict:
    return {
        "id": report_id,
        "name": text("Orgánico"),
        "description": text(""),
        **overrides,
    }


def custom(key: str = "lote", **overrides) -> dict:
    return {
        "id": key,
        "type": "text",
        "label": {"es": "N° de lote", "en": "Lot number"},
        "example": {"es": "L-204", "en": "L-204"},
        **overrides,
    }


def write_json(root, name: str, content, code: str = "CO") -> None:
    path = root.root / code / name
    path.write_text(content if isinstance(content, str) else json.dumps(content))
    # The cache key is (mtime, size): make sure a rewrite in the same tick is seen.
    stat = path.stat()
    os.utime(path, ns=(stat.st_atime_ns, stat.st_mtime_ns + 1_000_000))


def write_reports(root, content, code: str = "CO") -> None:
    write_json(root, "reports.json", content, code)


def write_fields(root, content, code: str = "CO") -> None:
    write_json(root, "fields.json", content, code)


class TestReportsFile:
    def test_no_file(self, country_root):
        country_root.register("CO")
        write_fields(country_root, [{"id": "region"}, custom()])
        reports = get_reports("CO")
        assert [r["id"] for r in reports] == ["eudr"]
        assert reports[0]["fields"] == get_fields("CO")

    def test_one_invalid_report(self, country_root, caplog):
        country_root.register("CO")
        write_reports(
            country_root,
            [report(), report("sello", name={"es": "", "en": "Seal"})],
        )
        with caplog.at_level(logging.ERROR):
            reports = get_reports("CO")
        assert [r["id"] for r in reports] == ["eudr", "organico"]
        read = country_root.store("CO").read_reports()
        assert read.invalid_ids == {"sello"}
        assert any("'sello'" in error for error in read.errors)
        assert any("sello" in record.getMessage() for record in caplog.records)

    def test_repeated_ids_are_rejected_in_every_copy(self, country_root):
        country_root.register("CO")
        write_reports(
            country_root,
            [report(), report(), {"id": "viejo", "deleted": True}, report("viejo")],
        )
        assert [r["id"] for r in get_reports("CO")] == ["eudr"]
        read = country_root.store("CO").read_reports()
        assert read.invalid_ids == {"organico", "viejo"}
        assert not read.deleted_ids

    def test_tombstone_reserves_the_id(self, country_root):
        country_root.register("CO")
        write_reports(country_root, [report(), {"id": "viejo", "deleted": True}])
        assert [r["id"] for r in get_reports("CO")] == ["eudr", "organico"]
        assert country_root.store("CO").read_reports().deleted_ids == {"viejo"}

    def test_strict_flags_and_unknown_keys(self, country_root):
        country_root.register("CO")
        write_reports(
            country_root,
            [
                report("texto", enabled="true"),
                report("extra", future_key=1),
            ],
        )
        assert [r["id"] for r in get_reports("CO")] == ["eudr", "extra"]

    def test_unknown_field(self, country_root):
        country_root.register("CO")
        write_reports(country_root, [report(fields=[{"id": "color"}])])
        assert [r["id"] for r in get_reports("CO")] == ["eudr"]
        errors = country_root.store("CO").read_reports().errors
        assert len(effective_for(country_root)) == 1
        assert "'organico'" in errors[0] and "'color'" in errors[0]

    def test_an_item_without_its_definition_rejects_the_report(self, country_root):
        country_root.register("CO")
        write_fields(country_root, [custom()])
        write_reports(country_root, [report(fields=[{"id": "id"}, {"id": "lote"}])])
        assert [r["id"] for r in get_reports("CO")] == ["eudr"]
        read = country_root.store("CO").read_reports()
        assert read.invalid_ids == {"organico"}
        assert any("organico" in e and "'lote'" in e for e in read.errors)

    def test_eleven_custom_fields_reject_the_report(self, country_root):
        country_root.register("CO")
        write_reports(
            country_root, [report(fields=[custom(f"f{n}") for n in range(11)])]
        )
        assert [r["id"] for r in get_reports("CO")] == ["eudr"]
        errors = country_root.store("CO").read_reports().errors
        assert any("organico" in error and "10" in error for error in errors)

    def test_ten_custom_fields_are_allowed(self, country_root):
        country_root.register("CO")
        write_reports(
            country_root, [report(fields=[custom(f"f{n}") for n in range(10)])]
        )
        assert [r["id"] for r in get_reports("CO")] == ["eudr", "organico"]

    def test_repeated_field(self, country_root):
        country_root.register("CO")
        write_reports(country_root, [report(fields=[{"id": "id"}, {"id": "id"}])])
        assert [r["id"] for r in get_reports("CO")] == ["eudr"]

    def test_deleted_field_is_dropped_without_an_error(self, country_root):
        country_root.register("CO")
        write_reports(
            country_root,
            [report(fields=[{"id": "id"}, {"id": "lote", "deleted": True}])],
        )
        reports = effective_for(country_root)
        assert [r["id"] for r in reports] == ["eudr", "organico"]
        assert country_root.store("CO").read_reports().errors == []
        assert "lote" not in [f["id"] for f in reports[1]["fields"]]
        assert reports[1]["deleted_keys"] == {"lote"}

    def test_unreadable_file(self, country_root, caplog):
        country_root.register("CO")
        write_reports(country_root, "{not json")
        with caplog.at_level(logging.ERROR):
            assert [r["id"] for r in get_reports("CO")] == ["eudr"]
            get_reports("CO")
        assert not country_root.store("CO").read_reports().readable
        assert (
            sum("Invalid reports" in record.getMessage() for record in caplog.records)
            == 1
        )

    def test_not_a_list(self):
        read = parse_reports({"id": "eudr"})
        assert not read.readable and read.errors


def effective_for(country_root, code: str = "CO") -> list[dict]:
    store = country_root.store(code)
    return effective_reports(store.read_reports(), store.read_fields())


class TestBuiltinEudr:
    def test_built_in_texts(self, country_root):
        country_root.register("CO")
        eudr = get_reports("CO")[0]
        assert eudr["id"] == "eudr" and eudr["builtin"] is True
        assert eudr["name"] == EUDR_NAME
        assert eudr["description"]["en"].startswith("The data the EU Deforestation")

    def test_stored_texts_win(self, country_root):
        country_root.register("CO")
        write_reports(
            country_root,
            [
                {
                    "id": "eudr",
                    "name": text("EUDR Colombia"),
                    "description": text(""),
                    "enabled": False,
                    "fields": [{"id": "region"}],
                }
            ],
        )
        eudr = get_reports("CO")[0]
        assert eudr["name"] == text("EUDR Colombia")
        assert eudr["description"] == text("")
        assert eudr["fields"] == get_fields("CO")

    def test_invalid_stored_entry_keeps_the_built_in_texts(self, country_root):
        country_root.register("CO")
        write_reports(country_root, [{"id": "eudr", "name": text("")}])
        eudr = get_reports("CO")[0]
        assert eudr["name"] == EUDR_NAME
        assert country_root.store("CO").read_reports().errors

    def test_eudr_tombstone(self, country_root):
        country_root.register("CO")
        write_reports(country_root, [{"id": "eudr", "deleted": True}])
        assert [r["id"] for r in get_reports("CO")] == ["eudr"]
        read = country_root.store("CO").read_reports()
        assert any("'eudr'" in error for error in read.errors)

    def test_eudr_is_first(self, country_root):
        country_root.register("CO")
        write_reports(country_root, [report("a"), {"id": "eudr", **report("eudr")}])
        assert [r["id"] for r in get_reports("CO")] == ["eudr", "a"]


class TestEffectiveFields:
    def test_a_new_report_has_only_the_fixed_fields(self, country_root):
        country_root.register("CO")
        write_reports(country_root, [report()])
        organico = by_id(get_reports("CO"))["organico"]
        assert sorted(enabled_ids(organico)) == sorted(CORE_IDS)
        fields = by_id(organico["fields"])
        assert fields["cropType"]["enabled"] is False
        assert len(organico["fields"]) == 11

    def test_a_new_report_lists_the_six_builtins_disabled(self, country_root):
        country_root.register("CO")
        write_fields(country_root, [custom()])
        write_reports(country_root, [report()])
        organico = by_id(get_reports("CO"))["organico"]
        builtins_ = [f for f in organico["fields"] if f["kind"] == "builtin"]
        assert len(builtins_) == 6
        assert not any(f["enabled"] or f["required"] for f in builtins_)
        assert "lote" not in [f["id"] for f in organico["fields"]]

    def test_labels_are_the_reports_own(self, country_root):
        country_root.register("CO")
        write_fields(
            country_root,
            [{"id": "region", "label": {"es": "Departamento", "en": "Department"}}],
        )
        write_reports(
            country_root, [report(fields=[{"id": "region", "required": True}])]
        )
        region = by_id(by_id(get_reports("CO"))["organico"]["fields"])["region"]
        assert region["label"]["es"] == "Región"
        assert region["enabled"] and region["required"] and region["inReport"]

    def test_a_reports_own_region_label(self, country_root):
        country_root.register("CO")
        write_reports(
            country_root,
            [
                report(
                    fields=[
                        {
                            "id": "region",
                            "label": {"es": "Provincia", "en": "Province"},
                        }
                    ]
                )
            ],
        )
        region = by_id(by_id(get_reports("CO"))["organico"]["fields"])["region"]
        assert region["label"] == {"es": "Provincia", "en": "Province"}
        assert by_id(get_fields("CO"))["region"]["label"]["es"] == "Región"

    def test_custom_field_definition_and_flags_are_inline(self, country_root):
        country_root.register("CO")
        write_fields(country_root, [custom("otro")])
        write_reports(
            country_root,
            [report(fields=[custom(required=True, in_report=False)])],
        )
        reports = by_id(get_reports("CO"))
        lote = by_id(reports["organico"]["fields"])["lote"]
        assert lote["kind"] == "custom" and lote["type"] == "text"
        assert lote["label"]["en"] == "Lot number"
        assert lote["enabled"] and lote["required"] and not lote["inReport"]
        assert "lote" not in by_id(reports["eudr"]["fields"])
        assert "otro" not in by_id(reports["organico"]["fields"])
        assert "lote" not in [f["id"] for f in get_fields("CO")]

    def test_flags_are_effective_only_while_enabled(self, country_root):
        country_root.register("CO")
        write_reports(
            country_root,
            [report(fields=[{"id": "region", "enabled": False, "required": True}])],
        )
        region = by_id(by_id(get_reports("CO"))["organico"]["fields"])["region"]
        assert region["enabled"] is False
        assert region["required"] is False and region["inReport"] is False

    def test_listed_fields_come_first_in_the_reports_order(self, country_root):
        country_root.register("CO")
        write_reports(
            country_root,
            [report(fields=[{"id": "area"}, {"id": "cropType"}, {"id": "id"}])],
        )
        order = [f["id"] for f in get_reports("CO")[1]["fields"]]
        assert order[:3] == ["area", "cropType", "id"]
        assert sorted(order) == sorted(f["id"] for f in get_reports("CO")[0]["fields"])

    def test_end_date_follows_the_reports_start_date(self, country_root):
        country_root.register("CO")
        write_reports(
            country_root,
            [
                report(
                    "sin",
                    fields=[{"id": "productionDate", "enabled": False}]
                    + [{"id": "productionDateEnd"}],
                ),
                report(
                    "con",
                    fields=[{"id": "productionDate"}, {"id": "productionDateEnd"}],
                ),
            ],
        )
        reports = by_id(get_reports("CO"))
        assert by_id(reports["sin"]["fields"])["productionDateEnd"]["enabled"] is False
        assert by_id(reports["con"]["fields"])["productionDateEnd"]["enabled"] is True

    def test_a_broken_catalogue_leaves_the_other_reports(self, country_root):
        country_root.register("CO")
        write_fields(country_root, [{"id": "region", "enabled": "yes"}])
        write_reports(country_root, [report(fields=[custom("cert_org")])])
        reports = get_reports("CO")
        assert [r["id"] for r in reports] == ["eudr", "organico"]
        assert reports[0]["fields"] == get_fields("CO")
        assert "cert_org" in by_id(reports[1]["fields"])


class TestRoute:
    def test_a_disabled_report_is_not_listed(self, country_root):
        country_root.register("CO")
        write_reports(
            country_root, [report(enabled=False), report("sello", enabled=True)]
        )
        assert [r["id"] for r in get_reports("CO")] == ["eudr", "sello"]

    def test_malformed_country(self, country_root):
        country_root.register("CO")
        assert client().get("/reports", params={"country": "co"}).status_code == 422
        assert client().get("/reports").status_code == 422

    def test_unregistered_and_disabled_countries_get_only_eudr(self, country_root):
        country_root.register("CO", enabled=False)
        write_reports(country_root, [report()])
        for country in ("CO", "ZZ"):
            reports = get_reports(country)
            assert [r["id"] for r in reports] == ["eudr"]
            assert reports[0]["fields"] == get_fields(country)

    def test_flat_layout(self, maps_root):
        assert [r["id"] for r in get_reports("CO")] == ["eudr"]

    def test_fields_route_is_the_eudr_report(self, country_root):
        country_root.register("CO")
        write_fields(country_root, [{"id": "region", "enabled": False}, custom()])
        write_reports(country_root, [report(fields=[{"id": "region"}])])
        assert get_reports("CO")[0]["fields"] == get_fields("CO")
        assert get_reports("CO")[1]["fields"] != get_fields("CO")

    def test_the_response_has_every_property(self, country_root):
        country_root.register("CO")
        for item in get_reports("CO"):
            assert set(item) == {"id", "builtin", "name", "description", "fields"}


class TestCacheAndIo:
    def test_reports_are_cached_until_the_file_changes(self, country_root, monkeypatch):
        country_root.register("CO")
        write_reports(country_root, [report()])
        parses = []
        real = store_module.parse_reports
        monkeypatch.setattr(
            store_module,
            "parse_reports",
            lambda content: parses.append(content) or real(content),
        )
        store = country_root.store("CO")
        store.read_reports()
        store.read_reports()
        assert len(parses) == 1
        write_reports(country_root, [report(), report("sello")])
        assert [r["id"] for r in store.read_reports().reports] == [
            "organico",
            "sello",
        ]
        assert len(parses) == 2

    def test_a_change_to_the_catalogue_never_reaches_a_stored_report(
        self, country_root
    ):
        country_root.register("CO")
        write_reports(country_root, [report(fields=[custom("cert_org")])])
        before = by_id(get_reports("CO"))["organico"]["fields"]
        write_fields(country_root, [custom(), {"id": "region", "removed": True}])
        assert by_id(get_reports("CO"))["organico"]["fields"] == before

    def test_io_error_is_not_cached(self, country_root, monkeypatch):
        country_root.register("CO")
        write_reports(country_root, [report()])
        real_open = builtins.open
        failures = []

        def flaky_open(file, *args, **kwargs):
            if str(file).endswith("reports.json") and not failures:
                failures.append(file)
                raise OSError(5, "Input/output error", str(file))
            return real_open(file, *args, **kwargs)

        monkeypatch.setattr(builtins, "open", flaky_open)
        store = country_root.store("CO")
        first = store.read_reports()
        assert not first.readable and not first.reports
        assert not any(str(country_root.root) in error for error in first.errors)
        second = store.read_reports()
        assert second.readable
        assert [r["id"] for r in second.reports] == ["organico"]

    def test_a_missing_file_is_readable_and_empty(self, country_root):
        country_root.register("CO")
        read = country_root.store("CO").read_reports()
        assert read.readable and not read.reports and not read.errors


@pytest.mark.parametrize("raw", [None, 3, "x", {"a": 1}])
def test_a_non_list_is_unreadable(raw):
    assert not parse_reports(raw).readable


class TestUpdateReports:
    def test_update_reports_keeps_tombstones_and_unknown_keys(self, country_root):
        country_root.register("CO")
        rejected = {"id": "sello", "name": {"es": "", "en": "Seal"}}
        tombstone = {"id": "viejo", "deleted": True}
        write_reports(country_root, [rejected, tombstone, report(future_key=[1])])
        store = country_root.store("CO")

        store.update_reports(
            lambda raw: [*raw[:2], {**raw[2], "enabled": False}, report("otro")]
        )

        on_disk = json.loads((country_root.root / "CO" / "reports.json").read_text())
        assert on_disk[0] == rejected and on_disk[1] == tombstone
        assert on_disk[2]["future_key"] == [1] and on_disk[2]["enabled"] is False
        assert on_disk[3]["id"] == "otro"

    def test_update_reports_refreshes_the_cache_in_the_same_tick(self, country_root):
        country_root.register("CO")
        write_reports(country_root, [report()])
        store = country_root.store("CO")
        assert [r["id"] for r in store.read_reports().reports] == ["organico"]

        store.update_reports(lambda raw: [report("sello", name=text("Sello"))])

        assert [r["id"] for r in store.read_reports().reports] == ["sello"]

    def test_update_reports_refuses_to_write_an_entry_readers_reject(
        self, country_root
    ):
        country_root.register("CO")
        write_reports(country_root, [report()])
        path = country_root.root / "CO" / "reports.json"
        before = path.read_bytes()

        with pytest.raises(ValueError):
            country_root.store("CO").update_reports(
                lambda raw: [*raw, report("mal", name={"es": "", "en": "x"})]
            )

        assert path.read_bytes() == before

    def test_update_reports_never_overwrites_an_unreadable_file(self, country_root):
        country_root.register("CO")
        write_reports(country_root, "[not json")
        path = country_root.root / "CO" / "reports.json"

        with pytest.raises(store_module.ReportsUnreadable):
            country_root.store("CO").update_reports(lambda raw: raw)

        assert path.read_text() == "[not json"

    def test_update_reports_creates_a_missing_file(self, country_root):
        country_root.register("CO")

        country_root.store("CO").update_reports(lambda raw: [*raw, report()])

        assert [r["id"] for r in country_root.store("CO").read_reports().reports] == [
            "organico"
        ]
