import type { TFunction } from "i18next";
import type { MapData } from "@/interfaces/LayerAnalysis";
import { formatReportDate } from "@/utils/dates";
import { coveragePeriod, coveragePeriodText } from "@/utils/layerCatalog";
import { layerResolution } from "@/utils/layerLabel";

export type LayerDetailKey =
  | "coverage"
  | "source"
  | "resolution"
  | "coveragePeriod"
  | "updateFrequency"
  | "datasetVersion"
  | "datasetReleaseDate";

export interface LayerDetail {
  key: LayerDetailKey;
  label: string;
  value: string;
}

type LayerDetailsSource = Pick<
  MapData,
  | "coverage"
  | "source"
  | "resolution"
  | "pixelSize"
  | "periodStart"
  | "periodEnd"
  | "baseline"
  | "comparedAgainst"
  | "updateFrequency"
  | "datasetVersion"
  | "datasetReleaseDate"
>;

const text = (value: string | null | undefined): string | null =>
  value?.trim() || null;

/**
 * A layer's details for the report's scope page and the details modal, in order. An unknown
 * coverage, source, resolution (the admin's text, else the one from the pixel size), period or update frequency is left out (never "N/D"); the
 * dataset version and release date say the source doesn't report them.
 */
export const layerDetails = (
  map: LayerDetailsSource,
  t: TFunction,
  language: string
): LayerDetail[] =>
  (
    [
      {
        key: "coverage",
        label: t("territorialAnalysis:mapsInfoModal:coverage"),
        value: text(map.coverage),
      },
      {
        key: "source",
        label: t("territorialAnalysis:mapsInfoModal:source"),
        value: text(map.source),
      },
      {
        key: "resolution",
        label: t("territorialAnalysis:mapsInfoModal:resolution"),
        value: layerResolution(map, language),
      },
      {
        key: "coveragePeriod",
        label: t("common:coveragePeriod:title"),
        value: coveragePeriodText(coveragePeriod(map), t, "cell"),
      },
      {
        key: "updateFrequency",
        label: t("territorialAnalysis:mapsInfoModal:updateFrequency"),
        value: text(map.updateFrequency),
      },
      {
        key: "datasetVersion",
        label: t("reportGeneration:traceability:datasetVersion"),
        value: map.datasetVersion ?? t("reportGeneration:traceability:notReported"),
      },
      {
        key: "datasetReleaseDate",
        label: t("reportGeneration:traceability:datasetReleaseDate"),
        value: map.datasetReleaseDate
          ? formatReportDate(map.datasetReleaseDate, language)
          : t("reportGeneration:traceability:notReported"),
      },
    ] as { key: LayerDetailKey; label: string; value: string | null }[]
  ).filter((detail): detail is LayerDetail => detail.value !== null);
