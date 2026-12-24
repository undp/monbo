"""Per-country upload fields: `fields.json`, the default configuration, all-or-nothing
validation, and the public `GET /fields`."""

import builtins
import json
import logging
import os

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.modules.layers.fields import DEFAULT_FIELDS
from tests.modules.layers.fields_fixture import WEB_FIELDS_FIXTURE_PATH, render

DEFAULT_IDS = [
    "id",
    "producer",
    "productionDate",
    "productionDateEnd",
    "production",
    "region",
    "coordinates",
    "area",
    "cropType",
    "association",
    "documents",
]
CORE_IDS = {"id", "producer", "coordinates", "area", "documents"}
REQUIRED_IDS = {"producer", "productionDate", "production", "coordinates", "cropType"}
EUDR_IDS = {"producer", "coordinates", "productionDate", "production", "cropType"}
PRODUCTION_IDS = ["productionDate", "productionDateEnd", "production", "cropType"]


def client() -> TestClient:
    return TestClient(create_app())


def get_fields(country: str = "CO") -> list[dict]:
    response = client().get("/fields", params={"country": country})
    assert response.status_code == 200
    return response.json()


def ids(fields: list[dict]) -> list[str]:
    return [item["id"] for item in fields]


def custom(key: str = "lote", **overrides) -> dict:
    return {
        "id": key,
        "type": "text",
        "label": {"es": "N° de lote", "en": "Lot number"},
        "example": {"es": "L-204", "en": "L-204"},
        **overrides,
    }


def write_fields(root, content, code: str = "CO") -> None:
    path = root.root / code / "fields.json"
    path.write_text(content if isinstance(content, str) else json.dumps(content))
    # The cache key is (mtime, size): make sure a rewrite in the same tick is seen.
    stat = path.stat()
    os.utime(path, ns=(stat.st_atime_ns, stat.st_mtime_ns + 1_000_000))


def assert_default(fields: list[dict]) -> None:
    assert ids(fields) == DEFAULT_IDS
    by_id = {item["id"]: item for item in fields}
    assert {i for i, item in by_id.items() if item["required"]} == REQUIRED_IDS
    assert {i for i, item in by_id.items() if item["eudr"]} == EUDR_IDS
    assert all(item["enabled"] and item["inReport"] for item in fields)
    assert {i for i, item in by_id.items() if item["kind"] == "core"} == CORE_IDS
    assert {i for i, item in by_id.items() if item["kind"] == "builtin"} == {
        *PRODUCTION_IDS,
        "region",
        "association",
    }
    assert all("visibleInTable" not in item for item in fields)


class TestDefault:
    def test_no_file(self, country_root):
        country_root.register("CO")
        assert_default(get_fields("CO"))

    def test_labels_are_the_templates_row_2(self, country_root):
        country_root.register("CO")
        by_id = {item["id"]: item for item in get_fields("CO")}
        assert by_id["area"]["label"] == {
            "es": "Superficie [hectáreas]",
            "en": "Area [hectares]",
        }
        assert by_id["association"]["label"] == {
            "es": "Asociación",
            "en": "Cooperative",
        }

    def test_flat_layout(self, maps_root):
        assert_default(get_fields("CO"))

    def test_unregistered_country(self, country_root):
        country_root.register("CO")
        assert_default(get_fields("ZZ"))

    def test_disabled_country_with_a_valid_file(self, country_root):
        country_root.register("CO", enabled=False)
        write_fields(country_root, [{"id": "region"}])
        assert_default(get_fields("CO"))

    def test_malformed_country(self, country_root):
        country_root.register("CO")
        assert client().get("/fields", params={"country": "co"}).status_code == 422


