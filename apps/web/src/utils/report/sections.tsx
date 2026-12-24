import type { ReactNode } from "react";
import { MapData } from "@/interfaces/LayerAnalysis";
import { FarmData } from "@/interfaces/Farm";
import type { CountryAlert } from "@/interfaces/PolygonValidation";
import type { LayerCategory } from "@/interfaces/LayerCategory";
import {
  Page,
  Text,
  View,
  Link,
  Image as ImagePDF,
  Styles,
} from "@react-pdf/renderer";
import { resultClassBackgroundColor, resultClassColor } from "../styling";
import { map as pluck } from "lodash";
import { TFunction } from "i18next";
import { generateGeoJsonFarmsDataWithLayerAnalysis } from "../geojson";
import { parsePolygonArea } from "../polygons";
import {
  analysisDateTimeByLanguage,
  formatProductionPeriod,
  formatReportDate,
} from "../dates";
import { getRuntimeConfig } from "@/config/runtime";
import type { AnalysisRun } from "../analysisRun";
import { formatDeclaredNumber, formatNumber, formatThreshold } from "../numbers";
import {
  categoryCoverage,
  categoryCoverageLines,
  coverageLayerNames,
} from "../productionCoverage";
import { layerResult, type LayerResult } from "../layerCategories";
import {
  resultScale,
  type LayerGroup,
  type ResultClass,
} from "../layerResults";
import {
  categoryCell,
  type CategoryCell,
  type ReportSummary,
} from "../reportSummary";
import type { ReportLayer } from "../reportLayers";
import { localizedText } from "../localizedText";
import { categoryTints } from "../categoryColors";
import { layerLabel, layerResolution } from "../layerLabel";
import { layerDetails, type LayerDetail } from "../layerDetails";
import { coveragePeriod, coveragePeriodText } from "../layerCatalog";
import { styles } from "./styles";
import { undpLogoPath } from "@/config/brand";
import {
  assetUrl,
  REPORT_COVER_IMAGE,
  REPORT_LOGO,
  REPORT_LOGO_WHITE,
} from "./assets";
import { Considerations } from "./considerations";
import { referenceLines } from "./wordBreaks";
import { summaryTableLayout } from "./summaryTable";
import {
  customFieldValues,
  printedPeriod,
  productionCoverageEnd,
  reportFieldPlan,
} from "./farmFields";
import type { UploadField } from "@/interfaces/UploadField";
import { getCommaSeparatedUniqueTexts } from "@/utils/strings";
import { getCountryName } from "@/utils/countries";
import { countryAlertNote, countryAlertText } from "@/utils/countryAlerts";
import { DOWNLOAD_GEOJSON_URL } from "@/config/env";

// The report's pages. The cover shows no result (D8 of undp/monbo#116). Each farm
// has a sheet with every selected layer's result, grouped by category, and a map
// page per layer with a result. Methodology and each layer's scope come last.

/** The value of `farm` for `layer`: undefined when the analysis has none. */
const valueOf = (layer: ReportLayer, farm: FarmData) =>
  layer.results.farmResults.find(({ farmId }) => farmId === farm.id)?.value;

const resultOf = (
  layer: ReportLayer,
  farm: FarmData,
  category: LayerCategory | null,
  t: TFunction,
  language: string
) =>
  layerResult(
    valueOf(layer, farm),
    category,
    t,
    language,
    resultScale(farm, layer.map)
  );

const categoryName = (
  category: LayerCategory | null,
  t: TFunction,
  language: string
) =>
  category
    ? localizedText(category.name, language)
    : t("territorialAnalysis:categories.uncategorized");

// A category's color goes only on its name, dot, border and header (D23): results
// are green, red or grey by class, whatever the category's color.

/** A category's color (grey for a layer without a known category, as in stage 2). */
const categoryColor = (category: LayerCategory | null) =>
  categoryTints(category?.color).color;

/** A category's header: the faint tint stage 2 uses for its cards. */
const categoryHeaderStyle = (category: LayerCategory | null) => [
  styles.categoryCardHeader,
  { backgroundColor: categoryTints(category?.color).faintBackground },
];

const Footer = ({ t, runId }: { t: TFunction; runId: string }) => (
  <View style={styles.footer} fixed>
    <View style={styles.footerLeft}>
      <Text
        style={styles.footerLightText}
        render={({ pageNumber, totalPages }) =>
          t("reportGeneration:footer:page", { pageNumber, totalPages })
        }
      />
      <Text style={styles.footerIdText}>
        {`${t("reportGeneration:traceability:analysisId")}: ${runId}`}
      </Text>
    </View>
  </View>
);

