"use client";

import React, { useCallback, useContext, useEffect, useId, useState } from "react";
import { Alert, Box, Button, CircularProgress, FormHelperText } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { useTranslation } from "react-i18next";
import {
  deleteAdminField,
  listAdminFields,
  reorderAdminFields,
  setAdminFieldEnabled,
  updateAdminField,
} from "@/api/adminFields";
import { AdminApiError } from "@/api/adminLayers";
import { FLOW_COLORS } from "@/components/page/flow/flowStyles";
import { AdminSessionContext } from "@/context/AdminSessionContext";
import { SnackbarContext } from "@/context/SnackbarContext";
import type { AdminUploadFields, UploadField } from "@/interfaces/UploadField";
import { AS_TEXT } from "@/utils/asText";
import { localizedText } from "@/utils/localizedText";
import { apiRefusalReason } from "./adminErrors";
import { adminLanguage } from "./adminLayerText";
import { AdminPageContainer } from "./AdminPageContainer";
import { ConfirmDeleteModal } from "./ConfirmDeleteModal";
import { fieldLocks, moveField } from "./fieldRules";
import { FieldFormDialog } from "./FieldFormDialog";
import { FieldRow } from "./FieldRow";

const FIELD_KINDS = ["core", "builtin", "custom"] as const;

type Dialog = { field: UploadField | null } | null;

/**
 * The session's country's upload fields in order, with their switches, the arrows
 * that move them and a dialog to create and edit. The API is the source of truth:
 * every action waits for its answer.
 */
export const AdminFieldsPageContent: React.FC = () => {
  const { t, i18n } = useTranslation();
  const legendId = useId();
  const language = adminLanguage(i18n.language);
  const { session, withToken } = useContext(AdminSessionContext);
  const { openSnackbar } = useContext(SnackbarContext);
  const [data, setData] = useState<AdminUploadFields | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toDelete, setToDelete] = useState<UploadField | null>(null);

  const load = useCallback(
    () =>
      withToken(listAdminFields)
        .then(setData)
        .catch(() => setLoadError(true)),
    [withToken]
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
      const updated = await withToken((token) => reorderAdminFields(token, order));
      setData(updated);
    }, "admin:fields:moveError");
  };

  const toggleEnabled = (field: UploadField, enabled: boolean) =>
    run(async () => {
      const updated = await withToken((token) => setAdminFieldEnabled(token, field.id, enabled));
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

  const toggleFlag = (field: UploadField, flag: "required" | "inReport" | "eudr", value: boolean) =>
    run(async () => {
      const updated = await withToken((token) =>
        updateAdminField(token, field.id, { [flag]: value })
      );
      replace(updated);
      openSnackbar({
        message: t("admin:fields:updatedDone", { name: nameOf(updated), ...AS_TEXT }),
        type: "success",
      });
    }, "admin:fields:toggleError");

  const confirmDelete = async () => {
    const field = toDelete;
    if (!field) return;
    await run(async () => {
      const updated = await withToken((token) => deleteAdminField(token, field.id));
      setData(updated);
      openSnackbar({
        message: t("admin:fields:deletedDone", { name: nameOf(field), ...AS_TEXT }),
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

  const readable = data?.readable ?? true;
  const editable = !!data && readable && data.errors.length === 0;
  const customCount = data?.fields.filter(({ kind }) => kind === "custom").length ?? 0;
  const capReached = !!data && customCount >= data.customFieldsMax;

  return (
    <AdminPageContainer
      title={t("admin:fields:title")}
      subtitle={t("admin:fields:subtitle")}
      actions={
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          disabled={!editable || capReached || busy}
          onClick={() => setDialog({ field: null })}
        >
          {t("admin:fields:new")}
        </Button>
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
      <Box component="p" sx={{ margin: 0, fontSize: 14, color: FLOW_COLORS.ink2 }}>
        {t("admin:fields:legend:eudr")}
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
              locks={fieldLocks(field, editable, data.fields)}
              busy={busy}
              onMove={(delta) => move(index, delta)}
              onToggleEnabled={(enabled) => toggleEnabled(field, enabled)}
              onToggleRequired={(value) => toggleFlag(field, "required", value)}
              onToggleInReport={(value) => toggleFlag(field, "inReport", value)}
              onToggleEudr={(value) => toggleFlag(field, "eudr", value)}
              onEdit={() => setDialog({ field })}
              onDelete={() => setToDelete(field)}
            />
          ))}
        </Box>
      )}
      <ConfirmDeleteModal
        open={!!toDelete}
        title={t("admin:fields:delete:title", { name: toDelete ? nameOf(toDelete) : "", ...AS_TEXT })}
        description={t("admin:fields:delete:description", { key: toDelete?.id ?? "", ...AS_TEXT })}
        pending={busy}
        onCancel={() => setToDelete(null)}
        onConfirm={() => void confirmDelete()}
      />
      {dialog && (
        <FieldFormDialog
          field={dialog.field}
          fields={data?.fields ?? []}
          onClose={() => setDialog(null)}
          onSaved={saved}
        />
      )}
    </AdminPageContainer>
  );
};
