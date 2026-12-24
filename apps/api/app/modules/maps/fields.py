from typing import Annotated

from fastapi import APIRouter, Query

from app.models.fields import UploadField
from app.models.maps import COUNTRY_CODE_PATTERN
from app.modules.layers.store import get_layers_root
from app.modules.maps.helpers import to_public_field

router = APIRouter()


@router.get("", response_model=list[UploadField])
def get_fields(
    country: Annotated[str, Query(pattern=COUNTRY_CODE_PATTERN)],
):
    """
    The fields of a country's EUDR report, kept for tabs opened before report types
    (`GET /reports` has every report's fields). They are the country's upload fields
    in the order of the template, the report and the exports: core fields (fixed in
    code, only their position is the country's), builtin ones (`region`,
    `association`, `documents`) and the custom ones its admin created. Disabled fields are included, with `enabled: false`; their
    `required` and `inReport` are already false. A country without a stored
    configuration, or with an invalid one (and an unknown or disabled country) gets
    the default configuration, which is the template as it was before per-country
    fields.
    """
    return [
        to_public_field(field) for field in get_layers_root().country_fields(country)
    ]
