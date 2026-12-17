"""Fill the missing coverage periods of a layers root from the layers' years.

    uv run python -m app.modules.layers.coverage_periods --root <dir> [--dry-run]

`period_start` becomes 1 January of the baseline year and `period_end` 31 December of
the comparison year. Only a field that is missing or null is filled: a period already
set is never overwritten. GFW and TMF start the year after the baseline, and layers
without years are left alone. Run it once per release; it is idempotent.
"""

import argparse
import sys
from dataclasses import dataclass, field
from datetime import date
from pathlib import Path
from typing import Any, Callable

from app.config.logger import logger
from app.modules.layers.categories import (
    is_tombstone,
    period_problem,
    stored_date,
    stored_year,
    years_problem,
)
from app.modules.layers.store import LayersRoot, LayerStore

# Their rasters only keep loss after the baseline year (`gt(baseline)` in
# tools/update-gfw-tmf/run.py), so the period starts the year after it.
POST_BASELINE_DATASETS = frozenset({"gfw.json", "tmf.json"})

PERIOD_FIELDS = ("period_start", "period_end")


@dataclass(frozen=True)
class FieldChange:
    country: str | None
    layer_id: Any
    field: str
    old: Any
    new: str

    def __str__(self) -> str:
        old = "null" if self.old is None else self.old
        return (
            f"{self.country or '-'} {self.layer_id} {self.field}: "
            f"{old} -> {self.new}"
        )


@dataclass
class FillReport:
    changes: list[FieldChange] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


def _filled(entry: dict, country: str | None) -> tuple[dict, list[FieldChange], str]:
    """The entry with its missing period filled, the changes, and a warning ("" when
    none). On a warning the entry comes back unchanged."""
    label = f"{country or '-'} {entry.get('id')}"
    try:
        baseline = stored_year(entry.get("baseline"))
        compared_against = stored_year(entry.get("compared_against"))
        current_start = stored_date(entry.get("period_start"))
        current_end = stored_date(entry.get("period_end"))
    except ValueError as exc:
        return entry, [], f"{label}: left untouched, {exc}"
    problem = years_problem(baseline, compared_against)
    if problem is not None:
        return entry, [], f"{label}: left untouched, {problem}"
    if baseline is None or compared_against is None:
        return entry, [], ""

    if entry.get("attributes_filename") in POST_BASELINE_DATASETS:
        start_year = baseline + 1
    else:
        start_year = baseline
    start = current_start if current_start is not None else date(start_year, 1, 1)
    end = current_end if current_end is not None else date(compared_against, 12, 31)
    problem = period_problem(start, end)
    if problem is not None:
        return entry, [], f"{label}: left untouched, {problem}"

    filled = dict(entry)
    changes = []
    for name, current, value in (
        ("period_start", current_start, start),
        ("period_end", current_end, end),
    ):
        if current is None:
            filled[name] = value.isoformat()
            changes.append(
                FieldChange(
                    country, entry.get("id"), name, entry.get(name), filled[name]
                )
            )
    return filled, changes, ""


def fill_periods(
    entries: list[dict], country: str | None
) -> tuple[list[dict], list[FieldChange], list[str]]:
    """New entries with every missing coverage period filled, the changes made and
    the warnings for the entries left untouched. `entries` is never mutated."""
    result: list[dict] = []
    changes: list[FieldChange] = []
    warnings: list[str] = []
    for entry in entries:
        if is_tombstone(entry):
            result.append(entry)
            continue
        filled, entry_changes, warning = _filled(entry, country)
        result.append(filled)
        changes.extend(entry_changes)
        if warning:
            warnings.append(warning)
    return result, changes, warnings


def _raw_index(store: LayerStore) -> list[dict] | None:
    content = LayerStore._read_json(store.index_path)
    if isinstance(content, list) and all(isinstance(e, dict) for e in content):
        return content
    return None


def fill_root(
    root: Path, dry_run: bool, log: Callable[[str], None] = print
) -> FillReport:
    """Fill every index of a layers root (flat or per-country). The indexes are read
    raw, so the defaults `read_index` adds are never written back. An index that
    can't be read is reported and the others continue."""
    report = FillReport()
    layers_root = LayersRoot(root)
    stores: list[tuple[str | None, LayerStore]]
    if layers_root.is_per_country():
        registry = layers_root.read_registry()
        if registry is None:
            report.errors.append("the country registry cannot be read")
            return report
        stores = [(c["code"], layers_root.country_store(c["code"])) for c in registry]
    else:
        stores = [(None, layers_root.flat)]

    for country, store in stores:
        entries = _raw_index(store)
        if entries is None:
            report.errors.append(f"{country or 'flat'}: cannot read {store.index_path}")
            continue
        filled, changes, warnings = fill_periods(entries, country)
        for change in changes:
            log(str(change))
        for warning in warnings:
            logger.warning(warning)
        report.changes.extend(changes)
        report.warnings.extend(warnings)
        if changes and not dry_run:
            store.write_index(filled)
    return report


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args(argv)
    report = fill_root(args.root, args.dry_run)
    for error in report.errors:
        print(f"Error: {error}", file=sys.stderr)
    verb = "would fill" if args.dry_run else "filled"
    print(f"{verb} {len(report.changes)} field(s)")
    return 1 if report.errors else 0


if __name__ == "__main__":
    sys.exit(main())
