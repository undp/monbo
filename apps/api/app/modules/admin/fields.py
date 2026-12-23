"""Upload field administration: list, create, edit, enable/disable, reorder and
delete the fields of one report (`/admin/reports/{report_id}/fields`).

Every route acts on the country of the admin session. The fields are a country
catalogue (`fields.json`) that every report shares; `eudr` keeps its flags and order
in that file, any other report in its own entry of `reports.json`. Keys are never
reused or changed, because saved templates and reports refer to them: custom fields
may be deleted, and a deleted key stays reserved (a tombstone, see
`layers/fields.py`). Core fields only change position. Writes go through
`LayerStore.update_fields` and `update_reports`, which keep every other entry of
each file as stored and never overwrite a file that can't be read or is invalid. A
write of both files writes `fields.json` first, so a failure between them leaves a
valid state.
"""

import re
import unicodedata
from collections import Counter
from dataclasses import dataclass
from typing import Annotated, Callable, Literal

from fastapi import APIRouter, Depends, HTTPException, Path

from app.models.fields import CustomUploadField, UploadField
from app.modules.layers.fields import (
    BUILTIN_FIELD_IDS,
    CORE_FIELD_IDS,
    CUSTOM_FIELDS_MAX,
    DEFAULT_FIELDS,
    RESERVED_CUSTOM_KEYS,
    SINGLE_COLUMN_BUILTINS,
    FieldsFile,
    parse_fields,
)
from app.modules.layers.reports import (
    BUILTIN_REPORT_ID,
    EUDR_MINIMUM,
    REPORT_ID_PATTERN,
    effective_reports,
    with_field_flags,
    with_field_order,
    without_field,
)
from app.modules.layers.store import (
    FieldsInvalid,
    FieldsUnreadable,
    LayerStore,
    ReportsUnreadable,
)
from app.modules.maps.helpers import to_public_field

from .auth import Session, logger, require_admin
from .helpers import country_store
from .models import (
    AdminUploadFields,
    EnabledInput,
    FieldCreate,
    FieldLabelInput,
    FieldRefusal,
    FieldRefusalResponse,
    FieldsOrderInput,
    FieldUpdate,
)

router = APIRouter()

ReportId = Annotated[str, Path(pattern=REPORT_ID_PATTERN)]

# Wider than the custom key pattern, so a core id (`productionDate`) reaches the
# handler and gets the readable 400 instead of a 422.
FieldKey = Annotated[str, Path(pattern=r"^[A-Za-z][A-Za-z0-9_]{0,29}$")]

CUSTOM_KEY_MAX_LENGTH = 10
# The key of a field whose Spanish label has no letter to start one with.
FALLBACK_FIELD_KEY = "field"
_FIXED_IDS = frozenset(id.lower() for id in CORE_FIELD_IDS | BUILTIN_FIELD_IDS)

# The reader's fixed headers (`headerKeywordsMappings` in the web's
# `utils/templateHeaders.ts`): column -> (es, en, *legacy). A test checks both
# are equal.
READER_HEADER_NAMES: dict[str, tuple[str, ...]] = {
    "id": ("id", "id"),
    "producerName": ("nombre productor", "producer name"),
    "productionDate": ("fecha producción", "production date"),
    "productionDateEnd": ("fecha fin producción", "production end date"),
    "productionQuantity": ("cantidad producción", "production quantity"),
    "productionQuantityUnit": (
        "unidad cantidad producción",
        "production measurement unit",
    ),
    "region": ("región", "region"),
    "country": ("país", "country"),
    "coordinatesFormat": ("formato coordenadas", "coordinates format"),
    "geometryType": ("tipo geometría", "geometry type"),
    "farmCoordinates": (
        "coordenadas parcela",
        "land coordinates",
        "coordenadas finca",
    ),
    "area": ("superficie [hectáreas]", "area [hectares]"),
    "cropType": ("tipo de cultivo", "crop type"),
    "association": ("asociación", "cooperative"),
    "documentName1": ("nombre documento 1", "document name 1"),
    "documentUrl1": ("enlace documento 1", "document link 1"),
    "documentName2": ("nombre documento 2", "document name 2"),
    "documentUrl2": ("enlace documento 2", "document link 2"),
    "documentName3": ("nombre documento 3", "document name 3"),
    "documentUrl3": ("enlace documento 3", "document link 3"),
}

