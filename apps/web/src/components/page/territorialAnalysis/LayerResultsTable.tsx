"use client";

import type { HeaderGroup, SortBy } from "@/components/reusable/Table";
import { DataContext, DataContextValue } from "@/context/DataContext";
import { useSearch } from "@/hooks/useSearch";
import { FarmData } from "@/interfaces/Farm";
import { layerResultText } from "@/utils/resultLabels";
import { removeDiacritics } from "@/utils/strings";
import { useSearchParams } from "next/navigation";
import { useContext, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Box, Chip, Link } from "@mui/material";
import NorthEastRoundedIcon from "@mui/icons-material/NorthEastRounded";
import { localizedPath } from "@/utils/languageChange";
import { useVisibleDataForAnalysisPage } from "@/hooks/useVisibleDataForAnalysisPage";
import { useNoObservationsCountByMap } from "@/hooks/useNoObservationsCountByMap";
import { useLayerRules } from "@/hooks/useLayerRules";
import { NoObservationsCounterChip } from "@/components/page/territorialAnalysis/NoObservationsCounterChip";
import { FlowDataTable, type FlowColumn } from "@/components/page/flow/FlowDataTable";
import { LayerCategoryIcon } from "@/components/reusable/LayerCategoryIcon";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import {
  classifyResult,
  findingRatio,
  groupLayersByCategory,
  notAssessableAt,
  resultScale,
  type ResultClass,
} from "@/utils/layerResults";
import { FLOW_RESULT_PILL, FLOW_TABLE_ID } from "@/components/page/flow/flowTable";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { layerLabel } from "@/utils/layerLabel";
import { localizedText } from "@/utils/localizedText";
import { categoryTints } from "@/utils/categoryColors";
import { hasActiveFilters, type ColumnFilters } from "@/utils/dataTable";
import { farmCategoryResults } from "@/utils/farmCategoryResults";
import { commentOf, withComment, withoutComment } from "@/utils/resultComments";
import { ResultCommentCell } from "@/components/page/territorialAnalysis/ResultCommentCell";
import { ResultCommentModal } from "@/components/page/territorialAnalysis/ResultCommentModal";

type Results = NonNullable<DataContextValue["territorialAnalysisResults"]>;

/** Each layer's results by farm id: one lookup per cell instead of a scan. */
const indexResults = (results: Results) =>
  new Map(
    results.map((layer) => [
      layer.mapId,
      new Map(layer.farmResults.map(({ farmId, value }) => [farmId, value])),
    ])
  );

// A result pill: the class's color on its tint. Category labels can be long: the
// pill wraps them instead of widening the column.
const RESULT_CHIP_SX = {
  height: "auto",
  maxWidth: 220,
  borderRadius: "999px",
  textTransform: "none",
  fontSize: 14,
  fontWeight: 600,
  "& .MuiChip-label": {
    display: "inline-flex",
    alignItems: "center",
    gap: 0.5,
    whiteSpace: "normal",
    textAlign: "center",
    paddingY: 0.5,
    paddingX: 1.25,
  },
};


// A line between categories.
const GROUP_START_SX = { borderLeft: "1px solid", borderLeftColor: "divider" };

// Stable, so the search index isn't rebuilt on every render.
const SEARCH_OPTIONS = { keys: ["id", "producer"] };

// The farm columns before the layer columns: ID, producer and comment.
const FARM_COLUMNS = 3;

const RESULT_CLASS_ORDER: ResultClass[] = ["ok", "flagged", "unknown"];
const COMMENT_FILTER_ORDER = ["with", "without"];

/**
 * Stage 2's results: a row per visible farm (ID and producer) and a column per
 * layer, the layer columns grouped under their category. Each cell reads its
 * layer's result with the layer's category. The ID, the producer and the layers sort
 * and filter: the ID and the producer by value, each layer by result class. The
 * comment column filters by whether the polygon has one, and opens its modal.
 */
