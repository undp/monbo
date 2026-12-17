"use client";

import { useContext, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useRouter } from "next/navigation";
import CheckCircleOutlineRoundedIcon from "@mui/icons-material/CheckCircleOutlineRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { DataContext } from "@/context/DataContext";
import { countByKind, farmValidationViews } from "@/utils/validationResults";
import { localizedPath } from "@/utils/languageChange";
import { StepFooter } from "@/components/page/flow/StepFooter";
import { SummaryStat } from "@/components/page/flow/SummaryStat";

/**
 * Closes stage 1: the farms by what the validation found, back to the upload and
 * on to the layers page, which starts nothing until "Analizar".
 */
export const PageFooter: React.FC = () => {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { farmsData, polygonsValidationResults } = useContext(DataContext);

  const { ready, review, error } = useMemo(
    () =>
      countByKind(
        farmsData && polygonsValidationResults
          ? farmValidationViews(farmsData, polygonsValidationResults)
          : []
      ),
    [farmsData, polygonsValidationResults]
  );

  return (
    <StepFooter
      wide
      label={t("flow:stepFooter.label")}
      counters={
        <>
          <SummaryStat
            icon={<CheckCircleOutlineRoundedIcon fontSize="small" />}
            count={ready}
            label={t("polygonValidation:footer.ready", { count: ready })}
          />
          <SummaryStat
            icon={<WarningAmberRoundedIcon fontSize="small" />}
            count={review}
            label={t("polygonValidation:footer.review")}
          />
          <SummaryStat
            icon={<ErrorOutlineRoundedIcon fontSize="small" />}
            count={error}
            label={t("polygonValidation:footer.error")}
          />
        </>
      }
      back={{
        label: t("polygonValidation:footer.editUpload"),
        onClick: () =>
          router.push(
            localizedPath("/polygons-validation/upload-data", i18n.language)
          ),
      }}
      primary={{
        label:
          ready > 0
            ? t("polygonValidation:footer.analyze", { count: ready })
            : t("polygonValidation:footer.toAnalysis"),
        onClick: () =>
          router.push(
            localizedPath("/territorial-analysis/layers", i18n.language)
          ),
        icon: "forward",
      }}
    />
  );
};
