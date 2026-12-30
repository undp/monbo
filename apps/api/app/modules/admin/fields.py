"""Upload field administration: list, create, edit, enable/disable, reorder, add and
delete the fields of one report (`/admin/reports/{report_id}/fields`).

Every route acts on the country of the admin session and on one report's own fields.
`eudr` keeps them in `fields.json`; any other report in its own entry of
`reports.json`, with its custom fields' definitions, so a field is never shared
between reports. The five core fields are always in a report and only change position;
a builtin field (the suggested ones) can leave a report and come back; a custom field
is deleted for good from its report, and its key stays reserved in the whole country (a
tombstone, see `layers/fields.py`). Keys are never reused or changed, because saved
templates and reports refer to them. Each write goes through `LayerStore.update_fields`
or `update_reports`, writes one file, keeps every other entry as stored and never
overwrites a file that can't be read or is invalid.
"""

import re
import unicodedata
from collections import Counter
from dataclasses import dataclass
from typing import Annotated, Callable, Literal, cast

from fastapi import APIRouter, Depends, HTTPException, Path

from app.models.fields import BuiltinUploadField, CustomUploadField, UploadField
from app.modules.layers.fields import (
    BUILTIN_FIELD_IDS,
    CORE_FIELD_IDS,
    CUSTOM_FIELDS_MAX,
    DEFAULT_FIELDS,
    DEFAULT_ORDER,
    EUDR_MINIMUM,
    RESERVED_CUSTOM_KEYS,
    SINGLE_COLUMN_BUILTINS,
    FieldsFile,
)
from app.modules.layers.reports import (
    BUILTIN_REPORT_ID,
    REPORT_ID_PATTERN,
    effective_reports,
    with_field_changes,
    with_field_deleted,
    with_field_order,
    with_new_field,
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
    BuiltinFieldAdd,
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

_ADDED_FLAGS = {"enabled": True, "required": False, "in_report": True}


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
    """What a route acts on: the report's effective fields (the builtin ones out of
    the report included, disabled), those builtins (`unlisted`), the keys of its
    deleted custom fields and the file problems of `fields.json`."""

    kind: Literal["eudr", "stored"]
    catalogue: FieldsFile
    fields: list[dict]
    unlisted: frozenset[str]
    deleted_keys: frozenset[str]


def _scope(store: LayerStore, report_id: str) -> _ReportScope:
    catalogue = store.read_fields()
    if report_id == BUILTIN_REPORT_ID:
        return _ReportScope(
            "eudr",
            catalogue,
            catalogue.fields,
            catalogue.unlisted,
            catalogue.deleted_keys,
        )
    reports = store.read_reports()
    if not reports.readable:
        raise _unreadable_reports(ReportsUnreadable("reports.json can't be read"))
    listed = next(
        (r for r in effective_reports(reports, catalogue) if r["id"] == report_id),
        None,
    )
    if listed is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return _ReportScope(
        "stored",
        catalogue,
        listed["fields"],
        listed["unlisted"],
        listed["deleted_keys"],
    )


def _writable(scope: _ReportScope) -> _ReportScope:
    """The scope, or 409 when it is `eudr` and `fields.json` can't be used: nothing is
    written over a file that must be fixed on the share first."""
    if scope.kind == "eudr" and (
        not scope.catalogue.readable or scope.catalogue.errors
    ):
        raise HTTPException(
            status_code=409,
            detail="The country's fields file can't be used: it must be fixed on the "
            "share before fields can be edited",
        )
    return scope


def _in_report(scope: _ReportScope) -> list[dict]:
    """The fields in the report: every one but the builtins taken out of it."""
    return [field for field in scope.fields if field["id"] not in scope.unlisted]


def _public(scope: _ReportScope, key: str) -> UploadField:
    return to_public_field(_find(_in_report(scope), key))


def _admin_fields(scope: _ReportScope) -> AdminUploadFields:
    stored = scope.kind == "stored"
    out = sorted(
        (field for field in scope.fields if field["id"] in scope.unlisted),
        key=lambda field: DEFAULT_ORDER.index(field["id"]),
    )
    return AdminUploadFields(
        fields=[to_public_field(field) for field in _in_report(scope)],
        availableBuiltins=[
            cast(BuiltinUploadField, to_public_field(field)) for field in out
        ],
        isDefault=False if stored else scope.catalogue.is_default,
        readable=True if stored else scope.catalogue.readable,
        errors=[] if stored else scope.catalogue.errors,
    )


def _country_keys(store: LayerStore) -> set[str]:
    """Every custom key of the country, live or deleted, in `fields.json` (read raw:
    an invalid file still reserves its keys), in each valid stored report and in the
    tombstones of the deleted ones: a new key can't repeat any of them."""
    reports = store.read_reports()
    if not reports.readable:
        raise _unreadable_reports(ReportsUnreadable("reports.json can't be read"))
    try:
        keys = store.fields_keys()
    except FieldsUnreadable as error:
        raise HTTPException(
            status_code=409,
            detail=f"{error}: it must be fixed on the share before fields can be "
            "edited",
        ) from error
    keys |= reports.deleted_report_keys
    for report in effective_reports(reports, store.read_fields()):
        keys |= report["deleted_keys"]
        keys |= {f["id"] for f in report["fields"] if f["kind"] == "custom"}
    return keys


@router.get("", response_model=AdminUploadFields)
def list_fields(report_id: ReportId, session: Session = Depends(require_admin)):
    """
    The fields in the report, in order, enabled or not, in the shape of `GET /reports`
    (`GET /fields` for `eudr`), and `availableBuiltins`: the suggested fields the
    report doesn't have, in default order. `isDefault`, `readable` and `errors` report
    the problems of `fields.json` for `eudr`; a stored report is always `isDefault`
    false, readable and without errors. 404 for an unknown, deleted or rejected
    report; 409 when `reports.json` can't be read.
    """
    store = country_store(session)
    with store.locked():
        return _admin_fields(_scope(store, report_id))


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
    Create a custom field in the report, last in its list: enabled, not required and
    in the report. It belongs to that report only. The API makes its permanent key
    from the Spanish label ("Certificación RFA" → `certificac`, at most 10
    characters), with `_2`, `_3`... when it is reserved, any report of the country
    already uses it (deleted fields included) or it equals another field's label in
    the report, as the reader compares. 400 at the 10th custom field of the report
    plus one or a repeated label; deleting a field frees a place. 409 when
    `reports.json` can't be read, since the key is unique in the country.
    """
    store = country_store(session)
    with store.locked():
        scope = _writable(_scope(store, report_id))
        taken = _country_keys(store)
        if sum(1 for field in scope.fields if field["kind"] == "custom") >= (
            CUSTOM_FIELDS_MAX
        ):
            raise _refusal(
                "custom_fields_cap",
                f"A report can have at most {CUSTOM_FIELDS_MAX} custom fields",
                max=CUSTOM_FIELDS_MAX,
            )
        _check_label_free(scope.fields, "", body.label)
        for field in scope.fields:
            taken |= {
                _normalized(field["label"]["es"]),
                _normalized(field["label"]["en"]),
            }
        created: dict = {
            "id": new_field_key(body.label.es, taken),
            "type": body.type,
            "label": body.label.model_dump(),
            **_ADDED_FLAGS,
        }
        if body.example is not None:
            created["example"] = body.example.model_dump()
        if scope.kind == "eudr":
            _write(store, lambda raw: [*raw, created])
        else:
            _write_report(
                store, report_id, lambda entry: with_new_field(entry, created)
            )
        scope = _scope(store, report_id)
    logger.info(
        "Admin created field %s in %s, report %s",
        created["id"],
        session.country,
        report_id,
    )
    return _public(scope, created["id"])


@router.post(
    "/builtin",
    response_model=AdminUploadFields,
    responses={400: {"model": FieldRefusalResponse}},
)
def add_builtin_field(
    report_id: ReportId,
    body: BuiltinFieldAdd,
    session: Session = Depends(require_admin),
):
    """
    Add a suggested (builtin) field the report doesn't have: last in its list,
    enabled, not required and in the report. In `eudr` it brings back a field taken
    out of `fields.json`. Returns the report's fields, like a reorder. 400 when the
    report already has it, or for `productionDateEnd` while the report's
    `productionDate` isn't enabled; 422 for an id that isn't a builtin field.
    """
    store = country_store(session)
    with store.locked():
        scope = _writable(_scope(store, report_id))
        if body.id not in scope.unlisted:
            raise _bad_request(f"'{body.id}' is already in the report")
        start = _find(scope.fields, "productionDate")
        if body.id == "productionDateEnd" and not start["enabled"]:
            raise _bad_request(
                "'productionDateEnd' can't be added while 'productionDate' is "
                "disabled"
            )
        item = {"id": body.id, **_ADDED_FLAGS}
        if scope.kind == "eudr":
            _write(
                store,
                lambda raw: [*(e for e in raw if e["id"] != body.id), item],
            )
        else:
            _write_report(store, report_id, lambda entry: with_new_field(entry, item))
        scope = _scope(store, report_id)
    logger.info(
        "Admin added field %s in %s, report %s", body.id, session.country, report_id
    )
    return _admin_fields(scope)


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
    Store the report's fields in `order`: the key of every field in the report, core
    and builtin included, enabled or not, each exactly once. The builtin fields out of
    the report and the deleted ones aren't part of it (their keys are unknown) and
    keep their place after the others. `eudr` stores the order in `fields.json`, any
    other report in its `reports.json` entry. 400 naming the keys that are missing,
    unknown or repeated.
    """
    store = country_store(session)
    with store.locked():
        scope = _writable(_scope(store, report_id))
        _check_order([field["id"] for field in _in_report(scope)], body.order)
        if scope.kind == "eudr":

            def mutate(raw: list[dict]) -> list[dict]:
                position = {key: index for index, key in enumerate(body.order)}
                live = [entry for entry in raw if entry["id"] in position]
                out = [entry for entry in raw if entry["id"] in scope.unlisted]
                tombstones = [entry for entry in raw if "deleted" in entry]
                return [
                    *sorted(live, key=lambda entry: position[entry["id"]]),
                    *out,
                    *tombstones,
                ]

            _write(store, mutate)
        else:
            _write_report(
                store, report_id, lambda entry: with_field_order(entry, body.order)
            )
        scope = _scope(store, report_id)
    logger.info("Admin reordered fields in %s, report %s", session.country, report_id)
    return _admin_fields(scope)


@dataclass
class _FieldChanges:
    # Label and example, written to the field's entry.
    catalogue: dict
    drop: tuple
    # `required` and `in_report`.
    flags: dict


def _plan_update(scope: _ReportScope, key: str, body: FieldUpdate) -> _FieldChanges:
    effective = scope.fields
    field = _find(_in_report(scope), key)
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
        _check_label_free(effective, key, body.label)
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
                _check_label_free(effective, key, _default_label(key))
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
    Update a builtin or custom field's `required` and `inReport`, and its `label` and
    `example` where it has them, in this report only. A property the body omits keeps
    its stored value. A custom field has a label (required, null is 400) and may have
    an example (null removes it); `region` and `association` may have a label (null
    restores the default); the four production fields have neither. The type is fixed
    at creation (400), `enabled` changes only through `PATCH`, and a core field only
    changes position (400). In `eudr`, `productionDate`, `production` and `cropType`
    can't be made optional or left out of the report (400). 404 for a key that isn't a
    field in the report.
    """
    store = country_store(session)
    with store.locked():
        scope = _writable(_scope(store, report_id))
        plan = _plan_update(scope, key, body)
        changes = {**plan.catalogue, **plan.flags}
        if scope.kind == "eudr":
            _write(store, lambda raw: _replace(raw, key, changes, plan.drop))
        else:
            _write_report(
                store,
                report_id,
                lambda entry: with_field_changes(entry, key, changes, plan.drop),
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
    Enable or disable a builtin or custom field in this report. A disabled field stays
    in the list with `required` and `inReport` false. A core field (`documents`
    included) can't be disabled (400), `productionDateEnd` can't be enabled while
    `productionDate` is disabled (400), and in `eudr` neither can the EUDR minimum
    (`productionDate`, `production` and `cropType`). 404 for a key that isn't a field
    in the report: a suggested field is added with `POST .../fields/builtin`.
    """
    store = country_store(session)
    with store.locked():
        scope = _writable(_scope(store, report_id))
        _refuse_core(_find(_in_report(scope), key))
        _refuse_minimum(scope, key, not body.enabled)
        enables_end = key == "productionDateEnd" and body.enabled
        if enables_end and not _find(scope.fields, "productionDate")["enabled"]:
            raise _bad_request(
                "'productionDateEnd' can't be enabled while 'productionDate' is "
                "disabled"
            )
        if scope.kind == "eudr":
            _write(store, lambda raw: _replace(raw, key, {"enabled": body.enabled}))
        else:
            _write_report(
                store,
                report_id,
                lambda entry: with_field_changes(entry, key, {"enabled": body.enabled}),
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
    Take a field out of the report. A custom field is deleted for good: its entry
    becomes a tombstone in that report (in `fields.json` for `eudr`) that keeps the key
    reserved in the whole country, its labels are free again and the deletion frees a
    place under the 10 custom fields. A builtin field leaves the report and can be
    added again (`POST .../fields/builtin`); in `eudr` it stays in `fields.json`,
    disabled and marked `removed`. Returns the report's fields, like a reorder. A core
    field is 400, so is the EUDR minimum in `eudr`, and a key that isn't a field in
    the report is 404.
    """
    store = country_store(session)
    with store.locked():
        scope = _writable(_scope(store, report_id))
        field = _find(_in_report(scope), key)
        _refuse_core(field)
        if field["kind"] == "builtin":
            if scope.kind == "eudr":
                _refuse_minimum(scope, key, relaxes=True)
                _write(
                    store,
                    lambda raw: [
                        (
                            {"id": key, "enabled": False, "removed": True}
                            if entry["id"] == key
                            else entry
                        )
                        for entry in raw
                    ],
                )
            else:
                _write_report(store, report_id, lambda entry: without_field(entry, key))
        elif scope.kind == "eudr":
            _write(
                store,
                lambda raw: [
                    {"id": key, "deleted": True} if entry["id"] == key else entry
                    for entry in raw
                ],
            )
        else:
            _write_report(
                store, report_id, lambda entry: with_field_deleted(entry, key)
            )
        scope = _scope(store, report_id)
    logger.info(
        "Admin deleted field %s in %s, report %s", key, session.country, report_id
    )
    return _admin_fields(scope)
