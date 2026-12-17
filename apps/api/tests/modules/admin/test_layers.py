import json
import logging
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import pytest
import rasterio
from fastapi.testclient import TestClient
from rasterio.transform import from_origin

from app.main import create_app
from app.modules.admin import ingestion
from app.modules.admin import layers as layers_module
from app.modules.admin.auth import Session
from app.modules.admin.ingestion import ingestion_slot
from app.modules.admin.layers import create_layer
from app.modules.admin.models import LayerInput
from app.modules.layers import store as store_module
from tests.modules.admin.support import (
    COUNTRY_PASSKEYS,
    bearer,
    login,
    write_categories,
)
from tests.modules.layers.test_categories import category as stored_category

GFW = {
    "id": 0,
    "raster_filename": "gfw.tif",
    "attributes_filename": "gfw.json",
    "considerations_filename": "gfw.md",
    "pixel_size": 30,
    "baseline": "2020",
    "compared_against": "2023",
    "references": ["https://glad.earthengine.app/view/global-forest-change"],
}
HIDDEN = {
    **GFW,
    "id": 5,
    "raster_filename": "hidden-v2.tif",
    "attributes_filename": "hidden.json",
    "considerations_filename": "hidden.md",
    "enabled": False,
    "version": 2,
}


# Ecuador's own layers: a CO admin must never see or change them.
MAATE = {
    **GFW,
    "id": 2,
    "raster_filename": "ecuador.tif",
    "attributes_filename": "ecuador.json",
    "considerations_filename": "ecuador.md",
}


@pytest.fixture
def layers(colombia, country_root):
    colombia.write_index([GFW, HIDDEN])
    for language, name in (("en", "Global Forest Watch"), ("es", "GFW es")):
        colombia.write_attributes(
            language, "gfw.json", {"name": name, "alias": "GFW 2020-2023"}
        )
        colombia.write_considerations(language, "gfw.md", f"notes {language}")
    colombia.write_raster("gfw.tif")
    colombia.write_raster("hidden-v2.tif")
    ecuador = country_root.country("EC")
    ecuador.write_index([MAATE])
    ecuador.write_considerations("es", "ecuador.md", "notas de Ecuador")
    ecuador.write_raster("ecuador.tif")
    return colombia


def ecuador_headers(client):
    return bearer(login(client, passkey=COUNTRY_PASSKEYS["EC"]).json()["token"])


def layer_body(**overrides):
    body = {
        "category_id": "deforestation",
        "pixel_size": 30,
        "baseline": 2020,
        "compared_against": 2024,
        "references": ["https://example.org/layer"],
        "attributes": {
            "en": {"name": "New layer", "alias": "NEW", "source": "Test"},
            "es": {"name": "Capa nueva", "alias": "NUEVA"},
        },
        "considerations": {"en": "## Notes", "es": "## Notas"},
    }
    body.update(overrides)
    return body


def index_ids(country):
    return [entry["id"] for entry in json.loads(country.store.index_path.read_text())]


# --- Access ----------------------------------------------------------------------


@pytest.mark.parametrize(
    "method, path, body",
    [
        ("get", "/admin/layers", None),
        ("post", "/admin/layers", layer_body()),
        ("put", "/admin/layers/0", layer_body()),
        ("patch", "/admin/layers/0", {"enabled": False}),
        ("delete", "/admin/layers/5", None),
    ],
)
def test_layer_routes_require_an_admin_session(layers, client, method, path, body):
    kwargs = {"json": body} if body is not None else {}

    assert getattr(client, method)(path, **kwargs).status_code == 401


# --- List ------------------------------------------------------------------------


def test_list_includes_disabled_layers_and_every_language(
    layers, client, admin_headers
):
    response = client.get("/admin/layers", headers=admin_headers)

    assert response.status_code == 200
    by_id = {layer["id"]: layer for layer in response.json()}
    assert set(by_id) == {0, 5}
    gfw = by_id[0]
    assert gfw["enabled"] is True
    assert gfw["has_raster"] is True
    assert gfw["baseline"] == 2020
    assert gfw["attributes"]["en"]["name"] == "Global Forest Watch"
    assert gfw["attributes"]["es"]["name"] == "GFW es"
    assert gfw["considerations"] == {"en": "notes en", "es": "notes es"}
    hidden = by_id[5]
    assert hidden["enabled"] is False
    assert hidden["version"] == 2
    # Its metadata files don't exist in this fixture.
    assert hidden["attributes"] == {"en": None, "es": None}


def test_list_only_has_the_session_country(layers, client, admin_headers):
    colombia = client.get("/admin/layers", headers=admin_headers).json()
    ecuador = client.get("/admin/layers", headers=ecuador_headers(client)).json()

    assert {layer["id"] for layer in colombia} == {0, 5}
    assert {layer["id"] for layer in ecuador} == {2}
    assert "available_countries_codes" not in colombia[0]


# --- Create ----------------------------------------------------------------------


def test_create_assigns_the_next_id_and_starts_disabled(layers, client, admin_headers):
    response = client.post("/admin/layers", json=layer_body(), headers=admin_headers)

    assert response.status_code == 201
    layer = response.json()
    assert layer["id"] == 6
    assert layer["enabled"] is False
    assert layer["version"] == 0  # the first raster makes it 1
    assert layer["raster_filename"] is None
    assert layer["has_raster"] is False
    assert layer["attributes"]["es"]["alias"] == "NUEVA"
    assert layer["considerations"] == {"en": "## Notes", "es": "## Notas"}

    root = layers.root / "metadata"
    stored = json.loads((root / "attributes" / "en" / "layer-6.json").read_text())
    assert stored == {"name": "New layer", "alias": "NEW", "source": "Test"}
    assert (root / "considerations" / "es" / "layer-6.md").read_text() == "## Notas\n"
    entry = json.loads(layers.store.index_path.read_text())[-1]
    assert entry["baseline"] == "2020"  # stored like the existing entries
    assert entry["pixel_size"] == 30
    assert "available_countries_codes" not in entry

    public = TestClient(create_app()).get("/maps").json()
    assert 6 not in [layer["id"] for layer in public]


