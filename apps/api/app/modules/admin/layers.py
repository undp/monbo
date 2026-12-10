"""Layer administration: list, create, edit, enable/disable and delete layers.

Every route acts on the country of the admin session: another country's layer
answers 404, like an unknown one. Ids are numbered within each country. A hidden
layer can be deleted, which leaves a tombstone in the index, but ids are never reused,
because saved analyses and reports refer to layers by id. Rasters are uploaded
separately (raster ingestion).

Each layer belongs to a category of its country, which decides whether it has years.
A layer is only created in, moved to or published in an enabled category that
resolves, and a published layer never changes category: its results would change
meaning in place (see `categories.py`).
"""

import re
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from rasterio import open as rasterio_open
from rasterio.errors import RasterioIOError

from app.modules.layers.categories import (
    LayerIssue,
    index_fields_problem,
    is_tombstone,
    layer_id_of,
    stored_year,
    years_fit,
)
from app.modules.layers.processing import (
    IngestionError,
    check_pixel_size,
    raster_pixel_size_range_m,
)
from app.modules.layers.store import (
    SUPPORTED_LANGUAGES,
    LayerStore,
    is_enabled,
    is_safe_filename,
)

from .auth import Session, logger, require_admin
from .helpers import (
    CountryCategories,
    country_store,
    index_or_500,
    read_country_categories,
    refuse_invalid_fields,
)
from .ingestion import layer_upload_in_progress, raster_stem
from .models import AdminLayer, EnabledInput, LayerInput, StoredAttributes

router = APIRouter()

PUT_NEEDS = ("attributes_filename", "considerations_filename", "raster_filename")


def _position(index: list[dict], layer_id: int) -> int:
    deleted_ids = {layer_id_of(entry) for entry in index if is_tombstone(entry)}
    if layer_id not in deleted_ids:
        for position, entry in enumerate(index):
            if not is_tombstone(entry) and layer_id_of(entry) == layer_id:
                return position
    raise HTTPException(status_code=404, detail="Layer not found")


def _entries_or_500(store: LayerStore) -> list[dict]:
    """Every stored entry, tombstones included: what a writer starts from."""
    entries = store.read_index_entries()
    if entries is None:
        raise HTTPException(status_code=500, detail="Failed to read map data")
    return entries


def _to_admin_layer(
    store: LayerStore, entry: dict, categories: CountryCategories
) -> AdminLayer:
    fields_problem = index_fields_problem(entry)
    attributes_filename = entry.get("attributes_filename")
    considerations_filename = entry.get("considerations_filename")
    attributes = {}
    considerations = {}
    for language in SUPPORTED_LANGUAGES:
        stored = (
            store.read_attributes(attributes_filename, language)
            if isinstance(attributes_filename, str)
            else None
        )
        attributes[language] = (
            StoredAttributes.model_validate(stored) if stored else None
        )
        considerations[language] = (
            store.read_considerations(considerations_filename, language)
            if isinstance(considerations_filename, str)
            else None
        )
    category, issue = categories.resolve(entry["category_id"])
    raster_filename = entry.get("raster_filename")
    if not isinstance(raster_filename, str):
        raster_filename = None
    has_raster = store.has_raster(raster_filename)
    layer_issue: LayerIssue | None = None
    if fields_problem is not None:
        layer_issue = "invalid_fields"
    elif category is not None and not years_fit(entry, category["temporal"]):
        layer_issue = "years_mismatch"
    elif not has_raster:
        layer_issue = "missing_raster"
    return AdminLayer(
        id=entry["id"],
        category_id=str(entry["category_id"]),
        category_issue=issue,
        category_enabled=bool(category and category["enabled"]),
        layer_issue=layer_issue,
        pixel_size=_shown_field(entry, "pixel_size"),
        baseline=_shown_year(entry.get("baseline")),
        compared_against=_shown_year(entry.get("compared_against")),
        period_start=_shown_field(entry, "period_start"),
        period_end=_shown_field(entry, "period_end"),
        dataset_version=_shown_field(entry, "dataset_version"),
        dataset_release_date=_shown_field(entry, "dataset_release_date"),
        references=_shown_field(entry, "references") or [],
        enabled=is_enabled(entry),
        version=_shown_field(entry, "version"),
        raster_filename=raster_filename,
        has_raster=has_raster,
        attributes=attributes,
        considerations=considerations,
    )


