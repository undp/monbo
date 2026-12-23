"use client";

import React, { useCallback, useContext, useEffect, useId, useState } from "react";
import { Alert, Box, Button, CircularProgress, FormHelperText } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { AdminApiError } from "@/api/adminLayers";
import {
  deleteAdminReport,
  listAdminReports,
  setAdminReportEnabled,
} from "@/api/adminReports";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { AdminSessionContext } from "@/context/AdminSessionContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import type { AdminReport, AdminReports } from "@/interfaces/UploadReport";
import { AS_TEXT } from "@/utils/asText";
import { localizedPath } from "@/utils/languageChange";
import { localizedText } from "@/utils/localizedText";
import { apiRefusalReason } from "./adminErrors";
import { adminLanguage } from "./adminLayerText";
import { AdminPageContainer } from "./AdminPageContainer";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";
import { ReportCard } from "./ReportCard";
import { ReportFormDialog } from "./ReportFormDialog";

type Dialog = { report: AdminReport | null } | null;

/**
 * The session's country's report types: one card each, with its editor link,
 * publish switch and trash. The API is the source of truth: every action waits
 * for its answer.
 */
export const AdminReportsPageContent: React.FC = () => {
  const { t, i18n } = useTranslation();
  const language = adminLanguage(i18n.language);
  const router = useRouter();
  const capId = useId();
  const { session, withToken } = useContext(AdminSessionContext);
  const { openSnackbar } = useContext(SnackbarContext);
  const [data, setData] = useState<AdminReports | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [updating, setUpdating] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toDelete, setToDelete] = useState<AdminReport | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(
    () =>
      withToken(listAdminReports)
        .then((reports) => {
          setData(reports);
          setLoadError(false);
        })
        .catch(() => setLoadError(true)),
    [withToken]
  );

  useEffect(() => {
    if (session) void load();
  }, [session, load]);

  const nameOf = (report: AdminReport) => localizedText(report.name, language);

  const failure = (errorKey: string, error: unknown) => {
    const reason = apiRefusalReason(error);
    openSnackbar({
      message: reason
        ? `${t(errorKey)} ${t("admin:layers:refused", { detail: reason, ...AS_TEXT })}`
        : t(errorKey),
      type: "error",
    });
  };

  // Deleted in another tab: the list still shows it.
  const reloadIfMissing = async (error: unknown) => {
    if (error instanceof AdminApiError && error.status === 404) await load();
  };

  const publish = async (report: AdminReport, enabled: boolean) => {
    setUpdating(report.id);
    try {
      const updated = await withToken((token) =>
        setAdminReportEnabled(token, report.id, enabled)
      );
      setData(
        (current) =>
          current && {
            ...current,
            reports: current.reports.map((r) => (r.id === updated.id ? updated : r)),
          }
      );
      openSnackbar({
        message: t(enabled ? "admin:reports:publishedDone" : "admin:reports:unpublishedDone", {
          name: nameOf(updated),
          ...AS_TEXT,
        }),
        type: "success",
      });
    } catch (e) {
      failure("admin:reports:toggleError", e);
      await reloadIfMissing(e);
    } finally {
      setUpdating(null);
    }
  };

  const confirmDelete = async () => {
    const report = toDelete;
    if (!report) return;
    setDeleting(true);
    try {
      const updated = await withToken((token) => deleteAdminReport(token, report.id));
      setData(updated);
      openSnackbar({
        message: t("admin:reports:deletedDone", { name: nameOf(report), ...AS_TEXT }),
        type: "success",
      });
    } catch (e) {
      failure("admin:reports:deleteError", e);
      await reloadIfMissing(e);
    } finally {
      setDeleting(false);
      setToDelete(null);
    }
  };

  const saved = (report: AdminReport, created: boolean) => {
    setDialog(null);
    if (created) {
      router.push(localizedPath(`/admin/reports/${report.id}`, i18n.language));
      return;
    }
    setData(
      (current) =>
        current && {
          ...current,
          reports: current.reports.map((r) => (r.id === report.id ? report : r)),
        }
    );
    openSnackbar({
      message: t("admin:reports:updatedDone", { name: nameOf(report), ...AS_TEXT }),
      type: "success",
    });
  };

  const missing = () => {
    setDialog(null);
    openSnackbar({ message: t("admin:reports:missing"), type: "error" });
    void load();
  };

  const invalid = !!data && (!data.readable || data.errors.length > 0);
  const editable = !!data && !invalid;
  const capReached = !!data && data.reports.length >= data.reportsMax;
  const capReason = data
    ? t("admin:reports:capReached", { max: data.reportsMax, ...AS_TEXT })
    : "";

  return (
    <AdminPageContainer
      title={t("admin:reports:title")}
      subtitle={t("admin:reports:subtitle")}
      actions={
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          disabled={!editable || capReached}
          aria-describedby={editable && capReached ? capId : undefined}
          onClick={() => setDialog({ report: null })}
        >
          {t("admin:reports:new")}
        </Button>
      }
    >
      {loadError && <Alert severity="error">{t("admin:reports:loadError")}</Alert>}
      {!data && !loadError && (
        <Box sx={{ display: "flex", justifyContent: "center", padding: 6 }}>
          <CircularProgress />
        </Box>
      )}
      {invalid && (
        <Alert severity="error">
          {t("admin:reports:invalid")}
          <Box component="ul" sx={{ margin: 0, paddingLeft: 2.5 }}>
            {data.errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </Box>
        </Alert>
      )}
      {data && data.catalogueErrors.length > 0 && (
        <Alert severity="warning">
          {t("admin:reports:catalogueInvalid")}
          <Box component="ul" sx={{ margin: 0, paddingLeft: 2.5 }}>
            {data.catalogueErrors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </Box>
        </Alert>
      )}
      {editable && capReached && (
        <FormHelperText id={capId} sx={{ margin: 0 }}>
          {capReason}
        </FormHelperText>
      )}
      {data && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
          {data.reports.map((report) => (
            <ReportCard
              key={report.id}
              report={report}
              editable={editable}
              updating={updating === report.id || deleting}
              onPublish={(enabled) => void publish(report, enabled)}
              onEdit={() => setDialog({ report })}
              onDelete={() => setToDelete(report)}
            />
          ))}
          <Box component="p" sx={{ margin: 0, fontSize: 14, color: FLOW_COLORS.ink2 }}>
            {t("admin:reports:selectorNote")}
          </Box>
        </Box>
      )}
      {dialog && (
        <ReportFormDialog
          report={dialog.report}
          onClose={() => setDialog(null)}
          onSaved={saved}
          onMissing={missing}
        />
      )}
      <ConfirmDeleteModal
        open={!!toDelete}
        title={t("admin:reports:delete:title", {
          name: toDelete ? nameOf(toDelete) : "",
          ...AS_TEXT,
        })}
        description={t("admin:reports:delete:description", {
          id: toDelete?.id ?? "",
          ...AS_TEXT,
        })}
        pending={deleting}
        onCancel={() => setToDelete(null)}
        onConfirm={() => void confirmDelete()}
      />
    </AdminPageContainer>
  );
};
