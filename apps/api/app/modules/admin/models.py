"""Admin contracts: layers, layer categories and ingestion jobs. The frontend's types
are generated from the API's OpenAPI (`pnpm contracts`), so these models are the
single source.

Field names follow the layers index (`<country>/index.json` under MAPS_ROOT), which
is what these endpoints read and write. A layer belongs to the country of the admin
session that created it, so there is no countries field. Categories use the camelCase
names of the public `LayerCategory` (`GET /categories`), so the admin and the public
app read one shape.
"""

from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.categories import (
    CategoryIcon,
    CategoryPolarity,
    LocalizedText,
    ResultLabels,
)
from app.models.fields import (
    BuiltinFieldId,
    BuiltinUploadField,
    CustomFieldType,
    UploadField,
)
from app.models.maps import CATEGORY_ID_DESCRIPTION
from app.modules.layers.categories import (
    CATEGORY_ID_PATTERN,
    COLOR_PATTERN,
    DATASET_VERSION_MAX_LENGTH,
    DESCRIPTION_MAX_LENGTH,
    ISO_DATE_PATTERN,
    LABEL_MAX_LENGTH,
    NAME_MAX_LENGTH,
    PIXEL_SIZE_MAX,
    THRESHOLD_MAX,
    THRESHOLD_MIN,
    YEAR_MAX,
    YEAR_MIN,
    CategoryIssue,
    LayerIssue,
    alias_year_problem,
    period_problem,
    stored_date,
    years_problem,
)
from app.modules.layers.fields import CUSTOM_FIELDS_MAX, EXAMPLE_MAX_LENGTH
from app.modules.layers.reports import REPORTS_MAX

YEAR = Field(default=None, ge=YEAR_MIN, le=YEAR_MAX)
SHORT_TEXT = Field(default=None, max_length=500)


class _Strict(BaseModel):
    # Unknown fields are an error, so a client can't believe it changed `enabled`
    # or `version` through the wrong endpoint.
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class LayerAttributes(_Strict):
    """What `metadata/attributes/<lang>/*.json` holds for one language."""

    name: str = Field(min_length=1, max_length=200)
    alias: str = Field(min_length=1, max_length=100)
    coverage: str | None = SHORT_TEXT
    source: str | None = SHORT_TEXT
    resolution: str | None = SHORT_TEXT
    updateFrequency: str | None = SHORT_TEXT

    @field_validator("alias")
    @classmethod
    def _alias_is_the_acronym(cls, value: str) -> str:
        problem = alias_year_problem(value)
        if problem:
            raise ValueError(problem)
        return value


class LocalizedAttributes(_Strict):
    en: LayerAttributes
    es: LayerAttributes


class LocalizedConsiderations(_Strict):
    """Markdown per language; empty or missing means no considerations."""

    en: str | None = Field(default=None, max_length=20_000)
    es: str | None = Field(default=None, max_length=20_000)


class LayerInput(_Strict):
    """Body of `POST /admin/layers` and `PUT /admin/layers/{id}`."""

    category_id: str = Field(
        pattern=CATEGORY_ID_PATTERN,
        description=(
            "A category of the session's country. Its `temporal` decides the years: "
            "both required when it is temporal, both null when it isn't."
        ),
    )
    pixel_size: float = Field(
        gt=0, le=PIXEL_SIZE_MAX, description="Pixel size in meters"
    )
    baseline: int | None = YEAR
    compared_against: int | None = YEAR
    period_start: str | None = Field(
        default=None,
        pattern=ISO_DATE_PATTERN,
        description="First day of the changes the layer counts, ISO yyyy-mm-dd.",
    )
    period_end: str | None = Field(
        default=None,
        pattern=ISO_DATE_PATTERN,
        description="Last day of the changes the layer counts, ISO yyyy-mm-dd.",
    )
    dataset_version: str | None = Field(
        default=None,
        max_length=DATASET_VERSION_MAX_LENGTH,
        description="The source dataset's version as its provider names it.",
    )
    dataset_release_date: str | None = Field(
        default=None,
        pattern=ISO_DATE_PATTERN,
        description="The source dataset's publication date, ISO yyyy-mm-dd.",
    )
    references: list[str] = Field(default_factory=list, max_length=20)
    attributes: LocalizedAttributes
    considerations: LocalizedConsiderations = Field(
        default_factory=LocalizedConsiderations
    )

    @field_validator("period_start", "period_end", "dataset_release_date")
    @classmethod
    def _iso_date(cls, value: str | None) -> str | None:
        stored_date(value)
        return value

    @field_validator("dataset_version")
    @classmethod
    def _blank_version(cls, value: str | None) -> str | None:
        return value or None

    @field_validator("references")
    @classmethod
    def _http_references(cls, references: list[str]) -> list[str]:
        cleaned = [reference.strip() for reference in references if reference.strip()]
        for reference in cleaned:
            if (
                not reference.startswith(("http://", "https://"))
                or len(reference) > 2000
            ):
                raise ValueError(f"'{reference[:80]}' is not an http(s) URL")
        return cleaned

    @model_validator(mode="after")
    def _years(self) -> "LayerInput":
        # The same rule the public listing applies to the index (`years_fit`).
        problem = years_problem(self.baseline, self.compared_against)
        if problem is not None:
            raise ValueError(problem)
        problem = period_problem(
            stored_date(self.period_start), stored_date(self.period_end)
        )
        if problem is not None:
            raise ValueError(problem)
        return self