# The names only the geo file import reads (`geoAttributeMappings` in the web's
# `utils/geoAttributes.ts`): column -> (geoFile, shapefile, *aliases). A fixed name
# always wins there over a custom field.
GEO_ATTRIBUTE_NAMES: dict[str, tuple[str, ...]] = {
    "id": ("id", "ID"),
    "producerName": ("producerName", "PRODUCTOR", "ProducerName"),
    "productionDate": ("productionDate", "FECHA_PROD"),
    "productionDateEnd": ("productionDateEnd", "FECHA_FIN"),
    "productionQuantity": ("productionQuantity", "CANTIDAD", "production"),
    "productionQuantityUnit": ("productionQuantityUnit", "UNIDAD"),
    "cropType": ("cropType", "CULTIVO"),
    "area": ("area", "AREA_HA", "Area"),
    "region": ("region", "REGION"),
    "association": ("association", "ASOCIACION"),
    "country": ("ProducerCountry", "PAIS"),
    "documentName1": ("documentName1", "DOC1_NOM"),
    "documentUrl1": ("documentUrl1", "DOC1_URL"),
    "documentName2": ("documentName2", "DOC2_NOM"),
    "documentUrl2": ("documentUrl2", "DOC2_URL"),
    "documentName3": ("documentName3", "DOC3_NOM"),
    "documentUrl3": ("documentUrl3", "DOC3_URL"),
}
# What the stage-1 GeoJSON export writes on its own (`getRowCommonDataAsObject` in
# `utils/download.ts` and `utils/geojson.ts`), sorted: it wins over a custom field
# of the same name.
GEOJSON_EXPORT_PROPERTIES: tuple[str, ...] = (
    "Area",
    "ProducerCountry",
    "ProducerName",
    "ProductionPlace",
    "association",
    "cropType",
    "id",
    "production",
    "productionDate",
    "productionDateEnd",
    "productionQuantityUnit",
    "region",
    "status",
)
# The results comment column of the exports (`common:layerResults:commentHeader`,
# es and en, written by `utils/resultsExport.ts` and `utils/geojson.ts`).
RESULT_COMMENT_HEADERS: tuple[str, str] = ("Justificación", "Justification")
# The columns the stage-1 validation Excel export adds after the template's
# (`buildPolygonValidationSheets` in the web's `utils/resultsExport.ts`): column ->
# (es, en). Each one is written as one header of two lines.
VALIDATION_EXPORT_HEADERS: dict[str, tuple[str, str]] = {
    "result": ("Resultado Validación", "Validation Result"),
    "inconsistencyType": ("Tipo de Inconsistencia", "Type of Inconsistency"),
    "overlapPercentage": ("Porcentaje de Traslape", "Overlap Percentage"),
}
# A test checks the lists above against `geoReservedNames.json`, which the
# web's tests check against its own code.

Mutator = Callable[[list[dict]], list[dict]]


def _slug(label: str) -> str:
    text = unicodedata.normalize("NFD", label)
    text = "".join(char for char in text if not unicodedata.combining(char)).lower()
    text = re.sub(r"[^a-z0-9]+", "_", text)
    text = re.sub(r"^[^a-z]+", "", text)
    return text[:CUSTOM_KEY_MAX_LENGTH].rstrip("_") or FALLBACK_FIELD_KEY


def new_field_key(label_es: str, taken: set[str]) -> str:
    """The key of a new field, from its Spanish label ("Certificación RFA" →
    `certificac`): lowercase ASCII, at most 10 characters, with `_2`, `_3`... when
    reserved, in `taken` (compared in lowercase), a name the geo file import reads
    or a property the exports write on their own."""
    base = _slug(label_es)
    unavailable = (
        {key.lower() for key in taken}
        | RESERVED_CUSTOM_KEYS
        | _FIXED_IDS
        | set(_GEO_NAME_OWNERS)
    )
    candidate, number = base, 1
    while candidate in unavailable:
        number += 1
        suffix = f"_{number}"
        candidate = base[: CUSTOM_KEY_MAX_LENGTH - len(suffix)].rstrip("_") + suffix
    return candidate


def _bad_request(detail: str) -> HTTPException:
    return HTTPException(status_code=400, detail=detail)


