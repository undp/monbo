"""Report type administration: list, create, edit, publish and delete a country's
reports (`reports.json`).

Every route acts on the country of the admin session. A new report starts
unpublished, with only the fixed fields, so it never reaches the public tabs by
accident. The built-in `eudr` report can be renamed but never unpublished nor
deleted. A deleted report stays in the file as a tombstone, so its id is never given
again. Writes go through `LayerStore.update_reports`, which keeps every other entry
of the file as stored and never overwrites a file that can't be read.
"""

from typing import Annotated, Callable

from fastapi import APIRouter, Depends, HTTPException, Path

from app.models.categories import LocalizedText
from app.modules.layers.fields import CORE_FIELD_IDS, DEFAULT_ORDER, FieldsFile
from app.modules.layers.reports import (
    BUILTIN_REPORT_ID,
    REPORT_ID_PATTERN,
    REPORTS_MAX,
    ReportsFile,
    effective_reports,
)
from app.modules.layers.store import LayerStore, ReportsUnreadable
from app.modules.maps.helpers import to_public_field
from app.utils.slugs import new_slug_id

from .auth import Session, logger, require_admin
from .helpers import country_store
from .models import (
    AdminReport,
    AdminReports,
    EnabledInput,
    ReportCreate,
    ReportRefusal,
    ReportRefusalResponse,
    ReportUpdate,
)

router = APIRouter()

# `eudr` matches the pattern, so it reaches the handler and gets the readable 400
# instead of a 422.
ReportId = Annotated[str, Path(pattern=REPORT_ID_PATTERN)]

REPORT_ID_MAX_LENGTH = 50
# `new` is the path of the admin's create page, which would hide that report's page.
RESERVED_REPORT_IDS = frozenset({BUILTIN_REPORT_ID, "new"})
FALLBACK_REPORT_ID = "report"


def _normalized(name: str) -> str:
    """A name as the fields compare labels: case, surrounding spaces and repeated
    inner spaces don't matter."""
    return " ".join(name.split()).lower()


def _refusal(code: str, message: str, **params: str | int) -> HTTPException:
    refusal = ReportRefusal.model_validate(
        {"code": code, "message": message, "params": params}
    )
    return HTTPException(status_code=400, detail=refusal.model_dump())


def _unreadable(error: ReportsUnreadable) -> HTTPException:
    return HTTPException(
        status_code=409,
        detail=f"{error}: it must be fixed on the share before reports can be edited",
    )


def _to_admin_report(report: dict) -> AdminReport:
    return AdminReport(
        id=report["id"],
        builtin=report["builtin"],
        enabled=report["enabled"],
        name=LocalizedText(**report["name"]),
        description=LocalizedText(**report["description"]),
        fields=[to_public_field(field) for field in report["fields"]],
    )


def _listing(
    reports: ReportsFile, catalogue: FieldsFile
) -> tuple[list[AdminReport], list[str]]:
    """Every valid report, published or not, EUDR first; the second item is the
    errors of the reports the catalogue rejects. While `fields.json` has problems
    the stored reports are listed with no fields."""
    effective, errors = effective_reports(reports, catalogue)
    listed = [_to_admin_report(report) for report in effective]
    if catalogue.errors:
        for report in reports.reports:
            listed.append(
                AdminReport(
                    id=report["id"],
                    builtin=False,
                    enabled=report["enabled"],
                    name=LocalizedText(**report["name"]),
                    description=LocalizedText(**report["description"]),
                    fields=[],
                )
            )
    return listed, errors


def _admin_reports(store: LayerStore) -> AdminReports:
    reports = store.read_reports()
    catalogue = store.read_fields()
    listed, errors = _listing(reports, catalogue)
    return AdminReports(
        reports=listed,
        readable=reports.readable,
        errors=[*reports.errors, *errors],
        catalogueErrors=catalogue.errors,
    )


