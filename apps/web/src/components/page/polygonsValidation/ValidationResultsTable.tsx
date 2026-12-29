"use client";

import React, { useContext, useMemo, useState } from "react";
import { Box, Button, Tab, Tabs, Tooltip } from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import PentagonOutlinedIcon from "@mui/icons-material/PentagonOutlined";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import { TFunction } from "i18next";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import type { RowData, SortBy } from "@/components/reusable/Table";
import { Text } from "@/components/reusable/Text";
import { MomboIcon } from "@/components/icons/MomboIcon";
import { FarmTypeLabel } from "@/components/page/flow/FarmTypeLabel";
import { FlowResultCard } from "@/components/page/flow/FlowResultCard";
import { FlowSection } from "@/components/page/flow/FlowSection";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { FlowDataTable, type FlowColumn } from "@/components/page/flow/FlowDataTable";
import { FLOW_TABLE_ID } from "@/components/page/flow/flowTable";
import { PolygonDetailModal } from "@/components/page/polygonsValidation/PolygonDetailModal";
import { GeometryInconsistencyModal } from "@/components/page/polygonsValidation/GeometryInconsistencyModal";
import { FarmOverlapsModal } from "@/components/page/polygonsValidation/FarmOverlapsModal";
import { DataContext } from "@/context/DataContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import { useSearch } from "@/hooks/useSearch";
import { useValidationTab } from "@/hooks/useValidationTab";
import { FarmData } from "@/interfaces/Farm";
import { FarmValidationStatus } from "@/interfaces/PolygonValidation";
import { AS_TEXT } from "@/utils/asText";
import { countryAlertNote, countryAlertText } from "@/utils/countryAlerts";
import {
  applyColumnFilters,
  hasActiveFilters,
  type ColumnFilters,
} from "@/utils/dataTable";
import { geometryErrorText } from "@/utils/geometryErrors";
import { localizedPath } from "@/utils/languageChange";
import { formatNumber } from "@/utils/numbers";
import { formatArea, knownArea } from "@/utils/polygons";
import { removeDiacritics } from "@/utils/strings";
import {
  FarmValidationView,
  GeometryInconsistency,
  ValidationTab,
  countByTab,
  countsInKpi,
  farmValidationViews,
  withFarmStatus,
} from "@/utils/validationResults";

// A column as narrow as its content, so the producer (and the crop, when
// shown) get the rest of the row
const NARROW = { width: "1%", whiteSpace: "nowrap" } as const;
const TABS: ValidationTab[] = ["ready", "overlap", "error"];
const tabId = (tab: ValidationTab) => `validation-tab-${tab}`;
const SEARCH_KEYS = ["farm.id", "farm.producer", "farm.cropType"];

/** The farm's status in words, as its row shows it. */
export const statusText = (
  view: FarmValidationView,
  t: TFunction<"translation", undefined>,
  language: string
): string => {
  switch (view.kind) {
    case "geometryError":
      return geometryErrorText(view.geometryInconsistency!, t, language);
    case "validatedManually":
      return t("polygonValidation:results:status:validatedManually");
    case "overlap":
      return view.overlaps.length === 1
        ? t("polygonValidation:results:status:overlapWith", {
            id: view.overlaps[0].neighbourId,
            interpolation: { escapeValue: false },
          })
        : t("polygonValidation:results:status:overlapMany", {
            count: view.overlaps.length,
          });
    case "ready":
      return t("polygonValidation:results:status:ready");
  }
};

const STATUS_STYLE: Record<
  FarmValidationView["kind"],
  { color: string; background: string; Icon: typeof CheckRoundedIcon }
> = {
  ready: {
    color: FLOW_COLORS.ok,
    background: FLOW_COLORS.okBackground,
    Icon: CheckRoundedIcon,
  },
  validatedManually: {
    color: FLOW_COLORS.blue,
    background: FLOW_COLORS.blue50,
    Icon: VerifiedOutlinedIcon,
  },
  overlap: {
    color: FLOW_COLORS.warn,
    background: FLOW_COLORS.warnBackground,
    Icon: WarningAmberRoundedIcon,
  },
  geometryError: {
    color: FLOW_COLORS.bad,
    background: FLOW_COLORS.badBackground,
    Icon: CloseRoundedIcon,
  },
};

/** The one action each status offers; a ready farm offers none. */
const STATUS_ACTION: Partial<Record<FarmValidationView["kind"], string>> = {
  overlap: "validateManually",
  geometryError: "seeError",
  validatedManually: "undo",
};

