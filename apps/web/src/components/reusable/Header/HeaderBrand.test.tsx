import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import theme from "@/config/theme";
import { createTestI18n, type TestLocale } from "@/test/i18n";
import { setPathname } from "@/test/navigation";
import { HeaderBrand } from "./HeaderBrand";

const renderBrand = async (locale: TestLocale) => {
  const i18n = await createTestI18n(locale);
  render(
    <ThemeProvider theme={theme}>
      <I18nextProvider i18n={i18n}>
        <HeaderBrand />
      </I18nextProvider>
    </ThemeProvider>
  );
};

const images = () =>
  Array.from(screen.getByRole("link").querySelectorAll("img")).map(
    (img) => img.getAttribute("src") ?? ""
  );

const svg = (name: string) => readFileSync(`${process.cwd()}/public/images/${name}`, "utf8");

describe("HeaderBrand", () => {
  it("links to the Spanish start page with the PNUD logo", async () => {
    setPathname("/polygons-validation");
    await renderBrand("es");

    const link = screen.getByRole("link", { name: "Monbo, del PNUD: ir al inicio" });
    expect(link.getAttribute("href")).toBe("/");
    expect(link.textContent).toBe("");
    const [monbo, undp] = images();
    expect(monbo).toContain("Logo.svg");
    expect(undp).toContain("pnud-logo-es.png");
  });

  it("uses the white logo and the UNDP logo on the English start page", async () => {
    setPathname("/en");
    await renderBrand("en");

    const link = screen.getByRole("link", { name: "Monbo, by UNDP: go to the start page" });
    expect(link.getAttribute("href")).toBe("/en");
    expect(link.textContent).toBe("");
    const [monbo, undp] = images();
    expect(monbo).toContain("Logo-white.svg");
    expect(undp).toContain("undp-logo-en.png");
  });

  it.each(["Logo.svg", "Logo-white.svg"])("%s shows the wordmark without By UNDP", (name) => {
    const content = svg(name);
    expect(content).toContain('viewBox="0 0 106 30"');
    expect(content).not.toContain("M106.477");
  });
});