def _readable(store: LayerStore) -> ReportsFile:
    reports = store.read_reports()
    if not reports.readable:
        raise HTTPException(
            status_code=409,
            detail=(
                "The country's reports file can't be read ("
                + "; ".join(reports.errors)
                + "): it must be fixed on the share before reports can be edited"
            ),
        )
    return reports


def _name_used(
    reports: ReportsFile, catalogue: FieldsFile, names: dict, except_id: str | None
) -> str | None:
    """The id of another live report whose name, in either language, equals one of
    `names`."""
    wanted = {_normalized(names["es"]), _normalized(names["en"])}
    for report in effective_reports(reports, catalogue)[0]:
        if report["id"] == except_id:
            continue
        theirs = {_normalized(report["name"]["es"]), _normalized(report["name"]["en"])}
        if wanted & theirs:
            return report["id"]
    return None


def _refuse_name_used(
    reports: ReportsFile, catalogue: FieldsFile, names: dict, except_id: str | None
) -> None:
    other = _name_used(reports, catalogue, names, except_id)
    if other is not None:
        raise _refusal(
            "report_name_used",
            f"Another report already has this name ('{other}')",
            report=other,
        )


def _write(store: LayerStore, mutate: Callable[[list], list]) -> None:
    try:
        store.update_reports(mutate)
    except ReportsUnreadable as error:
        raise _unreadable(error) from error


def _replace(raw: list, report_id: str, entry: dict) -> list:
    """`raw` with the entry of `report_id` swapped for `entry`."""
    return [
        entry if isinstance(old, dict) and old.get("id") == report_id else old
        for old in raw
    ]


def _find(report_id: str, reports: ReportsFile, catalogue: FieldsFile) -> AdminReport:
    """The listed report `report_id`, or 404: an unknown, deleted or rejected id."""
    found = next(
        (r for r in _listing(reports, catalogue)[0] if r.id == report_id), None
    )
    if found is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return found


def _respond(store: LayerStore, report_id: str) -> AdminReport:
    return _find(report_id, store.read_reports(), store.read_fields())


def _stored(raw: list, report_id: str) -> dict:
    return next(
        entry
        for entry in raw
        if isinstance(entry, dict) and entry.get("id") == report_id
    )


@router.get("", response_model=AdminReports)
def list_reports(session: Session = Depends(require_admin)):
    """
    Every report type of the session's country, published or not, EUDR first, with
    its effective fields. `readable` and `errors` report the problems of
    `reports.json` (a rejected report is not listed) and `catalogueErrors` those of
    `fields.json`, while which the stored reports list no fields.
    """
    store = country_store(session)
    with store.locked():
        return _admin_reports(store)


@router.post(
    "",
    response_model=AdminReport,
    status_code=201,
    responses={400: {"model": ReportRefusalResponse}},
)
def create_report(body: ReportCreate, session: Session = Depends(require_admin)):
    """
    Create a report in the session's country, unpublished, with only the fixed
    fields, at the end of the list. The API makes its permanent `id` from the
    Spanish name ("Certificación orgánica" → `certificacion_organica`), with `_2`,
    `_3`... when the country already uses (or used, in a rejected or deleted entry)
    that id; `eudr` and `new` are never given. 400 at the 10th report plus one
    (EUDR included, deleted ones free a place) or a name another report has.
    """
    store = country_store(session)
    with store.locked():
        reports = _readable(store)
        catalogue = store.read_fields()
        live = reports.reports
        if len(live) >= REPORTS_MAX - 1:
            raise _refusal(
                "reports_cap",
                f"A country has at most {REPORTS_MAX} reports, EUDR included",
                max=REPORTS_MAX,
            )
        names = body.name.model_dump()
        _refuse_name_used(reports, catalogue, names, None)
        taken = (
            {report["id"] for report in reports.reports}
            | reports.invalid_ids
            | reports.deleted_ids
        )
        report_id = new_slug_id(
            body.name.es,
            taken,
            reserved=RESERVED_REPORT_IDS,
            fallback=FALLBACK_REPORT_ID,
            max_length=REPORT_ID_MAX_LENGTH,
        )
        entry = {
            "id": report_id,
            "name": names,
            "description": body.description.model_dump(),
            "enabled": False,
            "fields": [
                {"id": field_id}
                for field_id in DEFAULT_ORDER
                if field_id in CORE_FIELD_IDS
            ],
        }
        _write(store, lambda raw: [*raw, entry])
        created = _respond(store, report_id)
    logger.info("Admin created report %s in %s", report_id, session.country)
    return created


