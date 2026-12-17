"use client";
import { outlinedInputClasses } from "@mui/material/OutlinedInput";
import { touchRippleClasses } from "@mui/material/ButtonBase";
import { alpha, createTheme } from "@mui/material/styles";
import { MONBO_COLORS } from "./colors";
import { FOCUS_RING, FOCUS_RING_INSET } from "./focusRing";

const OUTSIDE_GOOGLE_MAPS = ":where(:not(.gm-style, .gm-style *))";
/** A text field's corner radius, in px. */
export const FIELD_RADIUS = 10;
const NOTCH = `.${outlinedInputClasses.notchedOutline}`;

interface CategoryColors {
  main: string;
  tint: string;
}

// The start page's palette (mockup v2): navy and forest greens.
interface LandingPalette {
  navy: string;
  navyForest: string;
  forest: string;
  leaf: string;
  leafLight: string;
  onLeafLight: string;
  eyebrow: string;
  mint: string;
  mintStrong: string;
  ink: string;
  inkSecondary: string;
  muted: string;
  line: string;
  /** A field's or a framed button's border: 1.74:1 on white, as MUI's default. */
  fieldLine: string;
  blue: string;
  blueDark: string;
  blueTint: string;
  background: string;
  silhouette: string;
  // The generic layer categories shown on the start page's step 2
  categories: {
    deforestation: CategoryColors;
    protectedAreas: CategoryColors;
    agriculturalFrontier: CategoryColors;
  };
}

interface ResultPalette {
  ok: string;
  okBackground: string;
  flagged: string;
  flaggedBackground: string;
  unknown: string;
  unknownBackground: string;
  neutralBackground: string;
  layerTile: string;
  layerTileAllowed: string;
}

/**
 * Every color a result is painted with. A plain constant as well as a theme group
 * because the PDF report has no theme context.
 */
export const RESULT_COLORS: ResultPalette = {
  ok: "#2E7D32",
  okBackground: alpha("#2E7D32", 0.08),
  flagged: "#D32F2F",
  flaggedBackground: alpha("#D32F2F", 0.08),
  unknown: "#676767",
  unknownBackground: "#D5D5D5",
  neutralBackground: "#eef2f6",
  layerTile: "#ff0000",
  layerTileAllowed: "#00c853",
};

declare module "@mui/material/styles" {
  interface Palette {
    landing: LandingPalette;
    result: ResultPalette;
  }
  interface PaletteOptions {
    landing?: LandingPalette;
    result?: ResultPalette;
  }
}

