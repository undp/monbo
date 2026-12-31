import asyncio
import math
import shutil
import time
from io import BytesIO
from pathlib import Path
from unittest.mock import MagicMock, patch

import httpx
import numpy as np
import pytest
import rasterio
from fastapi.testclient import TestClient
from PIL import Image
from rasterio.transform import from_bounds

from app.config.constants import FarmDefaults
from app.main import app
from app.utils.image_generation.constants import MapColors
from app.utils.image_generation.errors import NoRasterDataOverlapError
from app.utils.polygons import get_point_area_and_radius

client = TestClient(app)


# get_all_maps returns raw index entries (with `enabled`/`version` defaults applied);
# the router drops disabled ones, enriches the rest with the attributes/considerations
# metadata files (read_attributes / read_considerations) and maps them onto the
# BaseMapData response schema.
MAPS_MOCK_DATA = [
    {
        "id": 0,
        "attributes_filename": "gfw.json",
        "considerations_filename": "gfw.md",
        "baseline": "2020",
        "compared_against": "2023",
        "references": [
            "https://glad.earthengine.app/view/global-forest-change#bl=off;"
            "old=off;dl=1;lon=20;lat=10;zoom=3;"
        ],
        "available_countries_codes": ["EC", "CO", "CR"],
        "enabled": True,
        "version": 2,
        "pixel_size": 30,
        # Tags added by LayersRoot when it resolves each layer's category.
        "category_id": "deforestation",
        "category_issue": None,
        "category_enabled": True,
        "layer_issue": None,
        "country": None,
    },
    {
        "id": 1,
        "attributes_filename": "tmf.json",
        "considerations_filename": "tmf.md",
        "baseline": "2020",
        "compared_against": "2023",
        "references": [],
        "available_countries_codes": ["EC"],
        "enabled": False,
        "version": 1,
        "pixel_size": 30,
        "category_id": "deforestation",
        "category_issue": None,
        "category_enabled": True,
        "layer_issue": None,
        "country": None,
    },
]

ATTRIBUTES_MOCK_DATA = {
    "name": "Global Forest Watch",
    "alias": "GFW",
    "coverage": (
        "Superficie terrestre global (excluyendo la Antártida y otras "
        "islas del Ártico)"
    ),
    "source": (
        "https://glad.earthengine.app/view/global-forest-change#bl=off;"
        "old=off;dl=1;lon=20;lat=10;zoom=3;"
    ),
    "resolution": "30 x 30 metros",
    "contentDate": "Cambio forestal mundial entre 2000 y 2023",
    "updateFrequency": "Anual",
    "publishDate": "2024",
}

CONSIDERATIONS_MOCK_DATA = (
    "Definiciones y Limitaciones de los Datos\n\n  * Definición de bosque"
)

EXPECTED_MAPS_DATA = [
    {
        "id": 0,
        "name": "Global Forest Watch",
        "alias": "GFW",
        "baseline": 2020,
        "comparedAgainst": 2023,
        "coverage": (
            "Superficie terrestre global (excluyendo la Antártida y otras "
            "islas del Ártico)"
        ),
        "source": (
            "https://glad.earthengine.app/view/global-forest-change#bl=off;"
            "old=off;dl=1;lon=20;lat=10;zoom=3;"
        ),
        "resolution": "30 x 30 metros",
        "updateFrequency": "Anual",
        "references": [
            "https://glad.earthengine.app/view/global-forest-change#bl=off;"
            "old=off;dl=1;lon=20;lat=10;zoom=3;"
        ],
        "considerations": CONSIDERATIONS_MOCK_DATA,
        "availableCountriesCodes": ["EC", "CO", "CR"],
        "country": None,  # the legacy flat layout
        "categoryId": "deforestation",
        "version": 2,
        "pixelSize": 30,
        "periodStart": None,
        "periodEnd": None,
        "datasetVersion": None,
        "datasetReleaseDate": None,
    }
]


@patch("app.modules.layers.store.LayerStore.has_raster", return_value=True)
@patch("app.modules.maps.router.read_considerations")
@patch("app.modules.maps.router.read_attributes")
@patch("app.modules.maps.router.get_all_maps")
def test_get_maps(
    mock_get_all_maps, mock_read_attributes, mock_read_considerations, _has_raster
):
    mock_get_all_maps.return_value = MAPS_MOCK_DATA
    mock_read_attributes.return_value = ATTRIBUTES_MOCK_DATA
    mock_read_considerations.return_value = CONSIDERATIONS_MOCK_DATA

    response = client.get("/maps")
    assert response.status_code == 200
    json_response = response.json()
    assert json_response == EXPECTED_MAPS_DATA


