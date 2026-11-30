import math

from fastapi import APIRouter, HTTPException, Request

from app.models.farms import (
    FarmPolygonDetailData,
    FarmPolygonDetailDataWithPolygon,
)
from app.models.polygons import PointDetails
from app.modules.usage.tracking import note_usage
from app.utils.farms import FarmDetailsMismatchError, build_farm_geometry

from .helpers import (
    get_geometry_inconsistencies,
    get_overlap_inconsistencies,
    get_point_area_inconsistencies,
)
from .models import PolygonInconsistenciesResponse

router = APIRouter()

# The cap `generate-image` puts on the radius of a point.
MAX_POINT_RADIUS_METERS = 10_000


def _check_point_radius(farm: FarmPolygonDetailData) -> None:
    details = farm.details
    if farm.type != "point" or not isinstance(details, PointDetails):
        return
    if not math.isfinite(details.radius) or not (
        0 < details.radius <= MAX_POINT_RADIUS_METERS
    ):
        raise HTTPException(
            status_code=400,
            detail=(
                f"Farm {farm.id}: a point radius must be greater than 0 and at "
                f"most {MAX_POINT_RADIUS_METERS} meters"
            ),
        )


@router.post(
    "/validate",
    response_model=PolygonInconsistenciesResponse,
    name="Validate Polygons",
)
def get_polygon_inconsistencies(
    request: Request,
    body: list[FarmPolygonDetailData],
) -> PolygonInconsistenciesResponse:
    """
    Validates a list of farm polygons by checking for overlaps and geometry
    inconsistencies.

    Args:
        body (list[FarmPolygon]): List of farm polygons to validate.

    Returns:
        PolygonInconsistenciesResponse: A response object containing:
            - farmResults (list[FarmResult]): A list of validation results
              for each farm, with status either "VALID" or "NOT_VALID"
            - inconsistencies (list[PolygonInconsistency]): A list of detected
              inconsistencies, which can be overlaps or geometry issues

    The function performs the following validations:
    1. Converts the input FarmPolygons into Shapely geometry objects
    2. Checks for overlapping polygons between farms
    3. Validates the geometry of each polygon (e.g. self-intersections)
    4. Flags points whose area is over 4 ha, which must be declared as polygons
    5. Marks farms as "NOT_VALID" if they are involved in any inconsistency
    """
    farms_polygons = []
    # Farms whose polygon can't even be built (a ring of 1 or 2 vertices). They are
    # reported like any invalid geometry and left out of the other checks.
    unbuildable_inconsistencies = []
    for farm in body:
        _check_point_radius(farm)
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
            FarmPolygonDetailDataWithPolygon(
                id=farm.id,
                type=farm.type,
                details=farm.details,
                polygon=polygon,
            )
        )

    # Initialize results with VALID status
    results = list(map(lambda x: {"farmId": x.id, "status": "VALID"}, body))

    # Create a lookup dictionary for results for O(1) access
    results_lookup = {result["farmId"]: result for result in results}

    # Get inconsistencies
    overlap_inconsistencies = get_overlap_inconsistencies(farms_polygons)
    geometry_inconsistencies = get_geometry_inconsistencies(farms_polygons)
    point_area_inconsistencies = get_point_area_inconsistencies(farms_polygons)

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
        }
    )
