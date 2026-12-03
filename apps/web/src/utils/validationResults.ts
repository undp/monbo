import { FarmData } from "@/interfaces/Farm";
import {
  CountryAlert,
  FarmValidationStatus,
  InconsistentPolygonData,
  OverlapData,
  ValidateFarmsResponse,
} from "@/interfaces/PolygonValidation";
import { countryAlertOf } from "@/utils/countryAlerts";

// The stage 1 results as one table: a view per farm built from the API's
// farmResults and its pairwise inconsistencies.

export type GeometryInconsistency = Exclude<
  InconsistentPolygonData,
  { type: "overlap" }
>;

/** One overlap of a farm, seen from that farm: the other farm and the overlap. */
export interface FarmOverlap {
  neighbourId: string;
  data: OverlapData;
}

/**
 * What the farm's row says, in this order: a geometry error (it can't be analysed
 * nor validated manually), a manual validation, an overlap to review, or ready.
 */
export type FarmStatusKind =
  | "geometryError"
  | "validatedManually"
  | "overlap"
  | "ready";

export interface FarmValidationView {
  farm: FarmData;
  status: FarmValidationStatus;
  kind: FarmStatusKind;
  geometryInconsistency: GeometryInconsistency | null;
  overlaps: FarmOverlap[];
  /** A warning only: it is no input to the status, the tab or the cards. */
  countryAlert: CountryAlert | null;
}

const overlapsOf = (
  farmId: string,
  inconsistencies: ValidateFarmsResponse["inconsistencies"]
): FarmOverlap[] =>
  inconsistencies.flatMap((inconsistency) => {
    if (inconsistency.type !== "overlap" || !inconsistency.farmIds.includes(farmId))
      return [];
    const neighbourId = inconsistency.farmIds.find((id) => id !== farmId);
    return neighbourId ? [{ neighbourId, data: inconsistency.data }] : [];
  });

/** The view of each farm, in upload order. */
export const farmValidationViews = (
  farms: FarmData[],
  results: ValidateFarmsResponse
): FarmValidationView[] => {
  const statuses = new Map(
    results.farmResults.map(({ farmId, status }) => [farmId, status])
  );
  return farms.map((farm) => {
    const status = statuses.get(farm.id) ?? FarmValidationStatus.VALID;
    const geometryInconsistency =
      results.inconsistencies.find(
        (inconsistency): inconsistency is GeometryInconsistency =>
          inconsistency.type !== "overlap" && inconsistency.farmIds.includes(farm.id)
      ) ?? null;
    const overlaps = overlapsOf(farm.id, results.inconsistencies);
    const kind: FarmStatusKind = geometryInconsistency
      ? "geometryError"
      : status === FarmValidationStatus.VALID_MANUALLY
        ? "validatedManually"
        : overlaps.length > 0
          ? "overlap"
          : "ready";
    return {
      farm,
      status,
      kind,
      geometryInconsistency,
      overlaps,
      countryAlert: countryAlertOf(results.countryAlerts, farm.id),
    };
  });
};

/** The farm's status set to `status`, the others' kept. */
export const withFarmStatus = (
  results: ValidateFarmsResponse,
  farmId: string,
  status: FarmValidationStatus
): ValidateFarmsResponse => ({
  ...results,
  farmResults: results.farmResults.map((result) =>
    result.farmId === farmId ? { ...result, status } : result
  ),
});

/**
 * The results without a farm: its result, its country alert and every
 * inconsistency it is part of are dropped, and a farm left with none is valid
 * (overlaps are detected pair by pair, so this is what a new validation would
 * say). Every other status is kept, manual validations included.
 */
