import { useCallback, useContext } from "react";
import { saveAs } from "file-saver";
import { useTranslation } from "react-i18next";
import { DataContext } from "@/context/DataContext";
import { useUploadFields } from "@/hooks/useUploadFields";
import { useUploadReports } from "@/hooks/useUploadReports";
import { buildCountryFile, type CountryFile } from "@/utils/countryFiles";
import type { TemplateLanguage } from "@/utils/uploadTemplate";

export type CountryFileStatus = "loading" | "noCountry" | "unavailable" | "ready";

/**
 * One of the selected country's generated upload files, a template or an example:
 * whether it can be downloaded now and the download itself. It is never taken from a
 * static file. `noCountry` is a country not chosen yet, as opposed to `loading`, which
 * also covers the country not being read from the tab yet.
 */
export function useCountryFileDownload(file: CountryFile): {
  status: CountryFileStatus;
  country: string | null;
  download: () => Promise<void>;
} {
  const { t, i18n } = useTranslation();
  const { selectedCountry, countryHydrated } = useContext(DataContext);
  const { fields, error } = useUploadFields();
  const { chosen } = useUploadReports();
  const language: TemplateLanguage = i18n.language === "en" ? "en" : "es";

  const status: CountryFileStatus =
    selectedCountry === null && countryHydrated
      ? "noCountry"
      : error
        ? "unavailable"
        : selectedCountry === null || fields === null
          ? "loading"
          : "ready";

  const report = chosen && !chosen.builtin ? chosen.id : null;

  const download = useCallback(async () => {
    if (selectedCountry === null || fields === null) return;
    const { blob, name } = await buildCountryFile(file, {
      fields,
      country: selectedCountry,
      t,
      language,
      report,
    });
    saveAs(blob, name);
  }, [fields, file, language, report, selectedCountry, t]);

  return { status, country: selectedCountry, download };
}
