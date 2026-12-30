import type { TFunction } from "i18next";
import { sum } from "lodash";
import { GeoImportRequestError, importGeoFile } from "@/api/farms";
import { FarmRow } from "@/interfaces/FarmRow";
import { FarmData, FarmOrigin, ImportedFile } from "@/interfaces/Farm";
import type { CountryFile } from "@/utils/countryFiles";
import {
  COORDINATE_COLUMNS,
  EmptyExcelError,
  EmptyFirstSheetError,
  loadExcelFileFarmsData,
  type LoadExcelFileOptions,
  type LoadExcelFileReturn,
} from "@/utils/excel";
import type { UploadField } from "@/interfaces/UploadField";
import {
  fieldLabel,
  manualRowMissing,
} from "@/components/page/uploadData/manualFarm/ManualFarmModalForm";
import {
  AS_TEXT,
  MissingAttributes,
  featureLabel,
  geoFeaturesToFarmRows,
  geoIssueText,
  isGeoFile,
  normalizeFarmId,
} from "@/utils/geoFile";
import { geoAttributeColumns, geoColumnName } from "@/utils/geoAttributes";
import { joinRowsWithGeoFeatures } from "@/utils/geoFileJoin";
import {
  NO_ROW_PROBLEMS,
  RowProblems,
  problemMessages,
} from "@/utils/rowProblems";

// The upload step builds one list of farms from several sources: Excel files, geo
// files (each one with or without an Excel joined to it by ID) and farms added
// manually. Each source keeps its rows and the reasons it can't be uploaded; the
// step sends every source's rows together.

interface SourceBase {
  /** Unique within the list */
  key: string;
}

export interface ExcelSource extends SourceBase {
  kind: "excel";
  /** Positions in `rows` the user deleted from the list. Reading the same file
   * again gives the same rows in the same order, so they survive a country
   * change. */
  removedRows: number[];
  name: string;
  /** Kept to read it again when the selected country changes */
  file: File;
  /** The country the file's farms were checked against: the one selected when it
   * was read. The step reads the file again when it isn't the selected one. */
  readFor: string | null;
  /** The upload fields the file was read with (null: none loaded). The step reads
   * it again when they aren't the selected country's. */
  readWith: UploadField[] | null;
  rows: FarmRow[];
  /** The whole file's problems; each row's are in `rowProblems` */
  errorMessages: string[];
  /** The part of `errorMessages` that is a required column the file lacks */
  missingColumnErrors: string[];
  /** What is wrong with each of `rows`, in the same order */
  rowProblems: RowProblems[];
  /** No row has coordinates: the step offers it to option 3 and never lists it */
  withoutCoordinates: boolean;
  /** The message for an ID repeated in `rows`, given the positions of the rows */
  repeatedIdText: (id: string, indexes: number[]) => string;
  /** What the user is told when the file is added, without blocking it */
  notices: string[];
}

export interface GeoSource extends SourceBase {
  kind: "geo";
  /** Positions the user deleted, in the Excel's rows when one is joined, else in
   * the attribute rows. Attaching or detaching the Excel changes the rows, so it
   * clears them. */
  removedRows: number[];
  name: string;
  file: File;
  readFor: string | null;
  readWith: UploadField[] | null;
  /** The features as /farms/import read them; null when the file was rejected */
  geoFile: ImportedFile | null;
  /** Without an Excel, the farms read from the features' attributes */
  attributeRows: FarmRow[];
  /** The API's rejection of the whole file; each feature's problems are in
   * `attributeProblems` */
  attributeErrors: string[];
  /** What is wrong with each of `attributeRows`, in the same order */
  attributeProblems: RowProblems[];
  /** The message for an ID repeated in `attributeRows`, given the positions */
  repeatedIdText: (id: string, indexes: number[]) => string;
  /** An Excel joined by ID: then the farms' data comes from it */
  excel: {
    name: string;
    file: File;
    rows: FarmRow[];
    errorMessages: string[];
    /** The part of `errorMessages` that is a required column the file lacks */
    missingColumnErrors: string[];
    unmatchedIds: number;
    notices: string[];
  } | null;
}