class TestFileRespected:
    def test_order_custom_field_and_disabled_builtin(self, country_root):
        country_root.register("CO")
        write_fields(
            country_root,
            [
                {"id": "region"},
                custom(),
                {"id": "association", "enabled": False, "required": True},
            ],
        )
        fields = get_fields("CO")
        assert ids(fields)[:3] == ["region", "lote", "association"]
        lote = fields[1]
        assert lote["kind"] == "custom"
        assert lote["type"] == "text"
        assert lote["label"] == {"es": "N° de lote", "en": "Lot number"}
        assert lote["example"] == {"es": "L-204", "en": "L-204"}
        assert (lote["enabled"], lote["required"], lote["inReport"]) == (
            True,
            False,
            True,
        )
        association = fields[2]
        assert association["enabled"] is False
        assert association["required"] is False
        assert association["inReport"] is False

    def test_custom_without_example(self, country_root):
        country_root.register("CO")
        entry = custom()
        del entry["example"]
        write_fields(country_root, [entry])
        assert get_fields("CO")[0]["example"] is None

    def test_partial_file_appends_the_rest_in_default_order(self, country_root):
        country_root.register("CO")
        write_fields(
            country_root,
            [{"id": "association", "required": True}, {"id": "cropType"}],
        )
        fields = get_fields("CO")
        assert ids(fields) == ["association", "cropType"] + [
            i for i in DEFAULT_IDS if i not in ("association", "cropType")
        ]
        assert fields[0]["required"] is True
        assert fields[1]["required"] is True
        assert fields[2]["id"] == "id" and fields[2]["required"] is False
        assert all(item["inReport"] for item in fields)

    def test_core_entry_only_sets_the_position(self, country_root):
        country_root.register("CO")
        write_fields(
            country_root,
            [
                {"id": "region"},
                {
                    "id": "producer",
                    "enabled": False,
                    "required": False,
                    "in_report": False,
                    "label": {"es": "Socio", "en": "Member"},
                },
            ],
        )
        fields = get_fields("CO")
        assert ids(fields)[:2] == ["region", "producer"]
        producer = fields[1]
        assert producer["enabled"] is True
        assert producer["required"] is True
        assert producer["inReport"] is True
        assert producer["label"] == {"es": "Nombre productor", "en": "Producer name"}

    def test_a_bare_production_entry_keeps_its_default_flags(self, country_root):
        country_root.register("CO")
        write_fields(
            country_root,
            [{"id": field_id} for field_id in PRODUCTION_IDS],
        )
        by_id = {item["id"]: item for item in get_fields("CO")}
        for field_id in ("productionDate", "production", "cropType"):
            item = by_id[field_id]
            assert (item["enabled"], item["required"], item["inReport"]) == (
                True,
                True,
                True,
            )
        end = by_id["productionDateEnd"]
        assert (end["enabled"], end["required"], end["inReport"]) == (
            True,
            False,
            True,
        )

    def test_a_bare_stored_entry_keeps_its_eudr_default(self, country_root):
        country_root.register("CO")
        write_fields(country_root, [{"id": "cropType"}, {"id": "region"}])
        by_id = {item["id"]: item for item in get_fields("CO")}
        assert by_id["cropType"]["eudr"] is True
        assert by_id["region"]["eudr"] is False

    def test_a_stored_eudr_flag(self, country_root):
        country_root.register("CO")
        write_fields(
            country_root,
            [{"id": "region", "eudr": True}, custom("lote", eudr=True), custom("b")],
        )
        by_id = {item["id"]: item for item in get_fields("CO")}
        assert by_id["region"]["eudr"] is True
        assert by_id["lote"]["eudr"] is True
        assert by_id["b"]["eudr"] is False

    def test_a_disabled_field_is_not_marked(self, country_root):
        country_root.register("CO")
        write_fields(
            country_root,
            [{"id": "cropType", "enabled": False}, custom("lote", enabled=False)],
        )
        by_id = {item["id"]: item for item in get_fields("CO")}
        assert by_id["cropType"]["eudr"] is False
        write_fields(country_root, [custom("lote", eudr=True, enabled=False)])
        assert {i["id"]: i for i in get_fields("CO")}["lote"]["eudr"] is False

    def test_the_end_date_is_not_marked_while_the_start_date_is_disabled(
        self, country_root
    ):
        country_root.register("CO")
        write_fields(
            country_root,
            [
                {"id": "productionDate", "enabled": False},
                {"id": "productionDateEnd", "eudr": True},
            ],
        )
        end = {item["id"]: item for item in get_fields("CO")}["productionDateEnd"]
        assert end["eudr"] is False

    def test_a_core_entry_cannot_change_its_eudr_flag(self, country_root):
        country_root.register("CO")
        write_fields(
            country_root,
            [{"id": "producer", "eudr": False}, {"id": "area", "eudr": True}],
        )
        read = country_root.store("CO").read_fields()
        assert not read.is_default and read.errors == []
        by_id = {item["id"]: item for item in get_fields("CO")}
        assert by_id["producer"]["eudr"] is True
        assert by_id["area"]["eudr"] is False

    def test_a_non_boolean_eudr_flag_invalidates_the_file(self, country_root):
        country_root.register("CO")
        write_fields(country_root, [{"id": "region", "eudr": "true"}])
        assert_default(get_fields("CO"))
        read = country_root.store("CO").read_fields()
        assert read.is_default
        assert len(read.errors) == 1
        assert "entry 0 ('region')" in read.errors[0]

    def test_documents_flags_are_ignored(self, country_root):
        country_root.register("CO")
        write_fields(
            country_root,
            [
                {"id": "region"},
                {
                    "id": "documents",
                    "enabled": False,
                    "required": True,
                    "in_report": False,
                    "label": {"es": "Docs", "en": "Docs"},
                },
            ],
        )
        read = country_root.store("CO").read_fields()
        assert not read.is_default and read.errors == []
        fields = get_fields("CO")
        assert ids(fields)[:2] == ["region", "documents"]
        documents = fields[1]
        assert documents["kind"] == "core"
        assert (documents["enabled"], documents["required"]) == (True, False)
        assert documents["inReport"] is True
        assert documents["label"] == {"es": "Documentos", "en": "Documents"}

    def test_production_fields_take_flags(self, country_root):
        country_root.register("CO")
        write_fields(
            country_root,
            [
                {"id": "production", "enabled": False},
                {"id": "cropType", "required": False, "in_report": False},
            ],
        )
        by_id = {item["id"]: item for item in get_fields("CO")}
        production = by_id["production"]
        assert (production["enabled"], production["required"]) == (False, False)
        assert production["inReport"] is False
        crop = by_id["cropType"]
        assert (crop["enabled"], crop["required"], crop["inReport"]) == (
            True,
            False,
            False,
        )

    def test_label_on_crop_type_invalidates_the_file(self, country_root):
        country_root.register("CO")
        write_fields(
            country_root,
            [{"id": "cropType", "label": {"es": "Cultivo", "en": "Crop"}}],
        )
        read = country_root.store("CO").read_fields()
        assert read.is_default
        assert any("cropType" in error for error in read.errors)

    def test_end_date_follows_a_disabled_start_date(self, country_root):
        country_root.register("CO")
        write_fields(
            country_root,
            [
                {"id": "productionDate", "enabled": False},
                {"id": "productionDateEnd", "enabled": True, "required": True},
            ],
        )
        read = country_root.store("CO").read_fields()
        assert not read.is_default and read.errors == []
        end = {item["id"]: item for item in get_fields("CO")}["productionDateEnd"]
        assert (end["enabled"], end["required"], end["inReport"]) == (
            False,
            False,
            False,
        )

    def test_label_override_on_a_single_column_builtin(self, country_root):
        country_root.register("CO")
        write_fields(
            country_root,
            [{"id": "region", "label": {"es": "Departamento", "en": "Department"}}],
        )
        region = get_fields("CO")[0]
        assert region["label"] == {"es": "Departamento", "en": "Department"}

    def test_ten_custom_fields_are_allowed(self, country_root):
        country_root.register("CO")
        write_fields(country_root, [custom(f"f{n}") for n in range(10)])
        assert len(get_fields("CO")) == 10 + len(DEFAULT_IDS)


