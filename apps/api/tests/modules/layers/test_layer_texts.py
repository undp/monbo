"""Layer texts cleaned: the alias without years, no obsolete keys, the command on a
root and the Git-tracked attributes as its fixed point."""

import copy
import json
from pathlib import Path

import pytest

from app.modules.layers.categories import ALIAS_YEAR
from app.modules.layers.layer_texts import (
    OBSOLETE_ATTRIBUTES,
    clean_attributes,
    clean_root,
    main,
)

ATTRIBUTES_DIR = Path(__file__).resolve().parents[3] / "app" / "maps" / "metadata"


def silent(_):
    pass


def layer(layer_id=0, attributes="gfw.json", **overrides):
    return {"id": layer_id, "attributes_filename": attributes, **overrides}


def dirty(alias="GFW 2020-2023"):
    return {
        "name": "Global",
        "alias": alias,
        "resolution": "30 x 30",
        "contentDate": "2000-2023",
        "publishDate": None,
    }


def write_attributes(country_root, code, filename, language, attributes):
    country_root.store(code).write_attributes(filename, language, attributes)


def read_attributes(country_root, code, filename, language):
    path = country_root.root / code / "metadata" / "attributes" / language / filename
    return json.loads(path.read_text(encoding="utf-8"))


# --- The Git-tracked attributes -----------------------------------------------


def test_the_git_tracked_attributes_are_clean():
    paths = sorted((ATTRIBUTES_DIR / "attributes").glob("*/*.json"))
    assert len(paths) == 12
    aliases = []
    for path in paths:
        content = json.loads(path.read_text(encoding="utf-8"))
        assert not set(OBSOLETE_ATTRIBUTES) & set(content), path
        assert ALIAS_YEAR.search(content["alias"]) is None, path
        aliases.append(content["alias"])
    assert sorted(aliases) == sorted(
        ["GFW", "TMF", "MAATE", "MAATE", "IDEAM", "MOCUPP"] * 2
    )
    gfw = json.loads((ATTRIBUTES_DIR / "attributes/es/gfw.json").read_text("utf-8"))
    assert gfw["name"] == "Global Forest Watch"
    assert gfw["source"].startswith("Global Forest Watch, en colaboración")


# --- clean_attributes ----------------------------------------------------------


@pytest.mark.parametrize(
    "alias, expected",
    [
        ("GFW 2020-2023", "GFW"),
        ("MOCUPP (2021–2022)", "MOCUPP"),
        ("IDEAM 2023", "IDEAM"),
        ("TMF 2020 / 2023", "TMF"),
    ],
)
def test_the_trailing_years_of_an_alias_are_stripped(alias, expected):
    cleaned, changes, warnings = clean_attributes({"alias": alias}, "CO", 3, "es")

    assert cleaned == {"alias": expected}
    assert [(c.field, c.old, c.new) for c in changes] == [("alias", alias, expected)]
    assert warnings == []


@pytest.mark.parametrize(
    "alias", ["Sentinel-2", "GFW", "26 National agricultural frontier"]
)
def test_an_alias_without_trailing_years_is_unchanged(alias):
    cleaned, changes, warnings = clean_attributes({"alias": alias}, "CO", 3, "es")

    assert cleaned == {"alias": alias}
    assert changes == [] and warnings == []


def test_the_obsolete_keys_are_removed_keeping_the_order_of_the_rest():
    attributes = {
        "name": "N",
        "alias": "A",
        "resolution": "30 x 30",
        "contentDate": None,
        "updateFrequency": "Anual",
        "publishDate": "2024",
    }
    original = copy.deepcopy(attributes)

    cleaned, changes, _ = clean_attributes(attributes, "CO", 3, "es")

    assert attributes == original
    assert list(cleaned.items()) == [
        ("name", "N"),
        ("alias", "A"),
        ("resolution", "30 x 30"),
        ("updateFrequency", "Anual"),
    ]
    assert (
        [c.field for c in changes]
        == list(OBSOLETE_ATTRIBUTES)
        == [
            "contentDate",
            "publishDate",
        ]
    )
    assert str(changes[0]) == "CO 3 es contentDate: removed (was None)"


def test_a_change_prints_the_old_and_the_new_alias():
    _, [change], _ = clean_attributes({"alias": "GFW 2020"}, None, 0, "en")

    assert str(change) == "- 0 en alias: 'GFW 2020' -> 'GFW'"


def test_an_alias_that_is_only_years_is_left_with_a_warning():
    cleaned, changes, warnings = clean_attributes({"alias": "2023"}, "CO", 3, "es")

    assert cleaned == {"alias": "2023"} and changes == []
    assert len(warnings) == 1 and "only years" in warnings[0]


def test_a_year_that_is_not_trailing_is_warned_and_not_changed():
    cleaned, changes, warnings = clean_attributes(
        {"alias": "GFW 2020 v2"}, "CO", 3, "es"
    )

    assert cleaned == {"alias": "GFW 2020 v2"} and changes == []
    assert len(warnings) == 1 and "still contains a year" in warnings[0]