def test_parse_farms():
    # The farm-parsing endpoint lives under the farms module at /farms/parse and
    # accepts the WKT/GeoJSON InputFarmData schema.
    request_data = [
        {
            "id": "farm_001",
            "producerName": "John Doe",
            "productionDate": "2024-01-01",
            "productionQuantity": 500.0,
            "productionQuantityUnit": "kg",
            "country": "BR",
            "region": "Amazon",
            "coordinatesFormat": "WKT",
            "geometryType": "Point",
            "farmCoordinates": "POINT (-50.456 10.123)",
            "cropType": "Soy",
            "association": "GreenFarmers",
            "documents": [
                {
                    "name": "Document 1",
                    "url": "https://example.com/document1.pdf",
                }
            ],
        },
    ]

    # A point without an explicit area falls back to the default point area, from
    # which the stored area (m²) and radius (m) are derived.
    expected_area, expected_radius = get_point_area_and_radius(
        FarmDefaults.DEFAULT_POINT_AREA_HECTARES
    )

    expected_response = [
        {
            "id": "farm_001",
            "producer": "John Doe",
            "producerId": "",
            "cropType": "Soy",
            "productionPeriod": {"start": "2024-01-01", "end": "2024-01-01"},
            "production": 500.0,
            "productionQuantityUnit": "kg",
            "country": "BR",
            "region": "Amazon",
            "association": "GreenFarmers",
            "documents": [
                {
                    "name": "Document 1",
                    "url": "https://example.com/document1.pdf",
                }
            ],
            "polygon": {
                "type": "point",
                "details": {
                    "center": {"lat": 10.123, "lng": -50.456},
                    "radius": expected_radius,
                },
                "area": expected_area,
                "areaEstimated": True,
            },
            "origin": None,
            "attributes": {},
        }
    ]

    response = client.post("/farms/parse", json=request_data)

    assert response.status_code == 200
    assert response.json() == expected_response


@patch("app.modules.layer_analysis.router.get_map_raster_path")
@patch("app.modules.layer_analysis.router.rasterio_open")
@patch("app.modules.layer_analysis.router.get_country_maps")
@patch("app.modules.layer_analysis.router.get_loss_area_fraction")
def test_analyze(
    mock_get_loss_area_fraction,
    mock_get_country_maps,
    mock_raster_open,
    mock_get_map_raster_path,
):
    mock_get_map_raster_path.return_value = "dummy/path.tif"
    mock_dataset = MagicMock()
    mock_dataset.crs = "EPSG:4326"
    mock_dataset.count = 1  # Simulate a single-band raster
    mock_dataset.width = 100  # Ensure width is an integer
    mock_dataset.height = 100  # Ensure height is an integer
    mock_raster_open.return_value.__enter__.return_value = mock_dataset

    # Mock map data
    mock_get_country_maps.return_value = [
        {
            "id": 1,
            "name": "Deforestation Map A",
            "raster_filename": "deforestation_map_a",
            "version": 3,
        },
        {
            "id": 2,
            "name": "Deforestation Map B",
            "raster_filename": "deforestation_map_b",
            "version": 1,
        },
    ]

    # Mock function behavior
    mock_get_loss_area_fraction.return_value = 0.155  # Example deforestation ratio

    # Define test request payload
    request_data = {
        "maps": [1],
        "farms": [
            {
                "id": "farm_001",
                "type": "point",
                "details": {
                    "center": {
                        "lat": 10.123,
                        "lng": -50.456,
                    },
                    "radius": 100.0,
                },
            }
        ],
    }

    # Define expected response
    expected_response = [
        {
            "mapId": 1,
            "version": 3,
            "farmResults": [
                {
                    "farmId": "farm_001",
                    "value": 0.155,
                }
            ],
        }
    ]

    # Make the request
    response = client.post("/layer_analysis/analyze", json=request_data)

    # Assertions
    assert response.status_code == 200
    assert response.json() == expected_response

    def raise_exception(*args, **kwargs):
        raise Exception("Error")

    mock_raster_open.side_effect = raise_exception
    response = client.post("/layer_analysis/analyze", json=request_data)
    assert response.status_code == 200
    assert response.json() == [
        {
            "mapId": 1,
            "version": 3,
            "farmResults": [{"farmId": "farm_001", "value": None}],
        }
    ]


@patch("app.modules.layer_analysis.router.get_map_raster_path")
@patch("app.modules.layer_analysis.router.get_tile")
@patch("app.modules.layer_analysis.router.get_map_by_id")
def test_serve_tile(mock_get_map_by_id, mock_get_tile, mock_get_map_raster_path):
    mock_get_map_raster_path.return_value = "dummy/path.tif"
    mock_get_map_by_id.return_value = None
    response = client.get("/layer_analysis/tiles/EC/1/dynamic/0/0/0.png")
    assert response.status_code == 404
    assert response.json() == {"detail": "Map not found"}

    mock_get_map_by_id.return_value = {
        "id": 1,
        "name": "Deforestation Map A",
        "raster_filename": "deforestation_map_a",
    }
    mock_get_tile.side_effect = lambda *args: Image.new(
        "RGBA", (256, 256), (0, 0, 0, 0)
    )
    response = client.get("/layer_analysis/tiles/EC/1/dynamic/0/0/0.png")
    assert response.status_code == 200
    assert response.headers["Content-Type"] == "image/png"

    def raise_exception(*args, **kwargs):
        raise Exception("Error")

    mock_get_tile.side_effect = raise_exception
    response = client.get("/layer_analysis/tiles/EC/1/dynamic/0/0/0.png")
    assert response.status_code == 404
    assert response.json() == {"detail": "Tile not found"}


