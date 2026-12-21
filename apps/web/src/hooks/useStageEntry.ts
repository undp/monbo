import { useCallback, useContext, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { DataContext } from "@/context/DataContext";
import { localizedPath } from "@/utils/languageChange";
import { useModuleRouter } from "./useModuleRouter";

export type EntryStage = 1 | 2;

const STAGES = {
  1: {
    path: "/polygons-validation",
    title: "home:sameDataModal:polygonValidation:title",
    description: "home:sameDataModal:polygonValidation:description",
  },
  2: {
    path: "/territorial-analysis",
    title: "home:sameDataModal:territorialAnalysis:title",
    description: "home:sameDataModal:territorialAnalysis:description",
  },
} as const;

/**
 * Opening stage 1 or 2 from the start page. Without a country it asks for one
 * (`countryPrompt`, resuming the stage's upload page) and goes nowhere. Without farms it goes to the stage's
 * upload page. With farms loaded it first asks, through `modal` (props for
 * ActionModal), whether to continue with the same data or upload new data.
 */
export function useStageEntry(stage: EntryStage) {
  const { path, title, description } = STAGES[stage];
  const {
    farmsData,
    selectedCountry,
    setCountryPrompt,
    polygonsValidationResults,
    territorialAnalysisResults,
    resetAnalysis,
  } = useContext(DataContext);
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const goToStage = useModuleRouter(path);
  const [isOpen, setIsOpen] = useState(false);

  const enter = useCallback(() => {
    if (!selectedCountry)
      setCountryPrompt({ type: "navigate", path: `${path}/upload-data` });
    else if (farmsData) setIsOpen(true);
    else goToStage();
  }, [farmsData, goToStage, selectedCountry, path, setCountryPrompt]);

  // The same data can't continue into a stage whose results it lacks while the
  // other stage has them (e.g. analysed directly, without a validation).
  const sameDataDisabled =
    stage === 1
      ? !polygonsValidationResults && !!territorialAnalysisResults
      : !!polygonsValidationResults && !territorialAnalysisResults;

  const modal = {
    maxWidth: "md" as const,
    isOpen,
    title: t(title),
    description: t(description),
    handleClose: () => setIsOpen(false),
    actions: [
      {
        title: t("home:sameDataModal:uploadNewData"),
        handler: () => {
          resetAnalysis();
          router.push(localizedPath(`${path}/upload-data`, i18n.language));
        },
        variant: "outlined" as const,
      },
      {
        title: t("home:sameDataModal:sameData"),
        handler: goToStage,
        variant: "contained" as const,
        disabled: sameDataDisabled,
      },
    ],
  };

  return { enter, modal };
}
