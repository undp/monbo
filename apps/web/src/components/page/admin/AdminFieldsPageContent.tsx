"use client";

import React, { useCallback, useContext, useEffect, useId, useState } from "react";
import { Alert, Box, CircularProgress, FormHelperText } from "@mui/material";
import { useTranslation } from "react-i18next";
import {
  addAdminBuiltinField,
  deleteAdminField,
  listAdminFields,
  reorderAdminFields,
  setAdminFieldEnabled,
  updateAdminField,
} from "@/api/adminFields";
import { AdminApiError } from "@/api/adminLayers";
import { listAdminReports } from "@/api/adminReports";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { AdminSessionContext } from "@/context/AdminSessionContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import type { AdminUploadFields, BuiltinUploadField, UploadField } from "@/interfaces/UploadField";
import type { AdminReports } from "@/interfaces/UploadReport";
import { AS_TEXT } from "@/utils/asText";
import { localizedText } from "@/utils/localizedText";
import { apiRefusalReason } from "./adminErrors";
import { adminLanguage } from "./adminLayerText";
import { AddFieldMenu } from "./AddFieldMenu";
import { AdminPageContainer } from "./AdminPageContainer";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";
import { canDelete, fieldLocks, moveField } from "./fieldRules";
import { FieldFormDialog } from "./FieldFormDialog";
import { FieldRow } from "./FieldRow";

const FIELD_KINDS = ["core", "builtin", "custom"] as const;

type Dialog = { field: UploadField | null } | null;

const REPORTS_PATH = "/admin/reports";

interface Props {
  reportId: string;
}

/**
 * One report's upload fields in order, with their switches, the arrows that move
 * them, a menu to add suggested fields or create one and a dialog to edit. The API is the source of truth: every
 * action waits for its answer.
 */
