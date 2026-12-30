"""A country's upload fields as stored in its `fields.json`, and the default
configuration used when the country has none.

The file is a JSON list that gives the order of the template, the report and the
exports. Core fields (the ones the app needs: `id`, `producer`, `coordinates`,
`area` and `documents`) are fixed in code and the file only places them. Builtin
fields (the four production fields, `region` and `association`) and custom fields
carry flags. Core and builtin fields the file doesn't list are appended in default
order, so a later release that adds one doesn't invalidate any country's file.

A deleted custom field leaves a tombstone, `{"id": "<key>", "deleted": true}`, in
place of its entry. Readers never see it as a field (`FieldsFile.deleted_keys` lists
the keys), and its key stays reserved forever (`admin-deletion` spec).

The file is the EUDR report's fields; no other report reads it (a report other than
EUDR owns its fields in its `reports.json` entry, `parse_report_fields`). A builtin
field can be taken out of the report with `"removed": true`, always written with
`"enabled": false` so a release that ignores the flag reads it as disabled. The EUDR minimum
(`EUDR_MINIMUM`: production date, production and crop type) is always enabled,
required and in the report when read: stored flags that relax it are ignored, without
making the file invalid, like the stored flags of `documents`.

Validation is all-or-nothing: any problem makes the country use the whole default
configuration, because dropping one entry would silently change the template. A
report's own fields (`parse_report_fields`) follow the same rules, and its problems
reject that report whole.
"""

import copy
from collections import Counter
from dataclasses import dataclass, field
from typing import Any, Literal, get_args

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    ValidationError,
    field_validator,
    model_validator,
)

from app.models.categories import LocalizedText
from app.models.fields import BuiltinFieldId, CoreFieldId, CustomFieldType
from app.modules.layers.categories import LABEL_MAX_LENGTH

FIELDS_FILENAME = "fields.json"
CORE_FIELD_IDS = frozenset(get_args(CoreFieldId))
BUILTIN_FIELD_IDS = frozenset(get_args(BuiltinFieldId))
SINGLE_COLUMN_BUILTINS = frozenset({"region", "association"})
CUSTOM_KEY_PATTERN = r"^[a-z][a-z0-9_]{0,9}$"
# Header matching in the web is case-insensitive, so a key can't equal a core or
# builtin id of up to 10 characters (or `country`) in any case.
RESERVED_CUSTOM_KEYS = frozenset(
    {
        "id",
        "area",
        "country",
        "croptype",
        "documents",
        "producer",
        "production",
        "region",
    }
)
_UNDELETABLE_IDS = CORE_FIELD_IDS | BUILTIN_FIELD_IDS
CUSTOM_FIELDS_MAX = 10
EXAMPLE_MAX_LENGTH = 100


class _Stored(BaseModel):
    # Strict: "true" is not a flag. Unknown keys are ignored, so a file written by a
    # later release still loads.
    model_config = ConfigDict(strict=True, extra="ignore")


class _Label(_Stored):
    es: str = Field(min_length=1, max_length=LABEL_MAX_LENGTH)
    en: str = Field(min_length=1, max_length=LABEL_MAX_LENGTH)


class _Example(_Stored):
    es: str = Field(min_length=1, max_length=EXAMPLE_MAX_LENGTH)
    en: str = Field(min_length=1, max_length=EXAMPLE_MAX_LENGTH)


_BUILTIN_REQUIRED_BY_DEFAULT = frozenset({"productionDate", "production", "cropType"})
# The fields the EUDR report can't relax: always enabled, required and in the report.
EUDR_MINIMUM = frozenset({"productionDate", "production", "cropType"})


class _StoredCore(_Stored):
    id: CoreFieldId


class _StoredReportBuiltin(_Stored):
    id: BuiltinFieldId
    enabled: bool = True
    required: bool = False
    in_report: bool = True
    label: _Label | None = None

    @model_validator(mode="after")
    def _label_only_on_single_columns(self) -> "_StoredReportBuiltin":
        if self.label is not None and self.id not in SINGLE_COLUMN_BUILTINS:
            raise ValueError(f"'{self.id}' has no label to override")
        return self


class _StoredBuiltin(_StoredReportBuiltin):
    removed: bool = False

    @model_validator(mode="before")
    @classmethod
    def _default_required(cls, data: Any) -> Any:
        if isinstance(data, dict) and "required" not in data:
            return {**data, "required": data.get("id") in _BUILTIN_REQUIRED_BY_DEFAULT}
        return data


class _StoredCustom(_Stored):
    id: str = Field(pattern=CUSTOM_KEY_PATTERN)
    type: CustomFieldType
    label: _Label
    example: _Example | None = None
    enabled: bool = True
    required: bool = False
    in_report: bool = True

    @field_validator("id")
    @classmethod
    def _not_reserved(cls, value: str) -> str:
        if value in RESERVED_CUSTOM_KEYS:
            raise ValueError(f"'{value}' is reserved")
        return value