export const withoutFarm = (
  results: ValidateFarmsResponse,
  farmId: string
): ValidateFarmsResponse => {
  const inconsistencies = results.inconsistencies.filter(
    ({ farmIds }) => !farmIds.includes(farmId)
  );
  const flagged = new Set(inconsistencies.flatMap(({ farmIds }) => farmIds));
  return {
    farmResults: results.farmResults
      .filter((result) => result.farmId !== farmId)
      .map((result) =>
        flagged.has(result.farmId) || result.status === FarmValidationStatus.VALID
          ? result
          : { ...result, status: FarmValidationStatus.VALID }
      ),
    inconsistencies,
    countryAlerts: results.countryAlerts.filter((alert) => alert.farmId !== farmId),
  };
};

/**
 * A farm's geometry as text. It names the same farm across parses whatever ID
 * the API gives it: farms without an ID get theirs by position, or at random,
 * so deleting a row can hand a validated farm's ID to another one.
 */
export const geometryKey = (farm: FarmData): string =>
  JSON.stringify(
    farm.polygon.type === "point"
      ? [farm.polygon.details.center, farm.polygon.details.radius]
      : (farm.polygon.details?.parts ?? null)
  );

/** A farm validated manually: its ID then, and the geometries it overlapped, sorted. */
export interface ManualValidation {
  farmId: string;
  neighbours: string[];
}

/** Each farm validated manually, by its geometry. */
export type ManualValidations = Map<string, ManualValidation>;

const geometryKeys = (farms: FarmData[]) =>
  new Map(farms.map((farm) => [farm.id, geometryKey(farm)]));

const neighbourKeys = (
  farmId: string,
  inconsistencies: ValidateFarmsResponse["inconsistencies"],
  keys: Map<string, string>
) =>
  overlapsOf(farmId, inconsistencies)
    .map(({ neighbourId }) => keys.get(neighbourId) ?? `id:${neighbourId}`)
    .sort();

/** The manual validations of these results, to put back after a new validation. */
export const manualValidationsOf = (
  results: ValidateFarmsResponse | null,
  farms: FarmData[] | null
): ManualValidations => {
  if (!results || !farms) return new Map();
  const keys = geometryKeys(farms);
  return new Map(
    results.farmResults.flatMap(({ farmId, status }) => {
      const key = keys.get(farmId);
      return status === FarmValidationStatus.VALID_MANUALLY && key !== undefined
        ? [
            [
              key,
              {
                farmId,
                neighbours: neighbourKeys(farmId, results.inconsistencies, keys),
              },
            ] as const,
          ]
        : [];
    })
  );
};

const sameKeys = (a: string[], b: string[]) =>
  a.length === b.length && a.every((key, index) => key === b[index]);

/**
 * A new validation's results with the earlier manual validations put back. A
 * farm gets its validation back only if it is the same polygon (same geometry,
 * whatever its ID now), overlaps exactly the same polygons as when it was
 * validated, has no geometry error and no other farm in the list shares its
 * geometry: nobody stays validated over an overlap they didn't see, and a
 * validation never moves to another farm.
 *
 * `dropped` counts the earlier validations, each once, that now need a review:
 * the polygon is still listed but didn't get it back, or a farm with its ID is
 * listed with another geometry (an edited drawing, fixed coordinates). One that
 * is gone from the list (deleted) needs none. Telling a changed polygon from a
 * deleted one by its ID is a best effort: it can warn once too often when
 * positional IDs shift, and it misses a polygon whose geometry and ID both
 * changed (no ID in the file, coordinates fixed and a row deleted). Either way
 * the validation itself is never kept on a polygon nobody reviewed.
 */