def _refusal(code: str, message: str, **params: str | int) -> HTTPException:
    refusal = FieldRefusal.model_validate(
        {"code": code, "message": message, "params": params}
    )
    return HTTPException(status_code=400, detail=refusal.model_dump())


def _normalized(label: str) -> str:
    """A label as the Excel reader compares headers: case, surrounding spaces and
    repeated inner spaces don't matter."""
    return " ".join(label.split()).lower()


_FIXED_HEADER_OWNERS: dict[str, tuple[str, ...]] = {
    "id": ("id",),
    "producer": ("producerName",),
    "productionDate": ("productionDate",),
    "productionDateEnd": ("productionDateEnd",),
    "production": ("productionQuantity", "productionQuantityUnit"),
    "region": ("region",),
    "country": ("country",),
    "coordinates": ("coordinatesFormat", "geometryType", "farmCoordinates"),
    "area": ("area",),
    "cropType": ("cropType",),
    "association": ("association",),
    "documents": (
        "documentName1",
        "documentUrl1",
        "documentName2",
        "documentUrl2",
        "documentName3",
        "documentUrl3",
    ),
}
_FIELD_OF_COLUMN = {
    column: field
    for field, columns in _FIXED_HEADER_OWNERS.items()
    for column in columns
}


def _geo_name_owners() -> dict[str, tuple[str | None, str]]:
    """Normalized name -> (the field that owns it, its original spelling). Export
    properties and comment headers that no geo column reads have no owner."""
    owners: dict[str, tuple[str | None, str]] = {}
    for column, names in GEO_ATTRIBUTE_NAMES.items():
        for name in names:
            owners.setdefault(_normalized(name), (_FIELD_OF_COLUMN[column], name))
    for name in (
        *GEOJSON_EXPORT_PROPERTIES,
        *RESULT_COMMENT_HEADERS,
        *(name for names in VALIDATION_EXPORT_HEADERS.values() for name in names),
    ):
        owners.setdefault(_normalized(name), (None, name))
    return owners


_GEO_NAME_OWNERS = _geo_name_owners()


def _check_geo_name(key: str, wanted: set[str]) -> None:
    for name in sorted(wanted & set(_GEO_NAME_OWNERS)):
        owner, original = _GEO_NAME_OWNERS[name]
        if owner is None:
            raise _refusal(
                "label_export_name",
                f"The label is a name the exports write on their own ('{original}')",
                name=original,
            )
        if owner != key:
            raise _refusal(
                "label_geo_name",
                f"The label is a geo file attribute name of field '{owner}'",
                field=owner,
                name=original,
            )


def _check_label_free(effective: list[dict], key: str, label: FieldLabelInput) -> None:
    """A label can't equal a fixed header the Excel reader always recognizes, unless
    it belongs to this field's own column, nor repeat another field's label, in
    either language: the template's headers are matched by label. Nor can it equal a
    name the geo file import reads for another field, or a property or the results
    comment and the validation columns the exports write on their own (a fixed name
    wins over a custom field).
    The reader also recognizes a custom field by its key, so a label can't equal
    another custom field's key, and one line break would make it read as two
    names."""
    if any(char in text for text in (label.es, label.en) for char in "\r\n"):
        raise _refusal("label_line_break", "A label can't have a line break")
    wanted = {_normalized(label.es), _normalized(label.en)}
    for column, names in READER_HEADER_NAMES.items():
        owner = _FIELD_OF_COLUMN[column]
        clash = [name for name in names if _normalized(name) in wanted]
        if owner != key and clash:
            raise _refusal(
                "label_fixed_header",
                f"The label is a fixed template header of field '{owner}'",
                field=owner,
                name=clash[0],
            )
    _check_geo_name(key, wanted)
    for other in effective:
        if other["id"] == key:
            continue
        used = {_normalized(other["label"]["es"]), _normalized(other["label"]["en"])}
        if wanted & used:
            raise _refusal(
                "label_used",
                f"The label is already used by field '{other['id']}'",
                field=other["id"],
            )
        if other["kind"] == "custom" and _normalized(other["id"]) in wanted:
            raise _refusal(
                "label_is_key",
                f"The label is the key of field '{other['id']}'",
                field=other["id"],
            )


