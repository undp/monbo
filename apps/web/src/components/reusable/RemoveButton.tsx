"use client";

import { Button, ButtonProps } from "@mui/material";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";

/** The one way to show a remove action: a small text button in the error colour. */
export const RemoveButton: React.FC<ButtonProps> = ({ children, sx, ...props }) => (
  <Button
    variant="text"
    size="small"
    startIcon={<DeleteOutlineRoundedIcon />}
    {...props}
    sx={[
      {
        color: FLOW_COLORS.bad,
        fontWeight: 600,
        minHeight: 32,
        "&:hover": { backgroundColor: FLOW_COLORS.badBackground },
      },
      ...(Array.isArray(sx) ? sx : [sx]),
    ]}
  >
    {children}
  </Button>
);
