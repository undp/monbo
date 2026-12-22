"use client";

import { Box, type SxProps, type Theme } from "@mui/material";
import { useContext } from "react";
import { useTranslation } from "react-i18next";
import { FONT_SIZE } from "@/config/typeScale";
import { DataContext } from "@/context/DataContext";
import { useCountryFileDownload } from "@/hooks/useCountryFileDownload";
import { getCountryName } from "@/utils/countries";
import type { CountryFile } from "@/utils/countryFiles";

interface Props {
  file: CountryFile;
  label: React.ReactNode;
  sx?: SxProps<Theme>;
  icon?: React.ReactNode;
  /** Shows no message when the fields failed: the page says it once for all its files. */
  hideUnavailable?: boolean;
}

/**
 * Downloads one of the selected country's generated files. Disabled while the
 * country's fields load, and, with a message, when they could not be loaded. Without a
 * country it stays enabled and a click asks for the country and resumes this download once it is chosen.
 */
export const CountryFileDownloadButton: React.FC<Props> = ({
  file,
  label,
  sx,
  icon,
  hideUnavailable,
}) => {
  const { t, i18n } = useTranslation();
  const { status, country, download } = useCountryFileDownload(file);
  const { setCountryPrompt } = useContext(DataContext);
  const countryName = country
    ? (getCountryName(country, i18n.language === "en" ? "en" : "es") ?? country)
    : "";

  return (
    <>
      <Box
        component="button"
        type="button"
        disabled={status !== "ready" && status !== "noCountry"}
        aria-busy={status === "loading"}
        onClick={() =>
          status === "noCountry"
            ? setCountryPrompt({ type: "download", file })
            : void download()
        }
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
      {status === "unavailable" && !hideUnavailable && (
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