def _layer_with(polarity, **extra):
    layer = {"id": 1, "raster_filename": "a.tif", "version": 1, **extra}
    if polarity is not ABSENT:
        layer["category_polarity"] = polarity
    return layer


ABSENT = object()
COLOR_CASES = [
    pytest.param("required", True, id="required"),
    pytest.param("avoid", False, id="avoid"),
    pytest.param(None, False, id="disabled or unresolved category"),
    pytest.param(ABSENT, False, id="layer without the tag"),
]


@pytest.mark.parametrize("polarity, allowed", COLOR_CASES)
@patch("app.modules.layer_analysis.router.get_map_raster_path")
@patch("app.modules.layer_analysis.router.get_tile")
@patch("app.modules.layer_analysis.router.get_map_by_id")
def test_serve_tile_paints_an_allowed_layer_green(
    mock_get_map_by_id, mock_get_tile, _raster, polarity, allowed
):
    mock_get_map_by_id.return_value = _layer_with(polarity)
    mock_get_tile.side_effect = lambda *args: Image.new("RGBA", (256, 256))

    response = client.get("/layer_analysis/tiles/EC/1/dynamic/0/0/0.png")

    assert response.status_code == 200
    expected = (0, 200, 83, 255) if allowed else (255, 0, 0, 255)
    assert mock_get_tile.call_args.args[4] == expected


@pytest.mark.parametrize(
    "method, path",
    [
        ("post", "/deforestation_analysis/analize"),
        ("post", "/deforestation_analysis/generate-image"),
        ("get", "/deforestation_analysis/tiles/EC/1/dynamic/0/0/0.png"),
    ],
)
def test_the_old_routes_are_gone(method, path):
    """Renamed to /layer_analysis without aliases (change layer-analysis-contract)."""
    response = getattr(client, method)(
        path, **({"json": {}} if method == "post" else {})
    )
    assert response.status_code == 404


GENERATE_IMAGE_FEATURE = {
    "type": "Feature",
    "geometry": {
        "type": "Polygon",
        "coordinates": [[[-84.0, 10.0], [-84.0, 10.1], [-83.9, 10.1], [-84.0, 10.0]]],
    },
    "properties": {},
}


@patch("app.modules.layer_analysis.router.MapImageGenerator.generate")
@patch("app.modules.layer_analysis.router.get_map_raster_path")
@patch("app.modules.layer_analysis.router.get_map_by_id")
def test_generate_image_checks_the_analysed_version(
    mock_get_map_by_id, mock_get_map_raster_path, mock_generate
):
    mock_get_map_by_id.return_value = {
        "id": 1,
        "raster_filename": "layer-1-v3.tif",
        "version": 3,
    }
    mock_get_map_raster_path.return_value = "dummy/path.tif"
    mock_generate.return_value = Image.new("RGBA", (640, 420), (0, 64, 0, 255))
    url = "/layer_analysis/generate-image?include_satelital_background=false"

    # The analysis used an older raster: the image would not match its results.
    response = client.post(
        url, json={"mapId": 1, "version": 2, "feature": GENERATE_IMAGE_FEATURE}
    )
    assert response.status_code == 409
    mock_generate.assert_not_called()

    response = client.post(
        url, json={"mapId": 1, "version": 3, "feature": GENERATE_IMAGE_FEATURE}
    )
    assert response.status_code == 200
    # JPEG: the report embeds it as is (see _encode_jpeg).
    assert response.headers["Content-Type"] == "image/jpeg"
    image = Image.open(BytesIO(response.content))
    assert (image.format, image.mode, image.size) == ("JPEG", "RGB", (640, 420))

    # Clients that don't send a version keep working.
    response = client.post(url, json={"mapId": 1, "feature": GENERATE_IMAGE_FEATURE})
    assert response.status_code == 200


POINT_FEATURE = {
    "type": "Feature",
    "geometry": {"type": "Point", "coordinates": [-84.0, 10.0]},
    "properties": {},
}
IMAGE_URL = "/layer_analysis/generate-image?include_satelital_background=false"


@pytest.fixture
def image_generate():
    with (
        patch("app.modules.layer_analysis.router.get_map_by_id") as get_map,
        patch("app.modules.layer_analysis.router.get_map_raster_path") as raster,
        patch("app.modules.layer_analysis.router.MapImageGenerator.generate") as gen,
    ):
        get_map.return_value = {"id": 1, "raster_filename": "a.tif", "version": 1}
        raster.return_value = "dummy/path.tif"
        gen.return_value = Image.new("RGBA", (64, 42), (0, 64, 0, 255))
        yield gen