def _apply_input(store: LayerStore, entry: dict, body: LayerInput) -> None:
    """Write the metadata files, then update the editable index fields in `entry`."""
    for language in SUPPORTED_LANGUAGES:
        attributes = getattr(body.attributes, language)
        store.write_attributes(
            entry["attributes_filename"],
            language,
            attributes.model_dump(exclude_none=True),
        )
        store.write_considerations(
            entry["considerations_filename"],
            language,
            getattr(body.considerations, language),
        )
    pixel_size = body.pixel_size
    entry.update(
        {
            "category_id": body.category_id,
            "pixel_size": int(pixel_size) if pixel_size.is_integer() else pixel_size,
            # Years are stored as strings, like the rest of the index. Both keys are
            # always written, null for a layer without years: releases before
            # categories read them unconditionally.
            "baseline": _year(body.baseline),
            "compared_against": _year(body.compared_against),
            "period_start": body.period_start,
            "period_end": body.period_end,
            "dataset_version": body.dataset_version,
            "dataset_release_date": body.dataset_release_date,
            "references": body.references,
        }
    )


def _shown_year(value: object) -> int | None:
    """A stored year for the admin; null when the index holds something that isn't
    a valid year (a hand edit), which `layer_issue` then reports as
    `years_mismatch` instead of failing the whole listing."""
    try:
        return stored_year(value)
    except ValueError:
        return None


def _shown_field(entry: dict, field: str) -> Any:
    """An index field for the admin; null when its value has the wrong type (a hand
    edit), which `layer_issue` then reports as `invalid_fields`. The other fields of
    the probe are valid stand-ins, so only `field` can make it fail."""
    probe = {
        "id": 0,
        "version": 1,
        "pixel_size": 1,
        "attributes_filename": "",
        "considerations_filename": "",
        field: entry.get(field),
    }
    return entry.get(field) if index_fields_problem(probe) is None else None


def _year(year: int | None) -> str | None:
    return None if year is None else str(year)


_CATEGORY_ISSUES = {
    "unknown_category": "doesn't exist in {country}",
    "invalid_category": "is invalid in {country}'s categories file",
    "unreadable_categories": "can't be read: {country}'s categories file is broken",
}


def _check_category(
    categories: CountryCategories,
    body: LayerInput,
    country: str,
    current: dict | None = None,
) -> None:
    """400 unless `body` may put the layer (`current`, None when new) in its category:
    one that resolves and is enabled (a layer may keep its current, disabled one), not
    a move of a published layer, and with years exactly when the category is
    temporal. Checked before anything is written."""
    category_id = body.category_id
    moved = current is None or current["category_id"] != category_id
    if current is not None and moved and is_enabled(current):
        raise HTTPException(
            status_code=400,
            detail=f"Layer {current['id']} is published: hide it before moving it "
            "to another category",
        )
    category, issue = categories.resolve(category_id)
    if category is None:
        reason = _CATEGORY_ISSUES[issue or "unknown_category"]
        raise HTTPException(
            status_code=400,
            detail=f"Category '{category_id}' {reason.format(country=country)}",
        )
    if moved and not category["enabled"]:
        raise HTTPException(
            status_code=400, detail=f"Category '{category_id}' is disabled"
        )
    if category["temporal"] and body.baseline is None:
        raise HTTPException(
            status_code=400,
            detail=f"Category '{category_id}' is temporal: baseline and "
            "compared_against are required",
        )
    if not category["temporal"] and body.baseline is not None:
        raise HTTPException(
            status_code=400,
            detail=f"Category '{category_id}' is not temporal: baseline and "
            "compared_against must be null",
        )


