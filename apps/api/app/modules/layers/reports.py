"""A country's report types as stored in its `reports.json`, and the effective fields
of each.

`fields.json` stays the country's field catalogue (custom field definitions and the
`region` and `association` labels) and is also the EUDR report's order and flags, so a
country without `reports.json` has exactly the configuration it always had. A report
other than EUDR lists the catalogue fields it uses, with its own flags and order.

The file is a JSON list. Each report is validated on its own, so one bad entry doesn't
take the others down; an id that appears more than once is rejected in every copy. A
deleted report stays as a tombstone, `{"id": ..., "deleted": true}`, so its id is never
given again. A file that is not JSON or not a list serves no stored report.

Every country has the built-in `eudr` report. A stored `eudr` entry only overrides its
name and description, and it can't be deleted.

Parsing checks the shape only. The references to the catalogue are checked on every
read (`report_fields`), so a change to `fields.json` alone never serves a stale
report. A report whose field list can't be resolved is rejected whole, because
dropping one field would silently change its template. When the catalogue itself is
not usable, no report other than EUDR is served.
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
)

REPORTS_FILENAME = "reports.json"
BUILTIN_REPORT_ID = "eudr"
REPORT_ID_PATTERN = CATEGORY_ID_PATTERN
# Per country, EUDR included; deleted reports don't count.
REPORTS_MAX = 10
# The fields the EUDR report can't relax: always enabled, required and in the report.
EUDR_MINIMUM = frozenset({"productionDate", "production", "cropType"})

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


class StoredReportField(_Stored):
    # The definition (label, type, example) lives in the catalogue; only the id and
    # the report's own flags are read here.
    id: str
    enabled: bool = True
    required: bool = False
    in_report: bool = True


def _default_report_fields() -> list[StoredReportField]:
    return [
        StoredReportField(id=field_id)
        for field_id in DEFAULT_ORDER
        if field_id in CORE_FIELD_IDS
    ]


class StoredReport(_Stored):
    id: str = Field(pattern=REPORT_ID_PATTERN)
    name: _Name
    description: _Description
    enabled: bool = True
    fields: list[StoredReportField] = Field(default_factory=_default_report_fields)


class _StoredEudr(_Stored):
    id: Literal["eudr"]
    name: _Name
    description: _Description


class _StoredDeletedReport(_Stored):
    id: str = Field(pattern=REPORT_ID_PATTERN)
    deleted: Literal[True]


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


def _describe(error: ValidationError) -> str:
    return "; ".join(
        f"{'.'.join(str(part) for part in issue['loc']) or 'entry'}: {issue['msg']}"
        for issue in error.errors()
    )


def parse_reports(content: Any) -> ReportsFile:
    """Validate the parsed content of a `reports.json` (None when it isn't JSON).
    Shape only: references to the catalogue are checked by `report_fields`."""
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
    )


def report_fields(entries: list[dict], catalogue: FieldsFile) -> list[dict] | str:
    """The effective fields of a report other than EUDR: every catalogue field once,
    the listed ones first, in the report's order and with its flags. Returns the
    reason instead when the list names an unknown or repeated id."""
    by_id = {entry["id"]: entry for entry in catalogue.fields}
    listed: dict[str, dict] = {}
    for entry in entries:
        entry_id = entry["id"]
        if entry_id in listed:
            return f"the field '{entry_id}' is repeated"
        if entry_id in catalogue.deleted_keys:
            continue
        base = by_id.get(entry_id)
        if base is None:
            return f"the field '{entry_id}' is not in the country's fields"
        effective = dict(base)
        if base["kind"] != "core":
            effective.update(
                enabled=entry["enabled"],
                required=entry["enabled"] and entry["required"],
                in_report=entry["enabled"] and entry["in_report"],
            )
        listed[entry_id] = effective
    for entry_id, base in by_id.items():
        if entry_id in listed:
            continue
        listed[entry_id] = (
            dict(base)
            if base["kind"] == "core"
            else {**base, "enabled": False, "required": False, "in_report": False}
        )
    if not listed["productionDate"]["enabled"]:
        listed["productionDateEnd"].update(
            enabled=False, required=False, in_report=False
        )
    return list(listed.values())


def effective_reports(
    reports: ReportsFile, catalogue: FieldsFile
) -> tuple[list[dict], list[str]]:
    """A country's reports, enabled or not: the built-in EUDR first, then the valid
    stored ones in file order. Also the errors of the reports rejected here."""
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
        }
    ]
    errors: list[str] = []
    if not catalogue.errors:
        for report in reports.reports:
            fields = report_fields(report["fields"], catalogue)
            if isinstance(fields, str):
                errors.append(f"report '{report['id']}': {fields}")
                continue
            result.append(
                {
                    "id": report["id"],
                    "builtin": False,
                    "name": report["name"],
                    "description": report["description"],
                    "enabled": report["enabled"],
                    "fields": fields,
                }
            )
    return result, errors


def _listed(entry: dict) -> list[dict]:
    """The raw `fields` of a report entry: a report that stores none has the core
    fields."""
    if "fields" in entry:
        return entry["fields"]
    return [item.model_dump() for item in _default_report_fields()]


def with_field_flags(entry: dict, key: str, changes: dict) -> list[dict]:
    """The `fields` of the raw report `entry` with `changes` set on `key`; a field the
    report doesn't list is appended, disabled unless `changes` enable it."""
    fields = _listed(entry)
    if any(item["id"] == key for item in fields):
        return [{**item, **changes} if item["id"] == key else item for item in fields]
    return [*fields, {"id": key, "enabled": False, **changes}]


def with_field_order(
    entry: dict, order: list[str], effective: list[dict]
) -> list[dict]:
    """The `fields` of the raw report `entry` in `order`, every id listed: the stored
    flags are kept and a field the report didn't list is written out of the report
    (a core field has no flags to write)."""
    stored = {item["id"]: item for item in _listed(entry)}
    core = {item["id"] for item in effective if item["kind"] == "core"}
    return [
        stored.get(key)
        or ({"id": key} if key in core else {"id": key, "enabled": False})
        for key in order
    ]


def without_field(entries: list, key: str) -> list:
    """The raw `reports.json` entries with `key` removed from the field list of every
    valid report. Tombstones, rejected entries and the rest stay as stored."""
    valid = {report["id"] for report in parse_reports(entries).reports}
    return [
        (
            {
                **entry,
                "fields": [item for item in _listed(entry) if item.get("id") != key],
            }
            if isinstance(entry, dict)
            and entry.get("id") in valid
            and any(item["id"] == key for item in _listed(entry))
            else entry
        )
        for entry in entries
    ]