@pytest.mark.parametrize("geometry", [None, "Point", [1, 2]])
def test_generate_image_rejects_a_geometry_that_is_not_an_object(
    image_generate, geometry
):
    response = client.post(
        IMAGE_URL,
        json={"mapId": 1, "feature": {"geometry": geometry}, "pointRadiusMeters": 10},
    )

    assert response.status_code == 400
    image_generate.assert_not_called()


def test_generate_image_draws_the_analysed_radius_of_a_point(image_generate):
    response = client.post(
        IMAGE_URL,
        json={"mapId": 1, "feature": POINT_FEATURE, "pointRadiusMeters": 112.84},
    )

    assert response.status_code == 200
    assert image_generate.call_args.args[2] == 112.84


@pytest.mark.parametrize("polarity, allowed", COLOR_CASES)
def test_generate_image_paints_an_allowed_layer_green(
    image_generate, polarity, allowed
):
    with patch(
        "app.modules.layer_analysis.router.get_map_by_id",
        return_value=_layer_with(polarity),
    ):
        response = client.post(
            IMAGE_URL, json={"mapId": 1, "feature": GENERATE_IMAGE_FEATURE}
        )

    assert response.status_code == 200
    expected = MapColors.ALLOWED if allowed else MapColors.DEFORESTATION
    assert image_generate.call_args.kwargs["layer_color"] == expected


def test_generate_image_requires_a_radius_for_a_point(image_generate):
    response = client.post(IMAGE_URL, json={"mapId": 1, "feature": POINT_FEATURE})

    assert response.status_code == 400
    image_generate.assert_not_called()


@pytest.mark.parametrize("radius", [0, -1, 10_001])
def test_generate_image_rejects_a_radius_out_of_range(image_generate, radius):
    response = client.post(
        IMAGE_URL,
        json={"mapId": 1, "feature": POINT_FEATURE, "pointRadiusMeters": radius},
    )

    assert response.status_code == 422
    image_generate.assert_not_called()


def test_generate_image_ignores_the_radius_for_a_polygon(image_generate):
    response = client.post(
        IMAGE_URL,
        json={
            "mapId": 1,
            "feature": GENERATE_IMAGE_FEATURE,
            "pointRadiusMeters": 112.84,
        },
    )

    assert response.status_code == 200
    assert len(image_generate.call_args.args) == 2


@patch(
    "app.utils.image_generation.MapImageGenerator.RasterManipulationHelper"
    ".generate_deforestation_image_from_bounds",
    side_effect=NoRasterDataOverlapError("no overlap"),
)
@patch("app.utils.image_generation.MapImageGenerator.GeometryHelper")
@patch("app.modules.layer_analysis.router.get_map_raster_path")
@patch("app.modules.layer_analysis.router.get_map_by_id")
def test_generate_image_does_not_block_other_requests(
    mock_get_map_by_id, mock_get_map_raster_path, mock_geometry_helper, _
):
    """The image's CPU-bound work runs in threads: the API keeps answering."""
    mock_get_map_by_id.return_value = {
        "id": 1,
        "raster_filename": "a.tif",
        "version": 1,
    }
    mock_get_map_raster_path.return_value = "dummy/path.tif"
    mock_geometry_helper.calculate_geometry_bounds.return_value = (0, 0.01, 0, 0.01)

    def slow_overlay(*args, **kwargs):
        time.sleep(0.5)  # blocking, like drawing a large polygon
        return Image.new("RGBA", (640, 420), (0, 0, 0, 0))

    mock_geometry_helper.create_feature_overlay.side_effect = slow_overlay

    async def run():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://t") as http:
            image = asyncio.ensure_future(
                http.post(
                    "/layer_analysis/generate-image"
                    "?include_satelital_background=false",
                    json={"mapId": 1, "feature": GENERATE_IMAGE_FEATURE},
                )
            )
            # Ping while the image is generated: a blocked event loop would hold a
            # ping for the whole overlay (0.5 s).
            latencies = []
            while not image.done():
                started = time.perf_counter()
                live = await http.get("/health/live")
                assert live.status_code == 200
                latencies.append(time.perf_counter() - started)
                await asyncio.sleep(0.02)
            return await image, latencies

    image, latencies = asyncio.run(run())
    assert image.status_code == 200
    assert len(latencies) > 5
    assert max(latencies) < 0.2


# --- /analyze on a real raster: farms that can't be measured --------------------

# A 100x100 EPSG:4326 raster around (0, 0), about 22 m per pixel. Its western half
# (lng < 0) is loss (1), its eastern half no loss (0).
LOSS_BOUNDS = (-0.01, -0.01, 0.01, 0.01)


