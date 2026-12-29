from typing import Annotated

from fastapi import APIRouter, Query

from app.models.maps import COUNTRY_CODE_PATTERN
from app.models.reports import UploadReport
from app.modules.layers.store import get_layers_root
from app.modules.maps.helpers import to_public_field

router = APIRouter()


@router.get("", response_model=list[UploadReport])
def get_reports(
    country: Annotated[str, Query(pattern=COUNTRY_CODE_PATTERN)],
):
    """
    A country's enabled report types, the built-in EUDR report first and then the
    country's own in the order of its `reports.json`. Each carries its fields in the
    shape and order of `GET /fields`: disabled fields are included, with
    `enabled: false`. A report that doesn't validate is left out. A country that
    isn't registered or is disabled, or in the flat layout, gets only the EUDR report
    on the default configuration; an invalid `fields.json` puts EUDR on the default
    configuration without hiding the other reports.
    """
    return [
        UploadReport(
            id=report["id"],
            builtin=report["builtin"],
            name=report["name"],
            description=report["description"],
            fields=[to_public_field(field) for field in report["fields"]],
        )
        for report in get_layers_root().country_reports(country)
        if report["enabled"]
    ]
