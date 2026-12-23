import { LONGEST_WHOLE_WORD, splitAtSeparators } from "./wordBreaks";

// The summary table's columns: the polygon's three, then one per category of the
// report. The more categories, the smaller the text, so a result label fits its
// column; a word that still doesn't is split.

/** A4 (595 pt) minus the page's side paddings. */
const TABLE_WIDTH = 535;
const CELL_PADDING = 6;
/** The category dot and its gaps, before the category's name. */
const HEADER_DOT = 18;

// Roboto's average character width, per point of font size
const LOWERCASE = 0.52;
const CAPITALS = 0.61;

const REGULAR_CHIP = { chipFontSize: 8, chipPadding: 8 };
// `resultChipCompact` in styles.ts
const COMPACT_CHIP = { chipFontSize: 7, chipPadding: 4 };
const DENSITIES = [
  { upTo: 2, fixed: [14, 22, 16], fontSize: 11, headerFontSize: 11, ...REGULAR_CHIP },
  { upTo: 3, fixed: [14, 15, 13], fontSize: 9, headerFontSize: 9, ...REGULAR_CHIP },
  { upTo: Infinity, fixed: [14, 15, 13], fontSize: 8, headerFontSize: 7, ...COMPACT_CHIP },
];

export const summaryTableLayout = (
  categoryCount: number,
  withProduction = true
) => {
  const { fixed: allFixed, fontSize, headerFontSize, chipFontSize, chipPadding } = DENSITIES.find(
    ({ upTo }) => categoryCount <= upTo
  )!;
  const fixed = withProduction ? allFixed : allFixed.slice(0, 2);
  const category =
    (100 - fixed.reduce((sum, width) => sum + width, 0)) / Math.max(categoryCount, 1);
  const inner = (width: number) => (width / 100) * TABLE_WIDTH - 2 * CELL_PADDING;
  const lineLength = (width: number, size: number, character: number) =>
    Math.max(1, Math.floor(width / (size * character)));
  // The break is in the text itself: in a narrow column react-pdf may let a word run
  // over instead of using the break points of a hyphenation callback.
  const breakWords = (maxLength: number) => (text: string) =>
    text.replace(/\S+/g, (word) =>
      word.length <= maxLength
        ? word
        : splitAtSeparators(word, Math.max(1, maxLength - 1)).join("-\n")
    );

  return {
    widths: [...fixed, ...Array<number>(categoryCount).fill(category)].map(
      (width) => `${width}%`
    ),
    fontSize,
    headerFontSize,
    compactChips: chipPadding === COMPACT_CHIP.chipPadding,
    /** A polygon id prints exactly as it is, in lines of up to this length. */
    idLineLength: Math.min(LONGEST_WHOLE_WORD, lineLength(inner(fixed[0]), fontSize, CAPITALS)),
    breakText: breakWords(lineLength(inner(fixed[1]), fontSize, LOWERCASE)),
    breakHeader: breakWords(lineLength(inner(category) - HEADER_DOT, headerFontSize, LOWERCASE)),
    breakLabel: breakWords(lineLength(inner(category) - 2 * chipPadding, chipFontSize, CAPITALS)),
  };
};
