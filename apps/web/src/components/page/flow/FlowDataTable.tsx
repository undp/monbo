"use client";

import { useMemo, useRef, useState } from "react";
import {
  Box,
  IconButton,
  SxProps,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableRow,
  TableSortLabel,
  Theme,
} from "@mui/material";
import FilterAltIcon from "@mui/icons-material/FilterAlt";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useTranslation } from "react-i18next";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { FLOW_TABLE_FRAME, FLOW_TABLE_SX } from "@/components/page/flow/flowTable";
import { ColumnFilterMenu } from "@/components/page/flow/ColumnFilterMenu";
import type { HeaderGroup, SortBy } from "@/components/reusable/Table";
import {
  applyColumnFilters,
  cycleSort,
  isColumnFilterActive,
  sortRows,
  type ColumnFilters,
  type DataColumn,
} from "@/utils/dataTable";

export interface FlowColumn<T> extends DataColumn<T> {
  header: React.ReactNode;
  /** Plain text of the header, for the filter button's name. */
  headerText: string;
  render: (row: T) => React.ReactNode;
  /** The sort items' wording in the column menu. Default "text". */
  sortKind?: "text" | "number";
  headerSx?: SxProps<Theme>;
  cellSx?: SxProps<Theme>;
}

/** Lists longer than this only render the rows in view (and a few around). */
export const VIRTUALIZE_FROM = 100;
/** A one-line row; longer texts wrap, and each row is measured once drawn. */
const ESTIMATED_ROW_HEIGHT = 57;

interface FlowDataTableProps<T> {
  /** What the page lists, after its own search and tab. */
  rows: T[];
  rowKey: (row: T) => string;
  columns: FlowColumn<T>[];
  headerGroups?: HeaderGroup[];
  /** A sticky last row, one entry per column attr. */
  footer?: Record<string, React.ReactNode>;
  sort: SortBy | null;
  onSortChange: (sort: SortBy | null) => void;
  filters: ColumnFilters;
  onFiltersChange: (filters: ColumnFilters) => void;
  onRowClick?: (row: T) => void;
  /** Shown when no row passes the filters. */
  empty: React.ReactNode;
  "aria-label": string;
}

/**
 * A results table in the flow's look: sticky header and footer inside its own
 * scrolling frame, sort and Excel-like filters from the column headers, and from
 * `VIRTUALIZE_FROM` rows on only the rows in view in the page. It filters and sorts
 * `rows` itself; the page keeps the sort and the filters.
 */
