import type {
  LayerAnalysisMapResults,
  MapData,
} from "@/interfaces/LayerAnalysis";
import type { FarmData } from "@/interfaces/Farm";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import { DATE_ONLY } from "./dates";
import {
  categoryRule,
  classifyFarmInCategory,
  classifyResult,
  notAssessableAt,
  resultScale,
  type ResultClass,
} from "./layerResults";
import { reportLayerGroups } from "./reportLayers";
import { productionCoverageEnd, reportFieldPlan } from "./report/farmFields";
import type { UploadField } from "@/interfaces/UploadField";

// The report's summary page: what the PDF, the separated ZIP and the large report's
// ZIP print once for the whole report. Pure and structured-cloneable (no @react-pdf,
// no `t`): the page computes it on the main thread and the worker receives it.

export interface LayerReading {
  resultClass: ResultClass;
  /** The layer's pixel size when the farm is smaller than one pixel; null otherwise. */
  notAssessableAt: number | null;
}

export interface CategoryCell {
  resultClass: ResultClass;
  /** Every layer without a result is a farm smaller than a pixel: "Not assessable". */
  notAssessable: boolean;
}

/** A farm's result in a category: the one its sheet's category card shows. */
export const categoryCell = (layers: LayerReading[]): CategoryCell => {
  const resultClass = classifyFarmInCategory(layers.map((l) => l.resultClass));
  return {
    resultClass,
    notAssessable:
      resultClass === "unknown" &&
      layers
        .filter((l) => l.resultClass === "unknown")
        .every((l) => l.notAssessableAt !== null),
  };
};

export interface SummaryRow {
  farmId: string;
  /** "<producerId> / <producer>", either one, or null. */
  producer: string | null;
  /** Null when the production is not a positive finite number. */
  production: { amount: number; unit: string } | null;
  /** One per entry of `categories`, in the same order. */
  cells: CategoryCell[];
}

export interface ProductionTotal {
  /** As first spelled, trimmed. */
  unit: string;
  amount: number;
}

export interface SummaryCoverage {
  categoryId: string;
  incomplete: { coverageEnd: string; layerIds: number[]; farms: number }[];
  unknownLayerIds: number[];
}

export interface ReportSummary {
  farmCount: number;
  /** The three add up to `farmCount`. */
  counts: { flagged: number; ok: number; unknown: number };
  production: {
    /** False when the country keeps the production out of the report. */
    inReport: boolean;
    totals: ProductionTotal[];
    undeclared: number;
  };
  /** The report's categories (null: layers of an unknown category) and their layers. */
  categories: { categoryId: string | null; layerIds: number[] }[];
  rows: SummaryRow[];
  coverage: SummaryCoverage[];
}

/** Rounded to 15 significant digits, so 0.1 + 0.2 reads 0.3. */
export const sumDeclared = (values: number[]): number =>
  Number(values.reduce((sum, value) => sum + value, 0).toPrecision(15));

const producerOf = (farm: FarmData): string | null =>
  !!farm.producerId && !!farm.producer
    ? `${farm.producerId} / ${farm.producer}`
    : farm.producerId || farm.producer || null;

export const reportSummary = (
  farms: FarmData[],
  results: LayerAnalysisMapResults[],
  maps: MapData[],
  categories: LayerCategory[],
  uploadFields: UploadField[] | null = null
): ReportSummary => {
  const plan = reportFieldPlan(uploadFields, "es");
  const groups = reportLayerGroups(results, maps, categories);

  const rows: SummaryRow[] = farms.map((farm) => ({
    farmId: farm.id,
    producer: producerOf(farm),
    production:
      farm.production !== null && Number.isFinite(farm.production) && farm.production > 0
        ? { amount: farm.production, unit: (farm.productionQuantityUnit ?? "").trim() }
        : null,
    cells: groups.map(({ category, layers: groupLayers }) =>
      categoryCell(
        groupLayers.map((layer) => {
          const value = layer.results.farmResults.find(
            ({ farmId }) => farmId === farm.id
          )?.value;
          const scale = resultScale(farm, layer.map);
          return {
            resultClass: classifyResult(
              value,
              category ? categoryRule(category) : null,
              scale
            ),
            notAssessableAt:
              value == null || category === null ? null : notAssessableAt(scale),
          };
        })
      )
    ),
  }));

  const counts = { flagged: 0, ok: 0, unknown: 0 };
  for (const row of rows) {
    const classes = row.cells.map((cell) => cell.resultClass);
    const status = classes.includes("flagged") ? "flagged" : classes.every((c) => c === "ok") ? "ok" : "unknown";
    counts[status] += 1;
  }

  const amounts = new Map<string, { unit: string; values: number[] }>();
  let undeclared = 0;
  for (const { production } of rows) {
    if (!production) {
      undeclared += 1;
      continue;
    }
    const { amount, unit } = production;
    const key = unit.trim().toLowerCase();
    const entry = amounts.get(key) ?? { unit, values: [] };
    entry.values.push(amount);
    amounts.set(key, entry);
  }
  const totals = [...amounts.values()].map(({ unit, values }) => ({
    unit,
    amount: sumDeclared(values),
  }));

  const coverage: SummaryCoverage[] = [];
  const withPrintedPeriod = farms.some(
    (farm) => productionCoverageEnd(farm, plan) !== null
  );
  for (const { category, layers: groupLayers } of groups) {
    if (!plan.productionDate.inReport || !category?.temporal) continue;
    const incomplete: SummaryCoverage["incomplete"] = [];
    const unknownLayerIds: number[] = [];
    for (const { map } of groupLayers) {
      if (map.periodEnd === null || !DATE_ONLY.test(map.periodEnd)) {
        if (withPrintedPeriod) unknownLayerIds.push(map.id);
        continue;
      }
      const group = incomplete.find((g) => g.coverageEnd === map.periodEnd);
      if (group) group.layerIds.push(map.id);
      else
        incomplete.push({
          coverageEnd: map.periodEnd,
          layerIds: [map.id],
          farms: 0,
        });
    }
    const withFarms = incomplete
      .map((group) => ({
        ...group,
        farms: farms.filter((farm) => {
          const end = productionCoverageEnd(farm, plan);
          return end !== null && end > group.coverageEnd;
        }).length,
      }))
      .filter((group) => group.farms > 0);
    if (withFarms.length || unknownLayerIds.length)
      coverage.push({
        categoryId: category.id,
        incomplete: withFarms,
        unknownLayerIds,
      });
  }

  return {
    farmCount: farms.length,
    counts,
    production: { inReport: plan.production.inReport, totals, undeclared },
    categories: groups.map(({ category, layers: groupLayers }) => ({
      categoryId: category?.id ?? null,
      layerIds: groupLayers.map(({ id }) => id),
    })),
    rows,
    coverage,
  };
};