export interface ManualSource extends SourceBase {
  kind: "manual";
  row: FarmRow;
  /** The upload fields the farm was last checked with; null when they failed to load */
  readWith: UploadField[] | null;
  /** The mandatory data of those fields the farm lacks: one problem per field */
  problems: RowProblems;
}

export type UploadSource = ExcelSource | GeoSource | ManualSource;

interface ReadContext {
  t: TFunction<"translation", undefined>;
  language: string;
  selectedCountry: string | null;
  /** The selected country's upload fields; null while they load or if they failed */
  fields: UploadField[] | null;
}

let lastKey = 0;
export const newSourceKey = () => `source-${++lastKey}`;

const unreadableReason = (error: unknown, t: ReadContext["t"]): string => {
  if (error instanceof EmptyExcelError) return t("common:parseFileError:emptyFile");
  if (error instanceof EmptyFirstSheetError)
    return t("common:parseFileError:emptyFirstSheet");
  return t("common:parseFileError:unreadableFile");
};

/** The Excel's farms, or the reason it can't be read as its only problem. */
const loadExcel = async (
  file: File,
  { t, language, selectedCountry, fields }: ReadContext,
  options: Pick<LoadExcelFileOptions, "variant" | "ignoredColumns">
): Promise<LoadExcelFileReturn & { readErrors: string[] }> => {
  try {
    const loaded = await loadExcelFileFarmsData(file, t, language, selectedCountry, {
      fields,
      ...options,
    });
    return { ...loaded, readErrors: [] };
  } catch (error) {
    console.error(error);
    return {
      data: [],
      errorMessages: [],
      fileErrors: [],
      rowProblems: [],
      rowsWithCoordinates: 0,
      rowNumbers: [],
      notices: [],
      readErrors: [unreadableReason(error, t)],
    };
  }
};

/** The Excel template's farms, with their coordinates in a cell. An Excel without
 * any coordinates is meant to be joined to a geo file (option 3, which the step
 * offers): name it instead of listing a missing coordinate for every row. */
export const readExcelSource = async (
  file: File,
  context: ReadContext
): Promise<ExcelSource> => {
  const { t, selectedCountry, fields } = context;
  const { data, rowProblems, fileErrors, readErrors, rowNumbers, notices } =
    await loadExcel(file, context, { variant: "coordinates" });
  const hasNoCoordinates =
    data.length > 0 && data.every((row) => !row.farmCoordinates);
  return {
    kind: "excel",
    key: newSourceKey(),
    removedRows: [],
    name: file.name,
    file,
    readFor: selectedCountry,
    readWith: fields,
    rows: data,
    errorMessages: hasNoCoordinates
      ? [t("common:farmsUpload:excelWithoutCoordinates", { name: file.name, ...AS_TEXT })]
      : [...readErrors, ...fileErrors],
    missingColumnErrors: hasNoCoordinates ? [] : fileErrors,
    rowProblems: hasNoCoordinates ? data.map(() => NO_ROW_PROBLEMS) : rowProblems,
    withoutCoordinates: hasNoCoordinates,
    repeatedIdText: (id, indexes) =>
      t("common:farmsUpload:repeatedIdInExcel", {
        id,
        rows: indexes.map((index) => rowNumbers[index]).join(", "),
        ...AS_TEXT,
      }),
    notices,
  };
};

const repeatedGeoIdText =
  (t: TFunction<"translation", undefined>) => (id: string, indexes: number[]) =>
    t("common:farmsUpload:repeatedIdInGeoFile", {
      id,
      features: indexes.map((index) => index + 1).join(", "),
      ...AS_TEXT,
    });

/** A geo file's farms, from its features' attributes. */
export const readGeoSource = async (
  file: File,
  { t, language, selectedCountry, fields }: ReadContext
): Promise<GeoSource> => {
  const source: GeoSource = {
    kind: "geo",
    key: newSourceKey(),
    removedRows: [],
    name: file.name,
    file,
    readFor: selectedCountry,
    readWith: fields,
    geoFile: null,
    attributeRows: [],
    attributeErrors: [],
    attributeProblems: [],
    repeatedIdText: repeatedGeoIdText(t),
    excel: null,
  };
  try {
    source.geoFile = await importGeoFile(file);
  } catch (error) {
    console.error(error);
    source.attributeErrors = [
      error instanceof GeoImportRequestError
        ? geoIssueText(t, error.issue)
        : t("common:farmsUpload:geoFileRequestFailed"),
    ];
    return source;
  }
  return withAttributeRows(source, { t, language, selectedCountry, fields });
};

