"""Category administration: list, create, edit, enable/disable and delete a country's
layer categories.

Every route acts on the country of the admin session: another country's category
answers 404, like an unknown one. A category without layers can be deleted (never
`deforestation`); it stays in the file as a tombstone, so its id is never reused,
because layers and saved results refer to them by id.

No action may change the meaning of a published layer in place: a category with
published layers can't be disabled nor change its polarity, and one with any layer
can't change `temporal` (its layers' years would stop matching). The admin hides the
layers first. Writes go through `LayerStore.put_category`, which keeps every other
entry of the file as stored, so a rejected entry can be repaired with `PUT` and is
never silently dropped.
"""

import re
import unicodedata
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path

from app.models.categories import LocalizedText, ResultLabels
from app.modules.layers.categories import (
    CATEGORY_ID_PATTERN,
    DEFAULT_CATEGORY_ID,
    layer_id_of,
)
from app.modules.layers.store import CategoriesUnreadable, LayerStore

from .auth import Session, logger, require_admin
from .helpers import (
    CountryCategories,
    country_store,
    describe_ids,
    index_or_500,
    layers_in,
    published_ids,
    read_country_categories,
    years_mismatch,
)
from .models import (
    AdminCategories,
    AdminCategory,
    CategoryCreate,
    CategoryInput,
    EnabledInput,
)

router = APIRouter()

CategoryId = Annotated[str, Path(pattern=CATEGORY_ID_PATTERN)]

CATEGORY_ID_MAX_LENGTH = 50
# Never given to a new category: the built-in one, and `new`, the path of the
# admin's create page (`/admin/categories/new`), which would hide that category's
# edit page (`/admin/categories/{id}`).
RESERVED_CATEGORY_IDS = frozenset({DEFAULT_CATEGORY_ID, "new"})
# The id of a category whose Spanish name has no letter to start one with.
FALLBACK_CATEGORY_ID = "category"


def _slug(name: str) -> str:
    """ "Frontera agrícola" → "frontera_agricola": lowercase ASCII letters, digits and
    underscores, starting with a letter. Empty when the name has no such letter."""
    ascii_name = "".join(
        char
        for char in unicodedata.normalize("NFD", name)
        if not unicodedata.combining(char)
    ).lower()
    slug = re.sub(r"[^a-z0-9]+", "_", ascii_name)
    slug = re.sub(r"^[^a-z]+", "", slug)
    return slug[:CATEGORY_ID_MAX_LENGTH].rstrip("_")


def new_category_id(name_es: str, taken: set[str]) -> str:
    """The id of a new category: the slug of its Spanish name, with `_2`, `_3`...
    when the country already uses (or used) it or it's reserved. It always matches
    `CATEGORY_ID_PATTERN`."""
    base = _slug(name_es) or FALLBACK_CATEGORY_ID
    unavailable = taken | RESERVED_CATEGORY_IDS
    candidate, number = base, 1
    while candidate in unavailable:
        number += 1
        suffix = f"_{number}"
        candidate = base[: CATEGORY_ID_MAX_LENGTH - len(suffix)].rstrip("_") + suffix
    return candidate


def _to_admin_category(category: dict, index: list[dict]) -> AdminCategory:
    layers = layers_in(index, category["id"])
    labels = category["result_labels"]
    return AdminCategory(
        id=category["id"],
        name=LocalizedText(**category["name"]),
        description=LocalizedText(**category["description"]),
        icon=category["icon"],
        color=category["color"],
        polarity=category["polarity"],
        thresholdPercentage=category["threshold_percentage"],
        resultLabels=ResultLabels(
            ok=LocalizedText(**labels["ok"]),
            flagged=LocalizedText(**labels["flagged"]),
        ),
        temporal=category["temporal"],
        enabled=category["enabled"],
        layerCount=len(layers),
        publishedLayerCount=len(published_ids(layers)),
    )


def _to_stored(category_id: str, body: CategoryInput, enabled: bool) -> dict:
    """The category as `categories.json` keeps it (snake_case)."""
    return {
        "id": category_id,
        "name": body.name.model_dump(),
        "description": body.description.model_dump(),
        "icon": body.icon,
        "color": body.color,
        "polarity": body.polarity,
        "threshold_percentage": body.thresholdPercentage,
        "result_labels": body.resultLabels.model_dump(),
        "temporal": body.temporal,
        "enabled": enabled,
    }