class _StoredDeleted(_Stored):
    id: str = Field(pattern=CUSTOM_KEY_PATTERN)
    deleted: Literal[True]

    @field_validator("id")
    @classmethod
    def _not_reserved(cls, value: str) -> str:
        if value in RESERVED_CUSTOM_KEYS:
            raise ValueError(f"'{value}' is reserved")
        return value


@dataclass(frozen=True)
class FieldsFile:
    """A country's effective upload fields. A missing file is readable and default."""

    readable: bool = True
    is_default: bool = True
    # The effective fields in order (snake_case, each with its `kind`).
    fields: list[dict] = field(default_factory=list)
    # One message per problem, for the logs and the admin.
    errors: list[str] = field(default_factory=list)
    # The keys of deleted custom fields: never listed, never generated again.
    deleted_keys: frozenset[str] = frozenset()
    # The builtin fields out of the report: listed disabled, but not in the report.
    unlisted: frozenset[str] = frozenset()


# Required core fields, as the template has always had them.
_CORE_REQUIRED = frozenset({"producer", "coordinates"})

_DEFAULT_LABELS: dict[str, LocalizedText] = {
    "id": LocalizedText(es="ID", en="ID"),
    "producer": LocalizedText(es="Nombre productor", en="Producer name"),
    "productionDate": LocalizedText(es="Fecha producción", en="Production date"),
    "productionDateEnd": LocalizedText(
        es="Fecha fin producción", en="Production end date"
    ),
    "production": LocalizedText(es="Producción", en="Production"),
    "region": LocalizedText(es="Región", en="Region"),
    "coordinates": LocalizedText(es="Coordenadas", en="Coordinates"),
    "area": LocalizedText(es="Superficie [hectáreas]", en="Area [hectares]"),
    "cropType": LocalizedText(es="Tipo de cultivo", en="Crop type"),
    "association": LocalizedText(es="Asociación", en="Cooperative"),
    "documents": LocalizedText(es="Documentos", en="Documents"),
}
DEFAULT_ORDER = tuple(_DEFAULT_LABELS)


def _core_field(field_id: str) -> dict:
    return {
        "id": field_id,
        "kind": "core",
        "label": _DEFAULT_LABELS[field_id].model_dump(),
        "enabled": True,
        "required": field_id in _CORE_REQUIRED,
        "in_report": True,
    }


def _builtin_field(entry: _StoredReportBuiltin, eudr: bool) -> dict:
    label = entry.label or _DEFAULT_LABELS[entry.id]
    forced = eudr and entry.id in EUDR_MINIMUM
    removed = isinstance(entry, _StoredBuiltin) and entry.removed and not forced
    enabled = True if forced else entry.enabled and not removed
    return {
        "id": entry.id,
        "kind": "builtin",
        "label": label.model_dump(),
        "enabled": enabled,
        "required": True if forced else enabled and entry.required,
        "in_report": True if forced else enabled and entry.in_report,
    }


def _custom_field(entry: _StoredCustom) -> dict:
    return {
        "id": entry.id,
        "kind": "custom",
        "type": entry.type,
        "label": entry.label.model_dump(),
        "example": entry.example.model_dump() if entry.example else None,
        "enabled": entry.enabled,
        "required": entry.enabled and entry.required,
        "in_report": entry.enabled and entry.in_report,
    }


def _default_field(field_id: str) -> dict:
    if field_id in CORE_FIELD_IDS:
        return _core_field(field_id)
    return _builtin_field(_StoredBuiltin.model_validate({"id": field_id}), eudr=True)


DEFAULT_FIELDS: list[dict] = [_default_field(field_id) for field_id in DEFAULT_ORDER]


def default_fields_file(
    errors: list[str] | None = None, readable: bool = True
) -> FieldsFile:
    return FieldsFile(
        readable=readable,
        is_default=True,
        fields=copy.deepcopy(DEFAULT_FIELDS),
        errors=errors or [],
    )


def _ordered(entries: list[dict]) -> list[dict]:
    """The listed fields in file order, then the core and builtin ones the file
    doesn't list, in default order."""
    listed = {entry["id"] for entry in entries}
    missing = [
        _default_field(field_id) for field_id in DEFAULT_ORDER if field_id not in listed
    ]
    return [*entries, *missing]


def _describe(error: ValidationError) -> str:
    return "; ".join(
        f"{'.'.join(str(part) for part in issue['loc']) or 'entry'}: {issue['msg']}"
        for issue in error.errors()
    )


