import math
import random
import string
from collections import Counter
from datetime import date
from typing import Literal

import pycountry
from shapely.geometry import MultiPolygon, Polygon
from shapely.geometry import Point as ShapelyPoint

from app.config.constants import FarmDefaults, RequestLimits
from app.models.farms import (
    Document,
    InputFarmData,
    PreProcessedFarmData,
    ProductionPeriod,
)
from app.modules.farms.fields import validate_farm_fields
from app.modules.layers.reports import BUILTIN_REPORT_ID
from app.modules.layers.store import get_layers_root
from app.utils.dates import parse_production_day
from app.utils.farms import (
    CoordinatesError,
    GeometryType,
    parse_farm_coordinates_string,
)
from app.utils.numbers import parse_float_string
from app.utils.refusals import refuse
from app.utils.url import is_valid_url

MAX_RANDOM_ID_BATCH = 10_000
MAX_ECHOED_DATE = 40


"""
TODO's
    - report errors referencing the object that failed
    - batch error reporting
    - unit tests
"""


def validate_locale(locale: str) -> None:
    """
    Validates that a locale follows the ISO 639-1 standard.
    """
    if locale not in ["en", "es"]:
        raise refuse(
            "invalid_locale",
            f"Invalid locale: {locale[:MAX_ECHOED_DATE]}. Must be 'en' or 'es'.",
            locale=locale[:MAX_ECHOED_DATE],
        )


def validate_unique_ids(body: list[InputFarmData]) -> None:
    """
    Validates that all farm IDs in the input list are unique.
    Raises HTTPException (400, `duplicate_ids`) if duplicate IDs are found.
    """
    # Collect all non-None IDs
    ids = [farm.id for farm in body if farm.id is not None]
    # Count occurrences
    id_counts = Counter(ids)
    # Find duplicates
    duplicates = [id_ for id_, count in id_counts.items() if count > 1]
    if duplicates:
        found = ", ".join(str(id_) for id_ in duplicates)[:MAX_ECHOED_DATE]
        raise refuse("duplicate_ids", f"Duplicate farm IDs found: {found}", ids=found)


def ensure_farm_ids(farms_data: list[InputFarmData]) -> None:
    """
    Ensures all farms have appropriate IDs based on existing data patterns.

    Args:
        farms_data (list[InputFarmData]): List of farm data objects to process

    Note:
        This function modifies the input list in-place by assigning IDs to farms that
        don't have them.

    Details:
        - If all farms have IDs: do nothing
        - If no farms have IDs: assigns sequential numeric IDs (1, 2, 3, etc)
        - If some farms have IDs: generates random unique 6-character alphanumeric IDs
          for those missing IDs
    """
    # Check if any farms have IDs
    farms_with_id = []
    farms_without_id = []
    for farm in farms_data:
        if bool(farm.id):
            farms_with_id.append(farm)
        else:
            farms_without_id.append(farm)

    all_have_ids = len(farms_with_id) == len(farms_data)
    none_have_ids = len(farms_with_id) == 0

    if all_have_ids:
        # All farms have IDs, no action needed
        return

    if none_have_ids:
        # Use range for sequential IDs
        for i, farm_data in enumerate(farms_data):
            farm_data.id = str(i + 1)
        return

    needed_ids = len(farms_without_id)

    # IMPORTANT!
    # Due to the random 6-alphanumeric chars ID generation method, the theoretical
    # maximum number of possible IDs is 2,176,782,336. In practice, generating
    # many less IDs could cause performance degradation. So the limit of records
    # this code can handle will be set to 10,000.
    if needed_ids > MAX_RANDOM_ID_BATCH:
        raise refuse(
            "too_many_farms_without_id",
            "The maximum number of farms for generating random IDs is 10,000. "
            "Please reduce the number of farms or process the data in batches.",
            max=MAX_RANDOM_ID_BATCH,
        )

    # Generate all random IDs at once
    random_ids: set[str] = set()
    while len(random_ids) < needed_ids:
        random_ids.update(
            "".join(random.choices(string.ascii_uppercase + string.digits, k=6))
            for _ in range(min(100, needed_ids - len(random_ids)))
        )
    random_ids_list = list(random_ids)

    # Assign IDs to farms that need them
    for idx, farm_data in enumerate(farms_without_id):
        farm_data.id = random_ids_list[idx]


