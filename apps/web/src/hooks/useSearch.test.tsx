import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { makeFarm } from "@/test/factories";
import { FARM_SEARCH } from "@/utils/farmSearch";
import type { SearchSpec } from "@/utils/search";
import { useSearch } from "./useSearch";

interface Producer {
  name: string;
}

const PRODUCERS: Producer[] = [
  { name: "Ana Pérez" },
  { name: "Luis Mora" },
  { name: "Carla Rojas" },
];
// Stable reference: the hook memoizes on it, as callers do.
const BY_NAME: SearchSpec<Producer> = {
  keys: ["name"],
  values: (producer) => [producer.name],
};

const idsFound = (farmIds: string[], query: string) => {
  const farms = farmIds.map((id) => makeFarm({ id }));
  const { result } = renderHook(() => useSearch(farms, query, FARM_SEARCH));
  return result.current.map((farm) => farm.id);
};

describe("useSearch", () => {
  it("returns the whole list for an empty query", () => {
    const { result } = renderHook(() => useSearch(PRODUCERS, "", BY_NAME));

    expect(result.current).toBe(PRODUCERS);
  });

  it("finds an approximate match when nothing matches exactly", () => {
    const { result } = renderHook(() => useSearch(PRODUCERS, "Mra", BY_NAME));

    expect(result.current[0]).toEqual({ name: "Luis Mora" });
  });

  it("matches without accents", () => {
    const { result } = renderHook(() => useSearch(PRODUCERS, "perez", BY_NAME));

    expect(result.current).toEqual([{ name: "Ana Pérez" }]);
  });

  it("lists only the exact ID, not the IDs that share its prefix", () => {
    expect(idsFound(["CO-LIBRE", "CO-MEDIA", "CO-BAJA"], "co-libre")).toEqual([
      "CO-LIBRE",
    ]);
  });

  it("lists only the exact numbered ID", () => {
    expect(idsFound(["F-001", "F-010", "F-100"], "F-001")).toEqual(["F-001"]);
  });

  it("falls back to the similar farms for a typo, the closest first", () => {
    expect(idsFound(["CO-MEDIA", "CO-LIBRE", "CO-BAJA"], "co-librx")[0]).toBe(
      "CO-LIBRE"
    );
  });
});
