"""The raw usage events of a range as CSV rows (spec "Raw usage events as CSV").

Reads the event files, never the rollups, one month at a time. An event holds no
farm data, so neither does the export.
"""

import csv
import io
import json
import os
from collections.abc import Iterator
from datetime import date, timezone
from itertools import chain

from .aggregate import UNKNOWN_COUNTRY
from .models import UsageEvent
from .rollup import months_between
from .store import event_files, read_events

EVENT_CSV_COLUMNS = (
    "at",
    "type",
    "outcome",
    "source",
    "session",
    "country",
    "module",
    "farms",
    "polygons",
    "points",
    "invalidFarms",
    "maps",
    "format",
    "report",
)


def _cells(event: UsageEvent) -> list[str]:
    fields = json.loads(event.to_line())
    return [
        "" if fields.get(name) is None else str(fields[name])
        for name in EVENT_CSV_COLUMNS
    ]


def event_rows(
    usage_dir: str | os.PathLike[str], start: date, end: date, country: str | None
) -> Iterator[list[str]]:
    """The cells of each event whose UTC day is in `[start, end]` (and whose country
    is `country`, `unknown` meaning none), ordered by time."""
    for month in months_between(start, end):
        events = []
        for event in read_events(event_files(usage_dir, month)):
            day = event.at.astimezone(timezone.utc).date()
            if not start <= day <= end:
                continue
            if country is not None and (event.country or UNKNOWN_COUNTRY) != country:
                continue
            events.append(event)
        events.sort(key=lambda event: event.at)
        for event in events:
            yield _cells(event)


def events_csv(
    usage_dir: str | os.PathLike[str], start: date, end: date, country: str | None
) -> Iterator[str]:
    """The CSV, header first, one line per chunk."""
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\n")
    rows = chain([list(EVENT_CSV_COLUMNS)], event_rows(usage_dir, start, end, country))
    for row in rows:
        writer.writerow(row)
        yield buffer.getvalue()
        buffer.seek(0)
        buffer.truncate()
