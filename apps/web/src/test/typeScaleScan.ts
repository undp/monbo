import { TYPE_SCALE } from "@/config/typeScale";

const FONT_SIZE_VALUE = /\bfontSize:\s*(\{[^}]*\}|"[^"]*"|-?\d+(?:\.\d+)?)/g;
const NUMBER = /-?\d+(?:\.\d+)?/g;

const isOnScale = (value: number) => (TYPE_SCALE as readonly number[]).includes(value);

/** Every `fontSize:` value of a source off the type scale, with its 1-based line. */
export const offendingFontSizes = (source: string) => {
  const offenders: { line: number; value: number }[] = [];
  for (const match of source.matchAll(FONT_SIZE_VALUE)) {
    const line = source.slice(0, match.index).split("\n").length;
    const raw = match[1];
    if (raw.startsWith('"') && !/^"-?\d+(?:\.\d+)?px"$/.test(raw)) continue;
    for (const number of raw.match(NUMBER) ?? []) {
      const value = Number(number);
      if (!isOnScale(value)) offenders.push({ line, value });
    }
  }
  return offenders;
};
