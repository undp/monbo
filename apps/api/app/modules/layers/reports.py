"""A country's report types as stored in its `reports.json`, and the effective fields
of each.

`fields.json` is the EUDR report's order and flags, so a country without `reports.json`
has exactly the configuration it always had. A report other than EUDR owns its fields:
its `fields` holds the core fields it places, its builtin fields with their flags (and
the `region` and `association` labels), the full definition of its custom fields and
the tombstones of the ones it deleted. It never refers to `fields.json`.

The file is a JSON list. Each report is validated on its own, so one bad entry doesn't
take the others down; an id that appears more than once is rejected in every copy. A
deleted report stays as a tombstone, `{"id": ..., "deleted": true}`, so its id is never
given again. A file that is not JSON or not a list serves no stored report.

Every country has the built-in `eudr` report. A stored `eudr` entry only overrides its
name and description, and it can't be deleted.

Parsing checks the report's fields too (`parse_report_fields`): a report whose field
list has an invalid item, a repeated id or too many custom fields is rejected whole,
because dropping one field would silently change its template. A change to
`fields.json` never reaches a stored report.
"""

from collections import Counter
from dataclasses import dataclass, field
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.modules.layers.categories import (
    CATEGORY_ID_PATTERN,
    DESCRIPTION_MAX_LENGTH,
    NAME_MAX_LENGTH,
)
from app.modules.layers.fields import (
    CORE_FIELD_IDS,
    DEFAULT_ORDER,
    FieldsFile,
    parse_report_fields,
)

REPORTS_FILENAME = "reports.json"
BUILTIN_REPORT_ID = "eudr"
REPORT_ID_PATTERN = CATEGORY_ID_PATTERN
# Per country, EUDR included; deleted reports don't count.
REPORTS_MAX = 10

_BUILTIN_NAME = {"es": "Debida diligencia EUDR", "en": "EUDR due diligence"}
_BUILTIN_DESCRIPTION = {
    "es": (
        "Los datos que pide el Reglamento europeo de deforestación (EUDR): "
        "fecha de producción, producción y tipo de cultivo."
    ),
    "en": (
        "The data the EU Deforestation Regulation (EUDR) asks for: "
        "production date, production and crop type."
    ),
}


class _Stored(BaseModel):
    # Strict: "true" is not a flag. Unknown keys are ignored, so a file written by a
    # later release still loads.
    model_config = ConfigDict(strict=True, extra="ignore")


class _Name(_Stored):
    es: str = Field(min_length=1, max_length=NAME_MAX_LENGTH)
    en: str = Field(min_length=1, max_length=NAME_MAX_LENGTH)


class _Description(_Stored):
    es: str = Field(max_length=DESCRIPTION_MAX_LENGTH)
    en: str = Field(max_length=DESCRIPTION_MAX_LENGTH)


def _default_report_fields() -> list[dict]:
    return [
        {"id": field_id} for field_id in DEFAULT_ORDER if field_id in CORE_FIELD_IDS
    ]


class StoredReport(_Stored):
    id: str = Field(pattern=REPORT_ID_PATTERN)
    name: _Name
    description: _Description
    enabled: bool = True
    # The report's own fields, validated by `parse_report_fields`.
    fields: list[dict] = Field(default_factory=_default_report_fields)


class _StoredEudr(_Stored):
    id: Literal["eudr"]
    name: _Name
    description: _Description


class _StoredDeletedReport(_Stored):
    id: str = Field(pattern=REPORT_ID_PATTERN)
    deleted: Literal[True]
    # The custom keys the report had, live or deleted: they stay taken. An entry
    # written before this field existed has none.
    field_keys: list[str] = Field(default_factory=list)


@dataclass(frozen=True)
class ReportsFile:
    """A country's `reports.json`, as read. A missing file is readable and empty."""

    readable: bool = True
    # The valid reports other than EUDR, in file order (StoredReport dumps).
    reports: list[dict] = field(default_factory=list)
    # The stored `eudr` entry's `name` and `description`, when it is valid.
    eudr_texts: dict | None = None
    # Ids of rejected entries: invalid, or repeated.
    invalid_ids: frozenset[str] = frozenset()
    # One message per problem, for the logs and the admin.
    errors: list[str] = field(default_factory=list)
    # Ids of deleted reports (tombstones): reserved, never listed.
    deleted_ids: frozenset[str] = frozenset()
    # The custom field keys of the deleted reports: reserved in the country.
    deleted_report_keys: frozenset[str] = frozenset()


def _describe(error: ValidationError) -> str:
    return "; ".join(
        f"{'.'.join(str(part) for part in issue['loc']) or 'entry'}: {issue['msg']}"
        for issue in error.errors()
    )