/** The source's farms read from its features' attributes, against the context's
 * selected country. */
const withAttributeRows = (
  source: GeoSource,
  { t, language, selectedCountry, fields }: ReadContext
): GeoSource => {
  if (!source.geoFile) return source;
  const { rows, rowProblems } = geoFeaturesToFarmRows(
    source.geoFile,
    t,
    language,
    selectedCountry,
    fields
  );
  return {
    ...source,
    readFor: selectedCountry,
    readWith: fields,
    repeatedIdText: repeatedGeoIdText(t),
    attributeRows: rows,
    attributeErrors: [],
    attributeProblems: rowProblems,
  };
};

/** The source as a file dropped on the step: an Excel or a geo file. */
export const readFileSource = (file: File, context: ReadContext) =>
  isGeoFile(file) ? readGeoSource(file, context) : readExcelSource(file, context);

/** A geo source with the production Excel joined to its features by ID. An Excel
 * with coordinates is rejected: it wouldn't be clear whether the farms are placed
 * by the geo file or by the Excel. */
export const attachExcel = async (
  source: GeoSource,
  file: File,
  context: ReadContext
): Promise<GeoSource> => {
  if (!source.geoFile) return source;
  const { t, language, selectedCountry, fields } = context;
  const {
    data,
    errorMessages,
    fileErrors,
    readErrors,
    rowsWithCoordinates,
    rowNumbers,
    notices,
  } = await loadExcel(file, context, {
    variant: "geo",
    ignoredColumns: COORDINATE_COLUMNS,
  });
  const rejection =
    rowsWithCoordinates > 0
      ? [
          t("common:farmsUpload:excelWithCoordinates", {
            count: rowsWithCoordinates,
          }),
        ]
      : [...readErrors, ...errorMessages];
  if (rejection.length > 0) {
    return {
      ...source,
      readFor: selectedCountry,
      readWith: fields,
      removedRows: [],
      excel: {
        name: file.name,
        file,
        rows: [],
        errorMessages: rejection,
        missingColumnErrors: rowsWithCoordinates > 0 ? [] : fileErrors,
        unmatchedIds: 0,
        notices,
      },
    };
  }
  const joined = joinRowsWithGeoFeatures({
    rows: data,
    rowNumbers,
    geoFile: source.geoFile,
    t,
    language,
    selectedCountry,
  });
  return {
    ...source,
    readFor: selectedCountry,
    readWith: fields,
    removedRows: [],
    excel: {
      name: file.name,
      file,
      rows: joined.rows,
      errorMessages: joined.errorMessages,
      missingColumnErrors: [],
      unmatchedIds: joined.unmatchedIds,
      notices,
    },
  };
};

/** Option 3: a geo file and its production Excel, as one source. */
export const readGeoFileWithExcel = async (
  geoFile: File,
  excelFile: File,
  context: ReadContext
): Promise<GeoSource> => {
  const source = await readGeoSource(geoFile, context);
  return source.geoFile ? attachExcel(source, excelFile, context) : source;
};

export const detachExcel = (source: GeoSource): GeoSource => ({
  ...source,
  removedRows: [],
  excel: null,
});

/** A drawn farm checked against the context's fields with the manual form's own
 * rules, without changing its data. */
const checkManualSource = (
  source: ManualSource,
  context: ReadContext
): ManualSource => {
  const missing = manualRowMissing(source.row, context.fields, context.language);
  return {
    ...source,
    readWith: context.fields,
    problems: {
      otherCountry: null,
      missing,
      errors: missing.map((name) =>
        context.t("common:farmsUpload:manualFieldMissing", {
          field: fieldLabel(name, context.fields, context.t, context.language),
          ...AS_TEXT,
        })
      ),
    },
  };
};