def _is_stored_label(field: dict, label: FieldLabelInput) -> bool:
    """The label as a whole, in both languages, is the one the field already has: it
    isn't validated again, so a saved field that now conflicts can still be edited."""
    stored = field["label"]
    return (_normalized(label.es), _normalized(label.en)) == (
        _normalized(stored["es"]),
        _normalized(stored["en"]),
    )


def _default_label(key: str) -> FieldLabelInput:
    default = next(field for field in DEFAULT_FIELDS if field["id"] == key)
    return FieldLabelInput.model_validate(default["label"])


def _find(effective: list[dict], key: str) -> dict:
    for field in effective:
        if field["id"] == key:
            return field
    raise HTTPException(status_code=404, detail="Field not found")


def _refuse_core(field: dict) -> None:
    if field["kind"] == "core":
        raise _bad_request(
            f"'{field['id']}' is a core field: only its position can change"
        )


def _replace(raw: list[dict], key: str, changes: dict, drop: tuple = ()) -> list[dict]:
    """`raw` with the entry `key` merged with `changes` (minus `drop`): the other
    entries, and the unknown keys of this one, stay as stored."""
    return [
        (
            {k: v for k, v in {**entry, **changes}.items() if k not in drop}
            if entry["id"] == key
            else entry
        )
        for entry in raw
    ]


def _write(store: LayerStore, mutate: Mutator) -> FieldsFile:
    try:
        return store.update_fields(mutate)
    except (FieldsUnreadable, FieldsInvalid) as error:
        raise HTTPException(
            status_code=409,
            detail=f"{error}: it must be fixed on the share before fields can be "
            "edited",
        ) from error
    except ValueError as error:
        raise _bad_request(str(error)) from error


def _unreadable_reports(error: Exception) -> HTTPException:
    return HTTPException(
        status_code=409,
        detail=f"{error}: it must be fixed on the share before fields can be edited",
    )


def _write_report(store: LayerStore, report_id: str, fields: Callable) -> None:
    """Replace the field list of the stored report `report_id`; `fields` gets its raw
    entry and returns the new list."""

    def mutate(raw: list) -> list:
        return [
            (
                {**entry, "fields": fields(entry)}
                if isinstance(entry, dict)
                and entry.get("id") == report_id
                and "deleted" not in entry
                else entry
            )
            for entry in raw
        ]

    try:
        store.update_reports(mutate)
    except ReportsUnreadable as error:
        raise _unreadable_reports(error) from error
    except ValueError as error:
        raise _bad_request(str(error)) from error


@dataclass
class _ReportScope:
    """What a route acts on: the catalogue, the report's effective fields and, for a
    stored report, its raw entry."""

    kind: Literal["eudr", "stored"]
    catalogue: FieldsFile
    fields: list[dict]
    entry: dict | None


def _scope(store: LayerStore, report_id: str) -> _ReportScope:
    catalogue = store.read_fields()
    if report_id == BUILTIN_REPORT_ID:
        return _ReportScope("eudr", catalogue, catalogue.fields, None)
    reports = store.read_reports()
    if not reports.readable:
        raise _unreadable_reports(ReportsUnreadable("reports.json can't be read"))
    if not catalogue.readable or catalogue.errors:
        raise HTTPException(
            status_code=409,
            detail="The country's fields file can't be used: it must be fixed on the "
            "share before fields can be edited",
        )
    listed = next(
        (r for r in effective_reports(reports, catalogue)[0] if r["id"] == report_id),
        None,
    )
    if listed is None:
        raise HTTPException(status_code=404, detail="Report not found")
    entry = next(r for r in reports.reports if r["id"] == report_id)
    return _ReportScope("stored", catalogue, listed["fields"], entry)


def _public(scope: _ReportScope, key: str) -> UploadField:
    return to_public_field(_find(scope.fields, key))


def _admin_fields(catalogue: FieldsFile, fields: list[dict]) -> AdminUploadFields:
    return AdminUploadFields(
        fields=[to_public_field(field) for field in fields],
        isDefault=catalogue.is_default,
        readable=catalogue.readable,
        errors=catalogue.errors,
    )


