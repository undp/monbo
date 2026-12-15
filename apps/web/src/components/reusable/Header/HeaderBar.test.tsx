import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { describe, expect, it } from "vitest";
import theme from "@/config/theme";
import { setPathname } from "@/test/navigation";
import { HeaderBar } from "./HeaderBar";

const ringColorAt = (pathname: string) => {
  setPathname(pathname);
  render(
    <ThemeProvider theme={theme}>
      <HeaderBar>
        <button type="button">Inicio</button>
      </HeaderBar>
    </ThemeProvider>
  );
  return getComputedStyle(screen.getByRole("banner")).getPropertyValue("--monbo-focus-ring");
};

describe("HeaderBar focus ring", () => {
  it.each(["/", "/en"])("is white over the dark start page at %s", (pathname) => {
    expect(ringColorAt(pathname)).toBe("#ffffff");
  });

  it("is the default blue on the white bar of the other pages", () => {
    expect(ringColorAt("/polygons-validation")).toBe("");
  });
});
