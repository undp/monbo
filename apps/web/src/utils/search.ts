import { removeDiacritics } from "./strings";

export interface SearchSpec<T> {
  /** Fuse key paths for the approximate fallback, e.g. "id" or "farm.id". */
  keys: string[];
  /** The same fields as strings, for the exact pass. */
  values: (item: T) => ReadonlyArray<string | null | undefined>;
}

/** Lower case, without accents, runs of whitespace as one space, trimmed. */
export const normalizeSearchText = (text: string): string =>
  removeDiacritics(text).toLowerCase().replace(/\s+/g, " ").trim();

/** The items where every word of the query is inside one of its values; list order kept. */
export const exactMatches = <T,>(
  list: readonly T[],
  query: string,
  values: (item: T) => ReadonlyArray<string | null | undefined>
): T[] => {
  const tokens = normalizeSearchText(query).split(" ").filter(Boolean);
  if (tokens.length === 0) return [...list];
  return list.filter((item) => {
    const texts = values(item).map((value) => normalizeSearchText(value ?? ""));
    return tokens.every((token) => texts.some((text) => text.includes(token)));
  });
};
