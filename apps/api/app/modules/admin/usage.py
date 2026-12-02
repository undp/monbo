from datetime import date, datetime, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.config import env
from app.modules.usage.aggregate import UsageReport, usage_report
from app.modules.usage.export import events_csv
from app.modules.usage.rollup import range_summaries

from .auth import require_admin

router = APIRouter()

DEFAULT_RANGE_DAYS = 30
MAX_RANGE_DAYS = 366
NOT_CONFIGURED = "Usage metrics aren't configured on this server"


class NotConfiguredResponse(BaseModel):
    detail: str


def today_utc() -> date:
    return datetime.now(timezone.utc).date()


CountryFilter = Annotated[
    str | None,
    Query(
        pattern=r"^([A-Z]{2}|unknown)$",
        description='A country code, or "unknown" for events without a country',
    ),
]


def _resolve_range(from_: date | None, to: date | None) -> tuple[date, date]:
    # Sync on purpose: the routes read the event files and rollups on the share.
    if env.USAGE_DIR is None:
        raise HTTPException(status_code=503, detail=NOT_CONFIGURED)
    if to is None:
        to = today_utc()
    if from_ is None:
        from_ = to - timedelta(days=DEFAULT_RANGE_DAYS - 1)
    if from_ > to:
        raise HTTPException(status_code=422, detail="`from` is after `to`")
    if (to - from_).days + 1 > MAX_RANGE_DAYS:
        raise HTTPException(
            status_code=422,
            detail=f"The range can't be longer than {MAX_RANGE_DAYS} days",
        )
    return from_, to


@router.get(
    "/usage",
    response_model=UsageReport,
    dependencies=[Depends(require_admin)],
    responses={503: {"model": NotConfiguredResponse}},
)
def get_usage(
    from_: date | None = Query(
        None, alias="from", description="First UTC day, included"
    ),
    to: date | None = Query(None, description="Last UTC day, included"),
    country: CountryFilter = None,
) -> UsageReport:
    """
    Usage of the whole app, for any admin: every country's figures, whatever the
    session's country. The only admin route not limited to the session's country.

    `from` and `to` are UTC days, both included; without them, the 30 days ending
    today. A range over 366 days, or with `from` after `to`, gets 422. With
    `country`, the figures count only that country's events; `countries` lists every
    country with events in the range either way. The `reports` figures are reported
    by the browser; the others are recorded by the server. Answers 503 when the
    server has no `USAGE_DIR`.
    """
    from_, to = _resolve_range(from_, to)
    assert env.USAGE_DIR is not None
    return usage_report(
        range_summaries(env.USAGE_DIR, from_, to, today_utc()), from_, to, country
    )


@router.get(
    "/usage/events",
    response_class=StreamingResponse,
    dependencies=[Depends(require_admin)],  # every country, like /usage
    responses={
        200: {
            "content": {"text/csv": {"schema": {"type": "string"}}},
            "description": "The events, one CSV row each",
        },
        503: {"model": NotConfiguredResponse},
    },
)
def get_usage_events(
    from_: date | None = Query(
        None, alias="from", description="First UTC day, included"
    ),
    to: date | None = Query(None, description="Last UTC day, included"),
    country: CountryFilter = None,
) -> StreamingResponse:
    """
    The raw usage events of the range as CSV, one row per event, for any admin. Same
    `from`, `to`, `country` and errors as `GET /admin/usage`. Events hold no farm
    data, so the export doesn't either.
    """
    from_, to = _resolve_range(from_, to)
    assert env.USAGE_DIR is not None
    name = f"monbo-usage-events_{from_}_{to}" + (f"_{country}" if country else "")
    return StreamingResponse(
        events_csv(env.USAGE_DIR, from_, to, country),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{name}.csv"'},
    )
