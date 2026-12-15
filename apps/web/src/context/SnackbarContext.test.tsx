import { act, render, screen, within } from "@testing-library/react";
import { useContext, useEffect } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  SnackbarContext,
  SnackbarProvider,
  type SnackbarType,
} from "./SnackbarContext";

const OpenOnMount = ({ type = "success" }: { type?: SnackbarType }) => {
  const { openSnackbar } = useContext(SnackbarContext);
  useEffect(() => {
    openSnackbar({ message: "Datos analizados correctamente", type });
  }, [openSnackbar, type]);
  return null;
};

const renderNotice = async (type: SnackbarType) => {
  await act(async () => {
    render(
      <SnackbarProvider closeLabel="Cerrar">
        <OpenOnMount type={type} />
      </SnackbarProvider>
    );
  });
};

// In steps: a notice's exit transition only finishes once the clock moves after it starts
const advance = async (ms: number) => {
  for (let elapsed = 0; elapsed < ms; elapsed += 500) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
  }
};

const NOTICE = "Datos analizados correctamente";

describe("SnackbarProvider", () => {
  it("names each snackbar's close button with the label it gets", async () => {
    await renderNotice("success");

    const notice = screen.getByRole("status");
    expect(within(notice).getByText(NOTICE)).toBeTruthy();
    // Not MUI's default "Close"
    expect(within(notice).getByRole("button", { name: "Cerrar" })).toBeTruthy();
  });

  it.each<SnackbarType>(["success", "info"])(
    "announces a %s notice as a status and closes it after 6 seconds",
    async (type) => {
      vi.useFakeTimers();
      await renderNotice(type);

      expect(screen.getByRole("status")).toBeTruthy();
      await advance(5500);
      expect(screen.queryByText(NOTICE)).not.toBeNull();
      await advance(3000);
      expect(screen.queryByText(NOTICE)).toBeNull();
    }
  );

  it("closes a notice 6 seconds after it opened, whatever opens or closes meanwhile", async () => {
    vi.useFakeTimers();
    const opener: { open?: (message: string) => void } = {};
    const Opener = () => {
      const { openSnackbar } = useContext(SnackbarContext);
      useEffect(() => {
        opener.open = (message) => openSnackbar({ message, type: "success" });
      }, [openSnackbar]);
      return null;
    };
    await act(async () => {
      render(
        <SnackbarProvider closeLabel="Cerrar">
          <Opener />
        </SnackbarProvider>
      );
    });

    await act(async () => opener.open!("Primera"));
    await advance(5000);
    await act(async () => opener.open!("Segunda"));
    await advance(2000);

    expect(screen.queryByText("Primera")).toBeNull();
    expect(screen.queryByText("Segunda")).not.toBeNull();
  });

  it.each<SnackbarType>(["warning", "error"])(
    "announces a %s notice as an alert and keeps it until it is closed",
    async (type) => {
      vi.useFakeTimers();
      await renderNotice(type);

      expect(screen.getByRole("alert")).toBeTruthy();
      await advance(30000);
      expect(screen.queryByText(NOTICE)).not.toBeNull();
    }
  );

  it("closes an error opened with autoClose by itself, still as an alert", async () => {
    vi.useFakeTimers();
    const Opener = () => {
      const { openSnackbar } = useContext(SnackbarContext);
      useEffect(() => {
        openSnackbar({ message: NOTICE, type: "error", autoClose: true });
      }, [openSnackbar]);
      return null;
    };
    await act(async () => {
      render(
        <SnackbarProvider closeLabel="Cerrar">
          <Opener />
        </SnackbarProvider>
      );
    });

    expect(screen.getByRole("alert")).toBeTruthy();
    await advance(7000);
    expect(screen.queryByText(NOTICE)).toBeNull();
  });

  it("has a polite live region before any notice opens, and notices render in it", async () => {
    await act(async () => {
      render(<SnackbarProvider closeLabel="Cerrar">content</SnackbarProvider>);
    });
    expect(document.querySelector('[aria-live="polite"]')).not.toBeNull();
    await act(async () => {});
  });

  it("renders a notice inside the live region", async () => {
    await renderNotice("success");

    const region = document.querySelector('[aria-live="polite"]')!;
    expect(within(region as HTMLElement).getByRole("status")).toBeTruthy();
  });

  it("sits above the step footer", async () => {
    await renderNotice("success");

    const css = Array.from(document.querySelectorAll("style"))
      .map((style) => style.textContent ?? "")
      .join("");
    expect(css).toContain("var(--monbo-step-footer-height, 0px) + 8px");
  });
});