class EnabledInput(_Strict):
    """Body of `PATCH /admin/layers/{id}`."""

    enabled: bool


class StoredAttributes(BaseModel):
    """Attributes as found on disk; lenient, since older files may lack fields."""

    # Responses always include defaulted fields: mark them required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    name: str | None = None
    alias: str | None = None
    coverage: str | None = None
    source: str | None = None
    resolution: str | None = None
    updateFrequency: str | None = None


class AdminLayer(BaseModel):
    id: int
    category_id: str = Field(description=CATEGORY_ID_DESCRIPTION)
    category_issue: CategoryIssue | None = Field(
        description=(
            "Why the layer's category doesn't resolve in its country (the layer is "
            "then hidden from the public app), or null when it does."
        )
    )
    category_enabled: bool = Field(
        description="Whether the layer's category resolves and is enabled"
    )
    layer_issue: LayerIssue | None = Field(
        description=(
            "Why the layer can't be public even with a usable category: an index "
            "field has an invalid type (`invalid_fields`), its years don't fit the "
            "category's `temporal` (`years_mismatch`), or it has no raster "
            "(`missing_raster`). Null when nothing stops it."
        )
    )
    pixel_size: float | None = Field(
        description="Pixel size in meters; null when the index holds an invalid value"
    )
    baseline: int | None
    compared_against: int | None
    period_start: str | None = Field(
        description="ISO date; null when unknown or when the index holds an invalid value"
    )
    period_end: str | None = Field(
        description="ISO date; null when unknown or when the index holds an invalid value"
    )
    dataset_version: str | None = Field(
        description="Null when unknown or when the index holds an invalid value"
    )
    dataset_release_date: str | None = Field(
        description="ISO date; null when unknown or when the index holds an invalid value"
    )
    references: list[str]
    enabled: bool
    version: int | None = Field(
        description="Raster version; null when the index holds an invalid value"
    )
    raster_filename: str | None
    has_raster: bool
    attributes: dict[str, StoredAttributes | None]
    considerations: dict[str, str | None]


# --- Layer categories -------------------------------------------------------------


class CategoryNameInput(_Strict):
    es: str = Field(min_length=1, max_length=NAME_MAX_LENGTH)
    en: str = Field(min_length=1, max_length=NAME_MAX_LENGTH)


class CategoryDescriptionInput(_Strict):
    es: str = Field(default="", max_length=DESCRIPTION_MAX_LENGTH)
    en: str = Field(default="", max_length=DESCRIPTION_MAX_LENGTH)


class CategoryLabelInput(_Strict):
    es: str = Field(min_length=1, max_length=LABEL_MAX_LENGTH)
    en: str = Field(min_length=1, max_length=LABEL_MAX_LENGTH)


class CategoryResultLabelsInput(_Strict):
    ok: CategoryLabelInput = Field(description="Result without findings")
    flagged: CategoryLabelInput = Field(description="Result with findings")


class CategoryInput(_Strict):
    """Body of `PUT /admin/categories/{id}`: every editable field of a category.
    `enabled` changes only through `PATCH`."""

    name: CategoryNameInput
    description: CategoryDescriptionInput = Field(
        default_factory=CategoryDescriptionInput
    )
    icon: CategoryIcon
    color: str = Field(pattern=COLOR_PATTERN, description="Hex color, #rrggbb")
    polarity: CategoryPolarity = Field(
        description=(
            "`avoid`: coinciding with the layer is a finding. `required`: not "
            "coinciding is. Can't change while the category has published layers."
        )
    )
    thresholdPercentage: float | None = Field(
        default=None,
        ge=THRESHOLD_MIN,
        le=THRESHOLD_MAX,
        description="The category's own threshold; null uses the global one",
    )
    resultLabels: CategoryResultLabelsInput
    temporal: bool = Field(
        description=(
            "Whether its layers have a baseline and a comparison year. Can't change "
            "while the category has any layer."
        )
    )