def _readable_categories(store: LayerStore) -> CountryCategories:
    categories = read_country_categories(store)
    if not categories.file.readable:
        raise HTTPException(
            status_code=409,
            detail=(
                "The country's categories file can't be read ("
                + "; ".join(categories.file.errors)
                + "): it must be fixed on the share before categories can be edited"
            ),
        )
    return categories


def _put(
    store: LayerStore, category: dict, *, first: bool, keep_enabled: bool = False
) -> dict:
    try:
        return store.put_category(category, first=first, keep_enabled=keep_enabled)
    except CategoriesUnreadable as error:
        # Changed on the share between the read and the write.
        raise HTTPException(
            status_code=409,
            detail=f"{error}: it must be fixed on the share before categories can "
            "be edited",
        ) from error


def _check_adopted_layers(
    category_id: str, layers: list[dict], temporal: bool, action: str
) -> None:
    """A category that comes to exist over layers already pointing at it (a
    repaired rejected entry, or a new category whose id hand-edited layers use)
    gives them a meaning they were never published with. 400 unless they are all
    hidden and their years fit `temporal`; they are then published through
    `PATCH /admin/layers/{id}`, which checks them again."""
    published = published_ids(layers)
    if published:
        raise HTTPException(
            status_code=400,
            detail=f"Category '{category_id}' has published layers "
            f"({describe_ids(published)}): hide them before {action} it",
        )
    mismatched = years_mismatch(layers, temporal)
    if mismatched:
        raise HTTPException(
            status_code=400,
            detail=f"Category '{category_id}' has layers "
            f"({describe_ids(mismatched)}) whose years don't fit "
            f"temporal: {str(temporal).lower()}",
        )


def _admin_categories(index: list[dict], categories: CountryCategories):
    return AdminCategories(
        categories=[
            _to_admin_category(category, index) for category in categories.effective
        ],
        readable=categories.file.readable,
        errors=categories.file.errors,
    )


def _delete(store: LayerStore, category_id: str) -> None:
    try:
        store.delete_category(category_id)
    except CategoriesUnreadable as error:
        # Changed on the share between the read and the write.
        raise HTTPException(
            status_code=409,
            detail=f"{error}: it must be fixed on the share before categories can "
            "be edited",
        ) from error


def _not_found() -> HTTPException:
    return HTTPException(status_code=404, detail="Category not found")


@router.get("", response_model=AdminCategories)
def list_categories(session: Session = Depends(require_admin)):
    """
    Every category of the session's country, enabled or not, with its own threshold
    (null: the global one) and how many layers use it. `readable` and `errors`
    report the problems of the country's categories file: a rejected entry is not
    listed, and its layers show `category_issue` in `GET /admin/layers`.
    """
    store = country_store(session)
    with store.locked():
        index = index_or_500(store)
        categories = read_country_categories(store)
    return _admin_categories(index, categories)


@router.post("", response_model=AdminCategory, status_code=201)
def create_category(body: CategoryCreate, session: Session = Depends(require_admin)):
    """
    Create a category in the session's country, enabled and at the end of the
    list. The API makes its permanent `id` from the Spanish name ("Frontera
    agrícola" → `frontera_agricola`), with `_2`, `_3`... when the country already
    uses (or used, in a rejected or deleted entry) that id; `deforestation` and `new` are never
    given. Layers that already point at the id must be hidden and have years that
    fit `temporal` (400).
    """
    store = country_store(session)
    with store.locked():
        index = index_or_500(store)
        categories = _readable_categories(store)
        taken = (
            {category["id"] for category in categories.file.categories}
            | categories.file.invalid_ids
            | categories.file.deleted_ids
        )
        category_id = new_category_id(body.name.es, taken)
        # Layers may already point at this id (`unknown_category`, by a hand edit).
        _check_adopted_layers(
            category_id, layers_in(index, category_id), body.temporal, "creating"
        )
        category = _to_stored(category_id, body, enabled=True)
        _put(store, category, first=False)
    logger.info("Admin created category %s in %s", category_id, session.country)
    return _to_admin_category(category, index)


