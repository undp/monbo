"use client";

import { Box } from "@mui/material";
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import { useContext } from "react";
import { useTranslation } from "react-i18next";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { CountryFileDownloadButton } from "@/components/reusable/CountryFileDownloadButton";
import { FONT_SIZE } from "@/config/typeScale";
import { DataContext } from "@/context/DataContext";
import { useUploadFields } from "@/hooks/useUploadFields";
import { getCountryName } from "@/utils/countries";
import { HOW_TO_LINK, HowToLink } from "./uploadStepStyles";

interface Props {
  /** The chosen method's steps, in order. */
  steps: string[];
  /** Its template and example. */
  links: HowToLink[];
  /** A line under the links, e.g. why a file is not offered. */
  note?: string;
  /** The geo file's "which fields" help, for that method only. */
  onFieldsHelp?: () => void;
}

/** The "how to" panel of the chosen upload method: its steps and its links. */
export const HowToSteps: React.FC<Props> = ({ steps, links, note, onFieldsHelp }) => {
  const { t, i18n } = useTranslation();
  const { selectedCountry } = useContext(DataContext);
  const { error: fieldsFailed } = useUploadFields();
  const countryName = selectedCountry
    ? (getCountryName(selectedCountry, i18n.language === "en" ? "en" : "es") ??
      selectedCountry)
    : "";
  const hasGeneratedFiles = links.some((link) => link.file);
  return (
    <Box>
      <Box
        component="h3"
        sx={{
          margin: 0,
          marginBottom: 1.5,
          fontSize: 12,
          fontWeight: 700,
          lineHeight: 1,
          letterSpacing: "0.14em",
          textTransform: "uppercase",
          color: FLOW_COLORS.muted,
        }}
      >
        {t("common:farmsUpload:howTo")}
      </Box>
      {/* In order, but with bullets: digits here read like the flow's stages. */}
      <Box
        component="ol"
        sx={{
          margin: 0,
          padding: 0,
          listStyle: "none",
          display: "flex",
          flexDirection: "column",
          gap: 1.25,
        }}
      >
        {steps.map((step) => (
          <Box
            component="li"
            key={step}
            sx={{
              display: "flex",
              alignItems: "flex-start",
              gap: 1.25,
              fontSize: 14,
              color: FLOW_COLORS.ink2,
            }}
          >
            <ChevronRightRoundedIcon
              aria-hidden
              sx={{ fontSize: 20, color: FLOW_COLORS.leafDark, marginTop: "1px" }}
            />
            {step}
          </Box>
        ))}
      </Box>
      {(links.length > 0 || onFieldsHelp || note) && (
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            columnGap: 2,
            rowGap: 1,
            marginTop: 1.75,
          }}
        >
          {links.map((link) =>
            link.file ? (
              <CountryFileDownloadButton
                key={`file-${link.file}`}
                file={link.file}
                hideUnavailable
                label={link.label}
                icon={<FileDownloadOutlinedIcon aria-hidden sx={{ fontSize: 16 }} />}
                sx={HOW_TO_LINK}
              />
            ) : (
              <Box
                component="a"
                key={link.href}
                href={link.href}
                download
                sx={HOW_TO_LINK}
              >
                {link.label}
              </Box>
            )
          )}
          {hasGeneratedFiles && fieldsFailed && (
            <Box
              component="span"
              role="status"
              sx={{ flexBasis: "100%", fontSize: FONT_SIZE.xs }}
            >
              {t("common:farmsUpload:filesUnavailable", { country: countryName })}
            </Box>
          )}
          {note && (
            <Box
              component="span"
              sx={{ flexBasis: "100%", fontSize: FONT_SIZE.xs, color: FLOW_COLORS.muted }}
            >
              {note}
            </Box>
          )}
          {onFieldsHelp && (
            <Box
              component="button"
              type="button"
              onClick={onFieldsHelp}
              sx={HOW_TO_LINK}
            >
              {t("common:farmsUpload:cards:geoData:fieldsHelp")}
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
};
