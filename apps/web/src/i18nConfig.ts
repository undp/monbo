const i18nConfig = {
  locales: ["es", "en"],
  defaultLocale: "es",
  // Only the language menu writes a saved language, and it wins over a URL prefix,
  // so a late prefetch of the previous language's links can't rewrite it.
  serverSetCookie: "if-empty" as const,
  localeDetector: () => {
    return "es";
  },
};

export default i18nConfig;
