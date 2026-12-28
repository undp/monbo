import { keyframes } from "@mui/material/styles";
import { MONBO_COLORS } from "@/config/colors";

// Shared look of the flow header and the next-stage card (mockup v2).

export const FLOW_COLORS = {
  /** Light green: completed stages and bars, on the dark header. */
  leaf: MONBO_COLORS.leafLight,
  leafInk: MONBO_COLORS.onLeafLight,
  /** Dark green: section icons, on light backgrounds (they need 3:1). */
  leafDark: MONBO_COLORS.leaf,
  /**
   * The page eyebrow's 12 px text: 5.27:1 on white, 5.01:1 on the page background,
   * 4.98:1 on `blue25` and 4.82:1 on mint.
   */
  eyebrow: "#267a50",
  mint: MONBO_COLORS.mint,
  forestInk: MONBO_COLORS.forest,
  white: MONBO_COLORS.white,
  /** Stage pages: blue accents, ink texts, hairlines and the page background. */
  blue: MONBO_COLORS.blue,
  blue50: MONBO_COLORS.blueTint,
  blue25: "#f4f9fd",
  ink: MONBO_COLORS.ink,
  ink2: MONBO_COLORS.inkSecondary,
  /** Secondary text: 5.60:1 on white, 4.90:1 on `blue50`, the tightest it is drawn on. */
  muted: MONBO_COLORS.muted,
  line: MONBO_COLORS.line,
  /** A primary button's hover. */
  blueDark: MONBO_COLORS.blueDark,
  /** A hovered card's border, between the hairline and the blue. */
  blueLine: "#b9d3e8",
  /** A field's or a framed button's border: 1.74:1 on white, as MUI's default. */
  fieldLine: MONBO_COLORS.fieldLine,
  fieldLineHover: MONBO_COLORS.fieldLineHover,
  pageBackground: MONBO_COLORS.pageBackground,
  /** "Listo" text: 4.69:1 on `okBackground`. */
  ok: "#1e7a45",
  okBackground: "#e3f4ea",
  /** The overlap warning text: 6.00:1 on `warnBackground`. */
  warn: "#8a4d00",
  warnBackground: "#fff1dc",
  bad: MONBO_COLORS.bad,
  badBackground: "#fdeceb",
} as const;

/**
 * The height of a stage page's heading actions ("Cambiar capas", "Descargar"):
 * the same as the small search field beside them.
 */
export const PAGE_ACTION_HEIGHT = 40;

/** Width of the flow header's content (the stepper) and of a stage page's body. */
export const FLOW_CONTENT_MAX_WIDTH = 1180;

export const FOREST_IMAGE = "/images/aerial-river-rainforest.jpg";

/** Navy-to-forest gradient over the forest image, for the flow header. */
export const flowHeaderBackground = `linear-gradient(95deg, rgba(10, 36, 64, 0.94), rgba(14, 59, 48, 0.88)), url(${FOREST_IMAGE}) center 40% / cover`;

/** The stage pages' background: faint leaf strokes on the page color. */
const LEAVES = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220' viewBox='0 0 220 220'%3E%3Cg fill='none' stroke='%232f8f5e' stroke-opacity='.06' stroke-width='1.2'%3E%3Cpath d='M30 190c40-60 40-120 0-170M60 190c40-60 40-120 0-170'/%3E%3Cpath d='M150 120c25-10 40-30 45-60-30 5-50 20-60 45M140 150c-20-20-45-25-75-15 15 25 40 35 70 30'/%3E%3C/g%3E%3C/svg%3E")`;
export const stagePageBackground = `${LEAVES} ${FLOW_COLORS.pageBackground}`;

/** A white card on a stage page. */
export const STAGE_CARD = {
  backgroundColor: FLOW_COLORS.white,
  border: `1px solid ${FLOW_COLORS.line}`,
  borderRadius: "14px",
  boxShadow: "0 1px 2px rgba(11, 37, 69, 0.05), 0 10px 30px rgba(11, 37, 69, 0.07)",
} as const;

/** A section heading's icon tile: mint, with the dark green icon (FlowSection). */
export const SECTION_ICON_TILE = {
  width: 38,
  height: 38,
  flex: "none",
  borderRadius: "10px",
  display: "grid",
  placeItems: "center",
  backgroundColor: FLOW_COLORS.mint,
  color: FLOW_COLORS.leafDark,
} as const;

/**
 * Plus Jakarta Sans once GC-9's `--font-heading` exists, the body font before.
 */
export const HEADING_FONT = "var(--font-heading, var(--font-roboto)), sans-serif";

export const rise = keyframes`
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: none; }
`;

export const fill = keyframes`
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
`;

/** Every stage and bar is done under 0.4 s (seconds). */
export const STEPPER_ENTRANCE = {
  seconds: 0.25,
  stageDelays: [0, 0.06, 0.12],
  barDelays: [0.03, 0.09],
} as const;

/** No entrance animation for users who ask for reduced motion. */
export const REDUCED_MOTION = "@media (prefers-reduced-motion: reduce)";

/**
 * Read by screen readers only. Pinned to its box's corner, so it never overflows.
 * The sizes are strings: MUI's `sx` reads a number up to 1 as a fraction of the parent
 * and a margin as theme spacing.
 */
export const VISUALLY_HIDDEN = {
  position: "absolute",
  top: 0,
  left: 0,
  margin: "-1px",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;
