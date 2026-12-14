"""Clean the layer texts of a layers root: no years in the alias, no obsolete keys.

    uv run python -m app.modules.layers.layer_texts --root <dir> [--dry-run]

The app adds the period's years to an alias ("GFW" is shown "GFW 2021–2023"), so a
trailing year is stripped from every alias, and the free texts `contentDate` and
`publishDate`, which nothing reads any more, are deleted. The `resolution` text is kept
and never touched. Each change is printed. An alias that would become empty, or still
has a year elsewhere, is reported and left as it is. It is idempotent.
"""

import argparse
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable

from app.config.logger import logger
from app.modules.layers.categories import ALIAS_YEAR, is_tombstone
from app.modules.layers.store import SUPPORTED_LANGUAGES, LayersRoot, LayerStore

OBSOLETE_ATTRIBUTES = ("contentDate", "publishDate")

TRAILING_YEARS = re.compile(
    r"\s*\(?\s*(?:19|20)\d{2}(?:\s*[-–—/]\s*(?:19|20)\d{2})?\s*\)?\s*$"
)


@dataclass(frozen=True)
class TextChange:
    country: str | None
    layer_id: Any
    language: str
    field: str
    old: Any
    new: str | None

    def __str__(self) -> str:
        head = f"{self.country or '-'} {self.layer_id} {self.language} {self.field}:"
        if self.new is None:
            return f"{head} removed (was {self.old!r})"
        return f"{head} {self.old!r} -> {self.new!r}"


@dataclass
class CleanReport:
    changes: list[TextChange] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


def clean_attributes(
    attributes: dict, country: str | None, layer_id: Any, language: str
) -> tuple[dict, list[TextChange], list[str]]:
    """A new attributes dict without the years of the alias and the obsolete keys, the
    changes made and the warnings. `attributes` is never mutated."""
    label = f"{country or '-'} {layer_id} {language}"
    cleaned = dict(attributes)
    changes: list[TextChange] = []
    warnings: list[str] = []

    if "alias" in cleaned:
        alias = cleaned["alias"]
        if not isinstance(alias, str):
            warnings.append(f"{label}: alias is not text; left untouched")
        else:
            new_alias = alias
            only_years = False
            stripped = TRAILING_YEARS.sub("", alias).strip()
            if stripped and stripped != alias:
                changes.append(
                    TextChange(country, layer_id, language, "alias", alias, stripped)
                )
                new_alias = stripped
                cleaned["alias"] = stripped
            elif not stripped:
                only_years = True
                warnings.append(
                    f"{label}: alias '{alias}' is only years; left untouched, "
                    "fix it in /admin"
                )
            still_has_year = ALIAS_YEAR.search(new_alias) is not None
            if still_has_year and not only_years:
                warnings.append(
                    f"{label}: alias '{new_alias}' still contains a year; "
                    "fix it in /admin"
                )

    for key in OBSOLETE_ATTRIBUTES:
        if key in cleaned:
            changes.append(
                TextChange(country, layer_id, language, key, cleaned.pop(key), None)
            )
    return cleaned, changes, warnings


def _raw_index(store: LayerStore) -> list[dict] | None:
    content = LayerStore._read_json(store.index_path)
    if isinstance(content, list) and all(isinstance(e, dict) for e in content):
        return content
    return None


def clean_root(
    root: Path, dry_run: bool, log: Callable[[str], None] = print
) -> CleanReport:
    """Clean every attributes file of a layers root (flat or per-country). The indexes
    are read raw, so the defaults `read_index` adds are never written back. A file
    that can't be read is reported and the others continue."""
    report = CleanReport()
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

    seen: set[tuple[str, str, str]] = set()
    for country, store in stores:
        entries = _raw_index(store)
        if entries is None:
            report.errors.append(f"{country or 'flat'}: cannot read {store.index_path}")
            continue
        for entry in entries:
            filename = entry.get("attributes_filename")
            if is_tombstone(entry) or not isinstance(filename, str):
                continue
            for language in SUPPORTED_LANGUAGES:
                key = (str(store.root), filename, language)
                if key in seen:
                    continue
                seen.add(key)
                label = f"{country or 'flat'} {filename} {language}"
                path = store.attributes_path(filename, language)
                if path is None:
                    report.errors.append(f"{label}: invalid file name")
                    continue
                if not path.exists():
                    warning = f"{label}: attributes file is missing"
                    logger.warning(warning)
                    report.warnings.append(warning)
                    continue
                attributes = LayerStore._read_json(path)
                if not isinstance(attributes, dict):
                    report.errors.append(f"{label}: cannot read it as an object")
                    continue
                cleaned, changes, warnings = clean_attributes(
                    attributes, country, entry.get("id"), language
                )
                for change in changes:
                    log(str(change))
                for warning in warnings:
                    logger.warning(warning)
                report.changes.extend(changes)
                report.warnings.extend(warnings)
                if changes and not dry_run:
                    store.write_attributes(filename, language, cleaned)
    return report


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args(argv)
    report = clean_root(args.root, args.dry_run)
    for error in report.errors:
        print(f"Error: {error}", file=sys.stderr)
    verb = "would change" if args.dry_run else "changed"
    print(f"{verb} {len(report.changes)} field(s)")
    return 1 if report.errors else 0


if __name__ == "__main__":
    sys.exit(main())
