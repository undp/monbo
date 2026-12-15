from contextlib import contextmanager
import ee
from typing import List
import os
import geemap
from concurrent.futures import ThreadPoolExecutor, as_completed
import glob
from dataclasses import dataclass
from osgeo import gdal, osr
import numpy as np
import logging
from abc import ABC, abstractmethod
from tenacity import retry, stop_after_attempt, wait_exponential


# Suppress geemap logging
logging.getLogger('geemap').setLevel(logging.ERROR)

CHECK_BLOCK_ROWS = 1024


def gfw_loss(ee, asset_id, baseline):
    """The loss's native projection and the loss after the baseline, as a self-masked 1"""
    raw = ee.Image(asset_id).select("lossyear")
    return raw.projection(), raw.gt(baseline).selfMask()


def tmf_loss(ee, asset_id, baseline):
    """The loss's native projection and the loss after the baseline, as a self-masked 1.

    A mosaic has Earth Engine's default projection (WGS84 at 1 degree), not the tiles' own,
    so the native projection comes from the collection's first image.
    """
    collection = ee.ImageCollection(asset_id)
    raw = collection.mosaic()
    return collection.first().projection(), raw.gt(baseline).selfMask()


def apply_forest_mask(ee, loss_projection, binary, forest_asset_id):
    forest = (
        ee.Image(forest_asset_id).select("Map").eq(1).unmask(0)
        .reduceResolution(reducer=ee.Reducer.max(), maxPixels=1024)
        .reproject(loss_projection)
    )
    return binary.updateMask(forest)


@dataclass(frozen=True)
class GridReference:
    crs: str
    geotransform: tuple
    width: int
    height: int

    @classmethod
    def from_raster(cls, path: str) -> "GridReference":
        dataset = gdal.Open(path)
        if dataset is None:
            raise FileNotFoundError(f"Cannot open reference raster: {path}")
        srs = osr.SpatialReference(wkt=dataset.GetProjection())
        authority, code = srs.GetAuthorityName(None), srs.GetAuthorityCode(None)
        crs = f"{authority}:{code}" if authority and code else srs.ExportToWkt()
        return cls(crs, dataset.GetGeoTransform(), dataset.RasterXSize, dataset.RasterYSize)

    @property
    def crs_transform(self) -> List[float]:
        gt = self.geotransform
        return [gt[1], 0, gt[0], 0, gt[5], gt[3]]

    @property
    def proj_win(self) -> List[float]:
        gt = self.geotransform
        return [gt[0], gt[3], gt[0] + self.width * gt[1], gt[3] + self.height * gt[5]]


class OutputCheckError(Exception):
    pass


def _same_grid(a, b) -> bool:
    return (
        a.RasterXSize == b.RasterXSize
        and a.RasterYSize == b.RasterYSize
        and osr.SpatialReference(wkt=a.GetProjection()).IsSame(
            osr.SpatialReference(wkt=b.GetProjection())
        )
        and np.allclose(a.GetGeoTransform(), b.GetGeoTransform(), rtol=0, atol=1e-12)
    )


def verify_output(path: str, reference_path: str):
    """Check a masked raster against its reference, in row blocks.

    Returns the count of 1 pixels of the output and of the reference.
    """
    logger = logging.getLogger("verify_output")
    logger.setLevel(logging.INFO)
    if not logger.handlers:
        logger.addHandler(logging.StreamHandler())
    masked_ds = gdal.Open(path)
    reference_ds = gdal.Open(reference_path)
    if masked_ds is None or reference_ds is None:
        raise OutputCheckError("grid check failed: cannot open the output or the reference")
    if not _same_grid(masked_ds, reference_ds):
        raise OutputCheckError(
            "grid check failed: CRS, geotransform or size differ from the reference "
            f"({masked_ds.RasterXSize}x{masked_ds.RasterYSize} {masked_ds.GetGeoTransform()} "
            f"vs {reference_ds.RasterXSize}x{reference_ds.RasterYSize} "
            f"{reference_ds.GetGeoTransform()})"
        )

    masked_band = masked_ds.GetRasterBand(1)
    reference_band = reference_ds.GetRasterBand(1)
    width, height = masked_ds.RasterXSize, masked_ds.RasterYSize
    masked_ones = 0
    reference_ones = 0
    for row in range(0, height, CHECK_BLOCK_ROWS):
        rows = min(CHECK_BLOCK_ROWS, height - row)
        values = masked_band.ReadAsArray(0, row, width, rows)
        reference = reference_band.ReadAsArray(0, row, width, rows)
        if values is None or reference is None:
            raise OutputCheckError(
                f"read check failed: cannot read rows {row}-{row + rows - 1} "
                "of the output or the reference"
            )

        invalid = ~np.isin(values, (0, 1))
        if np.any(invalid):
            r, c = np.argwhere(invalid)[0]
            raise OutputCheckError(
                f"binary check failed at (row {row + r}, col {c}): value {values[r, c]} is not 0 or 1"
            )

        offending = (values == 1) & (reference != 1)
        if np.any(offending):
            r, c = np.argwhere(offending)[0]
            raise OutputCheckError(
                f"subset check failed at (row {row + r}, col {c}): "
                f"the output has 1 where the reference has {reference[r, c]}"
            )

        masked_ones += int(np.count_nonzero(values == 1))
        reference_ones += int(np.count_nonzero(reference == 1))

    logger.info(f"Output checks passed: {masked_ones} pixels with 1, reference has {reference_ones}")
    return masked_ones, reference_ones


