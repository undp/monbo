"""What the layer and category admin routes share: the session's country folder and
how its layers relate to its categories."""

from dataclasses import dataclass

from fastapi import HTTPException

from app.modules.layers.categories import (
    CategoriesFile,
    CategoryIssue,
    effective_categories,
    invalid_index_fields,
    layer_id_of,
    resolve_category,
    years_fit,
)
from app.modules.layers.store import LayerStore, get_layers_root, is_enabled

from .auth import Session


def country_store(session: Session) -> LayerStore:
    return get_layers_root().country_store(session.country)


def index_or_500(store: LayerStore) -> list[dict]:
    index = store.read_index()
    if index is None:
        raise HTTPException(status_code=500, detail="Failed to read map data")
    return index


@dataclass(frozen=True)
class CountryCategories:
    """A country's categories as read once for a request."""

    file: CategoriesFile

    @property
    def effective(self) -> list[dict]:
        """Enabled or not, in the order `GET /categories` uses."""
        return effective_categories(self.file)

    def by_id(self) -> dict[str, dict]:
        return {category["id"]: category for category in self.effective}

    def resolve(self, category_id: object) -> tuple[dict | None, CategoryIssue | None]:
        return resolve_category(category_id, self.file, self.by_id())

    def is_synthesized(self, category_id: str) -> bool:
        """Whether `category_id` is the built-in category, not stored in the file."""
        stored = {c["id"] for c in self.file.categories} | self.file.invalid_ids
        return category_id not in stored and category_id in self.by_id()


def read_country_categories(store: LayerStore) -> CountryCategories:
    return CountryCategories(store.read_categories())


def layers_in(index: list[dict], category_id: str) -> list[dict]:
    # `_with_defaults` gives a layer tombstone `deforestation` and `enabled: true`.
    return [
        entry
        for entry in index
        if "deleted" not in entry and entry["category_id"] == category_id
    ]


def published_ids(layers: list[dict]) -> list[int]:
    return [
        entry["id"]
        for entry in layers
        if is_enabled(entry) and layer_id_of(entry) is not None
    ]


def describe_ids(ids: list[int]) -> str:
    return ", ".join(str(layer_id) for layer_id in ids)


def years_mismatch(layers: list[dict], temporal: bool) -> list[int]:
    """Ids of the layers whose years don't fit a category that is (or isn't)
    temporal."""
    return [
        entry["id"]
        for entry in layers
        if layer_id_of(entry) is not None and not years_fit(entry, temporal)
    ]


def refuse_invalid_fields(
    entry: dict, layer_id: int, needed: tuple[str, ...], action: str
) -> None:
    """400 naming the first field `needed` that is invalid in the entry."""
    refused = [field for field in invalid_index_fields(entry) if field in needed]
    if refused:
        raise HTTPException(
            status_code=400,
            detail=f"Layer {layer_id} can't be {action}: its index field "
            f"'{refused[0]}' is invalid; the operations team must fix it in the index",
        )