class CategoryCreate(CategoryInput):
    """Body of `POST /admin/categories`: no `id`. The API makes it from the Spanish
    name, unique in the country and never reused, and returns it."""


class AdminCategory(BaseModel):
    """A category as the admin sees it: like `LayerCategory`, with its own threshold
    (not resolved), its state and how many layers use it."""

    # Responses always include defaulted fields: mark them required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    id: str
    name: LocalizedText
    description: LocalizedText
    icon: CategoryIcon
    color: str
    polarity: CategoryPolarity
    thresholdPercentage: float | None = Field(
        description="The category's own threshold; null when it uses the global one"
    )
    resultLabels: ResultLabels
    temporal: bool
    enabled: bool
    layerCount: int = Field(description="Layers of the country in this category")
    publishedLayerCount: int = Field(description="Of those, the enabled ones")


class AdminCategories(BaseModel):
    """Body of `GET /admin/categories`."""

    categories: list[AdminCategory] = Field(
        description=(
            "Every category of the session's country, enabled or not, in the order "
            "`GET /categories` uses. Rejected entries are not listed."
        )
    )
    readable: bool = Field(
        description="False when the country's categories file can't be read or parsed"
    )
    errors: list[str] = Field(
        description="The problems of the country's categories file, one per entry"
    )


# --- Ingestion jobs (the JSON stored under the layers root's .jobs/) ---------------


class JobIssue(BaseModel):
    """An error or warning with a stable code; the UI translates it by code."""

    # Responses always include defaulted fields: mark them required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    code: str
    message: str
    params: dict[str, Any] = Field(default_factory=dict)


class RasterReport(BaseModel):
    crs: str
    width: int
    height: int
    bounds: list[float]
    dtype: str
    nodata: float | None
    values: list[int]
    approxResolutionM: float | None


class IngestionJob(BaseModel):
    """An ingestion job as `GET /admin/jobs/{jobId}` returns it. Fields that jobs
    saved by earlier releases may lack default to null."""

    # Responses always include defaulted fields: mark them required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    jobId: str
    country: str
    layerId: int
    status: Literal["queued", "running", "succeeded", "failed", "cancelled"]
    # While running: "validating", then "converting" (conversion, verification and
    # activation). `progress` is the fraction scanned while validating.
    phase: Literal["validating", "converting"] | None = None
    progress: float | None = None
    createdAt: str
    updatedAt: str
    requestedNodata: float | None = None
    error: JobIssue | None = None
    warnings: list[JobIssue] = Field(default_factory=list)
    report: RasterReport | None = None
    rasterFilename: str | None = None
    version: int | None = None


class JobAccepted(BaseModel):
    jobId: str


class JobCancelled(BaseModel):
    jobId: str
    cancelled: Literal[True]


class FieldLabelInput(_Strict):
    es: str = Field(min_length=1, max_length=LABEL_MAX_LENGTH)
    en: str = Field(min_length=1, max_length=LABEL_MAX_LENGTH)


class FieldExampleInput(_Strict):
    es: str = Field(min_length=1, max_length=EXAMPLE_MAX_LENGTH)
    en: str = Field(min_length=1, max_length=EXAMPLE_MAX_LENGTH)


class FieldCreate(_Strict):
    """Body of `POST /admin/reports/{report_id}/fields`: no key. The API makes it from
    the Spanish label, unique in the country (every report's fields count) and never
    reused, and returns it. The field belongs to that report only."""

    label: FieldLabelInput
    type: CustomFieldType
    example: FieldExampleInput | None = None


class BuiltinFieldAdd(_Strict):
    """Body of `POST /admin/reports/{report_id}/fields/builtin`: the suggested field
    to add to the report."""

    id: BuiltinFieldId


