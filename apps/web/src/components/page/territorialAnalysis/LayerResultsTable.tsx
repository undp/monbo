"use client";

import type { HeaderGroup, SortBy } from "@/components/reusable/Table";
import { DataContext, DataContextValue } from "@/context/DataContext";
import { useSearch } from "@/hooks/useSearch";
import { FarmData } from "@/interfaces/Farm";
import { removeDiacritics } from "@/utils/strings";
import { useSearchParams } from "next/navigation";
import { useContext, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Box, Link, useMediaQuery, useTheme } from "@mui/material";
import NorthEastRoundedIcon from "@mui/icons-material/NorthEastRounded";
import { localizedPath } from "@/utils/languageChange";
import { useVisibleDataForAnalysisPage } from "@/hooks/useVisibleDataForAnalysisPage";
import { useResultCountsByMap } from "@/hooks/useResultCountsByMap";
import { useLayerReading, useLayerRules } from "@/hooks/useLayerRules";
import { useSelectedMap } from "@/hooks/useSelectedMapName";
import { ResultCounterChips } from "@/components/page/territorialAnalysis/ResultCounterChips";
import { FlowDataTable, type FlowColumn } from "@/components/page/flow/FlowDataTable";
import { LayerCategoryIcon } from "@/components/reusable/LayerCategoryIcon";
import {
  classifyResult,
  findingRatio,
  groupFarmsByResult,
  groupLayersByCategory,
  notAssessableAt,
  resultScale,
  type ResultClass,
} from "@/utils/layerResults";
import { FLOW_TABLE_ID } from "@/components/page/flow/flowTable";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { layerLabel } from "@/utils/layerLabel";
import { localizedText } from "@/utils/localizedText";
import { categoryTints } from "@/utils/categoryColors";
import { hasActiveFilters, type ColumnFilters } from "@/utils/dataTable";
import { farmCategoryResults } from "@/utils/farmCategoryResults";
import { commentOf, withComment, withoutComment } from "@/utils/resultComments";
import { ResultCommentCell } from "@/components/page/territorialAnalysis/ResultCommentCell";
import { LayerResultCard } from "@/components/page/territorialAnalysis/LayerResultCard";
import {
  LayerResultChips,
  layerResultGroups,
} from "@/components/page/territorialAnalysis/LayerResultChips";
import { LayerResultPill } from "@/components/page/territorialAnalysis/LayerResultPill";
import { LayerResultsSummary } from "@/components/page/territorialAnalysis/LayerResultsSummary";
import { ResultsMapSelector } from "@/components/page/territorialAnalysis/ResultsMapSelector";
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

  const resultCountsByMap = useResultCountsByMap();
  const isPhone = useMediaQuery(useTheme().breakpoints.down("sm"));
  const [chip, setChip] = useState<ResultClass | "all">("all");
  const { id: selectedMapId } = useSelectedMap();
  const { category: chipCategory, rule: chipRule, layer: chipLayer } =
    useLayerReading(selectedMapId);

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

  // Below `sm` a chip lists the farms of one class for the chosen layer, as on the
  // map; it is hidden, and ignored, while a search narrows the list.
  const farmsByResult = useMemo(
    () =>
      groupFarmsByResult(
        filteredData,
        territorialAnalysisResults.find(({ mapId }) => mapId === selectedMapId),
        chipRule,
        chipLayer
      ),
    [filteredData, territorialAnalysisResults, selectedMapId, chipRule, chipLayer]
  );
  const chipGroups = useMemo(
    () => layerResultGroups(chipCategory, farmsByResult, t, i18n.language),
    [chipCategory, farmsByResult, t, i18n.language]
  );
  const showChips = isPhone && !searchValue && layers.length > 0;
  const shownChip = chipGroups.some(({ id }) => id === chip) ? chip : "all";
  const rows =
    showChips && shownChip !== "all" ? farmsByResult[shownChip] : filteredData;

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
            return (
              <LayerResultPill
                value={value}
                category={category}
                rule={rule}
                scale={scale}
                isPoint={farm.polygon.type === "point"}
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

    return resultCountsByMap.reduce<Record<string, React.ReactNode>>(
      (acc, current) => ({
        ...acc,
        [current.attr]: (
          <ResultCounterChips
            counts={current.counts}
            category={current.category}
          />
        ),
      }),
      {
        producer: (
          <Box component="span" sx={{ fontWeight: 700, color: FLOW_COLORS.ink }}>
            {t("territorialAnalysis:results.total")}
          </Box>
        ),
      }
    );
  }, [
    t,
    searchValue,
    territorialAnalysisResults,
    resultCountsByMap,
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

  const cardSummary = (
    <>
      {footer && <LayerResultsSummary groups={groups} />}
      {!searchValue && layers.length > 0 && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1, marginBottom: 1.5 }}>
          <ResultsMapSelector />
          <LayerResultChips
            all={{ label: t("territorialAnalysis:results.allChip"), count: filteredData.length }}
            groups={chipGroups}
            value={shownChip}
            onChange={setChip}
          />
        </Box>
      )}
    </>
  );

  return (
    <>
      <FlowDataTable
        rows={rows}
        rowKey={(farm) => farm.id}
        columns={columns}
        headerGroups={headerGroups}
        footer={footer}
        renderCard={(farm) => (
          <LayerResultCard
            farm={farm}
            groups={groups}
            readLayer={readLayer}
            valueOf={(row, layerId) => resultsByMap.get(layerId)?.get(row.id) ?? null}
            comment={commentOf(resultComments, farm.id)}
            onEditComment={() => setEditing({ farm, open: true })}
          />
        )}
        cardSummary={cardSummary}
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