/** "Listo", "Se superpone con CO-006"…, and the status's action when it has one. */
const StatusCell: React.FC<{
  view: FarmValidationView;
  onAction: () => void;
}> = ({ view, onAction }) => {
  const { t, i18n } = useTranslation();
  const { color, background, Icon } = STATUS_STYLE[view.kind];
  const action = STATUS_ACTION[view.kind];
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        flexWrap: { xs: "wrap", sm: "nowrap" },
        justifyContent: "space-between",
        columnGap: 2,
        rowGap: 0.5,
      }}
    >
      <Box
        component="span"
        sx={{
          display: "inline-flex",
          alignItems: "center",
          gap: 0.75,
          borderRadius: 999,
          padding: "4px 10px",
          fontSize: 12,
          fontWeight: 700,
          lineHeight: 1.3,
          color,
          backgroundColor: background,
        }}
      >
        <Icon aria-hidden sx={{ fontSize: 16 }} />
        {statusText(view, t, i18n.language)}
      </Box>
      {action && (
        <Button
          size="small"
          aria-label={t(`polygonValidation:results:actionsFor:${action}`, {
            id: view.farm.id,
            ...AS_TEXT,
          })}
          onClick={(event) => {
            // The row itself opens the farm's detail
            event.stopPropagation();
            onAction();
          }}
          sx={{
            minWidth: 0,
            padding: "2px 6px",
            fontSize: 14,
            fontWeight: 500,
            textTransform: "none",
            whiteSpace: "nowrap",
          }}
        >
          {t(`polygonValidation:results:actions:${action}`)}
        </Button>
      )}
      {view.countryAlert && (
        <Tooltip title={countryAlertNote(t)}>
          <Box
            sx={{
              flexBasis: "100%",
              display: "inline-flex",
              alignItems: "center",
              gap: 0.5,
              fontSize: 12,
              lineHeight: 1.3,
              color: FLOW_COLORS.warn,
            }}
          >
            <WarningAmberRoundedIcon aria-hidden sx={{ fontSize: 16 }} />
            {countryAlertText(view.countryAlert, t)}
          </Box>
        </Tooltip>
      )}
    </Box>
  );
};

const productionText = (farm: FarmData, language: string): string =>
  farm.production === null
    ? ""
    : [formatNumber(farm.production, 2, language), farm.productionQuantityUnit]
        .filter(Boolean)
        .join(" ");

const EMPTY_CELL = "—";

/** The order of the statuses when sorting by them: what needs a look first. */
const KIND_ORDER: Record<FarmValidationView["kind"], number> = {
  geometryError: 0,
  overlap: 1,
  validatedManually: 2,
  ready: 3,
};

type Review =
  | { kind: "overlaps"; farmId: string }
  | { kind: "geometry"; inconsistency: GeometryInconsistency };

/**
 * Stage 1's results: the farms in two tabs, valid and inconsistent, one row per
 * farm in upload order, with its status and, when it needs a look, "Revisar". An
 * overlapping farm opens all its overlaps, where it can be validated manually (and
 * moves to the other tab); a geometry error opens its explanation. The sort and
 * the column filters last across tabs.
 */