def _build(entry: Any, eudr: bool) -> tuple[dict, bool]:
    """The effective field of one stored entry, and whether it is a builtin taken
    out of the report. Raises `ValidationError`."""
    field_id = entry.get("id") if isinstance(entry, dict) else None
    if not isinstance(field_id, str):
        field_id = None
    if field_id in CORE_FIELD_IDS:
        return _core_field(_StoredCore.model_validate(entry).id), False
    if field_id in BUILTIN_FIELD_IDS:
        if eudr:
            stored = _StoredBuiltin.model_validate(entry)
            built = _builtin_field(stored, eudr=True)
            return built, stored.removed and not built["enabled"]
        return _builtin_field(_StoredReportBuiltin.model_validate(entry), False), False
    return _custom_field(_StoredCustom.model_validate(entry)), False


@dataclass
class _Entries:
    fields: list[dict]
    deleted_keys: set[str]
    removed: set[str]
    errors: list[str]


def _collect(content: list, eudr: bool, label: str) -> _Entries:
    """Validate the entries of a field list: the effective field of each, the
    tombstones, the builtins taken out and one error per problem. `label` is what
    each error calls an entry."""
    ids = Counter(
        entry["id"]
        for entry in content
        if isinstance(entry, dict) and isinstance(entry.get("id"), str)
    )
    result = _Entries([], set(), set(), [])
    for position, entry in enumerate(content):
        raw_id = entry.get("id") if isinstance(entry, dict) else None
        if label == "entry":
            where = f"entry {position}" + (
                f" ('{raw_id}')" if isinstance(raw_id, str) else ""
            )
        else:
            where = (
                f"{label} '{raw_id}'"
                if isinstance(raw_id, str)
                else f"{label} {position}"
            )
        try:
            if isinstance(entry, dict) and "deleted" in entry:
                deleted_id = raw_id if isinstance(raw_id, str) else None
                if deleted_id in _UNDELETABLE_IDS:
                    result.errors.append(
                        f"{where}: a core or builtin field can't be deleted"
                    )
                    continue
                result.deleted_keys.add(_StoredDeleted.model_validate(entry).id)
            else:
                built, removed = _build(entry, eudr)
                result.fields.append(built)
                if removed:
                    result.removed.add(built["id"])
        except ValidationError as error:
            result.errors.append(f"{where}: {_describe(error)}")
    result.errors.extend(
        f"{label} '{field_id}': the id is repeated"
        for field_id, count in ids.items()
        if count > 1
    )
    customs = sum(1 for entry in result.fields if entry["kind"] == "custom")
    if customs > CUSTOM_FIELDS_MAX:
        result.errors.append(
            f"there are {customs} custom fields; the limit is {CUSTOM_FIELDS_MAX}"
        )
    return result


def _end_follows_start(fields: list[dict]) -> None:
    by_id = {entry["id"]: entry for entry in fields}
    if not by_id["productionDate"]["enabled"]:
        by_id["productionDateEnd"].update(
            enabled=False, required=False, in_report=False
        )


def parse_fields(content: Any) -> FieldsFile:
    """Validate the parsed content of a `fields.json`. Any problem returns the whole
    default configuration, with every problem found in `errors`."""
    if not isinstance(content, list):
        return default_fields_file([f"{FIELDS_FILENAME} is not a JSON list"])
    collected = _collect(content, eudr=True, label="entry")
    if collected.errors:
        return default_fields_file(collected.errors)
    ordered = _ordered(collected.fields)
    _end_follows_start(ordered)
    return FieldsFile(
        is_default=False,
        fields=ordered,
        deleted_keys=frozenset(collected.deleted_keys),
        unlisted=frozenset(collected.removed),
    )


def parse_report_fields(items: Any) -> FieldsFile:
    """Validate a report's own `fields` (its `reports.json` entry): the same rules as
    `fields.json`, except that no builtin is forced into the report. The effective
    fields are the listed ones in order, then the core fields it doesn't list, then
    the builtin ones it doesn't list, disabled and out of the report (`unlisted`).
    Any problem is in `errors`, one per problem, each naming the field's id."""
    if not isinstance(items, list):
        return FieldsFile(
            is_default=False, errors=["the report's fields are not a JSON list"]
        )
    collected = _collect(items, eudr=False, label="field")
    if collected.errors:
        return FieldsFile(is_default=False, errors=collected.errors)
    listed = {entry["id"] for entry in collected.fields}
    core = [
        _core_field(field_id)
        for field_id in DEFAULT_ORDER
        if field_id in CORE_FIELD_IDS and field_id not in listed
    ]
    out = [
        field_id
        for field_id in DEFAULT_ORDER
        if field_id in BUILTIN_FIELD_IDS and field_id not in listed
    ]
    builtin = [
        _builtin_field(
            _StoredReportBuiltin.model_validate({"id": field_id, "enabled": False}),
            eudr=False,
        )
        for field_id in out
    ]
    fields = [*collected.fields, *core, *builtin]
    _end_follows_start(fields)
    return FieldsFile(
        is_default=False,
        fields=fields,
        deleted_keys=frozenset(collected.deleted_keys),
        unlisted=frozenset(out),
    )
