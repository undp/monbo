"use client";

import { Box, type SxProps, type Theme } from "@mui/material";
import { useTranslation } from "react-i18next";
import { FONT_SIZE } from "@/config/typeScale";
import { useUploadTemplateDownload } from "@/hooks/useUploadTemplateDownload";
import { getCountryName } from "@/utils/countries";
import type { TemplateVariant } from "@/utils/uploadTemplate";

interface Props {
  variant: TemplateVariant;
  label: React.ReactNode;
  sx?: SxProps<Theme>;
  icon?: React.ReactNode;
}

/**
 * Downloads the selected country's generated template. Disabled while the country's
 * fields load, and, with a message, when they could not be loaded.
 */
export const TemplateDownloadButton: React.FC<Props> = ({
  variant,
  label,
  sx,
  icon,
}) => {
  const { t, i18n } = useTranslation();
  const { status, country, download } = useUploadTemplateDownload(variant);
  const countryName = country
    ? (getCountryName(country, i18n.language === "en" ? "en" : "es") ?? country)
    : "";

  return (
    <>
      <Box
        component="button"
        type="button"
        disabled={status !== "ready"}
        aria-busy={status === "loading"}
        onClick={() => void download()}
        sx={[
          {
            padding: 0,
            border: "none",
            background: "none",
            font: "inherit",
            "&:disabled": { opacity: 0.5, cursor: "default", textDecoration: "none" },
          },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      >
        {icon}
        {label}
      </Box>
      {status === "unavailable" && (
        <Box
          component="span"
          role="status"
          sx={{ flexBasis: "100%", fontSize: FONT_SIZE.xs }}
        >
          {t("common:uploadTemplate:unavailable", { country: countryName })}
        </Box>
      )}
    </>
  );
};
