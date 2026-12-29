"use client";
import Fuse from "fuse.js";
import { useMemo } from "react";
import { exactMatches, normalizeSearchText, type SearchSpec } from "@/utils/search";

/**
 * Searches a list: the items that contain every word of the query, in list
 * order, or, when none does, the most similar items (approximate search).
 *
 * @template T - The type of items in the list.
 * @param {T[]} list - The list of items to search through.
 * @param {string} searchValue - The search string to match against the list items.
 * @param {SearchSpec<T>} spec - The searched fields. Keep it a stable reference.
 * @returns {T[]} - The list itself for an empty query, otherwise the matches.
 */
export const useSearch = <T,>(
  list: T[],
  searchValue: string,
  spec: SearchSpec<T>
): T[] => {
  const fuse = useMemo(
    () =>
      new Fuse(list, {
        threshold: 0.5,
        ignoreDiacritics: true,
        keys: spec.keys,
      }),
    [list, spec]
  );

  return useMemo(() => {
    if (!normalizeSearchText(searchValue)) return list;
    const exact = exactMatches(list, searchValue, spec.values);
    if (exact.length > 0) return exact;
    return fuse.search(searchValue).map((res) => res.item);
  }, [searchValue, fuse, list, spec]);
};
