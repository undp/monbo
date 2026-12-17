"""Coverage periods filled from the layers' years: the rule, the command on a root
and the Git-tracked index as the rule's fixed point."""

import copy
import json
import os
from pathlib import Path

from app.modules.layers.coverage_periods import (
    POST_BASELINE_DATASETS,
    fill_periods,
    fill_root,
    main,
)

REPO_INDEX = Path(__file__).resolve().parents[3] / "app" / "maps" / "index.json"


def entry(layer_id=0, attributes="ideam.json", **overrides):
    return {
        "id": layer_id,
        "attributes_filename": attributes,
        "baseline": "2020",
        "compared_against": "2023",
        **overrides,
    }


def fields(filled):
    return filled.get("period_start"), filled.get("period_end")


# --- fill_periods --------------------------------------------------------------


def test_a_national_layer_gets_the_whole_years():
    [filled], changes, warnings = fill_periods([entry()], "CO")

    assert fields(filled) == ("2020-01-01", "2023-12-31")
    assert [(c.country, c.layer_id, c.field, c.old, c.new) for c in changes] == [
        ("CO", 0, "period_start", None, "2020-01-01"),
        ("CO", 0, "period_end", None, "2023-12-31"),
    ]
    assert warnings == []


def test_gfw_and_tmf_start_the_year_after_the_baseline():
    layers = [
        entry(0, "gfw.json", period_start=None, period_end=None),
        entry(1, "tmf.json", period_start=None, period_end=None),
    ]

    filled, _, _ = fill_periods(layers, "EC")

    assert [fields(f) for f in filled] == [("2021-01-01", "2023-12-31")] * 2
    assert POST_BASELINE_DATASETS == {"gfw.json", "tmf.json"}


def test_a_period_already_set_is_kept_and_only_the_gap_is_filled():
    [filled], changes, _ = fill_periods(
        [entry(period_start="2019-06-01", period_end=None)], "CO"
    )

    assert fields(filled) == ("2019-06-01", "2023-12-31")
    assert [c.field for c in changes] == ["period_end"]


def test_a_set_start_after_the_derived_end_leaves_the_layer_untouched():
    layer = entry(period_start="2024-06-01", period_end=None)

    [filled], changes, warnings = fill_periods([layer], "CO")

    assert filled == layer
    assert changes == []
    assert len(warnings) == 1 and "period_start" in warnings[0]


def test_a_complete_period_is_not_touched():
    layer = entry(period_start="2019-06-01", period_end="2024-02-01")

    [filled], changes, warnings = fill_periods([layer], "CO")

    assert filled == layer
    assert (changes, warnings) == ([], [])


def test_a_layer_without_years_is_left_alone_without_a_warning():
    layer = entry(baseline=None, compared_against=None)

    [filled], changes, warnings = fill_periods([layer], "CO")

    assert filled == layer
    assert (changes, warnings) == ([], [])


def test_a_layer_without_year_keys_is_left_alone():
    layer = {"id": 3, "attributes_filename": "x.json"}

    [filled], changes, warnings = fill_periods([layer], None)

    assert filled == layer
    assert (changes, warnings) == ([], [])


def test_invalid_data_is_left_untouched_with_a_warning():
    layers = [
        entry(0, baseline="20x0"),
        entry(1, baseline="2024", compared_against="2023"),
        entry(2, compared_against=None),
        entry(3, period_start="2021-13-01"),
        entry(4, "gfw.json", baseline="2020", compared_against="2020"),
    ]

    filled, changes, warnings = fill_periods(layers, "CO")

    assert filled == layers
    assert changes == []
    assert len(warnings) == 5
    assert all("left untouched" in w for w in warnings)


def test_the_input_is_not_mutated():
    layers = [entry()]
    before = copy.deepcopy(layers)

    fill_periods(layers, "CO")

    assert layers == before


def test_missing_keys_count_as_null():
    [filled], changes, _ = fill_periods([entry()], "CO")

    assert [c.old for c in changes] == [None, None]
    assert fields(filled) == ("2020-01-01", "2023-12-31")


# --- fill_root -----------------------------------------------------------------


def raw_index(path):
    return json.loads(path.read_text(encoding="utf-8"))


def test_a_per_country_root_is_filled_and_the_changes_are_printed(country_root):
    country_root.register("CO", "EC")
    country_root.country("CO").write_index([entry(3)])
    country_root.country("EC").write_index([entry(0, "gfw.json")])
    printed = []

    report = fill_root(country_root.root, dry_run=False, log=printed.append)

    assert printed == [
        "CO 3 period_start: null -> 2020-01-01",
        "CO 3 period_end: null -> 2023-12-31",
        "EC 0 period_start: null -> 2021-01-01",
        "EC 0 period_end: null -> 2023-12-31",
    ]
    assert report.errors == []
    assert fields(raw_index(country_root.root / "CO" / "index.json")[0]) == (
        "2020-01-01",
        "2023-12-31",
    )
    assert fields(raw_index(country_root.root / "EC" / "index.json")[0]) == (
        "2021-01-01",
        "2023-12-31",
    )


def test_a_flat_root_is_filled(maps_root):
    maps_root.write_index([entry(2)])
    printed = []

    fill_root(maps_root.root, dry_run=False, log=printed.append)

    assert printed[0] == "- 2 period_start: null -> 2020-01-01"
    assert fields(raw_index(maps_root.root / "index.json")[0]) == (
        "2020-01-01",
        "2023-12-31",
    )


