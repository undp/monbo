import { render, screen } from "@testing-library/react";
import { Button } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/test/contrast";
import { TYPE_SCALE } from "./typeScale";
import theme from "./theme";

const renderButton = (props: React.ComponentProps<typeof Button>) =>
  render(
    <ThemeProvider theme={theme}>
      <Button {...props}>Validar polígonos</Button>
    </ThemeProvider>
  );

describe("theme buttons", () => {
  it("are in sentence case, with no shadow", () => {
    renderButton({ variant: "contained" });
    const style = getComputedStyle(screen.getByRole("button", { name: "Validar polígonos" }));
    expect(style.textTransform).toBe("none");
    expect(style.boxShadow).toBe("none");
  });

  it("paint a contained primary button in the flow's blue", () => {
    renderButton({ variant: "contained" });
    expect(
      getComputedStyle(screen.getByRole("button", { name: "Validar polígonos" })).backgroundColor
    ).toBe("rgb(13, 100, 160)");
  });

  it("keep MUI's disabled look over the flow's blue", () => {
    renderButton({ variant: "contained", disabled: true });
    expect(
      getComputedStyle(screen.getByRole("button", { name: "Validar polígonos" })).backgroundColor
    ).toBe("rgba(0, 0, 0, 0.12)");
  });
});

describe("theme result colors", () => {
  it("keep the values the app and the report have always painted", () => {
    expect(theme.palette.result).toEqual({
      ok: "#2E7D32",
      okBackground: "rgba(46, 125, 50, 0.08)",
      flagged: "#D32F2F",
      flaggedBackground: "rgba(211, 47, 47, 0.08)",
      unknown: "#676767",
      unknownBackground: "#D5D5D5",
      meterFlagged: "#f2b8b2",
      meterUnknown: "#c7d3df",
      neutralBackground: "#eef2f6",
      layerTile: "#ff0000",
    });
  });
});

describe("theme landing text colors", () => {
  const { landing } = theme.palette;

  it("keep the secondary text at 4.5:1 on white and on the page background", () => {
    for (const background of ["#ffffff", landing.background]) {
      expect(contrastRatio(landing.muted, background), `muted on ${background}`).toBeGreaterThanOrEqual(
        4.5
      );
    }
  });

  it.each(Object.entries(landing.categories))(
    "keep the %s chip at 4.5:1 on its tint",
    (name, { main, tint }) => {
      expect(contrastRatio(main, tint), `${name} ${main} on ${tint}`).toBeGreaterThanOrEqual(4.5);
    }
  );
});

describe("theme typography", () => {
  const variants = [
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "subtitle1",
    "subtitle2",
    "body1",
    "body2",
    "button",
    "caption",
    "overline",
  ] as const;

  it.each(variants)("sets %s to a size of the scale", (variant) => {
    const size = theme.typography[variant].fontSize;
    const px = typeof size === "string" ? parseFloat(size) * (size.endsWith("rem") ? 16 : 1) : size;
    expect(TYPE_SCALE as readonly (number | undefined)[]).toContain(px);
  });
});