export const AdminFieldsPageContent: React.FC<Props> = ({ reportId }) => {
  const { t, i18n } = useTranslation();
  const legendId = useId();
  const language = adminLanguage(i18n.language);
  const { session, withToken } = useContext(AdminSessionContext);
  const { openSnackbar } = useContext(SnackbarContext);
  const [data, setData] = useState<AdminUploadFields | null>(null);
  const [reports, setReports] = useState<AdminReports | null>(null);
  const [missing, setMissing] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toDelete, setToDelete] = useState<UploadField | null>(null);

  const load = useCallback(
    () =>
      withToken((token) =>
        Promise.all([listAdminFields(token, reportId), listAdminReports(token)])
      )
        .then(([fields, allReports]) => {
          setData(fields);
          setReports(allReports);
        })
        .catch((e) => {
          if (e instanceof AdminApiError && e.status === 404) setMissing(true);
          else setLoadError(true);
        }),
    [withToken, reportId]
  );

  useEffect(() => {
    if (session) void load();
  }, [session, load]);

  const replace = useCallback((field: UploadField) => {
    setData(
      (current) =>
        current && {
          ...current,
          fields: current.fields.map((f) => (f.id === field.id ? field : f)),
        }
    );
  }, []);

  const failure = (errorKey: string, error: unknown) => {
    const reason = apiRefusalReason(error);
    openSnackbar({
      message: reason
        ? `${t(errorKey)} ${t("admin:layers:refused", { detail: reason, ...AS_TEXT })}`
        : t(errorKey),
      type: "error",
    });
  };

  const run = async (action: () => Promise<void>, errorKey: string) => {
    setBusy(true);
    try {
      await action();
    } catch (e) {
      failure(errorKey, e);
      // A stale order is refused with 400: show what the server has now.
      if (errorKey === "admin:fields:moveError" && e instanceof AdminApiError && e.status === 400) {
        await load();
      }
      // Deleted in another tab: the list still shows it.
      if (errorKey === "admin:fields:deleteError" && e instanceof AdminApiError && e.status === 404) {
        await load();
      }
      // Added or removed in another tab: the list is stale.
      if (errorKey === "admin:fields:addError" && e instanceof AdminApiError && (e.status === 400 || e.status === 404)) {
        await load();
      }
    } finally {
      setBusy(false);
    }
  };

  const nameOf = (field: UploadField) => localizedText(field.label, language);

  const move = async (index: number, delta: -1 | 1) => {
    if (!data) return;
    const ids = data.fields.map(({ id }) => id);
    const order = moveField(ids, index, delta);
    await run(async () => {
      const updated = await withToken((token) => reorderAdminFields(token, reportId, order));
      setData(updated);
    }, "admin:fields:moveError");
  };

  const toggleEnabled = (field: UploadField, enabled: boolean) =>
    run(async () => {
      const updated = await withToken((token) => setAdminFieldEnabled(token, reportId, field.id, enabled));
      if (field.id === "productionDate") await load();
      else replace(updated);
      openSnackbar({
        message: t(enabled ? "admin:fields:enabledDone" : "admin:fields:disabledDone", {
          name: nameOf(updated),
          ...AS_TEXT,
        }),
        type: "success",
      });
    }, "admin:fields:toggleError");

  const toggleFlag = (field: UploadField, flag: "required" | "inReport", value: boolean) =>
    run(async () => {
      const updated = await withToken((token) =>
        updateAdminField(token, reportId, field.id, { [flag]: value })
      );
      replace(updated);
      openSnackbar({
        message: t("admin:fields:updatedDone", { name: nameOf(updated), ...AS_TEXT }),
        type: "success",
      });
    }, "admin:fields:toggleError");

  const addBuiltin = (id: BuiltinUploadField["id"]) =>
    run(async () => {
      const updated = await withToken((token) => addAdminBuiltinField(token, reportId, id));
      setData(updated);
      const added = updated.fields.find((f) => f.id === id);
      openSnackbar({
        message: t("admin:fields:add:done", { name: added ? nameOf(added) : id, ...AS_TEXT }),
        type: "success",
      });
    }, "admin:fields:addError");

  const removing = toDelete?.kind === "builtin";

  const confirmDelete = async () => {
    const field = toDelete;
    if (!field) return;
    await run(async () => {
      const updated = await withToken((token) => deleteAdminField(token, reportId, field.id));
      setData(updated);
      openSnackbar({
        message: t(removing ? "admin:fields:remove:done" : "admin:fields:deletedDone", {
          name: nameOf(field),
          ...AS_TEXT,
        }),
        type: "success",
      });
    }, "admin:fields:deleteError");
    setToDelete(null);
  };

  const saved = (field: UploadField, created: boolean) => {
    setData(
      (current) =>
        current && {
          ...current,
          fields: created ? [...current.fields, field] : current.fields.map((f) => (f.id === field.id ? field : f)),
        }
    );
    setDialog(null);
    openSnackbar({
      message: t(created ? "admin:fields:createdDone" : "admin:fields:updatedDone", {
        name: nameOf(field),
        ...AS_TEXT,
      }),
      type: "success",
    });
  };

  const report = reports?.reports.find((r) => r.id === reportId);
  const reportNotFound = missing || (!!reports && !report);

  const readable = data?.readable ?? true;
  const editable = !!data && readable && data.errors.length === 0;
  const customCount = data?.fields.filter(({ kind }) => kind === "custom").length ?? 0;
  const capReached = !!data && customCount >= data.customFieldsMax;

  const title = report ? localizedText(report.name, language) : reportId;
  const back = { label: t("admin:fields:back"), path: REPORTS_PATH };

  if (reportNotFound) {
    return (
      <AdminPageContainer title={title} back={back}>
        <Alert severity="error">{t("admin:fields:notFound")}</Alert>
      </AdminPageContainer>
    );
  }

  return (
    <AdminPageContainer
      title={title}
      subtitle={t("admin:fields:subtitle")}
      back={back}
      actions={
        <AddFieldMenu
          available={data?.availableBuiltins ?? []}
          fields={data?.fields ?? []}
          capReached={capReached}
          customFieldsMax={data?.customFieldsMax ?? 0}
          disabled={!editable || busy}
          onAddBuiltin={(id) => void addBuiltin(id)}
          onCreate={() => setDialog({ field: null })}
        />
      }
    >
      <Alert severity="info">{t("admin:fields:openTabsNote")}</Alert>
      <Box component="p" id={legendId} sx={{ margin: 0, fontSize: 14, fontWeight: 600 }}>
        {t("admin:fields:legend:label")}
      </Box>
      <Box
        component="ul"
        aria-labelledby={legendId}
        sx={{ margin: 0, paddingLeft: 2.5, fontSize: 14, color: FLOW_COLORS.ink2 }}
      >
        {FIELD_KINDS.map((kind) => (
          <li key={kind}>{t(`admin:fields:legend:${kind}`)}</li>
        ))}
      </Box>
      {loadError && <Alert severity="error">{t("admin:fields:loadError")}</Alert>}
      {!data && !loadError && (
        <Box sx={{ display: "flex", justifyContent: "center", padding: 6 }}>
          <CircularProgress />
        </Box>
      )}
      {data && !editable && (
        <Alert severity="error">
          {t("admin:fields:invalid")}
          <Box component="ul" sx={{ margin: 0, paddingLeft: 2.5 }}>
            {data.errors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </Box>
        </Alert>
      )}
      {data && editable && capReached && (
        <FormHelperText sx={{ margin: 0, fontSize: 14 }}>
          {t("admin:fields:capReached", { max: data.customFieldsMax })}
        </FormHelperText>
      )}
      {data && (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
          {data.fields.map((field, index) => (
            <FieldRow
              key={field.id}
              field={field}
              index={index}
              count={data.fields.length}
              locks={fieldLocks(field, editable, data.fields, !!report?.builtin)}
              deletable={canDelete(field, !!report?.builtin)}
              busy={busy}
              onMove={(delta) => move(index, delta)}
              onToggleEnabled={(enabled) => toggleEnabled(field, enabled)}
              onToggleRequired={(value) => toggleFlag(field, "required", value)}
              onToggleInReport={(value) => toggleFlag(field, "inReport", value)}
              onEdit={() => setDialog({ field })}
              onDelete={() => setToDelete(field)}
            />
          ))}
        </Box>
      )}
      <ConfirmDeleteModal
        open={!!toDelete}
        title={t(removing ? "admin:fields:remove:title" : "admin:fields:delete:title", {
          name: toDelete ? nameOf(toDelete) : "",
          ...AS_TEXT,
        })}
        description={t(
          removing ? "admin:fields:remove:description" : "admin:fields:delete:description",
          { key: toDelete?.id ?? "", ...AS_TEXT }
        )}
        pending={busy}
        onCancel={() => setToDelete(null)}
        onConfirm={() => void confirmDelete()}
      />
      {dialog && (
        <FieldFormDialog
          reportId={reportId}
          field={dialog.field}
          fields={data?.fields ?? []}
          onClose={() => setDialog(null)}
          onSaved={saved}
        />
      )}
    </AdminPageContainer>
  );
};
