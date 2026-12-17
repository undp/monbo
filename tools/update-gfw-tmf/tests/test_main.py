import os
import sys
import types

import numpy as np
import pytest


def write_config(monkeypatch, **overrides):
    config = {
        "PROJECT_ID": "project",
        "COUNTRIES": ["Ecuador"],
        "EXECUTE_FOR": "GFW",
        "GFW_ASSET_ID": "GFW_ASSET",
        "TMF_ASSET_ID": "TMF_ASSET",
        "FOREST_MASK_ASSET_ID": "JRC/GFC2020/V4",
        "GFW_REFERENCE_RASTER": "gfw_reference.tif",
        "TMF_REFERENCE_RASTER": "tmf_reference.tif",
    }
    config.update(overrides)
    module = types.ModuleType("config")
    module.CONFIG = config
    monkeypatch.setitem(sys.modules, "config", module)


class Recorder:
    instances = []

    def __init__(self, **kwargs):
        self.kwargs = kwargs
        self.ran = False
        Recorder.instances.append(self)

    def run(self):
        self.ran = True


@pytest.fixture(autouse=True)
def reset_recorder():
    Recorder.instances = []


@pytest.mark.parametrize(
    "target, attribute, output, reference_key",
    [
        ("GFW_GFC2020", "GFWForestMaskDownloader", "gfw_gfc2020.tif", "GFW_REFERENCE_RASTER"),
        ("TMF_GFC2020", "TMFForestMaskDownloader", "tmf_gfc2020.tif", "TMF_REFERENCE_RASTER"),
    ],
)
def test_main_dispatches_masked_targets(
    run_module, monkeypatch, target, attribute, output, reference_key
):
    write_config(monkeypatch, EXECUTE_FOR=target)
    monkeypatch.setattr(run_module, attribute, Recorder)

    run_module.main()

    (instance,) = Recorder.instances
    assert instance.ran
    assert instance.kwargs["output_filename"] == output
    assert instance.kwargs["forest_asset_id"] == "JRC/GFC2020/V4"
    assert instance.kwargs["reference_raster"] == "%s.tif" % (
        "gfw_reference" if target.startswith("GFW") else "tmf_reference"
    )


@pytest.mark.parametrize(
    "target, attribute, output",
    [("GFW", "GFWDownloader", "gfw.tif"), ("TMF", "TMFDownloader", "tmf.tif")],
)
def test_main_keeps_dispatching_the_unmasked_targets(
    run_module, monkeypatch, target, attribute, output
):
    write_config(monkeypatch, EXECUTE_FOR=target)
    monkeypatch.setattr(run_module, attribute, Recorder)

    run_module.main()

    (instance,) = Recorder.instances
    assert instance.kwargs["output_filename"] == output
    assert "reference_raster" not in instance.kwargs


def test_main_rejects_an_unknown_target_listing_the_four(run_module, monkeypatch):
    write_config(monkeypatch, EXECUTE_FOR="nope")
    with pytest.raises(ValueError) as error:
        run_module.main()
    for target in ("GFW", "TMF", "GFW_GFC2020", "TMF_GFC2020"):
        assert f"'{target}'" in str(error.value)


@pytest.fixture
def merge_writes(monkeypatch, run_module, make_raster, tmp_path):
    def setup(merged):
        reference = np.zeros((8, 8), dtype=np.uint8)
        reference[0, 0] = 1
        reference_path = make_raster(tmp_path / "reference.tif", reference)

        def fake_merge(self):
            make_raster(self.output_filename, merged)

        monkeypatch.setattr(
            run_module.EarthEngineDownloader, "merge_and_compress_tiles", fake_merge
        )
        return run_module.GFWForestMaskDownloader(
            "project", ["Ecuador"], "out.tif", "ASSET", "JRC/GFC2020/V4", reference_path
        )

    return setup


def test_failed_check_deletes_the_output_and_propagates(merge_writes, run_module):
    merged = np.zeros((8, 8), dtype=np.uint8)
    merged[5, 5] = 1
    downloader = merge_writes(merged)

    with pytest.raises(run_module.OutputCheckError, match="subset"):
        downloader.merge_and_compress_tiles()

    assert not os.path.exists(downloader.output_filename)


def test_passing_check_keeps_the_output(merge_writes):
    merged = np.zeros((8, 8), dtype=np.uint8)
    merged[0, 0] = 1
    downloader = merge_writes(merged)

    downloader.merge_and_compress_tiles()

    assert os.path.exists(downloader.output_filename)
