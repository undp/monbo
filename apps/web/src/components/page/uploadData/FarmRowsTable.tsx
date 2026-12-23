"use client";

import { useRef } from "react";
import {
  Box,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useTranslation } from "react-i18next";
import { FarmTypeLabel } from "@/components/page/flow/FarmTypeLabel";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import {
  FLOW_TABLE_FRAME,
  FLOW_TABLE_ID,
  FLOW_TABLE_SX,
} from "@/components/page/flow/flowTable";
import { FarmRowCard } from "@/components/page/uploadData/FarmRowCard";
import { FarmRow } from "@/interfaces/FarmRow";
import { formatNumber } from "@/utils/numbers";
import {
  ManualSource,
  UploadSource,
  rowMark,
  rowState,
  sourceListedRows,
} from "@/utils/uploadSources";

/** "48,5 kg", in the user's language; empty when the row has no quantity. */
const productionText = (row: FarmRow, language: string): string => {
  const quantity = row.productionQuantity;
  if (quantity === null || quantity === undefined || quantity === "") return "";
  const amount =
    typeof quantity === "number" ? formatNumber(quantity, 2, language) : quantity;
  return [amount, row.productionQuantityUnit].filter(Boolean).join(" ");
};

const EMPTY_CELL = "—";

// Read by screen readers, not shown
const VISUALLY_HIDDEN = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

// On a phone the crop and the production give way to the rest
const WIDE_ONLY = { display: { xs: "none", sm: "table-cell" } } as const;

const ROW_TINT = {
  warn: FLOW_COLORS.warnBackground,
  bad: FLOW_COLORS.badBackground,
} as const;
// An excluded row reads in the muted colour (5.60:1 on white), not with opacity, which falls under AA
const EXCLUDED_ROW = { "& td, & td *": { color: `${FLOW_COLORS.muted} !important` } } as const;
const STATE_COLOR = { valid: FLOW_COLORS.ok, excluded: FLOW_COLORS.muted } as const;

const ALWAYS_SHOWN_COLUMNS = 5;
const MAX_HEIGHT = 520;
/** Lists longer than this only render the rows in view (and a few around). */
export const VIRTUALIZE_FROM = 100;
/** A one-line row; longer texts wrap, and each row is measured once drawn. */
const ESTIMATED_ROW_HEIGHT = 53;
/** A card on a phone: title, type and state, and a detail line; measured once drawn. */
const ESTIMATED_CARD_HEIGHT = 120;
// On a phone the cards scroll inside, shorter than the screen so a swipe outside still moves the page
const PHONE_FRAME = { maxHeight: "min(520px, 60svh)", overflowY: "auto" } as const;

interface FarmRowsTableProps {
  label: string;
  sources: UploadSource[];
  onRemoveRow: (source: UploadSource, index: number) => void;
  onEdit: (source: ManualSource) => void;
}

/**
 * One row per farm to upload, in list order: its ID, producer, crop, production,
 * kind and state, with a button to delete it (and to edit a drawn
 * one). The area isn't known yet: the API computes it. Long lists scroll inside,
 * and from `VIRTUALIZE_FROM` rows on only the visible ones are in the page, so a
 * file of thousands of farms stays responsive.
 */
