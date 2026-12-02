import {
  LayerAnalysisMapResults,
  MapData,
} from "@/interfaces/LayerAnalysis";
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
  longFormatDateByLanguage,
} from "../dates";
import { getRuntimeConfig } from "@/config/runtime";
import type { AnalysisRun } from "../analysisRun";
import { formatNumber, formatThreshold } from "../numbers";
import {
  productionCoverage,
  productionCoverageText,
  type ProductionCoverage,
} from "../productionCoverage";
import { layerResult, type LayerResult } from "../layerCategories";
import {
  classifyFarmInCategory,
  resultScale,
  type LayerGroup,
  type ResultClass,
} from "../layerResults";
import { localizedText } from "../localizedText";
import { categoryTints } from "../categoryColors";
import { layerLabel } from "../layerLabel";
import {
  notAssessableGroups,
  plotVerdict,
  verdictLayerNames,
  verdictPeriod,
  type PlotVerdict,
} from "../plotVerdict";
import { coveragePeriod, coveragePeriodText } from "../layerCatalog";
import { styles } from "./styles";
import { assetUrl } from "./assets";
import { Considerations } from "./considerations";
import { referenceLines } from "./wordBreaks";
import { exclusionReasonText, type ReportExcludedFarm } from "../analysisExclusions";
import { getCommaSeparatedUniqueTexts } from "@/utils/strings";
import { getCountryName } from "@/utils/countries";
import { countryAlertNote, countryAlertText } from "@/utils/countryAlerts";
import { DOWNLOAD_GEOJSON_URL } from "@/config/env";

// The report's pages. The cover shows no result (D8 of undp/monbo#116). Each farm
// has a sheet with every selected layer's result, grouped by category, and a map
// page per layer with a result. Methodology and each layer's scope come last.

/** Targets of the cover's index (react-pdf internal links: `#<id>`). */
export const REPORT_ANCHORS = {
  excludedFarms: "excluded-farms",
  farmSheets: "farm-sheets",
  methodology: "methodology",
  scope: "scope",
} as const;

/** A layer of the report, its category (null when unknown) and the farms' values. */
export interface ReportLayer {
  /** The layer's id and category id, as in `map` (to group it by category). */
  id: number;
  categoryId: string;
  map: MapData;
  category: LayerCategory | null;
  results: LayerAnalysisMapResults;
}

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

