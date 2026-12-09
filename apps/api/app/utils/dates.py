import re
from datetime import date

ISO_DAY = re.compile(r"^(\d{4})-(\d{2})-(\d{2})$")
DAY_FIRST = re.compile(r"^(\d{1,2})/(\d{1,2})/(\d{4})$")


def parse_production_day(text: str) -> date:
    """
    Reads a calendar day written `yyyy-mm-dd` or `dd/mm/yyyy` (always day first).
    Raises ValueError for any other text or a day that does not exist.
    """
    text = text.strip()
    if match := ISO_DAY.match(text):
        year, month, day = match.groups()
    elif match := DAY_FIRST.match(text):
        day, month, year = match.groups()
    else:
        raise ValueError(f"unrecognized date: {text!r}")
    return date(int(year), int(month), int(day))