def _write_loss_layer(maps_root, data=None):
    path = maps_root.root / "layers" / "rasters" / "loss.tif"
    path.parent.mkdir(parents=True, exist_ok=True)
    if data is None:
        data = np.zeros((100, 100), dtype=np.uint8)
        data[:, :50] = 1
    with rasterio.open(
        path,
        "w",
        driver="GTiff",
        width=100,
        height=100,
        count=1,
        dtype="uint8",
        crs="EPSG:4326",
        transform=from_bounds(*LOSS_BOUNDS, 100, 100),
    ) as dst:
        dst.write(data, 1)
    maps_root.write_index(
        [{"id": 0, "raster_filename": "loss.tif", "pixel_size": 30, "version": 1}]
    )


def _ring(points):
    return [{"lng": lng, "lat": lat} for lng, lat in points]


def _multi_polygon_farm(farm_id, *parts):
    """A farm of several parts, each an (exterior, holes) pair."""
    exterior = parts[0][0]
    return {
        "id": farm_id,
        "type": "polygon",
        "details": {
            "center": {"lng": exterior[0][0], "lat": exterior[0][1]},
            "parts": [
                {"exterior": _ring(ext), "holes": [_ring(h) for h in holes]}
                for ext, holes in parts
            ],
        },
    }


def _polygon_farm(farm_id, path, holes=()):
    return _multi_polygon_farm(farm_id, (path, holes))


def _analyze(farms):
    response = client.post(
        "/layer_analysis/analyze", json={"maps": [0], "farms": farms}
    )
    assert response.status_code == 200
    return {r["farmId"]: r["value"] for r in response.json()[0]["farmResults"]}


# Bow-ties (self-intersecting) and degenerate polygons: their area is -1
BOWTIE_ON_LOSS = [(-0.008, -0.008), (-0.002, 0.008), (-0.002, -0.008), (-0.008, 0.008)]
BOWTIE_NO_LOSS = [(0.002, -0.008), (0.008, 0.008), (0.008, -0.008), (0.002, 0.008)]
SQUARE_ON_LOSS = [
    (-0.008, -0.008),
    (-0.008, -0.002),
    (-0.002, -0.002),
    (-0.002, -0.008),
]
SQUARE_OUTSIDE = [(1.0, 1.0), (1.0, 1.001), (1.001, 1.001), (1.001, 1.0)]


@pytest.mark.parametrize(
    "path",
    [
        pytest.param(BOWTIE_ON_LOSS, id="bow-tie touching loss"),
        pytest.param(BOWTIE_NO_LOSS, id="bow-tie touching no loss"),
        pytest.param([(-0.005, -0.005)], id="1 vertex"),
        pytest.param([(-0.008, -0.008), (-0.002, -0.002)], id="2 vertices"),
        pytest.param(
            [(-0.008, -0.008), (-0.005, -0.005), (-0.002, -0.002)], id="collinear"
        ),
        pytest.param(SQUARE_OUTSIDE, id="outside the raster"),
    ],
)
def test_analyze_unmeasurable_farm_gets_none(maps_root, path):
    _write_loss_layer(maps_root)
    results = _analyze([_polygon_farm("bad", path)])
    assert results["bad"] is None


def test_analyze_bad_farm_leaves_the_others_intact(maps_root):
    _write_loss_layer(maps_root)
    results = _analyze(
        [
            _polygon_farm("good", SQUARE_ON_LOSS),
            _polygon_farm("bowtie", BOWTIE_ON_LOSS),
            _polygon_farm("single", [(-0.005, -0.005)]),
        ]
    )
    assert results["good"] == 1.0
    assert results["bowtie"] is None
    assert results["single"] is None


# F-VALIDACION: a rectangle whose edges run along the centres of a 5 x 4 block of
# real GFW pixels (a crop of app/maps' gfw.tif with its grid). Of those pixels, 2
# loss pixels lie whole inside it, 1 is cut in half and 2 corners are cut in four.
VALIDATION_FARM = [
    (-76.8974353169, -0.2157370319),
    (-76.8963573386, -0.2157370319),
    (-76.8963573386, -0.2165455157),
    (-76.8974353169, -0.2165455157),
]
GFW_CROP = Path(__file__).parent / "fixtures" / "gfw_validation_farm.tif"


def test_analyze_the_validation_farm_on_real_gfw_pixels(maps_root):
    path = maps_root.root / "layers" / "rasters" / "gfw.tif"
    path.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(GFW_CROP, path)
    maps_root.write_index(
        [{"id": 0, "raster_filename": "gfw.tif", "pixel_size": 30, "version": 1}]
    )

    results = _analyze([_polygon_farm("F-VALIDACION", VALIDATION_FARM)])

    # (2 + 0.5 + 0.25 + 0.25) / 12 pixels; counting whole pixels gave 5 / 12
    assert results["F-VALIDACION"] == pytest.approx(0.25, abs=1e-6)


def test_analyze_ratio_is_the_share_of_area_on_loss(maps_root):
    _write_loss_layer(maps_root)
    # The loss is the layer's west half: this square lies half on it.
    results = _analyze(
        [
            _polygon_farm(
                "half",
                [(-0.004, -0.006), (-0.004, 0.002), (0.004, 0.002), (0.004, -0.006)],
            ),
        ]
    )
    assert results["half"] == pytest.approx(0.5)