export function FlowDataTable<T>({
  rows,
  rowKey,
  columns,
  headerGroups,
  footer,
  sort,
  onSortChange,
  filters,
  onFiltersChange,
  onRowClick,
  empty,
  "aria-label": ariaLabel,
}: FlowDataTableProps<T>) {
  const { t } = useTranslation();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<{
    column: FlowColumn<T>;
    anchor: HTMLElement;
  } | null>(null);

  const shown = useMemo(
    () => sortRows(applyColumnFilters(rows, columns, filters), columns, sort),
    [rows, columns, filters, sort]
  );

  const virtualize = shown.length > VIRTUALIZE_FROM;
  // eslint-disable-next-line react-hooks/incompatible-library -- its functions are read during render, never memoized
  const virtualizer = useVirtualizer({
    count: shown.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ESTIMATED_ROW_HEIGHT,
    overscan: 8,
    enabled: virtualize,
    // Before the first measure (and in tests): a frame's worth of rows
    initialRect: { width: 0, height: 600 },
  });

  const items = virtualize ? virtualizer.getVirtualItems() : null;
  const positions = items
    ? items.map(({ index }) => index)
    : shown.map((_, index) => index);
  const spaceAbove = items?.length ? items[0].start : 0;
  const spaceBelow = items?.length
    ? virtualizer.getTotalSize() - items[items.length - 1].end
    : 0;
  const spacer = (height: number) =>
    height > 0 && (
      <tr aria-hidden>
        <td colSpan={columns.length} style={{ height, padding: 0, border: 0 }} />
      </tr>
    );

  const headerRows = headerGroups ? 2 : 1;
  const rowCount = headerRows + shown.length + (footer ? 1 : 0);
  const rowIndex = (position: number) => (virtualize ? position : undefined);

  const filterName = (column: FlowColumn<T>) =>
    t(
      isColumnFilterActive(rows, column, filters)
        ? "common:dataTable.filterColumnActive"
        : "common:dataTable.filterColumn",
      { column: column.headerText, interpolation: { escapeValue: false } }
    );

  return (
    <Box
      ref={scrollRef}
      data-testid="results-frame"
      sx={{
        ...FLOW_TABLE_FRAME,
        ...FLOW_TABLE_SX,
        flex: "0 1 auto",
        minHeight: 0,
        // The category row: its labels on the band, with no line under them
        ...(headerGroups && {
          "& thead tr:first-of-type th": { paddingBottom: 0.5, borderBottom: 0 },
        }),
        "& tfoot td": { borderBottom: 0, backgroundColor: "transparent" },
      }}
    >
      <Table
        aria-label={ariaLabel}
        aria-rowcount={virtualize ? rowCount : undefined}
      >
        <TableHead
          sx={{ position: "sticky", top: 0, zIndex: 2, backgroundColor: FLOW_COLORS.white }}
        >
          {headerGroups && (
            <TableRow aria-rowindex={rowIndex(1)}>
              {headerGroups.map(({ key, label, span, sx }) => (
                <TableCell key={key} colSpan={span} sx={sx}>
                  {label}
                </TableCell>
              ))}
            </TableRow>
          )}
          <TableRow aria-rowindex={rowIndex(headerRows)}>
            {columns.map((column) => {
              const order = sort?.attr === column.attr ? sort.order : null;
              return (
                <TableCell
                  key={column.attr}
                  sx={column.headerSx}
                  aria-sort={
                    order ? (order === "asc" ? "ascending" : "descending") : undefined
                  }
                >
                  <Box
                    component="span"
                    sx={{ display: "inline-flex", alignItems: "center", gap: 0.25 }}
                  >
                    {column.sortValue ? (
                      <TableSortLabel
                        active={order !== null}
                        direction={order ?? "asc"}
                        onClick={() => onSortChange(cycleSort(sort, column.attr))}
                      >
                        {column.header}
                      </TableSortLabel>
                    ) : (
                      column.header
                    )}
                    {column.filter && (
                      <IconButton
                        size="small"
                        aria-label={filterName(column)}
                        aria-haspopup="dialog"
                        aria-expanded={menu?.column.attr === column.attr}
                        onClick={(event) =>
                          setMenu({ column, anchor: event.currentTarget })
                        }
                        sx={{ padding: 0.25 }}
                      >
                        {isColumnFilterActive(rows, column, filters) ? (
                          <FilterAltIcon
                            sx={{ fontSize: 18, color: FLOW_COLORS.blue }}
                          />
                        ) : (
                          <FilterAltOutlinedIcon sx={{ fontSize: 18 }} />
                        )}
                      </IconButton>
                    )}
                  </Box>
                </TableCell>
              );
            })}
          </TableRow>
        </TableHead>
        <TableBody>
          {shown.length === 0 ? (
            <TableRow aria-rowindex={rowIndex(headerRows + 1)}>
              <TableCell colSpan={columns.length} sx={{ textAlign: "center" }}>
                {empty}
              </TableCell>
            </TableRow>
          ) : (
            <>
              {spacer(spaceAbove)}
              {positions.map((position) => {
                const row = shown[position];
                return (
                  <TableRow
                    key={rowKey(row)}
                    hover={!!onRowClick}
                    data-index={position}
                    ref={virtualize ? virtualizer.measureElement : undefined}
                    aria-rowindex={virtualize ? position + headerRows + 1 : undefined}
                    sx={onRowClick ? { cursor: "pointer" } : undefined}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                  >
                    {columns.map((column) => (
                      <TableCell key={column.attr} sx={column.cellSx}>
                        {column.render(row)}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })}
              {spacer(spaceBelow)}
            </>
          )}
        </TableBody>
        {footer && (
          <TableFooter
            sx={{ position: "sticky", bottom: 0, backgroundColor: "rgba(255, 255, 255, 0.7)" }}
          >
            <TableRow aria-rowindex={rowIndex(rowCount)}>
              {columns.map((column) => (
                <TableCell key={column.attr} sx={column.cellSx}>
                  {footer[column.attr] ?? null}
                </TableCell>
              ))}
            </TableRow>
          </TableFooter>
        )}
      </Table>
      {menu && (
        <ColumnFilterMenu
          column={menu.column}
          anchor={menu.anchor}
          name={filterName(menu.column)}
          rows={rows}
          columns={columns}
          filters={filters}
          onFiltersChange={onFiltersChange}
          onSortChange={onSortChange}
          onClose={() => setMenu(null)}
        />
      )}
    </Box>
  );
}