class EarthEngineDownloader(ABC):
    def __init__(self, project_id: str, countries_names: List[str], output_filename: str,
                 asset_id: str):
        if not project_id or not countries_names or not output_filename or not asset_id:
            raise ValueError("Missing required parameters")
        if not output_filename.endswith('.tif'):
            raise ValueError("Output filename must end with .tif")

        self.project_id: str = project_id
        self.countries_names: List[str] = countries_names
        self.baseline_year: int = None  # to be set by child classes
        self.gee_asset_id: str = asset_id
        self.compression: str = "LZW"
        self.max_threads: int = 10
        self.grid_scale: int = 30  # Could be modified depending on the dataset
        self.temp_dir = "temp"
        self.output_dir = "output"
        self.output_filename: str = os.path.join(self.output_dir, output_filename)
        self.countries: ee.FeatureCollection = None  # to be set when calling get_countries()
        self.data: ee.Image = None  # to be set when calling load_and_clip_data()
        self.grid: GridReference = None  # set by the forest-masked downloaders

        # Initialize logging
        self.logger = logging.getLogger(self.__class__.__name__)
        self.logger.setLevel(logging.INFO)
        if not self.logger.handlers:
            handler = logging.StreamHandler()
            formatter = logging.Formatter('%(asctime)s - %(name)s - %(levelname)s - %(message)s')
            handler.setFormatter(formatter)
            self.logger.addHandler(handler)

        # Create directories if they don't exist
        os.makedirs(self.output_dir, exist_ok=True)
        os.makedirs(self.temp_dir, exist_ok=True)

    def get_download_part_filename(self, i: int):
        return os.path.join(self.temp_dir, f"part_{i}.tif")

    def get_download_part_pattern(self):
        return os.path.join(self.temp_dir, "part_*.tif")

    def authenticate(self):
        """Authenticate and initialize Earth Engine"""
        self.logger.info("Authenticating and initializing Earth Engine")
        try:
            ee.Initialize(project=self.project_id)
            self.logger.info("✅ Done")
        except Exception as e:
            self.logger.error(f"❌ Authentication failed: {str(e)}")
            raise

    def get_countries(self):
        """Get countries from USDOS dataset"""
        self.logger.info(f"Getting countries from USDOS dataset for {len(self.countries_names)} countries")
        self.countries = ee.FeatureCollection("USDOS/LSIB_SIMPLE/2017").filter(
            ee.Filter.inList("country_na", self.countries_names)
        )
        self.logger.info("✅ Done")

    def restrict(self, loss_projection, binary):
        """Hook for subclasses that restrict the binarized loss before clipping"""
        return binary

    @abstractmethod
    def load_process_and_clip_data(self):
        """Load dataset and clip to specified countries - to be implemented by child classes"""
        pass

    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=4, max=10),
        reraise=True
    )
    def export_tile(self, tile_list, i):
        try:
            tile = ee.Feature(tile_list.get(i))

            if self.grid is None:
                geemap.ee_export_image(
                    self.data,
                    filename=self.get_download_part_filename(i),
                    scale=30,
                    region=tile.geometry(),
                    file_per_band=False,
                )
            else:
                geemap.ee_export_image(
                    self.data,
                    filename=self.get_download_part_filename(i),
                    crs=self.grid.crs,
                    crs_transform=self.grid.crs_transform,
                    region=tile.geometry(),
                    file_per_band=False,
                )
            if not os.path.exists(self.get_download_part_filename(i)):
                raise RuntimeError(f"Tile {i} was not downloaded")
        except Exception as e:
            self.logger.error(f"Failed to export tile {i}: {str(e)}")
            raise

    def download_tiles(self):
        """
        Download image in tiles using multiple threads.
        Each tile is retried up to 3 times. A tile that still fails cancels the queued
        ones and the function raises, naming the failed tiles.
        """

        self.logger.info("Downloading tiles...")

        # Check available disk space
        free_space = os.statvfs('.').f_frsize * os.statvfs('.').f_bavail
        if free_space < 1e9:  # 1GB minimum
            raise RuntimeError("Insufficient disk space for download")

        # Create a grid of like 32768x32768 pixels with the original resolution (~30m)
        proj = self.data.projection()
        tile_size = int(2400 * self.grid_scale)  # Size of each fragment in meters

        grid = self.countries.geometry().coveringGrid(proj, scale=tile_size)
        num_tiles = grid.size().getInfo()
        self.logger.info(f"Total tiles to download: {num_tiles}")

        tile_list = grid.toList(num_tiles)

        pool = ThreadPoolExecutor(max_workers=self.max_threads)
        futures = {
            pool.submit(self.export_tile, tile_list, i): i for i in range(num_tiles)
        }
        try:
            for future in as_completed(futures):
                if future.exception() is not None:
                    break
        finally:
            # Once a tile has failed for good (or on Ctrl-C), queued tiles are cancelled
            # instead of downloaded for nothing; the running ones finish.
            pool.shutdown(wait=True, cancel_futures=True)
        failed = sorted(
            i
            for future, i in futures.items()
            if not future.cancelled() and future.exception() is not None
        )
        if failed:
            raise RuntimeError(f"Failed to download tiles: {failed}")
        self.logger.info("✅ All exports completed.")

    def merge_and_compress_tiles(self):
        """Merge downloaded tiles into a single compressed GeoTIFF"""

        self.logger.info(f"Merging and compressing tiles into {self.output_filename}")
        try:
            input_files = glob.glob(self.get_download_part_pattern())
            total_input_size = sum(os.path.getsize(f) for f in input_files)
            self.logger.info(f"Total size of downloaded files: {total_input_size / 1024**3:.3f}GB")

            if not input_files:
                raise FileNotFoundError("No input tiles found to merge")

            # Build virtual dataset (VRT)
            vrt_path = os.path.join(self.temp_dir, "temp.vrt")
            vrt = gdal.BuildVRT(vrt_path, input_files)
            if vrt is None:
                raise RuntimeError("Failed to build VRT dataset")

            # Create the merged file with compression
            translate_options = {}
            if self.grid is not None:
                translate_options["projWin"] = self.grid.proj_win
            result = gdal.Translate(
                self.output_filename,
                vrt,
                format="GTiff",
                creationOptions=[f"COMPRESS={self.compression}"],
                **translate_options,
            )
            if result is None:
                raise RuntimeError("Failed to create output file")

            # Get and log the final file size
            final_size = os.path.getsize(self.output_filename)
            self.logger.info(f"Final compressed file size: {final_size / 1024**3:.3f}GB")
            compression_ratio = total_input_size / final_size
            self.logger.info(f"Compression ratio: {compression_ratio:.3f}x")
            self.logger.info("✅ Done")
        finally:
            vrt = None
            if os.path.exists(vrt_path):
                os.remove(vrt_path)

    def cleanup_tiles(self):
        """Delete all temporary tile files and the temporary folder"""
        pattern = self.get_download_part_pattern()
        self.logger.info(f"Cleaning up tiles with pattern: {pattern}")
        tile_files = glob.glob(pattern)
        if not tile_files:
            raise FileNotFoundError("No tiles found to clean up")
        for file in tile_files:
            os.remove(file)
        # Remove the empty directory
        os.rmdir(self.temp_dir)
        self.logger.info("✅ Done")

    @contextmanager
    def download_session(self):
        """Context manager to ensure cleanup of temporary files"""
        try:
            yield self
        finally:
            try:
                self.cleanup_tiles()
            except FileNotFoundError:
                self.logger.warning("No temporary files found to clean up")
            except Exception as e:
                self.logger.error(f"Error during cleanup: {e}")

    def run(self):
        """Execute the full download pipeline"""
        self.authenticate()
        self.get_countries()
        self.load_process_and_clip_data()
        # Add to both scripts before downloading:
        print("Data info:", self.data.getInfo())  # or data.getInfo() in download_gfw1.py
        print("Projection:", self.data.projection().getInfo())
        print("Scale:", self.data.projection().nominalScale().getInfo())
        with self.download_session():
            self.download_tiles()
            self.merge_and_compress_tiles()