# --- /analyze: holes and parts --------------------------------------------------


def _square(west, south, east, north):
    """A rectangle in thousandths of a degree."""
    west, south, east, north = (v / 1000 for v in (west, south, east, north))
    return [(west, south), (east, south), (east, north), (west, north)]


def test_analyze_loss_inside_a_hole_doesnt_count(maps_root):
    # Loss only in the raster's central block, about (-0.002, 0.002) on each axis
    data = np.zeros((100, 100), dtype=np.uint8)
    data[40:60, 40:60] = 1
    _write_loss_layer(maps_root, data)
    results = _analyze(
        [
            # Symmetric about the equator (latitudes −0.008 to 0.008), on purpose
            _polygon_farm("ring", _square(-8, -8, 8, 8), [_square(-3, -3, 3, 3)]),
            _polygon_farm("solid", _square(-8, -8, 8, 8)),
        ]
    )
    assert results["ring"] == 0
    assert results["solid"] > 0


def test_analyze_loss_in_one_of_two_parts(maps_root):
    _write_loss_layer(maps_root)
    # Two parts of the same size: the first lies half on the loss (west half), the
    # second all east of it
    results = _analyze(
        [
            _multi_polygon_farm(
                "two-parts",
                (_square(-3, -3, 3, 3), []),
                (_square(2, 4, 8, 10), []),
            )
        ]
    )
    assert results["two-parts"] == pytest.approx(0.25)


def test_analyze_a_part_outside_the_raster(maps_root):
    _write_loss_layer(maps_root)
    # One part all on loss, the other (the same size) far outside the raster
    results = _analyze(
        [
            _multi_polygon_farm(
                "half-outside",
                (_square(-8, -8, -2, -2), []),
                (_square(200, 200, 206, 206), []),
            )
        ]
    )
    assert results["half-outside"] == pytest.approx(0.5)


def _closed(ring):
    """A ring as GeoJSON coordinates, its first vertex repeated at the end."""
    return [list(point) for point in ring + ring[:1]]


def test_generate_image_for_a_farm_with_parts_and_a_hole(maps_root):
    # The web sends a farm of several parts as a GeoJSON MultiPolygon feature
    _write_loss_layer(maps_root)
    feature = {
        "type": "Feature",
        "properties": {},
        "geometry": {
            "type": "MultiPolygon",
            "coordinates": [
                [_closed(_square(-8, -7, 0, 1)), _closed(_square(-6, -5, -2, -1))],
                [_closed(_square(2, 2, 6, 6))],
            ],
        },
    }
    response = client.post(
        "/layer_analysis/generate-image?include_satelital_background=false",
        json={"mapId": 0, "feature": feature},
    )
    assert response.status_code == 200, response.text
    image = Image.open(BytesIO(response.content))
    assert image.size == (640, 420)


# --- Invalid index entries --------------------------------------------------------


def _write_country_loss_layer(country_root, *before, **layer):
    """CO's layer 0 (the loss layer), preceded by `before` (hand-edited entries)."""
    country_root.register("CO")
    rasters = country_root.store("CO").rasters_dir
    rasters.mkdir(parents=True, exist_ok=True)
    data = np.zeros((100, 100), dtype=np.uint8)
    data[:, :50] = 1
    with rasterio.open(
        rasters / "loss.tif",
        "w",
        driver="GTiff",
        width=100,
        height=100,
        count=1,
        dtype="uint8",
        crs="EPSG:4326",
        transform=from_bounds(*LOSS_BOUNDS, 100, 100),
    ) as dst:
        dst.write(data, 1)
    entry = {"id": 0, "raster_filename": "loss.tif", "pixel_size": 30, "version": 1}
    country_root.country("CO").write_index([*before, {**entry, **layer}])


def _analyze_country(maps):
    farm = _polygon_farm("f1", SQUARE_ON_LOSS)
    return client.post(
        "/layer_analysis/analyze", json={"country": "CO", "maps": maps, "farms": [farm]}
    )


def test_analyze_skips_an_entry_without_an_id(country_root):
    _write_country_loss_layer(country_root, {"raster_filename": "x.tif"})

    response = _analyze_country([0])

    assert response.status_code == 200
    [result] = response.json()
    assert result["mapId"] == 0
    assert result["farmResults"] == [{"farmId": "f1", "value": 1.0}]


@patch("app.modules.layer_analysis.router.get_tile")
def test_tiles_skip_an_entry_without_an_id(mock_get_tile, country_root):
    _write_country_loss_layer(country_root, {"raster_filename": "x.tif"})
    mock_get_tile.side_effect = lambda *_: Image.new("RGBA", (256, 256), (0, 0, 0, 0))

    response = client.get("/layer_analysis/tiles/CO/0/dynamic/12/1/1.png")

    assert response.status_code == 200
    assert response.headers["Content-Type"] == "image/png"