@router.get("", response_model=AdminUploadFields)
def list_fields(report_id: ReportId, session: Session = Depends(require_admin)):
    """
    Every field of the report in order, enabled or not, like the report's list in
    `GET /reports` (`GET /fields` for `eudr`). `isDefault` is true when the country
    has no catalogue or its file is invalid or unreadable; `readable` and `errors`
    report the catalogue's problems. 404 for an unknown, deleted or rejected report.
    """
    store = country_store(session)
    with store.locked():
        scope = _scope(store, report_id)
        return _admin_fields(scope.catalogue, scope.fields)


@router.post(
    "",
    response_model=CustomUploadField,
    status_code=201,
    responses={400: {"model": FieldRefusalResponse}},
)
def create_field(
    report_id: ReportId, body: FieldCreate, session: Session = Depends(require_admin)
):
    """
    Create a custom field in the country's catalogue, from the editor of a report. It
    is enabled, not required, in the report and last in the list of that report only:
    in `fields.json` it is disabled unless the report is `eudr`. The API makes its
    permanent key from the Spanish label ("Certificación RFA" → `certificac`, at most
    10 characters), with `_2`, `_3`... when it is reserved, the country already uses
    it (disabled and deleted fields included) or it equals another field's label, as
    the reader compares. 400 at the 10th custom field plus one or a repeated label;
    deleting a field frees a place.
    """
    store = country_store(session)
    created: dict = {}
    with store.locked():
        scope = _scope(store, report_id)

        def mutate(raw: list[dict]) -> list[dict]:
            effective = parse_fields(raw).fields
            if sum(1 for field in effective if field["kind"] == "custom") >= (
                CUSTOM_FIELDS_MAX
            ):
                raise _refusal(
                    "custom_fields_cap",
                    f"A country can have at most {CUSTOM_FIELDS_MAX} custom fields",
                    max=CUSTOM_FIELDS_MAX,
                )
            _check_label_free(effective, "", body.label)
            used = {entry["id"].lower() for entry in raw}
            for field in effective:
                used |= {
                    _normalized(field["label"]["es"]),
                    _normalized(field["label"]["en"]),
                }
            entry = {
                "id": new_field_key(body.label.es, used),
                "type": body.type,
                "label": body.label.model_dump(),
                "enabled": scope.kind == "eudr",
                "required": False,
                "in_report": True,
            }
            if body.example is not None:
                entry["example"] = body.example.model_dump()
            created.update(entry)
            return [*raw, entry]

        _write(store, mutate)
        if scope.kind == "stored":
            flags = {"enabled": True, "required": False, "in_report": True}
            _write_report(
                store,
                report_id,
                lambda entry: with_field_flags(entry, created["id"], flags),
            )
        scope = _scope(store, report_id)
    logger.info(
        "Admin created field %s in %s, report %s",
        created["id"],
        session.country,
        report_id,
    )
    return _public(scope, created["id"])


def _check_required_pair(
    effective: list[dict], key: str, required: bool | None
) -> None:
    """The end date can't be required while the start date is optional."""
    if key == "productionDateEnd" and required:
        if not _find(effective, "productionDate")["required"]:
            raise _bad_request(
                "'productionDateEnd' can't be required while 'productionDate' is "
                "optional"
            )
    if key == "productionDate" and required is False:
        if _find(effective, "productionDateEnd")["required"]:
            raise _bad_request(
                "'productionDate' can't be optional while 'productionDateEnd' is "
                "required"
            )


def _refuse_minimum(scope: _ReportScope, key: str, relaxes: bool) -> None:
    if scope.kind == "eudr" and key in EUDR_MINIMUM and relaxes:
        raise _bad_request(
            f"'{key}' is part of the EUDR minimum: it stays enabled, required and "
            "in the report"
        )


def _check_order(current: list[str], order: list[str]) -> None:
    repeated = sorted(key for key, n in Counter(order).items() if n > 1)
    missing = [key for key in current if key not in order]
    unknown = sorted(set(order) - set(current))
    if repeated or missing or unknown:
        problems = [
            f"{name}: {', '.join(keys)}"
            for name, keys in (
                ("missing", missing),
                ("unknown", unknown),
                ("repeated", repeated),
            )
            if keys
        ]
        raise _bad_request(
            "The order must list every field exactly once (" + "; ".join(problems) + ")"
        )


