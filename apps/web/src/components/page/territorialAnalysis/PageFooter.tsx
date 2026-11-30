"use client";

import { useContext, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useRouter } from "next/navigation";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import HelpOutlineRoundedIcon from "@mui/icons-material/HelpOutlineRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { DataContext } from "@/context/DataContext";
import { useVisibleDataForAnalysisPage } from "@/hooks/useVisibleDataForAnalysisPage";
import { summarizeFarmResults } from "@/utils/layerResults";
import { localizedPath } from "@/utils/languageChange";
import { StepFooter } from "@/components/page/flow/StepFooter";
import { SummaryStat } from "@/components/page/flow/SummaryStat";
import { useChangeLayers } from "./ChangeLayersButton";

/**
 * Closes stage 2: the visible farms by their result across every analysed
 * category, back to the layers page and on to the report page.
 */
export function PageFooter() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const changeLayers = useChangeLayers();
  const {
    availableCategories,
    territorialAnalysisParams: { selectedMaps },
  } = useContext(DataContext);
  const { farmsData, territorialAnalysisResults } =
    useVisibleDataForAnalysisPage();

  const counts = useMemo(
    () =>
      summarizeFarmResults(
        farmsData,
        territorialAnalysisResults,
        selectedMaps,
        availableCategories
      ),
    [farmsData, territorialAnalysisResults, selectedMaps, availableCategories]
  );

  return (
    <StepFooter
      wide
      label={t("flow:stepFooter.label")}
      counters={
        <>
          <SummaryStat
            icon={<CheckCircleOutlineRoundedIcon fontSize="small" />}
            count={counts.ok}
            label={t("territorialAnalysis:footer.ok")}
          />
          <SummaryStat
            icon={<WarningAmberRoundedIcon fontSize="small" />}
            count={counts.flagged}
            label={t("territorialAnalysis:footer.flagged")}
          />
          <SummaryStat
            icon={<HelpOutlineRoundedIcon fontSize="small" />}
            count={counts.unknown}
            label={t("territorialAnalysis:footer.unknown")}
          />
        </>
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