def test_a_boolean_id_is_not_a_layer(country_root):
    _write_country_loss_layer(country_root, {"id": True, "raster_filename": "x.tif"})

    response = _analyze_country([1])

    assert response.status_code == 400
    assert "Unknown layers" in response.json()["detail"]


def test_analyze_refuses_a_layer_whose_version_is_invalid(country_root):
    _write_country_loss_layer(country_root, version="abc")

    response = _analyze_country([0])

    assert response.status_code == 400
    detail = response.json()["detail"]
    assert "[0]" in detail and "'version'" in detail


INVALID_RASTER_FILENAMES = [5, ["loss.tif"], True]


@pytest.mark.parametrize("raster_filename", INVALID_RASTER_FILENAMES)
@patch("app.modules.layer_analysis.router.get_tile")
def test_tiles_refuse_a_layer_whose_raster_filename_is_invalid(
    mock_get_tile, raster_filename, country_root
):
    _write_country_loss_layer(country_root, raster_filename=raster_filename)

    response = client.get("/layer_analysis/tiles/CO/0/dynamic/12/1/1.png")

    assert response.status_code == 400
    detail = response.json()["detail"]
    assert "Layer 0" in detail and "'raster_filename'" in detail
    mock_get_tile.assert_not_called()


@pytest.mark.parametrize("raster_filename", INVALID_RASTER_FILENAMES)
@patch("app.modules.layer_analysis.router.MapImageGenerator.generate")
def test_generate_image_refuses_a_layer_whose_raster_filename_is_invalid(
    mock_generate, raster_filename, country_root
):
    _write_country_loss_layer(country_root, raster_filename=raster_filename)

    response = client.post(
        IMAGE_URL,
        json={"mapId": 0, "country": "CO", "feature": GENERATE_IMAGE_FEATURE},
    )

    assert response.status_code == 400
    detail = response.json()["detail"]
    assert "Layer 0" in detail and "'raster_filename'" in detail
    mock_generate.assert_not_called()


def test_tiles_of_a_layer_without_raster_filename_are_not_found(country_root):
    _write_country_loss_layer(country_root, raster_filename=None)

    response = client.get("/layer_analysis/tiles/CO/0/dynamic/12/1/1.png")

    assert response.status_code == 404
    assert response.json() == {"detail": "Map raster not found"}


# --- the limits of one request ---------------------------------------------------


def _square_around_origin(half_side):
    return [
        (-half_side, -half_side),
        (-half_side, half_side),
        (half_side, half_side),
        (half_side, -half_side),
    ]


# About 54,000 ha: over the area limit of a farm
HUGE_SQUARE = _square_around_origin(0.105)
PARSED_POINT_RADIUS = get_point_area_and_radius(10_000)[1]


def _small_farms(count):
    return [_polygon_farm(f"F{i}", SQUARE_ON_LOSS) for i in range(count)]


def test_analyze_refuses_more_farms_than_a_request_may_carry():
    response = client.post(
        "/layer_analysis/analyze", json={"maps": [0], "farms": _small_farms(5_001)}
    )

    assert response.status_code == 422


def test_analyze_refuses_an_oversized_polygon_without_opening_a_raster(maps_root):
    _write_loss_layer(maps_root)

    with patch("app.modules.layer_analysis.router.rasterio_open") as raster_open:
        response = client.post(
            "/layer_analysis/analyze",
            json={"maps": [0], "farms": [_polygon_farm("huge", HUGE_SQUARE)]},
        )

    assert response.status_code == 400
    raster_open.assert_not_called()


def test_analyze_refuses_a_latitude_out_of_range_without_opening_a_raster(maps_root):
    _write_loss_layer(maps_root)
    tall = [(0, 0), (0, 200), (0.05, 200), (0.05, 0)]

    with patch("app.modules.layer_analysis.router.rasterio_open") as raster_open:
        response = client.post(
            "/layer_analysis/analyze",
            json={"maps": [0], "farms": [_polygon_farm("tall", tall)]},
        )

    assert response.status_code == 400
    raster_open.assert_not_called()


def test_analyze_refuses_an_oversized_point_without_opening_a_raster(maps_root):
    _write_loss_layer(maps_root)
    point = {
        "id": "wide",
        "type": "point",
        "details": {"center": {"lng": 0, "lat": 0}, "radius": 6_000},
    }

    with patch("app.modules.layer_analysis.router.rasterio_open") as raster_open:
        response = client.post(
            "/layer_analysis/analyze", json={"maps": [0], "farms": [point]}
        )

    assert response.status_code == 400
    raster_open.assert_not_called()


def test_analyze_accepts_a_point_of_exactly_the_area_limit(maps_root):
    _write_loss_layer(maps_root)
    point = {
        "id": "edge",
        "type": "point",
        "details": {"center": {"lng": 0, "lat": 0}, "radius": PARSED_POINT_RADIUS},
    }

    response = client.post(
        "/layer_analysis/analyze", json={"maps": [0], "farms": [point]}
    )

    assert response.status_code == 200


