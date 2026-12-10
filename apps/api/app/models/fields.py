from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.categories import LocalizedText

CoreFieldId = Literal[
    "id",
    "producer",
    "productionDate",
    "productionDateEnd",
    "production",
    "coordinates",
    "area",
    "cropType",
]
BuiltinFieldId = Literal["region", "association", "documents"]
CustomFieldType = Literal["text", "number", "date", "link"]


class _UploadFieldBase(BaseModel):
    # Responses always include defaulted fields: mark them required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    label: LocalizedText
    enabled: bool
    required: bool = Field(
        description="Effective: false whenever the field is disabled"
    )
    inReport: bool = Field(
        description="Effective: false whenever the field is disabled"
    )


class CoreUploadField(_UploadFieldBase):
    kind: Literal["core"] = "core"
    id: CoreFieldId


class BuiltinUploadField(_UploadFieldBase):
    kind: Literal["builtin"] = "builtin"
    id: BuiltinFieldId


class CustomUploadField(_UploadFieldBase):
    kind: Literal["custom"] = "custom"
    id: str = Field(description="The field's key, unique in its country")
    type: CustomFieldType
    example: LocalizedText | None


UploadField = Annotated[
    CoreUploadField | BuiltinUploadField | CustomUploadField,
    Field(discriminator="kind"),
]