export const ValidationResultsTable: React.FC = () => {
  const {
    farmsData,
    polygonsValidationResults,
    setPolygonsValidationResults,
    uploadSources,
    farmsSourcesRevision,
  } = useContext(DataContext);
  const { openSnackbar } = useContext(SnackbarContext);
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchValue = searchParams.get("search")?.toString() || "";
  const [detail, setDetail] = useState<RowData<FarmData> | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [sort, setSort] = useState<SortBy | null>(null);
  const [filters, setFilters] = useState<ColumnFilters>({});

  const views = useMemo(
    () =>
      farmsData && polygonsValidationResults
        ? farmValidationViews(farmsData, polygonsValidationResults)
        : [],
    [farmsData, polygonsValidationResults]
  );
  const [tab, setTab] = useValidationTab(views);
  const tabViews = useMemo(
    () => views.filter((view) => countsInKpi(view, tab)),
    [views, tab]
  );
  const searchOptions = useMemo(() => ({ keys: SEARCH_KEYS }), []);
  const rows = useSearch<FarmValidationView>(tabViews, searchValue, searchOptions);
  const counts = countByTab(views);
  const points = views.filter(({ farm }) => farm.polygon.type === "point").length;
  const kinds = [
    views.length - points > 0 &&
      t("common:farmsUpload:summary:polygons", { count: views.length - points }),
    points > 0 && t("common:farmsUpload:summary:points", { count: points }),
  ].filter(Boolean);
  // Looked up among all the views, not the tab's: validating the farm moves it to
  // the other tab and the review stays open
  const reviewedView =
    review?.kind === "overlaps"
      ? views.find(({ farm }) => farm.id === review.farmId) ?? null
      : null;

  const showCrop = views.some(({ farm }) => !!farm.cropType?.trim());
  const showProduction = views.some(({ farm }) => farm.production !== null);

  const columns = useMemo<FlowColumn<FarmValidationView>[]>(() => {
    const numericIds = rows.every(({ farm }) => !isNaN(Number(farm.id)));
    const text = (value: string) => removeDiacritics(value).toLowerCase();
    const header = (key: string) => {
      const name = t(`polygonValidation:results:columns:${key}`);
      return { header: name, headerText: name };
    };
    const statusLabels: Record<FarmValidationView["kind"], string> = {
      ready: t("polygonValidation:results:status:ready"),
      validatedManually: t("polygonValidation:results:status:validatedManually"),
      overlap: t("polygonValidation:results:statusKinds:overlap"),
      geometryError: t("polygonValidation:results:statusKinds:geometryError"),
    };
    const typeLabels: Record<string, string> = {
      point: t("common:point"),
      polygon: t("common:polygon"),
    };
    const typeOf = ({ farm }: FarmValidationView) => farm.polygon.type;
    return [
      {
        attr: "id",
        ...header("id"),
        render: ({ farm }) => (
          <Box component="span" sx={FLOW_TABLE_ID}>
            {farm.id}
          </Box>
        ),
        sortValue: ({ farm }) => (numericIds ? Number(farm.id) : farm.id),
        filter: { value: ({ farm }) => farm.id },
        headerSx: NARROW,
        cellSx: NARROW,
      },
      {
        attr: "producer",
        ...header("producer"),
        render: ({ farm }) => farm.producer,
        sortValue: ({ farm }) => text(farm.producer),
        filter: { value: ({ farm }) => farm.producer },
      },
      ...(showCrop
        ? [
            {
              attr: "cropType",
              ...header("crop"),
              render: ({ farm }: FarmValidationView) =>
                farm.cropType || EMPTY_CELL,
              sortValue: ({ farm }: FarmValidationView) =>
                farm.cropType ? text(farm.cropType) : null,
              filter: {
                value: ({ farm }: FarmValidationView) => farm.cropType ?? "",
              },
            },
          ]
        : []),
      ...(showProduction
        ? [
            {
              attr: "production",
              ...header("production"),
              render: ({ farm }: FarmValidationView) =>
                productionText(farm, i18n.language) || EMPTY_CELL,
              sortValue: ({ farm }: FarmValidationView) => farm.production,
              headerSx: { ...NARROW, textAlign: "right" as const },
              cellSx: { ...NARROW, textAlign: "right" as const },
            },
          ]
        : []),
      {
        attr: "area",
        ...header("area"),
        render: ({ farm }) => {
          const area = formatArea(farm.polygon.area, i18n.language);
          if (farm.polygon.type !== "point" || farm.polygon.areaEstimated !== true) return area;
          return (
            <Tooltip
              describeChild
              title={t("polygonValidation:results:estimatedAreaRule", { area })}
            >
              <Box
                component="span"
                tabIndex={0}
                sx={{ borderBottom: `1px dotted ${FLOW_COLORS.muted}`, cursor: "help" }}
              >
                {t("polygonValidation:results:estimatedArea", { area })}
              </Box>
            </Tooltip>
          );
        },
        sortValue: ({ farm }) => knownArea(farm.polygon.area) ?? -1,
        headerSx: { ...NARROW, textAlign: "right" },
        cellSx: { ...NARROW, textAlign: "right" },
      },
      {
        attr: "type",
        ...header("type"),
        render: ({ farm }) => <FarmTypeLabel point={farm.polygon.type === "point"} />,
        sortValue: typeOf,
        filter: { value: typeOf, label: (key) => typeLabels[key] },
        headerSx: NARROW,
        cellSx: NARROW,
      },
      {
        attr: "status",
        ...header("status"),
        render: (view) => (
          <StatusCell
            view={view}
            onAction={() => {
              if (view.kind === "validatedManually") {
                setPolygonsValidationResults((prev) =>
                  prev
                    ? withFarmStatus(prev, view.farm.id, FarmValidationStatus.NOT_VALID)
                    : prev
                );
                openSnackbar({
                  message: t("polygonValidation:manualValidation:movedToOverlap", {
                    id: view.farm.id,
                    ...AS_TEXT,
                  }),
                  type: "info",
                });
                return;
              }
              setReview(
                view.kind === "geometryError"
                  ? { kind: "geometry", inconsistency: view.geometryInconsistency! }
                  : { kind: "overlaps", farmId: view.farm.id }
              );
            }}
          />
        ),
        headerSx: NARROW,
        cellSx: NARROW,
        sortValue: ({ kind }) => KIND_ORDER[kind],
        filter: {
          value: ({ kind }) => kind,
          label: (key) => statusLabels[key as FarmValidationView["kind"]],
          order: (a, b) =>
            KIND_ORDER[a as FarmValidationView["kind"]] -
            KIND_ORDER[b as FarmValidationView["kind"]],
        },
      },
    ];
  }, [
    rows,
    showCrop,
    showProduction,
    t,
    i18n.language,
    setPolygonsValidationResults,
    openSnackbar,
  ]);

  const actions = (
    // Only when the farms came from the flow's upload list (even if it was
    // emptied since): without one there is nothing to go back to
    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
      {(uploadSources.length > 0 || farmsSourcesRevision !== null) && (
        <Button
          startIcon={<AddRoundedIcon />}
          onClick={() =>
            router.push(
              localizedPath("/polygons-validation/upload-data", i18n.language)
            )
          }
          sx={{ textTransform: "none", fontSize: 14, fontWeight: 500 }}
        >
          {t("polygonValidation:results:addMore")}
        </Button>
      )}
    </Box>
  );

  const narrowed = !!searchValue || hasActiveFilters(rows, columns, filters);
  const shownCount = useMemo(
    () => applyColumnFilters(rows, columns, filters).length,
    [rows, columns, filters]
  );
  const subtitle = narrowed
    ? t("polygonValidation:results:itemsOf", {
        shown: shownCount,
        count: tabViews.length,
      })
    : [
        t("polygonValidation:results:items", { count: views.length }),
        kinds.join(` ${t("common:farmsUpload:summary:and")} `),
      ]
        .filter(Boolean)
        .join(" · ");

  const noRows = !narrowed;
  const empty = (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
        padding: 3,
        minHeight: 240,
      }}
    >
      <MomboIcon sx={{ width: 64, height: 64 }} />
      <Text variant="h3" bold>
        {noRows
          ? t(`polygonValidation:results:empty:${tab}`)
          : t("polygonValidation:noResults")}
      </Text>
    </Box>
  );

  return (
    <FlowSection
      title={t("polygonValidation:results:title")}
      subtitle={subtitle}
      icon={<PentagonOutlinedIcon />}
      action={actions}
    >
      <Tabs
        value={tab}
        onChange={(_, value: ValidationTab) => setTab(value)}
        variant="scrollable"
        scrollButtons="auto"
        allowScrollButtonsMobile
        aria-label={t("polygonValidation:results:title")}
        slotProps={{ indicator: { sx: { height: 3, backgroundColor: FLOW_COLORS.blue } } }}
        sx={{ minHeight: 0, borderBottom: `1px solid ${FLOW_COLORS.line}`, mb: 2 }}
      >
        {TABS.map((value) => (
          <Tab
            key={value}
            id={tabId(value)}
            value={value}
            label={t(`polygonValidation:results:tabs:${value}`, {
              amount: formatNumber(counts[value], 0, i18n.language),
            })}
            sx={{
              textTransform: "none",
              fontSize: 14,
              fontWeight: 600,
              color: FLOW_COLORS.ink2,
              "&.Mui-selected": { color: FLOW_COLORS.blue },
            }}
          />
        ))}
      </Tabs>
      <Box role="tabpanel" aria-labelledby={tabId(tab)}>
        <FlowDataTable
          rows={rows}
          rowKey={({ farm }) => farm.id}
          columns={columns}
          sort={sort}
          onSortChange={setSort}
          filters={filters}
          onFiltersChange={setFilters}
          onRowClick={({ farm }) => setDetail({ cells: {}, data: farm })}
          renderCard={(view) => {
            const render = (attr: string) =>
              columns.find((column) => column.attr === attr)?.render(view);
            const details = ["type", "cropType", "production", "area"]
              .map((attr) => ({ attr, node: render(attr) }))
              .filter(
                ({ attr, node }) =>
                  node !== undefined &&
                  !(attr !== "type" && attr !== "area" && node === EMPTY_CELL)
              );
            return (
              <FlowResultCard
                title={render("id")}
                subtitle={render("producer")}
                onOpen={() => setDetail({ cells: {}, data: view.farm })}
              >
                {render("status")}
                <Box sx={{ fontSize: 14, color: FLOW_COLORS.ink2 }}>
                  {details.map(({ attr, node }, index) => (
                    <React.Fragment key={attr}>
                      {index > 0 && " · "}
                      {node}
                    </React.Fragment>
                  ))}
                </Box>
              </FlowResultCard>
            );
          }}
          empty={empty}
          aria-label={t("polygonValidation:results:title")}
        />
      </Box>
      <PolygonDetailModal
        isOpen={detail !== null}
        handleClose={() => setDetail(null)}
        row={detail}
      />
      <FarmOverlapsModal view={reviewedView} onClose={() => setReview(null)} />
      <GeometryInconsistencyModal
        isOpen={review?.kind === "geometry"}
        handleClose={() => setReview(null)}
        row={
          review?.kind === "geometry"
            ? { cells: {}, data: review.inconsistency }
            : null
        }
      />
    </FlowSection>
  );
};
