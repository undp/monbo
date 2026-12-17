import sys
import types

import pytest
from osgeo import gdal, osr

from . import fake_ee

sys.modules["ee"] = fake_ee.build_ee()
sys.modules["geemap"] = types.ModuleType("geemap")
sys.modules["geemap"].ee_export_image = lambda *args, **kwargs: None

import run  # noqa: E402

gdal.UseExceptions()


@pytest.fixture(autouse=True)
def in_tmp_dir(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)


@pytest.fixture
def run_module():
    return run


@pytest.fixture
def make_raster():
    def make(path, array, origin=(0.0, 10.0), pixel=1.0, epsg=4326):
        height, width = array.shape
        dataset = gdal.GetDriverByName("GTiff").Create(
            str(path), width, height, 1, gdal.GDT_Byte
        )
        dataset.SetGeoTransform((origin[0], pixel, 0, origin[1], 0, -pixel))
        srs = osr.SpatialReference()
        srs.ImportFromEPSG(epsg)
        dataset.SetProjection(srs.ExportToWkt())
        dataset.GetRasterBand(1).WriteArray(array)
        dataset.FlushCache()
        dataset = None
        return str(path)

    return make
