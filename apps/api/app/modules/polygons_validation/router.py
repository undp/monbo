import math
from typing import Annotated, Any

from fastapi import APIRouter, Body, HTTPException, Request

from app.config.constants import RequestLimits
from app.models.farms import FarmPolygonDetailData
from app.models.polygons import PointDetails
from app.modules.usage.tracking import note_usage
from app.utils.farm_limits import refuse_oversized_farms
from app.utils.farms import FarmDetailsMismatchError, build_farm_geometry

from .country import get_country_alerts
from .helpers import (
    TooManyOverlapsError,
    get_geometry_inconsistencies,
    get_overlap_inconsistencies,
    get_point_area_inconsistencies,
    point_area_over_limit_inconsistency,
)
from .models import (
    FarmToValidate,
    FarmToValidateWithPolygon,
    PolygonInconsistenciesResponse,
    ValidationRefusal,
    ValidationRefusalResponse,
)

router = APIRouter()

# Past this radius a point is reported as over the area limit without building
# its circle: buffering an arbitrary radius in degrees is meaningless and costly.
MAX_POINT_RADIUS_METERS = 10_000


def _point_radius(farm: FarmPolygonDetailData) -> float | None:
    details = farm.details
    if farm.type != "point" or not isinstance(details, PointDetails):
        return None
    radius = details.radius
    if not math.isfinite(radius) or radius <= 0 or not math.isfinite(radius * radius):
        raise HTTPException(
            status_code=400,
            detail=(
                f"Farm {farm.id}: a point radius must be a finite number greater "
                "than 0 whose area can be computed"
            ),
        )
    return radius


@router.post(
    "/validate",
    response_model=PolygonInconsistenciesResponse,
    name="Validate Polygons",
    responses={400: {"model": ValidationRefusalResponse}},
)
def get_polygon_inconsistencies(
    request: Request,
    body: Annotated[
        list[FarmToValidate], Body(max_length=RequestLimits.MAX_FARMS_PER_REQUEST)
    ],
) -> PolygonInconsistenciesResponse:
    """
    Validates a list of farm polygons by checking for overlaps and geometry
    inconsistencies.

    Args:
        body (list[FarmToValidate]): List of farm polygons to validate, each with
            an optional declared country.

    Returns:
        PolygonInconsistenciesResponse: A response object containing:
            - farmResults (list[FarmResult]): A list of validation results
              for each farm, with status either "VALID" or "NOT_VALID"
            - inconsistencies (list[PolygonInconsistency]): A list of detected
              inconsistencies, which can be overlaps or geometry issues
            - countryAlerts (list[CountryAlert]): farms outside their declared
              country or across a border. Only alerts: they never change a status

    The function performs the following validations:
    1. Converts the input FarmPolygons into Shapely geometry objects
    2. Checks for overlapping polygons between farms
    3. Validates the geometry of each polygon (e.g. self-intersections)
    4. Flags points whose area is over 4 ha, which must be declared as polygons
    5. Marks farms as "NOT_VALID" if they are involved in any inconsistency
    6. Compares each farm that declares a country with that country's boundary
    """
    refuse_oversized_farms(body, include_points=False)
    farms_polygons = []
    # Farms whose polygon can't be built (a ring of 1 or 2 vertices, a point
    # radius past the cap) or that have none (a polygon without details, from an
    # empty WKT). They are reported on their own and left out of the other checks.
    unbuildable_inconsistencies: list[dict[str, Any]] = []
    for farm in body:
        if farm.type == "polygon" and farm.details is None:
            unbuildable_inconsistencies.append(
                {"type": "empty_polygon", "farmIds": [farm.id], "data": None}
            )
            continue
        radius = _point_radius(farm)
        if radius is not None and radius > MAX_POINT_RADIUS_METERS:
            unbuildable_inconsistencies.append(
                point_area_over_limit_inconsistency(farm.id, radius)
            )
            continue
        try:
            polygon = build_farm_geometry(farm)
        except FarmDetailsMismatchError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
        except ValueError:
            unbuildable_inconsistencies.append(
                {
                    "type": "invalid_geometry",
                    "farmIds": [farm.id],
                    "data": {"reason": "Too few points"},
                }
            )
            continue

        # Create farm polygon object with all details
        farms_polygons.append(
            FarmToValidateWithPolygon(
                id=farm.id,
                type=farm.type,
                details=farm.details,
                country=farm.country,
                polygon=polygon,
            )
        )

    # Initialize results with VALID status
    results = list(map(lambda x: {"farmId": x.id, "status": "VALID"}, body))

    # Create a lookup dictionary for results for O(1) access
    results_lookup = {result["farmId"]: result for result in results}

    # Get inconsistencies
    try:
        overlap_inconsistencies = get_overlap_inconsistencies(farms_polygons)
    except TooManyOverlapsError as exc:
        raise HTTPException(
            status_code=400,
            detail=ValidationRefusal(
                code="too_many_overlaps",
                message=(
                    f"Too many farms overlap or sit close together: the check "
                    f"compares at most {exc.limit} pairs of farms"
                ),
                params={"max": exc.limit},
            ).model_dump(),
        ) from exc
    geometry_inconsistencies = get_geometry_inconsistencies(farms_polygons)
    point_area_inconsistencies = get_point_area_inconsistencies(farms_polygons)

    country_alerts = get_country_alerts(farms_polygons)

    all_inconsistencies = (
        overlap_inconsistencies
        + geometry_inconsistencies
        + point_area_inconsistencies
        + unbuildable_inconsistencies
    )

    # Create a set of farm IDs involved in inconsistencies for O(1) lookup
    invalid_farm_ids = {
        farm_id
        for inconsistency in all_inconsistencies
        for farm_id in inconsistency["farmIds"]
    }

    # Update status for invalid farms
    for farm_id in invalid_farm_ids:
        results_lookup[farm_id]["status"] = "NOT_VALID"

    note_usage(
        request,
        farms=len(results),
        invalidFarms=sum(1 for result in results if result["status"] == "NOT_VALID"),
    )
    return PolygonInconsistenciesResponse.model_validate(
        {
            "farmResults": results,
            "inconsistencies": all_inconsistencies,
            "countryAlerts": country_alerts,
        }
    )
