import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { SnackbarContext } from "@/context/SnackbarContext";
import { DataContext, readFlowGeneration } from "@/context/DataContext";
import { FarmRow } from "@/interfaces/FarmRow";
import { useUploadFields } from "@/hooks/useUploadFields";
import { AS_TEXT } from "@/utils/asText";
import { NO_ROW_PROBLEMS } from "@/utils/rowProblems";
import {
  ExcelSource,
  GeoSource,
  UploadSource,
  attachExcel,
  detachExcel,
  isOnlyMissingData,
  isReadForCountry,
  newSourceKey,
  readExcelSource,
  readGeoFileWithExcel,
  readGeoSource,
  rereadSources,
  sourceErrors,
  sourceLabel,
  withoutRow,
} from "@/utils/uploadSources";

/**
 * The upload step's list of sources. It lives in the upload page, not in the step,
 * so it survives the loading screen: when /farms/parse rejects the upload, the user
 * gets the same list back to fix it. With `kept` (both stages' upload pages) the
 * list is the flow's, in its state, so it is still there when the user comes back
 * to add or remove polygons, from either stage.
 */
export const useUploadSources = (
  selectedCountry: string | null,
  { kept = false }: { kept?: boolean } = {}
) => {
  const [localSources, setLocalSources] = useState<UploadSource[]>([]);
  const { uploadSources, setUploadSources } =
    useContext(DataContext);
  const sources = kept ? uploadSources : localSources;
  const setSources = kept ? setUploadSources : setLocalSources;
  const [reading, setReading] = useState(0);
  const { openSnackbar } = useContext(SnackbarContext);
  const { t, i18n } = useTranslation();

  const { fields, loading: fieldsLoading } = useUploadFields();

  const context = { t, language: i18n.language, selectedCountry, fields };
  // The context as it is now, for a read that ends after a render changed it
  const contextRef = useRef(context);
  useEffect(() => {
    contextRef.current = context;
  });

  /** An error notice about what the page already shows next to it: it closes by itself. */
  const notifyShown = (message: string) =>
    openSnackbar({ message, type: "error", autoClose: true });

  /** One notice for a file listed with errors: how many, in which file. It closes
   * by itself: the list shows them. A geo file only missing its data waits for
   * its Excel, which the list offers. */
  const notifySummary = (source: UploadSource) => {
    const count = sourceErrors(source).length;
    if (count === 0 || isOnlyMissingData(source)) return;
    notifyShown(
      t("common:farmsUpload:errorSummary", {
        count,
        name: sourceLabel(source, t),
        interpolation: { escapeValue: false },
      })
    );
  };

  const replace = useCallback(
    (source: UploadSource) =>
      setSources((current) =>
        current.map((item) => (item.key === source.key ? source : item))
      ),
    [setSources]
  );

  /**
   * The source read against the country selected now. The user can change the
   * country while a file is being read: the source would be listed validated for
   * the old country, and the recheck on a country change (below) only sees the
   * listed sources. So a source read for another country is read again.
   */
  const settled = async (source: UploadSource, readFor: string | null) => {
    let current = source;
    let country = readFor;
    while (country !== contextRef.current.selectedCountry) {
      country = contextRef.current.selectedCountry;
      [current] = await rereadSources([current], contextRef.current);
    }
    return current;
  };

  /** Reads each file as a source and adds it, unless `keep` says no. Returns the
   * keys of the sources it listed and the sources it left out. */
  const addSources = async (
    files: File[],
    read: (file: File) => Promise<UploadSource>,
    keep: (source: UploadSource) => boolean = () => true
  ): Promise<{ added: string[]; leftOut: UploadSource[] }> => {
    const added: string[] = [];
    const leftOut: UploadSource[] = [];
    setReading((count) => count + files.length);
    const generation = readFlowGeneration();
    for (const file of files) {
      try {
        const source = await settled(await read(file), context.selectedCountry);
        // Started over meanwhile: the file belongs to the list that was cleared
        if (readFlowGeneration() !== generation) continue;
        if (keep(source)) {
          setSources((current) => [...current, source]);
          added.push(source.key);
          notifySummary(source);
        } else leftOut.push(source);
      } finally {
        setReading((count) => count - 1);
      }
    }
    return { added, leftOut };
  };

  /** Option 1. An Excel without coordinates isn't listed: it is returned, so the
   * step can offer it to option 3, and a short notice names it. */
  const addExcelFiles = async (files: File[]) => {
    const { added, leftOut } = await addSources(
      files,
      (file) => readExcelSource(file, context),
      (source) => !(source.kind === "excel" && source.withoutCoordinates)
    );
    const withoutCoordinates = leftOut.filter(
      (source): source is ExcelSource => source.kind === "excel"
    );
    withoutCoordinates.forEach(({ name }) =>
      notifyShown(t("common:farmsUpload:excelWithoutCoordinates", { name, ...AS_TEXT }))
    );
    return { added, withoutCoordinates: withoutCoordinates.map(({ file }) => file) };
  };

  /** Option 2 */
  const addGeoFiles = async (files: File[]) =>
    (await addSources(files, (file) => readGeoSource(file, context))).added;

  /** Option 3: the geo file and its Excel, joined by ID, as one source */
  const addGeoFileWithExcel = async (geoFile: File, excelFile: File) =>
    (
      await addSources([geoFile], (file) =>
        readGeoFileWithExcel(file, excelFile, context)
      )
    ).added;

  const attach = async (source: GeoSource, file: File) => {
    setReading((count) => count + 1);
    const generation = readFlowGeneration();
    try {
      const joined = await settled(
        await attachExcel(source, file, context),
        context.selectedCountry
      );
      if (readFlowGeneration() !== generation) return;
      replace(joined);
      notifySummary(joined);
    } finally {
      setReading((count) => count - 1);
    }
  };

  const detach = (source: GeoSource) => replace(detachExcel(source));

  // A file's farms are checked against the country selected when it is read
  // (`readFor`) and read with that country's upload fields (`readWith`). When the
  // user changes the country in the header, every listed file read for another
  // one is read again, so a file with farms in another country stops being
  // uploadable. The new country's fields arrive later: until then nothing is read
  // again, and `reading` keeps the list from being sent. A drawn farm is checked
  // again against the new fields' mandatory data. A source the user edits meanwhile (an Excel
  // detached, a manual farm saved) keeps its edit: a result only replaces the
  // very version that was read, and an edited file still read for another
  // country is read again on the next run.
  const rereading = useRef(new Set<string>());
  useEffect(() => {
    if (fieldsLoading) return;
    const stale = sources.filter(
      (source) =>
        !isReadForCountry(source, selectedCountry, fields) &&
        !rereading.current.has(source.key)
    );
    if (stale.length === 0) return;
    stale.forEach((source) => rereading.current.add(source.key));
    setReading((count) => count + 1);
    const done = () => {
      stale.forEach((source) => rereading.current.delete(source.key));
      setReading((count) => count - 1);
    };
    rereadSources(stale, { t, language: i18n.language, selectedCountry, fields })
      .then((reread) => {
        done();
        setSources((current) =>
          current.map((item) => {
            const index = stale.indexOf(item);
            return index === -1 ? item : reread[index];
          })
        );
        // The new reading notifies nothing: the file's block and the footer show it
      })
      .catch((error) => {
        console.error(error);
        done();
      });
  }, [
    sources,
    setSources,
    selectedCountry,
    fields,
    fieldsLoading,
    t,
    i18n.language,
  ]);

  const remove = (source: UploadSource) =>
    setSources((current) => current.filter((item) => item.key !== source.key));

  const removeAll = () => setSources([]);

  /** Deletes one farm of the list; a source left without farms leaves it. */
  const removeRow = (source: UploadSource, index: number) =>
    setSources((current) =>
      current.flatMap((item) => {
        if (item.key !== source.key) return [item];
        const left = withoutRow(item, index);
        return left ? [left] : [];
      })
    );

  /** Adds a manual farm, or replaces the one being edited. */
  const saveManual = (row: FarmRow, key?: string) =>
    setSources((current) =>
      key
        ? current.map((item) =>
            item.key === key && item.kind === "manual"
              ? { ...item, row, readWith: fields, problems: NO_ROW_PROBLEMS }
              : item
          )
        : [
            ...current,
            {
              kind: "manual",
              key: newSourceKey(),
              row,
              readWith: fields,
              problems: NO_ROW_PROBLEMS,
            },
          ]
    );

  return {
    sources,
    // Also while a file is still to be read again for the selected country, and
    // while that country's fields load
    reading:
      reading > 0 ||
      sources.some(
        (source) =>
          !isReadForCountry(source, selectedCountry, fields, fieldsLoading) ||
          (fieldsLoading && source.kind !== "manual")
      ),
    addExcelFiles,
    addGeoFiles,
    addGeoFileWithExcel,
    attach,
    detach,
    remove,
    removeAll,
    removeRow,
    saveManual,
  };
};

export type UploadSourcesState = ReturnType<typeof useUploadSources>;
