import type { ReactElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { I18nextProvider } from "react-i18next";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getRuntimeConfig } from "@/config/runtime";
import theme from "@/config/theme";
import { createTestI18n } from "@/test/i18n";
import { deferred } from "@/test/deferred";
import { RuntimeConfigGate } from "./RuntimeConfigGate";

vi.mock("@/api/config", () => ({ getConfig: vi.fn() }));

import { getConfig } from "@/api/config";

const config = {
  overlapThresholdPercentage: 5,
  deforestationThresholdPercentage: 1,
} as Awaited<ReturnType<typeof getConfig>>;

const renderGate = async (ui: ReactElement = <p>App</p>) => {
  const i18n = await createTestI18n("en");
  return render(
    <ThemeProvider theme={theme}>
      <I18nextProvider i18n={i18n}>
        <RuntimeConfigGate>{ui}</RuntimeConfigGate>
      </I18nextProvider>
    </ThemeProvider>
  );
};

describe("RuntimeConfigGate", () => {
  beforeEach(() => {
    vi.mocked(getConfig).mockReset();
  });

  it("shows the loading state while the settings load", async () => {
    vi.mocked(getConfig).mockReturnValue(deferred<typeof config>().promise);

    await renderGate();

    expect(screen.getByRole("status")).toBeTruthy();
    expect(screen.queryByText("App")).toBeNull();
  });

  it("shows the error with a retry that loads the settings", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(getConfig).mockRejectedValueOnce(new Error("down"));
    vi.mocked(getConfig).mockResolvedValue(config);

    await renderGate();

    fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.getByText("App")).toBeTruthy());
  });

  it("renders the app once the settings load", async () => {
    vi.mocked(getConfig).mockResolvedValue(config);

    await renderGate();

    await waitFor(() => expect(screen.getByText("App")).toBeTruthy());
  });

  it("keeps the Monbo version the report prints", async () => {
    vi.mocked(getConfig).mockResolvedValue({
      ...config,
      monboVersion: "2.1.0",
    });

    await renderGate();

    await waitFor(() => expect(screen.getByText("App")).toBeTruthy());
    expect(getRuntimeConfig().monboVersion).toBe("2.1.0");
  });
});
