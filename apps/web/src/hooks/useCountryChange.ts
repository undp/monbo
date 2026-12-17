import { useCallback, useContext, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { DataContext } from "@/context/DataContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import { getCountryName } from "@/utils/countries";
import { withoutLocale } from "@/utils/flowStages";
import { localizedPath } from "@/utils/languageChange";

interface CountryChangeOptions {
  // Where to go once the country is set.
  navigateTo?: string;
}

const VALIDATION_RESULTS_PAGE = "/polygons-validation";
const VALIDATION_UPLOAD_PAGE = "/polygons-validation/upload-data";

/**
 * The one way to change the analysis country. Before a territorial analysis the
 * change applies at once: farms stay, chosen layers are cleared and the validation
 * results are dropped, since their country alerts were computed for the old
 * country. A notice then asks to validate again and, from the validation results
 * page, which would have nothing to show, the user goes back to stage 1's upload.
 * After an analysis it waits for the user to confirm a restart (`pendingCountry`),
 * which drops every loaded result and goes to the start page.
 */
export function useCountryChange() {
  const {
    selectedCountry,
    setSelectedCountry,
    territorialAnalysisResults,
    polygonsValidationResults,
    resetAnalysis,
    setFarmsData,
    setPolygonsValidationResults,
    setTerritorialAnalysisParams,
    setAnalysisDraft,
    setReportGenerationParams,
    setResultComments,
  } = useContext(DataContext);
  const { openSnackbar } = useContext(SnackbarContext);
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const [pendingCountry, setPendingCountry] = useState<string | null>(null);

  const requestCountryChange = useCallback(
    (code: string, { navigateTo }: CountryChangeOptions = {}) => {
      if (code === selectedCountry) {
        if (navigateTo) router.push(navigateTo);
        return;
      }
      if (territorialAnalysisResults) {
        setPendingCountry(code);
        return;
      }
      const hadValidation = polygonsValidationResults !== null;
      setTerritorialAnalysisParams((prev) => ({ ...prev, selectedMaps: [] }));
      // Another country's layers: the next analysis starts from none.
      setAnalysisDraft(null);
      setFarmsData(
        (prev) => prev?.map((farm) => ({ ...farm, country: code })) ?? null
      );
      setResultComments({});
      setPolygonsValidationResults(null);
      setReportGenerationParams((prev) => ({
        ...prev,
        seeded: false,
        selectedMaps: [],
        selectedFarms: prev.selectedFarms.map((farm) => ({
          ...farm,
          country: code,
        })),
      }));
      setSelectedCountry(code);
      if (hadValidation) {
        const country = getCountryName(code, i18n.language as "en" | "es") ?? code;
        const message = t("common:countrySelection:validationCleared", { country });
        openSnackbar({ type: "info", message });
      }
      // The results page has nothing left to show: validate again from the upload.
      const onValidationResults =
        hadValidation && withoutLocale(pathname) === VALIDATION_RESULTS_PAGE;
      const target =
        navigateTo ??
        (onValidationResults
          ? localizedPath(VALIDATION_UPLOAD_PAGE, i18n.language)
          : undefined);
      if (target) router.push(target);
    },
    [
      selectedCountry,
      territorialAnalysisResults,
      polygonsValidationResults,
      setFarmsData,
      setPolygonsValidationResults,
      setSelectedCountry,
      setTerritorialAnalysisParams,
      setAnalysisDraft,
      setReportGenerationParams,
      setResultComments,
      openSnackbar,
      t,
      i18n.language,
      pathname,
      router,
    ]
  );

  const confirmRestart = useCallback(() => {
    if (!pendingCountry) return;
    resetAnalysis();
    setSelectedCountry(pendingCountry);
    setPendingCountry(null);
    router.push(localizedPath("/", i18n.language));
  }, [pendingCountry, resetAnalysis, setSelectedCountry, router, i18n.language]);

  const cancelRestart = useCallback(() => setPendingCountry(null), []);

  return { requestCountryChange, pendingCountry, confirmRestart, cancelRestart };
}
