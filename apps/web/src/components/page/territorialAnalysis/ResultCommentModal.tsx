"use client";

import { useState } from "react";
import { Box, Button, Chip, TextField } from "@mui/material";
import ChatBubbleRoundedIcon from "@mui/icons-material/ChatBubbleRounded";
import { useTranslation } from "react-i18next";
import { BaseModal } from "@/components/reusable/BaseModal";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { FLOW_RESULT_PILL } from "@/components/page/flow/flowTable";
import { RESULT_COMMENT_MAX_LENGTH } from "@/config/constants";
import { FONT_SIZE } from "@/config/typeScale";
import type { FarmData } from "@/interfaces/Farm";
import type { FarmCategoryResult } from "@/utils/farmCategoryResults";
import { AS_TEXT } from "@/utils/asText";
import { localizedText } from "@/utils/localizedText";

interface Props {
  open: boolean;
  farm: FarmData;
  /** The polygon's current comment; empty when it has none. */
  initial: string;
  categoryResults: FarmCategoryResult[];
  onSave: (text: string) => void;
  onDelete: () => void;
  onClose: () => void;
}

/**
 * Writes, edits or deletes a polygon's comment. The text is a draft until "Guardar":
 * closing any other way leaves the comment as it was, and reopening starts again
 * from it.
 */
export const ResultCommentModal: React.FC<Props> = ({
  open,
  farm,
  initial,
  categoryResults,
  onSave,
  onDelete,
  onClose,
}) => {
  const { t, i18n } = useTranslation();
  const text = (key: string, options: Record<string, unknown> = {}) =>
    t(`territorialAnalysis:results.comment.${key}`, options);

  const [draft, setDraft] = useState(initial);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(initial);
  }

  return (
    <BaseModal
      isOpen={open}
      handleClose={onClose}
      title={text("modalTitle", { id: farm.id, ...AS_TEXT })}
      subtitle={text("modalSubtitle", { producer: farm.producer, ...AS_TEXT })}
      icon={<ChatBubbleRoundedIcon />}
      maxWidth="sm"
      actions={
        <>
          {!!initial && (
            <Button color="error" onClick={onDelete} sx={{ marginRight: "auto" }}>
              {text("delete")}
            </Button>
          )}
          <Button variant="outlined" onClick={onClose}>
            {text("cancel")}
          </Button>
          <Button variant="contained" onClick={() => onSave(draft)}>
            {text("save")}
          </Button>
        </>
      }
    >
      {categoryResults.length > 0 && (
        <Box sx={{ marginBottom: 2 }}>
          <Box
            component="span"
            sx={{
              display: "block",
              marginBottom: 0.75,
              fontSize: FONT_SIZE.sm,
              fontWeight: 700,
              color: FLOW_COLORS.ink,
            }}
          >
            {text("resultsTitle")}
          </Box>
          <Box
            component="ul"
            sx={{
              display: "flex",
              flexWrap: "wrap",
              gap: 1,
              margin: 0,
              padding: 0,
              listStyle: "none",
            }}
          >
            {categoryResults.map(({ category, resultClass }) => (
              <li key={category.id}>
                <Chip
                  label={`${localizedText(category.name, i18n.language)}: ${
                    resultClass === "unknown"
                      ? t("territorialAnalysis:noDataShortText")
                      : localizedText(category.resultLabels[resultClass], i18n.language)
                  }`}
                  sx={{
                    fontSize: FONT_SIZE.sm,
                    fontWeight: 600,
                    ...FLOW_RESULT_PILL[resultClass],
                  }}
                />
              </li>
            ))}
          </Box>
        </Box>
      )}
      <TextField
        label={text("fieldLabel")}
        placeholder={text("placeholder")}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        multiline
        minRows={4}
        maxRows={8}
        fullWidth
        slotProps={{ htmlInput: { maxLength: RESULT_COMMENT_MAX_LENGTH } }}
        helperText={
          <Box
            component="span"
            sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}
          >
            <span>{text("helper")}</span>
            <span>
              {text("counter", { used: draft.length, max: RESULT_COMMENT_MAX_LENGTH })}
            </span>
          </Box>
        }
      />
    </BaseModal>
  );
};