const theme = createTheme({
  palette: {
    primary: {
      main: MONBO_COLORS.blue,
      dark: MONBO_COLORS.blueDark,
    },
    background: {
      default: "#F9F9F9",
    },
    text: {
      primary: MONBO_COLORS.ink,
      secondary: MONBO_COLORS.muted,
    },
    result: RESULT_COLORS,
    landing: {
      navy: "#0a2440",
      // The hero gradient's middle stop, between navy and forest
      navyForest: "#0c2f3b",
      forest: MONBO_COLORS.forest,
      leaf: MONBO_COLORS.leaf,
      leafLight: MONBO_COLORS.leafLight,
      // Text on leafLight, and the hero's eyebrow over the dark gradient
      onLeafLight: MONBO_COLORS.onLeafLight,
      eyebrow: "#9fd8b6",
      mint: MONBO_COLORS.mint,
      mintStrong: "#d6ecdf",
      ink: MONBO_COLORS.ink,
      inkSecondary: MONBO_COLORS.inkSecondary,
      muted: MONBO_COLORS.muted,
      line: MONBO_COLORS.line,
      fieldLine: MONBO_COLORS.fieldLine,
      blue: MONBO_COLORS.blue,
      blueDark: MONBO_COLORS.blueDark,
      blueTint: MONBO_COLORS.blueTint,
      background: MONBO_COLORS.pageBackground,
      // Country silhouettes in the start bar, before they are chosen
      silhouette: MONBO_COLORS.fieldLineHover,
      categories: {
        deforestation: { main: "#1f6e45", tint: "#e5f3ea" },
        protectedAreas: { main: "#0b646c", tint: "#e0f2f3" },
        agriculturalFrontier: { main: "#7a5210", tint: "#f8eedb" },
      },
    },
  },
  components: {
    // The v2 look (mockup) for every button: sentence case, round corners, no
    // shadow, and the flow's blue for the primary ones. A screen that styles a
    // button with `sx` still overrides this.
    MuiButton: {
      styleOverrides: {
        root: ({ theme }) => ({
          textTransform: "none",
          borderRadius: 10,
          fontWeight: 600,
          boxShadow: "none",
          "&:hover": { boxShadow: "none" },
          "&:active, &.Mui-focusVisible": { boxShadow: "none" },
          "&.Mui-disabled": { color: MONBO_COLORS.muted },
          // A centered spinner replaces the label
          "&.MuiButton-loading.MuiButton-loadingPositionCenter": { color: "transparent" },
          variants: [
            {
              props: { variant: "contained" },
              style: { "&.Mui-disabled": { backgroundColor: MONBO_COLORS.line } },
            },
            {
              props: { variant: "outlined" },
              style: {
                "&.Mui-disabled": {
                  borderColor: MONBO_COLORS.line,
                  backgroundColor: MONBO_COLORS.line,
                },
              },
            },
            {
              props: { variant: "contained", color: "primary" },
              style: {
                backgroundColor: theme.palette.landing.blue,
                "&:hover": { backgroundColor: theme.palette.landing.blueDark },
              },
            },
            {
              props: { variant: "outlined", color: "primary" },
              style: {
                color: theme.palette.landing.blue,
                borderColor: theme.palette.landing.fieldLine,
                backgroundColor: theme.palette.common.white,
                "&:hover": {
                  borderColor: theme.palette.landing.blue,
                  backgroundColor: theme.palette.landing.blueTint,
                },
              },
            },
            {
              props: { variant: "text", color: "primary" },
              style: { color: theme.palette.landing.blue },
            },
          ],
        }),
        loadingIndicator: { color: MONBO_COLORS.muted },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: `${FIELD_RADIUS}px`,
          backgroundColor: MONBO_COLORS.white,
          [`& ${NOTCH}`]: { borderColor: MONBO_COLORS.fieldLine },
          [`&:hover ${NOTCH}`]: { borderColor: MONBO_COLORS.fieldLineHover },
          [`&.${outlinedInputClasses.focused} ${NOTCH}`]: { borderColor: MONBO_COLORS.blue },
          // An error stays red, also while focused
          [`&.${outlinedInputClasses.error} ${NOTCH}`]: { borderColor: MONBO_COLORS.bad },
          [`&.${outlinedInputClasses.disabled} ${NOTCH}`]: { borderColor: MONBO_COLORS.fieldLine },
        },
      },
    },
    MuiFormLabel: { styleOverrides: { root: { "&.Mui-error": { color: MONBO_COLORS.bad } } } },
    MuiFormHelperText: { styleOverrides: { root: { "&.Mui-error": { color: MONBO_COLORS.bad } } } },
    MuiCssBaseline: {
      styleOverrides: {
        // Google Maps draws its own focus on what it puts inside `.gm-style`. `:where` adds no
        // specificity, so the rules below keep their place.
        [`a${OUTSIDE_GOOGLE_MAPS}:focus-visible, button${OUTSIDE_GOOGLE_MAPS}:focus-visible, summary:focus-visible`]:
          FOCUS_RING,
        // `:where` keeps this under MUI's reset of an input's focus outline, so a Select keeps
        // its border as its focus. tabindex="-1" (dialog containers) is left out on purpose.
        [`:where([tabindex="0"]${OUTSIDE_GOOGLE_MAPS}):focus-visible`]: FOCUS_RING,
      },
    },
    // The pulsing blotch MUI adds on keyboard focus: the ring is the focus. The click's
    // ripple stays. `focusRipple` is passed by Button, IconButton and others, so a default
    // prop would not reach it.
    MuiTouchRipple: {
      styleOverrides: { root: { [`& .${touchRippleClasses.ripplePulsate}`]: { display: "none" } } },
    },
    MuiButtonBase: { styleOverrides: { root: { "&.Mui-focusVisible": FOCUS_RING } } },
    MuiLink: { styleOverrides: { root: { "&.Mui-focusVisible": FOCUS_RING } } },
    MuiMenuItem: { styleOverrides: { root: { "&.Mui-focusVisible": FOCUS_RING_INSET } } },
    MuiTab: { styleOverrides: { root: { "&.Mui-focusVisible": FOCUS_RING_INSET } } },
    MuiAccordionSummary: { styleOverrides: { root: { "&.Mui-focusVisible": FOCUS_RING_INSET } } },
    MuiToggleButton: { styleOverrides: { root: { "&.Mui-focusVisible": FOCUS_RING_INSET } } },
    MuiCheckbox: { styleOverrides: { root: { "&.Mui-focusVisible": FOCUS_RING_INSET } } },
    MuiRadio: { styleOverrides: { root: { "&.Mui-focusVisible": FOCUS_RING_INSET } } },
    MuiSlider: { styleOverrides: { thumb: { "&.Mui-focusVisible": FOCUS_RING } } },
    MuiSwitch: { styleOverrides: { switchBase: { "&.Mui-focusVisible": FOCUS_RING_INSET } } },
  },
  typography: {
    fontFamily: "var(--font-roboto)",
    h1: { fontSize: 42 },
    h2: { fontSize: 28 },
    h3: {
      fontSize: 20,
      lineHeight: "27px",
    },
    h4: {
      fontSize: 16,
      lineHeight: "23px",
    },
    h5: { fontSize: 20 },
    h6: { fontSize: 16 },
  },
});

export default theme;
