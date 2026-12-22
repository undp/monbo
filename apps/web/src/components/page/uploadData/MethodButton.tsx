"use client";

import { Box, ButtonBase } from "@mui/material";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import { useTranslation } from "react-i18next";
import { FLOW_COLORS, HEADING_FONT, VISUALLY_HIDDEN } from "@/components/page/flow/flowStyles";

interface MethodButtonProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  /** Farms already listed from this method */
  loaded: number;
  /** Farms of this method's sources that can be uploaded */
  valid: number;
  selected: boolean;
  /** A phone: the description is only read aloud and the count sits under the title. */
  compact?: boolean;
  onClick: () => void;
}

/** One way to upload, a radio of its group: picking it shows its steps and control below. */
export const MethodButton: React.FC<MethodButtonProps> = ({
  icon,
  title,
  description,
  loaded,
  valid,
  selected,
  compact,
  onClick,
}) => {
  const { t } = useTranslation();
  const rejected = valid < loaded;
  return (
    <ButtonBase
      onClick={onClick}
      role="radio"
      aria-checked={selected}
      tabIndex={selected ? 0 : -1}
      sx={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        justifyContent: "flex-start",
        gap: 0.75,
        padding: "14px",
        textAlign: "left",
        borderRadius: "12px",
        border: `1.5px solid ${selected ? FLOW_COLORS.blue : FLOW_COLORS.fieldLine}`,
        backgroundColor: selected ? FLOW_COLORS.blue25 : FLOW_COLORS.white,
        boxShadow: selected ? "0 0 0 3px rgba(13, 100, 160, 0.08)" : "none",
        transition: "border-color .15s, background-color .15s",
        "& .method-icon": {
          backgroundColor: FLOW_COLORS.blue50,
          color: FLOW_COLORS.blue,
        },
        "& .method-title": { color: FLOW_COLORS.ink },
        "& .method-description": { color: FLOW_COLORS.muted },
        "&:hover": { borderColor: selected ? FLOW_COLORS.blue : FLOW_COLORS.blueLine },
      }}
    >
      <Box
        aria-hidden
        className="method-icon"
        sx={{
          position: "relative",
          width: 34,
          height: 34,
          borderRadius: "9px",
          display: "grid",
          placeItems: "center",
        }}
      >
        {icon}
        {selected && (
          <CheckCircleRoundedIcon
            sx={{
              position: "absolute",
              top: -6,
              right: -6,
              fontSize: 20,
              color: FLOW_COLORS.blue,
              backgroundColor: FLOW_COLORS.white,
              borderRadius: "50%",
            }}
          />
        )}
      </Box>
      <Box
        component="span"
        sx={{
          fontFamily: HEADING_FONT,
          fontSize: 14,
          fontWeight: 700,
          lineHeight: 1.2,
        }}
        className="method-title"
      >
        {title}
      </Box>
      <Box
        component="span"
        className="method-description"
        sx={{ fontSize: 12, lineHeight: 1.35, ...(compact && VISUALLY_HIDDEN) }}
      >
        {description}
      </Box>
      {loaded > 0 && (
        <Box
          component="span"
          sx={{
            position: compact ? "static" : "absolute",
            top: 12,
            right: 12,
            display: "inline-flex",
            alignItems: "center",
            borderRadius: 999,
            padding: "4px 10px",
            fontSize: 12,
            fontWeight: 600,
            lineHeight: 1.3,
            whiteSpace: "nowrap",
            color: rejected ? FLOW_COLORS.warn : FLOW_COLORS.ok,
            backgroundColor: rejected
              ? FLOW_COLORS.warnBackground
              : FLOW_COLORS.okBackground,
          }}
        >
          {rejected
            ? t("common:farmsUpload:validOfLoaded", { valid, count: loaded })
            : t("common:farmsUpload:loadedCount", { count: loaded })}
        </Box>
      )}
    </ButtonBase>
  );
};
