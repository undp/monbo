import { useCallback, useContext } from "react";
import { saveAs } from "file-saver";
import { useTranslation } from "react-i18next";
import { DataContext } from "@/context/DataContext";
import { useUploadFields } from "@/hooks/useUploadFields";
import {
  buildUploadTemplate,
  templateColumns,
  type TemplateLanguage,
  type TemplateVariant,
  uploadTemplateFileName,
} from "@/utils/uploadTemplate";

export type TemplateDownloadStatus = "loading" | "unavailable" | "ready";

/**
 * The selected country's upload template: whether it can be downloaded now and the
 * download itself. It is never taken from a static file.
 */
export function useUploadTemplateDownload(variant: TemplateVariant): {
  status: TemplateDownloadStatus;
  country: string | null;
  download: () => Promise<void>;
} {
  const { t, i18n } = useTranslation();
  const { selectedCountry } = useContext(DataContext);
  const { fields, error } = useUploadFields();
  const language: TemplateLanguage = i18n.language === "en" ? "en" : "es";

  const status: TemplateDownloadStatus = error
    ? "unavailable"
    : selectedCountry === null || fields === null
      ? "loading"
      : "ready";

  const download = useCallback(async () => {
    if (selectedCountry === null || fields === null) return;
    const blob = await buildUploadTemplate(
      templateColumns(fields, variant, t, language),
      t,
      language
    );
    saveAs(blob, uploadTemplateFileName(selectedCountry, language, variant));
  }, [fields, language, selectedCountry, t, variant]);

  return { status, country: selectedCountry, download };
}