class GFWDownloader(EarthEngineDownloader):
    def __init__(self, project_id: str, countries_names: List[str], output_filename: str,
                 asset_id: str):
        super().__init__(project_id, countries_names, output_filename, asset_id)
        self.baseline_year: int = 20  # The year in GFW is representes as 20, 21, 22, etc.

    def load_process_and_clip_data(self):
        """Load GFW dataset and clip to specified countries"""
        self.logger.info(f"Loading GFW dataset from: {self.gee_asset_id}")
        self.logger.info(f"Binarizing deforestation for baseline year: {self.baseline_year}")
        loss_projection, binary = gfw_loss(ee, self.gee_asset_id, self.baseline_year)
        self.data = self.restrict(loss_projection, binary)

        self.logger.info(f"Clipping to countries: {self.countries_names}")
        self.data = self.data.clip(self.countries)
        self.logger.info("✅ Done")


class TMFDownloader(EarthEngineDownloader):
    def __init__(self, project_id: str, countries_names: List[str], output_filename: str,
                 asset_id: str):
        super().__init__(project_id, countries_names, output_filename, asset_id)
        self.baseline_year: int = 2020

    def load_process_and_clip_data(self):
        """Load TMF dataset, process and clip to specified countries"""
        self.logger.info(f"Loading TMF dataset from: {self.gee_asset_id}")
        self.logger.info(f"Binarizing deforestation for baseline year: {self.baseline_year}")
        loss_projection, binary = tmf_loss(ee, self.gee_asset_id, self.baseline_year)
        self.data = self.restrict(loss_projection, binary)

        self.logger.info(f"Clipping to countries: {self.countries_names}")
        self.data = self.data.clip(self.countries)
        self.logger.info("✅ Done")


