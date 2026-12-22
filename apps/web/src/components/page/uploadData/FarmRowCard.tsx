"use client";

import { Box } from "@mui/material";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { useTranslation } from "react-i18next";
import { FarmTypeLabel } from "@/components/page/flow/FarmTypeLabel";
import { FlowResultCard } from "@/components/page/flow/FlowResultCard";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { RowMark, RowState } from "@/utils/uploadSources";

const EMPTY_TITLE = "—";

// An excluded card reads in the muted colour (5.60:1 on white), not with opacity, which falls under AA
const EXCLUDED_CARD = { "&, & *": { color: `${FLOW_COLORS.muted} !important` } } as const;

interface FarmRowCardProps {
  id: string | null;
  producer: string;
  point: boolean;
  state: RowState;
  stateColor: string;
  mark: RowMark | null;
  tint: string | undefined;
  crop: string;
  production: string;
  actions: React.ReactNode;
}

/** A farm of the upload list on a phone: what the table row shows, with its problems as text. */
export const FarmRowCard: React.FC<FarmRowCardProps> = ({
  id,
  producer,
  point,
  state,
  stateColor,
  mark,
  tint,
  crop,
  production,
  actions,
}) => {
  const { t } = useTranslation();
  const excluded = state === "excluded";
  const detail = [crop, production].filter(Boolean).join(" · ");
  return (
    <FlowResultCard
      title={
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}>
          {mark && (
            <Box component="span" sx={{ display: "inline-flex", color: FLOW_COLORS[mark.tone] }}>
              {mark.tone === "warn" ? (
                <WarningAmberRoundedIcon fontSize="small" aria-hidden />
              ) : (
                <ErrorOutlineRoundedIcon fontSize="small" aria-hidden />
              )}
            </Box>
          )}
          <Box component="span" sx={{ color: FLOW_COLORS.ink }}>
            {id ?? EMPTY_TITLE}
          </Box>
        </Box>
      }
      subtitle={producer || undefined}
      actions={actions}
      sx={{
        backgroundColor: tint,
        ...(excluded ? EXCLUDED_CARD : {}),
      }}
    >
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          columnGap: 1,
          fontSize: 14,
        }}
      >
        <FarmTypeLabel point={point} />
        <span aria-hidden>·</span>
        <Box component="span" sx={{ color: stateColor }}>
          {t(`common:farmsUpload:table:states:${state}`)}
        </Box>
      </Box>
      {mark && (
        <Box component="ul" sx={{ m: 0, pl: 2, fontSize: 14, color: FLOW_COLORS.ink }}>
          {mark.messages.map((message, at) => (
            <li key={at}>{message}</li>
          ))}
        </Box>
      )}
      {detail && <Box sx={{ fontSize: 14, color: FLOW_COLORS.ink2 }}>{detail}</Box>}
    </FlowResultCard>
  );
};
