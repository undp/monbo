import { renderHook } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { router, setPathname, setSearchParams } from "@/test/navigation";
import { useChangeLanguage } from "./useChangeLanguage";

const renderChange = async (locale: TestLocale) => {
  const i18n = await createTestI18n(locale);
  return renderHook(() => useChangeLanguage(), {
    wrapper: ({ children }) => <I18nextProvider i18n={i18n}>{children}</I18nextProvider>,
  });
};

describe("useChangeLanguage", () => {
  it("opens the same path and query in the new language, with the cookie set", async () => {
    setPathname("/es/polygons-validation");
    setSearchParams({ x: "1" });
    const { result } = await renderChange("es");

    result.current.changeLanguage("en");

    expect(router.push).toHaveBeenCalledWith("/en/polygons-validation?x=1");
    expect(router.refresh).toHaveBeenCalledOnce();
    expect(document.cookie).toContain("NEXT_LOCALE=en");
  });

  it("does nothing when the language is the current one", async () => {
    setPathname("/polygons-validation");
    const { result } = await renderChange("es");

    expect(result.current.currentLocale).toBe("es");
    result.current.changeLanguage("es");

    expect(router.push).not.toHaveBeenCalled();
    expect(router.refresh).not.toHaveBeenCalled();
  });
});
