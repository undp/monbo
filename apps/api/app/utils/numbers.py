import re

NUMBER_FORMATS: dict[str, re.Pattern[str]] = {
    "en": re.compile(r"^-?[1-9]\d{0,2}(,\d{3})*(\.\d+)?$|^-?\d+(\.\d+)?$"),
    "es": re.compile(r"^-?[1-9]\d{0,2}(\.\d{3})*(,\d+)?$|^-?\d+(,\d+)?$"),
}

NUMBER_FORMAT_HINTS: dict[str, str] = {
    "en": (
        "In English, write decimals with a point and, optionally, a comma "
        "between thousands (1,234.5)"
    ),
    "es": (
        "In Spanish, write decimals with a comma and, optionally, a point "
        "between thousands (1.234,5)"
    ),
}


def parse_float_string(value: str | float | int, locale: str) -> float:
    """
    Parses a number written as text in the format of the locale: 'en' reads
    1,234.5 and 'es' reads 1.234,5, where the first group
    of thousands never starts with zero. Spaces are removed. A JSON number is
    taken as it is. Raises ValueError, with how the locale writes decimals, for any
    other format.
    """
    if isinstance(value, float) or isinstance(value, int):
        return float(value)

    pattern = NUMBER_FORMATS.get(locale)
    if pattern is None:
        raise ValueError(f"Unsupported locale: {locale}")

    text = value.replace(" ", "")
    if not pattern.fullmatch(text):
        raise ValueError(
            f"Invalid number format for locale '{locale}': {value}. "
            f"{NUMBER_FORMAT_HINTS[locale]}"
        )
    if locale == "es":
        text = text.replace(".", "").replace(",", ".")
    else:
        text = text.replace(",", "")
    return float(text)
