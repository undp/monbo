from pydantic import BaseModel, ConfigDict, Field

from app.models.categories import LocalizedText
from app.models.fields import UploadField


class UploadReport(BaseModel):
    # Responses always include defaulted fields: mark them required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    id: str
    builtin: bool = Field(description="The EUDR report every country has")
    name: LocalizedText
    description: LocalizedText
    fields: list[UploadField]
