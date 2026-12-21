import pytest

from app.utils.numbers import parse_float_string


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("3,50", 3.5),
        ("1.234,5", 1234.5),
        ("1.200", 1200.0),
        ("1 234,5", 1234.5),
        ("-2,5", -2.5),
    ],
)
def test_spanish_reads_a_decimal_comma(text: str, expected: float) -> None:
    assert parse_float_string(text, "es") == expected


@pytest.mark.parametrize(
    ("text", "expected"),
    [("3.50", 3.5), ("1,234.5", 1234.5), ("1,200", 1200.0)],
)
def test_english_reads_a_decimal_point(text: str, expected: float) -> None:
    assert parse_float_string(text, "en") == expected


@pytest.mark.parametrize("locale", ["es", "en"])
@pytest.mark.parametrize(("number", "expected"), [(11, 11.0), (3.5, 3.5)])
def test_a_json_number_is_taken_as_it_is(
    locale: str, number: int | float, expected: float
) -> None:
    assert parse_float_string(number, locale) == expected


@pytest.mark.parametrize("text", ["3.50", "1,234.5", "abc", ""])
def test_spanish_rejects_with_its_rule(text: str) -> None:
    with pytest.raises(ValueError, match="In Spanish, write decimals with a comma"):
        parse_float_string(text, "es")


@pytest.mark.parametrize("text", ["3,50", "1.234,5"])
def test_english_rejects_with_its_rule(text: str) -> None:
    with pytest.raises(ValueError, match="In English, write decimals with a point"):
        parse_float_string(text, "en")


def test_unsupported_locale_raises() -> None:
    with pytest.raises(ValueError, match="Unsupported locale"):
        parse_float_string("1", "fr")


@pytest.mark.parametrize(("locale", "text"), [("es", "0.500"), ("en", "0,500")])
def test_a_group_of_thousands_never_starts_with_zero(locale: str, text: str) -> None:
    with pytest.raises(ValueError, match="Invalid number format"):
        parse_float_string(text, locale)
