import { fireEvent, render, screen } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { createTestI18n } from "@/test/i18n";
import { router, setPathname, setSearchParams } from "@/test/navigation";
import { LanguageMenu } from "./LanguageMenu";

const renderMenu = async () => {
  setPathname("/polygons-validation");
  setSearchParams({ status: "valid" });
  const i18n = await createTestI18n("es");
  render(
    <I18nextProvider i18n={i18n}>
      <LanguageMenu />
    </I18nextProvider>
  );
};

const open = () => fireEvent.click(screen.getByRole("button", { name: /Idioma/ }));

describe("LanguageMenu", () => {
  it("shows the current language code on the button", async () => {
    await renderMenu();

    expect(screen.getByRole("button", { name: /Idioma/ }).textContent).toContain("ES");
  });

  it("opens one menu and switches the language with one more click", async () => {
    await renderMenu();
    open();

    expect(screen.getByRole("menu")).toBeTruthy();
    const spanish = screen.getByRole("menuitem", { name: "Español" });
    expect(spanish.getAttribute("lang")).toBe("es");
    expect(spanish.classList.contains("Mui-selected")).toBe(true);
    expect(screen.getByRole("menuitem", { name: "English" }).getAttribute("lang")).toBe("en");

    fireEvent.click(screen.getByRole("menuitem", { name: "English" }));

    expect(router.push).toHaveBeenCalledWith("/en/polygons-validation?status=valid");
  });

  it("picking the current language only closes the menu", async () => {
    await renderMenu();
    open();

    fireEvent.click(screen.getByRole("menuitem", { name: "Español" }));

    expect(router.push).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Idioma/ }).getAttribute("aria-expanded")).not.toBe(
      "true"
    );
  });
});
