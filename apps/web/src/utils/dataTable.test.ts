import { describe, expect, it, vi } from "vitest";
import {
  applyColumnFilters,
  cycleSort,
  distinctValues,
  hasActiveFilters,
  isColumnFilterActive,
  nextHidden,
  sortRows,
  withColumnHidden,
  type DataColumn,
} from "./dataTable";

interface Row {
  id: string;
  producer: string;
  crop: string;
}

const rows: Row[] = [
  { id: "F10", producer: "Ana", crop: "Café" },
  { id: "F2", producer: "Ana", crop: "Cacao" },
  { id: "F1", producer: "Luis", crop: "Café" },
  { id: "F3", producer: "Marta", crop: "Cacao" },
  { id: "F4", producer: "Luis", crop: "Maíz" },
];

const columns: DataColumn<Row>[] = [
  {
    attr: "producer",
    sortValue: ({ producer }) => producer,
    filter: { value: ({ producer }) => producer },
  },
  { attr: "crop", filter: { value: ({ crop }) => crop } },
  { attr: "id", sortValue: ({ id }) => Number(id.slice(1)) },
];

const ids = (list: Row[]) => list.map(({ id }) => id);

describe("applyColumnFilters", () => {
  it("hides the rows whose value a column hides, and combines columns", () => {
    expect(ids(applyColumnFilters(rows, columns, { producer: ["Ana"] }))).toEqual([
      "F1",
      "F3",
      "F4",
    ]);
    expect(
      ids(applyColumnFilters(rows, columns, { producer: ["Ana"], crop: ["Cacao"] }))
    ).toEqual(["F1", "F4"]);
  });

  it("ignores the column passed as `except`", () => {
    const filters = { producer: ["Ana"], crop: ["Cacao"] };
    expect(ids(applyColumnFilters(rows, columns, filters, "producer"))).toEqual([
      "F10",
      "F1",
      "F4",
    ]);
  });

  it("keeps every row with no filter", () => {
    expect(applyColumnFilters(rows, columns, {})).toBe(rows);
  });
});

describe("distinctValues", () => {
  it("counts each value", () => {
    expect(distinctValues(rows, columns[0])).toEqual([
      { key: "Ana", label: "Ana", count: 2 },
      { key: "Luis", label: "Luis", count: 2 },
      { key: "Marta", label: "Marta", count: 1 },
    ]);
  });

  it("orders labels naturally", () => {
    const byId: DataColumn<Row> = { attr: "id", filter: { value: ({ id }) => id } };
    expect(distinctValues(rows, byId).map(({ key }) => key)).toEqual([
      "F1",
      "F2",
      "F3",
      "F4",
      "F10",
    ]);
  });

  it("honours the column's own order and labels", () => {
    const column: DataColumn<Row> = {
      attr: "crop",
      filter: {
        value: ({ crop }) => crop,
        label: (key) => key.toUpperCase(),
        order: (a, b) => b.localeCompare(a),
      },
    };
    expect(distinctValues(rows, column).map(({ key, label }) => [key, label])).toEqual([
      ["Maíz", "MAÍZ"],
      ["Café", "CAFÉ"],
      ["Cacao", "CACAO"],
    ]);
  });
});

describe("isColumnFilterActive and hasActiveFilters", () => {
  it("is false when the hidden keys are not among the rows", () => {
    expect(isColumnFilterActive(rows, columns[0], { producer: ["Zoe"] })).toBe(false);
    expect(isColumnFilterActive(rows, columns[0], {})).toBe(false);
  });

  it("is true when the filter hides a row", () => {
    expect(isColumnFilterActive(rows, columns[0], { producer: ["Zoe", "Ana"] })).toBe(
      true
    );
  });

  it("looks the hidden keys up in a Set, not by scanning the array", () => {
    const hidden = ["Zoe", "Ana"];
    const includes = vi.spyOn(hidden, "includes");
    expect(isColumnFilterActive(rows, columns[0], { producer: hidden })).toBe(true);
    expect(includes).not.toHaveBeenCalled();
  });

  it("hasActiveFilters is true when any column is active", () => {
    expect(hasActiveFilters(rows, columns, { producer: ["Zoe"] })).toBe(false);
    expect(hasActiveFilters(rows, columns, { producer: ["Zoe"], crop: ["Maíz"] })).toBe(
      true
    );
  });
});

describe("nextHidden", () => {
  it("keeps the hidden keys the menu did not list and hides the listed ones not kept", () => {
    expect(nextHidden(["x", "a"], ["a", "b", "c"], ["a"]).sort()).toEqual([
      "b",
      "c",
      "x",
    ]);
  });
});

describe("nextHidden lookups", () => {
  it("does not scan the lists with includes", () => {
    const previous = ["x", "a"];
    const listed = ["a", "b", "c"];
    const kept = ["a"];
    const spies = [previous, listed, kept].map((list) => vi.spyOn(list, "includes"));
    nextHidden(previous, listed, kept);
    spies.forEach((spy) => expect(spy).not.toHaveBeenCalled());
  });
});

describe("withColumnHidden", () => {
  it("sets the column's hidden keys and drops the column when empty", () => {
    expect(withColumnHidden({ a: ["1"] }, "b", ["2"])).toEqual({ a: ["1"], b: ["2"] });
    expect(withColumnHidden({ a: ["1"], b: ["2"] }, "b", [])).toEqual({ a: ["1"] });
  });
});

describe("sortRows and cycleSort", () => {
  it("orders by the column's sort value, asc and desc", () => {
    expect(ids(sortRows(rows, columns, { attr: "id", order: "asc" }))).toEqual([
      "F1",
      "F2",
      "F3",
      "F4",
      "F10",
    ]);
    expect(ids(sortRows(rows, columns, { attr: "id", order: "desc" }))).toEqual([
      "F10",
      "F4",
      "F3",
      "F2",
      "F1",
    ]);
  });

  it("puts the rows without a value last, ascending or descending", () => {
    const sparse = [
      { ...rows[0], id: "F5" },
      { ...rows[1], id: "Fx" },
      { ...rows[2], id: "F1" },
    ];
    const withGaps: DataColumn<Row>[] = [
      {
        attr: "id",
        sortValue: ({ id }) => (id === "Fx" ? null : Number(id.slice(1))),
      },
    ];
    expect(ids(sortRows(sparse, withGaps, { attr: "id", order: "asc" }))).toEqual([
      "F1",
      "F5",
      "Fx",
    ]);
    expect(ids(sortRows(sparse, withGaps, { attr: "id", order: "desc" }))).toEqual([
      "F5",
      "F1",
      "Fx",
    ]);
  });

  it("keeps the order with no sort or a column that does not sort", () => {
    expect(sortRows(rows, columns, null)).toBe(rows);
    expect(sortRows(rows, columns, { attr: "crop", order: "asc" })).toBe(rows);
  });

  it("cycles asc, desc, none on one column and restarts on another", () => {
    const asc = cycleSort(null, "id");
    expect(asc).toEqual({ attr: "id", order: "asc" });
    const desc = cycleSort(asc, "id");
    expect(desc).toEqual({ attr: "id", order: "desc" });
    expect(cycleSort(desc, "id")).toBeNull();
    expect(cycleSort(desc, "producer")).toEqual({ attr: "producer", order: "asc" });
  });
});