/**
 * The sources read again against the context's selected country and fields,
 * keeping their keys and the rows the user deleted: a file whose farms are in
 * another country stops being uploadable when the user changes the country after
 * dropping it. A drawn farm is checked again against the fields' mandatory data,
 * not against the country. Files the API rejected stay as they are; a geo file
 * isn't sent to the API again, its features are kept.
 */
export const rereadSources = (
  sources: UploadSource[],
  context: ReadContext
): Promise<UploadSource[]> =>
  Promise.all(
    sources.map(async (source): Promise<UploadSource> => {
      switch (source.kind) {
        case "manual":
          return checkManualSource(source, context);
        case "excel":
          return {
            ...(await readExcelSource(source.file, context)),
            key: source.key,
            removedRows: source.removedRows,
          };
        case "geo": {
          // A rejected file stays rejected whatever the country
          if (!source.geoFile)
            return {
              ...source,
              readFor: context.selectedCountry,
              readWith: context.fields,
            };
          const fromAttributes = withAttributeRows(source, context);
          if (!source.excel) return fromAttributes;
          // The same Excel again: its rows, and so the deleted ones, are the same
          return {
            ...(await attachExcel(fromAttributes, source.excel.file, context)),
            removedRows: source.removedRows,
          };
        }
      }
    })
  );

/** Every farm the source read, including the ones the user deleted. */
const readRows = (source: UploadSource): FarmRow[] => {
  switch (source.kind) {
    case "excel":
      return source.rows;
    case "geo":
      return source.excel ? source.excel.rows : source.attributeRows;
    case "manual":
      return [source.row];
  }
};

/** A farm of the list, with its position among the rows its source read: what
 * deleting it from the list removes. */
export interface ListedRow {
  row: FarmRow;
  index: number;
}

/** The source's farms left in the list, with their positions. */
export const sourceListedRows = (source: UploadSource): ListedRow[] => {
  const removed = source.kind === "manual" ? [] : source.removedRows;
  return readRows(source)
    .map((row, index) => ({ row, index }))
    .filter(({ index }) => !removed.includes(index));
};

interface RepeatedId {
  message: string;
  /** Positions among the rows the source read */
  indexes: number[];
}

/** The IDs that more than one listed row of an Excel, or of a geo file without
 * Excel, has. Over the listed rows, so removing one recomputes them. */
const repeatedIds = (source: UploadSource): RepeatedId[] => {
  if (source.kind === "manual" || (source.kind === "geo" && source.excel))
    return [];
  const byId = new Map<string, number[]>();
  sourceListedRows(source).forEach(({ row, index }) => {
    const id = normalizeFarmId(row.id);
    if (id) byId.set(id, [...(byId.get(id) ?? []), index]);
  });
  return [...byId]
    .filter(([, indexes]) => indexes.length > 1)
    .map(([id, indexes]) => ({
      indexes,
      message: source.repeatedIdText(id, indexes),
    }));
};

/** How the table marks a listed row: its problems and the notice's tone for them. */
export interface RowMark {
  messages: string[];
  tone: "warn" | "bad";
}

/** The mark of the source's row at `index` (its position among the rows the source
 * read); null when it has no problems of its own. The rows of an Excel joined to a geo
 * file have none: the joined Excel's problems are the file's. */
export const rowMark = (source: UploadSource, index: number): RowMark | null => {
  const repeated = repeatedIds(source)
    .filter(({ indexes }) => indexes.includes(index))
    .map(({ message }) => message);
  const problems =
    source.kind === "excel"
      ? source.rowProblems[index]
      : source.kind === "geo" && !source.excel
        ? source.attributeProblems[index]
        : source.kind === "manual"
          ? source.problems
          : undefined;
  const messages = [...(problems ? problemMessages([problems]) : []), ...repeated];
  if (messages.length === 0) return null;
  const missingOnly =
    problems !== undefined &&
    repeated.length === 0 &&
    !problems.otherCountry &&
    problems.errors.length === problems.missing.length;
  return { messages, tone: missingOnly ? "warn" : "bad" };
};