def validate_production_period(
    farm_id: str, start_text: str, end_text: str | None
) -> ProductionPeriod:
    """
    Validates a farm's production date and optional end date.
    A blank or missing end date means a single date (`end == start`).
    Raises a coded refusal (400) naming the farm if a date is invalid or the end
    date is before the start date.
    """

    def read(
        value: str,
        label: str,
        code: Literal["invalid_production_date", "invalid_production_date_end"],
    ) -> date:
        try:
            return parse_production_day(value)
        except ValueError as exc:
            echoed = value[:MAX_ECHOED_DATE]
            raise refuse(
                code,
                f"Farm {farm_id}: invalid {label} '{echoed}'. "
                "Use yyyy-mm-dd or dd/mm/yyyy.",
                farmId=farm_id,
                value=echoed,
            ) from exc

    start = read(start_text, "production date", "invalid_production_date")
    end = (
        read(end_text, "production end date", "invalid_production_date_end")
        if end_text and end_text.strip()
        else start
    )
    if end < start:
        raise refuse(
            "production_end_before_start",
            f"Farm {farm_id}: the production end date {end} is before "
            f"the start date {start}.",
            farmId=farm_id,
            start=start.isoformat(),
            end=end.isoformat(),
        )
    return ProductionPeriod(start=start, end=end)


def validate_production_quantity(
    farm_id: str, production_quantity: str | float | int, locale: str
) -> float:
    """
    Validates and parses the production quantity in the number format of the
    locale. Returns float value or raises HTTPException if invalid.
    """
    try:
        parsed = parse_float_string(production_quantity, locale)
    except ValueError as e:
        raise refuse(
            "invalid_production_quantity",
            f"Farm {farm_id}: production quantity must be a valid number: {e}",
            farmId=farm_id,
            value=str(production_quantity)[:MAX_ECHOED_DATE],
        ) from e
    if not math.isfinite(parsed) or parsed < 0:
        value = str(production_quantity)[:MAX_ECHOED_DATE]
        raise refuse(
            "production_quantity_out_of_range",
            f"Farm {farm_id}: production quantity must be a positive, finite "
            f"number: {value}",
            farmId=farm_id,
            value=value,
        )
    return parsed


def validate_country_code(farm_id: str, country_code: str) -> str:
    """
    Validates that a country code follows the ISO 3166-1 alpha-2 standard.

    Args:
        farm_id: The farm's ID, for the refusal
        country_code: A string representing a country code to validate

    Returns:
        str: The validated country code if valid

    Raises:
        HTTPException: If the country code is not exactly 2 characters or
                      does not match a valid ISO 3166-1 alpha-2 code
    """
    country = pycountry.countries.get(alpha_2=country_code)
    if not country:
        echoed = country_code[:MAX_ECHOED_DATE]
        raise refuse(
            "invalid_country",
            f"Farm {farm_id}: '{echoed}' is not a valid ISO 3166-1 alpha-2 "
            "country code",
            farmId=farm_id,
            value=echoed,
        )

    return country_code


def validate_farm_coordinates(
    farm_id: str,
    coordinates_format: Literal["WKT", "GeoJSON"],
    geometry_type: GeometryType,
    coordinates: str,
) -> ShapelyPoint | Polygon | MultiPolygon:
    """
    Validates and parses farm coordinates string.
    Returns parsed coordinates or raises HTTPException if invalid.
    """
    try:
        return parse_farm_coordinates_string(
            coordinates_format, geometry_type, coordinates
        )
    except CoordinatesError as e:
        raise refuse(
            e.reason,
            f"Farm {farm_id}: Invalid farm coordinates: {e}",
            farmId=farm_id,
            **e.params,
        ) from e
    except ValueError as e:
        raise refuse(
            "invalid_coordinates",
            f"Farm {farm_id}: Invalid farm coordinates: {e}",
            farmId=farm_id,
        ) from e


def validate_area(
    farm_id: str, area: str | int | float | None, locale: str
) -> float | None:
    """
    Validates and parses farm area value in the number format of the locale.

    Args:
        farm_id: The farm's ID, for the refusal
        area: Area value to validate, can be string, int, float or None
        locale: Locale string for number parsing (e.g. 'en', 'es')

    Returns:
        float | None: Parsed area value in hectares, or None when the area is
        missing, blank or zero (a point then gets the default point area)

    Raises:
        HTTPException: If area value cannot be parsed as a valid number for the given
        locale, or is negative or not finite
    """
    if area is None or area == "":
        return None
    try:
        parsed = parse_float_string(area, locale)
    except ValueError as e:
        raise refuse(
            "invalid_area",
            f"Farm {farm_id}: area must be a valid number: {e}",
            farmId=farm_id,
            value=str(area)[:MAX_ECHOED_DATE],
        ) from e
    if not math.isfinite(parsed) or parsed < 0:
        value = str(area)[:MAX_ECHOED_DATE]
        raise refuse(
            "area_out_of_range",
            f"Farm {farm_id}: area must be a positive, finite number: {value}",
            farmId=farm_id,
            value=value,
        )
    return parsed if parsed != 0 else None