def test_an_alias_that_is_not_text_is_left_with_a_warning():
    cleaned, changes, warnings = clean_attributes({"alias": 5}, "CO", 3, "es")

    assert cleaned == {"alias": 5} and changes == []
    assert len(warnings) == 1


# --- clean_root ----------------------------------------------------------------


def two_countries(country_root):
    country_root.register("CO", "EC")
    country_root.country("CO").write_index([layer(0, "gfw.json")])
    country_root.country("EC").write_index([layer(0, "gfw.json")])
    for code in ("CO", "EC"):
        for language in ("es", "en"):
            write_attributes(country_root, code, "gfw.json", language, dirty())


def test_a_dry_run_writes_nothing_and_logs_the_changes(country_root):
    two_countries(country_root)
    path = country_root.root / "CO" / "metadata" / "attributes" / "es" / "gfw.json"
    before = path.read_bytes()
    printed = []

    report = clean_root(country_root.root, dry_run=True, log=printed.append)

    assert path.read_bytes() == before
    assert len(report.changes) == 3 * 4
    assert "CO 0 es alias: 'GFW 2020-2023' -> 'GFW'" in printed


def test_a_real_run_rewrites_the_changed_files_and_a_second_run_changes_nothing(
    country_root,
):
    two_countries(country_root)
    write_attributes(country_root, "EC", "gfw.json", "en", {"name": "N", "alias": "A"})
    clean = country_root.root / "EC" / "metadata" / "attributes" / "en" / "gfw.json"
    clean_before = clean.stat().st_mtime_ns

    report = clean_root(country_root.root, dry_run=False, log=silent)

    assert report.errors == []
    path = country_root.root / "CO" / "metadata" / "attributes" / "es" / "gfw.json"
    assert path.read_text(encoding="utf-8") == (
        json.dumps(
            {"name": "Global", "alias": "GFW", "resolution": "30 x 30"}, indent=2
        )
        + "\n"
    )
    assert clean.stat().st_mtime_ns == clean_before
    assert clean_root(country_root.root, dry_run=False, log=silent).changes == []


def test_a_tombstone_is_skipped(country_root):
    country_root.register("CO")
    country_root.country("CO").write_index(
        [{"id": 4, "deleted": True, "attributes_filename": "gfw.json"}]
    )
    write_attributes(country_root, "CO", "gfw.json", "es", dirty())

    report = clean_root(country_root.root, dry_run=False, log=silent)

    assert report.changes == []
    assert read_attributes(country_root, "CO", "gfw.json", "es")["alias"] != "GFW"


def test_two_layers_naming_the_same_file_give_one_line_per_field(country_root):
    country_root.register("CO")
    country_root.country("CO").write_index(
        [layer(0, "shared.json"), layer(1, "shared.json")]
    )
    for language in ("es", "en"):
        write_attributes(country_root, "CO", "shared.json", language, dirty())
    printed = []

    clean_root(country_root.root, dry_run=True, log=printed.append)

    assert len(printed) == 2 * 3
    assert all(line.startswith("CO 0 ") for line in printed)


def test_a_missing_attributes_file_is_a_warning_and_the_others_go_on(country_root):
    country_root.register("CO")
    country_root.country("CO").write_index([layer(0, "gone.json"), layer(1)])
    write_attributes(country_root, "CO", "gfw.json", "es", dirty())

    report = clean_root(country_root.root, dry_run=False, log=silent)

    assert any("gone.json" in w for w in report.warnings)
    assert report.errors == []
    assert read_attributes(country_root, "CO", "gfw.json", "es")["alias"] == "GFW"


def test_a_flat_root_is_cleaned_without_writing_index_defaults(maps_root):
    maps_root.store.write_index([layer(0)])
    maps_root.store.write_attributes("gfw.json", "es", dirty())
    index_before = maps_root.store.index_path.read_bytes()

    report = clean_root(maps_root.root, dry_run=False, log=silent)

    assert len(report.changes) == 3
    assert maps_root.store.read_attributes("gfw.json", "es")["alias"] == "GFW"
    assert maps_root.store.index_path.read_bytes() == index_before


def test_an_unreadable_file_is_an_error_and_the_other_country_is_cleaned(
    country_root, capsys
):
    two_countries(country_root)
    bad = country_root.root / "EC" / "metadata" / "attributes" / "es" / "gfw.json"
    bad.write_text("[]", encoding="utf-8")

    report = clean_root(country_root.root, dry_run=False, log=silent)

    assert len(report.errors) == 1 and report.errors[0].startswith("EC")
    assert read_attributes(country_root, "CO", "gfw.json", "es")["alias"] == "GFW"
    assert main(["--root", str(country_root.root)]) == 1
    assert "Error: EC" in capsys.readouterr().err


def test_an_unreadable_registry_is_reported(country_root):
    country_root.register("CO")
    (country_root.root / "countries.json").write_text("{not json", encoding="utf-8")

    report = clean_root(country_root.root, dry_run=False, log=silent)

    assert report.errors == ["the country registry cannot be read"]


def test_main_reports_the_count_and_returns_0(country_root, capsys):
    two_countries(country_root)

    assert main(["--root", str(country_root.root), "--dry-run"]) == 0

    assert "would change 12 field(s)" in capsys.readouterr().out
