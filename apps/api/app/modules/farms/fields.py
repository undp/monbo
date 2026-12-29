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
    production_date: str | None
    production_date_end: str | None
    production_quantity: int | float | str | None
    production_quantity_unit: str | None
    crop_type: str | None
    region: str | None
    association: str | None
    documents: list[Document]
    attributes: dict[str, str | float]


def _none_if_blank(value: Any) -> Any:
    return None if _is_blank(value) else value


_BUILTIN_VALUES: dict[str, tuple[str, ...]] = {
    "productionDate": ("productionDate",),
    "productionDateEnd": ("productionDateEnd",),
    "production": ("productionQuantity", "productionQuantityUnit"),
    "cropType": ("cropType",),
    "region": ("region",),
    "association": ("association",),
}


def _is_blank(value: Any) -> bool:
    return (
        value is None or value == [] or (isinstance(value, str) and not value.strip())
    )


def validate_farm_fields(
    farm: InputFarmData,
    fields: list[dict],
    locale: str,
    dropped_keys: frozenset[str] = frozenset(),
) -> FarmFields:
    """
    Checks a farm against its country's effective fields and drops the values of the
    disabled ones and of the dropped ones (`dropped_keys`: the custom fields of the
    country's other reports and its deleted ones, so a farm drawn under another report
    or a tab opened before a deletion still uploads). Raises a coded refusal (400) naming the farm and the field at the
    first problem: too many or unknown `attributes` first, then each field in the
    country's order (required, length, type), then the production pairing rules (a
    quantity needs its unit and an end date its start date; a unit alone is dropped).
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
        if key not in custom_keys and key not in dropped_keys:
            raise refuse(
                "unknown_attribute",
                f"Farm {farm_id}: unknown attribute {repr(key)[:MAX_ECHOED]}.",
                farmId=farm_id,
                key=key[:MAX_ECHOED],
            )

    values: dict[str, Any] = {
        "productionDate": farm.productionDate,
        "productionDateEnd": farm.productionDateEnd,
        "productionQuantity": farm.productionQuantity,
        "productionQuantityUnit": farm.productionQuantityUnit,
        "cropType": farm.cropType,
        "region": farm.region,
        "association": farm.association,
    }
    attributes: dict[str, str | float] = {}
    by_id = {field["id"]: field for field in fields}
    for field in fields:
        if field["kind"] == "builtin":
            owned = _BUILTIN_VALUES[field["id"]]
            if not field["enabled"]:
                for name in owned:
                    values[name] = None
            elif field["required"] and any(_is_blank(values[name]) for name in owned):
                raise fail("field_required", "is required", field)
        elif field["kind"] == "custom" and field["enabled"]:
            raw = sent.get(field["id"])
            if field["required"] and _is_blank(raw):
                raise fail("field_required", "is required", field)
            if not _is_blank(raw):
                attributes[field["id"]] = _read_value(raw, field, locale, fail)
    quantity = values["productionQuantity"]
    unit = values["productionQuantityUnit"]
    if not _is_blank(quantity) and _is_blank(unit):
        raise fail("field_required", "needs its unit", by_id["production"])
    if _is_blank(quantity) and not _is_blank(unit):
        values["productionQuantity"] = values["productionQuantityUnit"] = None
    if _is_blank(values["productionDate"]) and not _is_blank(
        values["productionDateEnd"]
    ):
        raise fail(
            "field_required", "is needed with an end date", by_id["productionDate"]
        )
    return FarmFields(
        production_date=_none_if_blank(values["productionDate"]),
        production_date_end=_none_if_blank(values["productionDateEnd"]),
        production_quantity=_none_if_blank(values["productionQuantity"]),
        production_quantity_unit=_none_if_blank(values["productionQuantityUnit"]),
        crop_type=_none_if_blank(values["cropType"]),
        region=values["region"],
        association=values["association"],
        documents=farm.documents,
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
