"use client";

import { Box, Button, IconButton, Tooltip } from "@mui/material";
import ChatBubbleRoundedIcon from "@mui/icons-material/ChatBubbleRounded";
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
 * A polygon's comment in the results table: "+ Agregar" without one, and a message
 * icon with one, whose tooltip (on hover and on focus) reads the whole comment. It
 * stays one line high whatever the comment says: the table measures its rows. The
 * control is centred in its cell.
 */
export const ResultCommentCell: React.FC<Props> = ({ farmId, comment, onEdit }) => (
  <Box sx={{ display: "flex", justifyContent: "center" }}>
    <CommentControl farmId={farmId} comment={comment} onEdit={onEdit} />
  </Box>
);

const CommentControl: React.FC<Props> = ({ farmId, comment, onEdit }) => {
  const { t } = useTranslation();

  if (!comment) {
    return (
      <Button
        size="small"
        onClick={onEdit}
        aria-label={t("territorialAnalysis:results.comment.addLabel", { id: farmId, ...AS_TEXT })}
        sx={{ textTransform: "none", fontSize: FONT_SIZE.sm, whiteSpace: "nowrap" }}
      >
        {t("territorialAnalysis:results.comment.add")}
      </Button>
    );
  }
  return (
    <Tooltip
      describeChild
      title={
        <Box
          component="span"
          sx={{ display: "block", whiteSpace: "pre-line", maxWidth: 320 }}
        >
          {comment}
        </Box>
      }
    >
      <IconButton
        size="small"
        onClick={onEdit}
        aria-label={t("territorialAnalysis:results.comment.editLabel", { id: farmId, ...AS_TEXT })}
        sx={{ color: FLOW_COLORS.blue }}
      >
        <ChatBubbleRoundedIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  );
};