@router.put("", response_model=AdminUploadFields)
def reorder_fields(
    report_id: ReportId,
    body: FieldsOrderInput,
    session: Session = Depends(require_admin),
):
    """
    Store the report's fields in `order`: the key of every field of the country, core
    and builtin included, enabled or not, each exactly once; deleted fields are not
    part of it (their keys are unknown) and keep their place after the others. `eudr`
    stores the order in `fields.json`, any other report in its `reports.json` entry,
    without changing another report's order. 400 naming the keys that are missing,
    unknown or repeated.
    """
    store = country_store(session)
    with store.locked():
        scope = _scope(store, report_id)
        if scope.kind == "eudr":

            def mutate(raw: list[dict]) -> list[dict]:
                _check_order(
                    [entry["id"] for entry in raw if "deleted" not in entry],
                    body.order,
                )
                position = {key: index for index, key in enumerate(body.order)}
                live = [entry for entry in raw if "deleted" not in entry]
                tombstones = [entry for entry in raw if "deleted" in entry]
                return [
                    *sorted(live, key=lambda entry: position[entry["id"]]),
                    *tombstones,
                ]

            _write(store, mutate)
        else:
            _check_order([field["id"] for field in scope.fields], body.order)
            _write_report(
                store,
                report_id,
                lambda entry: with_field_order(entry, body.order, scope.fields),
            )
        scope = _scope(store, report_id)
    logger.info("Admin reordered fields in %s, report %s", session.country, report_id)
    return _admin_fields(scope.catalogue, scope.fields)


@dataclass
class _FieldChanges:
    # Label and example: the catalogue's, shared by every report.
    catalogue: dict
    drop: tuple
    # `required` and `in_report`: the report's own.
    flags: dict


def _plan_update(
    scope: _ReportScope,
    key: str,
    body: FieldUpdate,
    effective: list[dict],
    catalogue_fields: list[dict],
) -> _FieldChanges:
    field = _find(effective, key)
    _refuse_core(field)
    relaxes = body.required is False or body.inReport is False
    _refuse_minimum(scope, key, relaxes)
    sent = body.model_fields_set
    flags: dict = {}
    if body.required is not None:
        flags["required"] = body.required
    if body.inReport is not None:
        flags["in_report"] = body.inReport
    changes: dict = {}
    drop: tuple = ()
    _check_required_pair(effective, key, body.required)
    if body.label is not None and not _is_stored_label(field, body.label):
        _check_label_free(catalogue_fields, key, body.label)
    if field["kind"] == "custom":
        if body.type is not None and body.type != field["type"]:
            raise _bad_request(f"The type of '{key}' can't change")
        if "label" in sent:
            if body.label is None:
                raise _bad_request(f"'{key}' is a custom field: it needs a label")
            changes["label"] = body.label.model_dump()
        if "example" in sent:
            if body.example is None:
                drop = ("example",)
            else:
                changes["example"] = body.example.model_dump()
    else:
        if body.type is not None:
            raise _bad_request(f"'{key}' is a builtin field: it has no type")
        if body.example is not None:
            raise _bad_request(f"'{key}' is a builtin field: it has no example")
        if body.label is not None and key not in SINGLE_COLUMN_BUILTINS:
            raise _bad_request(f"'{key}' has no label to change")
        if "label" in sent and key in SINGLE_COLUMN_BUILTINS:
            if body.label is None:
                _check_label_free(catalogue_fields, key, _default_label(key))
                drop = ("label",)
            else:
                changes["label"] = body.label.model_dump()
    return _FieldChanges(changes, drop, flags)


@router.put(
    "/{key}",
    response_model=UploadField,
    responses={400: {"model": FieldRefusalResponse}},
)
def update_field(
    report_id: ReportId,
    key: FieldKey,
    body: FieldUpdate,
    session: Session = Depends(require_admin),
):
    """
    Update a builtin or custom field's `required` and `inReport` in this report, and
    its `label` and `example` where it has them, in the catalogue every report
    shares. A property the body omits keeps its stored value. A custom field has a
    label (required, null is 400) and may have an example (null removes it);
    `region` and `association` may have a label (null restores the default); the four
    production fields have neither. The type is fixed at creation (400), `enabled`
    changes only through `PATCH`, and a core field only changes position (400). In
    `eudr`, `productionDate`, `production` and `cropType` can't be made optional or
    left out of the report (400).
    """
    store = country_store(session)
    with store.locked():
        scope = _scope(store, report_id)
        if scope.kind == "eudr":

            def mutate(raw: list[dict]) -> list[dict]:
                effective = parse_fields(raw).fields
                plan = _plan_update(scope, key, body, effective, effective)
                return _replace(raw, key, {**plan.catalogue, **plan.flags}, plan.drop)

            _write(store, mutate)
        else:
            plan = _plan_update(scope, key, body, scope.fields, scope.catalogue.fields)
            if plan.catalogue or plan.drop:
                _write(
                    store,
                    lambda raw: _replace(raw, key, plan.catalogue, plan.drop),
                )
            if plan.flags:
                _write_report(
                    store,
                    report_id,
                    lambda entry: with_field_flags(entry, key, plan.flags),
                )
        scope = _scope(store, report_id)
    logger.info(
        "Admin updated field %s in %s, report %s", key, session.country, report_id
    )
    return _public(scope, key)


