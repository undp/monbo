"use client";

import { Box } from "@mui/material";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import { useTranslation } from "react-i18next";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { CountryFileDownloadButton } from "@/components/reusable/CountryFileDownloadButton";
import type { ProblemLine } from "@/utils/uploadSources";
import { HOW_TO_LINK } from "./uploadStepStyles";

/** A file can carry thousands of row problems: the panel lists this many. */
export const MAX_PANEL_LINES = 100;

interface UploadErrorsPanelProps {
  id: string;
  name: string;
  lines: ProblemLine[];
}

/**
 * A file's problems, one line each, inside its block: the file's own first, then
 * its rows' in order, up to `MAX_PANEL_LINES` and a count of the rest.
 */
export const UploadErrorsPanel: React.FC<UploadErrorsPanelProps> = ({
  id,
  name,
  lines,
}) => {
  const { t } = useTranslation();
  const hidden = lines.length - MAX_PANEL_LINES;
  return (
    <Box
      component="ul"
      id={id}
      aria-label={t("common:farmsUpload:errorsPanelLabel", {
        name,
        interpolation: { escapeValue: false },
      })}
      sx={{
        m: 0,
        listStyle: "none",
        padding: "10px 14px",
        display: "flex",
        flexDirection: "column",
        gap: 0.75,
        fontSize: 14,
        color: FLOW_COLORS.ink,
        backgroundColor: "#fff",
        border: `1px solid ${FLOW_COLORS.line}`,
        borderLeft: `3px solid ${FLOW_COLORS.bad}`,
        borderRadius: "10px",
        maxHeight: 280,
        overflowY: "auto",
      }}
    >
      {lines.slice(0, MAX_PANEL_LINES).map((line, at) => (
        <Box
          component="li"
          key={at}
          sx={{ display: "flex", flexWrap: "wrap", columnGap: 1.5, alignItems: "center" }}
        >
          <span>{line.text}</span>
          {line.template && (
            <CountryFileDownloadButton
              file={line.template}
              hideUnavailable
              label={t("common:farmsUpload:downloadTemplate")}
              icon={<FileDownloadOutlinedIcon aria-hidden sx={{ fontSize: 16 }} />}
              sx={HOW_TO_LINK}
            />
          )}
        </Box>
      ))}
      {hidden > 0 && (
        <Box component="li" sx={{ color: FLOW_COLORS.muted }}>
          {t("common:farmsUpload:moreProblems", { count: hidden })}
        </Box>
      )}
    </Box>
  );
};
