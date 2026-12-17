import { fireEvent, render, screen } from "@testing-library/react";
import { Button, FormControl, OutlinedInput, TextField } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/test/contrast";
import { SRC, sourceFiles } from "@/test/sourceFiles";
import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { MONBO_COLORS } from "./colors";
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

  it("paint a disabled contained button in muted text on the hairline", () => {
    renderButton({ variant: "contained", disabled: true });
    const style = getComputedStyle(screen.getByRole("button", { name: "Validar polígonos" }));
    expect(style.backgroundColor).toBe("rgb(226, 236, 245)");
    expect(style.color).toBe("rgb(84, 106, 128)");
  });

  it("paint a disabled outlined button in muted text on the hairline, with a hairline border", () => {
    renderButton({ variant: "outlined", disabled: true });
    const style = getComputedStyle(screen.getByRole("button", { name: "Validar polígonos" }));
    expect(style.color).toBe("rgb(84, 106, 128)");
    expect(style.backgroundColor).toBe("rgb(226, 236, 245)");
    expect(style.borderColor).toBe("rgb(226, 236, 245)");
  });

  it("keep the disabled label at 4.5:1 on its background", () => {
    expect(contrastRatio(MONBO_COLORS.muted, MONBO_COLORS.line)).toBeGreaterThanOrEqual(4.5);
  });

  it("hide the label under a centered loading spinner", () => {
    renderButton({ variant: "contained", loading: true });
    expect(
      getComputedStyle(screen.getByRole("button", { name: "Validar polígonos" })).color
    ).toBe("rgba(0, 0, 0, 0)");
  });
});

describe("theme palette", () => {
  const backgrounds = ["#ffffff", "#f9f9f9", "#f6faf8", "#e8f1fa", "#eef7f1"];

  it("carries Monbo's blue and text colors", () => {
    expect(theme.palette.primary.main).toBe("#0d64a0");
    expect(theme.palette.primary.dark).toBe("#0a4f7e");
    expect(theme.palette.text.primary).toBe("#0b2545");
    expect(theme.palette.text.secondary).toBe("#546a80");
  });

  it.each([
    ["primary", () => theme.palette.primary.main],
    ["text.primary", () => theme.palette.text.primary],
    ["text.secondary", () => theme.palette.text.secondary],
  ])("keeps %s at 4.5:1 on every surface", (_name, color) => {
    for (const background of backgrounds) {
      expect(contrastRatio(color(), background), background).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("leaves no literal of the old blue or text color in the source", () => {
    const offenders = sourceFiles(SRC)
      .filter((file) => /#03689e|#3a3541/i.test(readFileSync(file, "utf8")))
      .map((file) => relative(SRC, file));
    expect(offenders).toEqual([]);
  });
});

describe("theme fields", () => {
  const renderUnderTheme = (ui: React.ReactElement) =>
    render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);
  const notch = (container: HTMLElement) => container.querySelector("fieldset") as HTMLElement;

  it("round the corners and paint a white background", () => {
    const { container } = renderUnderTheme(<TextField label="Nombre" />);
    const root = container.querySelector(".MuiOutlinedInput-root") as HTMLElement;
    expect(getComputedStyle(root).borderRadius).toBe("10px");
    expect(getComputedStyle(root).backgroundColor).toBe("rgb(255, 255, 255)");
  });

  it("draw the border in the field line, then in blue once focused", () => {
    const { container } = renderUnderTheme(<TextField label="Nombre" />);
    expect(getComputedStyle(notch(container)).borderColor).toBe("rgb(182, 198, 214)");
    fireEvent.focus(screen.getByLabelText("Nombre"));
    expect(getComputedStyle(notch(container)).borderColor).toBe("rgb(13, 100, 160)");
  });

  it("keep an error field red, also while focused", () => {
    const { container } = renderUnderTheme(
      <TextField label="Nombre" error helperText="Falta el nombre" />
    );
    fireEvent.focus(screen.getByLabelText("Nombre"));
    const red = "rgb(184, 50, 39)";
    expect(getComputedStyle(notch(container)).borderColor).toBe(red);
    expect(getComputedStyle(container.querySelector("label") as HTMLElement).color).toBe(red);
    expect(getComputedStyle(screen.getByText("Falta el nombre")).color).toBe(red);
  });

  it("give a select and a bare input the same corners", () => {
    const { container } = renderUnderTheme(
      <>
        <TextField select label="País" value="" />
        <FormControl>
          <OutlinedInput />
        </FormControl>
      </>
    );
    const roots = container.querySelectorAll(".MuiOutlinedInput-root");
    expect(roots).toHaveLength(2);
    roots.forEach((root) => expect(getComputedStyle(root).borderRadius).toBe("10px"));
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
      neutralBackground: "#eef2f6",
      layerTile: "#ff0000",
      layerTileAllowed: "#00c853",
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
