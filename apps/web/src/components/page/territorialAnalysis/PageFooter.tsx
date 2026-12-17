"use client";

import { useTranslation } from "react-i18next";
import { useRouter } from "next/navigation";
import { localizedPath } from "@/utils/languageChange";
import { StepFooter } from "@/components/page/flow/StepFooter";
import { useAnalysedLayers } from "@/hooks/useAnalysedLayers";
import { useVisibleDataForAnalysisPage } from "@/hooks/useVisibleDataForAnalysisPage";
import { AnalysisScopeStats } from "./AnalysisScopeStats";
import { useChangeLayers } from "./ChangeLayersButton";

/**
 * Closes stage 2: the scope of the analysis (polygons, layers and categories),
 * back to the layers page and on to the report page.
 */
export function PageFooter() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const changeLayers = useChangeLayers();
  const { farmsData } = useVisibleDataForAnalysisPage();
  const analysedLayers = useAnalysedLayers();

  return (
    <StepFooter
      wide
      label={t("flow:stepFooter.label")}
      counters={
        <AnalysisScopeStats
          polygons={farmsData.length}
          layers={analysedLayers.length}
          categories={new Set(analysedLayers.map(({ categoryId }) => categoryId)).size}
        />
      }
      back={{
        label: t("territorialAnalysis:results.changeLayers"),
        onClick: changeLayers,
      }}
      primary={{
        label: t("territorialAnalysis:footer.toReport"),
        onClick: () =>
          router.push(localizedPath("/report-generation", i18n.language)),
        icon: "forward",
      }}
    />
  );
}