def invalid_files():
    yield "not-json", "{not json"
    yield "not-a-list", {"id": "region"}
    yield "unknown-type", [{"id": "region"}, custom(type="list")]
    yield "long-key", [custom("abcdefghijk")]
    yield "reserved-country", [custom("country")]
    yield "reserved-croptype", [custom("croptype")]
    yield "repeated-id", [custom("lote"), custom("lote")]
    yield "repeated-core", [{"id": "producer"}, {"id": "producer"}]
    yield "label-on-crop-type", [
        {"id": "cropType", "label": {"es": "Cultivo", "en": "Crop"}}
    ]
    yield "long-label", [custom(label={"es": "x" * 61, "en": "x"})]
    yield "string-flag", [{"id": "region", "enabled": "true"}]
    yield "eleven-custom", [custom(f"f{n}", enabled=n > 2) for n in range(11)]
    yield "not-an-object", ["region"]
    yield "unhashable-id", [{"id": ["region"]}]
    yield "object-id", [{"id": {"region": 1}}]
    yield "numeric-id", [{"id": 7}]


class TestAllOrNothing:
    @pytest.mark.parametrize(
        "content", [c for _, c in invalid_files()], ids=[n for n, _ in invalid_files()]
    )
    def test_invalid_file_gives_the_default(self, country_root, content, caplog):
        country_root.register("CO")
        write_fields(country_root, content)
        with caplog.at_level(logging.ERROR):
            assert_default(get_fields("CO"))
        read = country_root.store("CO").read_fields()
        assert read.is_default and read.readable
        assert read.errors
        assert caplog.records
        assert not any(str(country_root.root) in error for error in read.errors)

    def test_valid_file_is_not_default(self, country_root):
        country_root.register("CO")
        write_fields(country_root, [{"id": "region"}])
        read = country_root.store("CO").read_fields()
        assert not read.is_default and read.errors == []

    def test_all_problems_are_collected(self, country_root):
        country_root.register("CO")
        write_fields(country_root, [custom(type="list"), custom("country")])
        errors = country_root.store("CO").read_fields().errors
        assert len(errors) == 2
        assert "type" in errors[0] and "lote" in errors[0]

    def test_eleven_custom_fields_name_the_limit(self, country_root):
        country_root.register("CO")
        write_fields(country_root, [custom(f"f{n}", enabled=n > 2) for n in range(11)])
        errors = country_root.store("CO").read_fields().errors
        assert any("10" in error for error in errors)

    def test_each_problem_is_logged_once_per_version(self, country_root, caplog):
        country_root.register("CO")
        write_fields(country_root, [custom("country")])
        with caplog.at_level(logging.ERROR):
            country_root.store("CO").read_fields()
            country_root.store("CO").read_fields()
        assert len(caplog.records) == 1


