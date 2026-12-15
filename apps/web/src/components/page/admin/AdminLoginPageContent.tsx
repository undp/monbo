"use client";

import React, { useContext, useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  IconButton,
  InputAdornment,
  TextField,
} from "@mui/material";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import VisibilityOffOutlinedIcon from "@mui/icons-material/VisibilityOffOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import { useRouter } from "next/navigation";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { AdminApiError } from "@/api/adminLayers";
import { AdminSessionContext } from "@/context/AdminSessionContext";
import { ADMIN_HEADER_HEIGHT } from "@/components/page/admin/AdminSidebar";
import { PageEyebrow } from "@/components/page/flow/PageEyebrow";
import {
  FLOW_COLORS,
  HEADING_FONT,
  STAGE_CARD,
  stagePageBackground,
} from "@/components/page/flow/flowStyles";
import { localizedPath } from "@/utils/languageChange";

type FieldError = "required" | "invalid";

const formErrorText = (e: unknown, t: TFunction) => {
  const status = e instanceof AdminApiError ? e.status : 0;
  if (status === 429) {
    const seconds = (e as AdminApiError).retryAfterSeconds ?? 900;
    return t("admin:login:errors:tooManyAttempts", {
      minutes: Math.ceil(seconds / 60),
    });
  }
  if (status === 404) return t("admin:login:errors:notEnabled");
  if (status === 403) return t("admin:login:errors:forbiddenOrigin");
  return t("admin:login:errors:network");
};

export const AdminLoginPageContent: React.FC = () => {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { session, ready, login } = useContext(AdminSessionContext);
  const [passkey, setPasskey] = useState("");
  const [shown, setShown] = useState(false);
  const [fieldError, setFieldError] = useState<FieldError | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ready && session) router.replace(localizedPath("/admin/layers", i18n.language));
  }, [ready, session, router, i18n.language]);

  const failField = (kind: FieldError) => {
    setFieldError(kind);
    inputRef.current?.focus();
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    // A shown passkey would otherwise stay in the browser's form history.
    setShown(false);
    setFormError(null);
    if (!passkey.trim()) return failField("required");
    setFieldError(null);
    setSubmitting(true);
    try {
      await login(passkey);
      setPasskey("");
      // The effect above redirects once the session is stored.
    } catch (e) {
      const status = e instanceof AdminApiError ? e.status : 0;
      if (status === 401 || status === 422) failField("invalid");
      else setFormError(formErrorText(e, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    // The stage pages' background and card, as the signed-in admin pages
    <Box
      sx={{
        // The screen under the header, whose toolbar is 56 px on a phone
        minHeight: { xs: "calc(100vh - 56px)", sm: `calc(100vh - ${ADMIN_HEADER_HEIGHT}px)` },
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
        padding: { xs: "32px 16px", md: "72px 16px" },
        background: stagePageBackground,
      }}
    >
      <Box
        component="form"
        onSubmit={onSubmit}
        sx={{
          ...STAGE_CARD,
          width: "100%",
          maxWidth: 440,
          padding: { xs: 3, md: 4 },
          display: "flex",
          flexDirection: "column",
          gap: 2,
        }}
      >
        <Box
          aria-hidden
          sx={{
            width: 44,
            height: 44,
            borderRadius: "12px",
            display: "grid",
            placeItems: "center",
            backgroundColor: FLOW_COLORS.blue50,
            color: FLOW_COLORS.blue,
          }}
        >
          <LockOutlinedIcon />
        </Box>
        <Box>
          <PageEyebrow>{t("admin:eyebrowAll")}</PageEyebrow>
          <Box
            component="h1"
            sx={{
              margin: "6px 0 0",
              fontFamily: HEADING_FONT,
              fontSize: 28,
              fontWeight: 700,
              lineHeight: 1.2,
              letterSpacing: "-0.02em",
              color: FLOW_COLORS.ink,
            }}
          >
            {t("admin:login:title")}
          </Box>
          <Box
            component="p"
            sx={{ margin: "8px 0 0", fontSize: 14, lineHeight: 1.5, color: FLOW_COLORS.ink2 }}
          >
            {t("admin:login:subtitle")}
          </Box>
        </Box>
        <TextField
          label={t("admin:login:passkeyLabel")}
          type={shown ? "text" : "password"}
          autoComplete="current-password"
          value={passkey}
          onChange={(e) => {
            setPasskey(e.target.value);
            setFieldError(null);
          }}
          error={!!fieldError}
          helperText={fieldError ? t(`admin:login:errors:${fieldError}`) : undefined}
          inputRef={inputRef}
          autoFocus
          fullWidth
          slotProps={{
            htmlInput: { spellCheck: false, autoCapitalize: "none" },
            formHelperText: { role: fieldError ? "alert" : undefined },
            input: {
              endAdornment: (
                <InputAdornment position="end">
                  <IconButton
                    edge="end"
                    aria-label={t(shown ? "admin:login:hide" : "admin:login:show")}
                    onClick={() => setShown((value) => !value)}
                    onMouseDown={(event) => event.preventDefault()}
                  >
                    {shown ? <VisibilityOffOutlinedIcon /> : <VisibilityOutlinedIcon />}
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
        />
        {formError && (
          <Alert severity="error" sx={{ borderRadius: "10px" }}>
            {formError}
          </Alert>
        )}
        <Button
          type="submit"
          variant="contained"
          size="large"
          disabled={submitting}
        >
          {t("admin:login:submit")}
        </Button>
      </Box>
    </Box>
  );
};