/** The same pair as the app's header: Monbo, a separator and UNDP. */
const PageHeader = ({ language }: { language: string }) => (
  <View style={styles.pageHeader} fixed>
    <ImagePDF src={assetUrl(REPORT_LOGO)} style={styles.pageHeaderMonboLogo} />
    <View style={styles.pageHeaderSeparator} />
    <ImagePDF
      src={assetUrl(undpLogoPath(language))}
      style={styles.pageHeaderUndpLogo}
    />
  </View>
);

const PageTitle = ({
  eyebrow,
  children,
}: {
  eyebrow?: string;
  children: string;
}) => (
  <View style={styles.pageTitleContainer}>
    {!!eyebrow && <Text style={styles.eyebrowText}>{eyebrow.toUpperCase()}</Text>}
    <Text style={styles.pageTitleText}>{children}</Text>
  </View>
);

const ResultChip = ({
  resultClass,
  children,
  compact = false,
}: {
  resultClass: ResultClass;
  children: string;
  compact?: boolean;
}) => (
  <View
    style={[
      styles.resultChip,
      compact ? styles.resultChipCompact : {},
      { backgroundColor: resultClassBackgroundColor(resultClass) },
    ]}
  >
    <Text style={{ color: resultClassColor(resultClass) }}>
      {children.toUpperCase()}
    </Text>
  </View>
);

const CategoryDot = ({ category }: { category: LayerCategory | null }) => (
  <View
    style={[styles.categoryDot, { backgroundColor: categoryColor(category) }]}
  />
);

const countryName = (code: string, language: string) =>
  getCountryName(code, language === "en" ? "en" : "es") ?? code;

