"""A country's upload fields as stored in its `fields.json`, and the default
configuration used when the country has none.

The file is a JSON list that gives the order of the template, the report and the
exports. Core fields (the ones the app needs: `id`, `producer`, `coordinates`,
`area` and `documents`) are fixed in code and the file only places them. Builtin
fields (the four production fields, `region` and `association`) and custom fields
carry flags (`enabled`, `required`, `in_report` and `eudr`, the last one
informative: it never makes a field required). Core and builtin fields the file doesn't list are appended in default
order, so a later release that adds one doesn't invalidate any country's file.

A deleted custom field leaves a tombstone, `{"id": "<key>", "deleted": true}`, in
place of its entry. Readers never see it as a field (`FieldsFile.deleted_keys` lists
the keys), and its key stays reserved forever (`admin-deletion` spec).

Validation is all-or-nothing: any problem makes the country use the whole default
configuration, because dropping one entry would silently change the template.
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
_BUILTIN_EUDR_BY_DEFAULT = frozenset({"productionDate", "production", "cropType"})


class _StoredCore(_Stored):
    id: CoreFieldId


class _StoredBuiltin(_Stored):
    id: BuiltinFieldId
    enabled: bool = True
    required: bool = False
    in_report: bool = True
    eudr: bool = False
    label: _Label | None = None

    @model_validator(mode="before")
    @classmethod
    def _default_required(cls, data: Any) -> Any:
        if not isinstance(data, dict):
            return data
        defaults = {}
        if "required" not in data:
            defaults["required"] = data.get("id") in _BUILTIN_REQUIRED_BY_DEFAULT
        if "eudr" not in data:
            defaults["eudr"] = data.get("id") in _BUILTIN_EUDR_BY_DEFAULT
        return {**data, **defaults}

    @model_validator(mode="after")
    def _label_only_on_single_columns(self) -> "_StoredBuiltin":
        if self.label is not None and self.id not in SINGLE_COLUMN_BUILTINS:
            raise ValueError(f"'{self.id}' has no label to override")
        return self


class _StoredCustom(_Stored):
    id: str = Field(pattern=CUSTOM_KEY_PATTERN)
    type: CustomFieldType
    label: _Label
    example: _Example | None = None
    enabled: bool = True
    required: bool = False
    in_report: bool = True
    eudr: bool = False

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


# Required core fields, as the template has always had them.
_CORE_REQUIRED = frozenset({"producer", "coordinates"})
_CORE_EUDR = frozenset({"producer", "coordinates"})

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
        "eudr": field_id in _CORE_EUDR,
    }


def _builtin_field(entry: _StoredBuiltin) -> dict:
    label = entry.label or _DEFAULT_LABELS[entry.id]
    return {
        "id": entry.id,
        "kind": "builtin",
        "label": label.model_dump(),
        "enabled": entry.enabled,
        "required": entry.enabled and entry.required,
        "in_report": entry.enabled and entry.in_report,
        "eudr": entry.enabled and entry.eudr,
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
        "eudr": entry.enabled and entry.eudr,
    }


def _default_field(field_id: str) -> dict:
    if field_id in CORE_FIELD_IDS:
        return _core_field(field_id)
    return _builtin_field(_StoredBuiltin.model_validate({"id": field_id}))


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


def _build(entry: Any) -> dict:
    """The effective field of one stored entry. Raises `ValidationError`."""
    field_id = entry.get("id") if isinstance(entry, dict) else None
    if not isinstance(field_id, str):
        field_id = None
    if field_id in CORE_FIELD_IDS:
        return _core_field(_StoredCore.model_validate(entry).id)
    if field_id in BUILTIN_FIELD_IDS:
        return _builtin_field(_StoredBuiltin.model_validate(entry))
    return _custom_field(_StoredCustom.model_validate(entry))


def parse_fields(content: Any) -> FieldsFile:
    """Validate the parsed content of a `fields.json`. Any problem returns the whole
    default configuration, with every problem found in `errors`."""
    if not isinstance(content, list):
        return default_fields_file([f"{FIELDS_FILENAME} is not a JSON list"])
    ids = Counter(
        entry["id"]
        for entry in content
        if isinstance(entry, dict) and isinstance(entry.get("id"), str)
    )
    entries: list[dict] = []
    deleted_keys: set[str] = set()
    errors: list[str] = []
    for position, entry in enumerate(content):
        raw_id = entry.get("id") if isinstance(entry, dict) else None
        where = f"entry {position}" + (
            f" ('{raw_id}')" if isinstance(raw_id, str) else ""
        )
        try:
            if isinstance(entry, dict) and "deleted" in entry:
                deleted_id = raw_id if isinstance(raw_id, str) else None
                if deleted_id in _UNDELETABLE_IDS:
                    errors.append(f"{where}: a core or builtin field can't be deleted")
                    continue
                deleted_keys.add(_StoredDeleted.model_validate(entry).id)
            else:
                entries.append(_build(entry))
        except ValidationError as error:
            errors.append(f"{where}: {_describe(error)}")
    errors.extend(
        f"entry '{field_id}': the id is repeated"
        for field_id, count in ids.items()
        if count > 1
    )
    customs = sum(1 for entry in entries if entry["kind"] == "custom")
    if customs > CUSTOM_FIELDS_MAX:
        errors.append(
            f"there are {customs} custom fields; the limit is {CUSTOM_FIELDS_MAX}"
        )
    if errors:
        return default_fields_file(errors)
    ordered = _ordered(entries)
    by_id = {entry["id"]: entry for entry in ordered}
    end_follows_start = not by_id["productionDate"]["enabled"]
    if end_follows_start:
        by_id["productionDateEnd"].update(
            enabled=False, required=False, in_report=False, eudr=False
        )
    return FieldsFile(
        is_default=False,
        fields=ordered,
        deleted_keys=frozenset(deleted_keys),
    )
