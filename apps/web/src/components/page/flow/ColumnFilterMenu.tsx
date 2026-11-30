"use client";

import { useMemo, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Divider,
  FormControlLabel,
  MenuItem,
  MenuList,
  Popover,
  TextField,
  Typography,
} from "@mui/material";
import { useTranslation } from "react-i18next";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import type { FlowColumn } from "@/components/page/flow/FlowDataTable";
import type { SortBy } from "@/components/reusable/Table";
import {
  applyColumnFilters,
  distinctValues,
  nextHidden,
  withColumnHidden,
  type ColumnFilters,
} from "@/utils/dataTable";
import { removeDiacritics } from "@/utils/strings";

/** More values than this are not listed: the search finds the rest. */
export const MAX_LISTED_VALUES = 200;

interface ColumnFilterMenuProps<T> {
  column: FlowColumn<T>;
  anchor: HTMLElement;
  /** The funnel button's name, also the menu's. */
  name: string;
  /** What the page lists, before the column filters. */
  rows: T[];
  columns: FlowColumn<T>[];
  filters: ColumnFilters;
  onFiltersChange: (filters: ColumnFilters) => void;
  onSortChange: (sort: SortBy) => void;
  onClose: () => void;
}

const normalize = (text: string) => removeDiacritics(text).toLowerCase();

/**
 * A column's menu, like a spreadsheet's: sort, a search over the values, and a
 * checklist of them with their counts. The list holds the values of the rows the
 * other columns leave, so the filters cascade. Mount it only while open: its
 * ticks start from the column's current filter.
 */
export function ColumnFilterMenu<T>({
  column,
  anchor,
  name,
  rows,
  columns,
  filters,
  onFiltersChange,
  onSortChange,
  onClose,
}: ColumnFilterMenuProps<T>) {
  const { t } = useTranslation();
  const { attr } = column;
  const [query, setQuery] = useState("");
  const [hidden, setHidden] = useState(() => new Set(filters[attr] ?? []));

  const values = useMemo(
    () =>
      distinctValues(applyColumnFilters(rows, columns, filters, attr), column).map(
        (value) => ({
          ...value,
          label: value.key === "" ? t("common:dataTable.blank") : value.label,
        })
      ),
    [rows, columns, filters, attr, column, t]
  );
  const searched = normalize(query.trim());
  const matching = searched
    ? values.filter(({ label }) => normalize(label).includes(searched))
    : values;
  const listed = matching.slice(0, MAX_LISTED_VALUES);
  const keptKeys = matching.filter(({ key }) => !hidden.has(key)).map(({ key }) => key);
  const keptCount = keptKeys.length;

  const toggle = (key: string) =>
    setHidden((previous) => {
      const next = new Set(previous);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  const toggleAll = () =>
    setHidden((previous) => {
      const next = new Set(previous);
      matching.forEach(({ key }) =>
        keptCount === matching.length ? next.add(key) : next.delete(key)
      );
      return next;
    });

  const sortBy = (order: SortBy["order"]) => {
    onSortChange({ attr, order });
    onClose();
  };
  const apply = () => {
    onFiltersChange(
      withColumnHidden(
        filters,
        attr,
        nextHidden(
          filters[attr] ?? [],
          values.map(({ key }) => key),
          keptKeys
        )
      )
    );
    onClose();
  };
  const clear = () => {
    onFiltersChange(withColumnHidden(filters, attr, []));
    onClose();
  };

  const numeric = column.sortKind === "number";
  return (
    <Popover
      open
      anchorEl={anchor}
      onClose={onClose}
      anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
      slotProps={{
        paper: { "aria-label": name, sx: { width: 280, maxWidth: "calc(100vw - 32px)" } },
      }}
    >
      {column.sortValue && (
        <>
          <MenuList dense>
            <MenuItem onClick={() => sortBy("asc")}>
              {t(numeric ? "common:dataTable.sortAscNumber" : "common:dataTable.sortAsc")}
            </MenuItem>
            <MenuItem onClick={() => sortBy("desc")}>
              {t(numeric ? "common:dataTable.sortDescNumber" : "common:dataTable.sortDesc")}
            </MenuItem>
          </MenuList>
          <Divider />
        </>
      )}
      <Box sx={{ padding: 1.5, paddingBottom: 0.5 }}>
        <TextField
          autoFocus
          fullWidth
          size="small"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("common:dataTable.search")}
          slotProps={{ htmlInput: { "aria-label": t("common:dataTable.search") } }}
        />
      </Box>
      <Box sx={{ maxHeight: 280, overflowY: "auto", paddingX: 1.5 }}>
        <FormControlLabel
          sx={{ display: "flex", marginRight: 0 }}
          label={t("common:dataTable.selectAll")}
          control={
            <Checkbox
              size="small"
              checked={matching.length > 0 && keptCount === matching.length}
              indeterminate={keptCount > 0 && keptCount < matching.length}
              disabled={matching.length === 0}
              onChange={toggleAll}
            />
          }
        />
        {listed.map(({ key, label, count }) => (
          <FormControlLabel
            key={key}
            sx={{ display: "flex", marginRight: 0, overflowWrap: "anywhere" }}
            label={`${label} (${count})`}
            control={
              <Checkbox
                size="small"
                checked={!hidden.has(key)}
                onChange={() => toggle(key)}
              />
            }
          />
        ))}
        {matching.length > listed.length && (
          <Typography
            variant="caption"
            component="p"
            sx={{ color: FLOW_COLORS.muted, paddingY: 0.5 }}
          >
            {t("common:dataTable.tooMany", {
              shown: listed.length,
              total: matching.length,
            })}
          </Typography>
        )}
      </Box>
      <Divider />
      <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 1, padding: 1.5 }}>
        <Button size="small" onClick={clear}>
          {t("common:dataTable.clear")}
        </Button>
        <Button
          size="small"
          variant="contained"
          disabled={keptCount === 0}
          onClick={apply}
        >
          {t("common:dataTable.apply")}
        </Button>
      </Box>
    </Popover>
  );
}