def test_a_new_layer_never_takes_another_layers_metadata(layers, client, admin_headers):
    """A layer renumbered by the per-country migration keeps its old files: here
    CO/3 still uses layer-8.*. Creating layers up to id 8 must not overwrite them."""
    index = json.loads(layers.store.index_path.read_text())
    renumbered = {
        **GFW,
        "id": 3,
        "attributes_filename": "layer-8.json",
        "considerations_filename": "layer-8.md",
    }
    layers.write_index([*index, renumbered])
    layers.write_attributes("es", "layer-8.json", {"name": "Migrada", "alias": "M"})
    layers.write_considerations("es", "layer-8.md", "notas de la migrada")

    created = [
        client.post("/admin/layers", json=layer_body(), headers=admin_headers).json()
        for _ in range(3)
    ]

    assert [layer["id"] for layer in created] == [6, 7, 8]
    newest = json.loads(layers.store.index_path.read_text())[-1]
    assert newest["attributes_filename"] == "layer-8-2.json"
    root = layers.root / "metadata"
    migrated = json.loads((root / "attributes" / "es" / "layer-8.json").read_text())
    assert migrated["name"] == "Migrada"
    assert (root / "considerations" / "es" / "layer-8.md").read_text().strip() == (
        "notas de la migrada"
    )


def test_ids_are_numbered_within_the_country(
    layers, country_root, client, admin_headers
):
    # Ecuador's ids don't matter to Colombia's.
    country_root.country("EC").write_index(
        [MAATE, {**MAATE, "id": 12, "enabled": False}]
    )

    colombia = client.post("/admin/layers", json=layer_body(), headers=admin_headers)
    ecuador = client.post(
        "/admin/layers", json=layer_body(), headers=ecuador_headers(client)
    )

    assert colombia.json()["id"] == 6
    assert ecuador.json()["id"] == 13
    assert index_ids(layers) == [0, 5, 6]


@pytest.mark.parametrize(
    "overrides",
    [
        {"baseline": 2023, "compared_against": 2020},
        {"pixel_size": 0},
        # A layer belongs to the session's country: no countries field.
        {"available_countries_codes": ["CO"]},
        {"references": ["ftp://example.org/layer"]},
        {"attributes": {"en": {"name": "Only en", "alias": "EN"}}},
        {
            "attributes": {
                "en": {"name": "New", "alias": "NEW"},
                "es": {"name": "Nueva", "alias": ""},
            }
        },
        {
            "attributes": {
                "en": {"name": "New layer", "alias": "NEW"},
                "es": {"name": "Capa nueva", "alias": "NUEVA 2021-2023"},
            }
        },
        {
            "attributes": {
                "en": {
                    "name": "New layer",
                    "alias": "NEW",
                    "contentDate": "2026",
                },
                "es": {"name": "Capa nueva", "alias": "NUEVA"},
            }
        },
        {
            "attributes": {
                "en": {
                    "name": "New layer",
                    "alias": "NEW",
                    "publishDate": "2024",
                },
                "es": {"name": "Capa nueva", "alias": "NUEVA"},
            }
        },
        {"enabled": True},  # not settable here
        {"category_id": None},
        {"category_id": "Protected Areas"},
        {"compared_against": None},  # years go together
        {"baseline": None},
        {"period_end": "2023-02-30"},
        {"dataset_release_date": "2024/04/04"},
        {"period_start": "2024-01-01", "period_end": "2023-12-31"},
        {"dataset_version": "v" * 101},
    ],
)
def test_invalid_layers_are_rejected_and_nothing_is_written(
    layers, client, admin_headers, overrides
):
    before = layers.store.index_path.read_bytes()

    response = client.post(
        "/admin/layers", json=layer_body(**overrides), headers=admin_headers
    )

    assert response.status_code == 422
    assert layers.store.index_path.read_bytes() == before
    assert not list(layers.root.rglob("layer-*"))


def test_the_alias_year_refusal_says_why(layers, client, admin_headers):
    body = layer_body()
    body["attributes"]["es"]["alias"] = " GFW 2023 "

    response = client.post("/admin/layers", json=body, headers=admin_headers)

    assert response.status_code == 422
    assert (
        "alias must not contain a year: the years come from the period" in response.text
    )


def test_an_acronym_with_digits_that_arent_a_year_is_accepted(
    layers, client, admin_headers
):
    body = layer_body()
    body["attributes"]["en"]["alias"] = "Sentinel-2"
    body["attributes"]["es"]["alias"] = "MapBiomas C9"

    response = client.post("/admin/layers", json=body, headers=admin_headers)

    assert response.status_code == 201


def test_the_listing_drops_only_content_date_and_publish_date(
    layers, client, admin_headers
):
    layers.write_attributes(
        "es",
        "gfw.json",
        {
            "name": "GFW es",
            "alias": "GFW",
            "contentDate": "2026",
            "resolution": "30 x 30 metros",
            "publishDate": "2024",
        },
    )

    gfw = next(
        layer
        for layer in client.get("/admin/layers", headers=admin_headers).json()
        if layer["id"] == 0
    )

    assert set(gfw["attributes"]["es"]) == {
        "name",
        "alias",
        "coverage",
        "source",
        "resolution",
        "updateFrequency",
    }
    assert gfw["attributes"]["es"]["resolution"] == "30 x 30 metros"


def test_the_resolution_text_round_trips_through_create_and_the_listing(
    layers, client, admin_headers
):
    body = layer_body()
    body["attributes"]["en"]["resolution"] = "30 x 30 meters"
    body["attributes"]["es"]["resolution"] = "30 x 30 metros"

    created = client.post("/admin/layers", json=body, headers=admin_headers)

    assert created.status_code == 201
    stored = json.loads(
        (layers.root / "metadata" / "attributes" / "es" / "layer-6.json").read_text()
    )
    assert stored["resolution"] == "30 x 30 metros"
    listed = next(
        layer
        for layer in client.get("/admin/layers", headers=admin_headers).json()
        if layer["id"] == created.json()["id"]
    )
    assert listed["attributes"]["en"]["resolution"] == "30 x 30 meters"
    assert listed["attributes"]["es"]["resolution"] == "30 x 30 metros"


def test_concurrent_creates_get_distinct_ids(layers):
    body = LayerInput.model_validate(layer_body())
    session = Session(0, 0, "CO", "0" * 16)

    with ThreadPoolExecutor(max_workers=8) as pool:
        created = list(pool.map(lambda _: create_layer(body, session).id, range(8)))

    assert sorted(created) == list(range(6, 14))
    assert index_ids(layers) == [0, 5, *range(6, 14)]


# --- Edit ------------------------------------------------------------------------


