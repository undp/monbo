import { Box, ButtonBase } from "@mui/material";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";

interface FlowResultCardProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Makes the title a button; the card itself is never clickable. */
  onOpen?: () => void;
  children?: React.ReactNode;
}

/** A result on a phone: a bordered card with a title, a subtitle and its content. */
export const FlowResultCard = ({
  title,
  subtitle,
  onOpen,
  children,
}: FlowResultCardProps) => (
  <Box
    sx={{
      border: `1px solid ${FLOW_COLORS.line}`,
      borderRadius: "12px",
      backgroundColor: FLOW_COLORS.white,
      padding: 2,
      display: "flex",
      flexDirection: "column",
      gap: 1,
    }}
  >
    <Box
      sx={{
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
    {children}
  </Box>
);