@router.patch("/{key}", response_model=UploadField)
def set_field_enabled(
    report_id: ReportId,
    key: FieldKey,
    body: EnabledInput,
    session: Session = Depends(require_admin),
):
    """
    Enable or disable a builtin or custom field in this report; enabling a field the
    report doesn't list adds it last. A disabled field stays in the list with
    `required` and `inReport` false. A core field (`documents` included) can't be
    disabled (400), `productionDateEnd` can't be enabled while `productionDate` is
    disabled (400), and in `eudr` neither can the EUDR minimum (`productionDate`,
    `production` and `cropType`).
    """
    store = country_store(session)

    def check(effective: list[dict], scope: _ReportScope) -> None:
        _refuse_core(_find(effective, key))
        relaxes = not body.enabled
        _refuse_minimum(scope, key, relaxes)
        enables_end = key == "productionDateEnd" and body.enabled
        if enables_end and not _find(effective, "productionDate")["enabled"]:
            raise _bad_request(
                "'productionDateEnd' can't be enabled while 'productionDate' is "
                "disabled"
            )

    with store.locked():
        scope = _scope(store, report_id)
        if scope.kind == "eudr":

            def mutate(raw: list[dict]) -> list[dict]:
                check(parse_fields(raw).fields, scope)
                return _replace(raw, key, {"enabled": body.enabled})

            _write(store, mutate)
        else:
            check(scope.fields, scope)
            _write_report(
                store,
                report_id,
                lambda entry: with_field_flags(entry, key, {"enabled": body.enabled}),
            )
        scope = _scope(store, report_id)
    logger.info(
        "Admin set field %s enabled=%s in %s, report %s",
        key,
        body.enabled,
        session.country,
        report_id,
    )
    return _public(scope, key)


@router.delete("/{key}", response_model=AdminUploadFields)
def delete_field(
    report_id: ReportId, key: FieldKey, session: Session = Depends(require_admin)
):
    """
    Delete a custom field from the country, whichever report's editor asks. Its entry
    becomes a tombstone that keeps the key reserved forever, so no later field gets
    it; its labels are free again and the deletion frees a place under the 10 custom
    fields. It leaves every report that listed it. Returns the report's fields, like
    a reorder. A core field is 400, a builtin one is 400 too (disable it instead),
    and a key the country doesn't have, or has already deleted, is 404.
    """
    store = country_store(session)

    def mutate(raw: list[dict]) -> list[dict]:
        field = _find(parse_fields(raw).fields, key)
        _refuse_core(field)
        if field["kind"] == "builtin":
            raise _bad_request(
                f"'{key}' is a builtin field: it can't be deleted, disable it instead"
            )
        return [
            {"id": key, "deleted": True} if entry["id"] == key else entry
            for entry in raw
        ]

    with store.locked():
        _scope(store, report_id)
        if not store.read_reports().readable:
            raise _unreadable_reports(ReportsUnreadable("reports.json can't be read"))
        _write(store, mutate)
        listed = any(
            item["id"] == key
            for report in store.read_reports().reports
            for item in report["fields"]
        )
        if listed:
            try:
                store.update_reports(lambda raw: without_field(raw, key))
            except ReportsUnreadable as error:
                raise _unreadable_reports(error) from error
        scope = _scope(store, report_id)
    logger.info(
        "Admin deleted field %s in %s, report %s", key, session.country, report_id
    )
    return _admin_fields(scope.catalogue, scope.fields)
