import type { TFunction } from "i18next";
import type { AnalysisDraft } from "@/context/DataContext";
import type { FarmData } from "@/interfaces/Farm";
import type { ValidateFarmsResponse } from "@/interfaces/PolygonValidation";
import { geometryErrorText } from "./geometryErrors";
import { farmValidationViews, type GeometryInconsistency } from "./validationResults";

/** Why a farm is left out of an analysis. */
export type ExclusionReason =
  | { kind: "geometry"; inconsistency: GeometryInconsistency }
  | { kind: "overlap" };

export interface ExcludedFarm {
  farmId: string;
  reason: ExclusionReason;
}

/** A farm the report lists as left out: what its section prints. */
export interface ReportExcludedFarm {
  farmId: string;
  producer: string;
  reason: ExclusionReason;
}

/** Why a farm was left out, in words. */
export const exclusionReasonText = (
  reason: ExclusionReason,
  t: TFunction,
  language: string
) =>
  reason.kind === "geometry"
    ? geometryErrorText(reason.inconsistency, t, language)
    : t("reportGeneration:excludedFarms:overlapNotValidated");

/**
 * The farms an analysis leaves out, in upload order: a farm with a geometry error
 * always, and an overlapping one that wasn't validated manually when the valid
 * subset is analysed. Without validation results nothing is known, so none.
 */
export const analysisExclusions = (
  farms: FarmData[],
  validation: ValidateFarmsResponse | null,
  subset: AnalysisDraft["polygonsSubset"]
): ExcludedFarm[] => {
  if (!validation) return [];
  return farmValidationViews(farms, validation).flatMap((view): ExcludedFarm[] => {
    if (view.kind === "geometryError" && view.geometryInconsistency)
      return [
        {
          farmId: view.farm.id,
          reason: { kind: "geometry", inconsistency: view.geometryInconsistency },
        },
      ];
    if (subset === "valid" && view.kind === "overlap")
      return [{ farmId: view.farm.id, reason: { kind: "overlap" } }];
    return [];
  });
};
