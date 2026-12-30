import { omit, orderBy } from "lodash";
import type { SortBy } from "@/components/reusable/Table";

/**
 * What the table helpers need to know of a column: how it sorts and how it
 * filters. The table's own column type extends it with the rendering.
 */
export interface DataColumn<T> {
  attr: string;
  /** Sortable when set. */
  sortValue?: (row: T) => string | number | null;
  /** Filterable when set: the value's key, its label, and the order of the keys. */
  filter?: {
    value: (row: T) => string;
    label?: (key: string) => string;
    order?: (a: string, b: string) => number;
  };
}

/**
 * Per column attr, the value keys the column hides. Exclusions rather than an
 * inclusion list, so a value that shows up later is visible by default.
 */
export type ColumnFilters = Record<string, string[]>;

export interface DistinctValue {
  key: string;
  label: string;
  count: number;
}

/**
 * The rows no active column hides. `except` skips one column, so its menu can list
 * the values its own filter hides.
 */
export const applyColumnFilters = <T>(
  rows: T[],
  columns: DataColumn<T>[],
  filters: ColumnFilters,
  except?: string
): T[] => {
  const active = columns
    .filter(
      (column) =>
        column.filter && column.attr !== except && filters[column.attr]?.length
    )
    .map((column) => ({
      value: column.filter!.value,
      hidden: new Set(filters[column.attr]),
    }));
  if (active.length === 0) return rows;
  return rows.filter((row) => active.every(({ value, hidden }) => !hidden.has(value(row))));
};

/** The column's distinct values in `rows`, with how many rows have each. */
export const distinctValues = <T>(
  rows: T[],
  column: DataColumn<T>
): DistinctValue[] => {
  const filter = column.filter;
  if (!filter) return [];
  const counts = new Map<string, number>();
  rows.forEach((row) => {
    const key = filter.value(row);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  });
  const values = [...counts].map(([key, count]) => ({
    key,
    label: filter.label ? filter.label(key) : key,
    count,
  }));
  return filter.order
    ? values.sort((a, b) => filter.order!(a.key, b.key))
    : values.sort((a, b) =>
        a.label.localeCompare(b.label, undefined, {
          numeric: true,
          sensitivity: "base",
        })
      );
};

/** The column's filter hides at least one of `rows`. */
export const isColumnFilterActive = <T>(
  rows: T[],
  column: DataColumn<T>,
  filters: ColumnFilters
): boolean => {
  const keys = filters[column.attr];
  if (!column.filter || !keys?.length) return false;
  const { value } = column.filter;
  const hidden = new Set(keys);
  return rows.some((row) => hidden.has(value(row)));
};

/** Some column's filter hides at least one of `rows`. */
export const hasActiveFilters = <T>(
  rows: T[],
  columns: DataColumn<T>[],
  filters: ColumnFilters
): boolean => columns.some((column) => isColumnFilterActive(rows, column, filters));

/**
 * A column's hidden keys after "Aplicar": those hidden before that the menu didn't
 * list stay hidden, and every listed key not kept becomes hidden.
 */
export const nextHidden = (
  previous: string[],
  listed: string[],
  kept: string[]
): string[] => {
  const listedKeys = new Set(listed);
  const keptKeys = new Set(kept);
  return [
    ...previous.filter((key) => !listedKeys.has(key)),
    ...listed.filter((key) => !keptKeys.has(key)),
  ];
};

/** `filters` with the column's hidden keys replaced; an empty list drops the column. */
export const withColumnHidden = (
  filters: ColumnFilters,
  attr: string,
  hidden: string[]
): ColumnFilters => {
  const rest = omit(filters, attr);
  return hidden.length > 0 ? { ...rest, [attr]: hidden } : rest;
};

/**
 * The rows ordered by the sorted column, in their own order when `sort` is null.
 * Rows without a value (null) go last in either direction.
 */
export const sortRows = <T>(
  rows: T[],
  columns: DataColumn<T>[],
  sort: SortBy | null
): T[] => {
  const sortValue = sort && columns.find(({ attr }) => attr === sort.attr)?.sortValue;
  if (!sort || !sortValue) return rows;
  return orderBy(
    rows,
    [(row) => sortValue(row) === null, sortValue],
    ["asc", sort.order]
  );
};

/** A header press: ascending, then descending, then the table's order. */
export const cycleSort = (sort: SortBy | null, attr: string): SortBy | null => {
  if (!sort || sort.attr !== attr) return { attr, order: "asc" };
  return sort.order === "asc" ? { attr, order: "desc" } : null;
};