def test_a_second_run_changes_nothing_and_does_not_rewrite(country_root):
    country_root.register("CO")
    country_root.country("CO").write_index([entry(3)])
    path = country_root.root / "CO" / "index.json"
    fill_root(country_root.root, dry_run=False, log=lambda _: None)
    os.utime(path, ns=(1_000_000_000, 1_000_000_000))
    after_first = path.read_bytes()

    report = fill_root(country_root.root, dry_run=False, log=lambda _: None)

    assert report.changes == []
    assert path.read_bytes() == after_first
    assert path.stat().st_mtime_ns == 1_000_000_000


def test_a_dry_run_leaves_every_index_byte_for_byte_equal(country_root):
    country_root.register("CO", "EC")
    country_root.country("CO").write_index([entry(3)])
    country_root.country("EC").write_index([entry(0, "gfw.json")])
    paths = [country_root.root / code / "index.json" for code in ("CO", "EC")]
    before = [p.read_bytes() for p in paths]
    printed = []

    report = fill_root(country_root.root, dry_run=True, log=printed.append)

    assert [p.read_bytes() for p in paths] == before
    assert len(printed) == 4
    assert len(report.changes) == 4


def test_defaults_are_not_written_back(maps_root):
    maps_root.write_index([entry(2)])

    fill_root(maps_root.root, dry_run=False, log=lambda _: None)

    [written] = raw_index(maps_root.root / "index.json")
    assert set(written) == {
        "id",
        "attributes_filename",
        "baseline",
        "compared_against",
        "period_start",
        "period_end",
    }


def test_an_unreadable_index_is_reported_and_the_others_continue(country_root):
    country_root.register("CO", "EC")
    (country_root.root / "CO" / "index.json").write_text("{not json", encoding="utf-8")
    country_root.country("EC").write_index([entry(0, "gfw.json")])

    report = fill_root(country_root.root, dry_run=False, log=lambda _: None)

    assert len(report.errors) == 1 and report.errors[0].startswith("CO")
    assert fields(raw_index(country_root.root / "EC" / "index.json")[0]) == (
        "2021-01-01",
        "2023-12-31",
    )


def test_an_unreadable_registry_is_reported_and_nothing_is_written(country_root):
    country_root.register("CO")
    country_root.country("CO").write_index([entry(3)])
    before = raw_index(country_root.root / "CO" / "index.json")
    (country_root.root / "countries.json").write_text("{not json", encoding="utf-8")

    report = fill_root(country_root.root, dry_run=False, log=lambda _: None)

    assert report.errors == ["the country registry cannot be read"]
    assert report.changes == []
    assert raw_index(country_root.root / "CO" / "index.json") == before
    assert main(["--root", str(country_root.root)]) == 1


def test_main_returns_0_on_a_dry_run_and_1_when_an_index_is_unreadable(
    country_root, capsys
):
    country_root.register("CO")
    country_root.country("CO").write_index([entry(3)])

    assert main(["--root", str(country_root.root), "--dry-run"]) == 0
    assert "would fill 2 field(s)" in capsys.readouterr().out

    (country_root.root / "CO" / "index.json").write_text("{", encoding="utf-8")
    assert main(["--root", str(country_root.root)]) == 1


# --- The Git-tracked index -----------------------------------------------------


def test_the_git_tracked_index_is_what_the_rule_derives():
    repo = json.loads(REPO_INDEX.read_text(encoding="utf-8"))
    stripped = [
        (
            e
            if e["attributes_filename"] in POST_BASELINE_DATASETS
            else {k: v for k, v in e.items() if k not in ("period_start", "period_end")}
        )
        for e in repo
    ]

    filled, _, warnings = fill_periods(stripped, None)

    assert warnings == []
    assert [fields(e) for e in filled] == [fields(e) for e in repo]
    assert all(fields(e) != (None, None) for e in repo)


def test_the_git_tracked_index_is_a_fixed_point_of_the_rule():
    repo = json.loads(REPO_INDEX.read_text(encoding="utf-8"))

    filled, changes, warnings = fill_periods(repo, None)

    assert (changes, warnings) == ([], [])
    assert filled == repo


# --- Tombstones ----------------------------------------------------------------


def test_a_tombstone_is_kept_byte_for_byte_with_no_warning():
    tombstone = {
        "id": 4,
        "deleted": True,
        "baseline": "2020",
        "compared_against": "2023",
    }
    extra = {"id": 5, "deleted": True, "note": "kept"}
    layer = entry(3)

    result, changes, warnings = fill_periods([tombstone, layer, extra], "CO")

    assert result[0] == tombstone and result[2] == extra
    assert [(c.layer_id, c.field) for c in changes] == [
        (3, "period_start"),
        (3, "period_end"),
    ]
    assert warnings == []


def test_fill_root_keeps_a_tombstone_while_filling_a_layer(country_root):
    country_root.register("CO")
    country_root.country("CO").write_index([{"id": 4, "deleted": True}, entry(3)])

    report = fill_root(country_root.root, dry_run=False, log=lambda _: None)

    stored = raw_index(country_root.root / "CO" / "index.json")
    assert stored[0] == {"id": 4, "deleted": True}
    assert fields(stored[1]) == ("2020-01-01", "2023-12-31")
    assert report.warnings == [] and report.errors == []
