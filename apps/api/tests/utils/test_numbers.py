import pytest

from app.utils.numbers import parse_float_string


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("3.50", 3.5),
        ("0.85", 0.85),
        ("1234.5", 1234.5),
        ("1,234.5", 1234.5),
        ("1,234,567.25", 1234567.25),
        ("1.200", 1.2),
        ("1,200", 1200.0),
        ("-2.5", -2.5),
        ("1 234.5", 1234.5),
        (11, 11.0),
        (3.5, 3.5),
    ],
)
def test_reads_a_decimal_point_and_thousands_commas(
    text: str | int | float, expected: float
) -> None:
    assert parse_float_string(text) == expected


@pytest.mark.parametrize("text", ["3,50", "1.234,5", "1,23", "1.2.3", "abc", "", ","])
def test_rejects_any_other_format(text: str) -> None:
    with pytest.raises(ValueError, match="Write decimals with a point"):
        parse_float_string(text)
