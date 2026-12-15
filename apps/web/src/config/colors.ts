/**
 * Monbo's shared colors, defined once. Blue operates: buttons, links, fields, checks and chosen
 * options. Green reports: progress, completed stages, good states and the brand (the chosen
 * country included). Errors are red; results have their own colors (RESULT_COLORS, in theme.ts).
 */
export const MONBO_COLORS = {
  white: "#ffffff",
  blue: "#0d64a0",
  blueDark: "#0a4f7e",
  blueTint: "#e8f1fa",
  ink: "#0b2545",
  inkSecondary: "#3d5873",
  muted: "#546a80",
  line: "#e2ecf5",
  fieldLine: "#b6c6d6",
  fieldLineHover: "#8aa3bb",
  pageBackground: "#f6faf8",
  forest: "#0e3b30",
  leaf: "#2f8f5e",
  leafLight: "#5cc08a",
  onLeafLight: "#06301f",
  mint: "#eef7f1",
  bad: "#b83227",
} as const;
