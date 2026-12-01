import type { TFunction } from "i18next";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import { shortFormatDateByLanguage } from "./dates";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** How a layer's coverage compares with a farm's production period. */
export type ProductionCoverage =
  | {
      kind: "incomplete";
      months: number;
      coverageEnd: string;
      productionEnd: string;
    }
  | { kind: "unknown" };

/** A day's month as a running count, read from the text (never through Date). */
const monthIndex = (day: string) =>
  Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7));

/**
 * null when the layer covers the production period, or when the comparison doesn't
 * apply (a non-temporal or unknown category).
 */
export const productionCoverage = (
  periodEnd: string | null,
  productionEnd: string,
  category: LayerCategory | null
): ProductionCoverage | null => {
  if (!category?.temporal) return null;
  if (periodEnd === null || !ISO_DAY.test(periodEnd)) return { kind: "unknown" };
  if (productionEnd <= periodEnd) return null;
  const months = monthIndex(productionEnd) - monthIndex(periodEnd);
  return {
    kind: "incomplete",
    months: Math.max(1, months),
    coverageEnd: periodEnd,
    productionEnd,
  };
};

/** The line the report prints for a coverage result. */
export const productionCoverageText = (
  coverage: ProductionCoverage,
  t: TFunction,
  language: string
): string =>
  coverage.kind === "unknown"
    ? t("reportGeneration:productionCoverage:unknown")
    : t("reportGeneration:productionCoverage:incomplete", {
        count: coverage.months,
        coverageEnd: shortFormatDateByLanguage(coverage.coverageEnd, language),
        productionEnd: shortFormatDateByLanguage(coverage.productionEnd, language),
      });
