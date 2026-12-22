import { useMediaQuery } from "@mui/material";

/** True on a screen without hover and with a coarse pointer: a phone or a tablet. */
export const useTouchScreen = () =>
  useMediaQuery("(hover: none) and (pointer: coarse)");