@router.put(
    "/{report_id}",
    response_model=AdminReport,
    responses={400: {"model": ReportRefusalResponse}},
)
def update_report(
    report_id: ReportId,
    body: ReportUpdate,
    session: Session = Depends(require_admin),
):
    """
    Update a report's `name` and `description`; what the body leaves out keeps its
    value. On `eudr` it stores the texts (first in the file) and leaves its fields
    alone. 400 when a name is another report's; 404 for an unknown, deleted or
    rejected id.
    """
    store = country_store(session)
    with store.locked():
        reports = _readable(store)
        catalogue = store.read_fields()
        current = _find(report_id, reports, catalogue)
        names = body.name.model_dump() if body.name else current.name.model_dump()
        texts = (
            body.description.model_dump()
            if body.description
            else current.description.model_dump()
        )
        if body.name:
            _refuse_name_used(reports, catalogue, names, report_id)

        def mutate(raw: list) -> list:
            texts_entry = {"name": names, "description": texts}
            if report_id != BUILTIN_REPORT_ID:
                return _replace(
                    raw, report_id, {**_stored(raw, report_id), **texts_entry}
                )
            if not any(isinstance(e, dict) and e.get("id") == report_id for e in raw):
                return [{"id": report_id, **texts_entry}, *raw]
            return _replace(raw, report_id, {**_stored(raw, report_id), **texts_entry})

        _write(store, mutate)
        updated = _respond(store, report_id)
    logger.info("Admin updated report %s in %s", report_id, session.country)
    return updated


@router.patch("/{report_id}", response_model=AdminReport)
def set_report_enabled(
    report_id: ReportId,
    body: EnabledInput,
    session: Session = Depends(require_admin),
):
    """
    Publish or unpublish a report. An unpublished report is left out of
    `GET /reports` and refused by the upload. `eudr` is always published (400).
    """
    if report_id == BUILTIN_REPORT_ID:
        raise HTTPException(
            status_code=400, detail="The EUDR report is always published"
        )
    store = country_store(session)
    with store.locked():
        reports = _readable(store)
        _find(report_id, reports, store.read_fields())

        def mutate(raw: list) -> list:
            return _replace(
                raw, report_id, {**_stored(raw, report_id), "enabled": body.enabled}
            )

        _write(store, mutate)
        changed = _respond(store, report_id)
    logger.info(
        "Admin %s report %s in %s",
        "published" if body.enabled else "unpublished",
        report_id,
        session.country,
    )
    return changed


@router.delete("/{report_id}", response_model=AdminReports)
def delete_report(report_id: ReportId, session: Session = Depends(require_admin)):
    """
    Turn a report into a tombstone, `{"id": ..., "deleted": true}`, in its position:
    its id stays reserved. `fields.json` is not touched. Returns the country's list.
    `eudr` can't be deleted (400); 404 for an unknown, deleted or rejected id.
    """
    if report_id == BUILTIN_REPORT_ID:
        raise HTTPException(status_code=400, detail="The EUDR report can't be deleted")
    store = country_store(session)
    with store.locked():
        reports = _readable(store)
        _find(report_id, reports, store.read_fields())

        def mutate(raw: list) -> list:
            return _replace(raw, report_id, {"id": report_id, "deleted": True})

        _write(store, mutate)
        remaining = _admin_reports(store)
    logger.info("Admin deleted report %s in %s", report_id, session.country)
    return remaining