/** Every farm of the source left in the list, whether or not the source can be
 * uploaded: `uploadSummary` and `rowCounts` keep the uploadable ones. */
export const sourceRows = (source: UploadSource): FarmRow[] =>
  sourceListedRows(source).map(({ row }) => row);

/**
 * The source without the farm at `index`, or null when it has no farm left (a
 * manual farm, or a file's last row): then the source leaves the list.
 */
export const withoutRow = (
  source: UploadSource,
  index: number
): UploadSource | null => {
  if (source.kind === "manual") return null;
  const removedRows = source.removedRows.includes(index)
    ? source.removedRows
    : [...source.removedRows, index];
  const left = { ...source, removedRows };
  return sourceListedRows(left).length > 0 ? left : null;
};

/**
 * The list without the row a loaded farm came from, found by its position: the farms are
 * the listed rows in list order. Null when the list and the farms don't line up (the
 * row's own ID, when it has one, must be the farm's). A farm without an ID in its file
 * gets one from the API, so the position decides and the ID only checks.
 */
export const withoutFarmRow = (
  sources: UploadSource[],
  farms: FarmData[],
  farmId: string
): UploadSource[] | null => {
  const listed = sources.flatMap((source) =>
    sourceListedRows(source).map(({ row, index }) => ({ source, row, index }))
  );
  if (listed.length !== farms.length) return null;
  const target = listed[farms.findIndex(({ id }) => id === farmId)];
  if (!target) return null;
  const rowId = normalizeFarmId(target.row.id);
  if (rowId !== null && rowId !== farmId) return null;
  return sources.flatMap((item) => {
    if (item.key !== target.source.key) return [item];
    const left = withoutRow(item, target.index);
    return left ? [left] : [];
  });
};

/** How the farms of the source reached the upload, as /farms/parse echoes it. */
export const sourceOrigin = (source: UploadSource): FarmOrigin => {
  switch (source.kind) {
    case "excel":
      return { method: "excel", fileName: source.name };
    case "geo":
      return {
        method: source.excel ? "geoFileWithExcel" : "geoFile",
        fileName: source.name,
      };
    case "manual":
      return { method: "manual", fileName: null };
  }
};

/** How many features a missing-data notice names; with more, it only counts them. */
const MAX_NAMED_FEATURES = 3;

/** The problems of the rows left in the list. */
const listedProblems = (removedRows: number[], problems: RowProblems[]) =>
  problems.filter((_, index) => !removedRows.includes(index));

/** What the geo file's features still in the list miss, and which ones. */
export const sourceMissing = (
  source: GeoSource
): MissingAttributes & { indexes: number[] } => {
  const listed = listedProblems(source.removedRows, source.attributeProblems);
  return {
    indexes: source.attributeProblems.flatMap(({ missing }, index) =>
      missing.length > 0 && !source.removedRows.includes(index) ? [index] : []
    ),
    attributes: geoAttributeColumns(source.readWith)
      .map(({ column }) => column)
      .filter((column) => listed.some(({ missing }) => missing.includes(column))),
    features: listed.filter(({ missing }) => missing.length > 0).length,
  };
};

/** Why the source can't be uploaded, if it can't. */
export const sourceErrors = (source: UploadSource): string[] => {
  const repeated = repeatedIds(source).map(({ message }) => message);
  switch (source.kind) {
    case "excel":
      return [
        ...source.errorMessages,
        ...problemMessages(listedProblems(source.removedRows, source.rowProblems)),
        ...repeated,
      ];
    case "geo":
      return source.excel
        ? source.excel.errorMessages
        : [
            ...source.attributeErrors,
            ...problemMessages(
              listedProblems(source.removedRows, source.attributeProblems)
            ),
            ...repeated,
          ];
    case "manual":
      return problemMessages([source.problems]);
  }
};

/** What the user is told, without blocking it, when the source's file is added. */
export const sourceNotices = (source: UploadSource): string[] => {
  switch (source.kind) {
    case "excel":
      return source.notices;
    case "geo":
      return source.excel?.notices ?? [];
    case "manual":
      return [];
  }
};