def validate_documents(farm_id: str, documents: list[Document]) -> list[Document]:
    """
    Validates list of document URLs.
    Raises HTTPException if any URL is invalid.
    """
    for document in documents:
        if not is_valid_url(document.url):
            echoed = document.url[:MAX_ECHOED_DATE]
            raise refuse(
                "invalid_document_url",
                f"Farm {farm_id}: invalid document URL: {echoed}",
                farmId=farm_id,
                url=echoed,
            )
    return documents


def parse_farms_validation(
    body: list[InputFarmData],
    locale: str,
    report: str = BUILTIN_REPORT_ID,
) -> list[PreProcessedFarmData]:
    """
    Validates and preprocesses a list of farm data inputs.

    Args:
        body (list[InputFarmData]): List of raw farm data to validate
        locale (str): Locale string for number parsing (e.g. 'en', 'es')
        report (str): Id of the report each farm is validated against in its country

    Returns:
        list[PreProcessedFarmData]: List of validated and preprocessed farm data

    Raises:
        HTTPException: A coded refusal (400, see `ParseRefusal`) if validation fails
        for any of the following:
            - More farms than one request may carry
            - Duplicate farm IDs (if IDs are provided)
            - Invalid production date or end date, or an end date before the start
              (only when the country's field is enabled and the farm has one)
            - Invalid production quantity number format for the given locale
            - Invalid country code (must be ISO 3166-1 alpha-2)
            - A report the farm's country doesn't publish
            - Invalid farm coordinates format
            - Invalid area number format for the given locale
            - Invalid document URLs
            - A field the farm's country made required that is empty, an unknown or
              too many `attributes`, or a custom value of the wrong type or too long
    """
    if len(body) > RequestLimits.MAX_FARMS_PER_REQUEST:
        raise refuse(
            "too_many_farms",
            f"A request takes at most {RequestLimits.MAX_FARMS_PER_REQUEST} farms",
            max=RequestLimits.MAX_FARMS_PER_REQUEST,
        )

    validate_unique_ids(body)

    # Ensure all farms have appropriate IDs
    ensure_farm_ids(body)

    data = []
    reports_by_country: dict[str, tuple[list[dict], frozenset[str]]] = {}

    for farm in body:
        farm_id = str(farm.id)
        farm_coordinates = validate_farm_coordinates(
            farm_id, farm.coordinatesFormat, farm.geometryType, farm.farmCoordinates
        )
        area = validate_area(farm_id, farm.area, locale)
        country = validate_country_code(farm_id, farm.country)
        country_key = country.upper()
        if country_key not in reports_by_country:
            reported = get_layers_root().country_report(country_key, report)
            if reported is None:
                raise refuse(
                    "unknown_report",
                    f"Farm {farm_id}: the report '{report}' is not available in "
                    f"{country_key}.",
                    farmId=farm_id,
                    report=report,
                    country=country_key,
                )
            reports_by_country[country_key] = reported
        report_fields, dropped_keys = reports_by_country[country_key]
        farm_fields = validate_farm_fields(farm, report_fields, locale, dropped_keys)
        data.append(
            PreProcessedFarmData(
                id=farm_id,
                producerName=farm.producerName,
                productionPeriod=(
                    None
                    if farm_fields.production_date is None
                    else validate_production_period(
                        farm_id,
                        farm_fields.production_date,
                        farm_fields.production_date_end,
                    )
                ),
                productionQuantity=(
                    None
                    if farm_fields.production_quantity is None
                    else validate_production_quantity(
                        farm_id, farm_fields.production_quantity, locale
                    )
                ),
                productionQuantityUnit=farm_fields.production_quantity_unit,
                country=country,
                region=farm_fields.region,
                coordinatesFormat=farm.coordinatesFormat,
                geometryType=farm.geometryType,
                farmCoordinates=farm_coordinates,
                cropType=farm_fields.crop_type,
                association=farm_fields.association,
                area=(
                    FarmDefaults.DEFAULT_POINT_AREA_HECTARES if area is None else area
                ),
                areaEstimated=area is None,
                documents=validate_documents(farm_id, farm_fields.documents),
                origin=farm.origin,
                attributes=farm_fields.attributes,
            )
        )

    return data