const Footer = ({
  t,
  runId,
  numbered = true,
}: {
  t: TFunction;
  runId: string;
  numbered?: boolean;
}) => (
  <View style={styles.footer} fixed>
    <View style={styles.footerLeft}>
      {numbered && (
        <Text
          style={styles.footerLightText}
          render={({ pageNumber, totalPages }) =>
            t("reportGeneration:footer:page", { pageNumber, totalPages })
          }
        />
      )}
      <Text style={styles.footerIdText}>
        {`${t("reportGeneration:traceability:analysisId")}: ${runId}`}
      </Text>
    </View>
    <Text style={styles.footerLightText}>
      {t("reportGeneration:phrases:analysisPerformedBy")}{" "}
      <ImagePDF
        src={assetUrl("/images/Logo.png")}
        style={styles.footerLogoImage}
      />
    </Text>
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
}: {
  resultClass: ResultClass;
  children: string;
}) => (
  <View
    style={[
      styles.resultChip,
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
  hasExcludedFarms = false,
}: {
  farmsData: FarmData[];
  groups: LayerGroup<ReportLayer>[];
  t: TFunction;
  language: string;
  run: AnalysisRun;
  /** The report has the excluded farms section: its index entry. */
  hasExcludedFarms?: boolean;
}) => {
  const associationText = getCommaSeparatedUniqueTexts(
    pluck(farmsData, "association")
  );
  const countryText = getCommaSeparatedUniqueTexts(
    pluck(farmsData, "country").map((code) =>
      code ? countryName(code, language) : code
    )
  );
  const index = [
    ...(hasExcludedFarms
      ? ([["excludedFarms", REPORT_ANCHORS.excludedFarms]] as const)
      : []),
    ["farmSheets", REPORT_ANCHORS.farmSheets],
    ["methodology", REPORT_ANCHORS.methodology],
    ["scope", REPORT_ANCHORS.scope],
  ] as const;

  return (
    <Page size="A4" style={styles.coverPage}>
      <View style={styles.coverPageBackgroundImageContainer}>
        <ImagePDF
          src={assetUrl("/images/reportCoverBackground.png")}
          style={styles.coverPageBackgroundImage}
        />
      </View>

      <View style={styles.coverPageBackgroundWhiteImageContainer}>
        <ImagePDF
          src={assetUrl("/images/reportCoverBackgroundWhite.png")}
          style={styles.coverPageBackgroundWhiteImage}
        />
      </View>

      <View style={styles.coverPageBackgroundLeafImageContainer}>
        <ImagePDF
          src={assetUrl("/images/reportCoverBackgroundLeaf.png")}
          style={styles.coverPageBackgroundLeafImage}
        />
      </View>

      <View style={styles.coverPageSection}>
        <View style={styles.coverTitleSection}>
          <Text style={styles.coverTitleText}>
            {t("reportGeneration:coverPage:titleFirstLine")}
          </Text>
          <Text style={styles.coverTitleText}>
            {t("reportGeneration:coverPage:titleSecondLine")}
          </Text>
        </View>
        {!!associationText && (
          <Text style={styles.coverRowText}>
            {t("reportGeneration:words:association")}:{" "}
            <Text style={styles.coverBoldText}>{associationText}</Text>
          </Text>
        )}
        {!!countryText && (
          <Text style={styles.coverRowText}>
            {t("reportGeneration:phrases:originCountry")}:{" "}
            <Text style={styles.coverBoldText}>{countryText}</Text>
          </Text>
        )}
        <Text style={styles.coverRowText}>
          {t("reportGeneration:traceability:analysisId")}:{" "}
          <Text style={styles.coverBoldText}>{run.id}</Text>
        </Text>
        <Text style={styles.coverRowText}>
          {t("reportGeneration:traceability:analysisDate")}:{" "}
          <Text style={styles.coverBoldText}>
            {analysisDateTimeByLanguage(run.analyzedAt, language)}
          </Text>
        </Text>
        <Text style={styles.coverRowText}>
          {t("reportGeneration:traceability:monboVersion")}:{" "}
          <Text style={styles.coverBoldText}>
            {getRuntimeConfig().monboVersion}
          </Text>
        </Text>
        <Text style={styles.coverRowText}>
          {t("reportGeneration:coverPage:polygons")}:{" "}
          <Text style={styles.coverBoldText}>{farmsData.length}</Text>
        </Text>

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
          <Text style={styles.coverIncludesTitle}>
            {t("reportGeneration:coverPage:indexTitle").toUpperCase()}
          </Text>
          {index.map(([key, anchor], i) => (
            <Link key={key} src={`#${anchor}`} style={styles.coverIndexLink}>
              {`${i + 1}. ${t(`reportGeneration:coverPage:index:${key}`)}`}
            </Link>
          ))}
        </View>
      </View>
      <Footer t={t} runId={run.id} numbered={false} />
    </Page>
  );
};

export const ExcludedFarmsPage = ({
  farms,
  t,
  language,
  runId,
}: {
  farms: ReportExcludedFarm[];
  t: TFunction;
  language: string;
  runId: string;
}) => {
  const widths = ["16%", "34%", "50%"];
  const e = (key: string) => t(`reportGeneration:excludedFarms:${key}`);
  return (
    <Page size="A4" style={styles.contentPage}>
      <View id={REPORT_ANCHORS.excludedFarms}>
        <PageTitle>{e("title")}</PageTitle>
      </View>
      <Text style={styles.bodyText}>{e("intro")}</Text>
      <View style={styles.table}>
        <TableRow
          header
          widths={widths}
          cells={[e("headers:id"), e("headers:producer"), e("headers:reason")]}
        />
        {farms.map(({ farmId, producer, reason }) => (
          <TableRow
            key={farmId}
            widths={widths}
            cells={[
              farmId,
              producer || t("common:na"),
              exclusionReasonText(reason, t, language),
            ]}
          />
        ))}
      </View>
      <Footer t={t} runId={runId} />
    </Page>
  );
};

const DataItem = ({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) => (
  <View style={styles.dataItem}>
    <Text style={styles.lightText}>{label}</Text>
    <Text style={styles.boldText}>{value}</Text>
    {note && <Text style={styles.smallLightText}>{note}</Text>}
  </View>
);

const countryAlertLine = (alert: CountryAlert, t: TFunction) =>
  `${countryAlertText(alert, t)}. ${countryAlertNote(t)}.`;

const farmArea = (farm: FarmData, t: TFunction, language: string) =>
  // -1 (or null) means the area could not be computed: never print it as a value.
  farm.polygon.area && farm.polygon.area > 0
    ? parsePolygonArea(farm.polygon.area, language)
    : t("common:na");

const LayerResultRow = ({
  layer,
  result,
  coverage = null,
  t,
  language,
}: {
  layer: ReportLayer;
  result: LayerResult;
  coverage?: ProductionCoverage | null;
  t: TFunction;
  language: string;
}) => (
  <View style={styles.layerResultBlock} wrap={false}>
    <View style={styles.layerResultRow}>
      <View style={styles.layerResultName}>
        <Text style={styles.boldText}>{layerLabel(layer.map)}</Text>
        <Text style={styles.smallLightText}>
          {coveragePeriodText(coveragePeriod(layer.map), t, "standalone") ??
            t("common:na")}
        </Text>
      </View>
      <View style={styles.layerResultFinding}>
        {result.finding !== null && (
          <>
            <Text style={styles.smallLightText}>
              {t("reportGeneration:farmSheet:finding")}
            </Text>
            <Text style={styles.boldText}>{result.findingText}</Text>
          </>
        )}
      </View>
      <ResultChip resultClass={result.resultClass}>{result.label}</ResultChip>
    </View>
    {coverage && (
      <Text
        style={[
          styles.coverageNote,
          coverage.kind === "incomplete"
            ? styles.coverageNoteIncomplete
            : styles.smallLightText,
        ]}
      >
        {productionCoverageText(coverage, t, language)}
      </Text>
    )}
    {result.notAssessableAt !== null && (
      <Text style={[styles.coverageNote, styles.smallLightText]}>
        {t("reportGeneration:subPixel:rowNote", {
          size: formatNumber(result.notAssessableAt, 0, language),
        })}
      </Text>
    )}
  </View>
);

const verdictSentence = (
  verdict: PlotVerdict,
  t: TFunction,
  language: string
) => {
  const names = verdictLayerNames(verdict.layers);
  const namesOf = (resultClass: ResultClass) =>
    names
      .filter((_, i) => verdict.layers[i].resultClass === resultClass)
      .join(", ");
  const groups = notAssessableGroups(verdict.layers);
  const notAssessableText = groups.length
    ? [
        ...groups.map(({ size, names }) =>
          t("reportGeneration:subPixel:verdictText", {
            size: formatNumber(size, 0, language),
            layers: names.join(", "),
          })
        ),
        t("reportGeneration:subPixel:verifyText"),
      ]
    : [];
  if (verdict.resultClass === "flagged")
    return [
      t("reportGeneration:plotVerdict:flaggedText", {
        layers: namesOf("flagged"),
      }),
      ...notAssessableText,
    ].join(" ");
  if (verdict.resultClass === "unknown") {
    const unmeasured = names
      .filter((_, i) => {
        const { resultClass, notAssessableAt } = verdict.layers[i];
        return resultClass === "unknown" && notAssessableAt === null;
      })
      .join(", ");
    return [
      ...(unmeasured
        ? [t("reportGeneration:plotVerdict:unknownText", { layers: unmeasured })]
        : []),
      ...notAssessableText,
    ].join(" ");
  }
  const { periods, same } = verdictPeriod(verdict.layers, t);
  if (same)
    return t("reportGeneration:plotVerdict:okText", {
      layers: namesOf("ok"),
      period: periods[0],
    });
  return t("reportGeneration:plotVerdict:okTextPerLayer", {
    layers: names
      .map((name, i) => `${name} ${periods[i]}`)
      .join(", "),
  });
};

const onlyNotAssessable = (verdict: PlotVerdict) =>
  verdict.resultClass === "unknown" &&
  verdict.layers
    .filter(({ resultClass }) => resultClass === "unknown")
    .every(({ notAssessableAt }) => notAssessableAt !== null);

const PlotVerdictCard = ({
  verdict,
  t,
  language,
}: {
  verdict: PlotVerdict;
  t: TFunction;
  language: string;
}) => (
  <View style={styles.card} wrap={false}>
    <View style={styles.cardRow}>
      <Text style={styles.sectionTitleText}>
        {t("reportGeneration:plotVerdict:title")}
      </Text>
      <ResultChip resultClass={verdict.resultClass}>
        {onlyNotAssessable(verdict)
          ? t("reportGeneration:subPixel:verdict")
          : t(`reportGeneration:plotVerdict:${verdict.resultClass}`)}
      </ResultChip>
    </View>
    <Text style={styles.bodyText}>{verdictSentence(verdict, t, language)}</Text>
  </View>
);

export const FarmSheetPage = ({
  farm,
  groups,
  categories,
  t,
  language,
  runId,
  showLinks = true,
  anchor = false,
  countryAlert = null,
}: {
  farm: FarmData;
  groups: LayerGroup<ReportLayer>[];
  categories: LayerCategory[];
  t: TFunction;
  language: string;
  runId: string;
  showLinks?: boolean;
  /** The first farm's sheet: the target of the cover's index. */
  anchor?: boolean;
  /** The farm's country alert from the analysis's validation, when it had one. */
  countryAlert?: CountryAlert | null;
}) => {
  const results = groups.map(({ category, layers }) => ({
    category,
    layers: layers.map((layer) => ({
      layer,
      result: resultOf(layer, farm, category, t, language),
    })),
  }));
  const classes = results.map(({ layers }) =>
    classifyFarmInCategory(layers.map(({ result }) => result.resultClass))
  );
  const okCategories = classes.filter((c) => c === "ok").length;
  const verdict = plotVerdict(
    results.flatMap(({ category, layers }) =>
      layers.map(({ layer, result }) => ({
        map: layer.map,
        category,
        resultClass: result.resultClass,
        notAssessableAt: result.notAssessableAt,
      }))
    )
  );

  const geojsonData = generateGeoJsonFarmsDataWithLayerAnalysis(
    [farm],
    groups.flatMap(({ layers }) => layers.map(({ results }) => results)),
    groups.flatMap(({ layers }) => layers.map(({ map }) => map)),
    categories,
    t,
    language
  );
  const geojsonString = encodeURIComponent(JSON.stringify(geojsonData));
  const producer =
    !!farm.producerId && !!farm.producer
      ? `${farm.producerId} / ${farm.producer}`
      : farm.producerId || farm.producer || t("common:na");
  const place =
    !!farm.country && !!farm.region
      ? `${countryName(farm.country, language)} / ${farm.region}`
      : (farm.country && countryName(farm.country, language)) ||
        farm.region ||
        t("common:na");

  return (
    <Page size="A4" style={styles.contentPage}>
      <View id={anchor ? REPORT_ANCHORS.farmSheets : undefined}>
        <PageTitle eyebrow={t("reportGeneration:farmSheet:eyebrow")}>
          {`${t("reportGeneration:words:polygon")} n°${farm.id}`}
        </PageTitle>
      </View>

      <View style={styles.card}>
        <View style={styles.dataGrid}>
          <DataItem label={t("reportGeneration:attributes:id")} value={farm.id} />
          <DataItem
            label={t("reportGeneration:attributes:producer")}
            value={producer}
          />
          <DataItem
            label={t("reportGeneration:attributes:cropType")}
            value={farm.cropType || t("common:na")}
          />
          <DataItem
            label={t("reportGeneration:attributes:production")}
            value={
              farm.production
                ? `${farm.production} ${farm.productionQuantityUnit ?? ""}`.trim()
                : t("common:na")
            }
          />
          <DataItem
            label={t("reportGeneration:attributes:productionDate")}
            value={formatProductionPeriod(farm.productionPeriod, language, t)}
          />
          <DataItem
            label={`${t("reportGeneration:attributes:country")} / ${t(
              "reportGeneration:attributes:region"
            )}`}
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
          {!farm.documents.length && (
            <Text style={styles.lightText}>
              {t("reportGeneration:phrases:noDocumentation")}
            </Text>
          )}
        </View>
      </View>

      {verdict && <PlotVerdictCard verdict={verdict} t={t} language={language} />}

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
        const label =
          category && resultClass !== "unknown"
            ? localizedText(category.resultLabels[resultClass], language)
            : t("territorialAnalysis:noDataShortText");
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
                coverage={productionCoverage(
                  layer.map.periodEnd,
                  farm.productionPeriod.end,
                  layer.category
                )}
                t={t}
                language={language}
              />
            ))}
          </View>
        );
      })}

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
      <PageTitle eyebrow={t("reportGeneration:mapPage:eyebrow")}>
        {`${t("reportGeneration:words:polygon")} n°${farm.id}`}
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
          coverage={productionCoverage(
            layer.map.periodEnd,
            farm.productionPeriod.end,
            layer.category
          )}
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
            {t("reportGeneration:mapPage:legend")}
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
      <View id={REPORT_ANCHORS.methodology}>
        <PageTitle eyebrow={m("title")}>{m("subtitle")}</PageTitle>
      </View>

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

      <Text style={styles.sectionHeadingText}>
        {t("reportGeneration:plotVerdict:title")}
      </Text>
      <Text style={styles.bodyText}>
        {t("reportGeneration:plotVerdict:ruleText")}
      </Text>
      <Text style={styles.bodyText}>
        {t("reportGeneration:plotVerdict:operatorText")}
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
                map.source ?? t("common:na"),
                coveragePeriodText(coveragePeriod(map), t, "cell") ?? t("common:na"),
                map.resolution ?? t("common:na"),
              ]}
            />
          ))
        )}
      </View>

      <Footer t={t} runId={runId} />
    </Page>
  );
};

