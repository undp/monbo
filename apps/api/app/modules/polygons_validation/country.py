import json
from dataclasses import dataclass
from functools import cache
from typing import Any

import shapely
from shapely import STRtree
from shapely.geometry import shape
from shapely.geometry.base import BaseGeometry

from app.config.constants import COUNTRY_BOUNDARIES_PATH

from .models import FarmToValidateWithPolygon

# Guards against floating-point slivers only (0.54 m2 of a 54 ha farm); it is not a
# tolerance: any real part of a farm in another country counts.
NOISE_SHARE = 1e-6


@dataclass(frozen=True)
class CountryBoundaries:
    codes: list[str]
    geometries: list[BaseGeometry]
    tree: STRtree
    index: dict[str, int]


@cache
def load_country_boundaries() -> CountryBoundaries:
    """Loads the admin-0 boundaries once. A missing file raises: it ships in the
    image, so it is a broken build, and skipping the check would hide it."""
    with COUNTRY_BOUNDARIES_PATH.open() as file:
        features = json.load(file)["features"]
    codes = [feature["properties"]["code"] for feature in features]
    geometries = [shape(feature["geometry"]) for feature in features]
    for geometry in geometries:
        shapely.prepare(geometry)
    return CountryBoundaries(
        codes=codes,
        geometries=geometries,
        tree=STRtree(geometries),
        index={code: i for i, code in enumerate(codes)},
    )


def _country_shares(
    boundaries: CountryBoundaries, polygon: BaseGeometry
) -> dict[str, float]:
    """The share of the farm inside each country it touches. Planar degrees: the
    shares are only compared."""
    shares: dict[str, float] = {}
    for i in boundaries.tree.query(polygon):
        geometry = boundaries.geometries[i]
        if geometry.contains(polygon):
            share = 1.0
        else:
            share = polygon.intersection(geometry).area / polygon.area
        if share > NOISE_SHARE:
            shares[boundaries.codes[i]] = share
    return shares


def get_country_alerts(farms: list[FarmToValidateWithPolygon]) -> list[dict[str, Any]]:
    """
    Compares each farm with a declared country against that country's boundary.

    The boundaries are Natural Earth 1:50m, so the borders are approximate and a
    farm within a kilometre or two of one can be misjudged. There is no tolerance
    on purpose: every part of a farm with an area in another country counts.

    - `outside_declared_country`: no part of the farm lies in the declared country.
      `detectedCountry` is the country holding most of it, or None.
    - `crosses_border`: part lies in the declared country and part in others.

    A farm without a country, with an empty or invalid polygon (it already gets a
    geometry error, and shapely can raise on its intersections) or whose country
    is not in the boundaries can't be judged and gets no alert.
    """
    boundaries = load_country_boundaries()
    alerts: list[dict[str, Any]] = []
    for farm in farms:
        declared = farm.country
        polygon = farm.polygon
        if (
            declared is None
            or declared not in boundaries.index
            or polygon.is_empty
            or not polygon.is_valid
        ):
            continue
        shares = _country_shares(boundaries, polygon)
        ranked = sorted(shares, key=lambda code: (-shares[code], code))
        if declared not in shares:
            alerts.append(
                {
                    "type": "outside_declared_country",
                    "farmId": farm.id,
                    "declaredCountry": declared,
                    "detectedCountry": ranked[0] if ranked else None,
                }
            )
        elif len(ranked) > 1:
            alerts.append(
                {
                    "type": "crosses_border",
                    "farmId": farm.id,
                    "declaredCountry": declared,
                    "otherCountries": [code for code in ranked if code != declared],
                }
            )
    return alerts
