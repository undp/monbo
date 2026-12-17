import { describe, expect, it } from "vitest";
import type ExcelJS from "exceljs";
import { MONBO_COLORS } from "@/config/colors";
import { argb, styleSheetCell } from "./excelLook";

const styled = (row: number, mandatory = false) => {
  const cell = {} as ExcelJS.Cell;
  styleSheetCell(cell, row, mandatory);
  return cell;
};

const channel = (hex: string, at: number) => {
  const value = parseInt(hex.slice(at, at + 2), 16) / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};

const luminance = (argbColor: string) =>
  0.2126 * channel(argbColor, 2) +
  0.7152 * channel(argbColor, 4) +
  0.0722 * channel(argbColor, 6);

const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

describe("argb", () => {
  it("writes a CSS hex color as ExcelJS's ARGB", () => {
    expect(argb("#0d64a0")).toBe("FF0D64A0");
    expect(argb(MONBO_COLORS.white)).toBe("FFFFFFFF");
  });
});

describe("the Excel look's text colors", () => {
  it.each([
    ["a mandatory mark", 1, true],
    ["the headers", 2, false],
    ["the example", 3, false],
    ["a farm", 4, false],
  ])("have 4.5:1 contrast on the fill of %s", (_, row, mandatory) => {
    const cell = styled(row, mandatory);
    const fill =
      cell.fill?.type === "pattern" ? cell.fill.fgColor?.argb : undefined;
    const text = cell.font?.color?.argb as string;
    expect(contrast(text, fill ?? argb(MONBO_COLORS.white))).toBeGreaterThanOrEqual(4.5);
  });

  it("puts the tint, not the blue, over an optional column's mark", () => {
    const fill = (styled(1, false).fill as ExcelJS.FillPattern).fgColor?.argb;
    expect(fill).toBe(argb(MONBO_COLORS.blueTint));
    expect((styled(1, true).fill as ExcelJS.FillPattern).fgColor?.argb).toBe(
      argb(MONBO_COLORS.blue)
    );
  });
});
