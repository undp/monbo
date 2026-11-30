from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field

from app.config import env

router = APIRouter()


class ConfigData(BaseModel):
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    overlapThresholdPercentage: float
    deforestationThresholdPercentage: float
    monboVersion: str = Field(
        description="The deployed Monbo version, as GET /health reports it"
    )


@router.get("", response_model=ConfigData)
def get_config(request: Request):
    """
    Product settings the frontend needs, owned by the API's environment so there is a
    single place to set them, plus the deployed Monbo version. The frontend loads them
    once at startup.
    """
    return ConfigData(
        overlapThresholdPercentage=env.OVERLAP_THRESHOLD_PERCENTAGE,
        deforestationThresholdPercentage=env.DEFORESTATION_THRESHOLD_PERCENTAGE,
        monboVersion=request.app.version,
    )