def _check_existing_raster_pixel_size(
    store: LayerStore, entry: dict, pixel_size: float
) -> None:
    filename = entry.get("raster_filename")
    if not filename or not store.has_raster(filename):
        return
    try:
        with rasterio_open(store.raster_path(filename), driver="GTiff") as raster:
            check_pixel_size(pixel_size, raster_pixel_size_range_m(raster))
    except IngestionError as error:
        raise HTTPException(status_code=409, detail=error.as_issue()) from error
    except RasterioIOError as error:
        raise HTTPException(
            status_code=409, detail="Layer raster is unreadable"
        ) from error


@router.get("", response_model=list[AdminLayer])
def list_layers(session: Session = Depends(require_admin)):
    """Every layer of the session's country, enabled or not, with its metadata in
    every language."""
    return _admin_layers(country_store(session), session.country)


def _admin_layers(store: LayerStore, country: str) -> list[AdminLayer]:
    index = index_or_500(store)
    categories = read_country_categories(store)
    addressable = [entry for entry in index if index_fields_problem(entry) != "id"]
    if len(addressable) < len(index):
        logger.error(
            "%s layer(s) of %s are left out of the admin listing: their index "
            "field 'id' is invalid",
            len(index) - len(addressable),
            country,
        )
    return [_to_admin_layer(store, entry, categories) for entry in addressable]


def _free_metadata_stem(store: LayerStore, index: list[dict], layer_id: int) -> str:
    """`layer-<id>`, or `layer-<id>-<n>` when another layer already uses that name
    (e.g. a layer the per-country migration renumbered keeps its old `layer-<old
    id>` files) or a file with it is left on disk: never overwrite another layer's
    metadata."""
    used = {
        Path(entry[key]).stem
        for entry in index
        for key in ("attributes_filename", "considerations_filename")
        if isinstance(entry.get(key), str)
    }

    def taken(stem: str) -> bool:
        if stem in used:
            return True
        for language in SUPPORTED_LANGUAGES:
            for path in (
                store.attributes_path(f"{stem}.json", language),
                store.considerations_path(f"{stem}.md", language),
            ):
                if path is not None and path.exists():
                    return True
        return False

    stem, suffix = f"layer-{layer_id}", 2
    while taken(stem):
        stem, suffix = f"layer-{layer_id}-{suffix}", suffix + 1
    return stem


@router.post("", response_model=AdminLayer, status_code=201)
def create_layer(body: LayerInput, session: Session = Depends(require_admin)):
    """
    Create a layer in the session's country. It starts disabled and without a
    raster; upload one and then enable the layer to publish it. Its id is one more
    than the highest id in the country (disabled and deleted layers included), so ids
    are never reused.
    """
    store = country_store(session)
    with store.locked():
        index = _entries_or_500(store)
        categories = read_country_categories(store)
        _check_category(categories, body, session.country)
        unaddressable = [
            (position, entry)
            for position, entry in enumerate(index)
            if not is_tombstone(entry) and layer_id_of(entry) is None
        ]
        if unaddressable:
            position, entry = unaddressable[0]
            shown = repr(entry["id"]) if "id" in entry else "missing"
            raise HTTPException(
                status_code=400,
                detail=f"Can't create a layer in {session.country}: the index entry "
                f"at position {position} has an invalid 'id' ({shown}); fix it in "
                "the index first",
            )
        stored_ids = [
            stored_id
            for stored_id in (layer_id_of(entry) for entry in index)
            if stored_id is not None
        ]
        layer_id = max(stored_ids, default=-1) + 1
        stem = _free_metadata_stem(store, index, layer_id)
        entry = {
            "id": layer_id,
            "raster_filename": None,
            "attributes_filename": f"{stem}.json",
            "considerations_filename": f"{stem}.md",
            "enabled": False,
            # No raster yet: the first upload makes it version 1 (`layer-<id>-v1.tif`).
            "version": 0,
        }
        # Metadata first: the index never points at files that don't exist yet.
        _apply_input(store, entry, body)
        store.write_index([*index, entry])
    logger.info("Admin created layer %s in %s", layer_id, session.country)
    return _to_admin_layer(store, entry, categories)