const SCOPE_ATTRIBUTES = [
  "coverage",
  "source",
  "resolution",
  "coveragePeriod",
  "contentDate",
  "updateFrequency",
  "datasetVersion",
  "datasetReleaseDate",
  "references",
] as const;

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
    .map(({ category, layer: { map } }, layerIndex) => (
      <Page size="A4" style={styles.contentPage} key={map.id}>
        <View id={layerIndex === 0 ? REPORT_ANCHORS.scope : undefined}>
          <PageTitle eyebrow={t("reportGeneration:scope:title")}>
            {layerLabel(map)}
          </PageTitle>
        </View>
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
          {SCOPE_ATTRIBUTES.map((attribute, idx) => (
            <AppendixPageTableRow
              key={`${map.id}-${attribute}`}
              extraStyles={{
                main: [
                  styles.mapsExplanationPageTableRow,
                  idx === 0
                    ? styles.appendixPageTableFirstRow
                    : idx === SCOPE_ATTRIBUTES.length - 1
                    ? styles.appendixPageTableLastRow
                    : {},
                ],
              }}
            >
              <Text>
                {attribute === "coveragePeriod"
                  ? t("common:coveragePeriod:title")
                  : attribute === "datasetVersion" ||
                    attribute === "datasetReleaseDate"
                  ? t(`reportGeneration:traceability:${attribute}`)
                  : t(`territorialAnalysis:mapsInfoModal:${attribute}`)}
              </Text>
              {attribute === "references" ? (
                <View>
                  {map.references.length > 0 ? (
                    map.references.map((reference, i) => (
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
                    ))
                  ) : (
                    <Text>{t("common:na")}</Text>
                  )}
                </View>
              ) : attribute === "coveragePeriod" ? (
                <Text>
                  {coveragePeriodText(coveragePeriod(map), t, "cell") ?? t("common:na")}
                </Text>
              ) : attribute === "datasetVersion" ? (
                <Text>{map.datasetVersion ?? t("reportGeneration:traceability:notReported")}</Text>
              ) : attribute === "datasetReleaseDate" ? (
                <Text>
                  {map.datasetReleaseDate
                    ? longFormatDateByLanguage(map.datasetReleaseDate, language)
                    : t("reportGeneration:traceability:notReported")}
                </Text>
              ) : (
                <Text>{map[attribute] ?? t("common:na")}</Text>
              )}
            </AppendixPageTableRow>
          ))}

          {/* The title never ends a page alone (see Considerations) */}
          <View style={styles.appendixPageBodyText}>
            {map.considerations ? (
              <Considerations
                considerations={map.considerations}
                title={
                  <Text style={styles.appendixPageSubtitleText}>
                    {t(`territorialAnalysis:mapsInfoModal:considerations`)}
                  </Text>
                }
              />
            ) : (
              <View wrap={false}>
                <Text style={styles.appendixPageSubtitleText}>
                  {t(`territorialAnalysis:mapsInfoModal:considerations`)}
                </Text>
                <Text>{t("common:na")}</Text>
              </View>
            )}
          </View>
        </View>
        <Footer t={t} runId={runId} />
      </Page>
    ));
