import type ExcelJS from "exceljs";
import { MONBO_COLORS } from "@/config/colors";

export const TEMPLATE_ROW_HEIGHTS = [16.5, 36.75, 48] as const;

/** `"#0d64a0"` as the `FF0D64A0` ARGB ExcelJS writes. */
export const argb = (hex: string): string =>
  `FF${hex.replace("#", "").toUpperCase()}`;

const side: Partial<ExcelJS.Border> = {
  style: "thin",
  color: { argb: argb(MONBO_COLORS.fieldLine) },
};

const BORDER: Partial<ExcelJS.Borders> = {
  left: side,
  right: side,
  top: side,
  bottom: side,
};

const solidFill = (hex: string): ExcelJS.Fill => ({
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: argb(hex) },
  bgColor: { argb: argb(hex) },
});

const font = (
  hex: string,
  style: { bold?: boolean; italic?: boolean } = {}
): Partial<ExcelJS.Font> => ({
  name: "Arial",
  size: 12,
  color: { argb: argb(hex) },
  ...style,
});

/**
 * Sets the border, the fill and the font of a cell by its row: 1 the mandatory
 * marks, 2 the headers, 3 the example, and the farms below. `eudr` turns a header
 * green; only the upload template passes it. It never touches the value, the number
 * format or the alignment.
 */
export const styleSheetCell = (
  cell: ExcelJS.Cell,
  row: number,
  options: { eudr?: boolean } = {}
): void => {
  cell.border = BORDER;
  if (row === 1) {
    cell.fill = solidFill(MONBO_COLORS.blue);
    cell.font = font(MONBO_COLORS.white, { italic: true });
  } else if (row === 2 && options.eudr) {
    cell.fill = solidFill(MONBO_COLORS.leafLight);
    cell.font = font(MONBO_COLORS.onLeafLight, { bold: true });
  } else if (row === 2) {
    cell.fill = solidFill(MONBO_COLORS.blueTint);
    cell.font = font(MONBO_COLORS.ink, { bold: true });
  } else if (row === 3) {
    cell.fill = solidFill(MONBO_COLORS.pageBackground);
    cell.font = font(MONBO_COLORS.muted, { italic: true });
  } else {
    cell.font = font(MONBO_COLORS.ink);
  }
};