def tombstone(key: str = "certificac") -> dict:
    return {"id": key, "deleted": True}


class TestTombstones:
    def test_a_tombstone_is_not_a_field_and_reserves_its_key(self, country_root):
        country_root.register("CO")
        write_fields(country_root, [{"id": "region"}, tombstone(), custom()])
        read = country_root.store("CO").read_fields()
        assert not read.is_default and read.errors == []
        assert "certificac" not in ids(read.fields)
        assert ids(read.fields)[:2] == ["region", "lote"]
        assert read.deleted_keys == {"certificac"}
        assert "certificac" not in ids(get_fields("CO"))

    def test_tombstones_do_not_count_toward_the_cap(self, country_root):
        country_root.register("CO")
        write_fields(
            country_root,
            [
                *(custom(f"f{n}") for n in range(10)),
                tombstone("gone1"),
                tombstone("gone2"),
            ],
        )
        read = country_root.store("CO").read_fields()
        assert read.errors == [] and not read.is_default
        assert read.deleted_keys == {"gone1", "gone2"}

    def test_default_has_no_deleted_keys(self, country_root):
        country_root.register("CO")
        assert country_root.store("CO").read_fields().deleted_keys == frozenset()

    @pytest.mark.parametrize(
        ("entry", "message"),
        [
            ({"id": "certificac", "deleted": "true"}, "deleted"),
            ({"id": "certificac", "deleted": False}, "deleted"),
            ({"id": "region", "deleted": True}, "can't be deleted"),
            ({"id": "producer", "deleted": True}, "can't be deleted"),
            ({"id": "Bad Key", "deleted": True}, "id"),
            ({"id": "area", "deleted": True}, "can't be deleted"),
            ({"id": "country", "deleted": True}, "reserved"),
            ({"deleted": True}, "id"),
        ],
    )
    def test_invalid_tombstone_gives_the_default(self, country_root, entry, message):
        country_root.register("CO")
        write_fields(country_root, [custom(), entry])
        read = country_root.store("CO").read_fields()
        assert read.is_default and read.fields == DEFAULT_FIELDS
        assert len(read.errors) == 1
        assert message in read.errors[0]
        assert read.errors[0].startswith("entry 1")

    def test_tombstone_and_live_field_with_the_same_key(self, country_root):
        country_root.register("CO")
        write_fields(country_root, [tombstone("lote"), custom()])
        read = country_root.store("CO").read_fields()
        assert read.is_default
        assert any("repeated" in error for error in read.errors)

    def test_update_fields_keeps_the_tombstone_in_place(self, country_root):
        country_root.register("CO")
        store = country_root.store("CO")
        write_fields(country_root, [{"id": "region"}, tombstone(), custom()])

        def mutate(raw):
            return [
                {**entry, "enabled": False} if entry["id"] == "region" else entry
                for entry in raw
            ]

        file = store.update_fields(mutate)
        written = json.loads((country_root.root / "CO" / "fields.json").read_text())
        assert written[1] == tombstone()
        assert written[0] == {"id": "region", "enabled": False}
        assert file.deleted_keys == {"certificac"}

    def test_country_fields_file_is_the_default_for_other_countries(self, country_root):
        from app.modules.layers.store import get_layers_root

        country_root.register("CO")
        write_fields(country_root, [tombstone(), custom()])
        root = get_layers_root()
        assert root.country_fields_file("CO").deleted_keys == {"certificac"}
        assert root.country_fields_file("ZZ").deleted_keys == frozenset()
        assert root.country_fields("CO") == root.country_fields_file("CO").fields