def parse_reports(content: Any) -> ReportsFile:
    """Validate the parsed content of a `reports.json` (None when it isn't JSON),
    each report's own fields included."""
    if not isinstance(content, list):
        return ReportsFile(
            readable=False, errors=[f"{REPORTS_FILENAME} is not a JSON list"]
        )
    ids = Counter(
        entry["id"]
        for entry in content
        if isinstance(entry, dict) and isinstance(entry.get("id"), str)
    )
    reports: list[dict] = []
    eudr_texts: dict | None = None
    invalid_ids: set[str] = set()
    deleted_ids: set[str] = set()
    deleted_report_keys: set[str] = set()
    errors: list[str] = []
    for position, entry in enumerate(content):
        raw_id = entry.get("id") if isinstance(entry, dict) else None
        where = f"entry {position}" + (
            f" ('{raw_id}')" if isinstance(raw_id, str) else ""
        )
        if isinstance(entry, dict) and "deleted" in entry:
            if raw_id == BUILTIN_REPORT_ID:
                errors.append(
                    f"{where}: the {BUILTIN_REPORT_ID} report can't be deleted"
                )
                continue
            try:
                tombstone = _StoredDeletedReport.model_validate(entry)
            except ValidationError as error:
                errors.append(f"{where}: {_describe(error)}")
                if isinstance(raw_id, str):
                    invalid_ids.add(raw_id)
                continue
            if ids[tombstone.id] > 1:
                errors.append(f"{where}: the id is repeated")
                invalid_ids.add(tombstone.id)
                continue
            deleted_ids.add(tombstone.id)
            deleted_report_keys.update(tombstone.field_keys)
            continue
        model: type[_StoredEudr] | type[StoredReport] = (
            _StoredEudr if raw_id == BUILTIN_REPORT_ID else StoredReport
        )
        try:
            report = model.model_validate(entry)
        except ValidationError as error:
            errors.append(f"{where}: {_describe(error)}")
            if isinstance(raw_id, str) and raw_id != BUILTIN_REPORT_ID:
                invalid_ids.add(raw_id)
            continue
        if ids[report.id] > 1:
            errors.append(f"{where}: the id is repeated")
            if report.id != BUILTIN_REPORT_ID:
                invalid_ids.add(report.id)
            continue
        if isinstance(report, StoredReport):
            problems = parse_report_fields(report.fields).errors
            if problems:
                errors.extend(f"{where}: {problem}" for problem in problems)
                invalid_ids.add(report.id)
                continue
        if isinstance(report, _StoredEudr):
            eudr_texts = {
                "name": report.name.model_dump(),
                "description": report.description.model_dump(),
            }
        else:
            reports.append(report.model_dump())
    return ReportsFile(
        reports=reports,
        eudr_texts=eudr_texts,
        invalid_ids=frozenset(invalid_ids),
        errors=errors,
        deleted_ids=frozenset(deleted_ids),
        deleted_report_keys=frozenset(deleted_report_keys),
    )


def effective_reports(reports: ReportsFile, catalogue: FieldsFile) -> list[dict]:
    """A country's reports, enabled or not: the built-in EUDR first, on the
    catalogue's `fields.json`, then the valid stored ones in file order, each on its
    own fields. Every report also carries its `unlisted` builtin fields and its
    `deleted_keys`."""
    texts = reports.eudr_texts or {
        "name": _BUILTIN_NAME,
        "description": _BUILTIN_DESCRIPTION,
    }
    result: list[dict] = [
        {
            "id": BUILTIN_REPORT_ID,
            "builtin": True,
            "name": texts["name"],
            "description": texts["description"],
            "enabled": True,
            "fields": catalogue.fields,
            "unlisted": catalogue.unlisted,
            "deleted_keys": catalogue.deleted_keys,
        }
    ]
    for report in reports.reports:
        own = parse_report_fields(report["fields"])
        result.append(
            {
                "id": report["id"],
                "builtin": False,
                "name": report["name"],
                "description": report["description"],
                "enabled": report["enabled"],
                "fields": own.fields,
                "unlisted": own.unlisted,
                "deleted_keys": own.deleted_keys,
            }
        )
    return result


def _listed(entry: dict) -> list[dict]:
    """The raw `fields` of a report entry: a report that stores none has the core
    fields."""
    if "fields" in entry:
        return entry["fields"]
    return _default_report_fields()


def with_new_field(entry: dict, item: dict) -> list[dict]:
    """The `fields` of the raw report `entry` with `item` (a custom field's full
    definition or a builtin's flags) appended."""
    return [*_listed(entry), item]


def with_field_changes(
    entry: dict, key: str, changes: dict, drop: tuple = ()
) -> list[dict]:
    """The `fields` of the raw report `entry` with `changes` set on the item `key`
    (minus the keys in `drop`); every other item, and the unknown keys of this one,
    stay as stored."""
    return [
        (
            {k: v for k, v in {**item, **changes}.items() if k not in drop}
            if item["id"] == key
            else item
        )
        for item in _listed(entry)
    ]


def with_field_order(entry: dict, order: list[str]) -> list[dict]:
    """The `fields` of the raw report `entry` with its items in `order`, then its
    tombstones. A core field the entry didn't list is written `{"id": key}`."""
    stored = {item["id"]: item for item in _listed(entry) if "deleted" not in item}
    tombstones = [item for item in _listed(entry) if "deleted" in item]
    return [stored.get(key) or {"id": key} for key in order] + tombstones


def without_field(entry: dict, key: str) -> list[dict]:
    """The `fields` of the raw report `entry` without the item `key`."""
    return [item for item in _listed(entry) if item["id"] != key]


def with_field_deleted(entry: dict, key: str) -> list[dict]:
    """The `fields` of the raw report `entry` with the item `key` replaced, in place,
    by its tombstone."""
    return [
        {"id": key, "deleted": True} if item["id"] == key else item
        for item in _listed(entry)
    ]
