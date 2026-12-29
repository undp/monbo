"use client";

import { Box, Button } from "@mui/material";
import ChatBubbleOutlineRoundedIcon from "@mui/icons-material/ChatBubbleOutlineRounded";
import { useTranslation } from "react-i18next";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { FONT_SIZE } from "@/config/typeScale";
import { AS_TEXT } from "@/utils/asText";

interface Props {
  farmId: string;
  comment: string | undefined;
  onEdit: () => void;
}

/**
 * A polygon's justification at the end of a phone card. A card has no column header
 * to say what a bare button is for, so it names itself, and a justification shows its
 * text (cut to two lines) because a tooltip needs hover.
 */
export const ResultCommentCardSection: React.FC<Props> = ({ farmId, comment, onEdit }) => {
  const { t } = useTranslation();
  const sectionSx = { borderTop: `1px solid ${FLOW_COLORS.line}`, pt: 1.5 };

  if (!comment) {
    return (
      <Box sx={sectionSx}>
        <Button
          variant="outlined"
          fullWidth
          startIcon={<ChatBubbleOutlineRoundedIcon />}
          onClick={onEdit}
          aria-label={t("territorialAnalysis:results.comment.addLabel", { id: farmId, ...AS_TEXT })}
          sx={{ textTransform: "none", fontSize: FONT_SIZE.sm }}
        >
          {t("territorialAnalysis:results.comment.addCard")}
        </Button>
      </Box>
    );
  }
  return (
    <Box sx={{ ...sectionSx, display: "flex", flexDirection: "column", gap: 0.5 }}>
      <Box
        sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}
      >
        <Box
          component="span"
          sx={{
            fontSize: FONT_SIZE.xs,
            fontWeight: 700,
            textTransform: "uppercase",
            color: FLOW_COLORS.muted,
          }}
        >
          {t("territorialAnalysis:results.comment.column")}
        </Box>
        <Button
          size="small"
          onClick={onEdit}
          aria-label={t("territorialAnalysis:results.comment.editLabel", { id: farmId, ...AS_TEXT })}
          sx={{ textTransform: "none", fontSize: FONT_SIZE.sm }}
        >
          {t("territorialAnalysis:results.comment.edit")}
        </Button>
      </Box>
      <Box
        sx={{
          fontSize: FONT_SIZE.sm,
          color: FLOW_COLORS.ink,
          whiteSpace: "pre-line",
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
          overflowWrap: "anywhere",
        }}
      >
        {comment}
      </Box>
    </Box>
  );
};