/** A geo file read by the API: an Excel can be joined to it. */
export const canAttachExcel = (source: UploadSource): source is GeoSource =>
  source.kind === "geo" && source.geoFile !== null;

/** Whether the source's farms were checked against the selected country and its
 * upload fields. A drawn farm has no country: only its fields count. While the
 * fields load, nothing can be read with them yet, so a file's country is all that
 * counts and a drawn farm keeps its last check. `fields` must be the same array
 * the source was read with: the context keeps one per response. */
export const isReadForCountry = (
  source: UploadSource,
  selectedCountry: string | null,
  fields: UploadField[] | null,
  fieldsLoading = false
) =>
  source.kind === "manual" ? fieldsLoading || source.readWith === fields :
  source.readFor === selectedCountry &&
      (fieldsLoading || source.readWith === fields);

export const isUploadable = (source: UploadSource) =>
  sourceErrors(source).length === 0 && sourceRows(source).length > 0;

/** One problem of a source, for its errors panel: the text, and the template that
 * fixes it when it is a required column the file lacks. */
export interface ProblemLine {
  text: string;
  template: CountryFile | null;
}

/** The source's problems, one line each, in `sourceErrors`' order: the file's own
 * first, then its rows' in order. */
export const sourceProblemLines = (source: UploadSource): ProblemLine[] => {
  const missingColumns =
    source.kind === "excel"
      ? source.missingColumnErrors
      : source.kind === "geo"
        ? (source.excel?.missingColumnErrors ?? [])
        : [];
  const template: CountryFile = source.kind === "excel" ? "template" : "templateGeo";
  return sourceErrors(source).map((text) => ({
    text,
    template: missingColumns.includes(text) ? template : null,
  }));
};

/** A listed row's state: valid, with a problem of its own, or left out because its
 * file can't be uploaded (a file with any error uploads none of its farms). */
export type RowState = "valid" | "error" | "excluded";

export const rowState = (source: UploadSource, index: number): RowState =>
  rowMark(source, index) ? "error" : isUploadable(source) ? "valid" : "excluded";

/** The farms the sources list, and those of the sources that can be uploaded. */
export const rowCounts = (sources: UploadSource[]) => ({
  listed: sum(sources.map((source) => sourceRows(source).length)),
  valid: sum(sources.filter(isUploadable).map((source) => sourceRows(source).length)),
});

/** How the source is named in messages: its file, or the manual farm's ID. */
export const sourceLabel = (
  source: UploadSource,
  t: TFunction<"translation", undefined>
): string => {
  if (source.kind !== "manual") return source.name;
  const id = normalizeFarmId(source.row.id);
  return id
    ? t("common:farmsUpload:manualFarmWithId", { id, ...AS_TEXT })
    : t("common:farmsUpload:manualFarm");
};

/** A geo file whose attributes lack the farms' data, and no Excel joined yet. */
export const isMissingData = (source: UploadSource): boolean =>
  source.kind === "geo" &&
  source.geoFile !== null &&
  !source.excel &&
  sourceMissing(source).features > 0;

/** A geo file whose only problem is the farms' missing data: nothing else blocks
 * it, so attaching its Excel fixes it. */
export const isOnlyMissingData = (source: UploadSource): boolean =>
  source.kind === "geo" &&
  isMissingData(source) &&
  source.attributeErrors.length === 0 &&
  repeatedIds(source).length === 0 &&
  listedProblems(source.removedRows, source.attributeProblems).every(
    ({ otherCountry, errors, missing }) =>
      !otherCountry && errors.length === missing.length
  );

/**
 * The source's problem, saying what to do about it: what a geo file misses and
 * how to bring it, IDs that don't match and the rule they follow, or else the
 * first error. Null when the source can be uploaded.
 */