@router.put("/{layer_id}", response_model=AdminLayer)
def update_layer(
    layer_id: int, body: LayerInput, session: Session = Depends(require_admin)
):
    """
    Replace a layer's editable fields and its metadata in every language. The id,
    raster, version, enabled state and country are not changed here.
    """
    store = country_store(session)
    # Checked before taking the store lock: it may open the raster over the share,
    # and every tile and image request waits on that lock.
    current = index_or_500(store)
    checked = current[_position(current, layer_id)]
    refuse_invalid_fields(checked, layer_id, PUT_NEEDS, "edited")
    if body.pixel_size != checked.get("pixel_size"):
        _check_existing_raster_pixel_size(store, checked, body.pixel_size)
    with store.locked():
        index = _entries_or_500(store)
        position = _position(index, layer_id)
        refuse_invalid_fields(index[position], layer_id, PUT_NEEDS, "edited")
        categories = read_country_categories(store)
        _check_category(categories, body, session.country, index[position])
        # A new raster was activated meanwhile: check against that one instead.
        if body.pixel_size != index[position].get("pixel_size") and index[position].get(
            "raster_filename"
        ) != checked.get("raster_filename"):
            _check_existing_raster_pixel_size(store, index[position], body.pixel_size)
        _apply_input(store, index[position], body)
        store.write_index(index)
        entry = index[position]
    logger.info("Admin updated layer %s in %s", layer_id, session.country)
    return _to_admin_layer(store, entry, categories)


@router.patch("/{layer_id}", response_model=AdminLayer)
def set_layer_enabled(
    layer_id: int, body: EnabledInput, session: Session = Depends(require_admin)
):
    """
    Publish (enable) or hide (disable) a layer. A hidden layer disappears from the
    public listing but still resolves by id for analyses and tiles. A layer can
    only be enabled once it has a raster (409), and while its category resolves, is
    enabled and fits its years, and its index fields have valid types (400).
    """
    store = country_store(session)
    with store.locked():
        index = _entries_or_500(store)
        position = _position(index, layer_id)
        entry = index[position]
        categories = read_country_categories(store)
        fields_problem = index_fields_problem(entry)
        if body.enabled and fields_problem is not None:
            raise HTTPException(
                status_code=400,
                detail=f"Layer {layer_id} can't be published: its index field "
                f"'{fields_problem}' is invalid",
            )
        if body.enabled and not store.has_raster(entry.get("raster_filename")):
            raise HTTPException(
                status_code=409, detail="Upload a raster before enabling the layer"
            )
        if body.enabled and not is_enabled(entry):
            category, issue = categories.resolve(entry["category_id"])
            if category is None or not category["enabled"]:
                reason = (
                    "is disabled"
                    if category is not None
                    else _CATEGORY_ISSUES[issue or "unknown_category"].format(
                        country=session.country
                    )
                )
                raise HTTPException(
                    status_code=400,
                    detail=f"Layer {layer_id} can't be published: its category "
                    f"'{entry['category_id']}' {reason}",
                )
            # Also covers layers whose category was repaired or edited by hand.
            if not years_fit(entry, category["temporal"]):
                raise HTTPException(
                    status_code=400,
                    detail=f"Layer {layer_id} can't be published: its years don't "
                    f"fit category '{entry['category_id']}' (edit the layer first)",
                )
        # A hand-edited non-boolean (`"false"`) is rewritten as a boolean.
        if entry["enabled"] is not body.enabled:
            entry["enabled"] = body.enabled
            store.write_index(index)
            logger.info(
                "Admin %s layer %s in %s",
                "enabled" if body.enabled else "disabled",
                layer_id,
                session.country,
            )
    return _to_admin_layer(store, entry, categories)


