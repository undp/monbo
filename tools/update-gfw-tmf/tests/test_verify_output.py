import numpy as np
import pytest


def zeros(rows=8, cols=8):
    return np.zeros((rows, cols), dtype=np.uint8)


@pytest.fixture
def check(run_module, make_raster, tmp_path):
    def run_check(masked, reference, **masked_grid):
        reference_path = make_raster(tmp_path / "reference.tif", reference)
        masked_path = make_raster(tmp_path / "masked.tif", masked, **masked_grid)
        return run_module.verify_output(masked_path, reference_path)

    return run_check


def test_valid_subset_passes_and_returns_both_counts(check):
    reference = zeros()
    reference[0, :4] = 1
    masked = zeros()
    masked[0, :2] = 1
    assert check(masked, reference) == (2, 4)


def test_non_binary_value_fails_naming_the_pixel(check, run_module):
    reference = zeros()
    reference[3, 5] = 1
    masked = zeros()
    masked[3, 5] = 2
    with pytest.raises(run_module.OutputCheckError, match=r"binary.*row 3, col 5"):
        check(masked, reference)


def test_one_where_the_reference_has_none_fails_naming_the_pixel(check, run_module):
    reference = zeros()
    masked = zeros()
    masked[6, 2] = 1
    with pytest.raises(run_module.OutputCheckError, match=r"subset.*row 6, col 2"):
        check(masked, reference)


def test_shifted_origin_fails_the_grid_check(check, run_module):
    with pytest.raises(run_module.OutputCheckError, match="grid"):
        check(zeros(), zeros(), origin=(1.0, 10.0))


def test_different_size_fails_the_grid_check(check, run_module):
    with pytest.raises(run_module.OutputCheckError, match="grid"):
        check(zeros(8, 9), zeros())


def test_different_crs_fails_the_grid_check(check, run_module):
    with pytest.raises(run_module.OutputCheckError, match="grid"):
        check(zeros(), zeros(), epsg=3857)


def test_offending_pixel_in_the_last_block_is_caught(check, run_module):
    rows = 2050
    assert rows > run_module.CHECK_BLOCK_ROWS * 2
    reference = zeros(rows, 1)
    masked = zeros(rows, 1)
    masked[rows - 1, 0] = 1
    with pytest.raises(
        run_module.OutputCheckError, match=rf"subset.*row {rows - 1}, col 0"
    ):
        check(masked, reference)


def test_unreadable_block_fails_with_a_clear_error(check, run_module, monkeypatch):
    from osgeo import gdal

    monkeypatch.setattr(gdal.Band, "ReadAsArray", lambda self, *args: None)
    with pytest.raises(run_module.OutputCheckError, match="read check"):
        check(zeros(), zeros())
