"use client";

import { useLayoutEffect, useRef } from "react";
import { Box, Button, useMediaQuery, useTheme } from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { FONT_SIZE } from "@/config/typeScale";
import { FLOW_COLORS, FLOW_CONTENT_MAX_WIDTH } from "./flowStyles";
import { STEP_FOOTER_HEIGHT } from "./flowLayoutSizes";

const REASON_ID = "step-footer-reason";
const FOOTER_HEIGHT_VAR = "--monbo-step-footer-height";

export interface StepFooterAction {
  label: string;
  /** Replaces `label` below 600 px, where the actions share one line. */
  shortLabel?: string;
  onClick: () => void;
  disabled?: boolean;
  /** forward: an end arrow; download, preview: a start icon. */
  icon?: "forward" | "download" | "preview";
}

interface StepFooterProps {
  /** Names the footer as a landmark (`section` with `aria-label`). */
  label: string;
  /** `SummaryStat`s, at the left. */
  counters?: React.ReactNode;
  /** Why the off button is off; shown at the left after the counters. */
  reason?: string | null;
  /** A text button with a leading arrow, at the left of the actions: "Volver". */
  back?: { label: string; onClick: () => void };
  /** Outlined; only the report uses it. */
  secondary?: StepFooterAction;
  /** The one contained (blue) button. */
  primary: StepFooterAction;
  /** Full-width content, for the `wide` results pages. */
  wide?: boolean;
}

const iconProps = (icon: StepFooterAction["icon"]) => {
  if (icon === "forward") return { endIcon: <ArrowForwardRoundedIcon /> };
  if (icon === "download") return { startIcon: <DownloadRoundedIcon /> };
  if (icon === "preview") return { startIcon: <VisibilityOutlinedIcon /> };
  return {};
};

/**
 * The footer every flow page moves forward with: fixed to the viewport's bottom,
 * counts at the left, actions at the right. While mounted it publishes its height
 * on the document root so the page and the notices keep clear of it.
 */
export const StepFooter: React.FC<StepFooterProps> = ({
  label,
  counters,
  reason,
  back,
  secondary,
  primary,
  wide,
}) => {
  const rootRef = useRef<HTMLElement>(null);
  const isPhone = useMediaQuery(useTheme().breakpoints.down("sm"));

  useLayoutEffect(() => {
    const root = document.documentElement;
    const publish = (height: number) =>
      root.style.setProperty(FOOTER_HEIGHT_VAR, `${height}px`);
    publish(STEP_FOOTER_HEIGHT);

    const element = rootRef.current;
    let observer: ResizeObserver | undefined;
    if (element && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => {
        // jsdom and hidden elements measure 0
        publish(element.offsetHeight > 0 ? element.offsetHeight : STEP_FOOTER_HEIGHT);
      });
      observer.observe(element);
    }
    return () => {
      observer?.disconnect();
      root.style.removeProperty(FOOTER_HEIGHT_VAR);
    };
  }, []);

  const actionProps = (action: StepFooterAction) => ({
    onClick: action.onClick,
    disabled: action.disabled,
    "aria-describedby": action.disabled && reason ? REASON_ID : undefined,
    ...iconProps(action.icon),
    sx: {
      textTransform: "none",
      fontWeight: 600,
      fontSize: FONT_SIZE.sm,
      borderRadius: 2.5,
      paddingX: 2.5,
      paddingY: 1.25,
      flex: { xs: 1, sm: "none" },
      ...(isPhone && { whiteSpace: "nowrap" }),
    },
  });
  const labelOf = (action: StepFooterAction) =>
    isPhone && action.shortLabel ? action.shortLabel : action.label;

  return (
    <Box
      ref={rootRef}
      component="section"
      aria-label={label}
      sx={(theme) => ({
        position: "fixed",
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: theme.zIndex.appBar,
        backgroundColor: FLOW_COLORS.white,
        borderTop: `1px solid ${FLOW_COLORS.line}`,
        boxShadow: "0 -8px 24px rgba(11, 37, 69, 0.06)",
      })}
    >
      <Box
        sx={{
          maxWidth: wide ? "none" : FLOW_CONTENT_MAX_WIDTH,
          marginX: "auto",
          paddingX: { xs: 2, md: 3 },
          minHeight: STEP_FOOTER_HEIGHT,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          columnGap: 2.25,
          rowGap: 1,
          paddingY: 1.5,
        }}
      >
        {isPhone && reason ? null : counters}
        {reason ? (
          <Box
            component="p"
            id={REASON_ID}
            sx={{ margin: 0, fontSize: FONT_SIZE.sm, color: FLOW_COLORS.ink2 }}
          >
            {reason}
          </Box>
        ) : null}
        <Box
          sx={{
            marginLeft: "auto",
            display: "flex",
            gap: 1.5,
            alignItems: "center",
            width: { xs: "100%", sm: "auto" },
          }}
        >
          {back ? (
            <Button
              variant="text"
              startIcon={<ArrowBackRoundedIcon />}
              onClick={back.onClick}
              sx={{
                textTransform: "none",
                fontWeight: 600,
                fontSize: FONT_SIZE.sm,
                color: FLOW_COLORS.ink2,
              }}
            >
              {back.label}
            </Button>
          ) : null}
          {secondary ? (
            <Button variant="outlined" {...actionProps(secondary)}>
              {labelOf(secondary)}
            </Button>
          ) : null}
          <Button variant="contained" {...actionProps(primary)}>
            {labelOf(primary)}
          </Button>
        </Box>
      </Box>
    </Box>
  );
};