def test_edit_updates_metadata_in_place(layers, client, admin_headers):
    body = layer_body(
        baseline=2021,
        attributes={
            "en": {"name": "Global Forest Watch", "alias": "GFW"},
            "es": {"name": "Global Forest Watch", "alias": "GFW"},
        },
        considerations={"en": "new en notes", "es": "nuevas notas"},
    )

    response = client.put("/admin/layers/0", json=body, headers=admin_headers)

    assert response.status_code == 200
    layer = response.json()
    assert layer["baseline"] == 2021
    # Written to the layer's existing files, not to layer-0.*
    considerations = layers.root / "metadata" / "considerations"
    assert (considerations / "es" / "gfw.md").read_text() == "nuevas notas\n"
    assert not list(layers.root.rglob("layer-*"))
    # Not editable here.
    assert layer["raster_filename"] == "gfw.tif"
    assert layer["version"] == 1
    assert layer["enabled"] is True

    public = TestClient(create_app()).get("/maps?language=es").json()
    gfw = next(layer for layer in public if layer["id"] == 0)
    assert gfw["considerations"] == "nuevas notas"
    assert gfw["alias"] == "GFW"
    assert gfw["baseline"] == 2021
    assert gfw["pixelSize"] == 30


COVERAGE = {
    "period_start": "2021-01-01",
    "period_end": "2023-12-31",
    "dataset_version": "GFC-2023-v1.11",
    "dataset_release_date": "2024-04-04",
}
COVERAGE_PUBLIC = {
    "periodStart": "2021-01-01",
    "periodEnd": "2023-12-31",
    "datasetVersion": "GFC-2023-v1.11",
    "datasetReleaseDate": "2024-04-04",
}


def test_the_coverage_period_and_dataset_are_saved_and_read_back(
    layers, country_root, client, admin_headers
):
    response = client.put(
        "/admin/layers/0", json=layer_body(**COVERAGE), headers=admin_headers
    )

    assert response.status_code == 200
    stored = json.loads(layers.store.index_path.read_text())[0]
    assert {key: stored[key] for key in COVERAGE} == COVERAGE
    listed = client.get("/admin/layers", headers=admin_headers).json()
    assert {key: listed[0][key] for key in COVERAGE} == COVERAGE
    public = client.get("/maps?country=CO").json()
    assert {key: public[0][key] for key in COVERAGE_PUBLIC} == COVERAGE_PUBLIC
    ecuador = json.loads((country_root.country("EC").root / "index.json").read_text())
    assert all(key not in ecuador[0] for key in COVERAGE)


def test_a_put_clears_the_fields_it_omits(layers, client, admin_headers):
    client.put("/admin/layers/0", json=layer_body(**COVERAGE), headers=admin_headers)

    response = client.put("/admin/layers/0", json=layer_body(), headers=admin_headers)

    assert response.status_code == 200
    assert {key: response.json()[key] for key in COVERAGE} == dict.fromkeys(COVERAGE)