class ForestMaskMixin:
    """Masks the loss with the 2020 forest, exports on the reference grid and checks the output"""

    def __init__(self, project_id: str, countries_names: List[str], output_filename: str,
                 asset_id: str, forest_asset_id: str, reference_raster: str):
        super().__init__(project_id, countries_names, output_filename, asset_id)
        self.forest_asset_id: str = forest_asset_id
        self.reference_raster: str = reference_raster
        self.grid = GridReference.from_raster(reference_raster)

    def restrict(self, loss_projection, binary):
        self.logger.info(f"Masking with the 2020 forest from: {self.forest_asset_id}")
        return apply_forest_mask(ee, loss_projection, binary, self.forest_asset_id)

    def merge_and_compress_tiles(self):
        final_filename = self.output_filename
        stem, extension = os.path.splitext(final_filename)
        self.output_filename = f"{stem}.unverified{extension}"
        try:
            super().merge_and_compress_tiles()
            verify_output(self.output_filename, self.reference_raster)
            os.replace(self.output_filename, final_filename)
        except BaseException as e:
            if isinstance(e, OutputCheckError):
                self.logger.error(f"❌ {e}")
            if os.path.exists(self.output_filename):
                os.remove(self.output_filename)
            raise
        finally:
            self.output_filename = final_filename


class GFWForestMaskDownloader(ForestMaskMixin, GFWDownloader):
    pass


class TMFForestMaskDownloader(ForestMaskMixin, TMFDownloader):
    pass


def main():
    try:
        from config import CONFIG
    except ImportError:
        raise ImportError("Please create a config.py file with your settings. See config_example.py for reference.")

    target = CONFIG["EXECUTE_FOR"]
    common = dict(project_id=CONFIG["PROJECT_ID"], countries_names=CONFIG["COUNTRIES"])

    if target == "GFW":
        GFWDownloader(
            output_filename="gfw.tif", asset_id=CONFIG["GFW_ASSET_ID"], **common
        ).run()

    elif target == "TMF":
        TMFDownloader(
            output_filename="tmf.tif", asset_id=CONFIG["TMF_ASSET_ID"], **common
        ).run()

    elif target == "GFW_GFC2020":
        GFWForestMaskDownloader(
            output_filename="gfw_gfc2020.tif",
            asset_id=CONFIG["GFW_ASSET_ID"],
            forest_asset_id=CONFIG["FOREST_MASK_ASSET_ID"],
            reference_raster=CONFIG["GFW_REFERENCE_RASTER"],
            **common,
        ).run()

    elif target == "TMF_GFC2020":
        TMFForestMaskDownloader(
            output_filename="tmf_gfc2020.tif",
            asset_id=CONFIG["TMF_ASSET_ID"],
            forest_asset_id=CONFIG["FOREST_MASK_ASSET_ID"],
            reference_raster=CONFIG["TMF_REFERENCE_RASTER"],
            **common,
        ).run()
    else:
        raise ValueError(
            f"Invalid execution for: '{target}'. "
            "Must be 'GFW', 'TMF', 'GFW_GFC2020' or 'TMF_GFC2020'"
        )


if __name__ == "__main__":
    main()