export const CoverPage = ({
  farmsData,
  groups,
  t,
  language,
  run,
  uploadFields,
  reportName,
}: {
  farmsData: FarmData[];
  groups: LayerGroup<ReportLayer>[];
  t: TFunction;
  language: string;
  run: AnalysisRun;
  /** The country's upload fields: whether the association is in the report. */
  uploadFields?: UploadField[] | null;
  /** The report the farms were validated for (null: unknown, no row). */
  reportName?: string | null;
}) => {
  const plan = reportFieldPlan(uploadFields, language);
  const associationText = getCommaSeparatedUniqueTexts(
    pluck(farmsData, "association")
  );
  const countryText = getCommaSeparatedUniqueTexts(
    pluck(farmsData, "country").map((code) =>
      code ? countryName(code, language) : code
    )
  );
  const details = ([
    [t("reportGeneration:traceability:reportType"), reportName],
    ...(plan.association.inReport
      ? [
          [
            plan.association.label ?? t("reportGeneration:words:association"),
            associationText,
          ],
        ]
      : []),
    [t("reportGeneration:phrases:originCountry"), countryText],
    [
      t("reportGeneration:traceability:analysisDate"),
      analysisDateTimeByLanguage(run.analyzedAt, language),
    ],
    [
      t("reportGeneration:traceability:monboVersion"),
      getRuntimeConfig().monboVersion,
    ],
  ] as [string, string | null | undefined][]).filter(([, value]) => !!value);

  return (
    <Page size="A4" style={styles.coverPage}>
      <View style={styles.coverImageBox}>
        <ImagePDF
          src={assetUrl(REPORT_COVER_IMAGE)}
          style={styles.coverImage}
        />
        <View style={styles.coverImageShade} />
      </View>

      <View style={styles.coverTopBar}>
        <View style={styles.coverBrand}>
          <ImagePDF
            src={assetUrl(REPORT_LOGO_WHITE)}
            style={styles.coverMonboLogo}
          />
          <View style={styles.coverSeparator} />
          <ImagePDF
            src={assetUrl(undpLogoPath(language))}
            style={styles.coverUndpLogo}
          />
        </View>
      </View>

      <View style={styles.coverBlock}>
        <Text style={styles.coverAnalysisId}>
          {`${t("reportGeneration:traceability:analysisId").toUpperCase()} ${
            run.id
          }`}
        </Text>
        <View>
          <Text style={styles.coverTitleText}>
            {t("reportGeneration:coverPage:titleFirstLine")}
          </Text>
          <Text style={styles.coverTitleText}>
            {t("reportGeneration:coverPage:titleSecondLine")}
          </Text>
        </View>

        <View style={styles.coverIncludes}>
          <Text style={styles.coverIncludesTitle}>
            {t("reportGeneration:coverPage:includesTitle").toUpperCase()}
          </Text>
          <View style={styles.coverCategories}>
            {groups.map(({ category, layers }) => (
              <View
                key={category?.id ?? "no-category"}
                style={styles.coverCategoryChip}
              >
                <CategoryDot category={category} />
                <Text>
                  {categoryName(category, t, language)}
                  <Text style={styles.coverCategoryCount}>
                    {" · "}
                    {t("reportGeneration:coverPage:layerCount", {
                      count: layers.length,
                    })}
                  </Text>
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.coverDetails}>
          {details.map(([label, value]) => (
            <View key={label} style={styles.coverDetail}>
              <Text style={styles.coverDetailLabel}>{label.toUpperCase()}</Text>
              <Text style={styles.coverDetailValue}>{value}</Text>
            </View>
          ))}
        </View>
      </View>
    </Page>
  );
};

const DataItem = ({
  label,
  value,
  note,
}: {
  label: string;
  value: ReactNode;
  note?: string;
}) => (
  <View style={styles.dataItem}>
    <Text style={styles.lightText}>{label}</Text>
    {typeof value === "string" ? (
      <Text style={styles.boldText}>{value}</Text>
    ) : (
      value
    )}
    {note && <Text style={styles.smallLightText}>{note}</Text>}
  </View>
);

// A farm sheet's cell is narrower than the annex's table, so its lines are shorter.
const CUSTOM_LINK_LINE_LENGTH = 20;

const CustomLink = ({
  url,
  showLinks,
}: {
  url: string;
  showLinks: boolean;
}) => (
  <>
    {referenceLines(url, CUSTOM_LINK_LINE_LENGTH).map((line, index) =>
      showLinks ? (
        <Link key={index} src={url} style={styles.blueLink}>
          {line}
        </Link>
      ) : (
        <Text key={index} style={styles.boldText}>
          {line}
        </Text>
      )
    )}
  </>
);

const countryAlertLine = (alert: CountryAlert, t: TFunction) =>
  `${countryAlertText(alert, t)}. ${countryAlertNote(t)}.`;

const farmArea = (farm: FarmData, t: TFunction, language: string) =>
  // -1 (or null) means the area could not be computed: never print it as a value.
  farm.polygon.area && farm.polygon.area > 0
    ? parsePolygonArea(farm.polygon.area, language)
    : t("common:na");

const MISSING = "—";

const polygonTitle = (farm: FarmData, t: TFunction) =>
  `${t("reportGeneration:words:polygon")} ${farm.id}`;

const SHARE_NAME = {
  finding: "reportGeneration:farmSheet:finding",
  inside: "reportGeneration:farmSheet:shareInside",
} as const;

const LayerResultRow = ({
  layer,
  result,
  t,
  language,
}: {
  layer: ReportLayer;
  result: LayerResult;
  t: TFunction;
  language: string;
}) => {
  const period = coveragePeriodText(coveragePeriod(layer.map), t, "standalone");
  return (
    <View style={styles.layerResultBlock} wrap={false}>
      <View style={styles.layerResultRow}>
        <View style={styles.layerResultName}>
          <Text style={styles.boldText}>{layerLabel(layer.map)}</Text>
          {period && <Text style={styles.smallLightText}>{period}</Text>}
        </View>
        <View style={styles.layerResultFinding}>
          {result.finding !== null && (
            <>
              <Text style={styles.smallLightText}>
                {t(SHARE_NAME[result.shareSide])}
              </Text>
              <Text style={styles.boldText}>{result.shareText}</Text>
            </>
          )}
        </View>
        <ResultChip resultClass={result.resultClass}>{result.label}</ResultChip>
      </View>
      {result.notAssessableAt !== null && (
        <Text style={[styles.coverageNote, styles.smallLightText]}>
          {t("reportGeneration:subPixel:rowNote", {
            size: formatNumber(result.notAssessableAt, 0, language),
          })}
        </Text>
      )}
    </View>
  );
};

const CoverageNotes = ({
  layers,
  productionEnd,
  category,
  t,
  language,
}: {
  layers: ReportLayer[];
  productionEnd: string | null;
  category: LayerCategory | null;
  t: TFunction;
  language: string;
}) => {
  const coverage = categoryCoverage(
    layers.map(({ map }) => map),
    productionEnd,
    category
  );
  if (!coverage) return null;
  const incompleteLines = coverage.incomplete.length;
  return (
    <View style={styles.layerResultBlock}>
      {categoryCoverageLines(coverage, t, language).map((line, i) => (
        <Text
          key={i}
          style={[
            styles.coverageNote,
            i < incompleteLines
              ? styles.coverageNoteIncomplete
              : styles.smallLightText,
          ]}
        >
          {line}
        </Text>
      ))}
    </View>
  );
};

/** The label of a farm's category result: the one the sheet's card and the summary show. */
const categoryCellLabel = (
  cell: CategoryCell,
  category: LayerCategory | null,
  t: TFunction,
  language: string
) =>
  category && cell.resultClass !== "unknown"
    ? localizedText(category.resultLabels[cell.resultClass], language)
    : cell.notAssessable
      ? t("reportGeneration:subPixel:category")
      : t("territorialAnalysis:noDataShortText");

export const FarmSheetPage = ({
  farm,
  groups,
  categories,
  t,
  language,
  runId,
  showLinks = true,
  countryAlert = null,
  uploadFields,
  comment = null,
}: {
  farm: FarmData;
  groups: LayerGroup<ReportLayer>[];
  categories: LayerCategory[];
  t: TFunction;
  language: string;
  runId: string;
  showLinks?: boolean;
  /** The farm's country alert from the analysis's validation, when it had one. */
  countryAlert?: CountryAlert | null;
  /** The country's upload fields: what the sheet prints of the farm's own data. */
  uploadFields?: UploadField[] | null;
  comment?: string | null;
}) => {
  const plan = reportFieldPlan(uploadFields, language);
  const results = groups.map(({ category, layers }) => ({
    category,
    layers: layers.map((layer) => ({
      layer,
      result: resultOf(layer, farm, category, t, language),
    })),
  }));
  const cells = results.map(({ layers }) =>
    categoryCell(layers.map(({ result }) => result))
  );
  const classes = cells.map(({ resultClass }) => resultClass);
  const okCategories = classes.filter((c) => c === "ok").length;

  const geojsonData = generateGeoJsonFarmsDataWithLayerAnalysis(
    [farm],
    groups.flatMap(({ layers }) => layers.map(({ results }) => results)),
    groups.flatMap(({ layers }) => layers.map(({ map }) => map)),
    categories,
    t,
    language,
    uploadFields
  );
  const geojsonString = encodeURIComponent(JSON.stringify(geojsonData));
  const period = printedPeriod(farm, plan);
  const producer =
    !!farm.producerId && !!farm.producer
      ? `${farm.producerId} / ${farm.producer}`
      : farm.producerId || farm.producer || t("common:na");
  const place = !plan.region.inReport
    ? (farm.country && countryName(farm.country, language)) || t("common:na")
    : !!farm.country && !!farm.region
      ? `${countryName(farm.country, language)} / ${farm.region}`
      : (farm.country && countryName(farm.country, language)) ||
        farm.region ||
        t("common:na");

  return (
    <Page size="A4" style={styles.contentPage}>
      <PageHeader language={language} />
      <PageTitle eyebrow={t("reportGeneration:farmSheet:eyebrow")}>
        {polygonTitle(farm, t)}
      </PageTitle>

      <View style={styles.card}>
        <View style={styles.dataGrid}>
          <DataItem label={t("reportGeneration:attributes:id")} value={farm.id} />
          <DataItem
            label={t("reportGeneration:attributes:producer")}
            value={producer}
          />
          {plan.cropType.inReport && (
            <DataItem
              label={t("reportGeneration:attributes:cropType")}
              value={farm.cropType || t("common:na")}
            />
          )}
          {plan.production.inReport && (
            <DataItem
              label={t("reportGeneration:attributes:production")}
              value={
                farm.production !== null && farm.production > 0
                  ? `${formatDeclaredNumber(farm.production, language)} ${farm.productionQuantityUnit ?? ""}`.trim()
                  : t("common:na")
              }
            />
          )}
          {plan.productionDate.inReport && (
            <DataItem
              label={t("reportGeneration:attributes:productionDate")}
              value={
                period
                  ? formatProductionPeriod(period, language, t)
                  : t("common:na")
              }
            />
          )}
          <DataItem
            label={
              plan.region.inReport
                ? `${t("reportGeneration:attributes:country")} / ${
                    plan.region.label ??
                    t("reportGeneration:attributes:region")
                  }`
                : t("reportGeneration:attributes:country")
            }
            value={place}
            note={
              countryAlert ? countryAlertLine(countryAlert, t) : undefined
            }
          />
          <DataItem
            label={t("reportGeneration:attributes:totalArea")}
            value={farmArea(farm, t, language)}
            note={
              farm.polygon.type === "point" && farm.polygon.areaEstimated
                ? t("reportGeneration:farmSheet:assumedArea", {
                    area: formatNumber(farm.polygon.area / 10000, 2, language),
                  })
                : undefined
            }
          />
          {customFieldValues(farm, plan, language).map(
            ({ field, label, value }) => (
              <DataItem
                key={field.id}
                label={label}
                value={
                  value.kind === "link" ? (
                    <CustomLink url={value.url} showLinks={showLinks} />
                  ) : (
                    value.text
                  )
                }
              />
            )
          )}
        </View>
      </View>

      <View style={[styles.card, styles.cardRow]}>
        <Text style={styles.sectionTitleText}>
          {t("reportGeneration:words:coordinates")}
        </Text>
        <Link
          src={`${DOWNLOAD_GEOJSON_URL}?content=${geojsonString}`}
          style={styles.blueLink}
        >
          {t("reportGeneration:phrases:downloadGeojson").toUpperCase()}
        </Link>
      </View>

      {farm.documents.length > 0 && (
        <View style={[styles.card, styles.cardRow]}>
          <Text style={styles.sectionTitleText}>
            {t("reportGeneration:words:documentation")}
          </Text>
          <View style={styles.documents}>
            {farm.documents.map((document, index) =>
              showLinks ? (
                <Link
                  key={`${farm.id}-document-${index}-link`}
                  src={document.url}
                  style={styles.blueLink}
                >
                  {document.name ??
                    t("reportGeneration:farmSheet:document", {
                      number: index + 1,
                    })}
                </Link>
              ) : (
                <Text key={`${farm.id}-document-${index}-text`}>
                  {document.name ??
                    t("reportGeneration:farmSheet:document", {
                      number: index + 1,
                    })}
                </Text>
              )
            )}
          </View>
        </View>
      )}

      <View style={styles.resultsHeader}>
        <Text style={styles.sectionHeadingText}>
          {t("reportGeneration:farmSheet:resultsTitle")}
        </Text>
        <Text style={styles.smallLightText}>
          {t("reportGeneration:farmSheet:categoriesWithoutFindings", {
            ok: okCategories,
            count: results.length,
          })}
        </Text>
      </View>

      {results.map(({ category, layers }, i) => {
        const resultClass = classes[i];
        const label = categoryCellLabel(cells[i], category, t, language);
        return (
          <View
            key={category?.id ?? "no-category"}
            style={[
              styles.categoryCard,
              { borderLeftColor: categoryColor(category) },
            ]}
            wrap={false}
          >
            <View style={categoryHeaderStyle(category)}>
              <CategoryDot category={category} />
              <Text style={styles.sectionTitleText}>
                {categoryName(category, t, language)}
              </Text>
              <View style={{ marginLeft: "auto" }}>
                <ResultChip resultClass={resultClass}>{label}</ResultChip>
              </View>
            </View>
            {layers.map(({ layer, result }) => (
              <LayerResultRow
                key={layer.map.id}
                layer={layer}
                result={result}
                t={t}
                language={language}
              />
            ))}
            <CoverageNotes
              layers={layers.map(({ layer }) => layer)}
              productionEnd={productionCoverageEnd(farm, plan)}
              category={category}
              t={t}
              language={language}
            />
          </View>
        );
      })}

      {!!comment && (
        <View style={styles.card} wrap={false}>
          <Text style={styles.sectionTitleText}>
            {t("reportGeneration:farmSheet:comment")}
          </Text>
          <Text style={styles.bodyText}>{comment}</Text>
        </View>
      )}

      <Footer t={t} runId={runId} />
    </Page>
  );
};

export const MapPage = ({
  farm,
  layer,
  t,
  language,
  runId,
  imageBlobUrl,
  satelliteBackground,
}: {
  farm: FarmData;
  layer: ReportLayer;
  t: TFunction;
  language: string;
  runId: string;
  imageBlobUrl: string | null;
  satelliteBackground: boolean;
}) => {
  const result = resultOf(layer, farm, layer.category, t, language);
  return (
    <Page size="A4" style={styles.contentPage}>
      <PageHeader language={language} />
      <PageTitle eyebrow={t("reportGeneration:mapPage:eyebrow")}>
        {polygonTitle(farm, t)}
      </PageTitle>
      <View
        style={[
          styles.categoryCard,
          { borderLeftColor: categoryColor(layer.category) },
        ]}
      >
        <View style={categoryHeaderStyle(layer.category)}>
          <CategoryDot category={layer.category} />
          <Text style={styles.sectionTitleText}>
            {categoryName(layer.category, t, language)}
          </Text>
        </View>
        <LayerResultRow
          layer={layer}
          result={result}
          t={t}
          language={language}
        />
      </View>

      {!!imageBlobUrl && (
        <View style={styles.mapImageContainer}>
          {/* Not cached: each farm's image is used once. @react-pdf keeps only its
              last 30 images, so caching these pushed the cover's PNGs out, and
              decoding a PNG starts a new worker (png-js → fflate's async unzlib):
              a large report's ZIP started ~10 workers per farm. */}
          <ImagePDF
            src={imageBlobUrl}
            style={styles.mapImage}
            cache={false}
          />
          <Text style={styles.captionText}>
            {t(
              layer.category?.polarity === "required"
                ? "reportGeneration:mapPage:legend:required"
                : "reportGeneration:mapPage:legend:avoid"
            )}
          </Text>
          {satelliteBackground && (
            <>
              <Text style={styles.captionText}>
                {t("reportGeneration:mapPage:satelliteDisclaimer")}
              </Text>
              <Text style={styles.captionText}>
                {t("reportGeneration:traceability:satelliteSource")}
              </Text>
            </>
          )}
        </View>
      )}

      <Footer t={t} runId={runId} />
    </Page>
  );
};

export const AppendixPageTableRow = ({
  children,
  extraStyles = {
    main: [],
    leftCell: [],
    rightCell: [],
  },
}: {
  children: [React.ReactNode, React.ReactNode];
  extraStyles?: {
    main?: Styles[];
    leftCell?: Styles[];
    rightCell?: Styles[];
  };
}) => {
  if (children.length !== 2) {
    throw new Error("AppendixPageTableRow must have exactly two children");
  }

  return (
    <View
      style={[styles.appendixPageTableRow, ...(extraStyles.main ?? [])]}
      wrap={false}
    >
      <View style={[styles.appendixPageTableLeftCell]}>{children[0]}</View>
      <View style={[styles.appendixPageTableRightCell]}>{children[1]}</View>
    </View>
  );
};

const TableRow = ({
  cells,
  widths,
  header = false,
}: {
  cells: React.ReactNode[];
  widths: string[];
  header?: boolean;
}) => (
  <View
    style={[styles.tableRow, header ? styles.tableHeaderRow : {}]}
    wrap={false}
  >
    {cells.map((cell, i) => (
      <View key={i} style={[styles.tableCell, { width: widths[i] }]}>
        {typeof cell === "string" ? (
          <Text style={header ? styles.tableHeaderText : undefined}>{cell}</Text>
        ) : (
          cell
        )}
      </View>
    ))}
  </View>
);

export const SummaryPage = ({
  summary,
  maps,
  categories,
  t,
  language,
  runId,
}: {
  summary: ReportSummary;
  maps: MapData[];
  categories: LayerCategory[];
  t: TFunction;
  language: string;
  runId: string;
}) => {
  const s = (key: string, options: Record<string, unknown> = {}) =>
    t(`reportGeneration:summary:${key}`, options);
  const columns = summary.categories.map(({ categoryId }) =>
    categoryId ? (categories.find(({ id }) => id === categoryId) ?? null) : null
  );
  const mapsById = (ids: number[]) =>
    ids.flatMap((id) => maps.filter((map) => map.id === id));
  const layerCount = (categoryId: string) =>
    summary.categories.find((c) => c.categoryId === categoryId)?.layerIds.length ?? 0;
  const coverageLines = summary.coverage.flatMap((entry) => {
    const category = categoryName(
      categories.find(({ id }) => id === entry.categoryId) ?? null,
      t,
      language
    );
    const total = layerCount(entry.categoryId);
    return [
      ...entry.incomplete.map((group) => ({
        incomplete: true,
        text: s("coverage:incomplete", {
          category,
          layers: coverageLayerNames(mapsById(group.layerIds), total, t, language),
          coverageEnd: formatReportDate(group.coverageEnd, language),
          count: group.farms,
          total: summary.farmCount,
        }),
      })),
      ...(entry.unknownLayerIds.length
        ? [
            {
              incomplete: false,
              text: s("coverage:unknown", {
                category,
                layers: coverageLayerNames(mapsById(entry.unknownLayerIds), total, t, language),
              }),
            },
          ]
        : []),
    ];
  });
  const production = summary.production.totals.length
    ? summary.production.totals
        .map(({ amount, unit }) =>
          `${formatDeclaredNumber(amount, language)} ${unit}`.trim()
        )
        .join(" · ")
    : t("common:na");
  const table = summaryTableLayout(columns.length, summary.production.inReport);
  const stats = [
    { key: "analysed", value: summary.farmCount },
    { key: "flagged", value: summary.counts.flagged },
    { key: "ok", value: summary.counts.ok },
    { key: "unknown", value: summary.counts.unknown },
  ];

  return (
    <Page size="A4" style={styles.contentPage}>
      <PageHeader language={language} />
      <PageTitle eyebrow={s("eyebrow")}>{s("title")}</PageTitle>

      <View style={styles.summaryStats}>
        {stats.map(({ key, value }) => (
          <View key={key} style={styles.summaryStat}>
            <Text style={styles.summaryStatValue}>{String(value)}</Text>
            <Text style={styles.smallLightText}>{s(key)}</Text>
          </View>
        ))}
      </View>
      <Text style={[styles.smallLightText, { marginBottom: 10 }]}>
        {s("definitions")}
      </Text>

      {summary.production.inReport && (
        <View style={styles.card} wrap={false}>
          <Text style={styles.sectionTitleText}>{s("production")}</Text>
          <Text style={styles.bodyText}>{production}</Text>
          {summary.production.undeclared > 0 && (
            <Text style={styles.smallLightText}>
              {s("undeclared", { count: summary.production.undeclared })}
            </Text>
          )}
        </View>
      )}

      {coverageLines.length > 0 && (
        <View style={styles.card} wrap={false}>
          {coverageLines.map(({ incomplete, text }, i) => (
            <Text
              key={i}
              style={[
                styles.coverageNote,
                incomplete ? styles.coverageNoteIncomplete : styles.smallLightText,
              ]}
            >
              {text}
            </Text>
          ))}
        </View>
      )}

      <View style={{ fontSize: table.fontSize }}>
        <TableRow
          header
          widths={table.widths}
          cells={[
            s("columns:polygon"),
            s("columns:producer"),
            ...(summary.production.inReport ? [s("columns:production")] : []),
            ...columns.map((category, i) => (
              <View key={i} style={styles.summaryCell}>
                <CategoryDot category={category} />
                <Text
                  style={[styles.tableHeaderText, { fontSize: table.headerFontSize }]}
                >
                  {table.breakHeader(categoryName(category, t, language))}
                </Text>
              </View>
            )),
          ]}
        />
        {summary.rows.map((row) => (
          <TableRow
            key={row.farmId}
            widths={table.widths}
            cells={[
              <View key="id">
                {referenceLines(row.farmId, table.idLineLength).map((line, i) => (
                  <Text key={i}>{line}</Text>
                ))}
              </View>,
              table.breakText(row.producer ?? t("common:na")),
              ...(summary.production.inReport
                ? [
                    row.production
                      ? `${formatDeclaredNumber(row.production.amount, language)} ${row.production.unit}`.trim()
                      : t("common:na"),
                  ]
                : []),
              ...row.cells.map((cell, i) => (
                <ResultChip
                  key={i}
                  resultClass={cell.resultClass}
                  compact={table.compactChips}
                >
                  {table.breakLabel(categoryCellLabel(cell, columns[i], t, language))}
                </ResultChip>
              )),
            ]}
          />
        ))}
      </View>

      <Footer t={t} runId={runId} />
    </Page>
  );
};

export const MethodologyPage = ({
  groups,
  t,
  language,
  runId,
}: {
  groups: LayerGroup<ReportLayer>[];
  t: TFunction;
  language: string;
  runId: string;
}) => {
  const m = (key: string) => t(`reportGeneration:methodology:${key}`);
  const categoryWidths = ["24%", "30%", "14%", "32%"];
  const layerWidths = ["26%", "16%", "30%", "12%", "16%"];
  return (
    <Page size="A4" style={styles.contentPage}>
      <PageHeader language={language} />
      <PageTitle eyebrow={m("title")}>{m("subtitle")}</PageTitle>

      <Text style={styles.bodyText}>{m("formulaText")}</Text>
      <View style={styles.formulaBox}>
        <Text style={styles.formulaLabel}>{m("formulaLabel")}</Text>
        <Text style={styles.formulaSign}>=</Text>
        <View style={styles.formulaFraction}>
          <Text>{m("formulaNumerator")}</Text>
          <View style={styles.formulaBar} />
          <Text>{m("formulaDenominator")}</Text>
        </View>
        <Text style={styles.formulaSign}>× 100</Text>
      </View>

      <Text style={styles.sectionHeadingText}>{m("findingTitle")}</Text>
      <Text style={styles.bodyText}>{m("findingAvoid")}</Text>
      <Text style={styles.bodyText}>{m("findingRequired")}</Text>
      <Text style={styles.bodyText}>{m("thresholdText")}</Text>
      <Text style={styles.bodyText}>{m("noDataText")}</Text>
      <Text style={styles.bodyText}>
        {t("reportGeneration:subPixel:methodText")}
      </Text>

      <Text style={styles.bodyText}>
        {t("reportGeneration:methodology:operatorText")}
      </Text>

      <Text style={styles.sectionHeadingText}>{m("categoriesTitle")}</Text>
      <View style={styles.table}>
        <TableRow
          header
          widths={categoryWidths}
          cells={[
            t("reportGeneration:words:category"),
            m("findingColumn"),
            m("thresholdColumn"),
            m("resultsColumn"),
          ]}
        />
        {groups.map(({ category }) => (
          <TableRow
            key={category?.id ?? "no-category"}
            widths={categoryWidths}
            cells={[
              <View key="name" style={styles.inlineRow}>
                <CategoryDot category={category} />
                <Text style={styles.boldText}>
                  {categoryName(category, t, language)}
                </Text>
              </View>,
              category ? (
                <View key="finding">
                  <Text style={styles.boldText}>
                    {m(
                      category.polarity === "avoid"
                        ? "polarityAvoid"
                        : "polarityRequired"
                    )}
                  </Text>
                  <Text style={styles.smallLightText}>
                    {localizedText(category.description, language)}
                  </Text>
                </View>
              ) : (
                m("noCategoryText")
              ),
              category
                ? formatThreshold(category.thresholdPercentage, language)
                : t("common:na"),
              category ? (
                <View key="labels" style={styles.labelsCell}>
                  <ResultChip resultClass="ok">
                    {localizedText(category.resultLabels.ok, language)}
                  </ResultChip>
                  <ResultChip resultClass="flagged">
                    {localizedText(category.resultLabels.flagged, language)}
                  </ResultChip>
                </View>
              ) : (
                t("territorialAnalysis:noDataShortText")
              ),
            ]}
          />
        ))}
      </View>

      <View wrap={false} style={styles.layersBlock}>
        <Text style={styles.sectionHeadingText}>{m("layersTitle")}</Text>
        <View style={styles.table}>
          <TableRow
            header
            widths={layerWidths}
            cells={[
              t("reportGeneration:words:layer"),
              t("reportGeneration:words:category"),
              t("territorialAnalysis:mapsInfoModal:source"),
              m("periodColumn"),
              t("territorialAnalysis:mapsInfoModal:resolution"),
            ]}
          />
          {groups.flatMap(({ category, layers }) =>
            layers.map(({ map }) => (
              <TableRow
                key={map.id}
                widths={layerWidths}
                cells={[
                  layerLabel(map),
                  categoryName(category, t, language),
                  map.source ?? MISSING,
                  coveragePeriodText(coveragePeriod(map), t, "cell") ?? MISSING,
                  layerResolution(map, language) ?? MISSING,
                ]}
              />
            ))
          )}
        </View>
      </View>

      <Footer t={t} runId={runId} />
    </Page>
  );
};

type ScopeRow = Omit<LayerDetail, "key"> & { key: string; references?: string[] };

/** One page per selected layer, also when all its results are null. */
export const LayerScopePages = ({
  groups,
  t,
  language,
  runId,
  showLinks = true,
}: {
  groups: LayerGroup<ReportLayer>[];
  t: TFunction;
  language: string;
  runId: string;
  showLinks?: boolean;
}) =>
  groups
    .flatMap(({ category, layers }) => layers.map((layer) => ({ category, layer })))
    .map(({ category, layer: { map } }) => {
      const references = map.references.length > 0 && {
        key: "references",
        label: t("territorialAnalysis:mapsInfoModal:references"),
        value: "",
        references: map.references,
      };
      const rows: ScopeRow[] = [
        ...layerDetails(map, t, language),
        ...(references ? [references] : []),
      ];
      return (
        <Page size="A4" style={styles.contentPage} key={map.id}>
          <PageHeader language={language} />
          <PageTitle eyebrow={t("reportGeneration:scope:title")}>
            {layerLabel(map)}
          </PageTitle>
          <View style={[styles.inlineRow, { marginBottom: 12 }]}>
            <CategoryDot category={category} />
            <Text>
              {t("reportGeneration:words:category")}:{" "}
              <Text style={styles.boldText}>
                {categoryName(category, t, language)}
              </Text>
            </Text>
          </View>

          <View>
            {rows.map((row, idx) => (
              <AppendixPageTableRow
                key={`${map.id}-${row.key}`}
                extraStyles={{
                  main: [
                    styles.mapsExplanationPageTableRow,
                    idx === 0
                      ? styles.appendixPageTableFirstRow
                      : idx === rows.length - 1
                      ? styles.appendixPageTableLastRow
                      : {},
                  ],
                }}
              >
                <Text>{row.label}</Text>
                {row.references ? (
                  <View>
                    {row.references.map((reference, i) => (
                      // One line per part, all short enough that react-pdf never
                      // breaks them: no "-" is added, so the printed reference is
                      // exactly the URL. Every line links to the whole URL (the
                      // preview, without links, prints the same lines).
                      <View
                        key={`${map.id}-reference-${i}`}
                        style={{ marginTop: i === 0 ? 0 : 10 }}
                      >
                        {referenceLines(reference).map((line, j) =>
                          showLinks ? (
                            <Link key={j} src={reference} style={styles.blueLink}>
                              {line}
                            </Link>
                          ) : (
                            <Text key={j}>{line}</Text>
                          )
                        )}
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text>{row.value}</Text>
                )}
              </AppendixPageTableRow>
            ))}

            {map.considerations && (
              // The title never ends a page alone (see Considerations)
              <View style={styles.appendixPageBodyText}>
                {/* react-pdf only moves a block whose presence ahead does not fit when
                    an element precedes it in its container: without this one, a
                    heading that opens the considerations is left alone at the page's
                    bottom */}
                <View style={styles.presenceAnchor} />
                <Considerations
                  considerations={map.considerations}
                  title={
                    <Text style={styles.appendixPageSubtitleText}>
                      {t(`territorialAnalysis:mapsInfoModal:considerations`)}
                    </Text>
                  }
                />
              </View>
            )}
          </View>
          <Footer t={t} runId={runId} />
        </Page>
      );
    });