export const reconcileManualValidations = (
  validated: ManualValidations,
  results: ValidateFarmsResponse,
  farms: FarmData[]
): { results: ValidateFarmsResponse; dropped: number } => {
  const keys = geometryKeys(farms);
  const idsPerKey = new Map<string, string[]>();
  keys.forEach((key, farmId) =>
    idsPerKey.set(key, [...(idsPerKey.get(key) ?? []), farmId])
  );
  const farmResults = results.farmResults.map((result) => {
    const key = keys.get(result.farmId);
    const before = key === undefined ? undefined : validated.get(key);
    if (!before || result.status !== FarmValidationStatus.NOT_VALID) return result;
    const hasGeometryError = results.inconsistencies.some(
      ({ type, farmIds }) => type !== "overlap" && farmIds.includes(result.farmId)
    );
    const now = neighbourKeys(result.farmId, results.inconsistencies, keys);
    return !hasGeometryError &&
      idsPerKey.get(key!)?.length === 1 &&
      sameKeys(before.neighbours, now)
      ? { ...result, status: FarmValidationStatus.VALID_MANUALLY }
      : result;
  });

  const statuses = new Map(farmResults.map(({ farmId, status }) => [farmId, status]));
  const needsReview = (farmId: string) =>
    statuses.get(farmId) === FarmValidationStatus.NOT_VALID;
  let dropped = 0;
  validated.forEach(({ farmId }, key) => {
    const sameGeometry = idsPerKey.get(key);
    if (sameGeometry) {
      // Listed still: dropped unless one of them is validated (or valid) now
      if (sameGeometry.every(needsReview)) dropped += 1;
    } else if (keys.has(farmId) && needsReview(farmId)) {
      // Its ID, on another geometry: the polygon changed
      dropped += 1;
    }
  });
  return { results: { ...results, farmResults }, dropped };
};

/** The summary cards above the results, each of them a count. */
export type ValidationKpi = "ready" | "overlap" | "error";

/**
 * Whether a farm counts in a summary card: ready to analyze (valid, or validated
 * manually), or still not valid because of an overlap or of its geometry. A farm
 * with both counts in both.
 */
export const countsInKpi = (view: FarmValidationView, kpi: ValidationKpi): boolean => {
  if (kpi === "ready") return view.status !== FarmValidationStatus.NOT_VALID;
  if (view.status !== FarmValidationStatus.NOT_VALID) return false;
  return kpi === "overlap"
    ? view.overlaps.length > 0
    : view.geometryInconsistency !== null;
};

/** The results' tabs: they split the farms, with no farm in both. */
export type ValidationTab = "valid" | "inconsistent";

const VALIDATION_TABS: ValidationTab[] = ["valid", "inconsistent"];

/** The tab a farm is in: inconsistent while it is not valid, else valid. */
export const validationTabOf = (view: FarmValidationView): ValidationTab =>
  view.status === FarmValidationStatus.NOT_VALID ? "inconsistent" : "valid";

/** The tab in the URL's `status`, or null for none (or an unknown one). */
export const parseValidationTab = (value: string | null): ValidationTab | null =>
  VALIDATION_TABS.find((tab) => tab === value) ?? null;

/** How many farms each tab holds: what the tabs and the validation's notice say. */
export const countByTab = (
  views: FarmValidationView[]
): Record<ValidationTab, number> => {
  const counts: Record<ValidationTab, number> = { valid: 0, inconsistent: 0 };
  views.forEach((view) => {
    counts[validationTabOf(view)] += 1;
  });
  return counts;
};

/** The tab to open on without a choice: the one with something to review. */
export const defaultValidationTab = (views: FarmValidationView[]): ValidationTab =>
  views.some((view) => validationTabOf(view) === "inconsistent")
    ? "inconsistent"
    : "valid";

/** The farms ready to analyze, to review (an overlap) and with a geometry error. */
export interface KindCounts {
  ready: number;
  review: number;
  error: number;
}

/**
 * Each farm counted once, so the three add up to the farms: the valid tab is
 * ready, and the inconsistent tab splits into a geometry error and the rest.
 */
export const countByKind = (views: FarmValidationView[]): KindCounts => {
  const counts: KindCounts = { ready: 0, review: 0, error: 0 };
  for (const view of views) {
    if (validationTabOf(view) === "valid") counts.ready += 1;
    else if (view.kind === "geometryError") counts.error += 1;
    else counts.review += 1;
  }
  return counts;
};
