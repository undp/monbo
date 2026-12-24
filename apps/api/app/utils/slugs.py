import re
import unicodedata


def _slug(name: str, max_length: int) -> str:
    """ "Frontera agrícola" → "frontera_agricola": lowercase ASCII letters, digits and
    underscores, starting with a letter. Empty when the name has no such letter."""
    ascii_name = "".join(
        char
        for char in unicodedata.normalize("NFD", name)
        if not unicodedata.combining(char)
    ).lower()
    slug = re.sub(r"[^a-z0-9]+", "_", ascii_name)
    slug = re.sub(r"^[^a-z]+", "", slug)
    return slug[:max_length].rstrip("_")


def new_slug_id(
    name_es: str,
    taken: set[str],
    *,
    reserved: frozenset[str],
    fallback: str,
    max_length: int,
) -> str:
    """A permanent id from a Spanish name: its slug, with `_2`, `_3`... when it is in
    `taken` or `reserved`. `fallback` stands in for a name with no letter."""
    base = _slug(name_es, max_length) or fallback
    unavailable = taken | reserved
    candidate, number = base, 1
    while candidate in unavailable:
        number += 1
        suffix = f"_{number}"
        candidate = base[: max_length - len(suffix)].rstrip("_") + suffix
    return candidate
