import { createElement } from "react";
import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { render, screen } from "@testing-library/react";
import { Box, ThemeProvider } from "@mui/material";
import { describe, expect, it } from "vitest";
import theme from "@/config/theme";
import { contrastRatio } from "@/test/contrast";
import { SRC, sourceFiles } from "@/test/sourceFiles";
import { FLOW_COLORS, STEPPER_ENTRANCE, VISUALLY_HIDDEN } from "./flowStyles";

const MIN_RATIO = 4.5;

const expectContrast = (
  token: "muted" | "ok" | "warn",
  backgrounds: (keyof typeof FLOW_COLORS)[]
) => {
  for (const background of backgrounds) {
    const ratio = contrastRatio(FLOW_COLORS[token], FLOW_COLORS[background]);
    expect(
      ratio,
      `${token} ${FLOW_COLORS[token]} on ${background} ${FLOW_COLORS[background]}`
    ).toBeGreaterThanOrEqual(MIN_RATIO);
  }
};

describe("FLOW_COLORS text contrast", () => {
  it("muted meets 4.5:1 on every background it is drawn on", () => {
    expectContrast("muted", ["white", "pageBackground", "blue50", "blue25", "mint"]);
  });

  it("ok meets 4.5:1 on its background and on white", () => {
    expectContrast("ok", ["okBackground", "white"]);
  });

  it("warn meets 4.5:1 on its background and on white", () => {
    expectContrast("warn", ["warnBackground", "white"]);
  });
});

describe("shared colors", () => {
  it("keep their value under both names", () => {
    const shared = {
      blue: "#0d64a0",
      blueDark: "#0a4f7e",
      ink: "#0b2545",
      muted: "#546a80",
      line: "#e2ecf5",
      fieldLine: "#b6c6d6",
      mint: "#eef7f1",
    };
    const { landing } = theme.palette;
    for (const [name, value] of Object.entries(shared)) {
      expect(FLOW_COLORS[name as keyof typeof FLOW_COLORS], `FLOW ${name}`).toBe(value);
      expect(landing[name as keyof typeof landing], `landing ${name}`).toBe(value);
    }
    expect(FLOW_COLORS).toMatchObject({
      blue50: "#e8f1fa",
      ink2: "#3d5873",
      fieldLineHover: "#8aa3bb",
      pageBackground: "#f6faf8",
      forestInk: "#0e3b30",
      leafDark: "#2f8f5e",
      leaf: "#5cc08a",
      leafInk: "#06301f",
      white: "#ffffff",
      bad: "#b83227",
    });
    expect(landing).toMatchObject({
      blueTint: "#e8f1fa",
      inkSecondary: "#3d5873",
      silhouette: "#8aa3bb",
      background: "#f6faf8",
      forest: "#0e3b30",
      leaf: "#2f8f5e",
      leafLight: "#5cc08a",
      onLeafLight: "#06301f",
    });
  });
});

describe("STEPPER_ENTRANCE", () => {
  it("ends every stage and bar within 400 ms", () => {
    const last = Math.max(...STEPPER_ENTRANCE.stageDelays, ...STEPPER_ENTRANCE.barDelays);
    expect(last + STEPPER_ENTRANCE.seconds).toBeLessThan(0.4);
  });
});

describe("VISUALLY_HIDDEN", () => {
  it("measures 1 px by 1 px with a -1 px margin, never a fraction or a theme spacing", () => {
    render(
      createElement(
        ThemeProvider,
        { theme },
        createElement(Box, { role: "status", sx: VISUALLY_HIDDEN })
      )
    );

    const style = getComputedStyle(screen.getByRole("status"));
    expect(style.width).toBe("1px");
    expect(style.height).toBe("1px");
    expect(style.margin).toBe("-1px");
  });

  it("is the only screen-reader-only style in the source", () => {
    const own = sourceFiles(SRC)
      .map((file) => ({ path: relative(SRC, file), source: readFileSync(file, "utf8") }))
      .filter(({ path, source }) => path !== "components/page/flow/flowStyles.ts" && source.includes('clip: "rect(0 0 0 0)"'))
      .map(({ path }) => path);

    expect(own).toEqual([]);
  });
});
