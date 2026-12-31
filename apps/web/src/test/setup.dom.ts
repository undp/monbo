import { cleanup, configure } from "@testing-library/react";
import { Transition } from "react-transition-group";

// The part of setup.ts for the test files that run in jsdom.

// MUI's dialogs and menus open and close in 0 ms instead of about 200. With the real
// durations a test spends most of its time waiting for a fade, and times out on a loaded
// machine. Only the duration changes: every callback still runs, in order. The library's
// own switch (`config.disabled`) skips `onEnter`, and MUI then never reports a closed
// dialog (`onTransitionExited`) and leaves the page `aria-hidden`.
(Transition.prototype as unknown as { getTimeouts: () => object }).getTimeouts = () => ({
  appear: 0,
  enter: 0,
  exit: 0,
});

// How long `findBy*` and `waitFor` keep trying. They return as soon as they pass, so this
// only matters on a loaded machine, where the 1 s default failed tests that were fine.
configure({ asyncUtilTimeout: 5_000 });

export const unmount = cleanup;

export const resetBrowserState = async () => {
  // Imported here, not at the top: an import from this file would load DataContext
  // (and the @/api modules it uses) before a test file's vi.mock could replace them.
  (await import("@/context/DataContext")).resetDataStoreForTests();
  (await import("@/utils/usageSession")).resetUsageSessionForTests();
  sessionStorage.clear();
  localStorage.clear();
};
