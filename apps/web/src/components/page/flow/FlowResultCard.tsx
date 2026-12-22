import { Box, ButtonBase, type SxProps, type Theme } from "@mui/material";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";

interface FlowResultCardProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Makes the title a button; the card itself is never clickable. */
  onOpen?: () => void;
  /** Buttons at the end of the header, outside the title. */
  actions?: React.ReactNode;
  /** Merged after the card's own style. */
  sx?: SxProps<Theme>;
  children?: React.ReactNode;
}

const CARD_SX = {
  border: `1px solid ${FLOW_COLORS.line}`,
  borderRadius: "12px",
  backgroundColor: FLOW_COLORS.white,
  padding: 2,
  display: "flex",
  flexDirection: "column",
  gap: 1,
} as const;

/** A result on a phone: a bordered card with a title, a subtitle and its content. */
export const FlowResultCard = ({
  title,
  subtitle,
  onOpen,
  actions,
  sx,
  children,
}: FlowResultCardProps) => (
  <Box sx={[CARD_SX, ...(Array.isArray(sx) ? sx : [sx])]}>
    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexWrap: "wrap",
          alignItems: "baseline",
          columnGap: 1.5,
          rowGap: 0.25,
          overflowWrap: "anywhere",
        }}
      >
        {onOpen ? (
          <ButtonBase
            onClick={onOpen}
            sx={{
              font: "inherit",
              fontSize: 14,
              fontWeight: 600,
              color: FLOW_COLORS.blue,
              minHeight: 32,
              textAlign: "left",
              borderRadius: 0.5,
            }}
          >
            {title}
          </ButtonBase>
        ) : (
          <Box component="span" sx={{ fontSize: 14, fontWeight: 600 }}>
            {title}
          </Box>
        )}
        {subtitle && (
          <Box component="span" sx={{ fontSize: 14, color: FLOW_COLORS.ink }}>
            {subtitle}
          </Box>
        )}
      </Box>
      {actions && <Box sx={{ flexShrink: 0, marginLeft: "auto" }}>{actions}</Box>}
    </Box>
    {children}
  </Box>
);