def test_analyze_keeps_null_for_a_farm_whose_geometry_cant_be_built(maps_root):
    _write_loss_layer(maps_root)

    results = _analyze(
        [
            _polygon_farm("single", [(-0.005, -0.005)]),
            _polygon_farm("good", SQUARE_ON_LOSS),
        ]
    )

    assert results == {"single": None, "good": 1.0}


def test_generate_image_refuses_an_oversized_polygon(image_generate):
    feature = {
        "geometry": {
            "type": "Polygon",
            "coordinates": [[*HUGE_SQUARE, HUGE_SQUARE[0]]],
        }
    }

    response = client.post(IMAGE_URL, json={"mapId": 1, "feature": feature})

    assert response.status_code == 400
    image_generate.assert_not_called()


def _circle_ring(vertices, radius=0.002, center=(-0.005, -0.005)):
    """A closed ring of `vertices` positions in all (the last closes the ring)."""
    count = vertices - 1
    ring = [
        (
            center[0] + radius * math.cos(2 * math.pi * i / count),
            center[1] + radius * math.sin(2 * math.pi * i / count),
        )
        for i in range(count)
    ]
    return [*ring, ring[0]]


def _two_far_squares():
    """Two squares of about 1 ha, 80 km apart: a small area over a wide extent."""
    near = [(0, 0), (0, 0.0009), (0.0009, 0.0009), (0.0009, 0)]
    far = [(0.72, 0), (0.72, 0.0009), (0.7209, 0.0009), (0.7209, 0)]
    return near, far


def test_analyze_refuses_a_farm_of_two_parts_far_apart_without_opening_a_raster(
    maps_root,
):
    _write_loss_layer(maps_root)
    near, far = _two_far_squares()

    with patch("app.modules.layer_analysis.router.rasterio_open") as raster_open:
        response = client.post(
            "/layer_analysis/analyze",
            json={
                "maps": [0],
                "farms": [_multi_polygon_farm("far", (near, ()), (far, ()))],
            },
        )

    assert response.status_code == 400
    assert "spans more than 50 km" in response.json()["detail"]
    raster_open.assert_not_called()


def test_analyze_accepts_a_long_thin_polygon_within_the_extent(maps_root):
    _write_loss_layer(maps_root)
    strip = [(0, 0), (0, 0.0045), (0.36, 0.0045), (0.36, 0)]

    response = client.post(
        "/layer_analysis/analyze",
        json={"maps": [0], "farms": [_polygon_farm("strip", strip)]},
    )

    assert response.status_code == 200


def test_analyze_refuses_a_polygon_with_too_many_vertices_without_opening_a_raster(
    maps_root,
):
    _write_loss_layer(maps_root)
    dense = _circle_ring(50_001)

    with patch("app.modules.layer_analysis.router.rasterio_open") as raster_open:
        response = client.post(
            "/layer_analysis/analyze",
            json={"maps": [0], "farms": [_polygon_farm("dense", dense)]},
        )

    assert response.status_code == 400
    assert "vertices" in response.json()["detail"]
    raster_open.assert_not_called()


def test_generate_image_refuses_a_farm_of_two_parts_far_apart(image_generate):
    near, far = _two_far_squares()
    feature = {
        "geometry": {
            "type": "MultiPolygon",
            "coordinates": [[[*near, near[0]]], [[*far, far[0]]]],
        }
    }

    response = client.post(IMAGE_URL, json={"mapId": 1, "feature": feature})

    assert response.status_code == 400
    assert "spans more than 50 km" in response.json()["detail"]
    image_generate.assert_not_called()


def test_generate_image_refuses_a_polygon_with_too_many_vertices(image_generate):
    feature = {"geometry": {"type": "Polygon", "coordinates": [_circle_ring(50_001)]}}

    response = client.post(IMAGE_URL, json={"mapId": 1, "feature": feature})

    assert response.status_code == 400
    assert "vertices" in response.json()["detail"]
    image_generate.assert_not_called()


def test_generate_image_refuses_a_multipolygon_over_the_area_limit(image_generate):
    first = [(0, 0), (0, 0.08), (0.08, 0.08), (0.08, 0)]
    second = [(0.081, 0), (0.081, 0.08), (0.161, 0.08), (0.161, 0)]
    feature = {
        "geometry": {
            "type": "MultiPolygon",
            "coordinates": [[[*first, first[0]]], [[*second, second[0]]]],
        }
    }

    response = client.post(IMAGE_URL, json={"mapId": 1, "feature": feature})

    assert response.status_code == 400
    assert "ha" in response.json()["detail"]
    image_generate.assert_not_called()


def test_analyze_refuses_more_layers_than_the_limit():
    response = client.post(
        "/layer_analysis/analyze",
        json={"country": "CO", "maps": list(range(101)), "farms": []},
    )
    assert response.status_code == 422
