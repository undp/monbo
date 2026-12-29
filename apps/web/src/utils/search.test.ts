import { describe, expect, it } from "vitest";
import { exactMatches, normalizeSearchText } from "./search";

interface Item {
  id: string;
  producer: string;
  crop?: string;
}

const values = (item: Item) => [item.id, item.producer, item.crop];
const ids = (list: Item[]) => list.map((item) => item.id);

describe("normalizeSearchText", () => {
  it("lowers the case, drops accents and collapses spaces", () => {
    expect(normalizeSearchText("  Juan   PÉREZ ")).toBe("juan perez");
  });
});

describe("exactMatches", () => {
  it("keeps an ID apart from the IDs that share its prefix", () => {
    const farms = [
      { id: "CO-LIBRE", producer: "A" },
      { id: "CO-MEDIA", producer: "B" },
    ];
    expect(ids(exactMatches(farms, "co-libre", values))).toEqual(["CO-LIBRE"]);
  });

  it("matches a numbered ID by itself or by its number", () => {
    const farms = ["F-001", "F-010", "F-100"].map((id) => ({ id, producer: "A" }));
    expect(ids(exactMatches(farms, "F-001", values))).toEqual(["F-001"]);
    expect(ids(exactMatches(farms, "001", values))).toEqual(["F-001"]);
  });

  it("ignores accents in the producer", () => {
    const farms = [{ id: "F01", producer: "Juan Pérez" }];
    expect(ids(exactMatches(farms, "perez", values))).toEqual(["F01"]);
  });

  it("wants every word, each in any field", () => {
    const farms = [
      { id: "F01", producer: "Juan Pérez", crop: "Café" },
      { id: "F02", producer: "Ana Soto", crop: "Café" },
    ];
    expect(ids(exactMatches(farms, "juan café", values))).toEqual(["F01"]);
  });

  it("reads upper case and extra spaces as the same query", () => {
    const farms = [{ id: "CO-LIBRE", producer: "A" }];
    expect(ids(exactMatches(farms, "  CO-LIBRE  ", values))).toEqual(["CO-LIBRE"]);
  });

  it("lists every item, in order, for an empty query", () => {
    const farms = [
      { id: "F02", producer: "Ana" },
      { id: "F01", producer: "Ana" },
    ];
    expect(exactMatches(farms, "   ", values)).toEqual(farms);
  });

  it("keeps the list's order", () => {
    const farms = [
      { id: "F02", producer: "Ana" },
      { id: "F01", producer: "Ana" },
    ];
    expect(ids(exactMatches(farms, "ana", values))).toEqual(["F02", "F01"]);
  });
});