class TestCacheAndIo:
    def test_a_rewrite_is_picked_up(self, country_root):
        country_root.register("CO")
        write_fields(country_root, [{"id": "region"}])
        assert ids(get_fields("CO"))[0] == "region"
        write_fields(country_root, [{"id": "association"}, {"id": "region"}])
        assert ids(get_fields("CO"))[:2] == ["association", "region"]

    def test_io_error_is_not_cached(self, country_root, monkeypatch):
        country_root.register("CO")
        write_fields(country_root, [{"id": "region"}])
        real_open = builtins.open
        failures = []

        def flaky_open(file, *args, **kwargs):
            if str(file).endswith("fields.json") and not failures:
                failures.append(file)
                raise OSError(5, "Input/output error", str(file))
            return real_open(file, *args, **kwargs)

        monkeypatch.setattr(builtins, "open", flaky_open)
        store = country_root.store("CO")
        first = store.read_fields()
        assert not first.readable and first.is_default
        assert first.fields == DEFAULT_FIELDS
        assert not any(str(country_root.root) in error for error in first.errors)
        second = store.read_fields()
        assert second.readable and not second.is_default
        assert second.fields[0]["id"] == "region"


class TestFixture:
    @pytest.mark.skipif(WEB_FIELDS_FIXTURE_PATH is None, reason="apps/web is absent")
    def test_the_web_fixture_equals_the_default(self):
        assert WEB_FIELDS_FIXTURE_PATH is not None
        assert WEB_FIELDS_FIXTURE_PATH.read_text(encoding="utf-8") == render()


class TestUpdateFields:
    def test_never_writes_what_readers_reject(self, country_root):
        country_root.register("CO")
        store = country_root.store("CO")
        write_fields(country_root, [custom()])
        before = (country_root.root / "CO" / "fields.json").read_bytes()
        with pytest.raises(ValueError):
            store.update_fields(lambda raw: [*raw, custom()])
        assert (country_root.root / "CO" / "fields.json").read_bytes() == before

    def test_materialises_the_missing_core_and_builtin_entries(self, country_root):
        country_root.register("CO")
        store = country_root.store("CO")
        seen: list[list[dict]] = []

        def mutate(raw):
            seen.append(raw)
            return [*raw, custom()]

        file = store.update_fields(mutate)
        assert [entry["id"] for entry in seen[0]] == DEFAULT_IDS
        stored = json.loads((country_root.root / "CO" / "fields.json").read_text())
        assert [entry["id"] for entry in stored] == [*DEFAULT_IDS, "lote"]
        assert ids(file.fields) == [*DEFAULT_IDS, "lote"]
        assert not file.is_default

    def test_mutator_sees_unlisted_entries_after_the_listed_ones(self, country_root):
        country_root.register("CO")
        store = country_root.store("CO")
        write_fields(country_root, [custom(), {"id": "producer"}])
        seen: list[list[dict]] = []
        store.update_fields(lambda raw: seen.append(raw) or raw)
        assert [e["id"] for e in seen[0]][:2] == ["lote", "producer"]
        assert len(seen[0]) == len(DEFAULT_IDS) + 1

    def test_refuses_an_invalid_file(self, country_root):
        from app.modules.layers.store import FieldsInvalid

        country_root.register("CO")
        write_fields(country_root, [custom(), custom()])
        with pytest.raises(FieldsInvalid) as raised:
            country_root.store("CO").update_fields(lambda raw: raw)
        assert "repeated" in raised.value.errors[0]

    def test_refuses_an_unreadable_file(self, country_root):
        from app.modules.layers.store import FieldsUnreadable

        country_root.register("CO")
        write_fields(country_root, "{")
        with pytest.raises(FieldsUnreadable):
            country_root.store("CO").update_fields(lambda raw: raw)

    def test_the_next_read_comes_from_the_written_version(
        self, country_root, monkeypatch
    ):
        country_root.register("CO")
        store = country_root.store("CO")
        store.update_fields(lambda raw: [*raw, custom()])

        def fail(*args, **kwargs):
            raise AssertionError("the file was read again")

        monkeypatch.setattr(builtins, "open", fail)
        assert ids(store.read_fields().fields)[-1] == "lote"