export const sourceProblem = (
  source: UploadSource,
  t: TFunction<"translation", undefined>,
  language: string
): string | null => {
  const errors = sourceErrors(source);
  if (errors.length === 0) return null;
  if (source.kind === "geo" && isMissingData(source)) {
    const { attributes, features, indexes } = sourceMissing(source);
    const fields = attributes
      .map((column) => geoColumnName(column, source.readWith, t, language).toLowerCase())
      .join(", ");
    if (source.geoFile && features <= MAX_NAMED_FEATURES) {
      const geoFile = source.geoFile;
      return t("common:farmsUpload:problems:missingDataNamed", {
        fields,
        count: features,
        features: indexes
          .map((index) =>
            featureLabel(t, geoFile.features[index], source.attributeRows[index].id ?? null)
          )
          .join("; "),
        ...AS_TEXT,
      });
    }
    return t("common:farmsUpload:problems:missingData", {
      fields,
      count: features,
      ...AS_TEXT,
    });
  }
  if (source.kind === "geo" && source.excel && source.excel.unmatchedIds > 0) {
    return t("common:farmsUpload:problems:unmatchedIds", {
      count: source.excel.unmatchedIds,
    });
  }
  return errors[0];
};

export interface UploadSummary {
  farms: number;
  polygons: number;
  points: number;
  sourcesWithProblems: number;
}

/** What the upload will send: the uploadable sources' farms by kind. */
export const uploadSummary = (sources: UploadSource[]): UploadSummary => {
  const rows = sources.filter(isUploadable).flatMap(sourceRows);
  const points = rows.filter((row) => row.geometryType === "Point").length;
  return {
    farms: rows.length,
    polygons: rows.length - points,
    points,
    sourcesWithProblems: sources.filter((source) => sourceErrors(source).length > 0)
      .length,
  };
};

/** "10 fincas: 9 polígonos y 1 punto · 1 fuente con problemas" */
export const uploadSummaryText = (
  summary: UploadSummary,
  t: TFunction<"translation", undefined>
): string => {
  const kinds = [
    summary.polygons > 0 &&
      t("common:farmsUpload:summary:polygons", { count: summary.polygons }),
    summary.points > 0 &&
      t("common:farmsUpload:summary:points", { count: summary.points }),
  ].filter(Boolean);
  const farms = t("common:farmsUpload:farmCount", { count: summary.farms });
  const parts = [
    kinds.length > 0
      ? `${farms}: ${kinds.join(` ${t("common:farmsUpload:summary:and")} `)}`
      : farms,
  ];
  if (summary.sourcesWithProblems > 0)
    parts.push(
      t("common:farmsUpload:summary:sourcesWithProblems", {
        count: summary.sourcesWithProblems,
      })
    );
  return parts.join(" · ");
};

interface UploadResult {
  rows: FarmRow[];
  errorMessages: string[];
}

/**
 * Every uploadable source's rows, in list order, as one upload. A source that
 * can't be uploaded, or an ID in more than one source, is an error naming the
 * sources. An ID repeated inside a file is already an error of that file;
 * /farms/parse keeps its own check of it as a backstop.
 */
export const collectUpload = (
  sources: UploadSource[],
  t: TFunction<"translation", undefined>
): UploadResult => {
  const errorMessages: string[] = [];
  sources.forEach((source) =>
    sourceErrors(source).forEach((message) =>
      errorMessages.push(`${sourceLabel(source, t)}: ${message}`)
    )
  );

  // By source, not by name: the same file can be dropped twice
  const sourcesById = new Map<string, Map<string, string>>();
  sources.forEach((source) =>
    sourceRows(source).forEach((row) => {
      const id = normalizeFarmId(row.id);
      if (!id) return;
      const inSources = sourcesById.get(id) ?? new Map<string, string>();
      inSources.set(source.key, sourceLabel(source, t));
      sourcesById.set(id, inSources);
    })
  );
  sourcesById.forEach((inSources, id) => {
    if (inSources.size > 1)
      errorMessages.push(
        t("common:farmsUpload:duplicateIdAcrossSources", {
          id,
          sources: [...inSources.values()].join(", "),
          ...AS_TEXT,
        })
      );
  });

  if (errorMessages.length > 0) return { rows: [], errorMessages };
  return {
    rows: sources.flatMap((source) => {
      const origin = sourceOrigin(source);
      return sourceRows(source).map((row) => ({ ...row, origin }));
    }),
    errorMessages: [],
  };
};