export const LayerResultsTable: React.FC = () => {
  const {
    availableCategories,
    territorialAnalysisParams: { selectedMaps },
    resultComments,
    setResultComments,
  } = useContext(DataContext);
  const { farmsData, territorialAnalysisResults } = useVisibleDataForAnalysisPage();
  const readLayer = useLayerRules();

  const searchParams = useSearchParams();
  const searchValue = searchParams.get("search");
  const { t, i18n } = useTranslation();

  const [sort, setSort] = useState<SortBy | null>(null);
  const [filters, setFilters] = useState<ColumnFilters>({});
  // The polygon whose comment is open; kept while the modal closes, so it fades out.
  const [editing, setEditing] = useState<{ farm: FarmData; open: boolean } | null>(
    null
  );

  const noObservationsCountByMap = useNoObservationsCountByMap();

  const filteredData = useSearch(farmsData, searchValue ?? "", SEARCH_OPTIONS);

  // The analysed layers, by category (the API's order), then by id.
  const groups = useMemo(
    () =>
      groupLayersByCategory(
        selectedMaps.filter(({ id }) =>
          territorialAnalysisResults.some(({ mapId }) => mapId === id)
        ),
        availableCategories
      ),
    [selectedMaps, territorialAnalysisResults, availableCategories]
  );
  const layers = useMemo(() => groups.flatMap(({ layers }) => layers), [groups]);
  const groupStarts = useMemo(
    () => new Set(groups.map(({ layers }) => layers[0].id)),
    [groups]
  );
  const resultsByMap = useMemo(
    () => indexResults(territorialAnalysisResults ?? []),
    [territorialAnalysisResults]
  );

  const columns = useMemo<FlowColumn<FarmData>[]>(() => {
    const allIdsAreNumbers = filteredData.every(({ id }) => !isNaN(Number(id)));
    const noData = t("territorialAnalysis:noDataShortText");
    return [
      {
        attr: "id",
        header: "ID",
        headerText: "ID",
        render: (farm) => (
          <Box component="span" sx={FLOW_TABLE_ID}>
            {farm.id}
          </Box>
        ),
        sortValue: (farm) => (allIdsAreNumbers ? Number(farm.id) : farm.id),
        filter: { value: (farm) => farm.id },
        headerSx: { width: "1%", whiteSpace: "nowrap" },
        cellSx: { width: "1%", whiteSpace: "nowrap" },
      },
      {
        attr: "producer",
        header: t("common:tableColumns:producer"),
        headerText: t("common:tableColumns:producer"),
        render: (farm) => farm.producer,
        sortValue: (farm) => removeDiacritics(farm.producer).toLowerCase(),
        filter: { value: (farm) => farm.producer },
      },
      {
        attr: "comment",
        header: t("territorialAnalysis:results.comment.column"),
        headerText: t("territorialAnalysis:results.comment.column"),
        render: (farm) => (
          <ResultCommentCell
            farmId={farm.id}
            comment={commentOf(resultComments, farm.id)}
            onEdit={() => setEditing({ farm, open: true })}
          />
        ),
        filter: {
          value: (farm) => (commentOf(resultComments, farm.id) ? "with" : "without"),
          label: (key) =>
            t(
              key === "with"
                ? "territorialAnalysis:results.comment.withComment"
                : "territorialAnalysis:results.comment.withoutComment"
            ),
          order: (a, b) => COMMENT_FILTER_ORDER.indexOf(a) - COMMENT_FILTER_ORDER.indexOf(b),
        },
      },
      ...layers.map<FlowColumn<FarmData>>((layer) => {
        const { category, rule } = readLayer(layer.id);
        const scaleOf = (farm: FarmData) => resultScale(farm, layer);
        const valueOf = (farm: FarmData) =>
          resultsByMap.get(layer.id)?.get(farm.id) ?? null;
        const style = {
          textAlign: "center",
          minWidth: 150,
          ...(groupStarts.has(layer.id) ? GROUP_START_SX : {}),
        } as const;
        const classLabels: Record<ResultClass, string> = {
          ok: category ? localizedText(category.resultLabels.ok, i18n.language) : noData,
          flagged: category
            ? localizedText(category.resultLabels.flagged, i18n.language)
            : noData,
          unknown: noData,
        };
        return {
          attr: `map_${layer.id}`,
          header: layerLabel(layer, "short"),
          headerText: layerLabel(layer, "short"),
          render: (farm) => {
            const value = valueOf(farm);
            const scale = scaleOf(farm);
            const resultClass = classifyResult(value, rule, scale);
            const isPoint = farm.polygon.type === "point";
            const text = layerResultText(
              value,
              category,
              t,
              i18n.language,
              scale,
              isPoint
            );
            return (
              <Chip
                label={
                  resultClass === "ok" ? (
                    <>
                      <CheckRoundedIcon sx={{ fontSize: 16 }} aria-hidden />
                      {text}
                    </>
                  ) : (
                    text
                  )
                }
                sx={{ minWidth: 55, ...RESULT_CHIP_SX, ...FLOW_RESULT_PILL[resultClass] }}
              />
            );
          },
          // By finding, so a required layer's worst farms come together with an
          // avoid layer's.
          sortValue: (farm) => {
            const value = valueOf(farm);
            return value === null || !rule || notAssessableAt(scaleOf(farm)) !== null
              ? null
              : findingRatio(value, rule.polarity);
          },
          filter: {
            value: (farm) => classifyResult(valueOf(farm), rule, scaleOf(farm)),
            label: (key) => classLabels[key as ResultClass],
            order: (a, b) =>
              RESULT_CLASS_ORDER.indexOf(a as ResultClass) -
              RESULT_CLASS_ORDER.indexOf(b as ResultClass),
          },
          headerSx: style,
          cellSx: style,
        };
      }),
    ];
  }, [
    t,
    i18n.language,
    filteredData,
    layers,
    groupStarts,
    readLayer,
    resultsByMap,
    resultComments,
  ]);

  const editingFarm = editing?.farm;
  const editingResults = useMemo(
    () =>
      editingFarm
        ? (farmCategoryResults(
            [editingFarm],
            territorialAnalysisResults,
            layers,
            availableCategories
          ).get(editingFarm.id) ?? [])
        : [],
    [editingFarm, territorialAnalysisResults, layers, availableCategories]
  );
  const closeModal = () => setEditing((prev) => prev && { ...prev, open: false });

  const footer = useMemo(() => {
    if (!territorialAnalysisResults || !!searchValue) return undefined;
    if (hasActiveFilters(filteredData, columns, filters)) return undefined;

    return noObservationsCountByMap.reduce<Record<string, React.ReactNode>>(
      (acc, current) => ({
        ...acc,
        [current.attr]: (
          <NoObservationsCounterChip
            count={current.count}
            category={current.category}
          />
        ),
      }),
      {
        producer: (
          <Box component="span" sx={{ fontWeight: 700, color: FLOW_COLORS.ink }}>
            {t("territorialAnalysis:results.totalNoObservations")}
          </Box>
        ),
      }
    );
  }, [
    t,
    searchValue,
    territorialAnalysisResults,
    noObservationsCountByMap,
    filteredData,
    columns,
    filters,
  ]);

  const headerGroups = useMemo<HeaderGroup[]>(
    () => [
      {
        key: "farm",
        span: FARM_COLUMNS,
        label: (
          <Link
            href={localizedPath("/documentation#layers", i18n.language)}
            target="_blank"
            rel="noopener"
            underline="hover"
            sx={{
              display: "inline-flex",
              alignItems: "center",
              gap: 0.5,
              textTransform: "none",
              letterSpacing: 0,
              color: FLOW_COLORS.blue,
            }}
          >
            {t("territorialAnalysis:uploadDataPage:mapSelectionStep:howToRead")}
            <NorthEastRoundedIcon sx={{ fontSize: 16 }} aria-hidden />
          </Link>
        ),
      },
      ...groups.map(({ category, layers }) => {
        const { color } = categoryTints(category?.color);
        return {
          key: category?.id ?? "uncategorized",
          span: layers.length,
          sx: { ...GROUP_START_SX, textAlign: "center" },
          label: (
            <Box
              component="span"
              sx={{
                display: "inline-flex",
                alignItems: "center",
                gap: 0.75,
                color,
                fontWeight: 700,
              }}
            >
              <LayerCategoryIcon icon={category?.icon} sx={{ fontSize: 20 }} />
              {category
                ? localizedText(category.name, i18n.language)
                : t("territorialAnalysis:categories.uncategorized")}
            </Box>
          ),
        };
      }),
    ],
    [groups, i18n.language, t]
  );

  return (
    <>
      <FlowDataTable
        rows={filteredData}
        rowKey={(farm) => farm.id}
        columns={columns}
        headerGroups={headerGroups}
        footer={footer}
        sort={sort}
        onSortChange={setSort}
        filters={filters}
        onFiltersChange={setFilters}
        empty={t("common:dataTable.noRows")}
        aria-label={t("territorialAnalysis:results.byPolygonTitle")}
      />
      {editing && (
        <ResultCommentModal
          open={editing.open}
          farm={editing.farm}
          initial={commentOf(resultComments, editing.farm.id) ?? ""}
          categoryResults={editingResults}
          onSave={(text) => {
            setResultComments((prev) => withComment(prev, editing.farm.id, text));
            closeModal();
          }}
          onDelete={() => {
            setResultComments((prev) => withoutComment(prev, editing.farm.id));
            closeModal();
          }}
          onClose={closeModal}
        />
      )}
    </>
  );
};