export const FarmRowsTable: React.FC<FarmRowsTableProps> = ({
  label,
  sources,
  onRemoveRow,
  onEdit,
}) => {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const isPhone = useMediaQuery(theme.breakpoints.down("sm"));
  const scrollRef = useRef<HTMLDivElement>(null);
  const rows = sources.flatMap((source) =>
    sourceListedRows(source).map(({ row, index }) => ({ source, row, index }))
  );
  const showCrop = rows.some(({ row }) => !!row.cropType?.trim());
  const showProduction = rows.some(
    ({ row }) => productionText(row, i18n.language) !== ""
  );
  const virtualize = rows.length > VIRTUALIZE_FROM;
  // eslint-disable-next-line react-hooks/incompatible-library -- its functions are read during render, never memoized
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => (isPhone ? ESTIMATED_CARD_HEIGHT : ESTIMATED_ROW_HEIGHT),
    overscan: 8,
    enabled: virtualize,
    // Before the first measure (and in tests): the frame's full height
    initialRect: { width: 0, height: MAX_HEIGHT },
  });
  if (rows.length === 0) return null;

  const items = virtualize ? virtualizer.getVirtualItems() : null;
  const shown = items
    ? items.map(({ index }) => index)
    : rows.map((_, index) => index);
  const spaceAbove = items?.length ? items[0].start : 0;
  const spaceBelow = items?.length
    ? virtualizer.getTotalSize() - items[items.length - 1].end
    : 0;
  const spacer = (height: number) =>
    height > 0 && (
      <tr aria-hidden>
        <td colSpan={ALWAYS_SHOWN_COLUMNS + Number(showCrop) + Number(showProduction)} style={{ height, padding: 0, border: 0 }} />
      </tr>
    );

  const derive = (position: number) => {
    const { source, row, index } = rows[position];
    const id = row.id ? String(row.id) : null;
    const name = id ?? row.producerName ?? t("common:farmsUpload:manualFarm");
    const mark = rowMark(source, index);
    const state = rowState(source, index);
    const tint = state === "error" ? ROW_TINT[mark?.tone ?? "bad"] : undefined;
    const stateColor =
      state === "error" ? FLOW_COLORS[mark?.tone ?? "bad"] : STATE_COLOR[state];
    return { source, row, index, id, name, mark, state, tint, stateColor };
  };

  const renderActions = (
    source: UploadSource,
    index: number,
    name: string,
    inCard: boolean
  ) => {
    const size = inCard ? "medium" : "small";
    const withTooltip = (title: string, button: React.ReactElement) =>
      inCard ? button : <Tooltip title={title}>{button}</Tooltip>;
    return (
      <>
        {source.kind === "manual" &&
          withTooltip(
            t("common:farmsUpload:edit"),
            <IconButton
              size={size}
              aria-label={t("common:farmsUpload:table:editRow", {
                name,
                interpolation: { escapeValue: false },
              })}
              onClick={() => onEdit(source)}
            >
              <EditOutlinedIcon fontSize={size} />
            </IconButton>
          )}
        {withTooltip(
          t("common:farmsUpload:remove"),
          <IconButton
            size={size}
            aria-label={t("common:farmsUpload:table:removeRow", {
              name,
              interpolation: { escapeValue: false },
            })}
            onClick={() => onRemoveRow(source, index)}
          >
            <DeleteOutlineIcon fontSize={size} />
          </IconButton>
        )}
      </>
    );
  };

  if (isPhone) {
    return (
      <Box ref={scrollRef} sx={PHONE_FRAME}>
        <Box
          component="ul"
          role="list"
          aria-label={label}
          sx={{
            listStyle: "none",
            m: 0,
            p: 0,
            paddingTop: `${spaceAbove}px`,
            paddingBottom: `${spaceBelow}px`,
          }}
        >
          {shown.map((position) => {
            const { source, row, index, id, name, mark, state, tint, stateColor } =
              derive(position);
            return (
              <Box
                component="li"
                key={`${source.key}-${index}`}
                data-index={position}
                ref={virtualize ? virtualizer.measureElement : undefined}
                aria-setsize={virtualize ? rows.length : undefined}
                aria-posinset={virtualize ? position + 1 : undefined}
                sx={{ paddingBottom: 1.5 }}
              >
                <FarmRowCard
                  id={id}
                  producer={row.producerName ?? ""}
                  point={row.geometryType === "Point"}
                  state={state}
                  stateColor={stateColor}
                  mark={mark}
                  tint={tint}
                  crop={row.cropType ?? ""}
                  production={productionText(row, i18n.language)}
                  actions={renderActions(source, index, name, true)}
                />
              </Box>
            );
          })}
        </Box>
      </Box>
    );
  }

  const header = (key: string) => t(`common:farmsUpload:table:${key}`);
  return (
    <Box ref={scrollRef} sx={{ ...FLOW_TABLE_FRAME, maxHeight: MAX_HEIGHT }}>
      <Table
        stickyHeader
        aria-label={label}
        // With part of the rows out of the page, say how many there are
        aria-rowcount={virtualize ? rows.length + 1 : undefined}
        sx={FLOW_TABLE_SX}
      >
        <TableHead>
          <TableRow aria-rowindex={virtualize ? 1 : undefined}>
            <TableCell>{header("id")}</TableCell>
            <TableCell>{header("producer")}</TableCell>
            {showCrop && <TableCell sx={WIDE_ONLY}>{header("crop")}</TableCell>}
            {showProduction && (
              <TableCell sx={WIDE_ONLY}>{header("production")}</TableCell>
            )}
            <TableCell>{header("type")}</TableCell>
            <TableCell>{header("state")}</TableCell>
            <TableCell align="right">
              <Box component="span" sx={VISUALLY_HIDDEN}>
                {header("actions")}
              </Box>
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {spacer(spaceAbove)}
          {shown.map((position) => {
            const { source, row, index, id, name, mark, state, tint, stateColor } =
              derive(position);
            return (
              <TableRow
                key={`${source.key}-${index}`}
                hover
                sx={{
                  ...(state === "excluded" ? EXCLUDED_ROW : {}),
                  backgroundColor: tint,
                }}
                data-index={position}
                ref={virtualize ? virtualizer.measureElement : undefined}
                aria-rowindex={virtualize ? position + 2 : undefined}
              >
                <TableCell>
                  <Box
                    component="span"
                    sx={{ display: "inline-flex", alignItems: "center", gap: 0.75 }}
                  >
                    {mark && (
                      <Tooltip
                        title={
                          <Box component="ul" sx={{ m: 0, pl: 2 }}>
                            {mark.messages.map((message, at) => (
                              <li key={at}>{message}</li>
                            ))}
                          </Box>
                        }
                      >
                        <Box
                          component="span"
                          role="img"
                          tabIndex={0}
                          aria-label={t("common:farmsUpload:table:rowProblems", {
                            name,
                            problems: mark.messages.join(" "),
                            interpolation: { escapeValue: false },
                          })}
                          sx={{
                            display: "inline-flex",
                            color: FLOW_COLORS[mark.tone],
                          }}
                        >
                          {mark.tone === "warn" ? (
                            <WarningAmberRoundedIcon fontSize="small" aria-hidden />
                          ) : (
                            <ErrorOutlineRoundedIcon fontSize="small" aria-hidden />
                          )}
                        </Box>
                      </Tooltip>
                    )}
                    <Box component="span" sx={{ ...FLOW_TABLE_ID, color: FLOW_COLORS.ink }}>
                      {id ?? EMPTY_CELL}
                    </Box>
                  </Box>
                </TableCell>
                <TableCell>{row.producerName || EMPTY_CELL}</TableCell>
                {showCrop && (
                  <TableCell sx={WIDE_ONLY}>{row.cropType || EMPTY_CELL}</TableCell>
                )}
                {showProduction && (
                  <TableCell sx={{ ...WIDE_ONLY, whiteSpace: "nowrap" }}>
                    {productionText(row, i18n.language) || EMPTY_CELL}
                  </TableCell>
                )}
                <TableCell>
                  <FarmTypeLabel point={row.geometryType === "Point"} />
                </TableCell>
                <TableCell
                  sx={{
                    whiteSpace: "nowrap",
                    color: `${stateColor} !important`,
                  }}
                >
                  {t(`common:farmsUpload:table:states:${state}`)}
                </TableCell>
                <TableCell
                  align="right"
                  sx={{
                    whiteSpace: "nowrap",
                    paddingY: "0 !important",
                    paddingX: "8px !important",
                  }}
                >
                  {renderActions(source, index, name, false)}
                </TableCell>
              </TableRow>
            );
          })}
          {spacer(spaceBelow)}
        </TableBody>
      </Table>
    </Box>
  );
};