class FieldUpdate(_Strict):
    """Body of `PUT /admin/reports/{report_id}/fields/{key}`, a partial update: a
    property the body leaves out keeps its stored value. `enabled` changes only
    through `PATCH`.
    `type` is accepted only to refuse a change with 400: it is fixed at creation."""

    label: FieldLabelInput | None = Field(
        default=None,
        description="Omitted keeps it. Required for a custom field (null is 400); "
        "null restores the default label of `region` and `association`.",
    )
    example: FieldExampleInput | None = Field(
        default=None,
        description="Custom fields only. Omitted keeps it; null removes it.",
    )
    required: bool | None = Field(default=None, description="Omitted keeps it.")
    inReport: bool | None = Field(default=None, description="Omitted keeps it.")
    type: CustomFieldType | None = None

    @model_validator(mode="after")
    def _flags_are_not_null(self) -> "FieldUpdate":
        for name in ("required", "inReport"):
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} can be omitted but not null")
        return self


class FieldsOrderInput(_Strict):
    """Body of `PUT /admin/reports/{report_id}/fields`: the key of every field, each
    exactly once."""

    order: list[Annotated[str, Field(max_length=30)]] = Field(max_length=64)


class FieldRefusal(BaseModel):
    """A label or cap refusal of the field routes. The web translates it by `code`
    (with `params`); `message` is the English fallback. `field` is the key of the
    other field involved, `name` the clashing name and `max` the cap."""

    # Responses always include defaulted fields: mark them required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    code: Literal[
        "label_line_break",
        "label_fixed_header",
        "label_geo_name",
        "label_export_name",
        "label_used",
        "label_is_key",
        "custom_fields_cap",
    ]
    message: str
    params: dict[str, str | int] = Field(default_factory=dict)


class FieldRefusalResponse(BaseModel):
    """Body of a refused field save: a coded refusal, or the reason as a string."""

    detail: FieldRefusal | str


class ReportName(_Strict):
    es: str = Field(min_length=1, max_length=NAME_MAX_LENGTH)
    en: str = Field(min_length=1, max_length=NAME_MAX_LENGTH)


class ReportDescription(_Strict):
    es: str = Field(max_length=DESCRIPTION_MAX_LENGTH)
    en: str = Field(max_length=DESCRIPTION_MAX_LENGTH)


class ReportCreate(_Strict):
    """Body of `POST /admin/reports`: no `id`. The API makes it from the Spanish
    name, unique in the country and never reused, and returns it."""

    name: ReportName
    description: ReportDescription


class ReportUpdate(_Strict):
    """Body of `PUT /admin/reports/{id}`: what it leaves out keeps its value."""

    name: ReportName | None = None
    description: ReportDescription | None = None


class AdminReport(BaseModel):
    """A report type as the admin sees it, published or not, with its effective
    fields as `GET /reports` returns them (the builtin fields out of the report
    included, disabled)."""

    # Responses always include defaulted fields: mark them required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    id: str
    builtin: bool = Field(description="The EUDR report every country has")
    enabled: bool
    name: LocalizedText
    description: LocalizedText
    fields: list[UploadField]


class AdminReports(BaseModel):
    """A country's report types and the problems of its files."""

    # Responses always include defaulted fields: mark them required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    reports: list[AdminReport]
    readable: bool = Field(description="`reports.json` can be read")
    errors: list[str] = Field(
        description="Problems of `reports.json`, rejected reports included"
    )
    catalogueErrors: list[str] = Field(
        description="Problems of `fields.json`: the EUDR report then uses the default "
        "configuration"
    )
    reportsMax: int = REPORTS_MAX


class ReportRefusal(BaseModel):
    """A refusal of the report routes. The web translates it by `code` (with
    `params`); `message` is the English fallback. `report` is the id of the other
    report involved and `max` the cap."""

    # Responses always include defaulted fields: mark them required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    code: Literal["reports_cap", "report_name_used"]
    message: str
    params: dict[str, str | int] = Field(default_factory=dict)


class ReportRefusalResponse(BaseModel):
    """Body of a refused report save: a coded refusal, or the reason as a string."""

    detail: ReportRefusal | str


class AdminUploadFields(BaseModel):
    """The upload fields of one report as the admin sees them: the fields in the
    report in order, enabled or not, and the suggested fields it doesn't have. For
    `eudr`, the problems of the country's `fields.json`."""

    # Responses always include defaulted fields: mark them required in the OpenAPI.
    model_config = ConfigDict(json_schema_serialization_defaults_required=True)

    fields: list[UploadField] = Field(description="The fields in the report")
    availableBuiltins: list[BuiltinUploadField] = Field(
        description="The suggested fields the report doesn't have, in default order"
    )
    isDefault: bool = Field(
        description="No file, or an invalid or unreadable one: the default applies "
        "(always false for a report other than `eudr`)"
    )
    readable: bool
    errors: list[str]
    customFieldsMax: int = CUSTOM_FIELDS_MAX