def _is_safe_name(name: object) -> bool:
    return isinstance(name, str) and is_safe_filename(name)


def _stem_of(entry: dict) -> str | None:
    """The raster stem of an entry; None when its `raster_filename` is not a bare
    file name (a hand edit), so nothing is swept on its behalf."""
    filename = entry.get("raster_filename")
    if filename is None:
        return f"layer-{entry.get('id')}"
    if not _is_safe_name(filename):
        return None
    return raster_stem(entry)


def _layer_files(store: LayerStore, entry: dict, others: list[dict]) -> list[Path]:
    """The files a layer owns: every raster version of its stem (only its own
    `raster_filename` when another layer shares the stem), and its metadata, minus
    anything another layer of the country names."""
    named_elsewhere = {
        other[key]
        for other in others
        for key in ("raster_filename", "attributes_filename", "considerations_filename")
        if isinstance(other.get(key), str)
    }
    other_stems = {_stem_of(other) for other in others}
    rasters = set()
    if _is_safe_name(entry.get("raster_filename")):
        rasters.add(entry["raster_filename"])
    stem = _stem_of(entry)
    if stem is not None and stem not in other_stems and store.rasters_dir.is_dir():
        versions = re.compile(rf"^{re.escape(stem)}-v\d+\.tif$")
        rasters.update(
            path.name
            for path in store.rasters_dir.iterdir()
            if versions.match(path.name)
        )
    paths = [store.raster_path(name) for name in sorted(rasters - named_elsewhere)]
    for key, locate in (
        ("attributes_filename", store.attributes_path),
        ("considerations_filename", store.considerations_path),
    ):
        name = entry.get(key)
        if isinstance(name, str) and name not in named_elsewhere:
            for language in SUPPORTED_LANGUAGES:
                path = locate(name, language)
                if path is not None:
                    paths.append(path)
    return paths


@router.delete("/{layer_id}", response_model=list[AdminLayer])
def delete_layer(layer_id: int, session: Session = Depends(require_admin)):
    """
    Delete a hidden layer of the session's country, with its rasters and metadata,
    and answer with the country's layers. Its index entry becomes the tombstone
    `{"id": <id>, "deleted": true}`, so the id is never reused. 409 while the layer
    is published or a raster is being uploaded for it. A file that can't be removed
    is logged and left behind: the layer is deleted all the same.
    """
    store = country_store(session)
    with store.locked():
        entries = _entries_or_500(store)
        position = _position(entries, layer_id)
        entry = entries[position]
        if is_enabled(entry):
            raise HTTPException(
                status_code=409,
                detail=f"Layer {layer_id} is published: hide it before deleting it",
            )
        if layer_upload_in_progress(session.country, layer_id):
            raise HTTPException(
                status_code=409,
                detail=f"A raster is being uploaded for layer {layer_id}; wait for "
                "it to end",
            )
        others = [
            other
            for index, other in enumerate(entries)
            if index != position and not is_tombstone(other)
        ]
        files = _layer_files(store, entry, others)
        entries[position] = {"id": layer_id, "deleted": True}
        store.write_index(entries)
        left_behind = []
        for path in files:
            try:
                path.unlink(missing_ok=True)
            except OSError:
                left_behind.append(path.name)
    if left_behind:
        logger.error(
            "Layer %s of %s was deleted, but these files are left on the share: %s",
            layer_id,
            session.country,
            ", ".join(left_behind),
        )
    logger.info("Admin deleted layer %s in %s", layer_id, session.country)
    return _admin_layers(store, session.country)
