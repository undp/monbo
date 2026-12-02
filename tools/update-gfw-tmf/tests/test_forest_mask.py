import numpy as np
import pytest

from . import fake_ee


@pytest.fixture
def reference(make_raster, tmp_path):
    return make_raster(
        tmp_path / "reference.tif",
        np.ones((8, 8), dtype=np.uint8),
        origin=(-92.0, 14.0),
        pixel=0.5,
    )


def masked_downloader(run_module, kind, reference):
    cls = {
        "GFW": run_module.GFWForestMaskDownloader,
        "TMF": run_module.TMFForestMaskDownloader,
    }[kind]
    downloader = cls(
        project_id="project",
        countries_names=["Ecuador"],
        output_filename="out.tif",
        asset_id="LOSS_ASSET",
        forest_asset_id="JRC/GFC2020/V4",
        reference_raster=reference,
    )
    downloader.countries = fake_ee.Node("countries")
    return downloader


def masked_expression(run_module, kind, reference):
    downloader = masked_downloader(run_module, kind, reference)
    downloader.load_process_and_clip_data()
    clip = downloader.data
    assert clip.method == "clip"
    assert clip.parent.method == "updateMask"
    return clip.parent


def test_forest_mask_reads_gfc2020_map_band_forest_class(run_module, reference):
    mask = masked_expression(run_module, "GFW", reference)
    forest = mask.args[0]
    chain = forest.chain()
    assert [(n.method, n.args) for n in chain[:4]] == [
        ("Image", ("JRC/GFC2020/V4",)),
        ("select", ("Map",)),
        ("eq", (1,)),
        ("unmask", (0,)),
    ]


def test_forest_mask_resamples_with_max_reducer(run_module, reference):
    forest = masked_expression(run_module, "GFW", reference).args[0]
    resample = forest.parent
    assert resample.method == "reduceResolution"
    assert resample.kwargs["reducer"].method == "max"
    assert resample.kwargs["maxPixels"] == 1024


@pytest.mark.parametrize(
    "kind, source",
    [
        ("GFW", [("Image", ("LOSS_ASSET",)), ("select", ("lossyear",))]),
        # Not the mosaic: a mosaic has the default projection (WGS84 at 1 degree), which
        # would spread the forest mask over 1-degree cells.
        ("TMF", [("ImageCollection", ("LOSS_ASSET",)), ("first", ())]),
    ],
)
def test_forest_mask_reprojects_to_the_native_loss_projection(
    run_module, reference, kind, source
):
    forest = masked_expression(run_module, kind, reference).args[0]
    assert forest.method == "reproject"
    projection = forest.args[0]
    assert projection.method == "projection"
    assert [(n.method, n.args) for n in projection.parent.chain()] == source


def test_masked_image_is_the_binarized_loss_updated_with_the_forest(
    run_module, reference
):
    mask = masked_expression(run_module, "GFW", reference)
    assert mask.parent.method == "selfMask"
    assert mask.args[0].method == "reproject"


@pytest.mark.parametrize(
    "kind, source, baseline",
    [
        ("GFW", [("Image", ("LOSS_ASSET",)), ("select", ("lossyear",))], 20),
        ("TMF", [("ImageCollection", ("LOSS_ASSET",)), ("mosaic", ())], 2020),
    ],
)
def test_masked_downloaders_binarize_loss_after_the_baseline_before_the_mask(
    run_module, reference, kind, source, baseline
):
    binary = masked_expression(run_module, kind, reference).parent
    assert [(n.method, n.args) for n in binary.chain()] == source + [
        ("gt", (baseline,)),
        ("selfMask", ()),
    ]


@pytest.mark.parametrize("kind", ["GFW", "TMF"])
def test_unmasked_downloaders_keep_their_expression_and_grid(
    run_module, kind
):
    cls = {"GFW": run_module.GFWDownloader, "TMF": run_module.TMFDownloader}[kind]
    downloader = cls("project", ["Ecuador"], "out.tif", "LOSS_ASSET")
    downloader.countries = fake_ee.Node("countries")
    downloader.load_process_and_clip_data()
    methods = downloader.data.methods()
    assert "updateMask" not in methods
    assert methods[-3:] == ["gt", "selfMask", "clip"]
    assert downloader.grid is None


class TileList:
    def get(self, i):
        return fake_ee.Node("tile", (i,))


@pytest.fixture
def exports(monkeypatch):
    import sys

    calls = []
    monkeypatch.setattr(
        sys.modules["geemap"],
        "ee_export_image",
        lambda *args, **kwargs: calls.append(kwargs),
    )
    return calls


def test_masked_downloader_exports_each_tile_on_the_reference_grid(
    run_module, reference, exports
):
    downloader = masked_downloader(run_module, "GFW", reference)
    downloader.data = fake_ee.Node("image")
    downloader.export_tile(TileList(), 3)

    (call,) = exports
    assert call["crs"] == "EPSG:4326"
    assert call["crs_transform"] == [0.5, 0, -92.0, 0, -0.5, 14.0]
    assert "scale" not in call
    assert call["filename"].endswith("part_3.tif")


def test_unmasked_downloader_still_exports_at_30_m_scale(run_module, exports):
    downloader = run_module.GFWDownloader("project", ["Ecuador"], "out.tif", "ASSET")
    downloader.data = fake_ee.Node("image")
    downloader.export_tile(TileList(), 0)

    (call,) = exports
    assert call["scale"] == 30
    assert "crs_transform" not in call
    assert "crs" not in call


def test_grid_reference_exposes_crs_transform_and_proj_win(run_module, reference):
    grid = run_module.GridReference.from_raster(reference)
    assert grid.proj_win == [-92.0, 14.0, -88.0, 10.0]
    assert (grid.width, grid.height) == (8, 8)


def test_merge_writes_the_reference_extent_even_when_tiles_cover_less(
    run_module, make_raster, reference
):
    downloader = masked_downloader(run_module, "GFW", reference)
    tile = np.ones((4, 4), dtype=np.uint8)
    make_raster(downloader.get_download_part_filename(0), tile, origin=(-91.0, 13.0), pixel=0.5)

    downloader.merge_and_compress_tiles()

    from osgeo import gdal

    merged = gdal.Open(downloader.output_filename)
    assert (merged.RasterXSize, merged.RasterYSize) == (8, 8)
    assert merged.GetGeoTransform() == (-92.0, 0.5, 0.0, 14.0, 0.0, -0.5)
    assert int(merged.GetRasterBand(1).ReadAsArray().sum()) == 16