def test_a_blank_dataset_version_is_stored_as_null(layers, client, admin_headers):
    response = client.put(
        "/admin/layers/0",
        json=layer_body(dataset_version="   "),
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert json.loads(layers.store.index_path.read_text())[0]["dataset_version"] is None


def test_a_layer_is_created_with_unknown_coverage(layers, client, admin_headers):
    response = client.post("/admin/layers", json=layer_body(), headers=admin_headers)

    assert response.status_code == 201
    assert {key: response.json()[key] for key in COVERAGE} == dict.fromkeys(COVERAGE)


def test_removing_considerations_deletes_the_file(layers, client, admin_headers):
    body = layer_body(considerations={"en": "keep", "es": None})

    client.put("/admin/layers/0", json=body, headers=admin_headers)

    considerations = layers.root / "metadata" / "considerations"
    assert (considerations / "en" / "gfw.md").exists()
    assert not (considerations / "es" / "gfw.md").exists()


def test_edit_unknown_layer_is_404(layers, client, admin_headers):
    response = client.put("/admin/layers/999", json=layer_body(), headers=admin_headers)

    assert response.status_code == 404


def test_another_countrys_layer_cannot_be_edited(
    layers, country_root, client, admin_headers
):
    ecuador = country_root.root / "EC"
    before = (ecuador / "index.json").read_bytes()

    response = client.put("/admin/layers/2", json=layer_body(), headers=admin_headers)

    assert response.status_code == 404
    assert (ecuador / "index.json").read_bytes() == before
    assert not (ecuador / "metadata" / "attributes").exists()
    considerations = ecuador / "metadata" / "considerations" / "es" / "ecuador.md"
    assert considerations.read_text() == "notas de Ecuador"


def test_editing_a_copy_leaves_the_other_countries_alone(layers, country_root, client):
    """GFW is copied into each country: editing Ecuador's copy only changes it."""
    ecuador = country_root.country("EC")
    ecuador.write_index([MAATE, {**GFW, "id": 6}])
    body = layer_body(considerations={"en": "EC notes", "es": "notas EC"})

    response = client.put("/admin/layers/6", json=body, headers=ecuador_headers(client))

    assert response.status_code == 200
    considerations = "metadata/considerations/es/gfw.md"
    assert (ecuador.root / considerations).read_text() == "notas EC\n"
    assert (layers.root / considerations).read_text() == "notes es"


def test_edit_rejects_pixel_size_that_disagrees_with_existing_raster(
    layers, client, admin_headers
):
    with rasterio.open(
        layers.store.rasters_dir / "gfw.tif",
        "w",
        driver="GTiff",
        width=16,
        height=16,
        count=1,
        dtype="uint8",
        crs="EPSG:4326",
        transform=from_origin(-76.5, -0.2, 0.00027, 0.00027),
    ) as raster:
        raster.write(np.zeros((16, 16), dtype="uint8"), 1)
    original_index = layers.store.index_path.read_bytes()
    original_attributes = (
        layers.root / "metadata" / "attributes" / "en" / "gfw.json"
    ).read_bytes()

    response = client.put(
        "/admin/layers/0",
        json=layer_body(pixel_size=10),
        headers=admin_headers,
    )

    assert response.status_code == 409
    assert response.json()["detail"]["code"] == "resolution_mismatch"
    assert layers.store.index_path.read_bytes() == original_index
    assert (
        layers.root / "metadata" / "attributes" / "en" / "gfw.json"
    ).read_bytes() == original_attributes


# --- Enable / disable ------------------------------------------------------------


def test_disable_hides_the_layer_from_the_public_listing(layers, client, admin_headers):
    response = client.patch(
        "/admin/layers/0", json={"enabled": False}, headers=admin_headers
    )

    assert response.status_code == 200
    assert response.json()["enabled"] is False
    public = TestClient(create_app()).get("/maps").json()
    assert 0 not in [layer["id"] for layer in public]


def test_enable_a_layer_with_a_raster(layers, client, admin_headers):
    response = client.patch(
        "/admin/layers/5", json={"enabled": True}, headers=admin_headers
    )

    assert response.status_code == 200
    public = TestClient(create_app()).get("/maps").json()
    assert 5 in [layer["id"] for layer in public]


def test_enabling_without_a_raster_is_409(layers, client, admin_headers):
    layer_id = client.post(
        "/admin/layers", json=layer_body(), headers=admin_headers
    ).json()["id"]

    response = client.patch(
        f"/admin/layers/{layer_id}", json={"enabled": True}, headers=admin_headers
    )

    assert response.status_code == 409
    listing = client.get("/admin/layers", headers=admin_headers).json()
    assert (
        next(layer for layer in listing if layer["id"] == layer_id)["enabled"] is False
    )


def test_patch_unknown_layer_is_404(layers, client, admin_headers):
    response = client.patch(
        "/admin/layers/999", json={"enabled": False}, headers=admin_headers
    )

    assert response.status_code == 404


def test_another_countrys_layer_cannot_be_hidden(layers, client, admin_headers):
    response = client.patch(
        "/admin/layers/2", json={"enabled": False}, headers=admin_headers
    )

    assert response.status_code == 404
    public = TestClient(create_app()).get("/maps?country=EC").json()
    assert [layer["id"] for layer in public] == [2]


def test_raster_less_layer_tiles_are_404_not_500(layers, client, admin_headers):
    layer_id = client.post(
        "/admin/layers", json=layer_body(), headers=admin_headers
    ).json()["id"]

    response = client.get(f"/layer_analysis/tiles/CO/{layer_id}/dynamic/12/1/1.png")

    assert response.status_code == 404


# --- Categories ------------------------------------------------------------------


def admin_layer(client, headers, layer_id):
    return next(
        layer
        for layer in client.get("/admin/layers", headers=headers).json()
        if layer["id"] == layer_id
    )


def no_years(**overrides):
    return layer_body(baseline=None, compared_against=None, **overrides)


@pytest.fixture
def categories(layers, country_root):
    """CO's categories: `protected_areas` (not temporal) and `frontier` (disabled).
    EC has `snap_ec`."""
    write_categories(country_root.country("EC"), [stored_category("snap_ec")])
    write_categories(
        layers,
        [
            stored_category("protected_areas"),
            stored_category("frontier", polarity="required", enabled=False),
        ],
    )
    return layers


def test_list_shows_each_layers_category(categories, client, admin_headers):
    index = json.loads(categories.store.index_path.read_text())
    categories.write_index(
        [*index, {**GFW, "id": 7, "category_id": "rivers", "enabled": False}]
    )

    gfw = admin_layer(client, admin_headers, 0)
    assert gfw["category_id"] == "deforestation"  # no category_id in the index
    assert gfw["category_issue"] is None
    assert gfw["category_enabled"] is True
    rivers = admin_layer(client, admin_headers, 7)
    assert rivers["category_id"] == "rivers"
    assert rivers["category_issue"] == "unknown_category"
    assert rivers["category_enabled"] is False


def test_list_shows_a_published_layer_hidden_by_its_category(
    categories, client, admin_headers
):
    # Only reachable by a hand edit: the admin refuses both steps.
    index = json.loads(categories.store.index_path.read_text())
    categories.write_index([*index, {**GFW, "id": 7, "category_id": "frontier"}])

    frontier = admin_layer(client, admin_headers, 7)
    assert frontier["enabled"] is True
    assert frontier["category_issue"] is None
    assert frontier["category_enabled"] is False


def test_create_a_layer_without_years(categories, client, admin_headers):
    response = client.post(
        "/admin/layers",
        json=no_years(category_id="protected_areas"),
        headers=admin_headers,
    )

    assert response.status_code == 201
    created = response.json()
    assert created["category_id"] == "protected_areas"
    assert created["baseline"] is None and created["compared_against"] is None
    entry = json.loads(categories.store.index_path.read_text())[-1]
    assert entry["category_id"] == "protected_areas"
    # Both keys written: releases before categories read them unconditionally.
    assert entry["baseline"] is None and entry["compared_against"] is None


def test_new_layers_store_their_category(layers, client, admin_headers):
    client.post("/admin/layers", json=layer_body(), headers=admin_headers)

    entry = json.loads(layers.store.index_path.read_text())[-1]
    assert entry["category_id"] == "deforestation"
    assert entry["baseline"] == "2020"


@pytest.mark.parametrize(
    "body, message",
    [
        (layer_body(category_id="protected_areas"), "not temporal"),
        (no_years(), "is temporal"),
        (no_years(category_id="snap_ec"), "doesn't exist in CO"),
        (no_years(category_id="rivers"), "doesn't exist in CO"),
        (no_years(category_id="frontier"), "is disabled"),
    ],
)
def test_layers_are_created_only_in_a_usable_category(
    categories, client, admin_headers, body, message
):
    before = categories.store.index_path.read_bytes()

    response = client.post("/admin/layers", json=body, headers=admin_headers)

    assert response.status_code == 400
    assert message in response.json()["detail"]
    assert categories.store.index_path.read_bytes() == before
    assert not list(categories.root.rglob("layer-*"))


def test_a_layer_in_a_rejected_category_is_400(layers, client, admin_headers):
    write_categories(layers, [stored_category("protected_areas", color="blue")])

    response = client.post(
        "/admin/layers",
        json=no_years(category_id="protected_areas"),
        headers=admin_headers,
    )

    assert response.status_code == 400
    assert "invalid" in response.json()["detail"]


def test_missing_category_is_422(layers, client, admin_headers):
    body = layer_body()
    del body["category_id"]

    response = client.post("/admin/layers", json=body, headers=admin_headers)

    assert response.status_code == 422


def test_a_hidden_layer_moves_to_another_category(categories, client, admin_headers):
    index = json.loads(categories.store.index_path.read_text())
    categories.write_index(
        [*index, {**GFW, "id": 7, "category_id": "rivers", "enabled": False}]
    )

    response = client.put(
        "/admin/layers/7",
        json=no_years(category_id="protected_areas"),
        headers=admin_headers,
    )

    assert response.status_code == 200
    moved = response.json()
    assert moved["category_id"] == "protected_areas"
    assert moved["category_issue"] is None
    assert moved["baseline"] is None


def test_a_published_layer_cant_move(categories, client, admin_headers):
    before = categories.store.index_path.read_bytes()

    response = client.put(
        "/admin/layers/0",
        json=no_years(category_id="protected_areas"),
        headers=admin_headers,
    )

    assert response.status_code == 400
    assert "hide it" in response.json()["detail"]
    assert categories.store.index_path.read_bytes() == before


def test_a_layer_keeps_its_disabled_category(categories, client, admin_headers):
    index = json.loads(categories.store.index_path.read_text())
    categories.write_index(
        [
            *index,
            {
                **GFW,
                "id": 7,
                "category_id": "frontier",
                "enabled": False,
                "baseline": None,
                "compared_against": None,
            },
        ]
    )

    response = client.put(
        "/admin/layers/7",
        json=no_years(category_id="frontier", references=[]),
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.json()["references"] == []


@pytest.mark.parametrize(
    "category_id, message", [("frontier", "is disabled"), ("rivers", "doesn't exist")]
)
def test_a_layer_isnt_published_in_an_unusable_category(
    categories, client, admin_headers, category_id, message
):
    index = json.loads(categories.store.index_path.read_text())
    categories.write_index(
        [*index, {**GFW, "id": 7, "category_id": category_id, "enabled": False}]
    )

    response = client.patch(
        "/admin/layers/7", json={"enabled": True}, headers=admin_headers
    )

    assert response.status_code == 400
    assert message in response.json()["detail"]
    assert admin_layer(client, admin_headers, 7)["enabled"] is False


@pytest.mark.parametrize(
    "entry",
    [
        # Years in a category that isn't temporal...
        {**GFW, "id": 7, "category_id": "protected_areas", "enabled": False},
        # ...and none in one that is (both only reachable by a hand edit or by
        # repairing a rejected category).
        {**GFW, "id": 7, "enabled": False, "baseline": None, "compared_against": ""},
        # One year only, in either kind of category.
        {**GFW, "id": 7, "enabled": False, "compared_against": None},
        {
            **GFW,
            "id": 7,
            "category_id": "protected_areas",
            "enabled": False,
            "baseline": None,
        },
    ],
)
def test_a_layer_isnt_published_when_its_years_dont_fit_its_category(
    categories, client, admin_headers, entry
):
    index = json.loads(categories.store.index_path.read_text())
    categories.write_index([*index, entry])

    response = client.patch(
        "/admin/layers/7", json={"enabled": True}, headers=admin_headers
    )

    assert response.status_code == 400
    assert "years don't fit" in response.json()["detail"]
    assert admin_layer(client, admin_headers, 7)["enabled"] is False


def test_a_layer_without_years_is_published_in_a_category_without_them(
    categories, client, admin_headers
):
    index = json.loads(categories.store.index_path.read_text())
    categories.write_index(
        [
            *index,
            {
                **GFW,
                "id": 7,
                "category_id": "protected_areas",
                "enabled": False,
                "baseline": None,
                "compared_against": None,
            },
        ]
    )

    response = client.patch(
        "/admin/layers/7", json={"enabled": True}, headers=admin_headers
    )

    assert response.status_code == 200


def test_list_shows_why_a_layer_cant_be_public(categories, client, admin_headers):
    index = json.loads(categories.store.index_path.read_text())
    categories.write_index(
        [
            *index,
            {**GFW, "id": 7, "compared_against": None},
            {**GFW, "id": 8, "raster_filename": "missing.tif"},
        ]
    )

    assert admin_layer(client, admin_headers, 0)["layer_issue"] is None
    assert admin_layer(client, admin_headers, 7)["layer_issue"] == "years_mismatch"
    assert admin_layer(client, admin_headers, 8)["layer_issue"] == "missing_raster"
    assert {m["id"] for m in client.get("/maps?country=CO").json()} == {0}


def test_an_unreadable_year_doesnt_break_the_listing(categories, client, admin_headers):
    # Re-review 3 of #138: `GET /admin/layers` answered 500 for the whole country.
    index = json.loads(categories.store.index_path.read_text())
    categories.write_index([*index, {**GFW, "id": 7, "baseline": "2020a"}])

    response = client.get("/admin/layers", headers=admin_headers)

    assert response.status_code == 200
    layer = next(entry for entry in response.json() if entry["id"] == 7)
    assert layer["baseline"] is None
    assert layer["compared_against"] == 2023
    assert layer["layer_issue"] == "years_mismatch"


@pytest.mark.parametrize("stored, shown", [("false", False), ("true", False)])
def test_only_a_boolean_true_is_published(
    categories, client, admin_headers, stored, shown
):
    index = json.loads(categories.store.index_path.read_text())
    categories.write_index([*index, {**GFW, "id": 7, "enabled": stored}])

    # The admin and the public listing read it the same way.
    assert admin_layer(client, admin_headers, 7)["enabled"] is shown
    assert 7 not in {m["id"] for m in client.get("/maps?country=CO").json()}


def test_a_string_true_still_goes_through_the_publish_checks(
    categories, client, admin_headers
):
    index = json.loads(categories.store.index_path.read_text())
    categories.write_index(
        [*index, {**GFW, "id": 7, "category_id": "frontier", "enabled": "true"}]
    )

    response = client.patch(
        "/admin/layers/7", json={"enabled": True}, headers=admin_headers
    )

    assert response.status_code == 400
    assert "is disabled" in response.json()["detail"]


def test_hiding_rewrites_a_hand_edited_enabled_as_a_boolean(
    categories, client, admin_headers
):
    index = json.loads(categories.store.index_path.read_text())
    categories.write_index([*index, {**GFW, "id": 7, "enabled": "false"}])

    response = client.patch(
        "/admin/layers/7", json={"enabled": False}, headers=admin_headers
    )

    assert response.status_code == 200
    stored = json.loads(categories.store.index_path.read_text())
    assert next(e for e in stored if e["id"] == 7)["enabled"] is False


def test_a_layer_can_always_be_hidden(categories, client, admin_headers):
    index = json.loads(categories.store.index_path.read_text())
    categories.write_index([*index, {**GFW, "id": 7, "category_id": "frontier"}])

    response = client.patch(
        "/admin/layers/7", json={"enabled": False}, headers=admin_headers
    )

    assert response.status_code == 200


# --- Index fields of the wrong type ---------------------------------------------------

# A field the hand edit removed from the entry.
MISSING = object()
BAD_FIELDS = [
    ("version", "abc"),
    ("pixel_size", "abc"),
    ("references", "x"),
    ("references", [1, 2]),
    ("raster_filename", 5),
    ("attributes_filename", 5),
    ("considerations_filename", 5),
    ("id", "abc"),
    ("id", [7]),
    ("id", MISSING),
    ("period_start", 2021),
    ("period_start", "2021-13-01"),
    ("dataset_release_date", "01/02/2024"),
    ("dataset_version", 3),
]
STRICT_FIELDS = [
    ("version", "3"),
    ("version", True),
    ("pixel_size", "30"),
    ("pixel_size", 0),
]


def with_bad_layer(country, field, value, **extra):
    index = json.loads(country.store.index_path.read_text())
    entry = {**GFW, "id": 7, field: value, **extra}
    if value is MISSING:
        del entry[field]
    country.write_index([*index, entry])


def ids(response):
    return {entry["id"] for entry in response.json()}


@pytest.mark.parametrize("field, value", BAD_FIELDS)
def test_a_layer_with_an_invalid_field_is_hidden_and_the_rest_is_served(
    layers, client, field, value
):
    with_bad_layer(layers, field, value)

    colombia = client.get("/maps?country=CO")
    everything = client.get("/maps")
    countries = client.get("/countries")

    assert colombia.status_code == 200
    assert ids(colombia) == {0}
    assert everything.status_code == 200
    assert ids(everything) == {0, 2}
    assert countries.status_code == 200
    assert countries.json() == [{"code": "CO"}, {"code": "EC"}]


@pytest.mark.parametrize("field, value", BAD_FIELDS)
def test_an_invalid_field_is_logged_once(layers, client, caplog, field, value):
    with_bad_layer(layers, field, value)

    with caplog.at_level(logging.ERROR):
        client.get("/maps?country=CO")
        client.get("/maps?country=CO")

    messages = [
        record.getMessage()
        for record in caplog.records
        if f"'{field}' is invalid" in record.getMessage()
    ]
    assert len(messages) == 1
    assert "Layer " in messages[0] and "CO" in messages[0]


@pytest.mark.parametrize("field, value", STRICT_FIELDS)
def test_a_lax_but_wrong_field_is_not_listed(layers, client, field, value):
    with_bad_layer(layers, field, value)

    assert ids(client.get("/maps?country=CO")) == {0}


@pytest.mark.parametrize(
    "field, value, shown",
    [
        ("version", "abc", {"version": None}),
        ("pixel_size", "abc", {"pixel_size": None}),
        ("references", "x", {"references": []}),
        ("references", [1, 2], {"references": []}),
        (
            "raster_filename",
            5,
            {"raster_filename": None, "has_raster": False},
        ),
        ("attributes_filename", 5, {"attributes": {"en": None, "es": None}}),
        ("considerations_filename", 5, {"considerations": {"en": None, "es": None}}),
        ("period_start", 2021, {"period_start": None}),
    ],
)
def test_the_admin_lists_a_layer_with_an_invalid_field(
    layers, client, admin_headers, field, value, shown
):
    with_bad_layer(layers, field, value)

    response = client.get("/admin/layers", headers=admin_headers)

    assert response.status_code == 200
    by_id = {entry["id"]: entry for entry in response.json()}
    assert by_id[0]["layer_issue"] is None
    assert by_id[7]["layer_issue"] == "invalid_fields"
    for key, expected in shown.items():
        assert by_id[7][key] == expected


@pytest.mark.parametrize("value", ["abc", [7], MISSING])
def test_the_admin_leaves_out_a_layer_whose_id_is_not_an_integer(
    layers, client, admin_headers, value
):
    with_bad_layer(layers, "id", value)

    response = client.get("/admin/layers", headers=admin_headers)

    assert response.status_code == 200
    assert ids(response) == {0, 5}


@pytest.mark.parametrize("field, value", [("version", "abc"), ("raster_filename", 5)])
def test_a_layer_with_an_invalid_field_cant_be_published(
    layers, client, admin_headers, field, value
):
    with_bad_layer(layers, field, value, enabled=False)
    index_before = layers.store.index_path.read_text()

    response = client.patch(
        "/admin/layers/7", json={"enabled": True}, headers=admin_headers
    )

    assert response.status_code == 400
    assert f"'{field}'" in response.json()["detail"]
    assert layers.store.index_path.read_text() == index_before


def test_a_layer_with_an_invalid_field_can_be_hidden(layers, client, admin_headers):
    with_bad_layer(layers, "version", "abc")

    response = client.patch(
        "/admin/layers/7", json={"enabled": False}, headers=admin_headers
    )

    assert response.status_code == 200
    assert response.json()["enabled"] is False
    assert response.json()["layer_issue"] == "invalid_fields"


# --- Invalid index entries on writes and lookups --------------------------------------


def with_entry_first(country, field, value):
    index = json.loads(country.store.index_path.read_text())
    entry = {**GFW, "id": 7, field: value}
    if value is MISSING:
        del entry[field]
    country.write_index([entry, *index])


def files_under(country):
    return {
        path: path.read_bytes()
        for path in sorted(country.root.rglob("*"))
        if path.is_file()
    }


@pytest.mark.parametrize(
    "value, shown", [("abc", "'abc'"), ([7], "[7]"), (MISSING, "missing")]
)
def test_create_is_refused_while_an_entry_has_an_invalid_id(
    layers, client, admin_headers, value, shown
):
    with_bad_layer(layers, "id", value)
    before = files_under(layers)

    response = client.post("/admin/layers", json=layer_body(), headers=admin_headers)

    assert response.status_code == 400
    detail = response.json()["detail"]
    assert "position 2" in detail and shown in detail
    assert files_under(layers) == before


def test_create_ignores_another_layers_non_string_file_name(
    layers, client, admin_headers
):
    with_bad_layer(layers, "attributes_filename", 5)

    response = client.post("/admin/layers", json=layer_body(), headers=admin_headers)

    assert response.status_code == 201
    assert response.json()["id"] == 8


@pytest.mark.parametrize("method", ["put", "patch"])
def test_edit_and_publish_skip_an_entry_without_an_id(
    layers, client, admin_headers, method
):
    with_entry_first(layers, "id", MISSING)
    body = layer_body() if method == "put" else {"enabled": False}

    response = getattr(client, method)(
        "/admin/layers/0", json=body, headers=admin_headers
    )

    assert response.status_code == 200


@pytest.mark.parametrize(
    "field, extra",
    [
        ("attributes_filename", {}),
        ("considerations_filename", {}),
        ("raster_filename", {"pixel_size": 31}),
    ],
)
def test_edit_is_refused_when_a_needed_field_is_invalid(
    layers, client, admin_headers, field, extra
):
    own_files = {"attributes_filename": "l7.json", "considerations_filename": "l7.md"}
    index = json.loads(layers.store.index_path.read_text())
    layers.write_index([*index, {**GFW, "id": 7, **own_files, field: 5}])
    before = files_under(layers)

    response = client.put(
        "/admin/layers/7", json=layer_body(**extra), headers=admin_headers
    )

    assert response.status_code == 400
    detail = response.json()["detail"]
    assert "Layer 7" in detail and f"'{field}'" in detail
    assert files_under(layers) == before


def test_edit_repairs_a_missing_pixel_size(layers, client, admin_headers):
    with_bad_layer(layers, "pixel_size", MISSING, raster_filename=None)

    response = client.put(
        "/admin/layers/7", json=layer_body(pixel_size=31), headers=admin_headers
    )

    assert response.status_code == 200
    stored = {e["id"]: e for e in json.loads(layers.store.index_path.read_text())}
    assert stored[7]["pixel_size"] == 31


def test_a_hand_edited_inverted_period_hides_the_layer(layers, client, admin_headers):
    with_bad_layer(layers, "period_start", "2023-12-31", period_end="2021-01-01")

    assert ids(client.get("/maps?country=CO")) == {0}
    by_id = {
        entry["id"]: entry
        for entry in client.get("/admin/layers", headers=admin_headers).json()
    }
    assert by_id[7]["layer_issue"] == "invalid_fields"
    assert by_id[7]["period_start"] == "2023-12-31"
    assert by_id[7]["period_end"] == "2021-01-01"


# --- Delete ------------------------------------------------------------------------

TOMBSTONE_5 = {"id": 5, "deleted": True}


def stored_index(country):
    return json.loads(country.store.index_path.read_text())


def write_hidden_files(country):
    """Layer 5's two raster versions (the second is current) and its metadata."""
    country.write_raster("hidden-v1.tif")
    for language in ("en", "es"):
        country.write_attributes(language, "hidden.json", {"name": "Hidden"})
        country.write_considerations(language, "hidden.md", "notes")


def rasters_left(country):
    return sorted(path.name for path in country.store.rasters_dir.iterdir())


def metadata_left(country):
    return sorted(
        str(path.relative_to(country.root / "metadata"))
        for path in (country.root / "metadata").rglob("*")
        if path.is_file()
    )


def test_a_hidden_layer_is_deleted_with_its_rasters_and_metadata(
    layers, client, admin_headers
):
    write_hidden_files(layers)

    response = client.delete("/admin/layers/5", headers=admin_headers)

    assert response.status_code == 200
    assert [layer["id"] for layer in response.json()] == [0]
    assert stored_index(layers)[1] == TOMBSTONE_5
    assert [entry["id"] for entry in stored_index(layers)] == [0, 5]
    assert rasters_left(layers) == ["gfw.tif"]
    assert metadata_left(layers) == [
        "attributes/en/gfw.json",
        "attributes/es/gfw.json",
        "considerations/en/gfw.md",
        "considerations/es/gfw.md",
    ]
    assert client.get("/admin/layers", headers=admin_headers).json() == response.json()


def test_a_published_layer_is_not_deleted(layers, client, admin_headers):
    before = layers.store.index_path.read_bytes()

    response = client.delete("/admin/layers/0", headers=admin_headers)

    assert response.status_code == 409
    assert (
        response.json()["detail"] == "Layer 0 is published: hide it before deleting it"
    )
    assert layers.store.index_path.read_bytes() == before
    assert rasters_left(layers) == ["gfw.tif", "hidden-v2.tif"]


def test_an_upload_in_progress_for_the_layer_blocks_its_deletion_only(
    layers, client, admin_headers
):
    layers.write_index(
        [
            GFW,
            HIDDEN,
            {
                **HIDDEN,
                "id": 6,
                "attributes_filename": "h6.json",
                "considerations_filename": "h6.md",
                "raster_filename": "h6-v1.tif",
            },
        ]
    )
    before = layers.store.index_path.read_bytes()
    assert ingestion_slot.acquire("a" * 32, "CO", 5)
    try:
        blocked = client.delete("/admin/layers/5", headers=admin_headers)
        assert layers.store.index_path.read_bytes() == before
        allowed = client.delete("/admin/layers/6", headers=admin_headers)
    finally:
        ingestion_slot.release("a" * 32)

    assert blocked.status_code == 409
    assert blocked.json()["detail"] == (
        "A raster is being uploaded for layer 5; wait for it to end"
    )
    assert allowed.status_code == 200
    assert [layer["id"] for layer in allowed.json()] == [0, 5]


def test_a_job_file_in_progress_blocks_the_deletion(layers, client, admin_headers):
    layers.jobs.write_job(
        {**ingestion.new_job("b" * 32, "CO", 5, None), "status": "running"}
    )

    response = client.delete("/admin/layers/5", headers=admin_headers)

    assert response.status_code == 409
    assert (
        stored_index(layers)[1]["id"] == 5 and "deleted" not in stored_index(layers)[1]
    )


def test_another_countrys_layer_is_not_deleted(layers, client):
    cr_headers = bearer(login(client, passkey=COUNTRY_PASSKEYS["CR"]).json()["token"])
    before = layers.store.index_path.read_bytes()

    response = client.delete("/admin/layers/2", headers=cr_headers)

    assert response.status_code == 404
    assert response.json() == {"detail": "Layer not found"}
    assert json.loads((layers.root.parent / "EC" / "index.json").read_text()) == [MAATE]
    assert layers.store.index_path.read_bytes() == before


def test_an_unknown_layer_is_404(layers, client, admin_headers):
    assert client.delete("/admin/layers/99", headers=admin_headers).status_code == 404


def test_a_deleted_layer_cannot_be_deleted_or_edited_again(
    layers, client, admin_headers
):
    assert client.delete("/admin/layers/5", headers=admin_headers).status_code == 200
    before = layers.store.index_path.read_bytes()

    assert client.delete("/admin/layers/5", headers=admin_headers).status_code == 404
    assert (
        client.put(
            "/admin/layers/5", json=layer_body(), headers=admin_headers
        ).status_code
        == 404
    )
    assert (
        client.patch(
            "/admin/layers/5", json={"enabled": True}, headers=admin_headers
        ).status_code
        == 404
    )
    assert layers.store.index_path.read_bytes() == before


def test_a_shared_raster_stem_keeps_the_other_layers_version(
    layers, client, admin_headers
):
    sharing = {**HIDDEN, "id": 3, "raster_filename": "layer-7-v1.tif"}
    owner = {**HIDDEN, "id": 7, "raster_filename": "layer-7-v2.tif", "enabled": False}
    sharing.update(attributes_filename="three.json", considerations_filename="three.md")
    owner.update(attributes_filename="seven.json", considerations_filename="seven.md")
    layers.write_index([GFW, sharing, owner])
    layers.write_raster("layer-7-v1.tif")
    layers.write_raster("layer-7-v2.tif")
    layers.write_raster("layer-7-v3.tif")

    response = client.delete("/admin/layers/3", headers=admin_headers)

    assert response.status_code == 200
    assert rasters_left(layers) == [
        "gfw.tif",
        "hidden-v2.tif",
        "layer-7-v2.tif",
        "layer-7-v3.tif",
    ]


def test_metadata_another_layer_names_is_kept(layers, client, admin_headers):
    layers.write_index(
        [GFW, HIDDEN, {**HIDDEN, "id": 6, "raster_filename": "other-v1.tif"}]
    )
    write_hidden_files(layers)

    assert client.delete("/admin/layers/5", headers=admin_headers).status_code == 200

    assert "attributes/en/hidden.json" in metadata_left(layers)
    assert rasters_left(layers) == ["gfw.tif"]


def test_a_file_that_cant_be_removed_is_left_behind_and_logged(
    layers, client, admin_headers, monkeypatch, caplog
):
    real_unlink = Path.unlink

    def refuse(self, *args, **kwargs):
        if self.name == "hidden-v2.tif":
            raise PermissionError("SMB refused the removal")
        return real_unlink(self, *args, **kwargs)

    monkeypatch.setattr(Path, "unlink", refuse)
    write_hidden_files(layers)

    with caplog.at_level(logging.ERROR):
        response = client.delete("/admin/layers/5", headers=admin_headers)

    assert response.status_code == 200
    assert [layer["id"] for layer in response.json()] == [0]
    assert stored_index(layers)[1] == TOMBSTONE_5
    assert rasters_left(layers) == ["gfw.tif", "hidden-v2.tif"]
    assert "left on the share: hidden-v2.tif" in caplog.text


@pytest.mark.parametrize(
    "raster", [["x.tif"], 123, "../precious.tif", "/abs/x.tif", ".."]
)
def test_an_entry_with_an_invalid_raster_name_is_deletable_and_touches_nothing_else(
    layers, client, admin_headers, raster
):
    precious = layers.root / "layers" / "precious.tif"
    precious.write_bytes(b"keep")
    layers.write_index([GFW, {**HIDDEN, "raster_filename": raster}])
    write_hidden_files(layers)

    response = client.delete("/admin/layers/5", headers=admin_headers)

    assert response.status_code == 200
    assert stored_index(layers)[1] == TOMBSTONE_5
    assert precious.read_bytes() == b"keep"
    assert rasters_left(layers) == ["gfw.tif", "hidden-v1.tif", "hidden-v2.tif"]
    assert "attributes/en/hidden.json" not in metadata_left(layers)


@pytest.mark.parametrize("method", ["patch", "delete"])
def test_a_live_entry_repeating_a_tombstone_id_is_not_found(
    layers, client, admin_headers, method
):
    layers.write_index([GFW, TOMBSTONE_5, HIDDEN])
    before = layers.store.index_path.read_bytes()
    kwargs = {"json": {"enabled": True}} if method == "patch" else {}

    response = getattr(client, method)(
        "/admin/layers/5", headers=admin_headers, **kwargs
    )

    assert response.status_code == 404
    assert layers.store.index_path.read_bytes() == before


def test_deleting_the_highest_layer_reserves_its_id(layers, client, admin_headers):
    assert client.delete("/admin/layers/5", headers=admin_headers).status_code == 200

    created = client.post("/admin/layers", json=layer_body(), headers=admin_headers)

    assert created.status_code == 201
    assert created.json()["id"] == 6
    assert [entry["id"] for entry in stored_index(layers)] == [0, 5, 6]
    assert stored_index(layers)[1] == TOMBSTONE_5


def test_later_writes_keep_the_tombstone_verbatim(layers, client, admin_headers):
    layers.write_index([GFW, TOMBSTONE_5, {**HIDDEN, "id": 6}])
    assert (
        client.post(
            "/admin/layers", json=layer_body(), headers=admin_headers
        ).status_code
        == 201
    )
    assert (
        client.put(
            "/admin/layers/0", json=layer_body(), headers=admin_headers
        ).status_code
        == 200
    )
    assert (
        client.patch(
            "/admin/layers/0", json={"enabled": False}, headers=admin_headers
        ).status_code
        == 200
    )

    stored = stored_index(layers)
    assert stored[1] == TOMBSTONE_5
    assert [entry["id"] for entry in stored] == [0, 5, 6, 7]


def test_a_half_deleted_entry_is_not_listed_and_its_id_is_taken(
    layers, client, admin_headers, caplog
):
    layers.write_index([GFW, {**HIDDEN, "id": 9, "deleted": "true"}])

    with caplog.at_level(logging.ERROR):
        listed = client.get("/admin/layers", headers=admin_headers)
        created = client.post("/admin/layers", json=layer_body(), headers=admin_headers)

    assert [layer["id"] for layer in listed.json()] == [0]
    assert "invalid tombstone" in caplog.text
    assert created.json()["id"] == 10


def test_a_tombstone_does_not_block_creating_a_layer(layers, client, admin_headers):
    layers.write_index([GFW, {"deleted": True}])

    created = client.post("/admin/layers", json=layer_body(), headers=admin_headers)

    assert created.status_code == 201


def test_a_deleted_layer_does_not_resolve_for_analysis_or_tiles(
    layers, client, admin_headers
):
    client.delete("/admin/layers/5", headers=admin_headers)
    farm = {
        "id": "f1",
        "type": "point",
        "details": {"center": {"lat": -1.5, "lng": -78.5}, "radius": 50},
    }

    analysis = client.post(
        "/layer_analysis/analyze",
        json={"country": "CO", "maps": [0, 5], "farms": [farm]},
    )
    tile = client.get("/layer_analysis/tiles/CO/5/dynamic/12/1/1.png")

    assert analysis.status_code == 400
    assert "5" in analysis.json()["detail"]
    assert tile.status_code == 404


def test_the_release_before_tombstones_reads_one_as_an_invalid_layer(
    layers, client, admin_headers, monkeypatch
):
    """Simulates the previous release by switching the only rule that tells a
    tombstone from a layer off: the answers it gave an unrecognized entry."""
    layers.write_index([GFW, {"id": 4, "deleted": True}])
    for module in (store_module, layers_module, ingestion):
        monkeypatch.setattr(module, "is_tombstone", lambda entry: False)
    farm = {
        "id": "f1",
        "type": "point",
        "details": {"center": {"lat": -1.5, "lng": -78.5}, "radius": 50},
    }

    maps = client.get("/maps?country=CO")
    analysis = client.post(
        "/layer_analysis/analyze",
        json={"country": "CO", "maps": [4], "farms": [farm]},
    )
    listed = client.get("/admin/layers", headers=admin_headers)
    put = client.put("/admin/layers/4", json=layer_body(), headers=admin_headers)
    patch = client.patch(
        "/admin/layers/4", json={"enabled": True}, headers=admin_headers
    )
    upload = client.put("/admin/layers/4/raster", content=b"x", headers=admin_headers)
    created = client.post("/admin/layers", json=layer_body(), headers=admin_headers)

    assert [layer["id"] for layer in maps.json()] == [0]
    assert analysis.status_code == 200
    assert [r["value"] for r in analysis.json()[0]["farmResults"]] == [None]
    assert listed.status_code == 200
    assert [put.status_code, patch.status_code, upload.status_code] == [400, 400, 400]
    assert created.status_code == 201 and created.json()["id"] > 4
