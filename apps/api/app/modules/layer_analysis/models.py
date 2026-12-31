from pydantic import BaseModel, Field

from app.config.constants import RequestLimits
from app.models.farms import FarmPolygonDetailData
from app.models.maps import CountryCode


class AnalyzeBody(BaseModel):
    # The country of the layers: ids are numbered within each country. Required
    # with the per-country layout; optional with the flat one (global ids).
    country: CountryCode | None = None
    maps: list[int] = Field(max_length=RequestLimits.MAX_LAYERS_PER_REQUEST)
    farms: list[FarmPolygonDetailData] = Field(
        max_length=RequestLimits.MAX_FARMS_PER_REQUEST
    )


class FarmLayerResult(BaseModel):
    farmId: str
    value: float | None


class LayerResults(BaseModel):
    mapId: int
    # The layer version (raster) the results were computed against. Clients send it
    # back to /generate-image so a report never mixes results from different rasters.
    version: int
    farmResults: list[FarmLayerResult]
