import re

NUMBER_FORMAT = re.compile(r"^-?\d{1,3}(,\d{3})*(\.\d+)?$|^-?\d+(\.\d+)?$")


def parse_float_string(value: str | float | int) -> float:
    """
    Parses a number written as text, the same way in every language: a point
    separates decimals and an optional comma separates thousands (1,234.5).
    Spaces are removed. A decimal comma (3,50) is invalid.
    """
    if isinstance(value, float) or isinstance(value, int):
        return float(value)

    text = value.replace(" ", "")
    if not NUMBER_FORMAT.fullmatch(text):
        raise ValueError(
            f"Invalid number format: {value}. Write decimals with a point (3.5) "
            "and, optionally, a comma between thousands (1,234.5)"
        )
    return float(text.replace(",", ""))
