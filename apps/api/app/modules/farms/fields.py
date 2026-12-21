import math
from dataclasses import dataclass
from typing import Any

from fastapi import HTTPException

from app.models.farms import Document, InputFarmData
from app.modules.layers.fields import CUSTOM_FIELDS_MAX
from app.utils.dates import parse_production_day
from app.utils.numbers import parse_float_string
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
    deletion still uploads). Raises HTTPException (400) naming the farm and the field at the
    first problem: too many or unknown `attributes` first, then each field in the
    country's order (required, length, type).
    """
    farm_id = str(farm.id)
    sent = farm.attributes or {}

    def fail(problem: str, field: dict) -> HTTPException:
        return HTTPException(
            status_code=400,
            detail=(
                f"Farm {farm_id}: the field '{field['label'][locale]}' "
                f"({field['id']}) {problem}."
            ),
        )

    custom_keys = {field["id"] for field in fields if field["kind"] == "custom"}
    if len(sent) > ATTRIBUTES_MAX:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Farm {farm_id}: attributes has {len(sent)} entries, "
                f"at most {ATTRIBUTES_MAX} are allowed."
            ),
        )
    for key in sent:
        if key not in custom_keys and key not in deleted_keys:
            raise HTTPException(
                status_code=400,
                detail=(f"Farm {farm_id}: unknown attribute {repr(key)[:MAX_ECHOED]}."),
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
                raise fail("is required", field)
        elif field["kind"] == "custom" and field["enabled"]:
            raw = sent.get(field["id"])
            if field["required"] and _is_blank(raw):
                raise fail("is required", field)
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
        raise fail(f"is longer than {VALUE_MAX_LENGTH} characters", field)
    if kind == "number":
        return _read_number(raw, field, locale, fail)
    if not isinstance(raw, str):
        raise fail("must be text", field)
    text = raw.strip()
    if kind == "text" and len(text) > TEXT_MAX_LENGTH:
        raise fail(f"is longer than {TEXT_MAX_LENGTH} characters", field)
    if kind == "date":
        try:
            return parse_production_day(text).isoformat()
        except ValueError as exc:
            raise fail("must be a date as yyyy-mm-dd or dd/mm/yyyy", field) from exc
    if kind == "link" and not is_valid_url(text):
        raise fail("must be an http or https link", field)
    return text


def _read_number(raw: Any, field: dict, locale: str, fail: Any) -> float:
    try:
        number = parse_float_string(raw, locale)
    except (ValueError, OverflowError) as exc:
        raise fail("must be a valid number", field) from exc
    if not math.isfinite(number):
        raise fail("must be a finite number", field)
    return number