@router.put("/{category_id}", response_model=AdminCategory)
def update_category(
    category_id: CategoryId,
    body: CategoryInput,
    session: Session = Depends(require_admin),
):
    """
    Replace a category's editable fields. The id and `enabled` don't change here.
    The polarity can't change while the category has published layers, and
    `temporal` can't change while it has any layer (400). Editing the built-in
    "deforestation" stores it, first in the list. Editing a rejected entry repairs
    it, once its layers are hidden.
    """
    store = country_store(session)
    with store.locked():
        index = index_or_500(store)
        categories = _readable_categories(store)
        current = categories.by_id().get(category_id)
        layers = layers_in(index, category_id)
        published = published_ids(layers)
        if current is None:
            if category_id not in categories.file.invalid_ids:
                raise _not_found()
            # A rejected entry: its polarity and years were never readable.
            _check_adopted_layers(category_id, layers, body.temporal, "repairing")
        else:
            if body.polarity != current["polarity"] and published:
                raise HTTPException(
                    status_code=400,
                    detail=f"Category '{category_id}' has published layers "
                    f"({describe_ids(published)}): hide them before changing its "
                    "polarity",
                )
            nameable = [entry for entry in layers if layer_id_of(entry) is not None]
            if body.temporal != current["temporal"] and nameable:
                raise HTTPException(
                    status_code=400,
                    detail=f"Category '{category_id}' has layers "
                    f"({describe_ids([entry['id'] for entry in nameable])}): "
                    "whether it is temporal can't change",
                )
        # `enabled` changes only through PATCH: a repaired entry keeps its own.
        enabled = current["enabled"] if current is not None else True
        category = _put(
            store,
            _to_stored(category_id, body, enabled=enabled),
            first=categories.is_synthesized(category_id),
            keep_enabled=current is None,
        )
    logger.info("Admin updated category %s in %s", category_id, session.country)
    return _to_admin_category(category, index)


@router.patch("/{category_id}", response_model=AdminCategory)
def set_category_enabled(
    category_id: CategoryId,
    body: EnabledInput,
    session: Session = Depends(require_admin),
):
    """
    Enable or disable a category. A disabled category is left out of
    `GET /categories`, and its layers out of `GET /maps`. A category with published
    layers can't be disabled or enabled (400): hide the layers first, and publish
    them afterwards with `PATCH /admin/layers/{id}`.
    """
    store = country_store(session)
    with store.locked():
        index = index_or_500(store)
        categories = _readable_categories(store)
        if category_id in categories.file.invalid_ids:
            raise HTTPException(
                status_code=400,
                detail=f"Category '{category_id}' is invalid in the categories "
                "file: repair it with PUT first",
            )
        current = categories.by_id().get(category_id)
        if current is None:
            raise _not_found()
        # Either way, the category's layers must be hidden: disabling would hide
        # them behind the admin's back, and enabling would publish them without
        # the checks of `PATCH /admin/layers/{id}` (only a hand edit leaves a
        # disabled category with published layers).
        published = published_ids(layers_in(index, category_id))
        if body.enabled != current["enabled"] and published:
            action = "enabling" if body.enabled else "disabling"
            raise HTTPException(
                status_code=400,
                detail=f"Category '{category_id}' has published layers "
                f"({describe_ids(published)}): hide them before {action} it",
            )
        category = {**current, "enabled": body.enabled}
        if current["enabled"] != body.enabled:
            _put(store, category, first=categories.is_synthesized(category_id))
            logger.info(
                "Admin %s category %s in %s",
                "enabled" if body.enabled else "disabled",
                category_id,
                session.country,
            )
    return _to_admin_category(category, index)


@router.delete("/{category_id}", response_model=AdminCategories)
def delete_category(category_id: CategoryId, session: Session = Depends(require_admin)):
    """
    Delete a category of the session's country and return the country's list. The
    category stays in the file as a tombstone: its id is never given again. Refused
    (400) for `deforestation` and for a rejected entry (repair it with `PUT` first),
    and while the category has layers, hidden or not (409, naming them: move or
    delete them first).
    """
    if category_id == DEFAULT_CATEGORY_ID:
        raise HTTPException(
            status_code=400, detail="The 'deforestation' category can't be deleted"
        )
    store = country_store(session)
    with store.locked():
        index = index_or_500(store)
        categories = _readable_categories(store)
        if category_id in categories.file.invalid_ids:
            raise HTTPException(
                status_code=400,
                detail=f"Category '{category_id}' is invalid in the categories "
                "file: repair it with PUT first",
            )
        if category_id not in categories.by_id():
            raise _not_found()
        layers = layers_in(index, category_id)
        if layers:
            raise HTTPException(
                status_code=409,
                detail=f"Category '{category_id}' has layers "
                f"({describe_ids([entry['id'] for entry in layers])}): move or "
                "delete them before deleting it",
            )
        _delete(store, category_id)
        categories = read_country_categories(store)
    logger.info("Admin deleted category %s in %s", category_id, session.country)
    return _admin_categories(index, categories)
