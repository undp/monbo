import math
from dataclasses import dataclass
from typing import Any

from fastapi import HTTPException

from app.models.farms import Document, InputFarmData, ParseRefusalCode
from app.modules.layers.fields import CUSTOM_FIELDS_MAX
from app.utils.dates import parse_production_day
from app.utils.numbers import parse_float_string
from app.utils.refusals import refuse
from app.utils.url import is_valid_url

ATTRIBUTES_MAX = CUSTOM_FIELDS_MAX
TEXT_MAX_LENGTH = 500
VALUE_MAX_LENGTH = 2048
# How much of a key or a value a message repeats: the body is hostile.
MAX_ECHOED = 40


@dataclass(frozen=True)
class FarmFields:
    region: str | None
    association: str | None
    documents: list[Document]
    attributes: dict[str, str | float]


def _is_blank(value: Any) -> bool:
    return (
        value is None or value == [] or (isinstance(value, str) and not value.strip())
    )


def validate_farm_fields(
    farm: InputFarmData,
    fields: list[dict],
    locale: str,
    deleted_keys: frozenset[str] = frozenset(),
) -> FarmFields:
    """
    Checks a farm against its country's effective fields and drops the values of the
    disabled ones and of the deleted ones (`deleted_keys`, so a tab opened before a
    deletion still uploads). Raises a coded refusal (400) naming the farm and the field at the
    first problem: too many or unknown `attributes` first, then each field in the
    country's order (required, length, type).
    """
    farm_id = str(farm.id)
    sent = farm.attributes or {}

    def fail(
        code: ParseRefusalCode, problem: str, field: dict, **params: str | int | float
    ) -> HTTPException:
        label = field["label"][locale]
        return refuse(
            code,
            f"Farm {farm_id}: the field '{label}' ({field['id']}) {problem}.",
            farmId=farm_id,
            key=field["id"],
            field=label,
            **params,
        )

    custom_keys = {field["id"] for field in fields if field["kind"] == "custom"}
    if len(sent) > ATTRIBUTES_MAX:
        raise refuse(
            "too_many_attributes",
            f"Farm {farm_id}: attributes has {len(sent)} entries, "
            f"at most {ATTRIBUTES_MAX} are allowed.",
            farmId=farm_id,
            count=len(sent),
            max=ATTRIBUTES_MAX,
        )
    for key in sent:
        if key not in custom_keys and key not in deleted_keys:
            raise refuse(
                "unknown_attribute",
                f"Farm {farm_id}: unknown attribute {repr(key)[:MAX_ECHOED]}.",
                farmId=farm_id,
                key=key[:MAX_ECHOED],
            )

    builtin: dict[str, Any] = {
        "region": farm.region,
        "association": farm.association,
        "documents": farm.documents,
    }
    attributes: dict[str, str | float] = {}
    for field in fields:
        if field["kind"] == "builtin":
            key = field["id"]
            if not field["enabled"]:
                builtin[key] = [] if key == "documents" else None
            elif field["required"] and _is_blank(builtin[key]):
                raise fail("field_required", "is required", field)
        elif field["kind"] == "custom" and field["enabled"]:
            raw = sent.get(field["id"])
            if field["required"] and _is_blank(raw):
                raise fail("field_required", "is required", field)
            if not _is_blank(raw):
                attributes[field["id"]] = _read_value(raw, field, locale, fail)
    return FarmFields(
        region=builtin["region"],
        association=builtin["association"],
        documents=builtin["documents"],
        attributes=attributes,
    )


def _read_value(raw: Any, field: dict, locale: str, fail: Any) -> str | float:
    kind = field["type"]
    if isinstance(raw, str) and len(raw) > VALUE_MAX_LENGTH:
        raise fail(
            "field_too_long",
            f"is longer than {VALUE_MAX_LENGTH} characters",
            field,
            max=VALUE_MAX_LENGTH,
        )
    if kind == "number":
        return _read_number(raw, field, locale, fail)
    if not isinstance(raw, str):
        raise fail("field_invalid_text", "must be text", field)
    text = raw.strip()
    if kind == "text" and len(text) > TEXT_MAX_LENGTH:
        raise fail(
            "field_too_long",
            f"is longer than {TEXT_MAX_LENGTH} characters",
            field,
            max=TEXT_MAX_LENGTH,
        )
    if kind == "date":
        try:
            return parse_production_day(text).isoformat()
        except ValueError as exc:
            raise fail(
                "field_invalid_date",
                "must be a date as yyyy-mm-dd or dd/mm/yyyy",
                field,
            ) from exc
    if kind == "link" and not is_valid_url(text):
        raise fail("field_invalid_link", "must be an http or https link", field)
    return text


def _read_number(raw: Any, field: dict, locale: str, fail: Any) -> float:
    try:
        number = parse_float_string(raw, locale)
    except (ValueError, OverflowError) as exc:
        raise fail("field_invalid_number", "must be a valid number", field) from exc
    if not math.isfinite(number):
        raise fail("field_invalid_number", "must be a finite number", field)
    return number
