"use client";

import { Box, Button } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import { useTranslation } from "react-i18next";
import type { FlowStage } from "@/utils/flowStages";
import { FlowBottomBar } from "./FlowBottomBar";
import { FLOW_COLORS, HEADING_FONT } from "./flowStyles";

interface Props {
  stage: FlowStage;
  title: string;
  description: string;
  onContinue: () => void;
}

const ONE_LINE = {
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
} as const;

/** Closes a stage 1 or 2 page: what comes next and a "Continue" button, always in view. */
export const NextStageBar: React.FC<Props> = ({ stage, title, description, onContinue }) => {
  const { t } = useTranslation();

  return (
    <FlowBottomBar
      tone="nextStage"
      label={t("flow:nextStage.eyebrow")}
      action={
        <Button
          onClick={onContinue}
          endIcon={<ArrowForwardRoundedIcon />}
          sx={{
            flex: "none",
            backgroundColor: FLOW_COLORS.white,
            color: FLOW_COLORS.forestInk,
            fontWeight: 600,
            textTransform: "none",
            borderRadius: 2.5,
            paddingX: 2.5,
            paddingY: 1.25,
            "&:hover": { backgroundColor: "rgba(255, 255, 255, 0.88)" },
          }}
        >
          {t("flow:nextStage.continue")}
        </Button>
      }
    >
      <Box
        aria-hidden
        sx={{
          width: 40,
          height: 40,
          flex: "none",
          borderRadius: "50%",
          border: "2px dashed rgba(255, 255, 255, 0.5)",
          display: { xs: "none", md: "grid" },
          placeItems: "center",
          fontFamily: HEADING_FONT,
          fontWeight: 800,
          fontSize: 16,
        }}
      >
        {stage}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Box
          component="span"
          sx={{
            display: "block",
            fontSize: 11.5,
            fontWeight: 700,
            letterSpacing: "0.16em",
            textTransform: "uppercase",
            color: FLOW_COLORS.leaf,
          }}
        >
          {t("flow:nextStage.eyebrow")}
        </Box>
        <Box
          component="h3"
          sx={{ margin: 0, fontFamily: HEADING_FONT, fontSize: 18, fontWeight: 700, ...ONE_LINE }}
        >
          {title}
        </Box>
        <Box
          component="p"
          sx={{
            margin: 0,
            fontSize: 13.5,
            opacity: 0.8,
            display: { xs: "none", md: "block" },
            ...ONE_LINE,
          }}
        >
          {description}
        </Box>
      </Box>
    </FlowBottomBar>
  );
};
