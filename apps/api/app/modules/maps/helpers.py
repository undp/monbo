from fastapi import HTTPException

from app.config import env
from app.models.categories import LayerCategory, LocalizedText, ResultLabels
from app.models.fields import (
    BuiltinUploadField,
    CoreUploadField,
    CustomUploadField,
    UploadField,
)
from app.modules.layers.store import get_layers_root, is_layer


def get_all_maps() -> list[dict]:
    """
    Retrieve every layer of every country, enabled or not.

    Each entry is the raw index object (`id`, `raster_filename`,
    `attributes_filename`, `considerations_filename`, `pixel_size`, `baseline`,
    `compared_against`, `references`) plus:
    - `enabled` and `version`, which default to `True` and `1` for entries that
      predate them;
    - `country`: the layer's country, or None in the legacy flat layout;
    - `available_countries_codes`: `[country]`, or the layer's own list in the
      flat layout.
    - `category_id`: the layer's category (`deforestation` when the entry has
      none), and `category_issue` / `category_enabled`: whether that category
      resolves and is enabled (see `LayersRoot._with_categories`).
    - `layer_issue`: `years_mismatch` when the layer's years don't fit its
      category.
    Callers that list layers publicly must filter with `LayersRoot.is_public`
    (enabled, category resolves and is enabled, years fit, raster on disk);
    analysis, tiles and image generation resolve layers by id regardless of it.
    Returns:
        list[dict]: The layers.
    Raises:
        HTTPException: 500 if the index cannot be read.
    """
    maps = get_layers_root().layers()
    if maps is None:
        raise HTTPException(status_code=500, detail="Failed to read map data")

    return maps


def get_country_maps(country: str | None) -> list[dict]:
    """
    The layers an analysis, a tile or an image of `country` can use, enabled or
    not, shaped like `get_all_maps`. In the per-country layout only that country's
    index is read: tiles don't pay for every country, and another country's
    unreadable index doesn't break this one. In the flat layout (or without a
    country), every layer.
    Raises:
        HTTPException: 500 if the index cannot be read.
    """
    root = get_layers_root()
    if country is None or not root.is_per_country():
        return get_all_maps()
    maps = root.country_layers(country)
    if maps is None:
        raise HTTPException(status_code=500, detail="Failed to read map data")
    return maps


def require_country(country: str | None) -> None:
    """Ids are numbered within each country in the per-country layout, so a layer
    can only be found with its country (the flat layout's ids are global)."""
    if country is None and get_layers_root().is_per_country():
        raise HTTPException(status_code=422, detail="country is required")


def get_map_by_id(mapId: int, country: str | None = None) -> dict | None:
    """
    Retrieve a layer by its country and id, enabled or not.
    Args:
        mapId (int): The layer's id within its country.
        country (str, optional): ISO 3166-1 alpha-2 code. Required in the
            per-country layout; in the flat layout, the layer must list it.
    Returns:
        dict | None: The layer (as in `get_all_maps`), or None if there is none.
    Raises:
        HTTPException: 422 if the country is required and missing, 500 if the
            index cannot be read.
    """
    require_country(country)
    return next(
        (map for map in get_country_maps(country) if is_layer(map, country, mapId)),
        None,
    )


def to_public_category(category: dict) -> LayerCategory:
    """A stored category (snake_case) as `GET /categories` returns it, with the
    threshold resolved: the category's own, or the global one."""
    threshold = category["threshold_percentage"]
    labels = category["result_labels"]
    return LayerCategory(
        id=category["id"],
        name=LocalizedText(**category["name"]),
        description=LocalizedText(**category["description"]),
        icon=category["icon"],
        color=category["color"],
        polarity=category["polarity"],
        thresholdPercentage=(
            env.DEFORESTATION_THRESHOLD_PERCENTAGE if threshold is None else threshold
        ),
        resultLabels=ResultLabels(
            ok=LocalizedText(**labels["ok"]),
            flagged=LocalizedText(**labels["flagged"]),
        ),
        temporal=category["temporal"],
    )


def to_public_field(field: dict) -> UploadField:
    """An effective upload field (snake_case) as `GET /fields` returns it."""
    common = {
        "id": field["id"],
        "label": LocalizedText(**field["label"]),
        "enabled": field["enabled"],
        "required": field["required"],
        "inReport": field["in_report"],
        "eudr": field["eudr"],
    }
    if field["kind"] == "core":
        return CoreUploadField(**common)
    if field["kind"] == "builtin":
        return BuiltinUploadField(**common)
    example = field["example"]
    return CustomUploadField(
        **common,
        type=field["type"],
        example=None if example is None else LocalizedText(**example),
    )
