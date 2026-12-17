import { act, fireEvent } from "@testing-library/react";

/** Focuses `element` as the Tab key does, so MUI marks it `Mui-focusVisible`. */
export const focusByKeyboard = (element: HTMLElement) =>
  act(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    fireEvent.keyDown(document.body, { key: "Tab" });
    element.focus();
    fireEvent.keyUp(element, { key: "Tab" });
  });
