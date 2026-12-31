import type { components } from "@/api/schema";

// Generated from the API's OpenAPI (`pnpm contracts`); don't edit the shapes here.
export type OverlapData = components["schemas"]["OverlapData"];
export type ValidateFarmsResponse = components["schemas"]["PolygonInconsistenciesResponse"];
// Discriminated on `type`: overlap, invalid_geometry, empty_polygon, polygon_with_holes
// or point_area_over_limit
export type InconsistentPolygonData = ValidateFarmsResponse["inconsistencies"][number];
// A farm outside its declared country, or across a border: a warning, not a status
export type CountryAlert = ValidateFarmsResponse["countryAlerts"][number];

export type FarmValidationStatus = components["schemas"]["FarmResult"]["status"];

export const FarmValidationStatus = {
  VALID: "VALID",
  VALID_MANUALLY: "VALID_MANUALLY",
  NOT_VALID: "NOT_VALID",
} as const satisfies Record<FarmValidationStatus, FarmValidationStatus>;

export type ValidationRefusal = components["schemas"]["ValidationRefusal"];
